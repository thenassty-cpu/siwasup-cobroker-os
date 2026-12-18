"""Regression tests for Siwasup LINE Bot Geo Search, Intent Routing, Client Link Parser & Lobby Code Backfill."""
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import line_gemini_webhook as w  # noqa: E402


def run_tests():
    # 1. Concatenated & Nationwide Geo Extraction
    g1 = w._extract_thai_geo("คานหามอยุธยา")
    assert g1 and g1["province"] == "พระนครศรีอยุธยา" and g1["district"] == "อุทัย" and g1["subdistrict"] == "คานหาม", g1

    g_roj = w._extract_thai_geo("ขอลิงก์บ้าน โรจนะ")
    assert g_roj and g_roj["province"] == "พระนครศรีอยุธยา" and g_roj["district"] == "อุทัย", g_roj

    g_nava = w._extract_thai_geo("หาบ้าน นวนคร")
    assert g_nava and g_nava["province"] == "ปทุมธานี" and g_nava["district"] == "คลองหลวง", g_nava

    g_pu = w._extract_thai_geo("ขอลิงค์ข้อมูลบ้าน โซนประชาอุทิศ 5 หลัง")
    assert g_pu and g_pu["province"] == "กรุงเทพมหานคร" and g_pu["district"] == "ทุ่งครุ", g_pu

    # 2. Ambiguous Short Provinces Guard
    assert w._extract_thai_geo("ขอลิงก์บ้านเลย") is None
    g_loei = w._extract_thai_geo("บ้าน จ.เลย")
    assert g_loei and g_loei["province"] == "เลย", g_loei
    g_tak = w._extract_thai_geo("บ้าน ตาก")
    assert g_tak and g_tak["province"] == "ตาก", g_tak

    # 3. Cross-Province Haversine Radius Search + Flex Carousel
    near = w._find_nearest_siwasup_props(g_pu["lat"], g_pu["lng"], allowed_cats=["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์โฮม", "ทาวน์เฮ้าส์"], limit=5)
    assert len(near) == 5, len(near)
    fps = [fp for fp in (w.find_property_by_id_or_code(p["code"]) for p in near) if fp]
    flex = w.build_property_flex_carousel(fps, agent_ref="SA000")
    assert flex and len(flex["contents"]["contents"]) == 5

    # 4. Generic Catalog Link vs Geo/Agent-View Bypass
    dm = {"id": "SW-APP-601", "name": "ออย"}
    assert w.resolve_catalog_link_request("ขอลิงก์บ้าน", dm) is not None
    assert w.resolve_catalog_link_request("ขอลิงก์บ้าน คานหามอยุธยา", dm) is None
    assert w.resolve_catalog_link_request("ขอลิงค์สำหรับ agent ที่จะดูในระบบ ว่าไหนเป็นทรัพย์ธนาคารไหน", dm) is None
    assert w.resolve_catalog_link_request("ขอลิงค์ตัวแทน", dm) is None
    assert w.resolve_catalog_link_request("มุม agent", dm) is None

    # 5. Glued / Numeric Client Name Parser
    assert w.parse_agent_link_input("3หลังส่งให้คุณ5ที") == ("5", "3หลัง", "")
    assert w.parse_agent_link_input("3หลังให้คุณหนึ่งที") == ("หนึ่ง", "3หลัง", "")
    assert w.parse_agent_link_input("ส่งให้คุณAหน่อย") == ("A", "", "")

    # 6. Conflicting Distant Zones (>20km) Gate
    assert w._detect_conflicting_zones("ขอบ้าน ทุ่งครุ มีนบุรี") == ["ทุ่งครุ", "มีนบุรี"]
    assert w._detect_conflicting_zones("ขอลิงก์บ้าน คานหามอยุธยา") == []
    assert w._detect_conflicting_zones("ประชาอุทิศ ทุ่งครุ") == []

    # 7. search_properties() does not hit TOO_VAGUE on nationwide geo
    res, mode = w.search_properties("หาบ้าน คานหามอยุธยา", "test_uid_reg")
    assert mode != "TOO_VAGUE_NEEDS_MORE_INFO" and len(res) > 0, (mode, len(res))

    # 8. Lobby SA/SW Code Auto-Backfill
    mock_store = {
        "approved": [
            {"id": "app_office_004", "name": "Ton"},
            {"id": "app_office_001", "name": "Gool"},
            {"id": "SW-APP-252", "name": "Bua"},
            {"id": "SW-APP-866", "name": "Lily", "nickname": "ลิลลี่"},
            {"id": "SW-APP-905", "name": "Baitong", "affiliation": "office", "permissions": {"standardAdmin": True}},
        ]
    }
    assert w._ensure_approved_member_codes(mock_store) is True
    codes = {m["id"]: m["code"] for m in mock_store["approved"]}
    assert codes["app_office_004"] == "SA000"
    assert codes["app_office_001"] == "SW001"
    assert codes["SW-APP-252"] == "SA001"
    assert codes["SW-APP-866"] == "SA002"
    assert codes["SW-APP-905"] == "SA003"

    # 9. Bilingual Project Name Match, Filler Stop-Words, Word-Boundary & Missing Project Guard
    p_ideo1, m_ideo1 = w.search_properties("Ideo พระราม 9 อโศก", "test_uid_proj1")
    assert m_ideo1 == "PROJECT_NAME_MATCH" and any(p["code"] == "1334412" for p in p_ideo1), (m_ideo1, p_ideo1)
    p_ideo2, m_ideo2 = w.search_properties("มีคอนโด ideo สาทร ไหมครับ", "test_uid_proj2")
    assert m_ideo2 == "PROJECT_NAME_MATCH" and any("สาทร" in p["title"] for p in p_ideo2) and all("บางนา" not in p["title"] for p in p_ideo2), (m_ideo2, p_ideo2)
    _, m_vid = w.search_properties("video พระราม 9", "test_uid_proj3")
    assert m_vid != "PROJECT_NAME_MATCH", m_vid
    w.USER_SEARCH_CONTEXT.pop("test_uid_proj_miss", None)
    _, m_miss = w.search_properties("คอนโด โนเบิล สาทร", "test_uid_proj_miss")
    assert m_miss != "PROJECT_NAME_MATCH", m_miss
    assert w.USER_SEARCH_CONTEXT.get("test_uid_proj_miss", {}).get("missing_project_name") == "โนเบิล", w.USER_SEARCH_CONTEXT.get("test_uid_proj_miss")

    # 10. Framed Agent Tools Flex Bubble (3 action buttons <= 20 chars + line.me/R/share)
    flex_tools = w.build_property_flex_carousel(fps, agent_ref="SW001", view_all_url="https://assets.siwasup.com/catalog.html?ref=SW001", is_agent=True)
    tool_bubble = flex_tools["contents"]["contents"][-1]
    assert "AGENT TOOLS" in tool_bubble["header"]["contents"][0]["text"]
    btns = [c for c in tool_bubble["body"]["contents"][0]["contents"] if c.get("type") == "button"]
    assert len(btns) == 3, len(btns)
    assert all(len(b["action"]["label"]) <= 20 for b in btns), [b["action"]["label"] for b in btns]
    assert btns[1]["action"]["uri"].startswith("https://line.me/R/share?text=")
    assert btns[2]["action"]["type"] == "postback"
    assert btns[2]["action"]["data"].startswith("copy_shortlink:")
    _sc_flex = btns[2]["action"]["data"].split(":", 1)[1]
    assert "ids=" in w.load_shortlinks().get(_sc_flex, {}).get("url", "")

    # 11. Shortlink Creation, Open-Redirect Guard & Share URL Integration
    assert w.create_shortlink("https://evil.example.com/phish", "SW001") == "https://evil.example.com/phish"
    sample_long = "https://assets.siwasup.com/catalog.html?view=client&ref=SW001&cat=%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99"
    s_url = w.create_shortlink(sample_long, "SW001")
    assert "/g/" in s_url and len(s_url) < 65, s_url
    s_code = s_url.rsplit("/g/", 1)[-1]
    assert w.load_shortlinks().get(s_code, {}).get("url") == sample_long
    assert "%2Fg%2F" in btns[1]["action"]["uri"] or "/g/" in btns[1]["action"]["uri"]

    # 12. Prefiltered Catalog URL never drops to bare unfiltered catalog when fallback_ids or PROJECT_NAME_MATCH is used
    pf_fb = w._build_prefiltered_catalog_url({}, agent_ref="SA000", fallback_ids=["SW-8F8374", "SW-42D68E"])
    assert "ids=SW-8F8374%2CSW-42D68E" in pf_fb, pf_fb
    assert w.USER_SEARCH_CONTEXT.get("test_uid_proj1", {}).get("sub_kws") == ["ไอดีโอ"]

    # 13. Bank Filter ('แบงค์เขียว' -> KBANK only)
    res_kb, m_kb = w.search_properties("ขอดูบ้านเดี่ยวลำลูกกา ราคาไม่เกิน 5 ล้าน ของแบงค์เขียว", "test_uid_bank1")
    assert len(res_kb) > 0 and all("KBANK" in str(p.get("bank", "")).upper() for p in res_kb), (m_kb, res_kb)

    # 14. Chatuchak SCB Condo must not leak to Lam Luk Ka via Phahonyothin
    res_jj, m_jj = w.search_properties("ขอดู คอนโด แบงค์ม่วง จตุจักร", "test_uid_jj")
    assert len(res_jj) > 0 and all("SCB" in str(p.get("bank", "")).upper() for p in res_jj), (m_jj, res_jj)
    assert all("ลำลูกกา" not in str(p.get("district", "")) for p in res_jj), res_jj

    # 15. QR Card Natural Language Intent & Matched-Props Fallback Formatting
    assert w.is_qr_card_request("การ์ด qr") is True
    assert w.is_qr_card_request("สวัสดีศิวา ขอ qr ตัวแทน หน่อยสิ") is True
    assert w.is_qr_card_request("ขอ qr ของฉัน") is True
    assert w.is_qr_card_request("โฉนด qr 12345") is False
    assert w.is_qr_card_request("qr โอนเงินค่ามัดจำของฉัน") is False
    fb_agent = w._format_matched_props_fallback(res_jj[:2], is_agent=True)
    assert "คัดทรัพย์ที่ตรงกับเงื่อนไขมาให้ 2 รายการ" in fb_agent and str(res_jj[0]["code"]) in fb_agent, fb_agent
    fb_loc = w._format_matched_props_fallback([{"code": "1334412", "type": "คอนโด", "location": "ห้วยขวาง • กทม.", "price": "2.5 ล้าน"}], is_agent=False)
    assert "None" not in fb_loc and "ห้วยขวาง • กทม." in fb_loc and "1334412" not in fb_loc, fb_loc

    # 16. Multi-turn "ขอมากกว่าห้าหลัง" / Thai number words & Flex card generation
    w.USER_SEARCH_CONTEXT.pop("test_uid_more5", None)
    w.USER_SEEN_PROPS.pop("test_uid_more5", None)
    w.USER_LAST_SEARCH_QUERY.pop("test_uid_more5", None)
    res_p1, m_p1 = w.search_properties("หาบ้านทางปทุมธานีให้หน่อย", "test_uid_more5")
    assert len(res_p1) == 5, (m_p1, len(res_p1))
    res_p2, m_p2 = w.search_properties("ขอมากกว่าห้าหลัง", "test_uid_more5")
    assert m_p2 != "NOT_PROPERTY_SEARCH" and len(res_p2) == 10, (m_p2, len(res_p2))
    p1_codes = {p["code"] for p in res_p1}
    assert all(p["code"] not in p1_codes for p in res_p2), "Follow-up batch must not repeat first 5"
    fps_p2 = [fp for fp in (w.find_property_by_id_or_code(p["code"]) for p in res_p2) if fp]
    flex_p2 = w.build_property_flex_carousels(fps_p2, agent_ref="SW001")
    assert flex_p2 and len(flex_p2) >= 1, flex_p2

    # 17. Single-Corridor Roads (รังสิต-นครนายก / บางนา-ตราด), Conflict Context Retention & Sukhumvit Zone Guard
    assert w._detect_conflicting_zones("ลูกค้าสนใจบ้านย่านรังสิตนครนายกราคาไม่เกิน3.5ล้าน") == []
    assert w._detect_conflicting_zones("หาบ้าน ถ.รังสิต-นครนายก") == []
    assert w._detect_conflicting_zones("หาบ้าน บางนา-ตราด") == []
    assert len(w._detect_conflicting_zones("หาบ้าน รังสิต จ.นครนายก")) == 2

    w.USER_SEARCH_CONTEXT.pop("test_uid_conf_mem", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_conf_mem", None)
    _, m_cf1 = w.search_properties("ลูกค้าสนใจบ้านย่านทุ่งครุ มีนบุรี ราคาไม่เกิน3.5ล้าน", "test_uid_conf_mem")
    assert str(m_cf1).startswith("GEO_CONFLICT_CONFIRM:"), m_cf1
    res_cf2, m_cf2 = w.search_properties("ทุ่งครุ", "test_uid_conf_mem")
    assert len(res_cf2) > 0 and not str(m_cf2).startswith("GEO_CONFLICT_CONFIRM:"), (m_cf2, res_cf2)
    for _p in res_cf2:
        assert w._parse_prop_price_int(_p.get("price")) <= 3500000, _p
        assert "อาคารพาณิชย์" not in str(_p.get("type", "")) and "คอนโด" not in str(_p.get("type", "")), _p

    w.USER_SEARCH_CONTEXT.pop("test_uid_skv", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_skv", None)
    res_skv, _ = w.search_properties("หาบ้านแถวสุขุมวิท", "test_uid_skv")
    assert len(res_skv) > 0, res_skv
    sess_skv = w.V2_SESSIONS.get("test_uid_skv") if w.V2_SESSIONS else None
    if sess_skv:
        for _pid in sess_skv.matched_ids:
            _sp = w.V2_ENGINE.get_active(_pid)
            _d, _pr = w._resolve_sp_dist_prov(_sp)
            assert _pr == "กรุงเทพมหานคร", (_pid, _d, _pr)
            assert "บางบ่อ" not in _d and "ประเวศ" not in _d, (_pid, _d, _pr)
    assert w._format_sp_loc_display({"location": "บางนา", "province_th": "กรุงเทพมหานคร"}) == "บางนา กรุงเทพมหานคร"
    assert w._resolve_sp_dist_prov({"location": "บางนา"}) == ("บางนา", "กรุงเทพมหานคร")
    assert w._resolve_sp_dist_prov({"title": "โรงแรมใกล้หาดหัวหิน", "location": ""}) == ("", "")

    # 18. MrX Edge Cases: Session Precedence on Conflict, Old min_p Reset, V2 Features/Banks, Bangna-Trat, Baan-* & SAM
    assert w._detect_conflicting_zones("หาบ้าน บริหารสินทรัพย์สุขุมวิท เชียงใหม่") == []
    assert w._detect_conflicting_zones("หาบ้าน ลำลูกกา-นครนายก") == []

    # Turn 1 has min_p=4M..5M & house; Turn 2 conflicts with Condo + SCB + <=3.5M; Turn 3 picks zone -> must NOT keep min_p=4M or house!
    w.USER_SEARCH_CONTEXT.pop("test_uid_mrx1", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_mrx1", None)
    w.search_properties("หาบ้าน ลำลูกกา งบ 4-5 ล้าน", "test_uid_mrx1")
    _, m_mrx_c = w.search_properties("สนใจทาวน์โฮม แบงค์ม่วง ทุ่งครุ มีนบุรี ไม่เกิน 3.5 ล้าน", "test_uid_mrx1")
    assert str(m_mrx_c).startswith("GEO_CONFLICT_CONFIRM:"), m_mrx_c
    res_mrx_ok, _ = w.search_properties("ทุ่งครุ", "test_uid_mrx1")
    assert len(res_mrx_ok) > 0, res_mrx_ok
    assert w.USER_SEARCH_CONTEXT["test_uid_mrx1"].get("min_p") is None
    for _p in res_mrx_ok:
        assert "SCB" in str(_p.get("bank", "")).upper(), _p
        assert w._parse_prop_price_int(_p.get("price")) <= 3500000, _p
        assert "ทาวน์" in str(_p.get("type", "")), _p

    # Turn 1 has budget <=2M; Turn 2 conflicts on new zones WITHOUT budget -> Turn 3 must clear old 2M budget
    w.USER_SEARCH_CONTEXT.pop("test_uid_mrx2", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_mrx2", None)
    w.search_properties("หาบ้าน ลำลูกกา ไม่เกิน 2 ล้าน", "test_uid_mrx2")
    w.search_properties("คอนโด ทุ่งครุ มีนบุรี", "test_uid_mrx2")
    w.search_properties("มีนบุรี", "test_uid_mrx2")
    assert w.USER_SEARCH_CONTEXT["test_uid_mrx2"].get("max_p") is None

    # Turn 1 searches LAND in Chonburi; Turn 2 refines to "แถวบ้านบึง" -> must stay LAND (not overwritten by "บ้าน" inside บ้านบึง)
    w.USER_SEARCH_CONTEXT.pop("test_uid_mrx3", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_mrx3", None)
    w.search_properties("หาที่ดิน ชลบุรี", "test_uid_mrx3")
    w.search_properties("แถวบ้านบึง งบไม่เกิน 10 ล้าน", "test_uid_mrx3")
    assert w.USER_SEARCH_CONTEXT["test_uid_mrx3"].get("types") == ["LAND"], w.USER_SEARCH_CONTEXT["test_uid_mrx3"]
    w.search_properties("แนะนำโซน บ้านเดี่ยว บางนา งบ 5 ล้าน", "test_uid_mrx3_sdh")
    assert w.USER_SEARCH_CONTEXT["test_uid_mrx3_sdh"].get("types") == ["SDH"], w.USER_SEARCH_CONTEXT["test_uid_mrx3_sdh"]

    # Bangna-Trat V2 cross-province corridor (Bangkok Bang Na + Samut Prakan Bang Phli/Bang Sao Thong/Bang Bo)
    w.USER_SEARCH_CONTEXT.pop("test_uid_bnt", None)
    if w.V2_SESSIONS:
        w.V2_SESSIONS._store.pop("test_uid_bnt", None)
    res_bnt, _ = w.search_properties("บ้านเดี่ยว บางนา-ตราด", "test_uid_bnt")
    assert len(res_bnt) > 0, res_bnt
    sess_bnt = w.V2_SESSIONS.get("test_uid_bnt") if w.V2_SESSIONS else None
    assert sess_bnt is not None and sess_bnt.filters.get("zone") == "บางนา-ตราด", sess_bnt
    for _pid in sess_bnt.matched_ids:
        _d, _pr = w._resolve_sp_dist_prov(w.V2_ENGINE.get_active(_pid))
        assert _pr in ("กรุงเทพมหานคร", "สมุทรปราการ"), (_pid, _d, _pr)

    print("ALL 18 REGRESSION TEST SUITES PASSED!")


if __name__ == "__main__":
    run_tests()
