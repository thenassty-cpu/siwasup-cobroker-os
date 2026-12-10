# -*- coding: utf-8 -*-
"""
Generic Bank Image R2 Mirror (Siwasup Co-Broker OS)

Mirrors all external main_image + gallery URLs for specified bank_source(s)
to Cloudflare R2 (<bank_lower>_images/<sha1><ext>) and updates siwasup_all_properties.json.

Usage:
  python scripts/sync_bank_images_to_r2.py --banks KKP PAMCO
"""

import argparse
import hashlib
import json
import os
import shutil
import ssl
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))

from overnight_r2_crawler import put_object_r2
from sync_ktb_images_to_r2 import detect_ext_and_ctype

JSON_PATH = os.path.join(ROOT_DIR, "siwasup_all_properties.json")
BACKUP_DIR = os.path.join(ROOT_DIR, "backups")
CDN_BASE = "https://assets.siwasup.com"

SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE


def mirror_one(url: str, folder: str):
    slug = hashlib.sha1(url.encode("utf-8")).hexdigest()[:18]
    for attempt in range(2):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
            )
            with urllib.request.urlopen(req, context=SSL_CTX, timeout=20) as r:
                data = r.read()
                ctype = r.headers.get("Content-Type", "")
            if len(data) < 500:
                return url, None
            ext, final_ctype = detect_ext_and_ctype(data, ctype)
            key = f"{folder}/{slug}{ext}"
            st = put_object_r2(key, data, final_ctype)
            if 200 <= st < 300:
                return url, f"{CDN_BASE}/{key}"
        except Exception:
            if attempt == 1:
                return url, None
    return url, None


def main():
    parser = argparse.ArgumentParser(description="Mirror bank property images to Cloudflare R2.")
    parser.add_argument("--banks", nargs="+", required=True, help="Bank sources to mirror, e.g. KKP PAMCO")
    parser.add_argument("--workers", type=int, default=12, help="Concurrent worker threads (default: 12)")
    args = parser.parse_args()

    target_banks = {b.strip().upper() for b in args.banks}
    os.makedirs(BACKUP_DIR, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    tag = "_".join(sorted(target_banks)).lower()
    shutil.copy2(JSON_PATH, os.path.join(BACKUP_DIR, f"siwasup_all_properties.json.bak_{tag}_{ts}"))

    with open(JSON_PATH, encoding="utf-8") as f:
        props = json.load(f)

    url_to_folder = {}
    for p in props:
        bank = str(p.get("bank_source") or "").strip().upper()
        if bank not in target_banks:
            continue
        if p.get("status") in ("sold_archive", "transferred", "auction_hidden"):
            continue
        folder = f"{bank.lower()}_images"
        for u in [p.get("main_image")] + (p.get("gallery") or []):
            us = str(u or "").strip()
            if us.startswith("https://") and not us.startswith(f"{CDN_BASE}/"):
                url_to_folder.setdefault(us, folder)

    items = sorted(url_to_folder.items())
    print(f"[R2 Sync:{','.join(sorted(target_banks))}] Found {len(items)} unique external image URLs.", flush=True)

    url_map = {}
    ok_cnt = 0
    fail_cnt = 0
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(mirror_one, u, fld): u for u, fld in items}
        for i, fut in enumerate(as_completed(futs), 1):
            src, dst = fut.result()
            if dst:
                url_map[src] = dst
                ok_cnt += 1
            else:
                fail_cnt += 1
            if i % 300 == 0 or i == len(items):
                print(f"  Progress: {i}/{len(items)} (ok={ok_cnt}, fail={fail_cnt})", flush=True)

    updated_props = 0
    for p in props:
        bank = str(p.get("bank_source") or "").strip().upper()
        if bank not in target_banks:
            continue
        changed = False
        mi = str(p.get("main_image") or "").strip()
        if mi in url_map:
            p["main_image"] = url_map[mi]
            changed = True
        gal = p.get("gallery")
        if isinstance(gal, list) and gal:
            new_gal = [url_map.get(str(g or "").strip(), g) for g in gal]
            if new_gal != gal:
                p["gallery"] = new_gal
                changed = True
        if changed:
            updated_props += 1

    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)

    print(f"[R2 Sync:{','.join(sorted(target_banks))}] DONE! Updated {updated_props} properties ({ok_cnt} images -> R2, {fail_cnt} failed).", flush=True)


if __name__ == "__main__":
    main()
