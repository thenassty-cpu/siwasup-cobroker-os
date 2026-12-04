"""
Siwasup NPA Bank Commission Rules & Property Override Persistence (R2 Vault + Local Fallback).
Kept modular outside line_gemini_webhook.py to avoid file bloat and enforce strict RBAC.
"""

import json
import math
import os
import re
import threading
from datetime import datetime, timezone, timedelta

_BKK_TZ = timezone(timedelta(hours=7))
_COMMISSION_LOCK = threading.Lock()

_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_LOCAL_RULES_PATH = os.path.join(_BASE_DIR, "data", "bank_commission_rules.json")
_LOCAL_OVERRIDES_PATH = os.path.join(_BASE_DIR, "data", "property_commission_overrides.json")

_R2_RULES_VAULT_KEY = "_vault/bank_commission_rules.json"
_R2_OVERRIDES_VAULT_KEY = "_vault/property_commission_overrides.json"

_R2_RULES_RESTORED = False
_R2_OVERRIDES_RESTORED = False


def _bkk_iso_now() -> str:
    return datetime.now(_BKK_TZ).isoformat(timespec="seconds")


def is_commission_editor(member: dict) -> bool:
    """Only Gool (SW001), Lily (SA002), Ton (SA000), or explicit commissionEditor/executiveAuthority may edit rates."""
    if not isinstance(member, dict):
        return False
    mid = str(member.get("id") or "").strip().lower()
    code = str(member.get("code") or member.get("agent_ref") or "").strip().upper()
    perms = member.get("permissions") or {}
    if mid in ("app_office_001", "app_office_003", "app_office_004"):
        return True
    if code in ("SW001", "SA000", "SA002"):
        return True
    if bool(perms.get("commissionEditor") or perms.get("executiveAuthority") or perms.get("systemAdmin")):
        return True
    return False


def _is_valid_rate(val) -> bool:
    return not isinstance(val, bool) and isinstance(val, (int, float)) and math.isfinite(val) and 0 < val <= 1


def _validate_rules_server_side(rules: dict) -> list:
    """Defense-in-depth server-side validation for bank_commission_rules.json."""
    errors = []
    if not isinstance(rules, dict):
        return ["Payload must be a JSON object"]
    for req_key in ("taxModes", "payoutPolicies", "partners"):
        if not isinstance(rules.get(req_key), dict) or not rules.get(req_key):
            errors.append(f"Missing or empty '{req_key}'")
    partners = rules.get("partners") or {}
    if isinstance(partners, dict):
        for p_code, p_obj in partners.items():
            if not isinstance(p_obj, dict):
                errors.append(f"Partner '{p_code}' must be an object")
                continue
            if p_obj.get("partnerCode") != p_code:
                errors.append(f"Partner key '{p_code}' mismatches partnerCode '{p_obj.get('partnerCode')}'")
            c_rule = p_obj.get("commissionRule") or {}
            rtype = c_rule.get("type")
            if rtype == "FLAT":
                if not _is_valid_rate(c_rule.get("rate")):
                    errors.append(f"Partner '{p_code}' FLAT rate must be in (0, 1]")
            elif rtype == "WHOLE_TIER":
                for idx, t in enumerate(c_rule.get("tiers") or []):
                    if not _is_valid_rate((t or {}).get("rate")):
                        errors.append(f"Partner '{p_code}' tier[{idx}] rate must be in (0, 1]")
            elif rtype == "PROGRESSIVE_SLAB":
                for idx, b in enumerate(c_rule.get("brackets") or []):
                    if not _is_valid_rate((b or {}).get("rate")):
                        errors.append(f"Partner '{p_code}' bracket[{idx}] rate must be in (0, 1]")
            elif rtype == "MATRIX_PRICE_GRADE":
                for r_idx, row in enumerate(c_rule.get("rows") or []):
                    for g, val in ((row or {}).get("ratesByGrade") or {}).items():
                        if not _is_valid_rate(val):
                            errors.append(f"Partner '{p_code}' row[{r_idx}].{g} rate must be in (0, 1]")
            elif rtype == "MATRIX_PRICE_METRIC":
                for r_idx, row in enumerate(c_rule.get("rows") or []):
                    for c_idx, col in enumerate((row or {}).get("columns") or []):
                        if not _is_valid_rate((col or {}).get("rate")):
                            errors.append(f"Partner '{p_code}' row[{r_idx}].col[{c_idx}] rate must be in (0, 1]")
    return errors


def load_commission_rules(fetch_r2_json=None) -> dict:
    global _R2_RULES_RESTORED
    with _COMMISSION_LOCK:
        if not _R2_RULES_RESTORED and os.environ.get("PORT") and callable(fetch_r2_json):
            try:
                cloud = fetch_r2_json(_R2_RULES_VAULT_KEY, timeout=10)
                if isinstance(cloud, dict) and isinstance(cloud.get("partners"), dict) and cloud.get("partners"):
                    os.makedirs(os.path.dirname(_LOCAL_RULES_PATH), exist_ok=True)
                    with open(_LOCAL_RULES_PATH, "w", encoding="utf-8") as f:
                        json.dump(cloud, f, ensure_ascii=False, indent=2)
                    _R2_RULES_RESTORED = True
                    return cloud
            except Exception as e:
                print(f"[CommissionAPI] R2 rules restore note: {e}")

        if os.path.exists(_LOCAL_RULES_PATH):
            with open(_LOCAL_RULES_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
    return {"schemaVersion": "1.0.0", "partners": {}}


def save_commission_rules(rules: dict, acting_member: dict, put_object_r2=None) -> tuple:
    errs = _validate_rules_server_side(rules)
    if errs:
        return False, {"error": "ข้อมูลกติกาไม่ถูกต้อง", "details": errs}

    actor_label = str(acting_member.get("name") or acting_member.get("code") or "Admin").strip()
    ann = rules.get("announcement")
    if not isinstance(ann, dict):
        ann = {}
    ann["updatedAt"] = _bkk_iso_now()
    ann["updatedBy"] = actor_label
    rules["announcement"] = ann

    raw_bytes = json.dumps(rules, ensure_ascii=False, indent=2).encode("utf-8")
    with _COMMISSION_LOCK:
        os.makedirs(os.path.dirname(_LOCAL_RULES_PATH), exist_ok=True)
        with open(_LOCAL_RULES_PATH, "wb") as f:
            f.write(raw_bytes)
        if callable(put_object_r2):
            st = put_object_r2(_R2_RULES_VAULT_KEY, raw_bytes, "application/json; charset=utf-8")
            if st not in (200, 201, 204):
                return False, {"error": f"อัปโหลดตารางเรตขึ้น Cloud R2 ไม่สำเร็จ (HTTP {st})"}
    return True, {"status": "success", "updatedAt": ann["updatedAt"], "updatedBy": actor_label}


def load_property_overrides(fetch_r2_json=None) -> dict:
    global _R2_OVERRIDES_RESTORED
    with _COMMISSION_LOCK:
        if not _R2_OVERRIDES_RESTORED and os.environ.get("PORT") and callable(fetch_r2_json):
            try:
                cloud = fetch_r2_json(_R2_OVERRIDES_VAULT_KEY, timeout=10)
                if isinstance(cloud, dict) and isinstance(cloud.get("items"), dict):
                    os.makedirs(os.path.dirname(_LOCAL_OVERRIDES_PATH), exist_ok=True)
                    with open(_LOCAL_OVERRIDES_PATH, "w", encoding="utf-8") as f:
                        json.dump(cloud, f, ensure_ascii=False, indent=2)
                    _R2_OVERRIDES_RESTORED = True
                    return cloud
            except Exception as e:
                print(f"[CommissionAPI] R2 overrides restore note: {e}")

        if os.path.exists(_LOCAL_OVERRIDES_PATH):
            try:
                with open(_LOCAL_OVERRIDES_PATH, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict) and isinstance(data.get("items"), dict):
                    return data
            except Exception:
                pass
    return {"updatedAt": "", "items": {}}


def _parse_finite_float(val):
    if isinstance(val, bool):
        return None
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None
    return num if math.isfinite(num) else None


def save_property_override(prop_id: str, patch: dict, acting_member: dict, fetch_r2_json=None, put_object_r2=None) -> tuple:
    pid = str(prop_id or "").strip()
    if not pid or not re.fullmatch(r"[A-Za-z0-9_.\-]{1,64}", pid):
        return False, {"error": "รหัสทรัพย์ไม่ถูกต้อง"}
    if not isinstance(patch, dict):
        return False, {"error": "รูปแบบข้อมูลไม่ถูกต้อง"}

    clean = {}
    if "estimatedLandTax" in patch:
        val = patch["estimatedLandTax"]
        if val is None or val == "":
            clean["estimatedLandTax"] = None
        else:
            num = _parse_finite_float(val)
            if num is None or num < 0 or num > 1_000_000_000:
                return False, {"error": "ค่าประมาณการภาษีที่ดินต้องเป็นตัวเลขไม่ติดลบ"}
            clean["estimatedLandTax"] = round(num, 2)

    if "grade" in patch:
        g = str(patch["grade"] or "").strip().upper()
        if g and g not in ("GOLD", "SILVER"):
            return False, {"error": "เกรดทรัพย์ต้องเป็น GOLD หรือ SILVER"}
        clean["grade"] = g or None

    if "overrideRate" in patch:
        r = patch["overrideRate"]
        if r is None or r == "":
            clean["overrideRate"] = None
        else:
            num = _parse_finite_float(r)
            if num is None or num < 0 or num > 1:
                return False, {"error": "overrideRate ต้องเป็นตัวเลขระหว่าง 0 ถึง 1 (เช่น 0.025 สำหรับ 2.5%)"}
            clean["overrideRate"] = num

    if "overrideGross" in patch:
        g_amt = patch["overrideGross"]
        if g_amt is None or g_amt == "":
            clean["overrideGross"] = None
        else:
            num = _parse_finite_float(g_amt)
            if num is None or num < 0 or num > 1_000_000_000:
                return False, {"error": "overrideGross ต้องเป็นตัวเลขไม่ติดลบ"}
            clean["overrideGross"] = round(num, 2)

    if "note" in patch:
        clean["note"] = str(patch["note"] or "").strip()[:300]

    actor_label = str(acting_member.get("name") or acting_member.get("code") or "Admin").strip()
    now_iso = _bkk_iso_now()

    store = load_property_overrides(fetch_r2_json)
    with _COMMISSION_LOCK:
        items = store.setdefault("items", {})
        existing = items.get(pid) if isinstance(items.get(pid), dict) else {}
        merged = {**existing, **clean, "updatedAt": now_iso, "updatedBy": actor_label}
        items[pid] = merged
        store["updatedAt"] = now_iso

        raw_bytes = json.dumps(store, ensure_ascii=False, indent=2).encode("utf-8")
        os.makedirs(os.path.dirname(_LOCAL_OVERRIDES_PATH), exist_ok=True)
        with open(_LOCAL_OVERRIDES_PATH, "wb") as f:
            f.write(raw_bytes)
        if callable(put_object_r2):
            st = put_object_r2(_R2_OVERRIDES_VAULT_KEY, raw_bytes, "application/json; charset=utf-8")
            if st not in (200, 201, 204):
                return False, {"error": f"อัปโหลดข้อมูล Override ขึ้น Cloud R2 ไม่สำเร็จ (HTTP {st})"}

    return True, {"status": "success", "propertyId": pid, "override": merged}
