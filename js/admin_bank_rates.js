/**
 * @fileoverview Tabbed Admin Rate Table controller for admin_bank_rates.html.
 * Separates UI state (activeBankCode) from draftRules.partners so edits across tabs persist.
 * Enforces LINE Login RBAC & Config Validator before publishing all 9 banks together.
 */

import { validatePartnerRulesConfig } from './config_validator.js';

const API_BASE =
  (typeof window !== 'undefined' && window.SIWASUP_API_BASE) ||
  'https://siwasup-cobroker-os.onrender.com';

const TAB_ORDER = ['TTB', 'J_ASSET', 'ALPHA', 'GSB', 'SAM', 'KBANK', 'SCB', 'KTB', 'KKP'];

const BANK_BRAND = {
  TTB: { tabLabel: 'TTB', abbr: 'TTB', color: '#0050f0', bg: '#eff6ff', border: '#bfdbfe' },
  J_ASSET: { tabLabel: 'JASSET', abbr: 'JAS', color: '#4f46e5', bg: '#eef2ff', border: '#c7d2fe' },
  ALPHA: { tabLabel: 'ALPHA', abbr: 'ALP', color: '#e11d48', bg: '#fff1f2', border: '#fecdd3' },
  GSB: { tabLabel: 'GSB', abbr: 'GSB', color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
  SAM: { tabLabel: 'SAM', abbr: 'SAM', color: '#0d9488', bg: '#f0fdfa', border: '#99f6e4' },
  KBANK: { tabLabel: 'KBANK', abbr: 'KBK', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  SCB: { tabLabel: 'SCB', abbr: 'SCB', color: '#7e22ce', bg: '#f5f3ff', border: '#ddd6fe' },
  KTB: { tabLabel: 'KTB', abbr: 'KTB', color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd' },
  KKP: { tabLabel: 'KKP', abbr: 'KKP', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getToken() {
  try {
    return localStorage.getItem('siwasup_session') || '';
  } catch {
    return '';
  }
}

let draftRules = null;
let activeBankCode = 'TTB';
let warningsExpanded = false;

function renderValidationBanner() {
  const pillBox = document.getElementById('validation-banner');
  const detailsBox = document.getElementById('validation-details');
  const saveBtn = document.getElementById('btn-publish-rules');
  if (!pillBox || !draftRules) return null;

  const res = validatePartnerRulesConfig(draftRules);
  if (saveBtn) saveBtn.disabled = !res.valid;

  if (!res.valid) {
    pillBox.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold">
        ❌ พบข้อผิดพลาด ${res.errors.length} จุด (ห้ามบันทึก)
      </span>
    `;
    if (detailsBox) {
      detailsBox.className = 'rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1';
      detailsBox.innerHTML =
        `<div class="font-bold">รายการที่ต้องแก้ไขก่อนบันทึก:</div>` +
        res.errors.map((e) => `<div>• [${esc(e.code)}] ${esc(e.path)}: ${esc(e.message)}</div>`).join('');
    }
  } else if (res.warnings.length > 0) {
    pillBox.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold">
          ✅ ผ่านเกณฑ์พร้อมบันทึก
        </span>
        <button type="button" id="btn-toggle-warn-capsule" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[11px] font-bold transition-colors">
          <span>⚠️ คำเตือน ${res.warnings.length} จุด</span>
          <span>${warningsExpanded ? '▲' : '▼'}</span>
        </button>
      </div>
    `;
    pillBox.querySelector('#btn-toggle-warn-capsule')?.addEventListener('click', () => {
      warningsExpanded = !warningsExpanded;
      renderValidationBanner();
    });
    if (detailsBox) {
      if (warningsExpanded) {
        detailsBox.className = 'rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1';
        detailsBox.innerHTML =
          `<div class="font-bold">คำเตือนเชิงข้อมูล (ไม่มีผลต่อการคำนวณ):</div>` +
          res.warnings.map((w) => `<div>• [${esc(w.code)}] ${esc(w.message)}</div>`).join('');
      } else {
        detailsBox.className = 'hidden';
        detailsBox.innerHTML = '';
      }
    }
  } else {
    pillBox.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold">
        ✅ ตรวจสอบช่วงราคาและเรตทั้ง 9 ธนาคารผ่าน 100%
      </span>
    `;
    if (detailsBox) {
      detailsBox.className = 'hidden';
      detailsBox.innerHTML = '';
    }
  }

  return res;
}

function renderTabs(validationRes) {
  const bar = document.getElementById('bank-tabs-bar');
  if (!bar || !draftRules) return;

  const partnersMap = draftRules.partners || {};
  const orderedCodes = [
    ...TAB_ORDER.filter((c) => partnersMap[c]),
    ...Object.keys(partnersMap).filter((c) => !TAB_ORDER.includes(c)),
  ];

  if (!partnersMap[activeBankCode] && orderedCodes.length > 0) {
    activeBankCode = orderedCodes[0];
  }

  const errPartners = new Set((validationRes?.errors || []).map((e) => e.partnerCode));
  const warnPartners = new Set((validationRes?.warnings || []).map((w) => w.partnerCode));

  bar.innerHTML = orderedCodes.map((code) => {
    const p = partnersMap[code];
    const brand = BANK_BRAND[code] || { tabLabel: code, abbr: code.slice(0, 3), color: '#334155' };
    const isActive = code === activeBankCode;
    const isOverrideOnly = p?.commissionRule?.type === 'OVERRIDE_ONLY';
    const hasError = errPartners.has(code);
    const hasNotice = warnPartners.has(code) || isOverrideOnly;

    let dotHtml = '';
    if (hasError) {
      dotHtml = `<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0" title="มีข้อผิดพลาดที่ต้องแก้"></span>`;
    } else if (hasNotice) {
      dotHtml = `<span class="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="มีคำเตือนหรือโหมดพิเศษ"></span>`;
    }

    return `
      <button type="button" role="tab" aria-selected="${isActive}" data-tab-code="${esc(code)}" class="bank-tab-btn ${isActive ? 'active' : ''}">
        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${esc(brand.color)}"></span>
        <span>${esc(brand.tabLabel)}</span>
        ${dotHtml}
      </button>
    `;
  }).join('');

  bar.querySelectorAll('.bank-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBankCode = btn.dataset.tabCode;
      renderAll();
    });
  });
}

function renderRateStepper(bindKey, pctNum) {
  const cleanVal = Number((pctNum * 100).toFixed(4));
  return `
    <span class="rate-input-wrap">
      <span class="rate-stepper">
        <button type="button" class="stepper-btn" data-step="-0.25" data-target-bind="${esc(bindKey)}" aria-label="ลด 0.25%">−</button>
        <input type="number" inputmode="decimal" step="0.01" min="0" max="100" data-bind="${esc(bindKey)}" value="${cleanVal}" class="rate-num-input" />
        <button type="button" class="stepper-btn" data-step="0.25" data-target-bind="${esc(bindKey)}" aria-label="เพิ่ม 0.25%">+</button>
      </span>
      <span class="text-xl font-black text-slate-500">%</span>
    </span>
  `;
}

function applyBindRate(bindKey, pctValue) {
  const [kind, pCode, a, b] = bindKey.split(':');
  const dec = Number(pctValue) / 100;
  const partner = draftRules.partners[pCode];
  if (!partner) return;
  if (kind === 'flat') partner.commissionRule.rate = dec;
  if (kind === 'tier') partner.commissionRule.tiers[Number(a)].rate = dec;
  if (kind === 'slab') partner.commissionRule.brackets[Number(a)].rate = dec;
  if (kind === 'grade') partner.commissionRule.rows[Number(a)].ratesByGrade[b] = dec;
  if (kind === 'matrix') partner.commissionRule.rows[Number(a)].columns[Number(b)].rate = dec;
  const valRes = renderValidationBanner();
  renderTabs(valRes);
}

function renderActiveBankPanel() {
  const panel = document.getElementById('bank-tab-panel');
  if (!panel || !draftRules) return;

  const p = draftRules.partners?.[activeBankCode];
  if (!p) {
    panel.innerHTML = '<div class="text-xs text-slate-500">ไม่พบข้อมูลธนาคาร</div>';
    return;
  }

  const brand = BANK_BRAND[activeBankCode] || {
    abbr: activeBankCode.slice(0, 3),
    color: '#0f172a',
    bg: '#f8fafc',
    border: '#e2e8f0',
  };
  panel.style.setProperty('--bank-accent', brand.color);
  const rule = p.commissionRule || {};
  let rateEditorHtml = '';

  if (rule.type === 'FLAT') {
    const baseNote =
      rule.base === 'OFFER_MINUS_LAND_TAX'
        ? 'คิดจาก (ราคาขาย - ประมาณการภาษีกรมที่ดิน) แล้วบวก VAT 7%'
        : 'อัตราคงที่จากราคาขาย (รวม VAT 7%)';
    rateEditorHtml = `
      <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-2">
        <div class="text-xs font-bold text-slate-600">อัตราค่าคอมมิชชั่นมาตรฐาน (${esc(p.partnerCode)})</div>
        <div>${renderRateStepper(`flat:${p.partnerCode}`, rule.rate)}</div>
        <div class="text-xs text-slate-500">${esc(baseNote)}</div>
      </div>
    `;
  } else if (rule.type === 'WHOLE_TIER') {
    rateEditorHtml = `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600">ขั้นบันไดตามราคาขาย (Whole-Price Tiers)</div>
        <div class="tier-grid-3">
          ${rule.tiers.map((t, idx) => `
            <div class="tier-col space-y-1.5" style="border-left-color:${esc(brand.color)}">
              <div>${renderRateStepper(`tier:${p.partnerCode}:${idx}`, t.rate)}</div>
              <div class="text-sm font-extrabold text-slate-900">${esc(t.label)}</div>
              <div class="text-[11px] text-slate-500">เรตทั้งก้อนเมื่อราคาเข้าช่วงนี้</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'PROGRESSIVE_SLAB') {
    rateEditorHtml = `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600">ขั้นบันไดสะสม (Progressive Slab)</div>
        <div class="tier-grid-3">
          ${rule.brackets.map((b, idx) => `
            <div class="tier-col space-y-1.5" style="border-left-color:${esc(brand.color)}">
              <div>${renderRateStepper(`slab:${p.partnerCode}:${idx}`, b.rate)}</div>
              <div class="text-sm font-extrabold text-slate-900">${esc(b.label)}</div>
              <div class="text-[11px] text-slate-500">คิดสะสมเฉพาะส่วนเงินต้นในช่วงนี้</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'MATRIX_PRICE_GRADE') {
    rateEditorHtml = `
      <div class="space-y-4">
        <div class="text-xs font-bold text-slate-600">ตาราง 2D (ช่วงราคาขาย × เกรดทรัพย์ GOLD / SILVER)</div>
        <div class="space-y-5">
          ${rule.rows.map((r, rIdx) => `
            <div class="matrix-row-col flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="text-base font-extrabold text-slate-900 min-w-[140px]">${esc(r.label)}</div>
              <div class="flex flex-wrap items-end gap-4">
                ${rule.allowedGrades.map((g) => `
                  <label class="block space-y-1">
                    <span class="block text-xs font-extrabold ${g === 'GOLD' ? 'text-amber-700' : 'text-slate-600'}">${esc(g)}</span>
                    ${renderRateStepper(`grade:${p.partnerCode}:${rIdx}:${g}`, r.ratesByGrade[g])}
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'MATRIX_PRICE_METRIC') {
    rateEditorHtml = `
      <div class="space-y-4">
        <div class="text-xs font-bold text-slate-600">ตาราง 2D (ช่วงราคาขาย × สัดส่วน/ส่วนลดจากราคาประกาศ)</div>
        <div class="space-y-5">
          ${rule.rows.map((r, rIdx) => `
            <div class="matrix-row-col flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div class="text-base font-extrabold text-slate-900 min-w-[130px]">${esc(r.label)}</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                ${r.columns.map((c, cIdx) => `
                  <label class="block space-y-1">
                    <span class="block text-xs font-bold text-slate-600">${esc(c.label)}</span>
                    ${renderRateStepper(`matrix:${p.partnerCode}:${rIdx}:${cIdx}`, c.rate)}
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    rateEditorHtml = `
      <div class="matrix-row-col rounded-r-xl bg-slate-50 p-4 sm:p-5 space-y-1.5">
        <div class="text-lg font-extrabold text-slate-900">Case-by-Case Override</div>
        <p class="text-xs text-slate-600">รอตัวเลขเรตมาตรฐาน / ประสานงานพี่ลิลลี่เป็นรายเคส</p>
      </div>
    `;
  }

  panel.innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm tracking-tight shrink-0 border" style="background:${esc(brand.bg)}; color:${esc(brand.color)}; border-color:${esc(brand.border)}">
            ${esc(brand.abbr)}
          </div>
          <div class="min-w-0">
            <h2 class="text-[1.375rem] sm:text-2xl font-extrabold text-slate-900 leading-tight truncate">${esc(p.displayName)}</h2>
            <div class="text-xs text-slate-500 mt-0.5">รหัสอ้างอิง: <span class="font-mono font-semibold">${esc(p.partnerCode)}</span></div>
          </div>
        </div>
        <span class="font-mono text-[11px] font-bold px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 shrink-0">${esc(p.taxMode)}</span>
      </div>

      ${rateEditorHtml}

      <div class="pt-3 border-t border-slate-100 space-y-3">
        <div class="text-xs font-extrabold text-slate-700">📌 เงื่อนไขดีล &amp; การเบิกกุญแจ (${esc(p.partnerCode)})</div>
        <div class="grid grid-cols-1 gap-2.5">
          <label class="block">
            <span class="text-[11px] font-semibold text-slate-500">ค่าโอน / ภาษี</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:transferFee" value="${esc(p.dealPolicies?.transferFee || '')}" class="mt-1 w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-400" />
          </label>
          <label class="block">
            <span class="text-[11px] font-semibold text-slate-500">เงื่อนไขคืนเงินจอง</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:refundPolicy" value="${esc(p.dealPolicies?.refundPolicy || '')}" class="mt-1 w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-400" />
          </label>
          <label class="block">
            <span class="text-[11px] font-semibold text-slate-500">การเบิกกุญแจ (SLA)</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:keyPickupSla" value="${esc(p.dealPolicies?.keyPickupSla || '')}" class="mt-1 w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-400" />
          </label>
        </div>
      </div>
    </div>
  `;

  panel.querySelectorAll('input[data-bind]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      applyBindRate(e.target.dataset.bind, e.target.value);
    });
  });

  panel.querySelectorAll('button[data-target-bind]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const bindKey = btn.dataset.targetBind;
      const delta = Number(btn.dataset.step) || 0;
      const inp = Array.from(panel.querySelectorAll('input[data-bind]')).find(
        (el) => el.dataset.bind === bindKey
      );
      if (!inp) return;
      const current = Number(inp.value) || 0;
      const next = Math.max(0, Math.round((current + delta) * 100) / 100);
      inp.value = next;
      applyBindRate(bindKey, next);
    });
  });

  panel.querySelectorAll('input[data-policy]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const [pCode, field] = e.target.dataset.policy.split(':');
      if (draftRules.partners[pCode]?.dealPolicies) {
        draftRules.partners[pCode].dealPolicies[field] = e.target.value;
      }
      const valRes = renderValidationBanner();
      renderTabs(valRes);
    });
  });
}

function renderAll() {
  const annInput = document.getElementById('input-announcement');
  if (annInput && draftRules) {
    annInput.value = draftRules.announcement?.text || '';
  }
  const valRes = renderValidationBanner();
  renderTabs(valRes);
  renderActiveBankPanel();
}

async function init() {
  const gateEl = document.getElementById('auth-gate');
  const mainEl = document.getElementById('admin-main');
  const token = getToken();

  if (!token) {
    if (gateEl) gateEl.classList.remove('hidden');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/commission/rules`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok || !data.canEdit) {
      if (gateEl) {
        gateEl.classList.remove('hidden');
        const msg = gateEl.querySelector('#auth-gate-msg');
        if (msg) msg.textContent = 'บัญชีนี้ไม่มีสิทธิ์แก้ไขตารางเรต (เปิดสิทธิ์เฉพาะ คุณกูล / ครูเจี๊ยบ / พี่ลิลลี่ / พี่ต้น)';
      }
      return;
    }

    draftRules = data.rules;
    if (mainEl) mainEl.classList.remove('hidden');
    renderAll();
  } catch (err) {
    if (gateEl) {
      gateEl.classList.remove('hidden');
      const msg = gateEl.querySelector('#auth-gate-msg');
      if (msg) msg.textContent = `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้: ${err.message}`;
    }
  }

  document.getElementById('input-announcement')?.addEventListener('input', (e) => {
    if (!draftRules) return;
    if (!draftRules.announcement) draftRules.announcement = {};
    draftRules.announcement.text = e.target.value;
  });

  document.getElementById('btn-publish-rules')?.addEventListener('click', async () => {
    const statusEl = document.getElementById('publish-status');
    const check = validatePartnerRulesConfig(draftRules);
    if (!check.valid) {
      renderValidationBanner();
      return;
    }
    if (statusEl) statusEl.textContent = 'กำลังบันทึกข้อมูลทั้ง 9 ธนาคารขึ้น Cloud R2...';
    try {
      const res = await fetch(`${API_BASE}/api/commission/rules`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ rules: draftRules }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      if (statusEl) statusEl.textContent = `✅ บันทึกครบทั้ง 9 ธนาคารและประกาศใช้งานแล้ว (${data.updatedAt} โดย ${data.updatedBy})`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `❌ ${err.message}`;
    }
  });
}

init();
