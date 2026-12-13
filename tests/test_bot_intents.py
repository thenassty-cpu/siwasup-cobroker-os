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
    flex_tools = w.build_property_flex_carousel(fps, agent_ref="SW001", view_all_url="https://assets.siwasup.com/catalog.html?ref=SW001")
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

    print("ALL 16 REGRESSION TEST SUITES PASSED!")


if __name__ == "__main__":
    run_tests()
