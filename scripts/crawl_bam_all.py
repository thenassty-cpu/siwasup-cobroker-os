# -*- coding: utf-8 -*-
"""
Crawler & Normalizer for BAM NPA (https://www.bam.co.th)
Phase 1 (default): Fetch all nationwide BAM properties into data/bam_property_master.json
Phase 2 (--merge): Normalize & merge BKK+Vicinity + 7 Major Provinces into siwasup_all_properties.json
"""

import argparse
import json
import math
import os
import shutil
import ssl
import sys
import time
import urllib.request
from collections import Counter

if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "data")
BACKUP_DIR = os.path.join(ROOT_DIR, "backups")
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(BACKUP_DIR, exist_ok=True)

MASTER_PATH = os.path.join(DATA_DIR, "bam_property_master.json")
PROPS_PATH = os.path.join(ROOT_DIR, "siwasup_all_properties.json")
BACKUP_PATH = os.path.join(BACKUP_DIR, "siwasup_all_properties_pre_bam.json")

API_URL = "https://bam-bo-api-prd.bam.co.th/api/v3/properties/search/list"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Content-Type": "application/json",
    "Accept": "application/json",
    "x-lang": "th",
    "Origin": "https://www.bam.co.th",
    "Referer": "https://www.bam.co.th/th/search",
}

BKK_VICINITY_PROVINCES = (
    "กรุงเทพมหานคร",
    "นนทบุรี",
    "ปทุมธานี",
    "สมุทรปราการ",
    "สมุทรสาคร",
    "นครปฐม",
)

MAJOR_PROVINCES = (
    "ชลบุรี",
    "ระยอง",
    "เชียงใหม่",
    "นครราชสีมา",
    "ขอนแก่น",
    "ภูเก็ต",
    "ประจวบคีรีขันธ์",
    "ร้อยเอ็ด",
    "มหาสารคาม",
)

ctx = ssl._create_unverified_context()


def fetch_page(page: int, page_size: int = 100, retries: int = 3) -> dict:
    payload = json.dumps({"page": page, "pageSize": page_size}).encode("utf-8")
    for attempt in range(retries):
        try:
            req = urllib.request.Request(API_URL, data=payload, headers=HEADERS, method="POST")
            with urllib.request.urlopen(req, context=ctx, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            if attempt == retries - 1:
                raise
            time.sleep(1.5 * (attempt + 1))
    return {}


def crawl_all_bam() -> list:
    print("[BAM] Fetching page 1...")
    first = fetch_page(1, 100)
    data = first.get("data") or {}
    total = int(data.get("total") or 0)
    total_pages = max(1, math.ceil(total / 100))
    print(f"[BAM] Total reported={total}, pages={total_pages}")

    by_code = {}
    for p in data.get("properties") or []:
        key = str(p.get("marketCode") or p.get("id") or "").strip()
        if key:
            by_code[key] = p

    for page in range(2, total_pages + 1):
        time.sleep(0.35)
        res = fetch_page(page, 100)
        props = (res.get("data") or {}).get("properties") or []
        for p in props:
            key = str(p.get("marketCode") or p.get("id") or "").strip()
            if key:
                by_code[key] = p

        if page % 20 == 0 or page == total_pages:
            with open(MASTER_PATH, "w", encoding="utf-8") as f:
                json.dump(list(by_code.values()), f, ensure_ascii=False)
            print(f"  [Checkpoint] Page {page}/{total_pages}: saved {len(by_code)} unique items")

    items = list(by_code.values())
    with open(MASTER_PATH, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False)

    ready = [p for p in items if str(p.get("assetState") or "").strip() == "ทรัพย์พร้อมขาย"]
    bkk_cnt = sum(1 for p in ready if str(p.get("province") or "").strip() in BKK_VICINITY_PROVINCES)
    maj_counts = Counter(
        str(p.get("province") or "").strip()
        for p in ready
        if str(p.get("province") or "").strip() in MAJOR_PROVINCES
    )
    print(f"\n=== BAM PHASE 1 SUMMARY ===")
    print(f"Total fetched: {len(items)}")
    print(f"Ready for sale (ทรัพย์พร้อมขาย): {len(ready)}")
    print(f"BKK & Vicinity (6 provinces): {bkk_cnt}")
    print(f"7 Major Provinces total: {sum(maj_counts.values())}")
    for pr in MAJOR_PROVINCES:
        print(f"  - {pr}: {maj_counts[pr]}")
    return items


def normalize_category(raw_type: str) -> str:
    s = (raw_type or "").lower()
    if "ทาวน์" in s:
        return "ทาวน์โฮม"
    if "คอนโด" in s or "ห้องชุด" in s:
        return "คอนโด"
    if "ที่ดิน" in s and "สิ่งปลูกสร้าง" not in s and "บ้าน" not in s:
        return "ที่ดิน"
    if "พาณิชย์" in s or "ตึกแถว" in s or "สำนักงาน" in s or "โรงงาน" in s or "โกดัง" in s:
        return "อาคารพาณิชย์"
    if "แฝด" in s:
        return "บ้านแฝด"
    return "บ้านเดี่ยว"


def extract_price(p: dict) -> float:
    for pr in p.get("prices") or []:
        amt = pr.get("amount")
        if amt:
            try:
                v = float(amt)
                if v > 0:
                    return v
            except Exception:
                pass
    return 0.0


def format_area(p: dict) -> str:
    try:
        rai = float(p.get("rai") or 0)
        ngan = float(p.get("ngan") or 0)
        wa = float(p.get("wa") or 0)
        total_wa = rai * 400 + ngan * 100 + wa
        if total_wa > 0:
            return f"{total_wa:g} ตร.ว."
    except Exception:
        pass
    return "-"


def normalize_bam_item(p: dict) -> dict | None:
    if str(p.get("assetState") or "").strip() != "ทรัพย์พร้อมขาย":
        return None
    prov = str(p.get("province") or "").strip()
    is_bkk = prov in BKK_VICINITY_PROVINCES
    if not (is_bkk or prov in MAJOR_PROVINCES):
        return None
    price = extract_price(p)
    if price <= 0:
        return None
    imgs = [str(u).strip() for u in (p.get("images") or []) if str(u).strip()]
    if not imgs:
        return None

    code = str(p.get("marketCode") or p.get("id") or "").strip()
    dist = str(p.get("city") or "").strip()
    subdist = str(p.get("district") or "").strip()
    raw_type = str(p.get("propertyType") or "").strip()
    cat = normalize_category(raw_type)
    title = str(p.get("projectName") or "").strip() or f"{raw_type or cat} {dist} {prov}".strip()
    usable = float(p.get("usabledArea") or p.get("areaMeter") or 0)
    tags = [str(t.get("name")).strip() for t in (p.get("tags") or []) if t.get("name")]
    reno = str(p.get("renovationStatus") or "").strip()

    return {
        "id": f"BAM-{code}",
        "code": code,
        "title": title,
        "category": cat,
        "bank_source": "BAM",
        "sub_source": "BAM",
        "source_url": f"https://www.bam.co.th/th/property/{p.get('id')}",
        "url": f"https://www.bam.co.th/th/property/{p.get('id')}",
        "province": prov,
        "district": dist,
        "subdistrict": subdist,
        "location": f"{subdist} {dist} {prov}".strip(),
        "is_bkk_vicinity": is_bkk,
        "price": f"{int(price):,}",
        "price_num": int(price),
        "size": format_area(p),
        "usable_area": f"{usable:g} ตร.ม." if usable > 0 else "-",
        "lat": float(p["latitude"]) if p.get("latitude") else None,
        "lng": float(p["longitude"]) if p.get("longitude") else None,
        "image": imgs[0],
        "gallery": imgs,
        "tags": tags,
        "renovation_status": reno,
        "description": str(p.get("propertyDetail") or "").strip(),
    }


def merge_bam() -> None:
    if not os.path.exists(MASTER_PATH):
        raise FileNotFoundError(f"Missing {MASTER_PATH}. Run Phase 1 first.")
    with open(MASTER_PATH, "r", encoding="utf-8") as f:
        raw_items = json.load(f)

    normalized = []
    for p in raw_items:
        item = normalize_bam_item(p)
        if item:
            normalized.append(item)

    shutil.copy2(PROPS_PATH, BACKUP_PATH)
    with open(PROPS_PATH, "r", encoding="utf-8") as f:
        existing = json.load(f)

    base = [p for p in existing if str(p.get("bank_source", "")).upper() != "BAM"]
    merged = base + normalized
    with open(PROPS_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[BAM MERGED] Base={len(base)} + BAM={len(normalized)} => Total={len(merged)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--merge", action="store_true", help="Normalize and merge BAM into siwasup_all_properties.json")
    args = parser.parse_args()
    if args.merge:
        merge_bam()
    else:
        crawl_all_bam()
