# -*- coding: utf-8 -*-
"""
Merge target provinces ('ร้อยเอ็ด', 'มหาสารคาม') from local KTB, ALPHA, and KBANK
master files into siwasup_all_properties.json (deduplicated by id).
"""

import json
import os
import shutil
import sys
from collections import Counter

if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROPS_PATH = os.path.join(ROOT_DIR, "siwasup_all_properties.json")
BACKUP_PATH = os.path.join(ROOT_DIR, "backups", "siwasup_all_properties_pre_roiet_ms.json")

TARGET_PROVINCES = ("ร้อยเอ็ด", "มหาสารคาม")
MASTER_FILES = [
    os.path.join(ROOT_DIR, "data", "ktb_property_master.json"),
    os.path.join(ROOT_DIR, "data", "alpha_property_master.json"),
    os.path.join(ROOT_DIR, "data", "kbank_property_master.json"),
]


def match_province(p: dict) -> str:
    prov = str(p.get("province") or p.get("province_th") or "").strip()
    if prov in TARGET_PROVINCES:
        return prov
    loc = str(p.get("location") or "")
    for tp in TARGET_PROVINCES:
        if tp in loc:
            return tp
    return ""


def main():
    os.makedirs(os.path.dirname(BACKUP_PATH), exist_ok=True)
    shutil.copy2(PROPS_PATH, BACKUP_PATH)

    with open(PROPS_PATH, "r", encoding="utf-8") as f:
        existing = json.load(f)

    seen_ids = {str(p.get("id") or "").strip() for p in existing if p.get("id")}
    added_by_bank = Counter()
    added_items = []

    for mpath in MASTER_FILES:
        if not os.path.exists(mpath):
            continue
        with open(mpath, "r", encoding="utf-8") as f:
            items = json.load(f)
        for p in items:
            pid = str(p.get("id") or "").strip()
            if not pid or pid in seen_ids:
                continue
            prov = match_province(p)
            if not prov:
                continue
            seen_ids.add(pid)
            added_items.append(p)
            added_by_bank[str(p.get("bank_source") or "UNKNOWN")] += 1

    merged = existing + added_items
    with open(PROPS_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False)

    re_by_bank = Counter()
    ms_by_bank = Counter()
    re_land = 0
    ms_land = 0
    for p in merged:
        prov = match_province(p)
        if not prov:
            continue
        bank = str(p.get("bank_source") or "UNKNOWN")
        cat = str(p.get("category") or "")
        if prov == "ร้อยเอ็ด":
            re_by_bank[bank] += 1
            if "ที่ดิน" in cat:
                re_land += 1
        elif prov == "มหาสารคาม":
            ms_by_bank[bank] += 1
            if "ที่ดิน" in cat:
                ms_land += 1

    print(f"Backup saved: {BACKUP_PATH}")
    print(f"Total properties: {len(existing)} -> {len(merged)} (+{len(added_items)})")
    print(f"Added by bank: {dict(added_by_bank)}")
    print(f"ร้อยเอ็ด total={sum(re_by_bank.values())} (ที่ดิน={re_land}) | by bank={dict(re_by_bank)}")
    print(f"มหาสารคาม total={sum(ms_by_bank.values())} (ที่ดิน={ms_land}) | by bank={dict(ms_by_bank)}")


if __name__ == "__main__":
    main()
