# -*- coding: utf-8 -*-
"""
Proactive Sold-Out Focus Alert (Siwasup Co-Broker OS)

Checks data/client_tracking.json (last 15 days) against sold_archive / transferred /
is_image_soldout properties in siwasup_all_properties.json. When an agent/client is
actively focusing on a newly sold property, sends a LINE Push notification to that
agent (mapped via data/lobby_applicants.json) with deduplication in
data/soldout_alerts_sent.json.

Usage:
  python scripts/notify_soldout_focus.py            # Dry-run preview (default)
  python scripts/notify_soldout_focus.py --send     # Send LINE Push notifications
"""

import argparse
import json
import os
import time
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROPS_PATH = os.path.join(ROOT_DIR, "siwasup_all_properties.json")
TRACKING_PATH = os.path.join(ROOT_DIR, "data", "client_tracking.json")
LOBBY_PATH = os.path.join(ROOT_DIR, "data", "lobby_applicants.json")
SENT_LOG_PATH = os.path.join(ROOT_DIR, "data", "soldout_alerts_sent.json")
CONFIG_PATH = os.path.join(ROOT_DIR, "config.json")


def load_line_token() -> str:
    tok = os.environ.get("LINE_ACCESS_TOKEN", "").strip()
    if tok:
        return tok
    if os.path.exists(CONFIG_PATH):
        try:
            cfg = json.load(open(CONFIG_PATH, encoding="utf-8"))
            return str(cfg.get("LINE_ACCESS_TOKEN") or "").strip()
        except Exception:
            pass
    return ""


def load_agent_line_map() -> dict:
    """Map agent_ref (e.g. SW001, SA001) -> LINE userId from lobby_applicants.json."""
    mapping = {}
    if not os.path.exists(LOBBY_PATH):
        return mapping
    try:
        lobby = json.load(open(LOBBY_PATH, encoding="utf-8"))
        for m in lobby.get("approved") or []:
            uid = str(m.get("lineUserId") or "").strip()
            if not uid:
                continue
            for key in ("agent_code", "agentCode", "agent_ref", "member_code", "code"):
                val = str(m.get(key) or "").strip().upper()
                if val:
                    mapping[val] = {"lineUserId": uid, "name": m.get("nickname") or m.get("name") or val}
    except Exception:
        pass
    return mapping


def send_line_push(token: str, to_uid: str, text: str) -> bool:
    url = "https://api.line.me/v2/bot/message/push"
    payload = json.dumps({"to": to_uid, "messages": [{"type": "text", "text": text}]}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return 200 <= resp.status < 300
    except Exception as e:
        print(f"[LINE Push Error] {to_uid}: {e}")
        return False


def main():
    parser = argparse.ArgumentParser(description="Notify agents when a focused property becomes sold_archive.")
    parser.add_argument("--send", action="store_true", help="Actually send LINE Push messages (default is dry-run)")
    parser.add_argument("--days", type=int, default=15, help="Lookback window in days (default: 15)")
    args = parser.parse_args()

    if not os.path.exists(PROPS_PATH) or not os.path.exists(TRACKING_PATH):
        print("[SoldOut Focus] Missing siwasup_all_properties.json or data/client_tracking.json.")
        return

    props = json.load(open(PROPS_PATH, encoding="utf-8"))
    sold_map = {}
    for p in props:
        if p.get("status") in ("sold_archive", "transferred") or p.get("is_image_soldout"):
            pid = str(p.get("id") or "").strip().upper()
            code = str(p.get("code") or "").strip().upper()
            if pid:
                sold_map[pid] = p
            if code:
                sold_map[code] = p

    tracking = json.load(open(TRACKING_PATH, encoding="utf-8"))
    cutoff_ts = time.time() - (args.days * 86400)

    sent_log = {}
    if os.path.exists(SENT_LOG_PATH):
        try:
            sent_log = json.load(open(SENT_LOG_PATH, encoding="utf-8"))
        except Exception:
            sent_log = {}

    agent_map = load_agent_line_map()
    alerts = []

    events = tracking.get("events") or []
    seen_pairs = set()
    for ev in events:
        if not isinstance(ev, dict):
            continue
        ts = float(ev.get("ts") or ev.get("timestamp") or 0)
        if ts and ts < cutoff_ts:
            continue
        raw_pid = str(ev.get("prop_id") or ev.get("property_id") or "").strip().upper()
        if not raw_pid or raw_pid not in sold_map:
            continue
        ag_ref = str(ev.get("agent_ref") or ev.get("ref") or "").strip().upper()
        if not ag_ref:
            continue
        dedup_key = f"{ag_ref}:{raw_pid}"
        if dedup_key in sent_log or dedup_key in seen_pairs:
            continue
        seen_pairs.add(dedup_key)
        prop = sold_map[raw_pid]
        client_label = ev.get("client_name") or ev.get("avatar") or ev.get("visitor_id") or "ลูกค้าของคุณ"
        alerts.append((dedup_key, ag_ref, client_label, prop))

    print(f"[SoldOut Focus] Sold pool={len(sold_map)} | Events={len(events)} | Pending Alerts={len(alerts)}")
    token = load_line_token() if args.send else ""
    sent_count = 0

    for dedup_key, ag_ref, client_label, prop in alerts:
        pid = prop.get("id") or prop.get("code")
        title = prop.get("title") or pid
        loc = prop.get("location") or "-"
        msg = (
            f"⚠️ แจ้งเตือนทรัพย์ขายแล้ว / ตัดสต๊อก\n"
            f"รหัส: {pid}\n"
            f"ทรัพย์: {title}\n"
            f"ทำเล: {loc}\n\n"
            f"พบว่า {client_label} (ลิงก์ของ {ag_ref}) เพิ่งเปิดดู/โฟกัสหลังนี้อยู่ "
            f"กรุณาเช็กก่อนนัดเปิดบ้านหรือแนะนำหลังใกล้เคียงแทนนะครับ"
        )
        ag_info = agent_map.get(ag_ref)
        if not args.send:
            print(f"  [DRY-RUN] -> {ag_ref} ({ag_info['lineUserId'] if ag_info else 'NO_LINE_UID'}): {pid} (client={client_label})")
            continue
        if not ag_info or not token:
            print(f"  [SKIP] {dedup_key}: missing LINE UID or LINE_ACCESS_TOKEN")
            continue
        if send_line_push(token, ag_info["lineUserId"], msg):
            sent_log[dedup_key] = int(time.time())
            sent_count += 1
            print(f"  [SENT] -> {ag_ref}: {pid}")

    if args.send and sent_count > 0:
        os.makedirs(os.path.dirname(SENT_LOG_PATH), exist_ok=True)
        with open(SENT_LOG_PATH, "w", encoding="utf-8") as f:
            json.dump(sent_log, f, ensure_ascii=False, indent=2)
        print(f"[SoldOut Focus] Sent {sent_count} alerts.")


if __name__ == "__main__":
    main()
