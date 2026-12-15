# 🎯 Decision Dashboard: LINE OA Bot "น้องศิวา" V2 (SQLite Search Engine, Geo-Norm, Quick Reply & Postback Pagination)
**สถานะ:** โหวตครบทั้ง 3 ฝ่ายแล้ว — พร้อมให้แม่ทัพ (พี่ต้น) ตัดสินใจเลือก Option A / B / C

## 📋 สรุปขอบเขตทางเลือก (Options Scope)
- **Option A: Direct In-Place Cutover in `line_gemini_webhook.py` (Single-File)**
  - เพิ่ม `sqlite3(':memory:')` + Startup Geo-Normalization + `zlib` compression สำหรับ `CATALOG` + Ambiguous District Quick Reply (`GROUP BY province`) + Postback Pagination (`SessionStore` OrderedDict TTL) ลงใน `scripts/line_gemini_webhook.py` โดยตรงและสลับใช้ทันที
- **Option B: Modular Engine (`scripts/property_engine.py`) + Thin Adapter & Kill-Switch Flag (แนะนำ)**
  - แยก V2 Engine ทั้งหมดไว้ใน `scripts/property_engine.py` (`sqlite3(':memory:')` + Thread Lock, Startup Geo-Norm, `zlib` `CATALOG`, `SessionStore`, Quick Reply / Postback builders) เพื่อให้เขียน Unit Test ครอบคลุมได้อิสระ
  - เชื่อมเข้า `scripts/line_gemini_webhook.py` ผ่าน Thin Adapter + Env Flag (`USE_V2_SEARCH_ENGINE=1` สลับกลับ V1 ได้ทันที) พร้อมอัปเกรด `reply_line()` รองรับ `quickReply` และ `WebhookHandler` รับ Postback `action=page` / `action=switch_prov` โดยคงความเข้ากันได้กับ `is_agent` masking, `_bank_counts`, `NEAREST_GEO_FALLBACK`, `PROJECT_NAME_MATCH`, `EXACT_*_CODE`, `WORKFLOW_QUESTION`, และ `build_property_flex_carousels` ครบ 100%
- **Option C: Phased Rollout (Phase 1: `zlib` + Geo-Norm + SQLite Shadow -> Phase 2: Quick Reply & Pagination)**
  - แบ่ง Deploy เป็น 2 เฟส: เฟส 1 เปิดใช้ `zlib` `CATALOG` + Geo-Norm + SQLite แบบ Shadow Compare ก่อน ยังไม่เปลี่ยน UX; เฟส 2 ค่อยเปิด Quick Reply `GROUP BY province` และ Postback Pagination หลังระบบนิ่ง

## 📊 ตารางให้คะแนนทางเลือก (เต็ม 10 คะแนน/ด้าน)

| ทางเลือก (Options) | Sena (เสธฯ): โครงสร้าง & ตรงโจทย์ | Syb/Hai (ปฏิบัติ): ความเร็ว & ความง่าย | MrX (ตรวจสอบ): ความปลอดภัย & ไร้ Bug | คะแนนรวม (30) |
| :--- | :---: | :---: | :---: | :---: |
| **Option A:** Direct In-Place Cutover (`line_gemini_webhook.py`) | 5 | 7 | 3 | 15 |
| **Option B:** Modular Engine (`property_engine.py`) + Thin Adapter (แนะนำ) | 9 | 9 | 9 | 27 |
| **Option C:** Phased Rollout (2 Phases + Shadow Run) | 7 | 5 | 5 | 17 |

## 📝 เหตุผลประกอบ (จำกัดคนละ 1 บรรทัดต่อ 1 ทางเลือก)
* **Option A:**
  * **Sena:** ทำเสร็จไวสุดแต่ทำให้ไฟล์ Monolith 9,088 บรรทัดบวมขึ้นเป็น ~10,000 บรรทัด ทดสอบแยกส่วนไม่ได้และเสี่ยง Regression ฟีเจอร์เดิมสูง
  * **Syb/Hai:** ไม่ต้องเขียน Adapter ข้ามไฟล์ แต่แก้ในไฟล์ 9,088 บรรทัดหาจุดแก้ยากและรันเทสแยกส่วนลำบาก
  * **MrX:** การยัด `sqlite3(':memory:')` และ Logic ใหม่ลงไฟล์ Monolith 9,088 บรรทัดโดยไม่มี Unit Test แยกส่วนคุม Thread-safety, `is_agent` masking, ขีดจำกัด Quick Reply 20 ตัวอักษร / Postback 300 ไบต์ และไม่มี Kill-Switch ทำให้เสี่ยง Race Condition และ Regression สูงมาก
* **Option B:**
  * **Sena:** แยกโมดูลสะอาดตามแนวทาง `commission_api.py` ทดสอบ Unit Test ได้เต็มรูปแบบ คุม RAM 512MB ได้ดี และมี Kill-Switch สลับกลับ V1 ได้ทันที
  * **Syb/Hai:** แยกเขียนและเทส `property_engine.py` ได้ไวมาก แถมต่อเข้า `line_gemini_webhook.py` ด้วยจุดเชื่อมไม่กี่จุดและมี Flag สลับกลับ V1
  * **MrX:** การแยก `property_engine.py` ช่วยให้เขียน Unit Test ตรวจ Thread Lock ของ `sqlite3(':memory:')`, คุม Peak RAM 512MB, บังคับ `is_agent` masking และเช็คขีดจำกัด Quick Reply 20 ตัวอักษร / Postback 300 ไบต์ได้แม่นยำ พร้อมมี `USE_V2_SEARCH_ENGINE` เป็น Kill-Switch สลับกลับ V1 ทันที
* **Option C:**
  * **Sena:** ลดความเสี่ยง UX สะดุดได้ดีแต่ต้อง Deploy 2 รอบ และช่วง Shadow Run มีความเสี่ยงกิน Peak RAM ซ้ำซ้อนบน Render Free Plan 512MB
  * **Syb/Hai:** ต้องเขียนโค้ด Shadow Compare เพิ่มและ Deploy 2 รอบ เสียเวลาทำนานกว่าและเทสซ้ำหลายรอบ
  * **MrX:** การรัน Shadow Compare ควบคู่ V1 และ V2 พร้อมกันบน Render Free Plan 512MB เสี่ยง Peak RAM ทะลุจนเกิด OOM Kill และเพิ่มความซับซ้อนในการตรวจ Regression ของ `is_agent` masking ข้ามเฟส

---
## 👑 คำสั่งตัดสินใจของแม่ทัพ (Human Approval Gate)
- [ ] เลือก Option A
- [x] เลือก Option B
- [ ] เลือก Option C
**คำสั่งเพิ่มเติม:** 
