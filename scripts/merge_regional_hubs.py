# -*- coding: utf-8 -*-
"""
Merge 6 key regional hub provinces (ชลบุรี, ระยอง, ฉะเชิงเทรา, ภูเก็ต, นครราชสีมา, เชียงใหม่)
from nationwide bank master files into siwasup_all_properties.json and siwasup_all_properties.js
without duplicating existing records.
"""
import json
import os
import shutil
from collections import Counter

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "data")
BACKUPS_DIR = os.path.join(ROOT_DIR, "backups")
os.makedirs(BACKUPS_DIR, exist_ok=True)

PROPS_JSON = os.path.join(ROOT_DIR, "siwasup_all_properties.json")
PROPS_JS = os.path.join(ROOT_DIR, "siwasup_all_properties.js")
BACKUP_JSON = os.path.join(BACKUPS_DIR, "siwasup_all_properties_pre_hubs_20261207.json")

TARGET_PROVINCES = {
    "ชลบุรี",
    "ระยอง",
    "ฉะเชิงเทรา",
    "ภูเก็ต",
    "นครราชสีมา",
    "เชียงใหม่",
    "ราชบุรี",
}

MASTER_SOURCES = [
    ("KBANK", os.path.join(DATA_DIR, "kbank_property_master.json")),
    ("KTB", os.path.join(DATA_DIR, "ktb_property_master.json")),
    ("ALPHA", os.path.join(DATA_DIR, "alpha_property_master.json")),
]


def extract_target_province(prop: dict) -> str:
    for key in ("province_th", "province"):
        val = str(prop.get(key) or "").strip()
        for tp in TARGET_PROVINCES:
            if tp in val:
                return tp
    loc = str(prop.get("location") or "")
    for tp in TARGET_PROVINCES:
        if tp in loc:
            return tp
    return ""


def main():
    if not os.path.exists(BACKUP_JSON):
        shutil.copy2(PROPS_JSON, BACKUP_JSON)
        print(f"[BACKUP] Saved to {BACKUP_JSON}")

    with open(PROPS_JSON, "r", encoding="utf-8") as f:
        existing = json.load(f)

    existing_ids = {str(p.get("id") or "").strip() for p in existing if p.get("id")}
    added_by_bank = Counter()
    added_by_prov = Counter()
    new_items = []

    for bank_label, path in MASTER_SOURCES:
        if not os.path.exists(path):
            print(f"[SKIP] Missing {path}")
            continue
        with open(path, "r", encoding="utf-8") as f:
            items = json.load(f)

        for p in items:
            pid = str(p.get("id") or "").strip()
            if not pid or pid in existing_ids:
                continue
            status = str(p.get("status") or "available").strip().lower()
            if status in ("sold", "sold_archive", "transferred") or p.get("is_image_soldout"):
                continue

            pv = extract_target_province(p)
            if not pv:
                continue

            item = dict(p)
            if not item.get("province_th"):
                item["province_th"] = pv
            if not item.get("province"):
                item["province"] = pv
            item.pop("_eff_price", None)

            existing_ids.add(pid)
            new_items.append(item)
            added_by_bank[bank_label] += 1
            added_by_prov[pv] += 1

    merged = existing + new_items
    payload = json.dumps(merged, ensure_ascii=False, separators=(",", ":"))

    with open(PROPS_JSON, "w", encoding="utf-8") as f:
        f.write(payload)

    js_content = (
        f"const ALL_PROPERTIES_DATA = {payload};\n"
        f"window.SIWASUP_ALL_PROPERTIES = ALL_PROPERTIES_DATA;\n"
        f"window.SIWASUP_PROPERTIES = ALL_PROPERTIES_DATA;\n"
    )
    with open(PROPS_JS, "w", encoding="utf-8") as f:
        f.write(js_content)

    print(f"[DONE] Existing: {len(existing)} + Added: {len(new_items)} = Total: {len(merged)}")
    print("[BY BANK]", dict(added_by_bank))
    print("[BY PROVINCE]", dict(added_by_prov))


if __name__ == "__main__":
    main()
