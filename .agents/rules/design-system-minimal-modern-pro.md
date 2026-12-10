---
trigger: always_on
description: Siwasup Co-Broker OS Design System (Minimal Modern Pro — Light Luxury & Jewel-Toned Role Categorization) and Field Pain Points.
---

# Siwasup Co-Broker OS — Design System & Field Pain Points

## 1. Field Pain Points (ปัญหาที่พบจากการใช้งานจริง)
1. **Mobile Friction (การใช้งานบนมือถือไม่คล่องตัว):** ระบบ Drag & Drop (ทั้งแท่นแต่งตั้งบทบาทและแท่นลากสิทธิ์ด่วน) ฝืนธรรมชาติการสัมผัสบนมือถือ ทำให้เกิดการไถหน้าจอพลาดหรือปล่อยนิ้วผิดช่องจนต้องกู้คืนสิทธิ์บ่อยครั้ง
2. **Accidental Destructive Taps (ปุ่มท้ายการ์ดเบียดกันจนเสี่ยงกดผิด):** แถบปุ่มล่างการ์ดเดิมที่มี 5 ปุ่มติดกัน (`View Card`, `Profile/คลัง`, `Permissions`, `พักงาน`, `Remove`) บนจอมือถือทำให้ปุ่มเล็กและเสี่ยงนิ้วไปโดน `Remove` หรือ `พักงาน` โดยไม่ตั้งใจ
3. **Disconnected Identity (ชื่อเล่นกับชื่อจริงแยกออกจากกัน):** แอดมินหน้างานเรียกกันด้วย "ชื่อเล่น" (เช่น บัว, ลิลลี่, จูน, Poppy, ใบตอง) แต่ต้องเทียบกับ "ชื่อจริง-นามสกุล และรหัสสมาชิก" (เช่น `SA001`) การแยกชื่อเล่นไปไว้ด้านล่างด้วยตัวอักษรสีเทาจางทำให้หาไม่เจอทันทีและกินพื้นที่แนวตั้งของการ์ด
4. **Visual Noise (สีสันกระจัดกระจาย):** การระบายสีทึบทั้งแถบปุ่มล่างและใช้สีพาสเทลปนสีสดทำให้ตัวอักษรอ่านยากและไม่เข้าชุดกับธีมหลักของศิวาทรัพย์

## 2. Core Design Principles (แนวคิดหลักในการออกแบบ)
1. **Brand Foundation (ธีมหลักองค์กร):**
   - Base Background: `#F8FAFC`
   - Card Surface: `#FFFFFF` (`border border-slate-200 shadow-sm rounded-2xl`)
   - Top Header Bar: Brand Crimson `#990000` with Satin Gold bottom border `border-b-2 border-[#C2A460]`, white typography, and `#C2A460` line icons.
   - Typography: `#0F172A` primary, `#475569` / `#64748B` secondary, `word-break: keep-all; overflow-wrap: break-word;`.
2. **Jewel-Toned Role Categorization (ระบบสีอัญมณีแยกตามบทบาท):**
   - Keep all card backgrounds pure white (`#FFFFFF`) for maximum legibility.
   - Differentiate roles via **4px top border (`border-t-4`)**, **solid Role Badge (white text)**, and **10%-tint permission pills**:
     - **Tech Architect:** Onyx (`#0F172A` / tint `#F1F5F9`)
     - **Supreme EXE:** Ruby (`#990000` / tint `#FEF2F2`)
     - **Key Master:** Royal Sapphire (`#1E40AF` / tint `#EFF6FF`)
     - **Administrator:** Emerald (`#047857` / tint `#ECFDF5`)
     - **Contract Agent:** Citrine Gold (`#C2A460` / tint `#FDFBF7`)
     - **Free Agent:** Blue Topaz (`#0369A1` / tint `#F0F9FF`)
     - **VIP Client:** Amethyst (`#6D28D9` / tint `#F5F3FF`)
     - **Seller:** Warm Amber (`#B45309` / tint `#FFFBEB`)
3. **Unified Identity Format (ชื่อเล่น + ชื่อจริงในบรรทัดเดียวกัน):**
   - Always render `[ชื่อเล่น] • [ชื่อจริง-นามสกุล] ([รหัสสมาชิก])` (e.g., `บัว • ภมรมาศ ตันฑุลทุกุล (SA001)`) in `text-base font-bold text-slate-900`.
4. **Mobile-First Ergonomics & Safety:**
   - Hide Drag & Drop decks on mobile (`hidden md:block`); prioritize `Tap-to-Assign` (`<select>`) and `Permissions` modal on mobile.
   - Keep 3 safe equal buttons at card bottom (`grid-cols-3 gap-2`: `View Card`, `Profile / คลัง`, `Permissions`).
   - Move destructive actions (`พักงาน`, `Remove`) into a `•••` dropdown menu at the top-right corner of the card (omitted for Root Protected accounts).
   - Collapse **Audit Trail & Rollback Center** inside `<details>` (closed by default), keeping the emergency `กู้คืนรายการล่าสุด (Undo/Rollback)` button accessible outside.
5. **Iconography & Cleanliness:**
   - Replace all UI control emojis with thin **Lucide SVG** icons (`stroke-width="1.75"`, `w-4 h-4`).
   - Never use thick black cartoon borders (`border-2 border-black`) or hard offset shadows (`shadow-[...]`).
