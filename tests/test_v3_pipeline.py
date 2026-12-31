import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))

from property_engine import (
    FEATURE_BITS,
    PropertyEngine,
    ZONE_ALIAS,
    extract_features_and_parking,
)
from v3_nlu_router import (
    SearchFilter,
    extract_filters_with_gemini,
    merge_session_filters,
    route_query,
)


class TestV3Pipeline(unittest.TestCase):
    def setUp(self):
        self.engine = PropertyEngine()
        self.sample_props = [
            {
                "id": "CD_ONNUT_1",
                "bank_source": "SCB",
                "category": "คอนโด",
                "title": "คอนโด ใกล้ BTS อ่อนนุช เลี้ยงสัตว์ได้",
                "description": "คอนโดหรู ใกล้ BTS อ่อนนุช อนุญาตให้เลี้ยงสัตว์ จอดรถได้ 1 คัน สระว่ายน้ำระบบเกลือ",
                "location": "วัฒนา • กรุงเทพมหานคร",
                "district_th": "วัฒนา",
                "province_th": "กรุงเทพมหานคร",
                "price": "3,500,000 บาท",
                "lat": 13.7058,
                "lng": 100.6010,
            },
            {
                "id": "CD_BANGNA_2",
                "bank_source": "KTB",
                "category": "คอนโด",
                "title": "คอนโด ใกล้ BTS บางนา รีโนเวทใหม่",
                "description": "ห้ามเลี้ยงสัตว์ ไม่รับผ่อนตรง ใกล้ BTS บางนา ตกแต่งใหม่พร้อมอยู่ จอดรถได้ 2 คัน",
                "location": "บางนา • กรุงเทพมหานคร",
                "district_th": "บางนา",
                "province_th": "กรุงเทพมหานคร",
                "price": "2,900,000 บาท",
                "lat": 13.6682,
                "lng": 100.6048,
            },
            {
                "id": "SDH_LAD_3",
                "bank_source": "TTB",
                "category": "บ้านเดี่ยว",
                "title": "บ้านเดี่ยว หลังมุม ลาดพร้าว น้ำไม่ท่วม",
                "description": "บ้านเดี่ยวหลังมุม น้ำไม่ท่วม ผ่อนตรงกับเจ้าของได้ จอดรถได้ 2 คัน",
                "location": "ลาดพร้าว • กรุงเทพมหานคร",
                "district_th": "ลาดพร้าว",
                "province_th": "กรุงเทพมหานคร",
                "price": "5,800,000 บาท",
                "lat": 13.8167,
                "lng": 100.6194,
            },
        ]
        self.engine.load_active_items(self.sample_props)
        self.known_types = {"บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม", "คอนโด", "อาคารพาณิชย์", "ที่ดิน"}
        self.known_geos = set(ZONE_ALIAS.keys()) | {"บางใหญ่", "เชียงใหม่", "วัฒนา", "บางนา", "ลาดพร้าว"}

    def test_hybrid_router_spaced_and_thai_nospace(self):
        self.assertEqual(route_query("SW1234", self.known_types, self.known_geos)[0], "direct_id")
        r1, p1 = route_query("บ้านเดี่ยว บางใหญ่", self.known_types, self.known_geos)
        self.assertEqual(r1, "fast_path")
        self.assertEqual(p1, {"norm_type": "บ้านเดี่ยว", "zone": "บางใหญ่"})

        # Thai no-space query
        r2, p2 = route_query("บ้านเดี่ยวบางใหญ่", self.known_types, self.known_geos)
        self.assertEqual(r2, "fast_path")
        self.assertEqual(p2, {"norm_type": "บ้านเดี่ยว", "zone": "บางใหญ่"})

        r3, _ = route_query("คอนโดใกล้ BTS อ่อนนุช เลี้ยงสัตว์ได้", self.known_types, self.known_geos)
        self.assertEqual(r3, "gemini")

    def test_negation_guard_and_no_flood(self):
        mask_neg, park_neg = extract_features_and_parking(
            "คอนโด ใกล้ BTS บางนา",
            "ห้ามเลี้ยงสัตว์ ไม่รับผ่อนตรง จอดรถได้ 2 คัน",
        )
        self.assertTrue(mask_neg & FEATURE_BITS["NEAR_TRANSIT"])
        self.assertFalse(mask_neg & FEATURE_BITS["PET_FRIENDLY"])
        self.assertFalse(mask_neg & FEATURE_BITS["DIRECT_INSTALL"])
        self.assertEqual(park_neg, 2)

        mask_flood, _ = extract_features_and_parking("บ้านเดี่ยว หลังมุม", "น้ำไม่ท่วม")
        self.assertTrue(mask_flood & FEATURE_BITS["NO_FLOOD"])
        self.assertTrue(mask_flood & FEATURE_BITS["CORNER_UNIT"])

    def test_search_v3_bitmask_transit_and_extra_keywords(self):
        res = self.engine.search_v3(
            zone="BTS สายสีเขียว",
            norm_types=["คอนโด"],
            features=["NEAR_TRANSIT", "PET_FRIENDLY"],
            extra_keywords=["สระว่ายน้ำระบบเกลือ"],
        )
        self.assertEqual(res.ids, ["CD_ONNUT_1"])

    def test_search_v3_soft_fallback_bit_count(self):
        # Request 3 features where no single condo has all 3 -> soft fallback ranks by bit_count
        res = self.engine.search_v3(
            province="กรุงเทพมหานคร",
            norm_types=["คอนโด"],
            features=["NEAR_TRANSIT", "PET_FRIENDLY", "RENOVATED"],
        )
        self.assertEqual(len(res.ids), 2)
        self.assertIsNotNone(res.fallback_note)

    def test_search_v3_lat_lng_distance_sort(self):
        # Reference point near Bangna BTS (13.6682, 100.6048) -> CD_BANGNA_2 must rank first
        res = self.engine.search_v3(
            province="กรุงเทพมหานคร",
            norm_types=["คอนโด"],
            sort_by_distance=True,
            ref_coords=(13.6682, 100.6048),
            item_coords_fn=lambda it: (it["lat"], it["lng"]) if it and "lat" in it else None,
        )
        self.assertEqual(res.ids[0], "CD_BANGNA_2")

    def test_gemini_extractor_canonical_and_timeout_fallback(self):
        mock_json = json.dumps({
            "province": "กรุงเทพมหานคร",
            "district": None,
            "zone": "BTS สายสีเขียว",
            "norm_types": ["คอนโดมิเนียม"],
            "sub_type": None,
            "min_p": None,
            "max_p": 4000000,
            "features": ["NEAR_TRANSIT", "PET_FRIENDLY"],
            "min_parking": 1,
            "extra_keywords": ["สระว่ายน้ำระบบเกลือ"],
            "sort_by_distance": True,
        }, ensure_ascii=False)
        sf = extract_filters_with_gemini("คอนโดใกล้ BTS สายสีเขียว", transport_fn=lambda _: mock_json)
        self.assertIsNotNone(sf)
        self.assertEqual(sf.norm_types, ["คอนโด"])
        self.assertEqual(sf.max_p, 4000000)

        def _timeout_transport(_):
            raise TimeoutError("simulated 2.5s timeout")

        self.assertIsNone(extract_filters_with_gemini("คอนโดใกล้ BTS", transport_fn=_timeout_transport))

    def test_merge_session_filters_isolation_and_zone_reset(self):
        prev = {
            "province": "กรุงเทพมหานคร",
            "district": "วัฒนา",
            "zone": "ทองหล่อ",
            "norm_types": ["คอนโด"],
            "min_p": None,
            "max_p": 4000000,
            "features": ["NEAR_TRANSIT"],
        }
        # Follow-up without new geo -> keeps zone and budget, adds PET_FRIENDLY
        f_followup = SearchFilter(features=["PET_FRIENDLY"])
        m1 = merge_session_filters(f_followup, prev)
        self.assertEqual(m1.zone, "ทองหล่อ")
        self.assertEqual(m1.max_p, 4000000)
        self.assertEqual(m1.features, ["NEAR_TRANSIT", "PET_FRIENDLY"])

        # New zone -> resets old geo and old budget
        f_new_zone = SearchFilter(zone="บางใหญ่", norm_types=["บ้านเดี่ยว"])
        m2 = merge_session_filters(f_new_zone, prev)
        self.assertEqual(m2.zone, "บางใหญ่")
        self.assertIsNone(m2.province)
        self.assertIsNone(m2.max_p)

    def test_bangkok_road_sharing_province_name_guard(self):
        # Road in Bangkok must NOT be routed to upcountry province fast_path
        r_road, _ = route_query("คอนโด ถนนศรีอยุธยา", self.known_types, self.known_geos)
        self.assertEqual(r_road, "gemini")

        prov1, dists1, _ = self.engine.resolve_zone("ถนนศรีอยุธยา", None, None)
        self.assertEqual(prov1, "กรุงเทพมหานคร")
        self.assertIn("ราชเทวี", dists1)

        prov2, dists2, _ = self.engine.resolve_zone("ถนนพิษณุโลก", None, None)
        self.assertEqual(prov2, "กรุงเทพมหานคร")
        self.assertEqual(dists2, ["ดุสิต"])

        prov3, dists3, _ = self.engine.resolve_zone("ถนนสุโขทัย", None, None)
        self.assertEqual(prov3, "กรุงเทพมหานคร")
        self.assertEqual(dists3, ["ดุสิต"])

        # Even if Gemini hallucinates province="พิษณุโลก", deterministic guard overrides to Bangkok
        bad_gemini_json = json.dumps({"province": "พิษณุโลก", "norm_types": ["บ้านเดี่ยว"]}, ensure_ascii=False)
        sf_guarded = extract_filters_with_gemini("บ้านเดี่ยว ถนนพิษณุโลก", transport_fn=lambda _: bad_gemini_json)
        self.assertEqual(sf_guarded.province, "กรุงเทพมหานคร")
        self.assertEqual(sf_guarded.zone, "ถนนพิษณุโลก")

    def test_gemini_cache_does_not_poison_on_timeout(self):
        import v3_nlu_router
        v3_nlu_router.clear_gemini_cache()
        calls = {"n": 0}
        orig_call = v3_nlu_router._call_gemini_rest

        def _flaky_call(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 1:
                raise TimeoutError("transient timeout")
            return json.dumps({"province": "กรุงเทพมหานคร", "norm_types": ["คอนโด"]})

        v3_nlu_router._call_gemini_rest = _flaky_call
        try:
            res1 = extract_filters_with_gemini("คอนโด ใกล้ BTS ทองหล่อ", api_key="dummy-key")
            self.assertIsNone(res1)
            res2 = extract_filters_with_gemini("คอนโด ใกล้ BTS ทองหล่อ", api_key="dummy-key")
            self.assertIsNotNone(res2)
            self.assertEqual(res2.province, "กรุงเทพมหานคร")
            # Third call should hit bounded cache (calls["n"] stays 2)
            res3 = extract_filters_with_gemini("คอนโด ใกล้ BTS ทองหล่อ", api_key="dummy-key")
            self.assertIsNotNone(res3)
            self.assertEqual(calls["n"], 2)
        finally:
            v3_nlu_router._call_gemini_rest = orig_call
            v3_nlu_router.clear_gemini_cache()

    def test_pagination_5_10_20_quick_replies_and_transit_session_reset(self):
        from property_engine import SearchSession, build_pagination_quick_replies
        sess = SearchSession(
            sid="s123",
            query_label="คอนโด",
            matched_ids=[f"ID{i}" for i in range(41)],
            total=41,
            page_size=5,
        )
        qr = build_pagination_quick_replies(sess, shown_end=5)
        labels = [it["action"]["label"] for it in qr]
        self.assertEqual(labels, ["ดูเพิ่ม 5 หลัง", "ดูเพิ่ม 10 หลัง", "ดูเพิ่ม 20 หลัง"])
        self.assertIn("count=20", qr[2]["action"]["data"])

        # NEAR_TRANSIT after Chiang Mai must NOT inherit Chiang Mai
        prev_cm = {"province": "เชียงใหม่", "norm_types": ["คอนโด"]}
        f_bts = SearchFilter(norm_types=["คอนโด"], features=["NEAR_TRANSIT", "PET_FRIENDLY"])
        merged = merge_session_filters(f_bts, prev_cm)
        self.assertIsNone(merged.province)

    def test_corridors_baan_place_guard_and_zone_prefix_resolution(self):
        from v3_nlu_router import _enforce_bkk_road_guard

        # 1. Cross-province Bangna-Trat & Lamlukka-NakhonNayok corridors
        sf_bnt = _enforce_bkk_road_guard("หาบ้าน บางนา-ตราด งบ 4 ล้าน", SearchFilter(province="ตราด", zone="บางนา-ตราด"))
        self.assertIsNone(sf_bnt.province)
        self.assertEqual(sf_bnt.zone, "บางนา-ตราด")
        self.assertEqual(sf_bnt.norm_types, ["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม"])

        p_bnt, d_bnt, _ = self.engine.resolve_zone("บางนา-ตราด", None, None)
        self.assertEqual(p_bnt, "")
        self.assertEqual(d_bnt, ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"])

        p_bnt_sp, d_bnt_sp, _ = self.engine.resolve_zone("ย่านบางนา-ตราด", "สมุทรปราการ", None)
        self.assertEqual(p_bnt_sp, "สมุทรปราการ")
        self.assertEqual(d_bnt_sp, ["บางพลี", "บางเสาธง", "บางบ่อ"])

        sf_llk = _enforce_bkk_road_guard("หาบ้าน ลำลูกกา-นครนายก", SearchFilter(province="นครนายก"))
        self.assertEqual(sf_llk.province, "ปทุมธานี")
        self.assertEqual(sf_llk.zone, "ลำลูกกา-นครนายก")

        # 2. Prefix-stripped Sukhumvit zone ("แถวสุขุมวิท" / "โซนสุขุมวิท")
        p_skv, d_skv, _ = self.engine.resolve_zone("แถวสุขุมวิท", None, None)
        self.assertEqual(p_skv, "กรุงเทพมหานคร")
        self.assertEqual(d_skv, ["วัฒนา", "คลองเตย", "พระโขนง", "บางนา"])

        # 3. Baan-* district names ("แถวบ้านบึง", "บ้านแพ้ว") must NOT inject house types, while "หาบ้านแถวบ้านบึง" must
        sf_bb = _enforce_bkk_road_guard("แนะนำทำเลแถวบ้านบึง งบ 3 ล้าน", SearchFilter())
        self.assertEqual(sf_bb.norm_types, [])
        sf_bb_house = _enforce_bkk_road_guard("หาบ้านแถวบ้านบึง งบ 3 ล้าน", SearchFilter())
        self.assertEqual(sf_bb_house.norm_types, ["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม"])

        # 4. SAM full company name ("บริหารสินทรัพย์สุขุมวิท") must not force zone="สุขุมวิท"
        sf_sam = _enforce_bkk_road_guard("หาบ้าน บริหารสินทรัพย์สุขุมวิท เชียงใหม่", SearchFilter(province="เชียงใหม่", zone="สุขุมวิท"))
        self.assertIsNone(sf_sam.zone)

    def test_baan_raka_min_price_and_land_with_building_guard(self):
        from line_gemini_webhook import _extract_fuzzy_geo_tokens, parse_price_range

        # 1. parse_price_range handles comma-formatted 10,000,000 ขึ้นไป
        min_p, max_p = parse_price_range("บ้านราคา 10,000,000 ขึ้นไป")
        self.assertEqual(min_p, 10_000_000)
        self.assertIsNone(max_p)

        # 2. Real _extract_fuzzy_geo_tokens helper: glued price/budget words must NOT enter fuzzy geo match
        self.assertEqual(_extract_fuzzy_geo_tokens("บ้านราคา 10,000,000 ขึ้นไป"), [])
        self.assertEqual(_extract_fuzzy_geo_tokens("บ้านราคาไม่เกิน 5 ล้าน"), [])
        self.assertEqual(_extract_fuzzy_geo_tokens("ทาวน์โฮมราคาไม่เกิน 3 ล้าน"), [])
        self.assertEqual(_extract_fuzzy_geo_tokens("คอนโดงบ 2 ล้าน"), [])
        # Negative test: real Baan-* district still passes through
        self.assertIn("บ้านค่าย", _extract_fuzzy_geo_tokens("แถวบ้านค่าย"))

        # 3. Land with building extra_keyword emits fallback_note when only vacant land exists
        res_land = self.engine.search_v3(
            province="กรุงเทพมหานคร",
            district="สาทร",
            norm_types=["ที่ดิน"],
            extra_keywords=["สิ่งปลูกสร้าง"],
        )
        if res_land.ids:
            self.assertIsNotNone(res_land.fallback_note)
            self.assertIn("สิ่งปลูกสร้าง", res_land.fallback_note)


if __name__ == "__main__":
    unittest.main()
