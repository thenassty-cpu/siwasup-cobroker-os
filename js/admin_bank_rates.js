/**
 * @fileoverview Admin Rate Table controller for admin_bank_rates.html.
 * Enforces LINE Login RBAC (Gool / Kru Jeab / Lily / Ton) & Config Validator before publishing.
 */

import { validatePartnerRulesConfig } from './config_validator.js';

const API_BASE =
  (typeof window !== 'undefined' && window.SIWASUP_API_BASE) ||
  'https://siwasup-cobroker-os.onrender.com';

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

function renderValidationBanner() {
  const box = document.getElementById('validation-banner');
  const saveBtn = document.getElementById('btn-publish-rules');
  if (!box || !draftRules) return;

  const res = validatePartnerRulesConfig(draftRules);
  if (saveBtn) saveBtn.disabled = !res.valid;

  if (res.valid && res.warnings.length === 0) {
    box.className = 'rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900';
    box.innerHTML = '✅ ตรวจสอบความต่อเนื่องของช่วงราคาและเรตทั้งหมดผ่าน 100% พร้อมบันทึกขึ้น Cloud';
  } else if (res.valid) {
    box.className = 'rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1';
    box.innerHTML = `<div class="font-bold">⚠️ ผ่านเกณฑ์ (มีคำเตือน ${res.warnings.length} จุด):</div>` +
      res.warnings.map((w) => `<div>• [${esc(w.code)}] ${esc(w.message)}</div>`).join('');
  } else {
    box.className = 'rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 space-y-1';
    box.innerHTML = `<div class="font-bold">❌ พบข้อผิดพลาด ${res.errors.length} จุด (ห้ามบันทึกจนกว่าจะแก้ไข):</div>` +
      res.errors.map((e) => `<div>• [${esc(e.code)}] ${esc(e.path)}: ${esc(e.message)}</div>`).join('');
  }
}

function renderRateTable() {
  const root = document.getElementById('partners-container');
  const annInput = document.getElementById('input-announcement');
  if (!root || !draftRules) return;

  if (annInput) annInput.value = draftRules.announcement?.text || '';

  const partners = Object.values(draftRules.partners || {});
  root.innerHTML = partners.map((p) => {
    const rule = p.commissionRule || {};
    let rateEditorHtml = '';

    if (rule.type === 'FLAT') {
      rateEditorHtml = `
        <label class="block">
          <span class="text-xs font-semibold text-neutral-600">อัตราคงที่ (% เช่น 3 สำหรับ 3%)</span>
          <input type="number" step="0.01" min="0.01" max="100" data-bind="flat:${esc(p.partnerCode)}" value="${Number((rule.rate * 100).toFixed(4))}" class="mt-1 w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-300 bg-white font-bold" />
        </label>
      `;
    } else if (rule.type === 'WHOLE_TIER') {
      rateEditorHtml = `
        <div class="space-y-2">
          <div class="text-xs font-bold text-neutral-600">ขั้นบันไดตามราคาขาย (%)</div>
          ${rule.tiers.map((t, idx) => `
            <div class="flex items-center justify-between gap-2 bg-neutral-50 px-3 py-2 rounded-xl border border-neutral-200">
              <span class="text-xs font-semibold">${esc(t.label)}</span>
              <input type="number" step="0.01" min="0.01" max="100" data-bind="tier:${esc(p.partnerCode)}:${idx}" value="${Number((t.rate * 100).toFixed(4))}" class="w-24 min-h-[36px] px-2 py-1 rounded-lg border border-neutral-300 bg-white text-right font-bold text-xs" />
            </div>
          `).join('')}
        </div>
      `;
    } else if (rule.type === 'PROGRESSIVE_SLAB') {
      rateEditorHtml = `
        <div class="space-y-2">
          <div class="text-xs font-bold text-neutral-600">ขั้นบันไดสะสม (Progressive Slab %)</div>
          ${rule.brackets.map((b, idx) => `
            <div class="flex items-center justify-between gap-2 bg-neutral-50 px-3 py-2 rounded-xl border border-neutral-200">
              <span class="text-xs font-semibold">${esc(b.label)}</span>
              <input type="number" step="0.01" min="0.01" max="100" data-bind="slab:${esc(p.partnerCode)}:${idx}" value="${Number((b.rate * 100).toFixed(4))}" class="w-24 min-h-[36px] px-2 py-1 rounded-lg border border-neutral-300 bg-white text-right font-bold text-xs" />
            </div>
          `).join('')}
        </div>
      `;
    } else if (rule.type === 'MATRIX_PRICE_GRADE') {
      rateEditorHtml = `
        <div class="space-y-2">
          <div class="text-xs font-bold text-neutral-600">ตาราง 2D (ราคา × เกรด GOLD / SILVER %)</div>
          ${rule.rows.map((r, rIdx) => `
            <div class="bg-neutral-50 px-3 py-2 rounded-xl border border-neutral-200 flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-semibold">${esc(r.label)}</span>
              <div class="flex items-center gap-2">
                ${rule.allowedGrades.map((g) => `
                  <label class="flex items-center gap-1 text-[11px]">
                    <span class="font-bold">${esc(g)}</span>
                    <input type="number" step="0.01" min="0.01" max="100" data-bind="grade:${esc(p.partnerCode)}:${rIdx}:${esc(g)}" value="${Number((r.ratesByGrade[g] * 100).toFixed(4))}" class="w-20 min-h-[34px] px-2 py-1 rounded-lg border border-neutral-300 bg-white text-right font-bold text-xs" />
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (rule.type === 'MATRIX_PRICE_METRIC') {
      rateEditorHtml = `
        <div class="space-y-2">
          <div class="text-xs font-bold text-neutral-600">ตาราง 2D (ราคา × สัดส่วน/ส่วนลด %)</div>
          ${rule.rows.map((r, rIdx) => `
            <div class="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
              <div class="text-xs font-bold text-neutral-800">${esc(r.label)}</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                ${r.columns.map((c, cIdx) => `
                  <label class="flex items-center justify-between gap-1 bg-white px-2 py-1.5 rounded-lg border border-neutral-200 text-[11px]">
                    <span>${esc(c.label)}</span>
                    <input type="number" step="0.01" min="0.01" max="100" data-bind="matrix:${esc(p.partnerCode)}:${rIdx}:${cIdx}" value="${Number((c.rate * 100).toFixed(4))}" class="w-16 px-1.5 py-1 rounded border border-neutral-300 text-right font-bold" />
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      rateEditorHtml = `<div class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">โหมด Case-by-Case Override (รอตัวเลขเรตมาตรฐาน)</div>`;
    }

    return `
      <section class="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2">
          <h2 class="text-sm font-extrabold text-neutral-900">${esc(p.displayName)}</h2>
          <span class="text-[11px] font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">${esc(p.taxMode)}</span>
        </div>
        ${rateEditorHtml}
        <div class="grid grid-cols-1 gap-2 pt-1">
          <label class="block">
            <span class="text-[11px] font-semibold text-neutral-500">ค่าโอน/ภาษี</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:transferFee" value="${esc(p.dealPolicies?.transferFee || '')}" class="mt-0.5 w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-200 text-xs" />
          </label>
          <label class="block">
            <span class="text-[11px] font-semibold text-neutral-500">เงื่อนไขคืนเงินจอง</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:refundPolicy" value="${esc(p.dealPolicies?.refundPolicy || '')}" class="mt-0.5 w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-200 text-xs" />
          </label>
          <label class="block">
            <span class="text-[11px] font-semibold text-neutral-500">การเบิกกุญแจ</span>
            <input type="text" data-policy="${esc(p.partnerCode)}:keyPickupSla" value="${esc(p.dealPolicies?.keyPickupSla || '')}" class="mt-0.5 w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-200 text-xs" />
          </label>
        </div>
      </section>
    `;
  }).join('');

  root.querySelectorAll('input[data-bind]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const [kind, pCode, a, b] = e.target.dataset.bind.split(':');
      const dec = Number(e.target.value) / 100;
      const p = draftRules.partners[pCode];
      if (!p) return;
      if (kind === 'flat') p.commissionRule.rate = dec;
      if (kind === 'tier') p.commissionRule.tiers[Number(a)].rate = dec;
      if (kind === 'slab') p.commissionRule.brackets[Number(a)].rate = dec;
      if (kind === 'grade') p.commissionRule.rows[Number(a)].ratesByGrade[b] = dec;
      if (kind === 'matrix') p.commissionRule.rows[Number(a)].columns[Number(b)].rate = dec;
      renderValidationBanner();
    });
  });

  root.querySelectorAll('input[data-policy]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const [pCode, field] = e.target.dataset.policy.split(':');
      if (draftRules.partners[pCode]?.dealPolicies) {
        draftRules.partners[pCode].dealPolicies[field] = e.target.value;
      }
      renderValidationBanner();
    });
  });

  renderValidationBanner();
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
    renderRateTable();
  } catch (err) {
    if (gateEl) {
      gateEl.classList.remove('hidden');
      const msg = gateEl.querySelector('#auth-gate-msg');
      if (msg) msg.textContent = `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้: ${err.message}`;
    }
  }

  document.getElementById('input-announcement')?.addEventListener('input', (e) => {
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
    if (statusEl) statusEl.textContent = 'กำลังบันทึกขึ้น Cloud R2...';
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
      if (statusEl) statusEl.textContent = `✅ บันทึกและประกาศใช้งานแล้ว (${data.updatedAt} โดย ${data.updatedBy})`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `❌ ${err.message}`;
    }
  });
}

init();
