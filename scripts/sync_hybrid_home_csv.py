# -*- coding: utf-8 -*-
"""
Fetch Hybrid Home (Bangkok Asset) public Google Sheet CSV and save to data/hybrid_home_sandbox.json.
Does NOT merge into siwasup_all_properties.json (awaiting photos & Gool's Option 1 vs Option 2).
"""

import csv
import io
import json
import os
import ssl
import sys
import urllib.request
from collections import Counter

if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT_DIR, "data", "hybrid_home_sandbox.json")
CSV_URL = "https://docs.google.com/spreadsheets/d/1UKL_dSmorC_vVQv3KtpChkhHzhKCdpO3g42mauWt-4g/export?format=csv&gid=0"


def main():
    ctx = ssl.create_default_context()
    req = urllib.request.Request(CSV_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx, timeout=20) as resp:
        raw_text = resp.read().decode("utf-8-sig")

    reader = csv.reader(io.StringIO(raw_text))
    rows = list(reader)

    # Find header row containing BOTH "รหัสทรัพย์" and "ชื่อหมู่บ้าน"
    header_idx = 0
    for i, row in enumerate(rows[:10]):
        joined = " ".join(row)
        if "รหัสทรัพย์" in joined and "ชื่อหมู่บ้าน" in joined:
            header_idx = i
            break

    # Preserve existing photos/approved flags if sandbox JSON already exists
    prev_by_code = {}
    if os.path.exists(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as pf:
                prev_data = json.load(pf)
            prev_items = prev_data.get("items", []) if isinstance(prev_data, dict) else (prev_data if isinstance(prev_data, list) else [])
            for pitem in prev_items:
                pcode = str(pitem.get("code") or "").strip()
                if pcode:
                    prev_by_code[pcode] = {
                        "photos": list(pitem.get("photos") or []),
                        "approved": bool(pitem.get("approved", False)),
                    }
        except Exception:
            pass

    headers = [h.strip() or f"col_{j}" for j, h in enumerate(rows[header_idx])]
    col_idx = {h: j for j, h in enumerate(headers)}

    def _cell(row, key_part):
        for h, j in col_idx.items():
            if key_part in h:
                return row[j].strip() if j < len(row) else ""
        return ""

    items = []
    for r in rows[header_idx + 1:]:
        code = _cell(r, "รหัสทรัพย์")
        if not code or not code[0].isdigit():
            continue
        prev_meta = prev_by_code.get(code, {})
        items.append({
            "id": f"HH-{code}",
            "code": code,
            "project_name": _cell(r, "ชื่อหมู่บ้าน"),
            "house_no": _cell(r, "เลขที่ทรัพย์"),
            "price": _cell(r, "ราคาขาย"),
            "discount": _cell(r, "ส่วนลด"),
            "special_price": _cell(r, "ราคาพิเศษ"),
            "status": _cell(r, "สถานะ"),
            "comm": _cell(r, "Comm"),
            "booking_date": _cell(r, "วันที่จอง"),
            "credit_update": _cell(r, "Update สถานะสินเชื่อ"),
            "location_url": _cell(r, "Location"),
            "note": _cell(r, "หมายเหตุ"),
            "photos": prev_meta.get("photos", []),
            "approved": prev_meta.get("approved", False),
        })

    from datetime import datetime, timezone, timedelta
    bkk_now = datetime.now(timezone(timedelta(hours=7))).isoformat(timespec="seconds")
    payload = {
        "updated_at": bkk_now,
        "sheet_url": "https://docs.google.com/spreadsheets/d/1UKL_dSmorC_vVQv3KtpChkhHzhKCdpO3g42mauWt-4g/edit?gid=0#gid=0",
        "count": len(items),
        "items": items,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    status_counts = Counter(x.get("status") or "-" for x in items)
    print(f"Hybrid Home CSV synced: {len(items)} rows -> {OUT_PATH}")
    if status_counts:
        print(f"Status breakdown: {dict(status_counts)}")


if __name__ == "__main__":
    main()
