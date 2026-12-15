import os
import sys
import threading
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))

from property_engine import (
    PropertyEngine,
    SessionStore,
    build_pagination_quick_replies,
    classify_norm_type,
    extract_sub_types,
    parse_price,
    short_province_label,
)


class TestPropertyEngineV2(unittest.TestCase):
    def setUp(self):
        self.engine = PropertyEngine()
        self.sample_props = [
            {
                "id": "BKK_CT1",
                "bank_source": "SCB",
                "category": "บ้านเดี่ยว",
                "title": "บ้านเดี่ยว จอมทอง กทม.",
                "description": "บ้านเดี่ยวสวย ใกล้รถไฟฟ้า",
                "location": "จอมทอง • กรุงเทพมหานคร",
                "district_th": "จอมทอง",
                "province_th": "กรุงเทพมหานคร",
                "price": "9,660,000 บาท",
            },
            {
                "id": "HL0228",
                "bank_source": "SAM",
                "category": "บ้านเดี่ยว",
                "title": "ทรัพย์ NPA SAM: บ้านเดี่ยว โซนจอมทอง (กรุงเทพมหานคร)",
                "description": "บ้านเดี่ยว อ.จอมทอง เชียงใหม่",
                "location": "จอมทอง (Chom Thong) • กรุงเทพมหานคร",
                "district_th": "จอมทอง",
                "province_th": "เชียงใหม่",
                "price": "9,757,000 บาท",
            },
            {
                "id": "DUPLEX_NB",
                "bank_source": "KKP",
                "category": "บ้านแฝด",
                "title": "บ้านแฝด บางใหญ่ นนทบุรี",
                "description": "บ้านแฝด 2 ชั้น",
                "location": "บางใหญ่ • นนทบุรี",
                "district_th": "บางใหญ่",
                "province_th": "นนทบุรี",
                "price": "3,420,000 บาท",
            },
            {
                "id": "SDH_NB",
                "bank_source": "TTB",
                "category": "บ้านเดี่ยว",
                "title": "บ้านเดี่ยว บางใหญ่ นนทบุรี",
                "description": "บ้านเดี่ยวทำเลดี",
                "location": "บางใหญ่ • นนทบุรี",
                "district_th": "บางใหญ่",
                "province_th": "นนทบุรี",
                "price": "3,500,000 บาท",
            },
            {
                "id": "PAMCO_P00295",
                "bank_source": "PAMCO",
                "category": "ทาวน์เฮ้าส์",
                "title": "ทาวน์เฮ้าส์ เจริญศิลป์ สุราษฎร์ธานี",
                "description": "ถนนวัดโพธิ์-บางใหญ่ มะขามเตี้ย เมืองสุราษฎร์ธานี",
                "location": "มะขามเตี้ย • เมืองสุราษฎร์ธานี • สุราษฎร์ธานี",
                "district_th": None,
                "province_th": "สุราษฎร์ธานี",
                "price": "1,011,000 บาท",
            },
            {
                "id": "SHOP_HY",
                "bank_source": "KKP",
                "category": "อาคารพาณิชย์",
                "title": "อาคารพาณิชย์ หาดใหญ่ สงขลา",
                "description": "ทำเลค้าขาย ใกล้โรงแรมลีการ์เด้น 200 เมตร",
                "location": "หาดใหญ่ • สงขลา",
                "district_th": "หาดใหญ่",
                "province_th": "สงขลา",
                "price": "2,808,000 บาท",
            },
            {
                "id": "HOTEL_HY",
                "bank_source": "Siwasup",
                "category": "บ้านเดี่ยว",
                "title": "Vายโรงแรม&รีสอร์ท หาดใหญ่ ใกล้ตลาดกิมหยง",
                "description": "กิจการโรงแรม 20 ห้อง ใจกลางหาดใหญ่",
                "location": "หาดใหญ่ • สงขลา",
                "district_th": None,
                "province_th": "สงขลา",
                "price": "15,000,000 บาท",
            },
            {
                "id": "CHOKCHAI4_BKK",
                "bank_source": "KTB",
                "category": "ทาวน์โฮม",
                "title": "ทาวน์โฮม ซอยโชคชัย 4 ลาดพร้าว",
                "description": "ทำเลโชคชัย 4",
                "location": "ลาดพร้าว • กรุงเทพมหานคร",
                "district_th": None,
                "province_th": "กรุงเทพมหานคร",
                "price": "4,420,000 บาท",
            },
            {
                "id": "PAMCO_B12485",
                "bank_source": "PAMCO",
                "category": "บ้านเดี่ยว",
                "title": "บ้านเดี่ยว โชคชัย นครราชสีมา",
                "description": "ด่านเกวียน โชคชัย นครราชสีมา",
                "location": "ด่านเกวียน • โชคชัย • นครราชสีมา",
                "district_th": None,
                "province_th": "นครราชสีมา",
                "price": "7,127,000 บาท",
            },
            {
                "id": "ZERO_PRICE",
                "bank_source": "Siwasup",
                "category": "บ้านเดี่ยว",
                "title": "บ้านเดี่ยว บางใหญ่ ราคา 0 บาท",
                "description": "ติดต่อสอบถาม",
                "location": "บางใหญ่ • นนทบุรี",
                "district_th": "บางใหญ่",
                "province_th": "นนทบุรี",
                "price": "0.00 บาท",
            },
        ]
        self.engine.load_active_items(self.sample_props)
        self.engine.load_archive_items([
            {"c": "SAM-99999", "b": "SAM", "tn": "บ้านเดี่ยว", "d": "บางใหญ่", "p": "นนทบุรี", "pr": 2500000}
        ])

    def test_price_and_type_classification(self):
        self.assertEqual(parse_price("3,500,000 บาท"), 3500000)
        self.assertEqual(parse_price("0.00 บาท"), 0)
        self.assertEqual(classify_norm_type("บ้านแฝด", "", "บ้านเดี่ยวโครงการ"), "บ้านแฝด")
        self.assertEqual(classify_norm_type("บ้านเดี่ยว", "", ""), "บ้านเดี่ยว")
        self.assertEqual(extract_sub_types("อาคารพาณิชย์", "", "ใกล้โรงแรมลีการ์เด้น 200 ม."), "")
        self.assertEqual(extract_sub_types("Vายโรงแรม&รีสอร์ท", "", ""), "|โรงแรม|")

    def test_strict_type_and_zero_price_exclusion(self):
        res = self.engine.search(zone="บางใหญ่", norm_types=["บ้านเดี่ยว"], max_p=4_000_000)
        self.assertEqual(res.ids, ["SDH_NB"])
        self.assertNotIn("DUPLEX_NB", res.ids)
        self.assertNotIn("PAMCO_P00295", res.ids)
        self.assertNotIn("ZERO_PRICE", res.ids)

    def test_chokchai4_does_not_leak_korat(self):
        res = self.engine.search(zone="โชคชัย 4")
        self.assertEqual(res.ids, ["CHOKCHAI4_BKK"])
        self.assertNotIn("PAMCO_B12485", res.ids)

    def test_hotel_ignores_proximity_in_description(self):
        res = self.engine.search(zone="หาดใหญ่", sub_type="โรงแรม")
        self.assertEqual(res.ids, ["HOTEL_HY"])
        self.assertNotIn("SHOP_HY", res.ids)

    def test_ambiguous_district_group_by_province(self):
        res = self.engine.search(district="จอมทอง")
        self.assertEqual(res.selected_province, "กรุงเทพมหานคร")
        self.assertEqual(res.ids, ["BKK_CT1"])
        self.assertEqual(res.ambiguous_provinces, [("เชียงใหม่", 1)])

        # Switch province explicitly
        res_cm = self.engine.search(province="เชียงใหม่", district="จอมทอง")
        self.assertEqual(res_cm.ids, ["HL0228"])

    def test_zlib_archive_lookup(self):
        item = self.engine.get_archive_by_code("sam-99999")
        self.assertIsNotNone(item)
        self.assertEqual(item["p"], "นนทบุรี")

    def test_session_store_and_line_limits(self):
        store = SessionStore(max_users=10, ttl_sec=60)
        sess = store.create(
            "u1",
            "จอมทอง",
            [f"ID_{i}" for i in range(12)],
            page_size=5,
            filters={"district": "จอมทอง", "province": "กรุงเทพมหานคร"},
            ambiguous_provinces=[("เชียงใหม่", 1), ("ประจวบคีรีขันธ์", 2)],
        )
        qr = build_pagination_quick_replies(sess, shown_end=5)
        self.assertGreaterEqual(len(qr), 2)
        for item in qr:
            act = item["action"]
            self.assertLessEqual(len(act["label"]), 20)
            self.assertLessEqual(len(act["data"].encode("utf-8")), 300)
        self.assertLessEqual(len(short_province_label("กรุงเทพมหานคร", 120)), 20)

    def test_thread_safety_concurrent_searches(self):
        errors = []

        def worker():
            try:
                for _ in range(30):
                    r = self.engine.search(district="จอมทอง")
                    self.assertEqual(r.selected_province, "กรุงเทพมหานคร")
            except Exception as exc:
                errors.append(exc)

        threads = [threading.Thread(target=worker) for _ in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main()
