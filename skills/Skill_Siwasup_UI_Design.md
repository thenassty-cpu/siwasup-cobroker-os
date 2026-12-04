# Skill: Siwasup OS UX/UI Design System (มาตรฐานการออกแบบหน้าเว็บและระบบหลังบ้าน)
`[Triggers: UI, UX, Design System, Tab, Stepper, Minimal SVG, Zero-Emoji, Rollback Center, Admin Page, Mobile UI, Tailwind]`

---

## 🎯 1. Single-Card + Tabbed Navigation (รวบการ์ดเดียว + แถบ Tab สลับข้อมูล)
- **Single Master Card:** เมื่อมีหมวดหมู่หรือรายการย่อยหลายกลุ่ม (เช่น ธนาคาร 9 แห่ง, ประเภททรัพย์, หรือหมวดตั้งค่า) ให้รวบไว้ภายในการ์ดหลักใบเดียว (`rounded-2xl`, พื้นหลังขาว `#ffffff`, เส้นขอบบาง `1px solid #e2e8f0`, เงาบางๆ) และใช้แถบ Tab ด้านบน (`.bank-tabs`, `overflow-x: auto; scrollbar-width: none;`) สำหรับสลับดูทีละรายการ
- **Seamless Active Tab:** ปุ่ม Tab ที่เลือก (`.active`) ใช้พื้นหลังขาว `#ffffff`, ตัวอักษรเข้มหนา, และเชื่อมต่อเส้นขอบลงมายังเนื้อหาการ์ดด้านล่างแบบไร้รอยต่อ (`margin-bottom: -1px; border-bottom-color: #ffffff;`)
- **State Separation (สำคัญมาก):** แยก State การเปิดดู (`activeTab`) ออกจากออบเจ็กต์ข้อมูลหลักทั้งหมด (`draftData`) เพื่อไม่ให้ค่าที่แก้ไขไว้ใน Tab อื่นสูญหายเมื่อสลับ Tab
- **Global Save & Diff Highlight:** ปุ่มบันทึกหลักต้องรวบรวมข้อมูลจาก **ทุก Tab พร้อมกัน** (ไม่ใช่บันทึกเฉพาะ Tab ที่กำลังเปิดอยู่) พร้อมแสดงสัญลักษณ์เตือน (`✎` / ขอบสีน้ำเงิน) บนช่องและ Tab ที่มีการแก้ไขค้างอยู่ และมีปุ่ม `↺ คืนค่าเดิม` เฉพาะ Tab

---

## 🪪 2. Card Header & Brand Identity (หัวการ์ดเด่นชัด)
- **48×48px Brand Badge / Logo:** แสดงโลโก้หรือสัญลักษณ์ประจำรายการขนาด `48px × 48px` (`rounded-2xl`, `border-slate-200`, `object-contain`) โดย **Self-Host ในโปรเจกต์/R2 หรือใช้ Inline SVG คมชัด** (ไม่พึ่ง CDN ภายนอกที่อาจขาด/404) พร้อม `onerror` Fallback เสมอ
- **Typography Hierarchy:** คู่กับหัวข้อหลักขนาดใหญ่หนา (`text-xl` – `text-2xl font-extrabold`) และป้ายสถานะ/แท็กอ้างอิงด้านขวาในรูปแบบ Pill Badge ฟอนต์ `monospace`

---

## 📐 3. Left-Accent Metric & Mobile-First Stepper (เส้นคั่นซ้าย + ตัวเลขใหญ่ + ปุ่มปรับค่าบนมือถือ)
- **3-Column Left-Accent Grid:** จัดกลุ่มข้อมูลตัวเลข, เรตขั้นบันได, หรือตาราง 2D เป็นกริด `grid-cols-1 md:grid-cols-3` (1 คอลัมน์เต็มจอบนมือถือ, 3 คอลัมน์บนจอใหญ่) โดยมี **เส้นคั่นแนวตั้งด้านซ้าย (`border-left: 4px solid var(--accent-color)`)** ตามสีประจำแบรนด์/หมวดหมู่นั้นๆ และจัดวางชิดซ้ายสม่ำเสมอทุกโหมด
- **Compact High-Impact Numeric Inputs:** ช่องกรอกตัวเลขใช้ขนาดกะทัดรัด (`w-24` – `w-28`) แต่ใช้ฟอนต์ตัวเลขขนาดใหญ่ หนา และความกว้างเท่ากัน (`text-2xl` – `text-3xl font-black tabular-nums`) พร้อมหน่วยกำกับ (เช่น `%`)
- **Touch-Friendly Stepper (`−` / `+`):**
  - ประกบปุ่ม `−` (ซ้าย) และ `+` (ขวา) ขนาดพอดีนิ้วอย่างน้อย **`36px × 36px`** (`touch-action: manipulation`) พร้อมซ่อนลูกศร spin-button เดิมของ `<input type="number">`
  - ใส่ `inputmode="decimal"` เพื่อเรียกคีย์บอร์ดตัวเลขพร้อมจุดทศนิยมบนมือถือทันที
  - คำนวณทศนิยมให้สะอาด (เช่น `Math.round((current + delta) * 100) / 100`) และล็อกขอบเขตต่ำสุด (`Math.max(0, ...)`)

---

## ✨ 4. Zero-Emoji / Minimal SVG Icon System (ใช้ไอคอนเส้นบางทั้งหมด)
- **Strict No-Emoji UI Rule:** **ห้ามใช้ Emoji** ในปุ่ม, ป้ายสถานะ, หัวข้อ, ตัวกรอง, `<option>`, หรือ Log ของระบบ ให้ใช้ **Minimal Inline SVG Line Icons** (สไตล์ Lucide Icons: `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`) ล้วนๆ ขนาด `14px`–`22px` เพื่อความเรียบหรูแบบ Enterprise SaaS
- **Subtle Status Pills:** ป้ายสถานะใช้โทนสีนุ่มนวล (`bg-emerald-50 border-emerald-200`, `bg-amber-50 border-amber-200`, `bg-rose-50 border-rose-200`) และจัดวาง SVG คู่ข้อความด้วย `inline-flex items-center gap-1.5` ให้กึ่งกลางแนวตั้งเป๊ะ
- **User Content Preservation:** **ห้ามลบหรือแก้ไข Emoji ในชื่อโปรไฟล์/ชื่อเล่นที่ผู้ใช้ตั้งเอง** (เช่น ชื่อจาก LINE) ให้แทนที่เฉพาะ UI/Badge/Log ของระบบเท่านั้น

---

## 🛡️ 5. Admin Safety & Rollback Pattern (แถบเครื่องมือสำรอง & กู้คืนเวอร์ชัน)
- **Logged-in Admin Pill:** แสดงป้ายสถานะผู้ใช้งานที่ล็อกอินอยู่มุมขวาบนของหน้า (เช่น `Admin • ชื่อผู้ใช้งาน`) คู่กับไอคอนโล่
- **Pre-Publish Diff Confirmation:** ก่อนบันทึกข้อมูลสำคัญขึ้น Cloud ให้แสดง Modal สรุปรายการที่มีการเปลี่ยนแปลงจริง (`[ค่าเดิม → ค่าใหม่]`) เพื่อป้องกันการกดพลาด
- **Audit Trail & Rollback Center:** วางการ์ดประวัติการแก้ไขไว้ด้านล่างการ์ดหลัก พร้อมปุ่ม Pill 3 ปุ่ม (`กู้คืนรอบล่าสุด`, `สำรองข้อมูล Snapshot`, `Export .json`) และรายการประวัติที่บันทึก Snapshot ก่อนทับอัตโนมัติพร้อมปุ่ม `กู้คืนเวอร์ชันนี้` ท้ายแถว
- **Reference Implementation:** ดูตัวอย่างมาตรฐานสมบูรณ์ได้ที่ [`admin_bank_rates.html`](file:///c:/Users/ITss-Advice/Documents/GitHub/siwasup-cobroker-os/admin_bank_rates.html), [`js/admin_bank_rates.js`](file:///c:/Users/ITss-Advice/Documents/GitHub/siwasup-cobroker-os/js/admin_bank_rates.js), และ [`admin_lobby_manager.html`](file:///c:/Users/ITss-Advice/Documents/GitHub/siwasup-cobroker-os/admin_lobby_manager.html)
