"""Shortlink management & R2 Vault persistence for Siwasup LINE Bot."""
import hashlib
import hmac
import json
import os
import threading
import time
import urllib.request
from datetime import datetime, timezone, timedelta

_TH_TZ = timezone(timedelta(hours=7))
_SHORTLINK_LOCK = threading.RLock()

_CFG = {
    "data_dir": os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data"),
    "admin_secret": "SiwasupAdmin2026_SecureKey_99",
    "public_base_url": "https://siwasup-cobroker-os.onrender.com",
    "put_object_r2": None,
}
_R2_SHORTLINKS_RESTORED = False


def configure_shortlinks(data_dir: str, admin_secret: str, public_base_url: str, put_object_r2=None):
    """Configure storage path, R2 vault key, and base URL for shortlink operations."""
    _CFG["data_dir"] = data_dir
    _CFG["admin_secret"] = admin_secret or _CFG["admin_secret"]
    _CFG["public_base_url"] = (public_base_url or _CFG["public_base_url"]).rstrip("/")
    _CFG["put_object_r2"] = put_object_r2


def _shortlinks_path() -> str:
    return os.path.join(_CFG["data_dir"], "shortlinks.json")


def _r2_shortlinks_key() -> str:
    digest = hmac.new(
        _CFG["admin_secret"].encode("utf-8"),
        b"siwasup_shortlinks_vault_v1",
        hashlib.sha256,
    ).hexdigest()[:32]
    return f"_vault/shortlinks_{digest}.json"


def load_shortlinks() -> dict:
    """Load shortlink mappings from local disk, restoring from R2 Vault on cold start."""
    global _R2_SHORTLINKS_RESTORED
    sl_path = _shortlinks_path()
    with _SHORTLINK_LOCK:
        store = {}
        if os.path.exists(sl_path):
            try:
                with open(sl_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, dict):
                        store = data
            except Exception:
                pass
        if not _R2_SHORTLINKS_RESTORED:
            try:
                req = urllib.request.Request(
                    f"https://assets.siwasup.com/{_r2_shortlinks_key()}?t={int(time.time())}",
                    headers={"User-Agent": "SiwasupSync/1.0"},
                )
                with urllib.request.urlopen(req, timeout=8) as r:
                    r2_data = json.loads(r.read().decode("utf-8"))
                    _R2_SHORTLINKS_RESTORED = True
                    if isinstance(r2_data, dict) and r2_data:
                        merged = dict(r2_data)
                        merged.update(store)
                        store = merged
                        os.makedirs(_CFG["data_dir"], exist_ok=True)
                        tmp_p = sl_path + ".tmp"
                        with open(tmp_p, "w", encoding="utf-8") as tf:
                            json.dump(store, tf, ensure_ascii=False)
                        os.replace(tmp_p, sl_path)
            except Exception:
                pass
        return store


def create_shortlink(target_url: str, agent_ref: str = "", public_base_url: str = "") -> str:
    """Create or reuse a deterministic 8-char /g/<code> shortlink for assets.siwasup.com URLs."""
    target = str(target_url or "").strip()
    if not target.startswith("https://assets.siwasup.com/"):
        return target
    code = hashlib.sha256(target.encode("utf-8")).hexdigest()[:8]
    sl_path = _shortlinks_path()
    with _SHORTLINK_LOCK:
        store = load_shortlinks()
        existing = store.get(code)
        if not existing or existing.get("url") != target:
            store[code] = {
                "url": target,
                "ref": str(agent_ref or ""),
                "created_at": datetime.now(_TH_TZ).strftime("%Y-%m-%d %H:%M:%S"),
            }
            try:
                os.makedirs(_CFG["data_dir"], exist_ok=True)
                tmp_p = sl_path + ".tmp"
                with open(tmp_p, "w", encoding="utf-8") as tf:
                    json.dump(store, tf, ensure_ascii=False)
                os.replace(tmp_p, sl_path)
            except Exception as _se:
                print(f"[Shortlink Save Warn]: {_se}")
            put_r2 = _CFG.get("put_object_r2")
            if put_r2:
                payload_bytes = json.dumps(store, ensure_ascii=False).encode("utf-8")
                r2_key = _r2_shortlinks_key()

                def _sync_sl(b=payload_bytes, k=r2_key, fn=put_r2):
                    try:
                        fn(k, b, "application/json; charset=utf-8")
                    except Exception as _r2e:
                        print(f"[Shortlink R2 Warn]: {_r2e}")

                threading.Thread(target=_sync_sl, daemon=True).start()
    base = (public_base_url or _CFG["public_base_url"]).rstrip("/")
    return f"{base}/g/{code}"
