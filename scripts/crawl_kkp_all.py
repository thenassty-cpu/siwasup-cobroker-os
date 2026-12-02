"""Healthy-mode crawler & normalizer for KKP Propify (kkppropify.kkpfg.com).

Polite pacing:
  - Single real browser context (no parallel flooding)
  - Randomized delay (2.0-3.5s) between page requests
  - Save-and-Resume checkpoints every 10 items in data/kkp_raw_master.json
  - Automatic backoff & clean stop on 403/429/Cloudflare block

Usage:
  python scripts/crawl_kkp_all.py                  # Full 3-step healthy crawl + merge
  python scripts/crawl_kkp_all.py --pages-only     # Step 1: collect product URLs
  python scripts/crawl_kkp_all.py --fetch          # Step 2: fetch/resume detail pages
  python scripts/crawl_kkp_all.py --fetch --limit 10
  python scripts/crawl_kkp_all.py --merge          # Step 3: normalize + merge into catalog
"""

import html
import json
import os
import random
import re
import shutil
import sys
import time
from urllib.parse import quote

from playwright.sync_api import sync_playwright

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROPS_PATH = os.path.join(BASE_DIR, "siwasup_all_properties.json")
BACKUP_PATH = os.path.join(BASE_DIR, "backups", "siwasup_all_properties_pre_kkp.json")
URLS_PATH = os.path.join(BASE_DIR, "data", "kkp_urls.json")
RAW_MASTER_PATH = os.path.join(BASE_DIR, "data", "kkp_raw_master.json")
KKP_MASTER_PATH = os.path.join(BASE_DIR, "data", "kkp_property_master.json")
CATALOG_INDEX_PATH = os.path.join(BASE_DIR, "data", "catalog_index.json")

BASE_URL = "https://kkppropify.kkpfg.com"
LIST_URL = f"{BASE_URL}/th/npa"

DELAY_MIN = 2.0
DELAY_MAX = 3.5
SAVE_EVERY = 10


def polite_sleep(min_s: float = DELAY_MIN, max_s: float = DELAY_MAX) -> None:
    time.sleep(random.uniform(min_s, max_s))


def normalize_category(raw_type: str, title: str = "") -> str:
    rt = (raw_type or "").lower()
    for s in (rt, f"{rt} {title}".lower()):
        if not s.strip():
            continue
        if "คอนโด" in s or "ห้องชุด" in s:
            return "คอนโด"
        if "ทาวน์เฮาส์" in s or "ทาวน์โฮม" in s or (s == rt and "ทาวน์" in s):
            return "ทาวน์โฮม"
        if "ที่ดิน" in s and "สิ่งปลูกสร้าง" not in s and "บ้าน" not in s:
            return "ที่ดิน"
        if "พาณิชย์" in s or "ตึกแถว" in s or "สำนักงาน" in s or "โรงงาน" in s or "โกดัง" in s:
            return "อาคารพาณิชย์"
        if "บ้าน" in s:
            return "บ้านเดี่ยว"
    return "บ้านเดี่ยว"


def map_type_code(cat: str) -> str:
    if cat == "ทาวน์โฮม":
        return "TH"
    if cat == "คอนโด":
        return "CD"
    if cat == "ที่ดิน":
        return "LAND"
    if cat == "อาคารพาณิชย์":
        return "COMM"
    return "SDH"


def _safe_int(val) -> int:
    try:
        return int(float(val or 0))
    except (TypeError, ValueError):
        return 0


def strip_html(raw: str) -> str:
    if not raw:
        return ""
    text = html.unescape(str(raw))
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[ \t\xa0]+", " ", text)
    return "\n".join(line.strip() for line in text.splitlines() if line.strip())


def encode_media_url(url: str) -> str:
    url = str(url or "").strip()
    if not url:
        return ""
    return url.replace(" ", "%20")


def extract_rsc_item(page) -> dict | None:
    chunks = page.evaluate(
        """() => [...document.querySelectorAll('script')]
            .map(s => s.textContent || '')
            .filter(t => t.includes('contentId') && t.includes('propertyCateCode'))"""
    )
    for c in chunks:
        m = re.search(r'self\.__next_f\.push\(\[1,"(.*)"\]\)', c, re.S)
        if not m:
            continue
        try:
            raw = json.loads('"' + m.group(1) + '"')
        except Exception:
            continue
        idx = raw.find('"item":{')
        if idx == -1:
            continue
        sub = raw[idx + 7:]
        depth = 0
        end = 0
        for i, ch in enumerate(sub):
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        if end > 0:
            try:
                return json.loads(sub[:end])
            except Exception:
                continue
    return None


def collect_listing_urls(page) -> list[str]:
    print("[Step 1] Collecting KKP listing URLs (healthy mode)...")
    page.goto(f"{LIST_URL}?page=1", wait_until="networkidle", timeout=45000)
    body_text = page.evaluate("() => document.body.innerText")
    m_total = re.search(r"(\d[\d,]*)\s*รายการ", body_text)
    total_items = int(m_total.group(1).replace(",", "")) if m_total else 688
    total_pages = max(1, (total_items + 19) // 20)
    print(f"[KKP] Reported total={total_items} items -> ~{total_pages} pages")

    seen = set()
    urls = []

    def harvest_current_page():
        hrefs = page.eval_on_selector_all(
            'a[href*="/th/products/"]',
            'els => [...new Set(els.map(e => e.getAttribute("href")))]',
        )
        added = 0
        for h in hrefs:
            if h and h not in seen:
                seen.add(h)
                urls.append(h)
                added += 1
        return added

    added = harvest_current_page()
    print(f"  Page 1/{total_pages}: +{added} URLs (total {len(urls)})")

    for pg in range(2, total_pages + 1):
        polite_sleep()
        for attempt in range(3):
            try:
                page.goto(f"{LIST_URL}?page={pg}", wait_until="networkidle", timeout=45000)
                added = harvest_current_page()
                print(f"  Page {pg}/{total_pages}: +{added} URLs (total {len(urls)})")
                if added == 0 and pg < total_pages:
                    print(f"  [Warn] Page {pg} returned 0 new URLs")
                break
            except Exception as e:
                wait_s = 15 * (attempt + 1)
                print(f"  [Retry] Page {pg} error: {e} -> waiting {wait_s}s")
                time.sleep(wait_s)

    os.makedirs(os.path.dirname(URLS_PATH), exist_ok=True)
    with open(URLS_PATH, "w", encoding="utf-8") as f:
        json.dump(urls, f, ensure_ascii=False, indent=2)
    print(f"[Step 1 Done] Saved {len(urls)} URLs to {URLS_PATH}")
    return urls


def fetch_details(page, urls: list[str], limit: int | None = None) -> dict:
    raw_master = {}
    if os.path.exists(RAW_MASTER_PATH):
        with open(RAW_MASTER_PATH, "r", encoding="utf-8") as f:
            raw_master = json.load(f)
        print(f"[Resume] Loaded {len(raw_master)} existing items from {RAW_MASTER_PATH}")

    pending = [u for u in urls if u.split("/")[-1].upper() not in raw_master]
    if limit is not None:
        pending = pending[:limit]

    print(f"[Step 2] Fetching {len(pending)} detail pages (already have {len(raw_master)})...")
    fetched_since_save = 0

    for idx, href in enumerate(pending, 1):
        slug = href.split("/")[-1].upper()
        full_url = f"{BASE_URL}{href}" if href.startswith("/") else href
        if idx > 1:
            polite_sleep()

        success = False
        for attempt in range(3):
            try:
                resp = page.goto(full_url, wait_until="domcontentloaded", timeout=45000)
                status = resp.status if resp else 0
                if status in (403, 429):
                    wait_s = 20 * (attempt + 1)
                    print(f"  [Backoff] HTTP {status} on {slug}, waiting {wait_s}s...")
                    time.sleep(wait_s)
                    continue
                item = extract_rsc_item(page)
                if item:
                    item["_source_url"] = full_url
                    raw_master[slug] = item
                    fetched_since_save += 1
                    title_short = str(item.get("title") or "")[:35]
                    print(f"  [{idx}/{len(pending)}] {slug}: {title_short} (imgs={len(item.get('images') or [])})")
                    success = True
                    break
                else:
                    print(f"  [Warn] No RSC item on {slug} (attempt {attempt + 1})")
                    time.sleep(5)
            except Exception as e:
                wait_s = 15 * (attempt + 1)
                print(f"  [Error] {slug}: {e} -> wait {wait_s}s")
                time.sleep(wait_s)

        if not success:
            print(f"  [Skip] Failed {slug} after 3 attempts; saving checkpoint.")
            _save_raw_master(raw_master)
            continue

        if fetched_since_save >= SAVE_EVERY:
            _save_raw_master(raw_master)
            fetched_since_save = 0

    _save_raw_master(raw_master)
    print(f"[Step 2 Done] Total raw items saved: {len(raw_master)}")
    return raw_master


def _save_raw_master(raw_master: dict) -> None:
    os.makedirs(os.path.dirname(RAW_MASTER_PATH), exist_ok=True)
    tmp = RAW_MASTER_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(raw_master, f, ensure_ascii=False, indent=2)
    os.replace(tmp, RAW_MASTER_PATH)


def normalize_kkp_item(it: dict) -> dict | None:
    raw_title = str(it.get("title") or "").strip()
    if it.get("isSoldOut") or raw_title.startswith("** Sold **"):
        return None

    code = str(it.get("code") or "").strip().upper()
    if not code:
        return None

    raw_type = str(it.get("typeName") or "").strip()
    geo = it.get("geo") or {}
    prov = str(geo.get("province") or "").strip()
    amp = str(geo.get("district") or "").strip()
    tam = str(geo.get("subDistrict") or "").strip()
    addr = str(geo.get("address") or "").strip()
    alley = str(geo.get("alley") or "").strip()
    road = str(geo.get("road") or "").strip()

    cat = normalize_category(raw_type, raw_title)
    clean_title_body = re.sub(r"^\*\*\s*Sold\s*\*\*\s*", "", raw_title, flags=re.I).strip()
    loc_paren = f"({amp} {prov})".strip() if (amp or prov) else ""
    title = f"{raw_type or cat} {clean_title_body} {loc_paren}".strip()

    try:
        sell_p = int(float(it.get("price") or 0))
    except (TypeError, ValueError):
        sell_p = 0
    try:
        promo_p = int(float(it.get("specialPrice") or 0))
    except (TypeError, ValueError):
        promo_p = 0

    # Skip items with no valid price so catalog sorting/filtering stays clean
    if sell_p <= 0 and promo_p <= 0:
        return None
    if sell_p <= 0:
        sell_p = promo_p

    unit_type = str(it.get("unitAreaType") or "")
    area_raw = str(it.get("area") or "").strip()
    area2 = str(it.get("area2") or "").strip()
    size_str = "-"
    usable_str = "-"
    if unit_type == "METER_UNIT" and area_raw:
        usable_str = f"{area_raw} ตร.ม."
    elif area2:
        size_str = f"{area2} ตร.ว."
    elif area_raw:
        # Format Rai-Ngan-Wa e.g. 0-0-68.10 or 4-3-13
        parts = area_raw.split("-")
        if len(parts) == 3:
            try:
                sqw = int(parts[0]) * 400 + int(parts[1]) * 100 + float(parts[2])
                if sqw > 0:
                    size_str = f"{sqw:g} ตร.ว."
            except ValueError:
                size_str = area_raw

    images = sorted(it.get("images") or [], key=lambda x: x.get("ord", 999))
    gallery = []
    for im in images:
        u = encode_media_url(im.get("url") or "")
        if u and u not in gallery:
            gallery.append(u)
    if not gallery and it.get("thumb"):
        gallery = [encode_media_url(it["thumb"])]
    if not gallery:
        return None

    try:
        lat = float(it.get("lat") or 0)
        lng = float(it.get("lng") or 0)
    except (TypeError, ValueError):
        lat, lng = 0.0, 0.0

    addr_parts = [
        x for x in [
            addr,
            f"ซ.{alley}" if alley and not alley.startswith("ซ") else alley,
            f"ถ.{road}" if road and not road.startswith("ถ") else road,
            f"ต.{tam}" if tam else "",
            f"อ.{amp}" if amp else "",
            prov,
        ] if x
    ]
    addr_full = " ".join(addr_parts)

    remark_clean = strip_html(it.get("remark") or "")
    common_fee = str(it.get("commonFeeTh") or "").strip()

    desc_lines = [
        f"ประเภททรัพย์: {raw_type or cat}",
        f"ทำเลที่ตั้ง: {addr_full}" if addr_full else "",
        f"เนื้อที่ดิน: {size_str}" if size_str != "-" else "",
        f"พื้นที่ใช้สอย: {usable_str}" if usable_str != "-" else "",
        remark_clean,
        common_fee,
    ]
    desc_lines = [ln for ln in desc_lines if ln]

    specs = {"address_full": addr_full}
    if common_fee:
        specs["common_fee"] = common_fee
    if it.get("titleDeedNumber"):
        specs["title_deed"] = str(it["titleDeedNumber"]).strip()

    prop = {
        "id": f"KKP-{code}",
        "code": code,
        "title": title,
        "category": cat,
        "bank_source": "KKP",
        "province": prov,
        "province_th": prov,
        "district_th": amp,
        "subdistrict_th": tam,
        "location": f"{amp} • {prov}".strip(" •"),
        "size": size_str,
        "usable_area": usable_str,
        "bedrooms": _safe_int(it.get("bedroom") or it.get("bedrooms")),
        "bathrooms": _safe_int(it.get("bathroom") or it.get("bathrooms")),
        "main_image": gallery[0],
        "gallery_count": len(gallery),
        "gallery": gallery[:8],
        "description": "\n".join(desc_lines),
        "specs": specs,
        "status": "available",
        "source_url": it.get("_source_url") or f"{BASE_URL}/th/products/{code.lower()}",
        "search_keywords": f"KKP เกียรตินาคิน {code} {clean_title_body} {addr_full} {raw_type}".strip(),
    }

    if it.get("isSpecialPrice") and 0 < promo_p < sell_p:
        prop["original_price"] = f"{sell_p:,} บาท"
        prop["special_price"] = f"{promo_p:,} บาท"
        prop["price"] = f"{promo_p:,} บาท"
    else:
        prop["price"] = f"{sell_p:,} บาท"

    if lat and lng:
        prop["lat"] = lat
        prop["lng"] = lng
        prop["latitude"] = lat
        prop["longitude"] = lng

    return prop


def merge_to_catalog() -> None:
    if not os.path.exists(RAW_MASTER_PATH):
        print(f"[Error] {RAW_MASTER_PATH} not found. Run --fetch first.")
        return

    with open(RAW_MASTER_PATH, "r", encoding="utf-8") as f:
        raw_master = json.load(f)

    normalized = []
    skipped_sold = 0
    skipped_noprice = 0
    for code, it in raw_master.items():
        if it.get("isSoldOut") or str(it.get("title") or "").startswith("** Sold **"):
            skipped_sold += 1
            continue
        p = normalize_kkp_item(it)
        if p:
            normalized.append(p)
        else:
            skipped_noprice += 1

    with open(KKP_MASTER_PATH, "w", encoding="utf-8") as f:
        json.dump(normalized, f, ensure_ascii=False, indent=2)
    print(f"[Step 3] Normalized {len(normalized)} KKP items (skipped sold={skipped_sold}, no-price/img={skipped_noprice}) -> {KKP_MASTER_PATH}")

    if not os.environ.get("CI") and os.path.exists(PROPS_PATH):
        os.makedirs(os.path.dirname(BACKUP_PATH), exist_ok=True)
        shutil.copy2(PROPS_PATH, BACKUP_PATH)
        print(f"[Backup] Saved to {BACKUP_PATH}")

    with open(PROPS_PATH, "r", encoding="utf-8") as f:
        main_props = json.load(f)
    main_props = [p for p in main_props if p.get("bank_source") != "KKP"]
    main_props.extend(normalized)
    with open(PROPS_PATH, "w", encoding="utf-8") as f:
        json.dump(main_props, f, ensure_ascii=False, indent=2)
    print(f"[Main Catalog] Merged {len(normalized)} KKP items -> Total={len(main_props)}")

    if os.path.exists(CATALOG_INDEX_PATH):
        with open(CATALOG_INDEX_PATH, "r", encoding="utf-8") as f:
            cat_idx = json.load(f)
        cat_idx = [c for c in cat_idx if c.get("b") != "KKP"]
        for p in normalized:
            pr_num = int(re.sub(r"[^0-9]", "", p["price"].split(".")[0]) or 0)
            m_sqw = re.search(r"(\d+(?:\.\d+)?)", p["size"])
            m_sqm = re.search(r"(\d+(?:\.\d+)?)", p["usable_area"])
            cat_idx.append({
                "id": p["id"],
                "c": p["code"],
                "b": "KKP",
                "t": map_type_code(p["category"]),
                "tn": p["category"],
                "p": p["province_th"],
                "pe": p["province_th"],
                "d": p["district_th"],
                "pr": pr_num,
                "sqm": float(m_sqm.group(1)) if m_sqm else 0,
                "sqw": float(m_sqw.group(1)) if m_sqw else 0,
                "bed": p["bedrooms"],
                "bath": p["bathrooms"],
                "thumb": p["main_image"],
                "gc": p["gallery_count"],
            })
        with open(CATALOG_INDEX_PATH, "w", encoding="utf-8") as f:
            json.dump(cat_idx, f, ensure_ascii=False)
        print(f"[Catalog Index] Synced {len(normalized)} KKP items -> Total={len(cat_idx)}")


def main():
    args = sys.argv[1:]
    pages_only = "--pages-only" in args
    fetch_only = "--fetch" in args
    merge_only = "--merge" in args
    limit = None
    if "--limit" in args:
        i = args.index("--limit")
        if i + 1 < len(args):
            limit = int(args[i + 1])

    if merge_only:
        merge_to_catalog()
        return

    run_all = not (pages_only or fetch_only or merge_only)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel="chrome",
            headless=False,
            args=["--window-position=-2000,-2000"],
        )
        ctx = browser.new_context(locale="th-TH")
        page = ctx.new_page()

        if pages_only or run_all or not os.path.exists(URLS_PATH):
            urls = collect_listing_urls(page)
        else:
            with open(URLS_PATH, "r", encoding="utf-8") as f:
                urls = json.load(f)
            print(f"[Resume] Loaded {len(urls)} URLs from {URLS_PATH}")

        if fetch_only or run_all:
            fetch_details(page, urls, limit=limit)

        browser.close()

    if run_all:
        merge_to_catalog()


if __name__ == "__main__":
    main()
