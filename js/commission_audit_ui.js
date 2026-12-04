/**
 * @fileoverview Modular Formula Breakdown & NPA Deal Calculator UI for Siwasup Agents & Admins.
 * Loaded dynamically ONLY when currentMode !== 'client' && !isWhiteLabelMode().
 */

import {
  calculateDealCommission,
  calculateBookingDeposit,
  resolveBankPartnerCode,
} from './commission_engine.js';

const API_BASE =
  (typeof window !== 'undefined' && window.SIWASUP_API_BASE) ||
  'https://siwasup-cobroker-os.onrender.com';

const WARNING_LABELS_TH = {
  PENDING_LAND_TAX: 'รอเช็กภาษีที่ดินกับ Alpha (กรุณากรอกประมาณการภาษีกรมที่ดินเพื่อคำนวณยอดสุทธิ)',
  REQUIRES_CALL_VERIFICATION: 'ต้องโทรเช็ก #150488 ทุกเคสเมื่อขาย (KBANK)',
  DISCOUNT_REQUIRES_BANK_APPROVAL: 'ราคาเสนอต่ำกว่าราคาหน้าเว็บ/โปรโมชั่น — ต้องสอบถามธนาคารออมสินก่อน',
  RATE_NOT_CONFIGURED: 'ยังไม่มีตารางเรตมาตรฐาน — ใช้ Case-by-Case Override (ติดต่อพี่ลิลลี่)',
  INVALID_OR_MISSING_ASSET_GRADE: 'กรุณาเลือกเกรดทรัพย์ (GOLD > 3 ปี / SILVER) ของ KBANK',
  MISSING_ASKING_PRICE: 'ไม่พบราคาประกาศตั้งต้น — กรุณากรอกราคาประกาศเพื่อคำนวณสัดส่วน',
  MANUAL_OVERRIDE_ACTIVE: 'กำลังใช้ค่าคอมฯ พิเศษ (Case-by-Case Override)',
  DEPOSIT_RULE_VERIFY_WITH_PARTNER: 'เงื่อนไขวางจอง: ตรวจสอบกับธนาคาร/พี่ลิลลี่รายเคส',
  DEPOSIT_RULE_NOT_CONFIGURED: 'ยังไม่มีข้อมูลวางจองมาตรฐาน',
};

let _cachedState = null;
let _pendingFetch = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtBaht(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '-';
  return n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ฿';
}

function getAuthToken() {
  try {
    return localStorage.getItem('siwasup_session') || '';
  } catch {
    return '';
  }
}

async function fetchCommissionContext(forceRefresh = false) {
  if (_cachedState && !forceRefresh) return _cachedState;
  if (_pendingFetch && !forceRefresh) return _pendingFetch;

  _pendingFetch = (async () => {
    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let rules = null;
    let overrides = {};
    let canEdit = false;

    if (token) {
      try {
        const [rRes, oRes] = await Promise.all([
          fetch(`${API_BASE}/api/commission/rules`, { headers }),
          fetch(`${API_BASE}/api/commission/overrides`, { headers }),
        ]);
        if (rRes.ok) {
          const rJson = await rRes.json();
          rules = rJson.rules || null;
          canEdit = Boolean(rJson.canEdit);
        }
        if (oRes.ok) {
          const oJson = await oRes.json();
          overrides = oJson.overrides || {};
        }
      } catch (err) {
        console.warn('[CommissionUI] API fetch warning:', err);
      }
    }

    // Localhost dev fallback only (never expose static fallback on production client view)
    if (!rules && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      try {
        const localRes = await fetch('./data/bank_commission_rules.json');
        if (localRes.ok) rules = await localRes.json();
      } catch {
        // ignore
      }
    }

    _cachedState = { rules, overrides, canEdit };
    _pendingFetch = null;
    return _cachedState;
  })();

  return _pendingFetch;
}

function parsePriceNum(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const n = Number(String(val || '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Mounts the NPA Commission & Deal Rules Audit Card inside a container element.
 *
 * @param {HTMLElement} containerEl
 * @param {Object} prop
 * @param {{ isClient?: boolean }} [options]
 */
export async function renderPropertyCommissionBridge(containerEl, prop, options = {}) {
  if (!containerEl) return;
  if (options.isClient) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  const partnerCode = resolveBankPartnerCode(prop);
  if (!partnerCode) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');
  containerEl.innerHTML = `
    <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
      กำลังโหลดเครื่องคำนวณค่าคอมฯ & กติกาธนาคาร (${esc(partnerCode)})...
    </div>
  `;

  const ctx = await fetchCommissionContext();
  if (!ctx.rules || !ctx.rules.partners || !ctx.rules.partners[partnerCode]) {
    const hasToken = Boolean(getAuthToken());
    containerEl.innerHTML = `
      <div class="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600">
        ${hasToken
          ? `ยังไม่มีกติกาค่าคอมฯ สำหรับ <strong>${esc(partnerCode)}</strong> (ประสานงานพี่ลิลลี่รายเคส)`
          : 'กรุณาเข้าสู่ระบบ LINE ตัวแทน เพื่อดูตารางคำนวณค่าคอมมิชชั่นและกติกาธนาคาร'}
      </div>
    `;
    return;
  }

  const propId = String(prop.id || prop.code || '').trim();
  const savedOverride = ctx.overrides?.[propId] || {};

  const defaultAsking = parsePriceNum(prop.original_price) || parsePriceNum(prop.price) || 3000000;
  const defaultOffer = parsePriceNum(prop.special_price) || parsePriceNum(prop.price) || defaultAsking;

  const state = {
    offerPrice: defaultOffer,
    askingPrice: defaultAsking,
    estimatedLandTax: savedOverride.estimatedLandTax ?? null,
    grade: savedOverride.grade ?? 'GOLD',
    splitPreset: 'SALES_35',
    customSalesPct: 35,
    leadShareMode: 'NONE',
    overrideRatePct: savedOverride.overrideRate != null ? Number((savedOverride.overrideRate * 100).toFixed(4)) : '',
    overrideGross: savedOverride.overrideGross ?? '',
    note: savedOverride.note ?? '',
    expanded: false,
  };

  function compute() {
    const input = {
      partnerCode,
      offerPrice: Number(state.offerPrice) || 1,
      askingPrice: state.askingPrice ? Number(state.askingPrice) : null,
      estimatedLandTax: state.estimatedLandTax !== '' && state.estimatedLandTax != null ? Number(state.estimatedLandTax) : null,
      grade: state.grade,
      splitPreset: state.splitPreset === 'CUSTOM' ? 'SALES_35' : state.splitPreset,
      customSplits:
        state.splitPreset === 'CUSTOM'
          ? [{ role: 'SALES', label: `Sales กำหนดเอง (${state.customSalesPct}%)`, sharePct: Number(state.customSalesPct) / 100 }]
          : null,
      leadShareMode: state.leadShareMode,
      overrideRate: state.overrideRatePct !== '' && state.overrideRatePct != null ? Number(state.overrideRatePct) / 100 : null,
      overrideGross: state.overrideGross !== '' && state.overrideGross != null ? Number(state.overrideGross) : null,
    };

    let deal = null;
    let deposit = null;
    let calcError = '';
    try {
      deal = calculateDealCommission(ctx.rules, input);
      deposit = calculateBookingDeposit(ctx.rules, { partnerCode, offerPrice: input.offerPrice });
    } catch (e) {
      calcError = e.message || String(e);
    }
    return { deal, deposit, calcError };
  }

  function render() {
    const { deal, deposit, calcError } = compute();
    const partner = ctx.rules.partners[partnerCode];
    const announcement = ctx.rules.announcement?.text;

    const netSalesItem = deal?.payouts?.items?.find((i) => i.role === 'SALES');
    const summaryBadge =
      deal?.status === 'COMPLETE' && netSalesItem
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">Sales สุทธิ ${fmtBaht(netSalesItem.recipientNetTransfer)}</span>`
        : `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">รอข้อมูลเพิ่มเติม</span>`;

    containerEl.innerHTML = `
      <div class="mt-3 rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 to-white shadow-xs overflow-hidden">
        <button type="button" id="comm-toggle-btn" class="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-100/40 transition-colors">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <span class="text-xs font-extrabold text-amber-950">🧮 คอมฯ &amp; กติกา ${esc(partner.displayName)}</span>
            ${summaryBadge}
          </div>
          <span class="text-xs font-bold text-amber-800 shrink-0">${state.expanded ? '▲ ซ่อน' : '▼ ดูสูตรคิด'}</span>
        </button>

        <div id="comm-panel-body" class="${state.expanded ? '' : 'hidden'} px-3.5 pb-3.5 pt-1 border-t border-amber-200/70 space-y-3 text-xs text-neutral-800">
          ${announcement ? `<div class="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1.5 text-[11px] text-blue-900 leading-relaxed">📢 ${esc(announcement)}</div>` : ''}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label class="block">
              <span class="block text-[11px] font-semibold text-neutral-600 mb-1">ราคาเสนอซื้อ / ปิดดีล (บาท)</span>
              <input id="comm-offer" type="number" min="1" step="10000" value="${esc(state.offerPrice)}" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white font-semibold" />
            </label>
            <label class="block">
              <span class="block text-[11px] font-semibold text-neutral-600 mb-1">ราคาประกาศหน้าเว็บ (บาท)</span>
              <input id="comm-asking" type="number" min="1" step="10000" value="${esc(state.askingPrice)}" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white" />
            </label>

            ${partnerCode === 'ALPHA' ? `
              <label class="block sm:col-span-2">
                <span class="block text-[11px] font-bold text-rose-700 mb-1">ประมาณการภาษีกรมที่ดิน (ALPHA — สอบถามรายหลัง)</span>
                <input id="comm-landtax" type="number" min="0" step="100" placeholder="เช่น 103400 (ว่าง = รอเช็กกับ Alpha)" value="${state.estimatedLandTax != null ? esc(state.estimatedLandTax) : ''}" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white font-semibold" />
              </label>
            ` : ''}

            ${partnerCode === 'KBANK' ? `
              <label class="block sm:col-span-2">
                <span class="block text-[11px] font-bold text-emerald-800 mb-1">เกรดทรัพย์ KBANK</span>
                <select id="comm-grade" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white font-semibold">
                  <option value="GOLD" ${state.grade === 'GOLD' ? 'selected' : ''}>GOLD (ถือครอง &gt; 3 ปี)</option>
                  <option value="SILVER" ${state.grade === 'SILVER' ? 'selected' : ''}>SILVER (ทั่วไป)</option>
                </select>
              </label>
            ` : ''}

            <label class="block">
              <span class="block text-[11px] font-semibold text-neutral-600 mb-1">สูตรแบ่ง Sales</span>
              <select id="comm-split" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white">
                <option value="SALES_35" ${state.splitPreset === 'SALES_35' ? 'selected' : ''}>Sales 35%</option>
                <option value="SALES_50" ${state.splitPreset === 'SALES_50' ? 'selected' : ''}>Sales 50%</option>
                <option value="SALES_35_ASSISTANT_5" ${state.splitPreset === 'SALES_35_ASSISTANT_5' ? 'selected' : ''}>Sales 35% + ผู้ช่วย 5%</option>
                <option value="CUSTOM" ${state.splitPreset === 'CUSTOM' ? 'selected' : ''}>กำหนดเอง (%)</option>
              </select>
            </label>

            <label class="block">
              <span class="block text-[11px] font-semibold text-neutral-600 mb-1">ส่วนแบ่งคุณบัว (มีผล 1 ธ.ค. 69)</span>
              <select id="comm-lead" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white">
                <option value="NONE" ${state.leadShareMode === 'NONE' ? 'selected' : ''}>ไม่มี (0%)</option>
                <option value="TEAM_POSTED" ${state.leadShareMode === 'TEAM_POSTED' ? 'selected' : ''}>น้องในทีมโพสต์ (1%)</option>
                <option value="SELF_POSTED" ${state.leadShareMode === 'SELF_POSTED' ? 'selected' : ''}>บัวโพสต์เองส่งต่อ (3%)</option>
              </select>
            </label>

            ${state.splitPreset === 'CUSTOM' ? `
              <label class="block sm:col-span-2">
                <span class="block text-[11px] font-semibold text-neutral-600 mb-1">ระบุ % Sales เอง</span>
                <input id="comm-custom-pct" type="number" min="1" max="95" step="0.5" value="${esc(state.customSalesPct)}" class="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white" />
              </label>
            ` : ''}
          </div>

          ${ctx.canEdit ? `
            <div class="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold text-indigo-900">🛡️ Case-by-Case Override (Admin / พี่ลิลลี่ / ครูเจี๊ยบ)</span>
                <a href="admin_bank_rates.html" target="_blank" class="text-[11px] font-bold text-indigo-700 underline">ตั้งค่าตารางเรตกลาง ↗</a>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input id="comm-ovr-rate" type="number" min="0" max="100" step="0.01" placeholder="Override เรต (% เช่น 2.5)" value="${esc(state.overrideRatePct)}" class="w-full min-h-[38px] px-2 py-1 rounded-lg border border-indigo-200 bg-white text-xs" />
                <input id="comm-ovr-gross" type="number" min="0" step="100" placeholder="หรือ Override ยอด Gross (บาท)" value="${esc(state.overrideGross)}" class="w-full min-h-[38px] px-2 py-1 rounded-lg border border-indigo-200 bg-white text-xs" />
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <input id="comm-ovr-note" type="text" placeholder="หมายเหตุเคสนี้ (ถ้ามี)" value="${esc(state.note)}" class="flex-1 min-w-[160px] min-h-[38px] px-2 py-1 rounded-lg border border-indigo-200 bg-white text-xs" />
                <button type="button" id="comm-save-ovr-btn" class="min-h-[38px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs">บันทึกรายหลังขึ้น Cloud</button>
              </div>
              <div id="comm-save-msg" class="text-[11px] text-indigo-800"></div>
            </div>
          ` : ''}

          ${calcError ? `<div class="rounded-lg bg-rose-50 border border-rose-200 p-2 text-rose-800 font-semibold">${esc(calcError)}</div>` : ''}

          ${deal && deal.warnings.length > 0 ? `
            <div class="space-y-1">
              ${deal.warnings.map((w) => `<div class="rounded-lg bg-amber-100/80 border border-amber-300 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">⚠️ ${esc(WARNING_LABELS_TH[w] || w)}</div>`).join('')}
            </div>
          ` : ''}

          ${deal && deal.breakdown.length > 0 ? `
            <div class="rounded-xl border border-neutral-200 bg-white overflow-hidden">
              <div class="bg-neutral-100 px-3 py-1.5 text-[11px] font-extrabold text-neutral-700">📋 วิธีคิดทีละบรรทัด (Formula Breakdown Audit Card)</div>
              <div class="divide-y divide-neutral-100">
                ${deal.breakdown.map((row) => `
                  <div class="px-3 py-2 flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-semibold text-neutral-800">${esc(row.label)}</div>
                      <div class="text-[11px] text-neutral-500 font-mono break-all">${esc(row.formula)}</div>
                    </div>
                    <div class="font-bold text-neutral-900 whitespace-nowrap shrink-0">${row.step === 'METRIC_EVALUATION' ? `${row.amount}%` : fmtBaht(row.amount)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 space-y-1 text-[11px] text-neutral-700">
            <div class="font-bold text-neutral-900">📌 กติกาดีล ${esc(partner.displayName)}</div>
            <div>• <strong>เงินวางจอง:</strong> ${deposit?.status === 'COMPLETE' ? `${fmtBaht(deposit.depositAmount)} (${esc(deposit.ruleMatched?.label || '')})` : esc(WARNING_LABELS_TH[deposit?.warnings?.[0]] || 'เช็กกับธนาคาร')}</div>
            <div>• <strong>ค่าโอน/ภาษี:</strong> ${esc(partner.dealPolicies.transferFee)}</div>
            <div>• <strong>คืนเงินจอง:</strong> ${esc(partner.dealPolicies.refundPolicy)}</div>
            <div>• <strong>เบิกกุญแจ:</strong> ${esc(partner.dealPolicies.keyPickupSla)}</div>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#comm-toggle-btn')?.addEventListener('click', () => {
      state.expanded = !state.expanded;
      render();
      if (state.expanded) {
        setTimeout(() => {
          containerEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
      }
    });
    containerEl.querySelector('#comm-offer')?.addEventListener('change', (e) => {
      state.offerPrice = Number(e.target.value) || defaultOffer;
      render();
    });
    containerEl.querySelector('#comm-asking')?.addEventListener('change', (e) => {
      state.askingPrice = Number(e.target.value) || defaultAsking;
      render();
    });
    containerEl.querySelector('#comm-landtax')?.addEventListener('change', (e) => {
      state.estimatedLandTax = e.target.value === '' ? null : Number(e.target.value);
      render();
    });
    containerEl.querySelector('#comm-grade')?.addEventListener('change', (e) => {
      state.grade = e.target.value;
      render();
    });
    containerEl.querySelector('#comm-split')?.addEventListener('change', (e) => {
      state.splitPreset = e.target.value;
      render();
    });
    containerEl.querySelector('#comm-custom-pct')?.addEventListener('change', (e) => {
      state.customSalesPct = Number(e.target.value) || 35;
      render();
    });
    containerEl.querySelector('#comm-lead')?.addEventListener('change', (e) => {
      state.leadShareMode = e.target.value;
      render();
    });
    containerEl.querySelector('#comm-ovr-rate')?.addEventListener('change', (e) => {
      state.overrideRatePct = e.target.value;
      render();
    });
    containerEl.querySelector('#comm-ovr-gross')?.addEventListener('change', (e) => {
      state.overrideGross = e.target.value;
      render();
    });
    containerEl.querySelector('#comm-ovr-note')?.addEventListener('input', (e) => {
      state.note = e.target.value;
    });

    containerEl.querySelector('#comm-save-ovr-btn')?.addEventListener('click', async () => {
      const msgEl = containerEl.querySelector('#comm-save-msg');
      if (msgEl) msgEl.textContent = 'กำลังบันทึกขึ้น Cloud R2...';
      try {
        const token = getAuthToken();
        const res = await fetch(`${API_BASE}/api/commission/override`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            propertyId: propId,
            estimatedLandTax: state.estimatedLandTax === '' ? null : state.estimatedLandTax,
            grade: partnerCode === 'KBANK' ? state.grade : undefined,
            overrideRate: state.overrideRatePct === '' ? null : Number(state.overrideRatePct) / 100,
            overrideGross: state.overrideGross === '' ? null : Number(state.overrideGross),
            note: state.note,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
        ctx.overrides[propId] = data.override;
        if (msgEl) msgEl.textContent = `✅ บันทึกสำเร็จ (${data.override.updatedAt})`;
      } catch (err) {
        if (msgEl) msgEl.textContent = `❌ ${err.message}`;
      }
    });
  }

  render();
}
