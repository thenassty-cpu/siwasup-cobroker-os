"""Scan KTB properties for white-background floorplan covers and promote the best exterior photo."""
import base64
import concurrent.futures
import io
import json
import os
import re
import shutil
import ssl
import time
import urllib.request
from datetime import datetime
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSON_PATH = os.path.join(BASE_DIR, "siwasup_all_properties.json")
BACKUP_DIR = os.path.join(BASE_DIR, "backups")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
SSL_CTX = ssl._create_unverified_context()


def fetch_img_bytes(url: str, timeout: int = 8) -> bytes | None:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}, method="GET")
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as r:
            return r.read(6 * 1024 * 1024)
    except Exception:
        return None


def white_ratio_from_bytes(data: bytes) -> float:
    try:
        im = Image.open(io.BytesIO(data)).convert("RGB").resize((64, 64))
        px = list(im.getdata())
        return sum(1 for r, g, b in px if r > 235 and g > 235 and b > 235) / len(px)
    except Exception:
        return -1.0


def make_thumb_b64(data: bytes) -> str | None:
    try:
        im = Image.open(io.BytesIO(data)).convert("RGB")
        im.thumbnail((320, 320))
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=75)
        return base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return None


def pick_exterior_with_gemini(thumbs_b64: list[str]) -> int:
    """Return 0-based index of the best exterior front-of-house photo, or 0 on fallback."""
    if not GEMINI_API_KEY or len(thumbs_b64) <= 1:
        return 0
    parts = [{
        "text": (
            f"You are given {len(thumbs_b64)} property photos numbered 1 to {len(thumbs_b64)}. "
            "Pick the single best EXTERIOR FRONT-OF-HOUSE photo (showing the outside facade/building from the street). "
            "Avoid floorplans, maps, or indoor rooms if an exterior photo exists. "
            "Reply with ONLY the single number (e.g. 1)."
        )
    }]
    for idx, b64 in enumerate(thumbs_b64, 1):
        parts.append({"text": f"Photo {idx}:"})
        parts.append({"inline_data": {"mime_type": "image/jpeg", "data": b64}})

    payload = json.dumps({
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": 0.0, "maxOutputTokens": 16},
    }).encode("utf-8")

    for model in (GEMINI_MODEL, "gemini-3.8-flash"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
        try:
            req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=15) as r:
                res = json.loads(r.read().decode("utf-8"))
                txt = "".join(p.get("text", "") for p in res.get("candidates", [{}])[0].get("content", {}).get("parts", []))
                m = re.search(r"\b(\d+)\b", txt)
                if m:
                    choice = int(m.group(1))
                    if 1 <= choice <= len(thumbs_b64):
                        return choice - 1
        except Exception:
            time.sleep(0.5)
    return 0


def main():
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    os.makedirs(BACKUP_DIR, exist_ok=True)
    shutil.copy2(JSON_PATH, os.path.join(BACKUP_DIR, f"siwasup_all_properties.json.bak_{ts}"))
    js_path = os.path.join(BASE_DIR, "siwasup_all_properties.js")
    if os.path.exists(js_path):
        shutil.copy2(js_path, os.path.join(BACKUP_DIR, f"siwasup_all_properties.js.bak_{ts}"))
    print(f"[Backup] Created backups with timestamp {ts}", flush=True)

    with open(JSON_PATH, "r", encoding="utf-8") as f:
        props = json.load(f)

    ktb_candidates = [
        p for p in props
        if str(p.get("bank_source") or "").upper() == "KTB"
        and p.get("status") not in ("sold_archive", "transferred")
        and len(p.get("gallery") or []) >= 2
        and str(p.get("main_image") or "").startswith("https://")
    ]
    print(f"[Scan] Checking {len(ktb_candidates)} active KTB properties with >=2 gallery images...", flush=True)

    def check_cover(p):
        b = fetch_img_bytes(p["main_image"])
        wr = white_ratio_from_bytes(b) if b else -1.0
        return p, wr

    floorplan_hits = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        for p, wr in ex.map(check_cover, ktb_candidates):
            if wr >= 0.55:
                floorplan_hits.append((p, wr))

    print(f"[Scan] Found {len(floorplan_hits)} KTB properties with floorplan main_image (white >= 55%)", flush=True)

    updated = 0
    for idx, (p, wr) in enumerate(floorplan_hits, 1):
        gal = list(p.get("gallery") or [])[:8]
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
            gal_bytes = list(ex.map(fetch_img_bytes, gal))

        real_photos = []
        for u, b in zip(gal, gal_bytes):
            if not b:
                continue
            u_wr = white_ratio_from_bytes(b)
            if 0.0 <= u_wr < 0.35:
                tb = make_thumb_b64(b)
                if tb:
                    real_photos.append((u, tb))

        if not real_photos:
            continue

        pick_idx = pick_exterior_with_gemini([tb for _, tb in real_photos[:6]])
        best_url = real_photos[pick_idx][0]
        if best_url and best_url != p.get("main_image"):
            p["main_image"] = best_url
            full_gal = list(p.get("gallery") or [])
            if best_url in full_gal:
                full_gal.remove(best_url)
            full_gal.insert(0, best_url)
            p["gallery"] = full_gal
            updated += 1
            print(f"  [{idx}/{len(floorplan_hits)}] {p.get('id')} (cover white={wr:.2f}) -> promoted photo #{pick_idx+1}", flush=True)

    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)

    print(f"[Done] Updated {updated} KTB properties in siwasup_all_properties.json", flush=True)


if __name__ == "__main__":
    main()
