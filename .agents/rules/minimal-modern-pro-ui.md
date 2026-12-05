---
trigger: always_on
description: Minimal Modern Pro UI/UX Design Standard for Siwasup Co-Broker OS screens and rate tables.
---

# UI/UX Design Standard: Minimal Modern Pro (Siwasup Co-Broker OS)

## 1. Visual Style
- **Minimal Modern Pro:** White card backgrounds (`bg-white`), thin clean borders (`border-slate-200/80`), horizontal row dividers (`divide-y divide-slate-100`), no thick black borders, hard shadows, or cartoon emojis.
- **Dynamic Brand Accent Bar:** Compact vertical bar (`w-1 h-12 rounded-full`) on the left of row headers, dynamically colored per partner/bank (`brand.color` — e.g. KTB blue, KBANK green, SCB purple, J ASSET navy).
- **Thin SVG Icons:** Lucide-style thin line SVG icons (`stroke-width="1.75"`–`"2.25"`, `stroke="currentColor"`, `fill="none"`) instead of emojis.

## 2. 2-Tier Stacked Price Range Label (2D Tables)
- **Top Line (Primary Value):** Large bold range/number (`text-3xl font-extrabold text-slate-900`) paired with a thin math SVG icon on the left in the bank's theme color.
- **Bottom Line (Qualifier & Unit):** Qualifier (`text-xs font-semibold text-slate-600`) centered under the math icon, paired with `ล้านบาท` (`text-xs font-medium text-slate-500`) aligned left with the large number.

## 3. Boundary & Accounting Math Accuracy
Never leave gaps or overlapping intervals; match icon and Thai qualifier 100% to `minInclusive`/`maxInclusive`:
- **Lowest tier (inclusive upper bound):** `≤` icon + `ไม่เกิน` (e.g., `≤ 50` / `ไม่เกิน ล้านบาท`)
- **Lowest tier (exclusive upper bound):** `<` icon + `น้อยกว่า` (e.g., `< 20` / `น้อยกว่า ล้านบาท`)
- **Middle tier (range):** No `<` / `>` icon; show `A–B` (e.g., `20–100` or `50–100`) with:
  - **`ตั้งแต่`** when `minInclusive: true` (e.g., `20–100` / `ตั้งแต่ ล้านบาท`)
  - **`มากกว่า`** when `minInclusive: false` (e.g., `50–100` / `มากกว่า ล้านบาท`)
- **Highest tier:** `>` icon + `มากกว่า` (e.g., `> 100` / `มากกว่า ล้านบาท`)

## 4. Table Header & Deduplication
- Show repeated column labels (e.g., `ลด <= 10%`, `ลด > 10% - 20%`, `ลด > 20%`, or `GOLD` / `SILVER`) once at the top table header on Desktop (`hidden lg:grid`), while keeping mobile labels clear per cell (`lg:hidden`).
- Keep numeric Stepper controls (`-` / input / `+`) and all existing event listeners intact.
