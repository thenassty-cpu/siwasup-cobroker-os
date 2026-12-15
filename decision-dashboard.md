# 🎯 Decision Dashboard: LINE OA Bot "น้องศิวา" V3 (Hybrid NLU Router, Feature Bitmask & Geo-Distance Ranking)
**สถานะ:** โหวตครบแล้ว (Option B ชนะด้วย 28/30) — รอแม่ทัพ (พี่ต้น) อนุมัติเริ่มดำเนินการ

## 📋 สรุปขอบเขตทางเลือก (Options Scope)
- **Option A: In-Place V3 Extension (`property_engine.py` + Direct Patch ใน `line_gemini_webhook.py`)**
  - เพิ่ม `feature_mask` (Bitmask + Negation Guard), `parking_spots`, `ZONE_ALIAS` (BTS/MRT/ARL), และ Soft Ranking (`int.bit_count()`) ใน `scripts/property_engine.py`
  - เขียน Hybrid Router (< 5ms), Zero-dependency Gemini REST (`urllib.request` + `@lru_cache` + 2.5s Timeout Fallback), และ Lat/Lng Sort ลงใน `scripts/line_gemini_webhook.py` โดยตรงพร้อม Env Kill-Switch
- **Option B: Modular V3 Pipeline (`property_engine.py` + `v3_nlu_router.py` + Thin Adapter & Kill-Switch) (แนะนำ)**
  - แยก **NLU & Routing Layer** ไว้ใน `scripts/v3_nlu_router.py` (Hybrid Router `direct_id` / `fast_path` ภาษาไทยติดกัน / `gemini` REST `urllib.request` `thinkingBudget: 0` + `@lru_cache` + 2.5s Fallback + Multi-turn `V2_SESSIONS` Context Merger)
  - อัปเกรด **Search & Geo Layer** ใน `scripts/property_engine.py` (`feature_mask` `INTEGER` + Negation Guard ยกเว้น `น้ำไม่ท่วม`, `parking_spots`, ขยาย `ZONE_ALIAS` แนวรถไฟฟ้า, `extra_keywords` Python post-filter, Soft Ranking ด้วย `int.bit_count()`, และ Lat/Lng Distance Sort ผ่าน `_haversine_km` + `_THAI_SPECIAL_ZONE_COORDS`)
  - เชื่อมเข้า `scripts/line_gemini_webhook.py` ผ่าน Thin Adapter + Kill-Switch (`USE_V3_HYBRID_ROUTER=1`)
- **Option C: Dual-Stage SQLite FTS5 + 2-Pass LLM Reranker**
  - เปิดใช้ SQLite `FTS5` Virtual Table ใน `:memory:` ร่วมกับ `feature_mask` และให้ Gemini ทำ 2-Pass (Parse JSON + Rerank ผลลัพธ์)

## 📊 ตารางให้คะแนนทางเลือก (เต็ม 10 คะแนน/ด้าน)

| ทางเลือก (Options) | Sena (เสธฯ): โครงสร้าง & ตรงโจทย์ | Syb/Hai (ปฏิบัติ): ความเร็ว & ความง่าย | MrX (ตรวจสอบ): ความปลอดภัย & ไร้ Bug | คะแนนรวม (30) |
| :--- | :---: | :---: | :---: | :---: |
| **Option A:** In-Place V3 Extension (`line_gemini_webhook.py`) | 6 | 7 | 5 | **18** |
| **Option B:** Modular V3 Pipeline (`v3_nlu_router.py` + Thin Adapter) (แนะนำ) | 10 | 9 | 9 | **28** |
| **Option C:** Dual-Stage SQLite FTS5 + 2-Pass LLM Reranker | 4 | 3 | 3 | **10** |

## 📝 เหตุผลประกอบ (จำกัดคนละ 1 บรรทัดต่อ 1 ทางเลือก)
* **Option A:**
  * **Sena:** ตรงโจทย์เรื่อง RAM < 1MB และมี Kill-Switch แต่ยัด Router/Gemini ลง Monolith 9,400 บรรทัดทำให้ Test แยกส่วนยากและเสี่ยง Regression
  * **Syb/Hai:** ทำไวแก้ไฟล์น้อย แต่ไล่แก้ใน `line_gemini_webhook.py` 9,400+ บรรทัดเสี่ยงชนโค้ดเก่าและเทสแยกยาก
  * **MrX:** ยัด Router/Gemini ลง Monolith 9,400 บรรทัดเสี่ยง Regression และ State ปนกัน Test แยกส่วนไม่ได้แม้มี Kill-Switch
* **Option B:**
  * **Sena:** แยก NLU/Router ออกจาก Search Engine ชัดเจน คุม RAM < 1MB และ SLA < 1.5s ได้ดีเยี่ยม ทดสอบ Unit Test ง่าย และมี Kill-Switch สลับกลับ V2 ทันที
  * **Syb/Hai:** แยก `v3_nlu_router.py` ชัดเจน ใช้ `urllib.request` ไร้ SDK ใหม่ เขียน Unit Test ง่ายและต่อยอด V2 ได้ลื่นที่สุด
  * **MrX:** แยก Router/NLU ออกมาทำ Unit Test Negation, Bitmask, Session Isolation ได้ 100% คุม RAM 512MB และมี Kill-Switch ปลอดภัยสุด
* **Option C:**
  * **Sena:** SQLite FTS5 กิน RAM เพิ่มใน `:memory:` เกินงบ 512MB และ 2-Pass LLM ทำให้ Latency ทะลุเป้า 1.5s โดยไม่จำเป็น
  * **Syb/Hai:** ต้องจูน FTS5 + 2-Pass LLM ซับซ้อนเกินจำเป็น เทสช้าและเสี่ยง OOM บน Render 512MB
  * **MrX:** FTS5 `:memory:` เสี่ยง OOM บน Render 512MB, ตัดคำไทยติดกันไม่ได้ และ 2-Pass LLM ดัน Latency ทะลุ SLA เสี่ยงหลุด Reply Token

### ⚠️ Guardrails จาก MrX สำหรับ Option B
1. **SSOT สำหรับ Geo Coords:** ใช้ `_THAI_SPECIAL_ZONE_COORDS` และ `_haversine_km` จากจุดเดียว ไม่ให้พิกัดซ้ำซ้อนระหว่าง 2 ไฟล์
2. **Bounded Cache & Session Isolation:** `@lru_cache(maxsize=512)` เฉพาะ stateless query parsing เท่านั้น (ห้าม cache ผลลัพธ์ที่ merge `V2_SESSIONS` แล้ว)
3. **Timeout & Kill-Switch Boundary:** บังคับ `timeout=2.5` + Fallback กลับ Fast-Path/V2 ทุก Exception และ `USE_V3_HYBRID_ROUTER` คุมทั้ง Router + Post-filter
4. **Client View Privacy:** ห้ามหลุด `bank_source` หรือ raw `id` ที่ไม่ผ่าน `_mask_client_prop_code` ใน Quick Reply / Postback เมื่อ `is_agent=False`

---
## 👑 คำสั่งตัดสินใจของแม่ทัพ (Human Approval Gate)
- [ ] เลือก Option A
- [ ] เลือก Option B
- [ ] เลือก Option C
**คำสั่งเพิ่มเติม:** 
