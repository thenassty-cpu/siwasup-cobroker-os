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
import random
import shutil
import ssl
import subprocess
import sys
import time
import urllib.error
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


def _build_headers(url: str) -> dict:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    }
    if "kasikornbank.com" in url:
        headers["Referer"] = "https://www.kasikornbank.com/"
    elif "kkpfg.com" in url:
        headers["Referer"] = "https://kkppropify.kkpfg.com/"
    return headers


def _fetch_via_curl(url: str, headers: dict):
    cmd = [
        "curl.exe", "-sSL", "--max-time", "25",
        "-A", headers.get("User-Agent", "Mozilla/5.0"),
        "-w", "\n%{http_code}",
    ]
    if headers.get("Referer"):
        cmd.extend(["-e", headers["Referer"]])
    cmd.append(url)
    res = subprocess.run(cmd, capture_output=True)
    raw = res.stdout or b""
    idx = raw.rfind(b"\n")
    if idx == -1:
        return b"", (0 if res.returncode else 200)
    body = raw[:idx]
    try:
        code = int(raw[idx + 1:].strip())
    except ValueError:
        code = 0
    return body, code


def mirror_one(url: str, folder: str, delay: float = 0.0):
    slug = hashlib.sha1(url.encode("utf-8")).hexdigest()[:18]
    use_curl_first = ("kkpfg.com" in url or "kasikornbank.com" in url)
    for attempt in range(2):
        try:
            if delay > 0:
                time.sleep(random.uniform(delay * 0.6, delay * 1.5))
            hdrs = _build_headers(url)
            ctype = ""
            if use_curl_first:
                data, code = _fetch_via_curl(url, hdrs)
                if code in (403, 429):
                    if attempt == 0:
                        time.sleep(2.5)
                        continue
                    return url, None, code
                if code < 200 or code >= 300:
                    if attempt == 1:
                        return url, None, code
                    continue
            else:
                req = urllib.request.Request(url, headers=hdrs)
                with urllib.request.urlopen(req, context=SSL_CTX, timeout=20) as r:
                    data = r.read()
                    ctype = r.headers.get("Content-Type", "")
            if len(data) < 500:
                return url, None, 0
            ext, final_ctype = detect_ext_and_ctype(data, ctype)
            key = f"{folder}/{slug}{ext}"
            st = put_object_r2(key, data, final_ctype)
            if 200 <= st < 300:
                return url, f"{CDN_BASE}/{key}", 200
        except urllib.error.HTTPError as he:
            if he.code in (403, 429):
                use_curl_first = True
                if attempt == 0:
                    time.sleep(2.5)
                    continue
                return url, None, he.code
            if attempt == 1:
                return url, None, he.code
        except Exception:
            if attempt == 1:
                return url, None, -1
    return url, None, -1


def main():
    parser = argparse.ArgumentParser(description="Mirror bank property images to Cloudflare R2.")
    parser.add_argument("--banks", nargs="+", required=True, help="Bank sources to mirror, e.g. KKP PAMCO")
    parser.add_argument("--workers", type=int, default=12, help="Concurrent worker threads (default: 12)")
    parser.add_argument("--main-only", action="store_true", help="Only mirror main_image (skip gallery)")
    parser.add_argument("--delay", type=float, default=0.0, help="Polite per-request jitter delay in seconds")
    parser.add_argument("--backoff-limit", type=int, default=15, help="Stop after N consecutive 403/429 blocks (0 = disable)")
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
        candidate_urls = [p.get("main_image")] if args.main_only else ([p.get("main_image")] + (p.get("gallery") or []))
        for u in candidate_urls:
            us = str(u or "").strip()
            if us.startswith("https://") and not us.startswith(f"{CDN_BASE}/"):
                url_to_folder.setdefault(us, folder)

    items = sorted(url_to_folder.items())
    print(f"[R2 Sync:{','.join(sorted(target_banks))}] Found {len(items)} unique external image URLs (main_only={args.main_only}, workers={args.workers}, delay={args.delay}s).", flush=True)

    url_map = {}
    ok_cnt = 0
    fail_cnt = 0
    consecutive_blocks = 0
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(mirror_one, u, fld, args.delay): u for u, fld in items}
        for i, fut in enumerate(as_completed(futs), 1):
            src, dst, code = fut.result()
            if dst:
                url_map[src] = dst
                ok_cnt += 1
                consecutive_blocks = 0
            else:
                fail_cnt += 1
                if code in (403, 429):
                    consecutive_blocks += 1
                    if args.backoff_limit > 0 and consecutive_blocks >= args.backoff_limit:
                        print(f"  [BACKOFF STOP] Detected {consecutive_blocks} consecutive {code} blocks. Saving {ok_cnt} completed images safely...", flush=True)
                        for pending_f in futs:
                            pending_f.cancel()
                        break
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
