# -*- coding: utf-8 -*-
"""
Fetch 100% of 'BAM Smart Agent' and 'ซื้อเงินสด ลดเพิ่ม' from BAM v3 API (pageSize=50),
upsert into data/bam_property_master.json, and tag is_smart_agent / is_cash_promo.
"""

import json
import math
import os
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
MASTER_PATH = os.path.join(ROOT_DIR, "data", "bam_property_master.json")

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
)

ctx = ssl._create_unverified_context()


def fetch_campaign_page(campaign_name: str, page: int, page_size: int = 50, retries: int = 3) -> dict:
    payload = json.dumps({
        "page": page,
        "pageSize": page_size,
        "campaignName": campaign_name,
    }).encode("utf-8")
    for attempt in range(retries):
        try:
            req = urllib.request.Request(API_URL, data=payload, headers=HEADERS, method="POST")
            with urllib.request.urlopen(req, context=ctx, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(1.5 * (attempt + 1))
    return {}


def fetch_all_for_campaign(campaign_name: str) -> dict:
    first = fetch_campaign_page(campaign_name, 1, 50)
    data = first.get("data") or {}
    total = int(data.get("total") or 0)
    total_pages = max(1, math.ceil(total / 50))
    print(f"[BAM] '{campaign_name}': total={total}, pages={total_pages}")

    collected = {}
    for p in data.get("properties") or []:
        key = str(p.get("marketCode") or p.get("id") or "").strip()
        if key:
            collected[key] = p

    for page in range(2, total_pages + 1):
        time.sleep(0.25)
        res = fetch_campaign_page(campaign_name, page, 50)
        for p in (res.get("data") or {}).get("properties") or []:
            key = str(p.get("marketCode") or p.get("id") or "").strip()
            if key:
                collected[key] = p
        if page % 20 == 0 or page == total_pages:
            print(f"  -> Page {page}/{total_pages}: {len(collected)} unique items")

    return collected


def main():
    with open(MASTER_PATH, "r", encoding="utf-8") as f:
        existing_items = json.load(f)

    by_code = {}
    for p in existing_items:
        key = str(p.get("marketCode") or p.get("id") or "").strip()
        if key:
            by_code[key] = p

    smart_map = fetch_all_for_campaign("BAM Smart Agent")
    cash_map = fetch_all_for_campaign("ซื้อเงินสด ลดเพิ่ม")

    # Upsert fetched items into master
    for key, p in smart_map.items():
        by_code[key] = p
    for key, p in cash_map.items():
        by_code[key] = p

    smart_count = 0
    cash_count = 0
    overlap_count = 0
    bkk_smart = 0
    maj_smart = Counter()
    roiet_smart = 0

    all_items = list(by_code.values())
    for p in all_items:
        key = str(p.get("marketCode") or p.get("id") or "").strip()
        campaigns = list(p.get("campaignNames") or [])
        is_smart = (key in smart_map) or ("BAM Smart Agent" in campaigns)
        is_cash = (key in cash_map) or any(c in ("ซื้อเงินสด ลดเพิ่ม", "ซื้อสด ลดเพิ่ม") for c in campaigns)

        p["is_smart_agent"] = is_smart
        p["is_cash_promo"] = is_cash
        p["bam_campaigns"] = campaigns

        if is_smart:
            smart_count += 1
            prov = str(p.get("province") or "").strip()
            if prov in BKK_VICINITY_PROVINCES:
                bkk_smart += 1
            elif prov in MAJOR_PROVINCES:
                maj_smart[prov] += 1
            if prov == "ร้อยเอ็ด":
                roiet_smart += 1
        if is_cash:
            cash_count += 1
        if is_smart and is_cash:
            overlap_count += 1

    with open(MASTER_PATH, "w", encoding="utf-8") as f:
        json.dump(all_items, f, ensure_ascii=False)

    print("\n=== BAM CAMPAIGN TAGGING SUMMARY ===")
    print(f"Total BAM master: {len(all_items)} (was {len(existing_items)})")
    print(f"BAM Smart Agent (is_smart_agent=True): {smart_count}")
    print(f"  - BKK + Vicinity: {bkk_smart}")
    print(f"  - 7 Major Provinces: {sum(maj_smart.values())} {dict(maj_smart)}")
    print(f"  - ร้อยเอ็ด (Roi Et): {roiet_smart}")
    print(f"Cash Promo 'ซื้อเงินสด ลดเพิ่ม' (is_cash_promo=True): {cash_count}")
    print(f"Overlap (Smart Agent + Cash Promo): {overlap_count}")


if __name__ == "__main__":
    main()
