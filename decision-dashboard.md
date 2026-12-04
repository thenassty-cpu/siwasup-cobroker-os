# 🎯 Decision Dashboard: ระบบคำนวณค่าคอมมิชชั่น & กติกาการวางจองทรัพย์ NPA รายธนาคาร
**สถานะ:** อนุมัติ **Option B** แล้ว (โดยพี่ต้น 2026-12-04) — กำลังดำเนินการพัฒนา

## 👑 คำสั่งตัดสินใจของแม่ทัพ (Human Approval Gate)
- [ ] เลือก Option A
- [x] เลือก Option B
- [ ] เลือก Option C
**คำสั่งเพิ่มเติม:** 

## 📋 สรุปขอบเขตทางเลือก (Options Scope)
- **Option A: Lightweight Dynamic Modal + Read-Only Static JSON (Minimal Integration)**
  - สร้าง `js/commission_ui.js` (ES Module) โหลดแบบ Dynamic Import ใน `catalog.html` เฉพาะเมื่อไม่ใช่ `?view=client` (< 30 บรรทัด) เพื่อเปิด Modal Audit Card แสดง `breakdown[]` และกติการายธนาคารสำหรับทรัพย์ NPA, กรอก `estimatedLandTax` (ALPHA) และ `Case-by-Case Override` แบบชั่วคราวในหน้าจอ (ไม่บันทึกลง DB) ส่วน Admin Rate Table ใช้การแก้ `data/bank_commission_rules.json` ผ่าน Git/Deploy แทนหน้าเว็บ + bump `sw.js`
- **Option B: Zero-Bloat Modular Pages + R2/Config Persistence + Fail-Closed Client Guard (แนะนำ)**
  - **Fail-Closed Client Privacy:** `catalog.html` เพิ่มเพียง Thin Bridge (< 30 บรรทัด) ที่ทำงาน **เฉพาะ** `role !== 'client'` (ฝั่ง `?view=client` ไม่โหลดทั้ง `commission_engine.js` และ `bank_commission_rules.json`) และเปิดใช้เฉพาะทรัพย์ NPA ธนาคาร
  - **Audit Card & Bank Rules (`js/commission_audit_ui.js`):** แสดง Formula Breakdown ทีละขั้น, กติกาการวางจอง/ค่าโอน/เบิกกุญแจ, ช่องกรอก `estimatedLandTax` สำหรับ ALPHA (มีป้าย "รอเช็กภาษีที่ดินกับ Alpha" เมื่อยังไม่กรอก), ปุ่ม Sales Presets / กติกาคุณบัว (3%/1%), และปุ่ม `Case-by-Case Override`
  - **Dedicated Admin Rate Table (`admin_bank_rates.html` + `js/admin_bank_rates.js`):** หน้าเฉพาะสิทธิ์ **SW001 (กูล) / ครูเจี๊ยบ / พี่ลิลลี่** ใช้ `js/config_validator.js` ตรวจช่วงราคาก่อนเซฟ + แบนเนอร์ประกาศแจ้งเตือนก่อนปรับเรต + บันทึกเรตและ `estimatedLandTax` ขึ้น Cloudflare R2 / Config Endpoint (Fallback `data/bank_commission_rules.json`) + bump `sw.js`
- **Option C: Full Server-Side Python Engine (`line_gemini_webhook.py` / Render API) + Web & LINE Bot**
  - พอร์ต `commission_engine.js` ไปรันเป็น API ฝั่ง Python บน Render เพื่อคำนวณค่าคอมฯ และจัดการสิทธิ์ Admin/Override ผ่าน Backend เดียวกัน รองรับทั้งหน้าเว็บและ LINE Bot น้องศิวา (`line_gemini_webhook.py`) พร้อมจัดเก็บประวัติลงฐานข้อมูลฝั่ง Server

---

## 📊 ตารางให้คะแนนทางเลือก (เต็ม 10 คะแนน/ด้าน)

| ทางเลือก (Options) | Sena (เสธฯ): โครงสร้าง & ตรงโจทย์ | Syb/Hai (ปฏิบัติ): ความเร็ว & ความง่าย | MrX (ตรวจสอบ): ความปลอดภัย & ไร้ Bug | คะแนนรวม (30) |
| :--- | :---: | :---: | :---: | :---: |
| **Option A:** Lightweight Dynamic Modal + Static JSON | 6 | 9 | 7 | **22** |
| **Option B:** Zero-Bloat Modular Pages + R2 Persistence (แนะนำ) | 9 | 8 | 8 | **25** |
| **Option C:** Full Server-Side Python Engine + LINE Bot | 7 | 4 | 6 | **17** |

## 📝 เหตุผลประกอบ (จำกัดคนละ 1 บรรทัดต่อ 1 ทางเลือก)
* **Option A:**
  * **Sena:** ทำเร็วและไม่เพิ่มโค้ดใน `catalog.html` แต่ขาดหน้า Admin Rate Table และระบบบันทึกค่าภาษี ALPHA/Override ตามที่ครูเจี๊ยบและพี่ลิลลี่ต้องการ
  * **Syb/Hai:** ใช้ไฟล์ JS/JSON ที่ Carbon เขียนเสร็จแล้วได้เลย ไม่ต้องสร้างหน้า Admin Rate Table และ Backend Save แค่เพิ่ม Thin Bridge ใน `catalog.html`
  * **MrX:** ไม่มีช่องโหว่ฝั่ง Admin Endpoint และกัน `?view=client` ด้วย Dynamic Import ได้ดี แต่ขาด Persistence/Audit Log และเสี่ยง Human Error จากการแก้ JSON ผ่าน Git โดยตรง
* **Option B:**
  * **Sena:** ตรงโจทย์ระยะยาว 100% แยกโมดูลขาดจาก `catalog.html` (Zero-Bloat), กันหลุดฝั่ง `?view=client` แบบ Fail-Closed, และใช้ Pure JS/Validator ของ Carbon ได้ทันที
  * **Syb/Hai:** นำ Pure JS/Validator จาก Carbon มาใช้ได้ทันที แยกไฟล์สะอาด แต่ต้องสร้างหน้า `admin_bank_rates.html` และเชื่อม Endpoint บันทึกขึ้น R2 เพิ่ม
  * **MrX:** Fail-Closed ปิดข้อมูลฝั่ง `?view=client` ขาดและมี `config_validator.js` กันค่าเพี้ยน แต่ R2/Config Endpoint ต้องบังคับ Server-side Auth & RBAC จริงจังห้ามเช็กแค่หน้าบ้าน
* **Option C:**
  * **Sena:** รวมศูนย์และต่อยอดเข้า LINE Bot ได้ดี แต่ต้องพอร์ตโค้ด JS เป็น Python ซ้ำซ้อนและเพิ่มภาระให้ `line_gemini_webhook.py` (7,848 บรรทัด) เกินความจำเป็นในเฟสนี้
  * **Syb/Hai:** ต้องพอร์ต Engine + Validator จาก JS เป็น Python ใหม่ทั้งหมด และเพิ่ม Endpoint/RBAC ในฝั่ง Render หลายจุด ทำให้ใช้เวลาและแก้ซ้ำซ้อน
  * **MrX:** คุม RBAC และซ่อน Logic ฝั่ง Server ได้สมบูรณ์ที่สุด แต่การพอร์ตโค้ดซ้ำซ้อนเข้า `line_gemini_webhook.py` (7,848 บรรทัด) เสี่ยง Logic Drift และ Regression Bug สูง
