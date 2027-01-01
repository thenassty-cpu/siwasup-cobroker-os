# -*- coding: utf-8 -*-
"""
Build data/bam_cash_sandbox.json from data/bam_property_master.json
by filtering properties where is_smart_agent == True and is_cash_promo == True.
Preserves any existing `published` flags if data/bam_cash_sandbox.json already exists.
"""

import json
import os
import sys
from datetime import datetime, timezone, timedelta

if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER_PATH = os.path.join(ROOT_DIR, "data", "bam_property_master.json")
OUT_PATH = os.path.join(ROOT_DIR, "data", "bam_cash_sandbox.json")

BKK_VICINITY = {
    "กรุงเทพมหานคร",
    "นนทบุรี",
    "ปทุมธานี",
    "สมุทรปราการ",
    "สมุทรสาคร",
    "นครปฐม",
}


def map_category(raw_type: str) -> str:
    t = str(raw_type or "").strip()
    if "บ้านเดี่ยว" in t or "บ้านแฝด" in t:
        return "บ้านเดี่ยว"
    if "ทาวน์เฮ้าส์" in t or "ทาวน์โฮม" in t:
        return "ทาวน์เฮ้าส์"
    if "คอนโด" in t or "ห้องชุด" in t:
        return "คอนโด"
    if "อาคารพาณิชย์" in t or "ตึกแถว" in t:
        return "อาคารพาณิชย์"
    if "ที่ดิน" in t:
        return "ที่ดิน"
    return "อสังหาฯ อื่นๆ"


def parse_price_int(val) -> int:
    try:
        return int(float(str(val or 0).replace(",", "").strip()))
    except Exception:
        return 0


def format_size(item: dict) -> str:
    rai = parse_price_int(item.get("rai"))
    ngan = parse_price_int(item.get("ngan"))
    wa_raw = item.get("wa")
    try:
        wa = float(wa_raw or 0)
    except Exception:
        wa = 0.0
    parts = []
    if rai > 0:
        parts.append(f"{rai} ไร่")
    if ngan > 0:
        parts.append(f"{ngan} งาน")
    if wa > 0:
        parts.append(f"{wa:g} ตร.ว.")
    if parts:
        return " ".join(parts)
    area_m = item.get("areaMeter")
    try:
        if float(area_m or 0) > 0:
            return f"{float(area_m):g} ตร.ม."
    except Exception:
        pass
    return ""


def main():
    if not os.path.exists(MASTER_PATH):
        print(f"[ERR] Master file not found: {MASTER_PATH}")
        sys.exit(1)

    with open(MASTER_PATH, "r", encoding="utf-8") as f:
        raw = json.load(f)
    master_items = raw if isinstance(raw, list) else raw.get("properties", raw.get("items", []))

    existing_published = {}
    if os.path.exists(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as f:
                old = json.load(f)
            for it in old.get("items", []):
                if it.get("id"):
                    existing_published[str(it["id"])] = bool(it.get("published", False))
        except Exception:
            pass

    out_items = []
    seen_ids = set()
    for it in master_items:
        if not (it.get("is_smart_agent") and it.get("is_cash_promo")):
            continue
        mcode = str(it.get("marketCode") or it.get("id") or "").strip()
        if not mcode:
            continue
        pid = f"BAM-{mcode}"
        if pid in seen_ids:
            continue
        seen_ids.add(pid)

        p_center = 0
        p_special = 0
        for pr in it.get("prices") or []:
            ptype = str(pr.get("type") or "").lower()
            amt = parse_price_int(pr.get("amount"))
            if ptype == "center" and amt > 0:
                p_center = amt
            elif ptype == "special" and amt > 0:
                p_special = amt
        if p_special <= 0:
            p_special = p_center
        if p_center <= 0:
            p_center = p_special

        price_str = f"{p_special:,} บาท" if p_special > 0 else "โปรดสอบถาม"
        prov = str(it.get("province") or "").strip()
        city = str(it.get("city") or "").strip()
        dist = str(it.get("district") or "").strip()
        loc = " ".join(x for x in (dist, city, prov) if x).strip()

        title = str(it.get("projectName") or "").strip()
        if not title:
            title = f"{it.get('propertyType') or 'ทรัพย์'} {city} {prov}".strip()

        imgs = [str(u).strip() for u in (it.get("images") or []) if str(u).strip().startswith("http")]
        main_img = imgs[0] if imgs else "https://assets.siwasup.com/fallback_property.jpg"

        usable_str = ""
        try:
            u_val = float(it.get("usabledArea") or 0)
            if u_val > 0:
                usable_str = f"{u_val:g} ตร.ม."
        except Exception:
            pass

        out_items.append({
            "id": pid,
            "market_code": mcode,
            "bam_id": it.get("id"),
            "title": title,
            "category": map_category(it.get("propertyType")),
            "price_center": p_center,
            "price_special": p_special,
            "price": price_str,
            "location": loc,
            "province": prov,
            "is_bkk_vicinity": prov in BKK_VICINITY,
            "size": format_size(it),
            "usable_area": usable_str,
            "lat": it.get("latitude"),
            "lng": it.get("longitude"),
            "main_image": main_img,
            "gallery": imgs[:8],
            "source_url": f"https://www.bam.co.th/th/npa/property/detail/{it.get('id')}",
            "bank": "BAM",
            "is_cash_promo": True,
            "published": existing_published.get(pid, False),
        })

    bkk_tz = timezone(timedelta(hours=7))
    store = {
        "updated_at": datetime.now(bkk_tz).isoformat(),
        "total": len(out_items),
        "items": out_items,
    }
    tmp_path = OUT_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(store, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, OUT_PATH)
    print(f"[OK] Wrote {len(out_items)} BAM Smart Agent + Cash Promo items to {OUT_PATH}")


if __name__ == "__main__":
    main()
