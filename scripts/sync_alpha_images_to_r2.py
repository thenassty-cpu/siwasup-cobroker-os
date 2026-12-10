# -*- coding: utf-8 -*-
"""Mirror all alphacapamc.com property images in siwasup_all_properties.json to Cloudflare R2 (alpha_images/)."""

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


def mirror_one(url: str):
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
            key = f"alpha_images/{slug}{ext}"
            st = put_object_r2(key, data, final_ctype)
            if 200 <= st < 300:
                return url, f"{CDN_BASE}/{key}"
        except Exception:
            if attempt == 1:
                return url, None
    return url, None


def main():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    shutil.copy2(JSON_PATH, os.path.join(BACKUP_DIR, f"siwasup_all_properties.json.bak_alpha_{ts}"))

    with open(JSON_PATH, encoding="utf-8") as f:
        props = json.load(f)

    urls = set()
    for p in props:
        mi = str(p.get("main_image") or "")
        if "alphacapamc.com" in mi:
            urls.add(mi)
        for g in p.get("gallery") or []:
            gs = str(g or "")
            if "alphacapamc.com" in gs:
                urls.add(gs)

    url_list = sorted(urls)
    print(f"[ALPHA R2 Sync] Found {len(url_list)} unique alphacapamc.com image URLs.", flush=True)

    url_map = {}
    ok_cnt = 0
    fail_cnt = 0
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = {ex.submit(mirror_one, u): u for u in url_list}
        for i, fut in enumerate(as_completed(futs), 1):
            src, dst = fut.result()
            if dst:
                url_map[src] = dst
                ok_cnt += 1
            else:
                fail_cnt += 1
            if i % 250 == 0 or i == len(url_list):
                print(f"  Progress: {i}/{len(url_list)} (ok={ok_cnt}, fail={fail_cnt})", flush=True)

    updated_props = 0
    for p in props:
        changed = False
        mi = str(p.get("main_image") or "")
        if mi in url_map:
            p["main_image"] = url_map[mi]
            changed = True
        gal = p.get("gallery")
        if isinstance(gal, list) and gal:
            new_gal = [url_map.get(str(g or ""), g) for g in gal]
            if new_gal != gal:
                p["gallery"] = new_gal
                changed = True
        if changed:
            updated_props += 1

    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)

    print(f"[ALPHA R2 Sync] DONE! Updated {updated_props} properties ({ok_cnt} images -> R2, {fail_cnt} failed).", flush=True)


if __name__ == "__main__":
    main()
