"""
Siwasup Property Engine V2
Modular SQLite :memory: search engine, Startup Geo-Normalization,
zlib-compressed archive store, GROUP BY province ambiguity detection,
and thread-safe SessionStore for LINE Quick Reply / Postback pagination.
"""

from __future__ import annotations

import json
import math
import re
import sqlite3
import threading
import time
import uuid
import zlib
from collections import Counter, OrderedDict
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Tuple
from urllib.parse import urlencode


# ==============================================================================
# 1. GEO DICTIONARY & ZONE ALIASES
# ==============================================================================
DEFAULT_PROVINCE_DISTRICTS: Dict[str, List[str]] = {
    "กรุงเทพมหานคร": [
        "พระนคร", "ดุสิต", "หนองจอก", "บางรัก", "บางเขน", "บางกะปิ", "ปทุมวัน",
        "ป้อมปราบศัตรูพ่าย", "พระโขนง", "มีนบุรี", "ลาดกระบัง", "ยานนาวา", "สัมพันธวงศ์",
        "พญาไท", "ธนบุรี", "บางกอกใหญ่", "ห้วยขวาง", "คลองสาน", "ตลิ่งชัน", "บางกอกน้อย",
        "บางขุนเทียน", "ภาษีเจริญ", "หนองแขม", "ราษฎร์บูรณะ", "บางพลัด", "ดินแดง",
        "บึงกุ่ม", "สาทร", "บางซื่อ", "จตุจักร", "บางคอแหลม", "ประเวศ", "คลองเตย",
        "สวนหลวง", "จอมทอง", "ดอนเมือง", "ราชเทวี", "ลาดพร้าว", "วัฒนา", "บางแค",
        "หลักสี่", "สายไหม", "คันนายาว", "สะพานสูง", "วังทองหลาง", "คลองสามวา",
        "บางนา", "ทวีวัฒนา", "ทุ่งครุ", "บางบอน",
    ],
    "นนทบุรี": ["เมืองนนทบุรี", "บางกรวย", "บางใหญ่", "บางบัวทอง", "ไทรน้อย", "ปากเกร็ด"],
    "ปทุมธานี": ["เมืองปทุมธานี", "คลองหลวง", "ธัญบุรี", "หนองเสือ", "ลาดหลุมแก้ว", "ลำลูกกา", "สามโคก"],
    "สมุทรปราการ": ["เมืองสมุทรปราการ", "บางบ่อ", "บางพลี", "พระประแดง", "พระสมุทรเจดีย์", "บางเสาธง"],
    "สมุทรสาคร": ["เมืองสมุทรสาคร", "กระทุ่มแบน", "บ้านแพ้ว"],
    "นครปฐม": ["เมืองนครปฐม", "กำแพงแสน", "นครชัยศรี", "ดอนตูม", "บางเลน", "สามพราน", "พุทธมณฑล"],
    "นครราชสีมา": ["เมืองนครราชสีมา", "โชคชัย", "ปากช่อง", "สีคิ้ว", "สูงเนิน", "ปักธงชัย"],
    "ชลบุรี": ["เมืองชลบุรี", "บ้านบึง", "หนองใหญ่", "บางละมุง", "พานทอง", "พนัสนิคม", "ศรีราชา", "เกาะสีชัง", "สัตหีบ", "บ่อทอง", "เกาะจันทร์"],
    "เชียงใหม่": ["เมืองเชียงใหม่", "จอมทอง", "สันทราย", "หางดง", "สารภี", "แม่ริม", "สันกำแพง", "ดอยสะเก็ด"],
    "สงขลา": ["เมืองสงขลา", "หาดใหญ่", "สะเดา", "จะนะ", "นาทวี", "สิงหนคร"],
    "สุราษฎร์ธานี": ["เมืองสุราษฎร์ธานี", "เกาะสมุย", "พุนพิน", "กาญจนดิษฐ์", "เวียงสระ"],
}

# โซน/ถนนดัง -> (province, [districts])
ZONE_ALIAS: Dict[str, Tuple[str, List[str]]] = {
    "โชคชัย 4": ("กรุงเทพมหานคร", ["ลาดพร้าว", "วังทองหลาง"]),
    "โชคชัย4": ("กรุงเทพมหานคร", ["ลาดพร้าว", "วังทองหลาง"]),
    "ลาดพร้าว": ("กรุงเทพมหานคร", ["ลาดพร้าว", "วังทองหลาง", "จตุจักร", "บางกะปิ"]),
    "รามอินทรา": ("กรุงเทพมหานคร", ["คันนายาว", "บางเขน", "มีนบุรี", "คลองสามวา"]),
    "ปัญญาอินทรา": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "ถนนปัญญาอินทรา": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "ปัญญารามอินทรา": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "ถนนปัญญารามอินทรา": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "ซาฟารีเวิลด์": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "เลียบคลองสอง": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "หทัยราษฎร์": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "พระยาสุเรนทร์": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "คู้บอน": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "นิมิตใหม่": ("กรุงเทพมหานคร", ["คลองสามวา", "คันนายาว", "มีนบุรี"]),
    "แฟชั่นไอส์แลนด์": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "นวมินทร์": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "เกษตร-นวมินทร์": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "เกษตรนวมินทร์": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "ประเสริฐมนูกิจ": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "ประดิษฐ์มนูธรรม": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "เลียบด่วนรามอินทรา": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "เลียบทางด่วนรามอินทรา": ("กรุงเทพมหานคร", ["คันนายาว", "บึงกุ่ม", "ลาดพร้าว", "บางเขน"]),
    "วัชรพล": ("กรุงเทพมหานคร", ["สายไหม", "บางเขน", "คลองสามวา"]),
    "สุขาภิบาล 5": ("กรุงเทพมหานคร", ["สายไหม", "บางเขน", "คลองสามวา"]),
    "สุขาภิบาล5": ("กรุงเทพมหานคร", ["สายไหม", "บางเขน", "คลองสามวา"]),
    "เพิ่มสิน": ("กรุงเทพมหานคร", ["สายไหม", "บางเขน", "คลองสามวา"]),
    "สายไหม": ("กรุงเทพมหานคร", ["สายไหม", "บางเขน", "คลองสามวา"]),
    "เมกะบางนา": ("", ["บางนา", "บางพลี"]),
    "เมกาบางนา": ("", ["บางนา", "บางพลี"]),
    "เซ็นทรัลบางนา": ("", ["บางนา", "บางพลี"]),
    "ฟิวเจอร์พาร์ค": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "ลำลูกกา"]),
    "ฟิวเจอร์พาร์ครังสิต": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "ลำลูกกา"]),
    "เซ็นทรัลเวสต์เกต": ("นนทบุรี", ["บางใหญ่", "บางบัวทอง"]),
    "เวสต์เกต": ("นนทบุรี", ["บางใหญ่", "บางบัวทอง"]),
    "เดอะมอลล์บางกะปิ": ("กรุงเทพมหานคร", ["บางกะปิ", "บึงกุ่ม", "วังทองหลาง"]),
    "เดอะมอลล์บางแค": ("กรุงเทพมหานคร", ["บางแค", "ภาษีเจริญ"]),
    "รัชดา": ("กรุงเทพมหานคร", ["ดินแดง", "ห้วยขวาง", "จตุจักร"]),
    "รัชดาภิเษก": ("กรุงเทพมหานคร", ["ดินแดง", "ห้วยขวาง", "จตุจักร"]),
    "พระราม 2": ("กรุงเทพมหานคร", ["บางขุนเทียน", "จอมทอง", "บางบอน", "ทุ่งครุ", "ราษฎร์บูรณะ"]),
    "พระราม2": ("กรุงเทพมหานคร", ["บางขุนเทียน", "จอมทอง"]),
    "พระราม 3": ("กรุงเทพมหานคร", ["ยานนาวา", "บางคอแหลม"]),
    "พระราม3": ("กรุงเทพมหานคร", ["ยานนาวา", "บางคอแหลม"]),
    "พระราม 4": ("กรุงเทพมหานคร", ["คลองเตย"]),
    "พระราม4": ("กรุงเทพมหานคร", ["คลองเตย"]),
    "พระราม 9": ("กรุงเทพมหานคร", ["ห้วยขวาง", "สวนหลวง"]),
    "พระราม9": ("กรุงเทพมหานคร", ["ห้วยขวาง", "สวนหลวง"]),
    "ท่าข้าม": ("กรุงเทพมหานคร", ["บางขุนเทียน"]),
    "ปิ่นเกล้า": ("กรุงเทพมหานคร", ["บางกอกน้อย", "บางพลัด", "ตลิ่งชัน"]),
    "จรัญ": ("กรุงเทพมหานคร", ["บางพลัด", "บางกอกน้อย"]),
    "จรัญสนิทวงศ์": ("กรุงเทพมหานคร", ["บางพลัด", "บางกอกน้อย"]),
    "ท่าพระ": ("กรุงเทพมหานคร", ["บางกอกใหญ่", "ภาษีเจริญ", "ธนบุรี"]),
    "บางกรวย-ไทรน้อย": ("นนทบุรี", ["บางกรวย", "บางบัวทอง", "ไทรน้อย"]),
    "บางกรวย ไทรน้อย": ("นนทบุรี", ["บางกรวย", "บางบัวทอง", "ไทรน้อย"]),
    "บางกรวยไทรน้อย": ("นนทบุรี", ["บางกรวย", "บางบัวทอง", "ไทรน้อย"]),
    "สุขุมวิท": ("กรุงเทพมหานคร", ["วัฒนา", "คลองเตย", "พระโขนง", "บางนา"]),
    "ถนนสุขุมวิท": ("กรุงเทพมหานคร", ["วัฒนา", "คลองเตย", "พระโขนง", "บางนา"]),
    "ถ.สุขุมวิท": ("กรุงเทพมหานคร", ["วัฒนา", "คลองเตย", "พระโขนง", "บางนา"]),
    "รังสิต": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "ลำลูกกา", "เมืองปทุมธานี"]),
    "รังสิต-นครนายก": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "หนองเสือ"]),
    "รังสิตนครนายก": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "หนองเสือ"]),
    "รังสิต นครนายก": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "หนองเสือ"]),
    "ถนนรังสิต-นครนายก": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "หนองเสือ"]),
    "ถ.รังสิต-นครนายก": ("ปทุมธานี", ["ธัญบุรี", "คลองหลวง", "หนองเสือ"]),
    "ลำลูกกา-นครนายก": ("ปทุมธานี", ["ลำลูกกา", "ธัญบุรี", "หนองเสือ"]),
    "ลำลูกกานครนายก": ("ปทุมธานี", ["ลำลูกกา", "ธัญบุรี", "หนองเสือ"]),
    "ลำลูกกา นครนายก": ("ปทุมธานี", ["ลำลูกกา", "ธัญบุรี", "หนองเสือ"]),
    "ถนนลำลูกกา-นครนายก": ("ปทุมธานี", ["ลำลูกกา", "ธัญบุรี", "หนองเสือ"]),
    "ถ.ลำลูกกา-นครนายก": ("ปทุมธานี", ["ลำลูกกา", "ธัญบุรี", "หนองเสือ"]),
    "บางนา-ตราด": ("", ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"]),
    "บางนาตราด": ("", ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"]),
    "บางนา ตราด": ("", ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"]),
    "ถนนบางนา-ตราด": ("", ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"]),
    "ถ.บางนา-ตราด": ("", ["บางนา", "บางพลี", "บางเสาธง", "บางบ่อ"]),
    "ปิ่นเกล้า-นครชัยศรี": ("", ["บางกอกน้อย", "ตลิ่งชัน", "ทวีวัฒนา", "พุทธมณฑล", "นครชัยศรี"]),
    "ปิ่นเกล้านครชัยศรี": ("", ["บางกอกน้อย", "ตลิ่งชัน", "ทวีวัฒนา", "พุทธมณฑล", "นครชัยศรี"]),
    "ปิ่นเกล้า นครชัยศรี": ("", ["บางกอกน้อย", "ตลิ่งชัน", "ทวีวัฒนา", "พุทธมณฑล", "นครชัยศรี"]),
    "ถนนปิ่นเกล้า-นครชัยศรี": ("", ["บางกอกน้อย", "ตลิ่งชัน", "ทวีวัฒนา", "พุทธมณฑล", "นครชัยศรี"]),
    "ถ.ปิ่นเกล้า-นครชัยศรี": ("", ["บางกอกน้อย", "ตลิ่งชัน", "ทวีวัฒนา", "พุทธมณฑล", "นครชัยศรี"]),
    "ทองหล่อ": ("กรุงเทพมหานคร", ["วัฒนา"]),
    "เอกมัย": ("กรุงเทพมหานคร", ["วัฒนา"]),
    "อารีย์": ("กรุงเทพมหานคร", ["พญาไท"]),
    "บางใหญ่": ("นนทบุรี", ["บางใหญ่"]),
    "บางบัวทอง": ("นนทบุรี", ["บางบัวทอง"]),
    "บางกรวย": ("นนทบุรี", ["บางกรวย"]),
    "ปากเกร็ด": ("นนทบุรี", ["ปากเกร็ด"]),
    "เมืองทอง": ("นนทบุรี", ["ปากเกร็ด"]),
    "ศาลายา": ("นครปฐม", ["พุทธมณฑล"]),
    "มหาชัย": ("สมุทรสาคร", ["เมืองสมุทรสาคร"]),
    "พัทยา": ("ชลบุรี", ["บางละมุง"]),
    "ศรีราชา": ("ชลบุรี", ["ศรีราชา"]),
    "บางแสน": ("ชลบุรี", ["เมืองชลบุรี"]),
    "หาดใหญ่": ("สงขลา", ["หาดใหญ่"]),
    # แนวรถไฟฟ้า BTS / MRT / ARL (V3 Transit Expansion)
    "bts สายสีเขียว": ("กรุงเทพมหานคร", ["จตุจักร", "พญาไท", "ราชเทวี", "ปทุมวัน", "วัฒนา", "คลองเตย", "พระโขนง", "บางนา"]),
    "สายสีเขียว": ("กรุงเทพมหานคร", ["จตุจักร", "พญาไท", "ราชเทวี", "ปทุมวัน", "วัฒนา", "คลองเตย", "พระโขนง", "บางนา"]),
    "mrt สายสีน้ำเงิน": ("กรุงเทพมหานคร", ["บางซื่อ", "จตุจักร", "ดินแดง", "ห้วยขวาง", "วัฒนา", "คลองเตย", "สาทร", "บางรัก", "ปทุมวัน", "บางกอกใหญ่", "ภาษีเจริญ", "บางแค"]),
    "สายสีน้ำเงิน": ("กรุงเทพมหานคร", ["บางซื่อ", "จตุจักร", "ดินแดง", "ห้วยขวาง", "วัฒนา", "คลองเตย", "สาทร", "บางรัก", "ปทุมวัน", "บางกอกใหญ่", "ภาษีเจริญ", "บางแค"]),
    "mrt สายสีม่วง": ("นนทบุรี", ["บางใหญ่", "บางบัวทอง", "เมืองนนทบุรี"]),
    "สายสีม่วง": ("นนทบุรี", ["บางใหญ่", "บางบัวทอง", "เมืองนนทบุรี"]),
    "mrt สายสีเหลือง": ("กรุงเทพมหานคร", ["จตุจักร", "ลาดพร้าว", "วังทองหลาง", "บางกะปิ", "สวนหลวง", "ประเวศ"]),
    "สายสีเหลือง": ("กรุงเทพมหานคร", ["จตุจักร", "ลาดพร้าว", "วังทองหลาง", "บางกะปิ", "สวนหลวง", "ประเวศ"]),
    "mrt สายสีชมพู": ("กรุงเทพมหานคร", ["หลักสี่", "บางเขน", "คันนายาว", "มีนบุรี"]),
    "สายสีชมพู": ("กรุงเทพมหานคร", ["หลักสี่", "บางเขน", "คันนายาว", "มีนบุรี"]),
    "แอร์พอร์ตลิงก์": ("กรุงเทพมหานคร", ["ราชเทวี", "ห้วยขวาง", "สวนหลวง", "ประเวศ", "ลาดกระบัง"]),
    "arl": ("กรุงเทพมหานคร", ["ราชเทวี", "ห้วยขวาง", "สวนหลวง", "ประเวศ", "ลาดกระบัง"]),
    "bts อ่อนนุช": ("กรุงเทพมหานคร", ["วัฒนา", "พระโขนง", "สวนหลวง"]),
    "bts บางนา": ("กรุงเทพมหานคร", ["บางนา"]),
    "bts อารีย์": ("กรุงเทพมหานคร", ["พญาไท"]),
    "bts ทองหล่อ": ("กรุงเทพมหานคร", ["วัฒนา"]),
    "mrt พระราม 9": ("กรุงเทพมหานคร", ["ห้วยขวาง", "ดินแดง"]),
    "mrt รัชดา": ("กรุงเทพมหานคร", ["ดินแดง", "ห้วยขวาง", "จตุจักร"]),
    "mrt บางใหญ่": ("นนทบุรี", ["บางใหญ่"]),
    # ถนนในกรุงเทพฯ ที่ชื่อตรงกับจังหวัด (กันสับสนกับชื่อจังหวัด)
    "ถนนศรีอยุธยา": ("กรุงเทพมหานคร", ["ราชเทวี", "พญาไท", "ดุสิต"]),
    "ถ.ศรีอยุธยา": ("กรุงเทพมหานคร", ["ราชเทวี", "พญาไท", "ดุสิต"]),
    "ถนนพิษณุโลก": ("กรุงเทพมหานคร", ["ดุสิต"]),
    "ถ.พิษณุโลก": ("กรุงเทพมหานคร", ["ดุสิต"]),
    "ถนนสุโขทัย": ("กรุงเทพมหานคร", ["ดุสิต"]),
    "ถ.สุโขทัย": ("กรุงเทพมหานคร", ["ดุสิต"]),
    "ถนนเพชรบุรี": ("กรุงเทพมหานคร", ["ราชเทวี", "ห้วยขวาง", "วัฒนา"]),
    "ถ.เพชรบุรี": ("กรุงเทพมหานคร", ["ราชเทวี", "ห้วยขวาง", "วัฒนา"]),
    "เพชรบุรีตัดใหม่": ("กรุงเทพมหานคร", ["ราชเทวี", "ห้วยขวาง", "วัฒนา"]),
    "ถนนนราธิวาส": ("กรุงเทพมหานคร", ["สาทร", "ยานนาวา", "บางรัก"]),
    "ถนนกำแพงเพชร": ("กรุงเทพมหานคร", ["จตุจักร", "บางซื่อ"]),
    # โซน CBD สาทร / สีลม (ถนนสาทรกั้นระหว่างเขตสาทรและเขตบางรัก เช่น เออร์บานา สาทร อยู่ในเขตบางรัก)
    "สาทร": ("กรุงเทพมหานคร", ["สาทร", "บางรัก", "ยานนาวา"]),
    "ถนนสาทร": ("กรุงเทพมหานคร", ["สาทร", "บางรัก"]),
    "ถ.สาทร": ("กรุงเทพมหานคร", ["สาทร", "บางรัก"]),
    "สาทรเหนือ": ("กรุงเทพมหานคร", ["บางรัก", "สาทร"]),
    "สาทรใต้": ("กรุงเทพมหานคร", ["สาทร", "บางรัก"]),
    "สีลม": ("กรุงเทพมหานคร", ["บางรัก", "สาทร"]),
    "ถนนสีลม": ("กรุงเทพมหานคร", ["บางรัก", "สาทร"]),
    "ถ.สีลม": ("กรุงเทพมหานคร", ["บางรัก", "สาทร"]),
    "สามย่าน": ("กรุงเทพมหานคร", ["ปทุมวัน", "บางรัก"]),
}

_ISAN_PROVINCES: List[str] = [
    "นครราชสีมา", "ขอนแก่น", "อุดรธานี", "อุบลราชธานี", "บุรีรัมย์",
    "สุรินทร์", "ศรีสะเกษ", "ร้อยเอ็ด", "ชัยภูมิ", "สกลนคร",
    "กาฬสินธุ์", "มหาสารคาม", "นครพนม", "เลย", "ยโสธร",
    "หนองคาย", "หนองบัวลำภู", "บึงกาฬ", "มุกดาหาร", "อำนาจเจริญ",
]
_NORTH_PROVINCES: List[str] = [
    "เชียงใหม่", "เชียงราย", "ลำปาง", "ลำพูน", "แพร่", "น่าน",
    "พะเยา", "แม่ฮ่องสอน", "อุตรดิตถ์", "พิษณุโลก", "สุโขทัย",
    "ตาก", "กำแพงเพชร", "พิจิตร", "เพชรบูรณ์", "นครสวรรค์", "อุทัยธานี",
]
_SOUTH_PROVINCES: List[str] = [
    "สุราษฎร์ธานี", "สงขลา", "ภูเก็ต", "นครศรีธรรมราช", "กระบี่",
    "พังงา", "ตรัง", "พัทลุง", "ชุมพร", "ระนอง",
    "สตูล", "ปัตตานี", "ยะลา", "นราธิวาส",
]
_EAST_PROVINCES: List[str] = [
    "ชลบุรี", "ระยอง", "จันทบุรี", "ตราด", "ฉะเชิงเทรา", "ปราจีนบุรี", "สระแก้ว",
]
_WEST_PROVINCES: List[str] = [
    "กาญจนบุรี", "ราชบุรี", "เพชรบุรี", "ประจวบคีรีขันธ์", "สุพรรณบุรี",
]
_CENTRAL_PROVINCES: List[str] = [
    "กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "นครปฐม",
    "พระนครศรีอยุธยา", "อ่างทอง", "ลพบุรี", "สิงห์บุรี", "ชัยนาท",
    "สระบุรี", "นครนายก", "สมุทรสงคราม",
]
_METRO_PROVINCES: List[str] = [
    "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "นครปฐม",
]

REGION_PROVINCES: Dict[str, List[str]] = {
    "อีสาน": _ISAN_PROVINCES,
    "ภาคอีสาน": _ISAN_PROVINCES,
    "ภาคตะวันออกเฉียงเหนือ": _ISAN_PROVINCES,
    "ตะวันออกเฉียงเหนือ": _ISAN_PROVINCES,
    "ภาคเหนือ": _NORTH_PROVINCES,
    "โซนภาคเหนือ": _NORTH_PROVINCES,
    "ภาคใต้": _SOUTH_PROVINCES,
    "โซนภาคใต้": _SOUTH_PROVINCES,
    "ภาคตะวันออก": _EAST_PROVINCES,
    "โซนภาคตะวันออก": _EAST_PROVINCES,
    "ภาคตะวันตก": _WEST_PROVINCES,
    "โซนภาคตะวันตก": _WEST_PROVINCES,
    "ภาคกลาง": _CENTRAL_PROVINCES,
    "โซนภาคกลาง": _CENTRAL_PROVINCES,
    "ปริมณฑล": _METRO_PROVINCES,
}


# ==============================================================================
# 2. PRE-COMPILED REGEX & TYPE RULES
# ==============================================================================
PRICE_RE = re.compile(r"[\d,]+(?:\.\d+)?")
GEO_PREFIX_RE = re.compile(r"^(?:จังหวัด|จ\.|อำเภอ|อ\.|เขต|แขวง|ตำบล|ต\.)\s*")
PROXIMITY_RE = re.compile(
    r"(?:ใกล้|ติด|ห่างจาก|ห่าง|ตรงข้าม|เยื้อง|ถัดจาก|ปากซอย|เข้าซอย|เพียง\s*\d+)[^,.\n()]{0,45}"
)

# Order matters: บ้านแฝด must be checked before บ้านเดี่ยว
NORM_TYPE_RULES: List[Tuple[str, re.Pattern]] = [
    ("บ้านแฝด", re.compile(r"บ้านแฝด")),
    ("บ้านเดี่ยว", re.compile(r"บ้านเดี่ยว|บ้านพักอาศัย")),
    ("ทาวน์โฮม", re.compile(r"ทาวน์เฮ้าส์|ทาวน์เฮาส์|ทาวน์โฮม|ทวาน์โฮม|บ้านแถว")),
    ("คอนโด", re.compile(r"คอนโด|ห้องชุด|อาคารชุด|condo", re.IGNORECASE)),
    ("อาคารพาณิชย์", re.compile(r"อาคารพาณิชย์|อาคารพาณิช|ตึกแถว|โฮมออฟฟิศ")),
    ("ที่ดิน", re.compile(r"ที่ดินเปล่า|ที่ดินพร้อมสิ่งปลูกสร้าง|แปลงที่ดิน|ที่ดิน")),
]

SUBTYPE_RULES: Dict[str, re.Pattern] = {
    "โรงแรม": re.compile(r"โรงแรม|รีสอร์ท|โฮสเทล|hotel|resort", re.IGNORECASE),
    "โกดัง": re.compile(r"โกดัง|คลังสินค้า|โรงงาน|warehouse", re.IGNORECASE),
    "หอพัก": re.compile(r"หอพัก|อพาร์ทเม้นท์|อพาร์ทเมนท์|อพาร์ตเมนต์|ห้องเช่า|apartment", re.IGNORECASE),
    "สำนักงาน": re.compile(r"สำนักงาน|ออฟฟิศ|โฮมออฟฟิศ|office", re.IGNORECASE),
}

SOLD_STATUSES = {"sold_archive", "transferred", "booked", "sold"}


# ==============================================================================
# 3. NORMALIZATION HELPERS
# ==============================================================================
_DEDUP_PREFIX_RE = re.compile(r"^(?:PAMCO_|KTB-|KBANK-|KKP-|SCB-|TTB-|GSB-|SAM-|ALPHA-)", re.IGNORECASE)


def _norm_dedup_id(pid: str) -> str:
    return _DEDUP_PREFIX_RE.sub("", str(pid or "").strip().upper())


def parse_price(raw_price: Any) -> int:
    """Convert '3,500,000 บาท' -> 3500000, '0.00 บาท'/None -> 0."""
    if raw_price is None:
        return 0
    if isinstance(raw_price, (int, float)):
        return max(0, int(raw_price))
    m = PRICE_RE.search(str(raw_price))
    if not m:
        return 0
    try:
        return max(0, int(float(m.group(0).replace(",", ""))))
    except ValueError:
        return 0


def clean_geo(text: Optional[str]) -> str:
    if not text:
        return ""
    cleaned = GEO_PREFIX_RE.sub("", str(text).strip())
    if cleaned in ("กทม", "กทม.", "กรุงเทพ", "กรุงเทพฯ"):
        return "กรุงเทพมหานคร"
    return cleaned


def normalize_district(
    province: str,
    raw_district: Optional[str],
    location: str,
    title: str,
    province_districts: Dict[str, List[str]],
) -> str:
    """Trust province_th as source of truth; validate/extract district_th within that province only."""
    valid_districts = province_districts.get(province, [])
    dist = clean_geo(raw_district)
    if dist and (not valid_districts or dist in valid_districts):
        return dist
    haystack = f"{location or ''} {title or ''}"
    for cand in sorted(valid_districts, key=len, reverse=True):
        if cand in haystack:
            return cand
    return dist


def classify_norm_type(category: str, sub_category: str, title: str) -> str:
    primary_text = f"{sub_category or ''} {category or ''}"
    for label, pattern in NORM_TYPE_RULES:
        if pattern.search(primary_text):
            return label
    for label, pattern in NORM_TYPE_RULES:
        if pattern.search(title or ""):
            return label
    return clean_geo(category) or "อื่นๆ"


def extract_sub_types(title: str, sub_category: str, description: str) -> str:
    """Return '|โรงแรม|โกดัง|' while ignoring proximity phrases like 'ใกล้โรงแรม...'."""
    found = set()
    head_text = f"{sub_category or ''} {title or ''}"
    safe_desc = PROXIMITY_RE.sub(" ", description or "")
    for tag, pattern in SUBTYPE_RULES.items():
        if pattern.search(head_text) or pattern.search(safe_desc):
            found.add(tag)
    return f"|{'|'.join(sorted(found))}|" if found else ""


# ==============================================================================
# 3B. V3 FEATURE BITMASK, NEGATION GUARD & GEO DISTANCE
# ==============================================================================
FEATURE_BITS: Dict[str, int] = {
    "NEAR_TRANSIT": 1 << 0,    # 1
    "DIRECT_INSTALL": 1 << 1,  # 2
    "PET_FRIENDLY": 1 << 2,    # 4
    "CORNER_UNIT": 1 << 3,     # 8
    "RENOVATED": 1 << 4,       # 16
    "NO_FLOOD": 1 << 5,        # 32
}

NEGATION_RE = re.compile(
    r"(?:ห้าม|ไม่ให้|ไม่อนุญาต|ไม่รับ|งด|ไม่มี|ไม่รวม)[^,.\n()]{0,25}"
)

FEATURE_RULES: Dict[str, re.Pattern] = {
    "NEAR_TRANSIT": re.compile(r"bts|mrt|arl|รถไฟฟ้า|แอร์พอร์ตลิงก์|สายสีเขียว|สายสีน้ำเงิน|สายสีม่วง|สายสีเหลือง|สายสีชมพู", re.I),
    "DIRECT_INSTALL": re.compile(r"ผ่อนตรง|ผ่อนกับเจ้าของ|ผ่อนโดยตรง"),
    "PET_FRIENDLY": re.compile(r"เลี้ยงสัตว์ได้|pet\s*friendly|อนุญาตให้เลี้ยงสัตว์", re.I),
    "CORNER_UNIT": re.compile(r"หลังมุม|ห้องมุม|แปลงมุม|บ้านมุม|หัวมุม"),
    "RENOVATED": re.compile(r"รีโนเวท|renovate|ปรับปรุงใหม่|ตกแต่งใหม่|พร้อมเข้าอยู่|พร้อมอยู่", re.I),
    "NO_FLOOD": re.compile(r"น้ำไม่ท่วม|ไม่เคยท่วม|ปลอดน้ำท่วม|ถมสูง"),
}

PARKING_RE = re.compile(r"จอดรถ(?:ได้)?\s*(\d+)\s*คัน")


def extract_features_and_parking(title: str, desc: str) -> Tuple[int, int]:
    """Compute V3 feature_mask (INTEGER bitmask) and parking_spots once at startup."""
    full_text = f"{title or ''} {desc or ''}"
    mask = 0
    if FEATURE_RULES["NO_FLOOD"].search(full_text):
        mask |= FEATURE_BITS["NO_FLOOD"]

    safe_text = NEGATION_RE.sub(" ", full_text)
    for code, pattern in FEATURE_RULES.items():
        if code == "NO_FLOOD":
            continue
        if pattern.search(safe_text):
            mask |= FEATURE_BITS[code]

    m_park = PARKING_RE.search(full_text)
    parking = int(m_park.group(1)) if m_park else 0
    return mask, parking


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * R * math.asin(math.sqrt(a))


# ==============================================================================
# 4. SEARCH RESULT & SESSION STORE
# ==============================================================================
@dataclass
class SearchResult:
    ids: List[str]
    total: int
    selected_province: str = ""
    selected_district: str = ""
    ambiguous_provinces: List[Tuple[str, int]] = field(default_factory=list)
    bank_counts: Dict[str, int] = field(default_factory=dict)
    fallback_note: Optional[str] = None


@dataclass
class SearchSession:
    sid: str
    query_label: str
    matched_ids: List[str]
    total: int
    cursor: int = 0
    page_size: int = 5
    filters: Dict[str, Any] = field(default_factory=dict)
    ambiguous_provinces: List[Tuple[str, int]] = field(default_factory=list)
    bank_counts: Dict[str, int] = field(default_factory=dict)
    fallback_note: Optional[str] = None
    expires_at: float = 0.0


class SessionStore:
    """Thread-safe in-memory OrderedDict session store with TTL & bounded size."""

    def __init__(self, max_users: int = 2000, ttl_sec: int = 1800):
        self._store: OrderedDict[str, SearchSession] = OrderedDict()
        self._lock = threading.RLock()
        self.max_users = max_users
        self.ttl_sec = ttl_sec

    def create(
        self,
        user_id: str,
        query_label: str,
        matched_ids: List[str],
        page_size: int = 5,
        filters: Optional[Dict[str, Any]] = None,
        ambiguous_provinces: Optional[List[Tuple[str, int]]] = None,
        bank_counts: Optional[Dict[str, int]] = None,
        fallback_note: Optional[str] = None,
    ) -> SearchSession:
        with self._lock:
            session = SearchSession(
                sid=uuid.uuid4().hex[:8],
                query_label=query_label,
                matched_ids=list(matched_ids),
                total=len(matched_ids),
                cursor=0,
                page_size=page_size,
                filters=dict(filters or {}),
                ambiguous_provinces=list(ambiguous_provinces or []),
                bank_counts=dict(bank_counts or {}),
                fallback_note=fallback_note,
                expires_at=time.monotonic() + self.ttl_sec,
            )
            self._store[user_id] = session
            self._store.move_to_end(user_id)
            if len(self._store) > self.max_users:
                self._store.popitem(last=False)
            return session

    def get(self, user_id: str) -> Optional[SearchSession]:
        with self._lock:
            session = self._store.get(user_id)
            if not session:
                return None
            if time.monotonic() > session.expires_at:
                self._store.pop(user_id, None)
                return None
            session.expires_at = time.monotonic() + self.ttl_sec
            self._store.move_to_end(user_id)
            return session

    def advance_cursor(
        self,
        user_id: str,
        count: Optional[int] = None,
        offset: Optional[int] = None,
        expected_sid: Optional[str] = None,
    ) -> Optional[Tuple[SearchSession, int, int, List[str]]]:
        """Atomically slice next page and advance cursor under RLock."""
        with self._lock:
            session = self.get(user_id)
            if not session:
                return None
            if expected_sid is not None and session.sid != expected_sid:
                return None
            start = session.cursor if offset is None else max(0, offset)
            if start >= session.total:
                return session, start, start, []
            step = count if (count is not None and count > 0) else session.page_size
            end = min(start + step, session.total)
            session.cursor = end
            return session, start, end, list(session.matched_ids[start:end])


# ==============================================================================
# 5. LINE QUICK REPLY & POSTBACK HELPERS (<= 20 chars label, <= 300B data)
# ==============================================================================
def short_province_label(province: str, count: int) -> str:
    """LINE Quick Reply label max length is 20 characters."""
    short_p = province.replace("กรุงเทพมหานคร", "กทม.")
    suffix = f" ({count})"
    max_name = max(1, 20 - len(suffix))
    return f"{short_p[:max_name]}{suffix}"[:20]


def build_pagination_quick_replies(session: SearchSession, shown_end: int) -> List[Dict[str, Any]]:
    """Build Quick Reply items for +5/+10/+20 page / restart + ambiguous province switchers."""
    items: List[Dict[str, Any]] = []
    remaining = max(0, session.total - shown_end)
    if remaining > 0:
        seen_counts = set()
        for step in (5, 10, 20):
            cnt = min(step, remaining)
            if cnt <= 0 or cnt in seen_counts:
                continue
            seen_counts.add(cnt)
            label = f"ดูเพิ่ม {cnt} หลัง"[:20]
            pb_data = urlencode({"action": "page", "sid": session.sid, "offset": shown_end, "count": cnt})
            items.append({
                "type": "action",
                "action": {
                    "type": "postback",
                    "label": label,
                    "data": pb_data,
                    "displayText": f"ขอเพิ่มอีก {cnt} หลัง",
                },
            })
            if cnt == remaining:
                break
    elif session.total > session.page_size:
        pb_data = urlencode({"action": "page", "sid": session.sid, "offset": 0})
        items.append({
            "type": "action",
            "action": {
                "type": "postback",
                "label": "ดูตั้งแต่หลังแรก"[:20],
                "data": pb_data,
                "displayText": "ขอดูใหม่ตั้งแต่หลังแรก",
            },
        })

    dist = session.filters.get("district") or ""
    for prov, cnt in session.ambiguous_provinces[:4]:
        pb_data = urlencode({"action": "switch_prov", "sid": session.sid, "prov": prov})
        if len(pb_data.encode("utf-8")) > 300:
            continue
        items.append({
            "type": "action",
            "action": {
                "type": "postback",
                "label": short_province_label(prov, cnt),
                "data": pb_data,
                "displayText": f"ขอดูที่ {dist} จ.{prov}".strip(),
            },
        })
    return items[:13]


# ==============================================================================
# 6. SQLITE :MEMORY: PROPERTY ENGINE
# ==============================================================================
class PropertyEngine:
    def __init__(self, province_districts: Optional[Dict[str, List[str]]] = None):
        self._lock = threading.RLock()
        self.conn = sqlite3.connect(":memory:", check_same_thread=False)
        self.province_districts: Dict[str, List[str]] = {
            k: list(v) for k, v in (province_districts or DEFAULT_PROVINCE_DISTRICTS).items()
        }
        self.active_by_id: Dict[str, Dict[str, Any]] = {}
        self.archive_compressed: Dict[str, bytes] = {}
        self._init_schema()

    def _init_schema(self):
        with self._lock:
            self.conn.executescript("""
                CREATE TABLE IF NOT EXISTS properties (
                    id TEXT PRIMARY KEY,
                    bank TEXT NOT NULL,
                    province TEXT NOT NULL,
                    district TEXT NOT NULL,
                    norm_type TEXT NOT NULL,
                    sub_types TEXT NOT NULL,
                    price INTEGER NOT NULL,
                    has_price INTEGER NOT NULL,
                    zone_text TEXT NOT NULL,
                    feature_mask INTEGER NOT NULL DEFAULT 0,
                    parking_spots INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_geo_type ON properties (province, district, norm_type, has_price, price);
                CREATE INDEX IF NOT EXISTS idx_prov_type ON properties (province, norm_type, has_price, price);
                CREATE INDEX IF NOT EXISTS idx_price ON properties (has_price, price);
            """)

    def load_active_items(self, items: List[Dict[str, Any]]):
        rows = []
        with self._lock:
            self.active_by_id.clear()
            self.conn.execute("DELETE FROM properties")
            for item in items:
                st = str(item.get("status") or "").strip().lower()
                if st in SOLD_STATUSES or item.get("is_image_soldout"):
                    continue
                pid = str(item.get("id") or "").strip()
                if not pid:
                    continue
                bank = str(item.get("bank_source") or "Siwasup").strip()
                raw_prov = item.get("province_th") or item.get("province")
                if not raw_prov and "•" in str(item.get("location") or ""):
                    raw_prov = str(item.get("location")).split("•")[-1].strip()
                prov = clean_geo(raw_prov)
                dist = normalize_district(
                    prov,
                    item.get("district_th"),
                    str(item.get("location") or ""),
                    str(item.get("title") or ""),
                    self.province_districts,
                )
                price_int = parse_price(item.get("price"))
                norm_type = classify_norm_type(
                    str(item.get("category") or ""),
                    str(item.get("sub_category") or ""),
                    str(item.get("title") or ""),
                )
                sub_types = extract_sub_types(
                    str(item.get("title") or ""),
                    str(item.get("sub_category") or ""),
                    str(item.get("description") or ""),
                )
                zone_text = " ".join([
                    str(item.get("location") or ""),
                    str(item.get("subdistrict_th") or ""),
                    str(item.get("district_th") or ""),
                    str(item.get("title") or ""),
                    str(item.get("search_keywords") or ""),
                ]).lower()

                fmask, parking = extract_features_and_parking(
                    str(item.get("title") or ""),
                    str(item.get("description") or ""),
                )

                self.active_by_id[pid] = item
                rows.append((pid, bank, prov, dist, norm_type, sub_types, price_int, 1 if price_int > 0 else 0, zone_text, fmask, parking))

            with self.conn:
                self.conn.executemany(
                    "INSERT OR REPLACE INTO properties VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    rows,
                )

    def load_archive_items(self, items: List[Dict[str, Any]]):
        with self._lock:
            self.archive_compressed.clear()
            for item in items:
                code = str(item.get("c") or item.get("id") or "").strip()
                if not code:
                    continue
                raw = json.dumps(item, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                self.archive_compressed[code.lower()] = zlib.compress(raw, level=1)

    def get_active(self, pid: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            return self.active_by_id.get(str(pid))

    def get_archive_by_code(self, code: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            blob = self.archive_compressed.get(str(code or "").strip().lower())
            if not blob:
                return None
            return json.loads(zlib.decompress(blob).decode("utf-8"))

    def resolve_zone(
        self,
        raw_zone: Optional[str],
        province: Optional[str],
        district: Optional[str],
    ) -> Tuple[str, List[str], str]:
        prov = clean_geo(province)
        if raw_zone:
            key = re.sub(r"^(?:โซน|โวน|แถวๆ|แถว|แถบ|ย่าน|ทำเล|ตรง|ใกล้|หน้า|หลัง|บริเวณ|พิกัด|ละแวก)\s*", "", raw_zone.strip()).strip()
            key_low = key.lower()
            zone_kw_clean = re.sub(r"^(?:ถนน|ถ\.)\s*", "", key_low).strip() or key_low
            alias_hit = ZONE_ALIAS.get(key) or ZONE_ALIAS.get(key_low)
            if not alias_hit:
                for alias_k in sorted((k for k in ZONE_ALIAS if len(k) >= 3), key=len, reverse=True):
                    if alias_k.lower() in key_low:
                        alias_hit = ZONE_ALIAS[alias_k]
                        break
            if alias_hit:
                p, dists = alias_hit
                if not p:
                    if prov:
                        prov_dists = set(self.province_districts.get(prov, []))
                        scoped = [d for d in dists if d in prov_dists]
                        return prov, (scoped if scoped else list(dists)), zone_kw_clean
                    return "", list(dists), zone_kw_clean
                if not prov or prov == p:
                    return p, list(dists), zone_kw_clean
        dists = [clean_geo(district)] if district else []
        return prov, dists, (raw_zone.strip().lower() if raw_zone else "")

    @staticmethod
    def resolve_region_provinces(raw_zone: Optional[str], raw_province: Optional[str]) -> Optional[List[str]]:
        for candidate in (raw_zone, raw_province):
            if candidate:
                key = str(candidate).strip()
                if key in REGION_PROVINCES:
                    return list(REGION_PROVINCES[key])
        return None

    def _count_by_province(
        self,
        district: str,
        norm_types: Optional[List[str]] = None,
        sub_type: str = "",
        min_p: Optional[int] = None,
        max_p: Optional[int] = None,
        banks: Optional[List[str]] = None,
    ) -> List[Tuple[str, int]]:
        where, params = ["district = ?", "province != ''"], [district]
        if norm_types:
            ph = ",".join("?" for _ in norm_types)
            where.append(f"norm_type IN ({ph})")
            params.extend(norm_types)
        if sub_type:
            where.append("sub_types LIKE ?")
            params.append(f"%|{sub_type}|%")
        if banks:
            ph = ",".join("?" for _ in banks)
            where.append(f"UPPER(bank) IN ({ph})")
            params.extend([b.upper() for b in banks])
        if min_p is not None:
            where.append("has_price = 1 AND price >= ?")
            params.append(min_p)
        if max_p is not None:
            where.append("has_price = 1 AND price <= ?")
            params.append(max_p)

        sql = f"""
            SELECT province, COUNT(*) AS cnt
            FROM properties
            WHERE {' AND '.join(where)}
            GROUP BY province
            ORDER BY (province = 'กรุงเทพมหานคร') DESC, cnt DESC
        """
        with self._lock:
            return [(r[0], r[1]) for r in self.conn.execute(sql, params).fetchall()]

    def _run_sql(
        self,
        province: str = "",
        districts: Optional[List[str]] = None,
        norm_types: Optional[List[str]] = None,
        sub_type: str = "",
        min_p: Optional[int] = None,
        max_p: Optional[int] = None,
        banks: Optional[List[str]] = None,
        zone_kw: str = "",
        target_p: Optional[int] = None,
        unlimited: bool = False,
        limit: int = 500,
        provinces: Optional[List[str]] = None,
    ) -> List[Tuple[str, str]]:
        where, params = ["1=1"], []
        if provinces:
            ph = ",".join("?" for _ in provinces)
            where.append(f"province IN ({ph})")
            params.extend(provinces)
        elif province:
            where.append("province = ?")
            params.append(province)
        if districts:
            ph = ",".join("?" for _ in districts)
            where.append(f"district IN ({ph})")
            params.extend(districts)
        if norm_types:
            ph = ",".join("?" for _ in norm_types)
            where.append(f"norm_type IN ({ph})")
            params.extend(norm_types)
        if sub_type:
            where.append("sub_types LIKE ?")
            params.append(f"%|{sub_type}|%")
        if banks:
            ph = ",".join("?" for _ in banks)
            where.append(f"UPPER(bank) IN ({ph})")
            params.extend([b.upper() for b in banks])
        if min_p is not None:
            where.append("has_price = 1 AND price >= ?")
            params.append(min_p)
        if max_p is not None:
            where.append("has_price = 1 AND price <= ?")
            params.append(max_p)
        elif not unlimited:
            is_comm_or_land = bool(sub_type) or any(t in (norm_types or []) for t in ("อาคารพาณิชย์", "ที่ดิน"))
            default_max = 500_000_000 if is_comm_or_land else 60_000_000
            where.append("has_price = 1 AND price >= 800000 AND price <= ?")
            params.append(default_max)

        order_parts = []
        if zone_kw:
            order_parts.append("(district = ? OR zone_text LIKE ?) DESC")
            params.extend([zone_kw, f"%{zone_kw}%"])
        if unlimited:
            order_parts.append("has_price DESC, price DESC")
        elif target_p is not None:
            order_parts.append("has_price DESC, ABS(price - ?) ASC")
            params.append(target_p)
        else:
            order_parts.append("has_price DESC, price ASC")

        sql = f"SELECT id, bank FROM properties WHERE {' AND '.join(where)} ORDER BY {', '.join(order_parts)} LIMIT ?"
        params.append(limit)
        with self._lock:
            return [(r[0], r[1]) for r in self.conn.execute(sql, params).fetchall()]

    def search(
        self,
        province: Optional[str] = None,
        district: Optional[str] = None,
        zone: Optional[str] = None,
        norm_types: Optional[List[str]] = None,
        sub_type: Optional[str] = None,
        min_p: Optional[int] = None,
        max_p: Optional[int] = None,
        banks: Optional[List[str]] = None,
        unlimited: bool = False,
    ) -> SearchResult:
        reg_provs = self.resolve_region_provinces(zone, province)
        prov, dists, zone_kw = ("", [], "") if reg_provs else self.resolve_zone(zone, province, district)
        ambiguous_others: List[Tuple[str, int]] = []

        if not reg_provs and not prov and len(dists) == 1:
            prov_counts = self._count_by_province(
                dists[0], norm_types=norm_types, sub_type=sub_type or "", min_p=min_p, max_p=max_p, banks=banks
            )
            if len(prov_counts) > 1:
                prov = prov_counts[0][0]
                ambiguous_others = prov_counts[1:5]
            elif len(prov_counts) == 1:
                prov = prov_counts[0][0]

        target_p = ((min_p + max_p) // 2) if (min_p and max_p) else (max_p or 4_000_000)

        rows = self._run_sql(
            prov, dists, norm_types, sub_type or "", min_p, max_p, banks, zone_kw, target_p, unlimited,
            provinces=reg_provs,
        )
        # If sub_type search (e.g. โรงแรม) with no explicit budget found 0 priced items, retry including has_price=0 (0.00 บาท)
        if not rows and sub_type and min_p is None and max_p is None:
            rows = self._run_sql(
                prov, dists, norm_types, sub_type, None, None, banks, zone_kw, target_p, True,
                provinces=reg_provs,
            )
        if rows:
            seen_norm = set()
            dedup_rows = []
            for pid, bk in rows:
                nk = _norm_dedup_id(pid)
                if nk and nk in seen_norm:
                    continue
                if nk:
                    seen_norm.add(nk)
                dedup_rows.append((pid, bk))
            bank_counts = dict(Counter(b for _, b in dedup_rows).most_common())
            dedup_rows = self._boost_siwasup_rows(dedup_rows)
            return SearchResult(
                ids=[pid for pid, _ in dedup_rows],
                total=len(dedup_rows),
                selected_province=prov,
                selected_district=dists[0] if len(dists) == 1 else "",
                ambiguous_provinces=ambiguous_others,
                bank_counts=bank_counts,
            )

        # Controlled Fallback 1: บ้านเดี่ยว -> บ้านแฝด
        if norm_types == ["บ้านเดี่ยว"]:
            fb_rows = self._run_sql(
                prov, dists, ["บ้านแฝด"], sub_type or "", min_p, max_p, banks, zone_kw, target_p, unlimited,
                provinces=reg_provs,
            )
            if fb_rows:
                bank_counts = dict(Counter(b for _, b in fb_rows).most_common())
                fb_rows = self._boost_siwasup_rows(fb_rows)
                return SearchResult(
                    ids=[pid for pid, _ in fb_rows],
                    total=len(fb_rows),
                    selected_province=prov,
                    selected_district=dists[0] if len(dists) == 1 else "",
                    ambiguous_provinces=ambiguous_others,
                    bank_counts=bank_counts,
                    fallback_note="ไม่พบบ้านเดี่ยวในพื้นที่ที่ระบุ น้องศิวาขอแนะนำบ้านแฝดในโซนเดียวกันแทนนะครับ",
                )

        return SearchResult(ids=[], total=0, selected_province=prov, selected_district=dists[0] if len(dists) == 1 else "")

    def _run_sql_v3(
        self,
        province: str = "",
        districts: Optional[List[str]] = None,
        norm_types: Optional[List[str]] = None,
        sub_type: str = "",
        min_p: Optional[int] = None,
        max_p: Optional[int] = None,
        banks: Optional[List[str]] = None,
        zone_kw: str = "",
        target_p: Optional[int] = None,
        unlimited: bool = False,
        req_mask: int = 0,
        min_parking: Optional[int] = None,
        limit: int = 500,
        provinces: Optional[List[str]] = None,
    ) -> List[Tuple[str, str, int]]:
        where, params = ["1=1"], []
        if provinces:
            ph = ",".join("?" for _ in provinces)
            where.append(f"province IN ({ph})")
            params.extend(provinces)
        elif province:
            where.append("province = ?")
            params.append(province)
        if districts:
            ph = ",".join("?" for _ in districts)
            where.append(f"district IN ({ph})")
            params.extend(districts)
        if norm_types:
            ph = ",".join("?" for _ in norm_types)
            where.append(f"norm_type IN ({ph})")
            params.extend(norm_types)
        if sub_type:
            where.append("sub_types LIKE ?")
            params.append(f"%|{sub_type}|%")
        if banks:
            ph = ",".join("?" for _ in banks)
            where.append(f"UPPER(bank) IN ({ph})")
            params.extend([b.upper() for b in banks])
        if min_p is not None:
            where.append("has_price = 1 AND price >= ?")
            params.append(min_p)
        if max_p is not None:
            where.append("has_price = 1 AND price <= ?")
            params.append(max_p)
        elif not unlimited:
            is_comm_or_land = bool(sub_type) or any(t in (norm_types or []) for t in ("อาคารพาณิชย์", "ที่ดิน"))
            default_max = 500_000_000 if is_comm_or_land else 60_000_000
            where.append("has_price = 1 AND price >= 800000 AND price <= ?")
            params.append(default_max)
        if req_mask > 0:
            where.append("(feature_mask & ?) = ?")
            params.extend([req_mask, req_mask])
        if min_parking is not None and min_parking > 0:
            where.append("parking_spots >= ?")
            params.append(min_parking)

        order_parts = []
        if zone_kw:
            order_parts.append("(district = ? OR zone_text LIKE ?) DESC")
            params.extend([zone_kw, f"%{zone_kw}%"])
        if unlimited:
            order_parts.append("has_price DESC, price DESC")
        elif target_p is not None:
            order_parts.append("has_price DESC, ABS(price - ?) ASC")
            params.append(target_p)
        else:
            order_parts.append("has_price DESC, price ASC")

        sql = (
            f"SELECT id, bank, feature_mask FROM properties "
            f"WHERE {' AND '.join(where)} ORDER BY {', '.join(order_parts)} LIMIT ?"
        )
        params.append(limit)
        with self._lock:
            return [(r[0], r[1], r[2]) for r in self.conn.execute(sql, params).fetchall()]

    @staticmethod
    def _boost_siwasup_rows(
        rows: List[Tuple[Any, ...]],
        ratio: float = 0.30,
        first_page_size: int = 5,
        next_page_size: int = 10,
    ) -> List[Tuple[Any, ...]]:
        """Promote Siwasup listings to the top ~30% of each page while preserving relative order."""
        if not rows:
            return rows
        siwasup_rows = [r for r in rows if str(r[1]).strip().lower() == "siwasup"]
        other_rows = [r for r in rows if str(r[1]).strip().lower() != "siwasup"]
        if not siwasup_rows or not other_rows:
            return rows

        out: List[Tuple[Any, ...]] = []
        s_idx, o_idx = 0, 0
        s_len, o_len = len(siwasup_rows), len(other_rows)

        # First page
        first_quota = max(1, math.ceil(first_page_size * ratio))
        take_s = min(first_quota, s_len - s_idx)
        out.extend(siwasup_rows[s_idx : s_idx + take_s])
        s_idx += take_s
        take_o = min(first_page_size - take_s, o_len - o_idx)
        out.extend(other_rows[o_idx : o_idx + take_o])
        o_idx += take_o

        # Subsequent pages
        next_quota = max(1, math.ceil(next_page_size * ratio))
        while s_idx < s_len and o_idx < o_len:
            take_s = min(next_quota, s_len - s_idx)
            out.extend(siwasup_rows[s_idx : s_idx + take_s])
            s_idx += take_s
            take_o = min(next_page_size - take_s, o_len - o_idx)
            out.extend(other_rows[o_idx : o_idx + take_o])
            o_idx += take_o

        if s_idx < s_len:
            out.extend(siwasup_rows[s_idx:])
        if o_idx < o_len:
            out.extend(other_rows[o_idx:])
        return out

    @staticmethod
    def _dedup_v3_rows(rows: List[Tuple[str, str, int]]) -> List[Tuple[str, str, int]]:
        seen_norm = set()
        out = []
        for pid, bk, fmask in rows:
            nk = _norm_dedup_id(pid)
            if nk and nk in seen_norm:
                continue
            if nk:
                seen_norm.add(nk)
            out.append((pid, bk, fmask))
        return out

    def search_v3(
        self,
        province: Optional[str] = None,
        district: Optional[str] = None,
        zone: Optional[str] = None,
        norm_types: Optional[List[str]] = None,
        sub_type: Optional[str] = None,
        min_p: Optional[int] = None,
        max_p: Optional[int] = None,
        banks: Optional[List[str]] = None,
        unlimited: bool = False,
        features: Optional[List[str]] = None,
        min_parking: Optional[int] = None,
        extra_keywords: Optional[List[str]] = None,
        sort_by_distance: bool = False,
        ref_coords: Optional[Tuple[float, float]] = None,
        item_coords_fn: Optional[Callable[[Dict[str, Any]], Optional[Tuple[float, float]]]] = None,
    ) -> SearchResult:
        """
        V3 Search: Bitmask filtering + extra_keywords post-filter + Lat/Lng distance ranking
        + Soft Ranking fallback (int.bit_count()).
        """
        reg_provs = self.resolve_region_provinces(zone, province)
        prov, dists, zone_kw = ("", [], "") if reg_provs else self.resolve_zone(zone, province, district)
        ambiguous_others: List[Tuple[str, int]] = []

        if not reg_provs and not prov and len(dists) == 1:
            prov_counts = self._count_by_province(
                dists[0], norm_types=norm_types, sub_type=sub_type or "", min_p=min_p, max_p=max_p, banks=banks
            )
            if len(prov_counts) > 1:
                prov = prov_counts[0][0]
                ambiguous_others = prov_counts[1:5]
            elif len(prov_counts) == 1:
                prov = prov_counts[0][0]

        target_p = ((min_p + max_p) // 2) if (min_p and max_p) else (max_p or 4_000_000)
        req_mask = sum(FEATURE_BITS[c] for c in (features or []) if c in FEATURE_BITS)

        rows = self._run_sql_v3(
            prov, dists, norm_types, sub_type or "", min_p, max_p, banks, zone_kw,
            target_p, unlimited, req_mask, min_parking, provinces=reg_provs,
        )
        if not rows and sub_type and min_p is None and max_p is None:
            rows = self._run_sql_v3(
                prov, dists, norm_types, sub_type, None, None, banks, zone_kw,
                target_p, True, req_mask, min_parking, provinces=reg_provs,
            )

        dedup_rows = self._dedup_v3_rows(rows)

        # Narrow by rare extra_keywords in Python only on the already-narrowed SQLite set
        extra_kw_missed_note: Optional[str] = None
        if dedup_rows and extra_keywords:
            kws_low = [k.lower() for k in extra_keywords if k]
            narrowed = []
            for pid, bk, fmask in dedup_rows:
                item = self.get_active(pid) or {}
                blob = f"{item.get('title', '')} {item.get('description', '')} {item.get('location', '')}".lower()
                if all(kw in blob for kw in kws_low):
                    narrowed.append((pid, bk, fmask))
            if narrowed:
                dedup_rows = narrowed
            elif kws_low:
                kw_disp = ", ".join(str(k) for k in extra_keywords if k)
                extra_kw_missed_note = f"ยังไม่พบทรัพย์ที่ระบุ '{kw_disp}' โดยตรง น้องศิวาจึงคัดรายการในพื้นที่ใกล้เคียงมาให้แทนนะครับ"

        def _apply_dist_sort(target_rows: List[Tuple[str, str, int]]) -> List[Tuple[str, str, int]]:
            if not (target_rows and sort_by_distance and ref_coords and item_coords_fn):
                return target_rows
            ref_lat, ref_lng = ref_coords

            def _dist_key(row: Tuple[str, str, int]) -> Tuple[int, float]:
                item = self.get_active(row[0])
                coords = item_coords_fn(item) if item else None
                if coords is None:
                    return (1, 99999.0)
                return (0, haversine_km(ref_lat, ref_lng, coords[0], coords[1]))

            return sorted(target_rows, key=_dist_key)

        dedup_rows = _apply_dist_sort(dedup_rows)

        if dedup_rows:
            bank_counts = dict(Counter(b for _, b, _ in dedup_rows).most_common())
            dedup_rows = self._boost_siwasup_rows(dedup_rows)
            return SearchResult(
                ids=[pid for pid, _, _ in dedup_rows],
                total=len(dedup_rows),
                selected_province=prov,
                selected_district=dists[0] if len(dists) == 1 else "",
                ambiguous_provinces=ambiguous_others,
                bank_counts=bank_counts,
                fallback_note=extra_kw_missed_note,
            )

        # Soft Fallback: relax bitmask and sort by matching feature bit count (then distance if requested)
        if req_mask > 0:
            relaxed = self._run_sql_v3(
                prov, dists, norm_types, sub_type or "", min_p, max_p, banks, zone_kw,
                target_p, unlimited, 0, min_parking, provinces=reg_provs,
            )
            relaxed = self._dedup_v3_rows(relaxed)
            if relaxed:
                if sort_by_distance and ref_coords and item_coords_fn:
                    relaxed = _apply_dist_sort(relaxed)
                relaxed.sort(key=lambda r: (r[2] & req_mask).bit_count(), reverse=True)
                bank_counts = dict(Counter(b for _, b, _ in relaxed).most_common())
                relaxed = self._boost_siwasup_rows(relaxed)
                return SearchResult(
                    ids=[pid for pid, _, _ in relaxed],
                    total=len(relaxed),
                    selected_province=prov,
                    selected_district=dists[0] if len(dists) == 1 else "",
                    ambiguous_provinces=ambiguous_others,
                    bank_counts=bank_counts,
                    fallback_note="ยังไม่พบทรัพย์ที่ตรงสเปกย่อยครบทุกข้อ น้องศิวาเรียงรายการที่ตรงเงื่อนไขมากที่สุดมาให้ก่อนนะครับ",
                )

        # Controlled Fallback 1: บ้านเดี่ยว -> บ้านแฝด
        if norm_types == ["บ้านเดี่ยว"]:
            fb_rows = self._run_sql_v3(
                prov, dists, ["บ้านแฝด"], sub_type or "", min_p, max_p, banks, zone_kw,
                target_p, unlimited, req_mask, min_parking, provinces=reg_provs,
            )
            fb_rows = _apply_dist_sort(self._dedup_v3_rows(fb_rows))
            if fb_rows:
                bank_counts = dict(Counter(b for _, b, _ in fb_rows).most_common())
                fb_rows = self._boost_siwasup_rows(fb_rows)
                return SearchResult(
                    ids=[pid for pid, _, _ in fb_rows],
                    total=len(fb_rows),
                    selected_province=prov,
                    selected_district=dists[0] if len(dists) == 1 else "",
                    ambiguous_provinces=ambiguous_others,
                    bank_counts=bank_counts,
                    fallback_note="ไม่พบบ้านเดี่ยวในพื้นที่ที่ระบุ น้องศิวาขอแนะนำบ้านแฝดในโซนเดียวกันแทนนะครับ",
                )

        # Controlled Fallback 2: If a specific Bangkok zone/road had 0 matches in its exact districts, broaden to Bangkok sorted by proximity
        if zone and prov == "กรุงเทพมหานคร" and dists:
            bkk_rows = self._run_sql_v3(
                prov, None, norm_types, sub_type or "", min_p, max_p, banks, "",
                target_p, unlimited, req_mask, min_parking,
            )
            bkk_rows = self._dedup_v3_rows(bkk_rows)
            if bkk_rows and ref_coords and item_coords_fn:
                ref_lat, ref_lng = ref_coords
                bkk_rows.sort(
                    key=lambda r: (
                        0 if (c := item_coords_fn(self.get_active(r[0]))) is not None else 1,
                        haversine_km(ref_lat, ref_lng, c[0], c[1]) if c is not None else 99999.0,
                    )
                )
            if bkk_rows:
                bank_counts = dict(Counter(b for _, b, _ in bkk_rows).most_common())
                bkk_rows = self._boost_siwasup_rows(bkk_rows)
                return SearchResult(
                    ids=[pid for pid, _, _ in bkk_rows],
                    total=len(bkk_rows),
                    selected_province=prov,
                    selected_district="",
                    ambiguous_provinces=[],
                    bank_counts=bank_counts,
                    fallback_note=f"ยังไม่พบทรัพย์ในโซน{zone}โดยตรง น้องศิวาเรียงรายการในกรุงเทพมหานครที่ใกล้ที่สุดมาให้นะครับ",
                )

        return SearchResult(ids=[], total=0, selected_province=prov, selected_district=dists[0] if len(dists) == 1 else "")
