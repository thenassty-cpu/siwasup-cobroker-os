"""
Siwasup V3 Hybrid NLU Router & Zero-Dependency Gemini Structured Extractor
Option B Modular Pipeline:
- < 5ms Hybrid Router (direct_id / fast_path incl. Thai no-space / gemini)
- Zero-dependency Gemini REST Client (urllib.request, thinkingBudget=0, timeout=2.5s)
- Bounded stateless @lru_cache(maxsize=512)
- Multi-turn V2_SESSIONS context merger (never cached across users)
"""

from __future__ import annotations

import json
import os
import re
import threading
import urllib.error
import urllib.request
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Iterable, List, Optional, Set, Tuple


PROPERTY_ID_RE = re.compile(r"^[A-Z]{2,6}-?\d{4,}$", re.IGNORECASE)

COMPLEX_TRIGGER_RE = re.compile(
    r"ใกล้|bts|mrt|arl|รถไฟฟ้า|แอร์พอร์ตลิงก์|สายสี|ผ่อน|เลี้ยง|สัตว์|มุม|รีโนเวท|ปรับปรุง|พร้อมอยู่|"
    r"น้ำไม่ท่วม|ไม่ท่วม|จอดรถ|งบ|ล้าน|ไม่เกิน|ต่ำกว่า|ตั้งแต่|แถว|โซน|อยากได้|แนะนำ|เปรียบเทียบ|"
    r"สระว่ายน้ำ|ฟิตเนส|เฟอร์|ห้องมุม|หลังมุม|แปลงมุม|ถนน|ถ\.|ซอย|แยก|ตัดใหม่",
    re.IGNORECASE,
)

# Map Gemini/Thai type variations -> canonical PropertyEngine norm_type
_TYPE_SYNONYMS: Dict[str, str] = {
    "บ้านเดี่ยว": "บ้านเดี่ยว",
    "บ้านเดียว": "บ้านเดี่ยว",
    "บ้านพักอาศัย": "บ้านเดี่ยว",
    "บ้านแฝด": "บ้านแฝด",
    "ทาวน์เฮ้าส์": "ทาวน์โฮม",
    "ทาวน์เฮาส์": "ทาวน์โฮม",
    "ทาวน์โฮม": "ทาวน์โฮม",
    "บ้านแถว": "ทาวน์โฮม",
    "คอนโด": "คอนโด",
    "คอนโดมิเนียม": "คอนโด",
    "ห้องชุด": "คอนโด",
    "อาคารชุด": "คอนโด",
    "อาคารพาณิชย์": "อาคารพาณิชย์",
    "ตึกแถว": "อาคารพาณิชย์",
    "โฮมออฟฟิศ": "อาคารพาณิชย์",
    "ที่ดิน": "ที่ดิน",
    "ที่ดินเปล่า": "ที่ดิน",
}

VALID_FEATURES: Set[str] = {
    "NEAR_TRANSIT",
    "DIRECT_INSTALL",
    "PET_FRIENDLY",
    "CORNER_UNIT",
    "RENOVATED",
    "NO_FLOOD",
}

VALID_SUBTYPES: Set[str] = {"โรงแรม", "โกดัง", "หอพัก", "สำนักงาน"}


@dataclass
class SearchFilter:
    province: Optional[str] = None
    district: Optional[str] = None
    zone: Optional[str] = None
    norm_types: List[str] = field(default_factory=list)
    sub_type: Optional[str] = None
    min_p: Optional[int] = None
    max_p: Optional[int] = None
    features: List[str] = field(default_factory=list)
    min_parking: Optional[int] = None
    extra_keywords: List[str] = field(default_factory=list)
    sort_by_distance: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return {
            "province": self.province,
            "district": self.district,
            "zone": self.zone,
            "norm_types": list(self.norm_types),
            "sub_type": self.sub_type,
            "min_p": self.min_p,
            "max_p": self.max_p,
            "features": list(self.features),
            "min_parking": self.min_parking,
            "extra_keywords": list(self.extra_keywords),
            "sort_by_distance": self.sort_by_distance,
        }


def canonicalize_norm_types(raw_types: Iterable[str]) -> List[str]:
    out: List[str] = []
    for t in raw_types or []:
        key = str(t or "").strip()
        canon = _TYPE_SYNONYMS.get(key)
        if canon and canon not in out:
            out.append(canon)
    return out


def route_query(
    text: str,
    known_types: Set[str],
    known_geos: Set[str],
) -> Tuple[str, Optional[Dict[str, Any]]]:
    """
    Hybrid Router (< 5ms):
    - 'direct_id': property ID lookup
    - 'fast_path': simple type/geo query (handles both spaced and Thai no-space queries)
    - 'gemini': complex specs, budget, lifestyle, or natural language
    """
    clean = (text or "").strip()
    if not clean:
        return "fast_path", {}

    if PROPERTY_ID_RE.match(clean):
        return "direct_id", {"pid": clean.upper()}

    if len(clean) > 35 or COMPLEX_TRIGGER_RE.search(clean):
        return "gemini", None

    # 1. Space-separated fast path (1-2 tokens)
    tokens = clean.split()
    if 1 <= len(tokens) <= 2:
        norm_type = None
        geo_hit = None
        matched_count = 0
        for tok in tokens:
            if tok in known_types and not norm_type:
                norm_type = _TYPE_SYNONYMS.get(tok, tok)
                matched_count += 1
            elif tok in known_geos and not geo_hit:
                geo_hit = tok
                matched_count += 1
        if (norm_type or geo_hit) and matched_count == len(tokens):
            return "fast_path", {"norm_type": norm_type, "zone": geo_hit}

    # 2. Thai no-space concatenated fast path (e.g. "บ้านเดี่ยวบางใหญ่", "คอนโดเชียงใหม่")
    if len(tokens) == 1:
        sorted_types = sorted(known_types, key=len, reverse=True)
        for t in sorted_types:
            if clean.startswith(t):
                rest = clean[len(t):].strip()
                if not rest:
                    return "fast_path", {"norm_type": _TYPE_SYNONYMS.get(t, t), "zone": None}
                if rest in known_geos:
                    return "fast_path", {"norm_type": _TYPE_SYNONYMS.get(t, t), "zone": rest}
            elif clean.endswith(t):
                rest = clean[: len(clean) - len(t)].strip()
                if rest in known_geos:
                    return "fast_path", {"norm_type": _TYPE_SYNONYMS.get(t, t), "zone": rest}

    return "gemini", None


_GEMINI_SYSTEM_PROMPT = (
    "สกัดเงื่อนไขค้นหาอสังหาฯ ไทยเป็น JSON ตาม Schema เท่านั้น\n"
    "- แปลง 'ล้าน'/'M' เป็นบาทเต็ม (เช่น 4-6 ล้าน -> min_p=4000000, max_p=6000000)\n"
    "- อย่าใส่จังหวัดเองหากผู้ใช้บอกแค่ชื่ออำเภอที่ซ้ำหลายจังหวัด (เช่น จอมทอง)\n"
    "- ถ้าระบุ 'บ้านเดี่ยว' ห้ามเติม 'บ้านแฝด' เข้า norm_types\n"
    "- ถ้าระบุคำว่า 'บ้าน' กว้างๆ (ไม่ได้เจาะจงบ้านเดี่ยว/บ้านแฝด/ทาวน์โฮม) ให้ใส่ norm_types=['บ้านเดี่ยว', 'บ้านแฝด', 'ทาวน์โฮม'] (ห้ามรวมคอนโด อาคารพาณิชย์ หรือที่ดิน)\n"
    "- ถนนสายเดียวที่พาดชื่อจังหวัด/อำเภอ เช่น รังสิต-นครนายก / ลำลูกกา-นครนายก (province='ปทุมธานี'), บางนา-ตราด (province=null, zone='บางนา-ตราด'), ปิ่นเกล้า-นครชัยศรี (province=null, zone='ปิ่นเกล้า-นครชัยศรี') ห้ามใส่จังหวัดตราดหรือนครนายก เว้นแต่ระบุ จ.ตราด / จ.นครนายก\n"
    "- ฟิลด์ที่ไม่ได้ระบุให้เป็น null หรือ []\n"
    "- features ที่รองรับ: NEAR_TRANSIT, DIRECT_INSTALL, PET_FRIENDLY, CORNER_UNIT, RENOVATED, NO_FLOOD\n"
    "- ถ้าผู้ใช้ระบุใกล้รถไฟฟ้าหรือสายรถไฟฟ้า ให้ใส่ NEAR_TRANSIT ใน features และใส่ชื่อสาย/สถานีใน zone\n"
    "- ถ้าผู้ใช้ถามหา 'ใกล้...' หรือเรียงตามระยะทาง ให้ตั้ง sort_by_distance=true\n"
    "- ระวังถนน/ซอยในกรุงเทพฯ ที่ชื่อตรงกับจังหวัด (เช่น ถนนศรีอยุธยา, ถนนพิษณุโลก, ถนนสุโขทัย, ถนนเพชรบุรี, ถนนนราธิวาสราชนครินทร์, ถนนกำแพงเพชร) — หากมีคำว่า ถนน/ถ./แยก/ซอย/ตัดใหม่/กทม. ให้ใส่ province='กรุงเทพมหานคร' และ zone=<ชื่อถนน> ห้ามใส่จังหวัดตามชื่อถนน\n"
    "- หากผู้ใช้ระบุชื่อภาค/ภูมิภาค (เช่น อีสาน, ภาคอีสาน, ภาคเหนือ, ภาคใต้, ภาคตะวันออก, ภาคตะวันตก, ภาคกลาง, ปริมณฑล) ให้ใส่ชื่อภาคนั้นใน zone และปล่อย province เป็น null\n"
    "- หากผู้ใช้ระบุชื่อถนน/ซอย/หมู่บ้าน/สถานที่สำคัญในไทย (เช่น ปัญญาอินทรา 2, ซาฟารีเวิลด์, หทัยราษฎร์, เมกะบางนา, ฟิวเจอร์พาร์ค) ให้ใส่ชื่อสถานที่นั้นใน zone และระบุ province กับ district ที่ตั้งของสถานที่นั้นด้วยเสมอ (ห้ามปล่อย province และ district เป็น null ทั้งคู่จนหลุดค้นทั้งประเทศ)\n"
    "- extra_keywords เฉพาะคำค้นหายากที่ไม่อยู่ใน features (ไม่เกิน 2 คำ)"
)

_GEMINI_RESPONSE_SCHEMA: Dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "province": {"type": "STRING", "nullable": True},
        "district": {"type": "STRING", "nullable": True},
        "zone": {"type": "STRING", "nullable": True},
        "norm_types": {
            "type": "ARRAY",
            "items": {
                "type": "STRING",
                "enum": ["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม", "คอนโด", "อาคารพาณิชย์", "ที่ดิน"],
            },
        },
        "sub_type": {
            "type": "STRING",
            "enum": ["โรงแรม", "โกดัง", "หอพัก", "สำนักงาน"],
            "nullable": True,
        },
        "min_p": {"type": "INTEGER", "nullable": True},
        "max_p": {"type": "INTEGER", "nullable": True},
        "features": {
            "type": "ARRAY",
            "items": {
                "type": "STRING",
                "enum": [
                    "NEAR_TRANSIT",
                    "DIRECT_INSTALL",
                    "PET_FRIENDLY",
                    "CORNER_UNIT",
                    "RENOVATED",
                    "NO_FLOOD",
                ],
            },
        },
        "min_parking": {"type": "INTEGER", "nullable": True},
        "extra_keywords": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
        },
        "sort_by_distance": {"type": "BOOLEAN"},
    },
}


def _parse_gemini_json_payload(raw_json_text: str) -> Optional[SearchFilter]:
    try:
        data = json.loads(raw_json_text)
    except Exception:
        return None
    if not isinstance(data, dict):
        return None

    def _clean_opt_str(val: Any) -> Optional[str]:
        s = str(val or "").strip()
        if not s or s.lower() in ("null", "none", "n/a", "nil", "ไม่ระบุ", "ทั้งหมด", "ทุกจังหวัด", "ทุกโซน", "ทั่วประเทศ"):
            return None
        return s

    prov = _clean_opt_str(data.get("province"))
    dist = _clean_opt_str(data.get("district"))
    zone = _clean_opt_str(data.get("zone"))
    norm_types = canonicalize_norm_types(data.get("norm_types") or [])
    sub_type = data.get("sub_type")
    if sub_type not in VALID_SUBTYPES:
        sub_type = None

    def _to_int(val: Any) -> Optional[int]:
        if val is None or isinstance(val, bool):
            return None
        try:
            iv = int(val)
            return iv if iv >= 0 else None
        except (TypeError, ValueError):
            return None

    min_p = _to_int(data.get("min_p"))
    max_p = _to_int(data.get("max_p"))
    min_parking = _to_int(data.get("min_parking"))

    features = [f for f in (data.get("features") or []) if f in VALID_FEATURES]
    # Deduplicate preserving order
    features = list(dict.fromkeys(features))

    extra_kws = [
        str(k).strip()
        for k in (data.get("extra_keywords") or [])
        if str(k).strip()
    ][:2]

    return SearchFilter(
        province=prov,
        district=dist,
        zone=zone,
        norm_types=norm_types,
        sub_type=sub_type,
        min_p=min_p,
        max_p=max_p,
        features=features,
        min_parking=min_parking,
        extra_keywords=extra_kws,
        sort_by_distance=bool(data.get("sort_by_distance", False)),
    )


def _call_gemini_rest(
    normalized_text: str,
    api_key: str,
    model: str,
    api_base: str,
    timeout_sec: float,
) -> Optional[str]:
    url = f"{api_base.rstrip('/')}/v1beta/models/{model}:generateContent?key={api_key}"
    gen_cfg: Dict[str, Any] = {
        "temperature": 0.0,
        "maxOutputTokens": 250,
        "responseMimeType": "application/json",
        "responseSchema": _GEMINI_RESPONSE_SCHEMA,
    }
    if "2.5" in model:
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
    payload = {
        "systemInstruction": {"parts": [{"text": _GEMINI_SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": normalized_text}]}],
        "generationConfig": gen_cfg,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as he:
        err_msg = ""
        try:
            err_msg = he.read().decode("utf-8", errors="ignore")[:250]
        except Exception:
            pass
        print(f"[V3 Gemini HTTP {he.code} ({model})]: {err_msg}", flush=True)
        raise
    candidates = body.get("candidates") or []
    if not candidates:
        return None
    parts = (candidates[0].get("content") or {}).get("parts") or []
    if not parts:
        return None
    return parts[0].get("text")


_GEMINI_CACHE_MAX = 512
_GEMINI_CACHE_LOCK = threading.RLock()
_GEMINI_CACHE: "OrderedDict[Tuple[str, str, str, str], str]" = OrderedDict()


def clear_gemini_cache() -> None:
    with _GEMINI_CACHE_LOCK:
        _GEMINI_CACHE.clear()


def _cached_gemini_extract(
    normalized_text: str,
    api_key: str,
    model: str,
    api_base: str,
    timeout_sec: float,
) -> Optional[str]:
    """Bounded stateless cache (max 512 entries). Caches ONLY successful non-None JSON responses."""
    cache_key = (normalized_text, api_key, model, api_base)
    with _GEMINI_CACHE_LOCK:
        cached = _GEMINI_CACHE.get(cache_key)
        if cached is not None:
            _GEMINI_CACHE.move_to_end(cache_key)
            return cached

    try:
        raw = _call_gemini_rest(normalized_text, api_key, model, api_base, timeout_sec)
        if not raw or _parse_gemini_json_payload(raw) is None:
            return None
    except Exception:
        return None

    with _GEMINI_CACHE_LOCK:
        _GEMINI_CACHE[cache_key] = raw
        _GEMINI_CACHE.move_to_end(cache_key)
        while len(_GEMINI_CACHE) > _GEMINI_CACHE_MAX:
            _GEMINI_CACHE.popitem(last=False)
    return raw


_BKK_ROAD_PROVINCE_COLLISION_RE = re.compile(
    r"(?:ถนน|ถ\.|แยก|ซอย)\s*(ศรีอยุธยา|พิษณุโลก|สุโขทัย|เพชรบุรี|นราธิวาส|กำแพงเพชร)|เพชรบุรีตัดใหม่",
    re.IGNORECASE,
)


_RANGSIT_NAKHONNAYOK_CORRIDOR_RE = re.compile(
    r"(?:ถนน|ถ\.)?\s*รังสิต\s*[-–/\s]*(?!จ\.|จังหวัด)นครนายก",
    re.IGNORECASE,
)
_LAMLUKKA_NAKHONNAYOK_CORRIDOR_RE = re.compile(
    r"(?:ถนน|ถ\.)?\s*ลำลูกกา\s*[-–/\s]*(?!จ\.|จังหวัด)นครนายก",
    re.IGNORECASE,
)
_BANGNA_TRAT_CORRIDOR_RE = re.compile(
    r"(?:ถนน|ถ\.)?\s*บางนา\s*[-–/\s]*(?!จ\.|จังหวัด)ตราด",
    re.IGNORECASE,
)
_PINKLAO_NAKHONCHAISI_CORRIDOR_RE = re.compile(
    r"(?:ถนน|ถ\.)?\s*ปิ่นเกล้า\s*[-–/\s]*(?!อ\.|อำเภอ)นครชัยศรี",
    re.IGNORECASE,
)
_BAAN_PLACE_PREFIX_RE = re.compile(
    r"(?:เปิดบ้าน|ชมบ้าน|กุญแจบ้าน|เข้าบ้าน|ล็อกบ้าน|หน้าบ้าน)(?!เดี่ยว|แฝด)"
    r"|(?:อำเภอ|อ\.|ตำบล|ต\.|แขวง)\s*บ้าน(?!เดี่ยว|เดียว|แฝด|ทาวน์|มือสอง|เช่า|ขาย|หลัง|หัวมุม|มุม)[ก-๙]+"
    r"|บ้าน(?:บึง|แพ้ว|ฉาง|โป่ง|นา(?:เดิม|สาร)?|ไผ่|ค่าย|โพธิ์|สร้าง|ลาด|แหลม|หมี่|บัวทอง|ดู่|เป็ด|กรวด|ดุง|ผือ|ไร่|ตาก|โฮ่ง|ธิ|หลวง|หมอ|แพรก|ใหม่|แท่น|แพง|ม่วง|ฝาง|แฮด|เหลื่อม|ด่าน|กร่ำ|เพ|พรุ)"
)


def _enforce_bkk_road_guard(raw_text: str, sf: Optional[SearchFilter]) -> Optional[SearchFilter]:
    if sf is None:
        return None
    sanitized_text = (raw_text or "").replace("บริหารสินทรัพย์สุขุมวิท", " SAM ")
    if "บริหารสินทรัพย์สุขุมวิท" in (raw_text or "") and "สุขุมวิท" not in sanitized_text:
        if sf.zone and "สุขุมวิท" in sf.zone:
            sf.zone = None
    m = _BKK_ROAD_PROVINCE_COLLISION_RE.search(sanitized_text)
    if m:
        road_name = m.group(1) if m.group(1) else "เพชรบุรีตัดใหม่"
        sf.province = "กรุงเทพมหานคร"
        sf.district = None
        sf.zone = road_name if road_name == "เพชรบุรีตัดใหม่" else f"ถนน{road_name}"
    elif _RANGSIT_NAKHONNAYOK_CORRIDOR_RE.search(sanitized_text):
        sf.province = "ปทุมธานี"
        sf.district = None
        sf.zone = "รังสิต-นครนายก"
    elif _LAMLUKKA_NAKHONNAYOK_CORRIDOR_RE.search(sanitized_text):
        sf.province = "ปทุมธานี"
        sf.district = None
        sf.zone = "ลำลูกกา-นครนายก"
    elif _BANGNA_TRAT_CORRIDOR_RE.search(sanitized_text):
        if sf.province == "ตราด":
            sf.province = None
        sf.district = None
        sf.zone = "บางนา-ตราด"
    elif _PINKLAO_NAKHONCHAISI_CORRIDOR_RE.search(sanitized_text):
        sf.province = None
        sf.district = None
        sf.zone = "ปิ่นเกล้า-นครชัยศรี"
    raw_low = sanitized_text.lower()
    if not sf.norm_types and not sf.sub_type:
        _q_type_clean = _BAAN_PLACE_PREFIX_RE.sub(" ", sanitized_text)
        if "บ้าน" in _q_type_clean and not any(
            w in raw_low
            for w in (
                "คอนโด", "ห้องชุด", "condo", "ที่ดิน", "อาคารพาณิชย์", "อาคารพาณิช", "ตึกแถว",
                "โฮมออฟฟิศ", "โรงแรม", "รีสอร์ท", "โกดัง", "โรงงาน", "หอพัก", "อพาร์ท",
                "สำนักงาน", "ออฟฟิศ", "ทรัพย์",
            )
        ):
            sf.norm_types = ["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม"]
    _corner_kws = ("หัวมุม", "หลังมุม", "แปลงมุม", "บ้านมุม", "ห้องมุม")
    if any(w in raw_low for w in _corner_kws):
        if "CORNER_UNIT" not in sf.features:
            sf.features.append("CORNER_UNIT")
        sf.extra_keywords = [kw for kw in sf.extra_keywords if kw not in _corner_kws]
    _flood_kws = ("น้ำไม่ท่วม", "ไม่ท่วม", "ถมสูง")
    if any(w in raw_low for w in _flood_kws):
        if "NO_FLOOD" not in sf.features:
            sf.features.append("NO_FLOOD")
        sf.extra_keywords = [kw for kw in sf.extra_keywords if kw not in _flood_kws]
    return sf


def extract_filters_with_gemini(
    text: str,
    *,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
    api_base: Optional[str] = None,
    timeout_sec: float = 2.5,
    transport_fn: Optional[Callable[[str], Optional[str]]] = None,
) -> Optional[SearchFilter]:
    """
    Stateless Gemini Structured Output extractor with 2.5s timeout fallback.
    Returns None on timeout/error/missing key so caller can fallback to V2 Fast-Path.
    """
    norm = re.sub(r"\s+", " ", (text or "").strip())
    if not norm:
        return None

    if transport_fn is not None:
        try:
            raw = transport_fn(norm)
            return _enforce_bkk_road_guard(norm, _parse_gemini_json_payload(raw) if raw else None)
        except Exception:
            return None

    eff_key = (api_key if api_key is not None else os.environ.get("GEMINI_API_KEY", "")).strip()
    if not eff_key:
        return None
    eff_model = (model if model is not None else os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")).strip()
    eff_base = (api_base if api_base is not None else os.environ.get("GEMINI_API_BASE", "https://generativelanguage.googleapis.com")).strip()

    raw_json = _cached_gemini_extract(norm, eff_key, eff_model, eff_base, float(timeout_sec))
    if not raw_json:
        return None
    return _enforce_bkk_road_guard(norm, _parse_gemini_json_payload(raw_json))


def merge_session_filters(
    new_f: SearchFilter,
    prev_filters: Optional[Dict[str, Any]],
) -> SearchFilter:
    """
    Merge stateless SearchFilter with a user's active V2_SESSIONS filters (NOT cached).
    Follows V2 rule: if user specifies a new geo (zone/district/province), reset old geo & old budget.
    """
    if not prev_filters:
        return new_f

    has_new_geo = bool(new_f.province or new_f.district or new_f.zone)
    # If user asks for NEAR_TRANSIT (BTS/MRT/ARL) without explicit province, never inherit a non-Metro province (e.g. เชียงใหม่)
    if not has_new_geo and "NEAR_TRANSIT" in (new_f.features or []):
        prev_prov = str(prev_filters.get("province") or "")
        if prev_prov not in ("กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ"):
            has_new_geo = True

    if has_new_geo:
        # New zone -> do not carry over old geo or old budget
        merged_prov = new_f.province
        merged_dist = new_f.district
        merged_zone = new_f.zone
        merged_min_p = new_f.min_p
        merged_max_p = new_f.max_p
    else:
        merged_prov = prev_filters.get("province")
        merged_dist = prev_filters.get("district")
        merged_zone = prev_filters.get("zone")
        merged_min_p = new_f.min_p if new_f.min_p is not None else prev_filters.get("min_p")
        merged_max_p = new_f.max_p if new_f.max_p is not None else prev_filters.get("max_p")

    merged_types = new_f.norm_types if new_f.norm_types else list(prev_filters.get("norm_types") or [])
    merged_sub = new_f.sub_type if new_f.sub_type else prev_filters.get("sub_type")

    prev_feats = list(prev_filters.get("features") or [])
    merged_feats = list(dict.fromkeys(prev_feats + list(new_f.features)))

    merged_park = new_f.min_parking if new_f.min_parking is not None else prev_filters.get("min_parking")
    merged_extra = new_f.extra_keywords if new_f.extra_keywords else list(prev_filters.get("extra_keywords") or [])
    merged_dist_sort = new_f.sort_by_distance or bool(prev_filters.get("sort_by_distance", False))

    return SearchFilter(
        province=merged_prov,
        district=merged_dist,
        zone=merged_zone,
        norm_types=merged_types,
        sub_type=merged_sub,
        min_p=merged_min_p,
        max_p=merged_max_p,
        features=merged_feats,
        min_parking=merged_park,
        extra_keywords=merged_extra,
        sort_by_distance=merged_dist_sort,
    )
