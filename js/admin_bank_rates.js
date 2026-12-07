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
  TTB: { tabLabel: 'TTB', abbr: 'TTB', cdnIcon: 'TTB', color: '#0050f0', bg: '#eff6ff', border: '#bfdbfe' },
  J_ASSET: { tabLabel: 'JASSET', abbr: 'JAS', customSvg: 'JASSET', color: '#1e3a8a', bg: '#eff6ff', border: '#bfdbfe' },
  ALPHA: { tabLabel: 'ALPHA', abbr: 'ALP', customSvg: 'ALPHA', color: '#b45309', bg: '#0f172a', border: '#d4af37' },
  GSB: { tabLabel: 'GSB', abbr: 'GSB', cdnIcon: 'GSB', color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
  SAM: { tabLabel: 'SAM', abbr: 'SAM', customSvg: 'SAM', color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd' },
  KBANK: { tabLabel: 'KBANK', abbr: 'KBK', cdnIcon: 'KBANK', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  SCB: { tabLabel: 'SCB', abbr: 'SCB', cdnIcon: 'SCB', color: '#7e22ce', bg: '#f5f3ff', border: '#ddd6fe' },
  KTB: { tabLabel: 'KTB', abbr: 'KTB', cdnIcon: 'KTB', color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd' },
  KKP: { tabLabel: 'KKP', abbr: 'KKP', cdnIcon: 'KKP', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
};

function renderBankLogo(code, size = 'sm') {
  const brand = BANK_BRAND[code] || { abbr: code.slice(0, 3), color: '#0f172a', bg: '#f8fafc', border: '#e2e8f0' };
  const isLg = size === 'lg';
  const wrapCls = isLg
    ? 'w-12 h-12 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center bg-white border border-slate-200 shadow-2xs p-1'
    : 'w-5 h-5 rounded-md overflow-hidden shrink-0 flex items-center justify-center bg-white border border-slate-200/80 p-0.5';

  if (brand.cdnIcon) {
    const url = `assets/banks/${encodeURIComponent(brand.cdnIcon)}.png`;
    const fbFont = isLg ? 'text-sm font-black' : 'text-[8px] font-black';
    return `
      <span class="${wrapCls}">
        <img src="${url}" alt="${esc(brand.abbr)}" class="w-full h-full object-contain rounded-lg"
             onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
        <span style="display:none;background:${esc(brand.bg)};color:${esc(brand.color)};" class="w-full h-full rounded-lg items-center justify-center ${fbFont}">${esc(brand.abbr)}</span>
      </span>
    `;
  }

  if (brand.customSvg === 'JASSET') {
    return `
      <span class="${wrapCls}" style="background:#1e3a8a;border-color:#1e40af;">
        <svg viewBox="0 0 32 32" class="w-full h-full" fill="none">
          <path d="M16 4L28 13V27H20V19H12V27H4V13L16 4Z" stroke="#93c5fd" stroke-width="2" stroke-linejoin="round"/>
          <path d="M18.5 11V17.5C18.5 19.2 17.3 20.5 15.5 20.5C14.2 20.5 13.3 19.8 13 18.8" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
      </span>
    `;
  }

  if (brand.customSvg === 'ALPHA') {
    return `
      <span class="${wrapCls}" style="background:#0f172a;border-color:#d4af37;">
        <svg viewBox="0 0 32 32" class="w-full h-full" fill="none">
          <path d="M16 5L26 26H21.2L19.1 21H12.9L10.8 26H6L16 5Z" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round"/>
          <path d="M14 17.5H18L16 12.2L14 17.5Z" fill="#fbbf24"/>
        </svg>
      </span>
    `;
  }

  if (brand.customSvg === 'SAM') {
    return `
      <span class="${wrapCls}" style="background:#0369a1;border-color:#0284c7;">
        <svg viewBox="0 0 32 32" class="w-full h-full" fill="none">
          <path d="M16 4L26 8.5V15.5C26 21.5 21.7 26.8 16 28C10.3 26.8 6 21.5 6 15.5V8.5L16 4Z" stroke="#bae6fd" stroke-width="2" stroke-linejoin="round"/>
          <text x="16" y="19.5" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="900" font-family="sans-serif">SAM</text>
        </svg>
      </span>
    `;
  }

  return `
    <span class="${wrapCls} ${isLg ? 'text-sm font-black' : 'text-[8px] font-black'}" style="background:${esc(brand.bg)};color:${esc(brand.color)};border-color:${esc(brand.border)};">
      ${esc(brand.abbr)}
    </span>
  `;
}

function renderPriceRangeBadge(label, brandColor) {
  const raw = String(label || '').trim();
  const color = esc(brandColor || '#0284c7');
  const bar = `<span class="w-1 h-12 rounded-full shrink-0" style="background:${color};"></span>`;

  // Match <= N (e.g. "<= 5 ล้าน", "<= 50 ล้าน", "≤ 50 ล้านบาท")
  const lteMatch = raw.match(/^(?:<=|≤)\s*([\d,.]+)\s*(.*)$/);
  if (lteMatch) {
    return `
      <div class="flex items-center gap-3.5">
        ${bar}
        <div class="grid grid-cols-[auto_1fr] items-center gap-x-2.5">
          <div class="flex justify-center" style="color:${color};">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
              <path d="m15 5-7 5 7 5"/>
              <path d="M8 19h7"/>
            </svg>
          </div>
          <span class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">${esc(lteMatch[1])}</span>
          <span class="text-xs font-semibold text-slate-600 text-center mt-1">ไม่เกิน</span>
          <span class="text-xs font-medium text-slate-500 mt-1">ล้านบาท</span>
        </div>
      </div>
    `;
  }

  // Match < N (e.g. "< 20 ล้าน")
  const ltMatch = raw.match(/^<\s*([\d,.]+)\s*(.*)$/);
  if (ltMatch) {
    return `
      <div class="flex items-center gap-3.5">
        ${bar}
        <div class="grid grid-cols-[auto_1fr] items-center gap-x-2.5">
          <div class="flex justify-center" style="color:${color};">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
              <path d="m15 18-6-6 6-6"/>
            </svg>
          </div>
          <span class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">${esc(ltMatch[1])}</span>
          <span class="text-xs font-semibold text-slate-600 text-center mt-1">น้อยกว่า</span>
          <span class="text-xs font-medium text-slate-500 mt-1">ล้านบาท</span>
        </div>
      </div>
    `;
  }

  // Match > A - B or A - B (e.g. "> 5 - 50 ล้าน", "> 50 - 100 ล้าน", "20 - 100 ล้าน")
  const rangeMatch = raw.match(/^(>\s*)?([\d,.]+)\s*[-–]\s*([\d,.]+)\s*(.*)$/);
  if (rangeMatch) {
    const prefixWord = rangeMatch[1] ? 'มากกว่า' : 'ตั้งแต่';
    return `
      <div class="flex items-center gap-3.5">
        ${bar}
        <div class="flex flex-col">
          <span class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">${esc(rangeMatch[2])}–${esc(rangeMatch[3])}</span>
          <div class="flex items-center gap-3 mt-1 text-xs">
            <span class="font-semibold text-slate-600">${prefixWord}</span>
            <span class="font-medium text-slate-500">ล้านบาท</span>
          </div>
        </div>
      </div>
    `;
  }

  // Match > N (e.g. "> 50 ล้าน", "> 100 ล้าน")
  const gtMatch = raw.match(/^>\s*([\d,.]+)\s*(.*)$/);
  if (gtMatch) {
    return `
      <div class="flex items-center gap-3.5">
        ${bar}
        <div class="grid grid-cols-[auto_1fr] items-center gap-x-2.5">
          <div class="flex justify-center" style="color:${color};">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
              <path d="m9 6 6 6-6 6"/>
            </svg>
          </div>
          <span class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">${esc(gtMatch[1])}</span>
          <span class="text-xs font-semibold text-slate-600 text-center mt-1">มากกว่า</span>
          <span class="text-xs font-medium text-slate-500 mt-1">ล้านบาท</span>
        </div>
      </div>
    `;
  }

  // Fallback
  return `
    <div class="flex items-center gap-3.5">
      ${bar}
      <div class="text-base font-extrabold text-slate-900">${esc(raw)}</div>
    </div>
  `;
}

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
let originalRules = null;
let rateHistory = [];
let activeBankCode = 'TTB';
let warningsExpanded = false;

function fmtPctClean(dec) {
  return `${Number((Number(dec) * 100).toFixed(4))}%`;
}

function computeChanges() {
  const modifiedKeys = new Set();
  const modifiedPartners = new Set();
  const diffList = [];
  if (!draftRules || !originalRules) return { modifiedKeys, modifiedPartners, diffList };

  const origAnn = originalRules.announcement?.text || '';
  const draftAnn = draftRules.announcement?.text || '';
  if (origAnn !== draftAnn) {
    diffList.push({
      partnerCode: null,
      displayName: 'ประกาศกลาง',
      label: 'ข้อความแจ้งเตือนทีมขาย',
      before: origAnn.slice(0, 40) + (origAnn.length > 40 ? '…' : ''),
      after: draftAnn.slice(0, 40) + (draftAnn.length > 40 ? '…' : ''),
    });
  }

  for (const [pCode, dPartner] of Object.entries(draftRules.partners || {})) {
    const oPartner = originalRules.partners?.[pCode];
    if (!oPartner) continue;

    const dRule = dPartner.commissionRule || {};
    const oRule = oPartner.commissionRule || {};

    const checkRate = (bindKey, label, oVal, dVal) => {
      if (Math.abs(Number(oVal) - Number(dVal)) > 1e-9) {
        modifiedKeys.add(bindKey);
        modifiedPartners.add(pCode);
        diffList.push({
          partnerCode: pCode,
          displayName: dPartner.displayName,
          label,
          before: fmtPctClean(oVal),
          after: fmtPctClean(dVal),
        });
      }
    };

    if (dRule.type === 'FLAT') {
      checkRate(`flat:${pCode}`, 'อัตราคงที่', oRule.rate, dRule.rate);
    } else if (dRule.type === 'WHOLE_TIER') {
      (dRule.tiers || []).forEach((t, idx) => {
        checkRate(`tier:${pCode}:${idx}`, t.label, oRule.tiers?.[idx]?.rate, t.rate);
      });
    } else if (dRule.type === 'PROGRESSIVE_SLAB') {
      (dRule.brackets || []).forEach((b, idx) => {
        checkRate(`slab:${pCode}:${idx}`, b.label, oRule.brackets?.[idx]?.rate, b.rate);
      });
    } else if (dRule.type === 'MATRIX_PRICE_GRADE') {
      (dRule.rows || []).forEach((r, rIdx) => {
        (dRule.allowedGrades || []).forEach((g) => {
          checkRate(
            `grade:${pCode}:${rIdx}:${g}`,
            `${r.label} (${g})`,
            oRule.rows?.[rIdx]?.ratesByGrade?.[g],
            r.ratesByGrade?.[g]
          );
        });
      });
    } else if (dRule.type === 'MATRIX_PRICE_METRIC') {
      (dRule.rows || []).forEach((r, rIdx) => {
        (r.columns || []).forEach((c, cIdx) => {
          checkRate(
            `matrix:${pCode}:${rIdx}:${cIdx}`,
            `${r.label} | ${c.label}`,
            oRule.rows?.[rIdx]?.columns?.[cIdx]?.rate,
            c.rate
          );
        });
      });
    }

    const policyLabels = {
      transferFee: 'ค่าโอน/ภาษี',
      refundPolicy: 'คืนเงินจอง',
      keyPickupSla: 'เบิกกุญแจ',
    };
    for (const [field, fLabel] of Object.entries(policyLabels)) {
      const oPol = oPartner.dealPolicies?.[field] || '';
      const dPol = dPartner.dealPolicies?.[field] || '';
      if (oPol !== dPol) {
        modifiedKeys.add(`${pCode}:${field}`);
        modifiedPartners.add(pCode);
        diffList.push({
          partnerCode: pCode,
          displayName: dPartner.displayName,
          label: fLabel,
          before: oPol,
          after: dPol,
        });
      }
    }
  }

  return { modifiedKeys, modifiedPartners, diffList };
}

function renderValidationBanner() {
  const pillBox = document.getElementById('validation-banner');
  const detailsBox = document.getElementById('validation-details');
  const saveBtn = document.getElementById('btn-publish-rules');
  if (!pillBox || !draftRules) return null;

  const res = validatePartnerRulesConfig(draftRules);
  if (saveBtn) saveBtn.disabled = !res.valid;

  if (!res.valid) {
    pillBox.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>
        <span>พบข้อผิดพลาด ${res.errors.length} จุด (ห้ามบันทึก)</span>
      </span>
    `;
    if (detailsBox) {
      detailsBox.className = 'rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 space-y-1';
      detailsBox.innerHTML =
        `<div class="font-bold">รายการที่ต้องแก้ไขก่อนบันทึก:</div>` +
        res.errors.map((e) => `<div>• [${esc(e.code)}] ${esc(e.path)}: ${esc(e.message)}</div>`).join('');
    }
  } else if (res.warnings.length > 0) {
    pillBox.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
          <span>ผ่านเกณฑ์พร้อมบันทึก</span>
        </span>
        <button type="button" id="btn-toggle-warn-capsule" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold transition-colors">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
          <span>คำเตือน ${res.warnings.length} จุด</span>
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
        detailsBox.className = 'rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-1';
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
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
        <span>ตรวจสอบช่วงราคาและเรตทั้ง 9 ธนาคารผ่าน 100%</span>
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

  if (!partnersMap[activeBankCode] && activeBankCode !== 'TEAM_PAYOUT' && orderedCodes.length > 0) {
    activeBankCode = orderedCodes[0];
  }

  const errPartners = new Set((validationRes?.errors || []).map((e) => e.partnerCode));
  const warnPartners = new Set((validationRes?.warnings || []).map((w) => w.partnerCode));
  const { modifiedPartners } = computeChanges();

  const isTeamTabActive = activeBankCode === 'TEAM_PAYOUT';
  const teamTabHtml = `
    <button type="button" role="tab" aria-selected="${isTeamTabActive}" data-tab-code="TEAM_PAYOUT" class="bank-tab-btn ${isTeamTabActive ? 'active' : ''}">
      <svg class="w-4 h-4 shrink-0 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      <span>กติกาทีมงาน</span>
    </button>
  `;

  bar.innerHTML = orderedCodes.map((code) => {
    const p = partnersMap[code];
    const brand = BANK_BRAND[code] || { tabLabel: code, abbr: code.slice(0, 3), color: '#334155' };
    const isActive = code === activeBankCode;
    const isOverrideOnly = p?.commissionRule?.type === 'OVERRIDE_ONLY';
    const hasError = errPartners.has(code);
    const hasNotice = warnPartners.has(code) || isOverrideOnly;
    const isModified = modifiedPartners.has(code);

    let dotHtml = '';
    if (hasError) {
      dotHtml = `<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0" title="มีข้อผิดพลาดที่ต้องแก้"></span>`;
    } else if (hasNotice) {
      dotHtml = `<span class="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="มีคำเตือนหรือโหมดพิเศษ"></span>`;
    }
    const modHtml = isModified
      ? `<span class="text-[10px] font-extrabold text-blue-600 shrink-0" title="แก้ไขแล้ว (ยังไม่ได้บันทึก)">✎</span>`
      : '';

    return `
      <button type="button" role="tab" aria-selected="${isActive}" data-tab-code="${esc(code)}" class="bank-tab-btn ${isActive ? 'active' : ''}">
        ${renderBankLogo(code, 'sm')}
        <span>${esc(brand.tabLabel)}</span>
        ${modHtml}${dotHtml}
      </button>
    `;
  }).join('') + teamTabHtml;

  bar.querySelectorAll('.bank-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBankCode = btn.dataset.tabCode;
      renderAll();
    });
  });
}

function renderRateStepper(bindKey, pctNum, isModified = false) {
  const cleanVal = Number((pctNum * 100).toFixed(4));
  return `
    <span class="rate-input-wrap">
      <span class="rate-stepper ${isModified ? 'is-modified' : ''}">
        <button type="button" class="stepper-btn" data-step="-0.25" data-target-bind="${esc(bindKey)}" aria-label="ลด 0.25%">−</button>
        <input type="number" inputmode="decimal" step="0.01" min="0" max="100" data-bind="${esc(bindKey)}" value="${cleanVal}" class="rate-num-input" />
        <button type="button" class="stepper-btn" data-step="0.25" data-target-bind="${esc(bindKey)}" aria-label="เพิ่ม 0.25%">+</button>
      </span>
      <span class="text-xl font-black text-slate-500">%</span>
    </span>
  `;
}

function syncModifiedVisuals(panel) {
  const { modifiedKeys, modifiedPartners } = computeChanges();
  panel.querySelectorAll('input[data-bind]').forEach((inp) => {
    const stepper = inp.closest('.rate-stepper');
    if (stepper) stepper.classList.toggle('is-modified', modifiedKeys.has(inp.dataset.bind));
  });
  panel.querySelectorAll('input[data-policy]').forEach((inp) => {
    const isMod = modifiedKeys.has(inp.dataset.policy);
    inp.classList.toggle('border-blue-500', isMod);
    inp.classList.toggle('bg-blue-50/40', isMod);
  });
  const resetBtn = panel.querySelector('#btn-reset-active-bank');
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', !modifiedPartners.has(activeBankCode));
  }
}

function applyBindRate(bindKey, pctValue, panel) {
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
  if (panel) syncModifiedVisuals(panel);
}

function renderTeamPayoutPanel(panel) {
  const policies = draftRules?.payoutPolicies || {};
  const splitPresets = policies.splitPresets || {};
  const leadModes = policies.leadShareModes || {};
  const exemptPresets = new Set(
    Array.isArray(policies.leadExemptPresets) ? policies.leadExemptPresets : ['INVESTOR_50']
  );
  const whtPct = Number(((policies.recipientWhtRate ?? 0.03) * 100).toFixed(2));
  const fmtPctVal = (val) => `${Number(((Number(val) || 0) * 100).toFixed(2))}%`;

  const presetRows = Object.entries(splitPresets).map(([key, splits]) => {
    const isExempt = exemptPresets.has(key);
    const totalPct = (splits || []).reduce((acc, s) => acc + (Number(s?.sharePct) || 0), 0);
    const detailText = (splits || []).map((s) => `${s.label} (${fmtPctVal(s.sharePct)})`).join(' + ');
    return `
      <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/60 transition-colors">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-1 h-9 rounded-full shrink-0 ${isExempt ? 'bg-amber-500' : 'bg-blue-600'}"></span>
          <div class="min-w-0">
            <div class="text-sm font-bold text-slate-900">${esc(detailText)}</div>
            <div class="text-[11px] text-slate-500 font-mono">รหัส: ${esc(key)} ${isExempt ? '• ยกเว้นค่าคอมคนโพสต์/บัว (0%)' : ''}</div>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${isExempt ? '<span class="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">งดจ่าย Lead 0%</span>' : ''}
          <span class="text-xl font-extrabold text-slate-900 tabular-nums">${esc(fmtPctVal(totalPct))}</span>
        </div>
      </div>
    `;
  }).join('');

  const leadRows = Object.entries(leadModes).map(([key, cfg]) => `
    <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/60 transition-colors">
      <div class="flex items-center gap-3 min-w-0">
        <span class="w-1 h-8 rounded-full shrink-0 bg-emerald-600"></span>
        <div class="min-w-0">
          <div class="text-sm font-bold text-slate-900">${esc(cfg?.label || key)}</div>
          <div class="text-[11px] text-slate-500 font-mono">รหัส: ${esc(key)}</div>
        </div>
      </div>
      <span class="text-lg font-extrabold text-slate-900 tabular-nums">${esc(fmtPctVal(cfg?.sharePct))}</span>
    </div>
  `).join('');

  panel.style.setProperty('--bank-accent', '#0f172a');
  panel.innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div class="flex items-center gap-3.5 min-w-0">
          <span class="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
          <div class="min-w-0">
            <h2 class="text-[1.375rem] sm:text-2xl font-extrabold text-slate-900 leading-tight truncate">กติกาแบ่งค่าคอมฯ ทีมงาน (Payout Policies)</h2>
            <div class="text-xs text-slate-500 mt-0.5">คิดจากยอดค่าคอมฯ ที่บริษัทได้รับหลังหัก VAT 7% และหัก ณ ที่จ่ายตามเกณฑ์</div>
          </div>
        </div>
        <span class="font-mono text-[11px] font-bold px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700">หัก ณ ที่จ่ายผู้รับ ${esc(whtPct)}%</span>
      </div>

      <div class="space-y-2">
        <div class="text-xs font-extrabold text-slate-700">1. ส่วนแบ่งฝั่ง Sales / นักลงทุน (อ้างอิงประกาศพี่ลิลลี่)</div>
        <div class="rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden">
          ${presetRows || '<div class="p-4 text-xs text-slate-500">ไม่มีข้อมูลสูตรแบ่ง</div>'}
        </div>
      </div>

      <div class="space-y-2">
        <div class="text-xs font-extrabold text-slate-700">2. ส่วนแบ่งคุณบัว (มีผล 1 ธ.ค. 2569 — ยกเว้นเคสนักลงทุนซื้อเอง)</div>
        <div class="rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden">
          ${leadRows || '<div class="p-4 text-xs text-slate-500">ไม่มีข้อมูลส่วนแบ่ง Lead</div>'}
        </div>
      </div>

      <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
        <div class="text-xs font-extrabold text-slate-800">3. ทดลองคำนวณส่วนแบ่งเร็ว (Quick Payout Check)</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label class="block">
            <span class="block text-[11px] font-semibold text-slate-600 mb-1">ฐานค่าคอมสุทธิหลังหัก VAT/WHT (บาท)</span>
            <input id="team-sim-base" type="number" min="1" step="1000" value="100000" class="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold" />
          </label>
          <label class="block">
            <span class="block text-[11px] font-semibold text-slate-600 mb-1">กลุ่มผู้ขาย / นักลงทุน</span>
            <select id="team-sim-preset" class="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold">
              ${Object.entries(splitPresets).map(([k, arr]) => `<option value="${esc(k)}">${esc((arr || []).map((s) => s.label).join(' + '))}</option>`).join('')}
            </select>
          </label>
          <label class="block">
            <span class="block text-[11px] font-semibold text-slate-600 mb-1">ส่วนแบ่งคุณบัว</span>
            <select id="team-sim-lead" class="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold">
              ${Object.entries(leadModes).map(([k, cfg]) => `<option value="${esc(k)}">${esc(cfg?.label || k)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div id="team-sim-result" class="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1.5"></div>
      </div>
    </div>
  `;

  const simBaseEl = panel.querySelector('#team-sim-base');
  const simPresetEl = panel.querySelector('#team-sim-preset');
  const simLeadEl = panel.querySelector('#team-sim-lead');
  const simResEl = panel.querySelector('#team-sim-result');

  const updateTeamSim = () => {
    if (!simBaseEl || !simPresetEl || !simLeadEl || !simResEl) return;
    const base = Math.max(0, Number(simBaseEl.value) || 0);
    const presetKey = simPresetEl.value;
    const isExempt = exemptPresets.has(presetKey);
    if (isExempt) {
      simLeadEl.value = 'NONE';
      simLeadEl.disabled = true;
    } else {
      simLeadEl.disabled = false;
    }
    const leadKey = isExempt ? 'NONE' : simLeadEl.value;
    const splits = [...(splitPresets[presetKey] || [])];
    const leadCfg = leadModes[leadKey];
    if (leadCfg && Number(leadCfg.sharePct) > 0) splits.push(leadCfg);

    const whtRate = Number(policies.recipientWhtRate ?? 0.03);
    let totalGross = 0;
    const fmtBaht = (n) => `${n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
    const rowsHtml = splits.map((s) => {
      const gross = Math.round(base * (Number(s.sharePct) || 0) * 100) / 100;
      const wht = Math.round(gross * whtRate * 100) / 100;
      const net = Math.round((gross - wht) * 100) / 100;
      totalGross = Math.round((totalGross + gross) * 100) / 100;
      return `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-semibold text-slate-800">${esc(s.label)}</span>
          <span class="font-mono text-slate-700">ยอดเต็ม ${fmtBaht(gross)} − หัก ${whtPct}% (${fmtBaht(wht)}) = <strong class="text-emerald-700">โอนสุทธิ ${fmtBaht(net)}</strong></span>
        </div>
      `;
    }).join('');
    const companyLeft = Math.round((base - totalGross) * 100) / 100;
    simResEl.innerHTML = `
      ${rowsHtml}
      <div class="pt-1.5 mt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-slate-600">
        <span class="font-semibold">คงเหลือเข้าบริษัท (ก่อนหักค่าใช้จ่ายอื่น)</span>
        <span class="font-mono font-bold text-slate-900">${fmtBaht(companyLeft)}</span>
      </div>
    `;
  };

  simBaseEl?.addEventListener('input', updateTeamSim);
  simPresetEl?.addEventListener('change', updateTeamSim);
  simLeadEl?.addEventListener('change', updateTeamSim);
  updateTeamSim();
}

function renderActiveBankPanel() {
  const panel = document.getElementById('bank-tab-panel');
  if (!panel || !draftRules) return;

  if (activeBankCode === 'TEAM_PAYOUT') {
    renderTeamPayoutPanel(panel);
    return;
  }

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
  const { modifiedKeys, modifiedPartners } = computeChanges();
  const isBankModified = modifiedPartners.has(activeBankCode);
  const rule = p.commissionRule || {};
  let rateEditorHtml = '';

  if (rule.type === 'FLAT') {
    const baseNote =
      rule.base === 'OFFER_MINUS_LAND_TAX'
        ? 'คิดจาก (ราคาขาย - ประมาณการภาษีกรมที่ดิน) แล้วบวก VAT 7%'
        : 'อัตราคงที่จากราคาขาย (รวม VAT 7%)';
    const bk = `flat:${p.partnerCode}`;
    rateEditorHtml = `
      <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-2">
        <div class="text-xs font-bold text-slate-600">อัตราค่าคอมมิชชั่นมาตรฐาน (${esc(p.partnerCode)})</div>
        <div>${renderRateStepper(bk, rule.rate, modifiedKeys.has(bk))}</div>
        <div class="text-xs text-slate-500">${esc(baseNote)}</div>
      </div>
    `;
  } else if (rule.type === 'WHOLE_TIER') {
    rateEditorHtml = `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600">ขั้นบันไดตามราคาขาย (Whole-Price Tiers)</div>
        <div class="tier-grid-3">
          ${rule.tiers.map((t, idx) => {
            const bk = `tier:${p.partnerCode}:${idx}`;
            return `
            <div class="tier-col space-y-1.5" style="border-left-color:${esc(brand.color)}">
              <div>${renderRateStepper(bk, t.rate, modifiedKeys.has(bk))}</div>
              <div class="text-sm font-extrabold text-slate-900">${esc(t.label)}</div>
              <div class="text-[11px] text-slate-500">เรตทั้งก้อนเมื่อราคาเข้าช่วงนี้</div>
            </div>
          `; }).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'PROGRESSIVE_SLAB') {
    rateEditorHtml = `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600">ขั้นบันไดสะสม (Progressive Slab)</div>
        <div class="tier-grid-3">
          ${rule.brackets.map((b, idx) => {
            const bk = `slab:${p.partnerCode}:${idx}`;
            return `
            <div class="tier-col space-y-1.5" style="border-left-color:${esc(brand.color)}">
              <div>${renderRateStepper(bk, b.rate, modifiedKeys.has(bk))}</div>
              <div class="text-sm font-extrabold text-slate-900">${esc(b.label)}</div>
              <div class="text-[11px] text-slate-500">คิดสะสมเฉพาะส่วนเงินต้นในช่วงนี้</div>
            </div>
          `; }).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'MATRIX_PRICE_GRADE') {
    rateEditorHtml = `
      <div class="space-y-4">
        <div class="text-xs font-bold text-slate-600">ตาราง 2D (ช่วงราคาขาย × เกรดทรัพย์ GOLD / SILVER)</div>
        <div class="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
          <div class="hidden lg:grid grid-cols-12 items-center gap-4 px-5 py-3 bg-slate-50/90">
            <div class="lg:col-span-3 text-xs font-bold text-slate-500">ช่วงราคาขาย</div>
            <div class="lg:col-span-9 grid grid-cols-2 gap-4 max-w-xl">
              ${rule.allowedGrades.map((g) => `<div class="text-xs font-extrabold ${g === 'GOLD' ? 'text-amber-700' : 'text-slate-600'}">${esc(g)}</div>`).join('')}
            </div>
          </div>
          ${rule.rows.map((r, rIdx) => `
            <div class="grid grid-cols-1 lg:grid-cols-12 items-center gap-4 p-5 hover:bg-slate-50/50 transition-colors">
              <div class="lg:col-span-3">
                ${renderPriceRangeBadge(r.label, brand.color)}
              </div>
              <div class="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                ${rule.allowedGrades.map((g) => {
                  const bk = `grade:${p.partnerCode}:${rIdx}:${g}`;
                  return `
                  <label class="block space-y-1">
                    <span class="block lg:hidden text-xs font-extrabold ${g === 'GOLD' ? 'text-amber-700' : 'text-slate-600'}">${esc(g)}</span>
                    ${renderRateStepper(bk, r.ratesByGrade[g], modifiedKeys.has(bk))}
                  </label>
                `; }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (rule.type === 'MATRIX_PRICE_METRIC') {
    const headerCols = (rule.rows[0] && Array.isArray(rule.rows[0].columns)) ? rule.rows[0].columns : [];
    const desktopHeaderColsCls = headerCols.length === 2 ? 'grid-cols-2 max-w-xl' : headerCols.length === 1 ? 'grid-cols-1 max-w-xs' : 'grid-cols-3';
    const rowColsMap = { 1: 'sm:grid-cols-1 max-w-xs', 2: 'sm:grid-cols-2 max-w-xl', 3: 'sm:grid-cols-3' };
    rateEditorHtml = `
      <div class="space-y-4">
        <div class="text-xs font-bold text-slate-600">ตาราง 2D (ช่วงราคาขาย × สัดส่วน/ส่วนลดจากราคาประกาศ)</div>
        <div class="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
          ${headerCols.length > 0 ? `
          <div class="hidden lg:grid grid-cols-12 items-center gap-4 px-5 py-3 bg-slate-50/90">
            <div class="lg:col-span-3 text-xs font-bold text-slate-500">ช่วงราคาขาย</div>
            <div class="lg:col-span-9 grid ${desktopHeaderColsCls} gap-4">
              ${headerCols.map((c) => `<div class="text-xs font-bold text-slate-600">${esc(c.label)}</div>`).join('')}
            </div>
          </div>
          ` : ''}
          ${rule.rows.map((r, rIdx) => {
            const matchesHeader = headerCols.length > 0 && r.columns.length === headerCols.length;
            const rowGridCls = rowColsMap[r.columns.length] || 'sm:grid-cols-3';
            return `
            <div class="grid grid-cols-1 lg:grid-cols-12 items-center gap-4 p-5 hover:bg-slate-50/50 transition-colors">
              <div class="lg:col-span-3">
                ${renderPriceRangeBadge(r.label, brand.color)}
              </div>
              <div class="lg:col-span-9 grid grid-cols-1 ${rowGridCls} gap-4">
                ${r.columns.map((c, cIdx) => {
                  const bk = `matrix:${p.partnerCode}:${rIdx}:${cIdx}`;
                  return `
                  <label class="block space-y-1">
                    <span class="block ${matchesHeader ? 'lg:hidden ' : ''}text-xs font-bold text-slate-600">${esc(c.label)}</span>
                    ${renderRateStepper(bk, c.rate, modifiedKeys.has(bk))}
                  </label>
                `; }).join('')}
              </div>
            </div>
          `; }).join('')}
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
          ${renderBankLogo(activeBankCode, 'lg')}
          <div class="min-w-0">
            <h2 class="text-[1.375rem] sm:text-2xl font-extrabold text-slate-900 leading-tight truncate">${esc(p.displayName)}</h2>
            <div class="text-xs text-slate-500 mt-0.5">รหัสอ้างอิง: <span class="font-mono font-semibold">${esc(p.partnerCode)}</span></div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" id="btn-reset-active-bank" class="${isBankModified ? '' : 'hidden'} min-h-[34px] px-3 py-1 rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-bold transition-colors inline-flex items-center gap-1.5">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            <span>คืนค่าเดิม (${esc(brand.tabLabel)})</span>
          </button>
          <span class="font-mono text-[11px] font-bold px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700">${esc(p.taxMode)}</span>
        </div>
      </div>

      ${rateEditorHtml}

      <div class="pt-3 border-t border-slate-100 space-y-3">
        <div class="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="text-slate-600 shrink-0"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/></svg>
          <span>เงื่อนไขดีล &amp; การเบิกกุญแจ (${esc(p.partnerCode)})</span>
        </div>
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

  panel.querySelector('#btn-reset-active-bank')?.addEventListener('click', () => {
    if (originalRules?.partners?.[activeBankCode]) {
      draftRules.partners[activeBankCode] = structuredClone(originalRules.partners[activeBankCode]);
      renderAll();
    }
  });

  panel.querySelectorAll('input[data-bind]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      applyBindRate(e.target.dataset.bind, e.target.value, panel);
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
      applyBindRate(bindKey, next, panel);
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
      syncModifiedVisuals(panel);
    });
  });

  syncModifiedVisuals(panel);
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

function renderRateHistory() {
  const listEl = document.getElementById('rate-history-list');
  if (!listEl) return;

  if (!Array.isArray(rateHistory) || rateHistory.length === 0) {
    listEl.innerHTML = '<div class="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-slate-500">ยังไม่มีประวัติการปรับเรตหรือสำรองข้อมูล</div>';
    return;
  }

  const badgeStyle = {
    UPDATE: 'bg-blue-50 border-blue-200 text-blue-700',
    ROLLBACK: 'bg-amber-50 border-amber-200 text-amber-800',
    BACKUP: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    INFO: 'bg-slate-100 border-slate-200 text-slate-700',
  };

  listEl.innerHTML = rateHistory.map((item) => {
    const act = String(item.action || 'INFO').toUpperCase();
    const cls = badgeStyle[act] || badgeStyle.INFO;
    return `
      <div class="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="px-2 py-0.5 rounded-full border text-[10px] font-extrabold font-mono ${cls}">${esc(act)}</span>
          <span class="font-mono text-[11px] text-slate-500">${esc(item.timestamp || '')}</span>
          <span class="font-bold text-slate-800">${esc(item.actor || 'Admin')}</span>
          <span class="text-slate-600 truncate max-w-md">${esc(item.summary || '')}</span>
        </div>
        <button type="button" data-rollback-id="${esc(item.id)}" class="min-h-[32px] px-3 py-1 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          <span>กู้คืนเวอร์ชันนี้</span>
        </button>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('button[data-rollback-id]').forEach((btn) => {
    btn.addEventListener('click', () => triggerRollback(btn.dataset.rollbackId));
  });
}

async function fetchRateHistory() {
  try {
    const res = await fetch(`${API_BASE}/api/commission/history`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (res.ok) {
      const data = await res.json();
      rateHistory = data.history || [];
      renderRateHistory();
    }
  } catch (err) {
    console.warn('[AdminRates] history fetch warning:', err);
  }
}

async function triggerRollback(snapshotId = '') {
  const statusEl = document.getElementById('publish-status');
  if (statusEl) statusEl.textContent = 'กำลังกู้คืนตารางเรตจาก Snapshot...';
  try {
    const res = await fetch(`${API_BASE}/api/commission/rollback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ snapshotId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'กู้คืนไม่สำเร็จ');
    draftRules = data.rules;
    originalRules = structuredClone(data.rules);
    renderAll();
    await fetchRateHistory();
    if (statusEl) statusEl.textContent = `กู้คืนเวอร์ชัน ${data.restoredFrom} สำเร็จแล้ว`;
  } catch (err) {
    if (statusEl) statusEl.textContent = `ข้อผิดพลาด: ${err.message}`;
  }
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
    originalRules = structuredClone(data.rules);
    if (data.actingUser?.name) {
      const badge = document.getElementById('acting-user-badge');
      const txt = document.getElementById('acting-user-text');
      if (txt) txt.textContent = `Admin • ${data.actingUser.name}`;
      if (badge) {
        badge.classList.remove('hidden');
        badge.classList.add('inline-flex');
      }
    }
    if (mainEl) mainEl.classList.remove('hidden');
    renderAll();
    fetchRateHistory();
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

  const confirmModal = document.getElementById('confirm-publish-modal');
  const diffBox = document.getElementById('confirm-diff-list');
  const closeConfirm = () => {
    if (confirmModal) {
      confirmModal.classList.add('hidden');
      confirmModal.classList.remove('flex');
    }
  };
  document.getElementById('btn-cancel-confirm')?.addEventListener('click', closeConfirm);
  document.getElementById('btn-cancel-confirm-top')?.addEventListener('click', closeConfirm);

  document.getElementById('btn-publish-rules')?.addEventListener('click', () => {
    const check = validatePartnerRulesConfig(draftRules);
    if (!check.valid) {
      renderValidationBanner();
      return;
    }
    const { diffList } = computeChanges();
    if (diffBox) {
      if (diffList.length === 0) {
        diffBox.innerHTML = '<div class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-slate-600">ไม่มีการเปลี่ยนแปลงตัวเลขจากค่าล่าสุดบน Cloud (ต้องการบันทึกซ้ำเพื่ออัปเดตเวลาประกาศหรือไม่?)</div>';
      } else {
        diffBox.innerHTML =
          `<div class="font-bold text-slate-800 mb-2">พบการแก้ไขทั้งหมด ${diffList.length} รายการ:</div>` +
          diffList.map((d) => `
            <div class="rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 flex flex-col gap-0.5">
              <div class="font-bold text-slate-900">${esc(d.displayName)} — ${esc(d.label)}</div>
              <div class="text-[11px] font-mono"><span class="text-rose-600 line-through">${esc(d.before)}</span> <span class="text-slate-400">→</span> <span class="text-emerald-700 font-bold">${esc(d.after)}</span></div>
            </div>
          `).join('');
      }
    }
    if (confirmModal) {
      confirmModal.classList.remove('hidden');
      confirmModal.classList.add('flex');
    }
  });

  document.getElementById('btn-confirm-publish')?.addEventListener('click', async () => {
    closeConfirm();
    const statusEl = document.getElementById('publish-status');
    const check = validatePartnerRulesConfig(draftRules);
    if (!check.valid) {
      renderValidationBanner();
      return;
    }
    const { diffList } = computeChanges();
    const summaryText =
      diffList.length > 0
        ? diffList.slice(0, 4).map((d) => `${d.partnerCode || d.displayName}: ${d.label} (${d.before} → ${d.after})`).join(' | ') +
          (diffList.length > 4 ? ` (+${diffList.length - 4} รายการ)` : '')
        : 'บันทึกอัปเดตตารางเรตขึ้น Cloud';
    if (statusEl) statusEl.textContent = 'กำลังบันทึกข้อมูลทั้ง 9 ธนาคารขึ้น Cloud R2...';
    try {
      const res = await fetch(`${API_BASE}/api/commission/rules`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ rules: draftRules, summary: summaryText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      originalRules = structuredClone(draftRules);
      renderAll();
      await fetchRateHistory();
      if (statusEl) statusEl.textContent = `บันทึกครบทั้ง 9 ธนาคารและประกาศใช้งานแล้ว (${data.updatedAt} โดย ${data.updatedBy})`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `ข้อผิดพลาด: ${err.message}`;
    }
  });

  document.getElementById('btn-rollback-latest')?.addEventListener('click', () => {
    triggerRollback('');
  });

  document.getElementById('btn-backup-rates')?.addEventListener('click', async () => {
    const statusEl = document.getElementById('publish-status');
    if (statusEl) statusEl.textContent = 'กำลังสร้าง Snapshot สำรองข้อมูล...';
    try {
      const res = await fetch(`${API_BASE}/api/commission/backup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'สำรองข้อมูลไม่สำเร็จ');
      await fetchRateHistory();
      if (statusEl) statusEl.textContent = `สำรองข้อมูล Snapshot (${data.id}) เรียบร้อยแล้ว`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `ข้อผิดพลาด: ${err.message}`;
    }
  });

  document.getElementById('btn-export-rates')?.addEventListener('click', () => {
    if (!draftRules) return;
    const blob = new Blob([JSON.stringify(draftRules, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siwasup_bank_commission_rules_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

init();
