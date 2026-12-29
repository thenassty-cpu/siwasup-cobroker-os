# -*- coding: utf-8 -*-
"""
Phase 1: Unmet Demand Log Matcher & LINE Push Notifier
- Reads data/unmet_demand_log.json (auto-seeds Poppy's Roi Et request if missing)
- Matches 'open' requests against siwasup_all_properties.json
- --dry-run (default): prints matches without sending
- --send: sends LINE Push Message via LINE_CHANNEL_ACCESS_TOKEN and marks status='notified'
"""

import argparse
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG_PATH = os.path.join(ROOT_DIR, "data", "unmet_demand_log.json")
PROPS_PATH = os.path.join(ROOT_DIR, "siwasup_all_properties.json")

SEED_ENTRIES = [
    {
        "id": "UD_20261229_3d7b23_roiet",
        "timestamp": "2026-12-29T21:15:29+07:00",
        "userId": "3d7b23",
        "displayName": "POPPY : 🍒",
        "query": "ร้อยเอ็ด (หาที่ดินร้อยเอ็ดแลพมหาสารคาม)",
        "zone": "ร้อยเอ็ด",
        "category": "ที่ดิน",
        "status": "open",
    }
]


def load_or_seed_log() -> list:
    if not os.path.exists(LOG_PATH):
        os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
        with open(LOG_PATH, "w", encoding="utf-8") as f:
            json.dump(SEED_ENTRIES, f, ensure_ascii=False, indent=2)
        return list(SEED_ENTRIES)
    with open(LOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def match_properties(props: list, zone: str, category: str) -> list:
    zone_l = (zone or "").strip().lower()
    cat_l = (category or "").strip().lower()
    matched = []
    for p in props:
        if str(p.get("status") or "").lower() in ("sold", "transferred", "sold_archive"):
            continue
        loc_blob = " ".join([
            str(p.get("province") or ""),
            str(p.get("location") or ""),
            str(p.get("title") or ""),
        ]).lower()
        if zone_l and zone_l not in loc_blob:
            continue
        if cat_l and cat_l not in str(p.get("category") or "").lower():
            continue
        matched.append(p)
    return matched


def push_line_message(user_id: str, text: str, token: str) -> int:
    url = "https://api.line.me/v2/bot/message/push"
    payload = json.dumps({
        "to": user_id,
        "messages": [{"type": "text", "text": text}],
    }).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.status


def main():
    parser = argparse.ArgumentParser(description="Match and notify unmet demand requests.")
    parser.add_argument("--send", action="store_true", help="Actually send LINE Push Messages")
    args = parser.parse_args()

    logs = load_or_seed_log()
    with open(PROPS_PATH, "r", encoding="utf-8") as f:
        props = json.load(f)

    token = os.environ.get("LINE_CHANNEL_ACCESS_TOKEN", "").strip()
    open_items = [x for x in logs if x.get("status") == "open"]
    print(f"Unmet demand log: {len(logs)} total, {len(open_items)} open")

    changed = False
    for entry in open_items:
        zone = entry.get("zone", "")
        cat = entry.get("category", "")
        hits = match_properties(props, zone, cat)
        all_zone_hits = match_properties(props, zone, "")
        print(f"  - [{entry.get('id')}] {entry.get('displayName')} | zone='{zone}' cat='{cat}' -> {len(hits)} exact ({len(all_zone_hits)} total in {zone})")

        if args.send and hits:
            uid = str(entry.get("userId") or "").strip()
            if not (uid.startswith("U") and len(uid) >= 30):
                print(f"    [SKIP] userId '{uid}' is not a full LINE userId (needs U... from R2)")
                continue
            if not token:
                print("    [SKIP] LINE_CHANNEL_ACCESS_TOKEN env var not set")
                continue
            msg = (
                f"สวัสดีครับคุณ{entry.get('displayName', '')} 🌸 น้องศิวาอัปเดตข้อมูลให้แล้วนะครับ!\n"
                f"ตอนนี้มีทรัพย์โซน '{zone}' เข้ามาใหม่รวม {len(all_zone_hits)} หลัง "
                f"(เฉพาะ '{cat}' {len(hits)} รายการ)\n"
                f"สามารถพิมพ์ '{cat or 'หาบ้าน'} {zone}' เพื่อดูรายการล่าสุดได้เลยครับ"
            )
            status = push_line_message(uid, msg, token)
            if status == 200:
                entry["status"] = "notified"
                entry["notified_at"] = datetime.now(timezone(timedelta(hours=7))).isoformat(timespec="seconds")
                changed = True
                print(f"    [SENT] LINE Push 200 OK -> marked notified")

    if changed:
        with open(LOG_PATH, "w", encoding="utf-8") as f:
            json.dump(logs, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
