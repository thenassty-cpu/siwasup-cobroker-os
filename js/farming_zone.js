(function (global) {
  'use strict';

  const API_BASE = 'https://siwasup-cobroker-os.onrender.com';
  const ZONES_MASTER_URL = 'data/zones_master.json';
  const PUBLIC_ZONES_CDN_URL = 'public_agent_zones.json';

  let _zonesMaster = null;
  let _publicAgentZones = null;
  let _loadingPromise = null;
  let _boostEnabled = true;

  function _getSessionToken() {
    try {
      if (typeof global._siwasupSafeStorage === 'function') {
        return global._siwasupSafeStorage('local', 'get', 'siwasup_session') || '';
      }
      return global.localStorage.getItem('siwasup_session') || '';
    } catch (e) {
      return '';
    }
  }

  function normalizeAdminName(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw
      .trim()
      .replace(/^(จังหวัด|จ\.|เขต|อำเภอ|อ\.|แขวง|ตำบล|ต\.)\s*/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^กทม\.?$/, 'กรุงเทพมหานคร');
  }

  function _parseLocationFallback(locStr) {
    if (!locStr || typeof locStr !== 'string') return { prov: '', dist: '' };
    const parts = locStr.split('•').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return {
        dist: normalizeAdminName(parts[0]),
        prov: normalizeAdminName(parts[parts.length - 1]),
      };
    }
    return { dist: '', prov: normalizeAdminName(parts[0] || '') };
  }

  function indexCatalogLocations(properties) {
    if (!Array.isArray(properties)) return;
    for (let i = 0; i < properties.length; i++) {
      const item = properties[i];
      if (!item || item._locIndexed) continue;
      let prov = normalizeAdminName(item.province_th || item.province || '');
      let dist = normalizeAdminName(item.district_th || item.district || '');
      if (!prov || !dist) {
        const fb = _parseLocationFallback(item.location);
        if (!prov) prov = fb.prov;
        if (!dist) dist = fb.dist;
      }
      const sub = normalizeAdminName(item.subdistrict_th || '');
      item._locProv = prov;
      item._locKey2 = (prov && dist) ? `${prov}|${dist}` : '';
      item._locKey3 = (prov && dist && sub) ? `${prov}|${dist}|${sub}` : '';
      item._locIndexed = true;
    }
  }

  function buildAgentZoneWeightMap(agentCode, publicAgentZones, zonesMaster) {
    const weightMap = new Map();
    const code = String(agentCode || '').trim().toUpperCase();
    if (!code || !publicAgentZones || !publicAgentZones.agents || !publicAgentZones.agents[code]) {
      return weightMap;
    }
    const entry = publicAgentZones.agents[code];
    const primaryId = entry.p || '';
    const secondaryIds = Array.isArray(entry.s) ? entry.s : [];
    const zonesDict = (zonesMaster && zonesMaster.zones) ? zonesMaster.zones : {};

    const applyZone = (zid, weight) => {
      const def = zonesDict[zid];
      if (!def) return;
      if (Array.isArray(def.match_keys)) {
        for (let i = 0; i < def.match_keys.length; i++) {
          weightMap.set(def.match_keys[i], weight);
        }
      }
      if (Array.isArray(def.match_provinces)) {
        for (let i = 0; i < def.match_provinces.length; i++) {
          weightMap.set('P:' + def.match_provinces[i], weight);
        }
      }
    };

    for (let i = 0; i < secondaryIds.length; i++) {
      applyZone(secondaryIds[i], 1);
    }
    if (primaryId) {
      applyZone(primaryId, 2);
    }
    return weightMap;
  }

  function prioritizeByFarmingZone(filteredItems, weightMap, isBoostModeActive) {
    if (!isBoostModeActive || !weightMap || weightMap.size === 0 || !Array.isArray(filteredItems) || filteredItems.length === 0) {
      return {
        items: filteredItems || [],
        matchedCount: 0,
        primaryCount: 0,
        secondaryCount: 0,
      };
    }

    indexCatalogLocations(filteredItems);

    const primaryBucket = [];
    const secondaryBucket = [];
    const otherBucket = [];

    for (let i = 0; i < filteredItems.length; i++) {
      const item = filteredItems[i];
      const w3 = item._locKey3 ? (weightMap.get(item._locKey3) || 0) : 0;
      const w2 = item._locKey2 ? (weightMap.get(item._locKey2) || 0) : 0;
      const wProv = item._locProv ? (weightMap.get('P:' + item._locProv) || 0) : 0;
      const weight = Math.max(w3, w2, wProv);

      if (weight === 2) {
        primaryBucket.push(item);
      } else if (weight === 1) {
        secondaryBucket.push(item);
      } else {
        otherBucket.push(item);
      }
    }

    return {
      items: primaryBucket.concat(secondaryBucket, otherBucket),
      matchedCount: primaryBucket.length + secondaryBucket.length,
      primaryCount: primaryBucket.length,
      secondaryCount: secondaryBucket.length,
    };
  }

  async function init(forceRefresh) {
    if (_loadingPromise && !forceRefresh) return _loadingPromise;
    _loadingPromise = (async () => {
      try {
        const masterResp = await fetch(ZONES_MASTER_URL, { cache: forceRefresh ? 'no-store' : 'default' });
        if (masterResp.ok) {
          _zonesMaster = await masterResp.json();
        }
      } catch (e) {}

      const bust = forceRefresh ? ('?t=' + Date.now()) : '';
      let loadedPublic = false;
      try {
        const r2Resp = await fetch(PUBLIC_ZONES_CDN_URL + bust, { cache: forceRefresh ? 'no-store' : 'default' });
        if (r2Resp.ok) {
          _publicAgentZones = await r2Resp.json();
          loadedPublic = true;
        }
      } catch (e) {}

      if (!loadedPublic) {
        try {
          const apiResp = await fetch(API_BASE + '/api/zones/public' + bust, { cache: forceRefresh ? 'no-store' : 'default' });
          if (apiResp.ok) {
            _publicAgentZones = await apiResp.json();
          }
        } catch (e) {}
      }
      return { zonesMaster: _zonesMaster, publicAgentZones: _publicAgentZones };
    })();
    return _loadingPromise;
  }

  function resolveActiveAgentCode() {
    try {
      const params = new URLSearchParams(global.location.search);
      const refParam = (params.get('ref') || '').trim().toUpperCase();
      if (refParam && refParam !== 'SW000') return refParam;
      const m = global._siwasupVerifiedMember;
      if (m && m.code && global.currentMode !== 'client') {
        return String(m.code).trim().toUpperCase();
      }
    } catch (e) {}
    return '';
  }

  function getAgentZoneSummaryText(agentCode) {
    const code = String(agentCode || '').trim().toUpperCase();
    const entry = _publicAgentZones && _publicAgentZones.agents && _publicAgentZones.agents[code];
    if (!entry || !entry.p || !_zonesMaster || !_zonesMaster.zones) return '';
    const pDef = _zonesMaster.zones[entry.p];
    if (!pDef) return '';
    const parts = [pDef.label_th];
    if (Array.isArray(entry.s) && entry.s.length > 0) {
      for (let i = 0; i < entry.s.length; i++) {
        const sDef = _zonesMaster.zones[entry.s[i]];
        if (sDef) parts.push(sDef.label_th);
      }
    }
    return parts.join(' • ');
  }

  function applyToFilteredList(filteredList) {
    const agentCode = resolveActiveAgentCode();
    if (!agentCode || !_zonesMaster || !_publicAgentZones) {
      return { items: filteredList, hasZones: false, matchedCount: 0, agentCode: '' };
    }
    const weightMap = buildAgentZoneWeightMap(agentCode, _publicAgentZones, _zonesMaster);
    if (weightMap.size === 0) {
      return { items: filteredList, hasZones: false, matchedCount: 0, agentCode };
    }
    const res = prioritizeByFarmingZone(filteredList, weightMap, _boostEnabled);
    return {
      items: res.items,
      hasZones: true,
      matchedCount: res.matchedCount,
      primaryCount: res.primaryCount,
      secondaryCount: res.secondaryCount,
      agentCode,
      zoneSummary: getAgentZoneSummaryText(agentCode),
    };
  }

  function renderToggleBanner(containerEl, boostInfo, onToggle) {
    if (!containerEl) return;
    containerEl.innerHTML = '';
    if (!boostInfo || !boostInfo.hasZones) {
      containerEl.classList.add('hidden');
      return;
    }
    containerEl.classList.remove('hidden');

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs mb-3';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2 min-w-0';
    left.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-amber-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

    const txtBox = document.createElement('div');
    txtBox.className = 'text-xs text-slate-700 truncate';
    const labelSpan = document.createElement('span');
    labelSpan.className = 'font-bold text-slate-900';
    labelSpan.textContent = _boostEnabled
      ? `แนะนำโซนถนัด (${boostInfo.matchedCount.toLocaleString()} หลัง): `
      : 'กำลังแสดงเรียงตามปกติ: ';
    const zoneSpan = document.createElement('span');
    zoneSpan.className = 'text-slate-600';
    zoneSpan.textContent = boostInfo.zoneSummary || '';
    txtBox.appendChild(labelSpan);
    txtBox.appendChild(zoneSpan);
    left.appendChild(txtBox);

    const btnGroup = document.createElement('div');
    btnGroup.className = 'inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200/60 shrink-0';

    const btnBoost = document.createElement('button');
    btnBoost.type = 'button';
    btnBoost.className = _boostEnabled
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-amber-300 shadow-2xs transition cursor-pointer'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer';
    btnBoost.textContent = 'แนะนำโซนถนัด';
    btnBoost.onclick = () => {
      if (_boostEnabled) return;
      _boostEnabled = true;
      if (typeof onToggle === 'function') onToggle(true);
    };

    const btnAll = document.createElement('button');
    btnAll.type = 'button';
    btnAll.className = !_boostEnabled
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-amber-300 shadow-2xs transition cursor-pointer'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer';
    btnAll.textContent = 'ดูทั้งหมด';
    btnAll.onclick = () => {
      if (!_boostEnabled) return;
      _boostEnabled = false;
      if (typeof onToggle === 'function') onToggle(false);
    };

    btnGroup.appendChild(btnBoost);
    btnGroup.appendChild(btnAll);
    wrap.appendChild(left);
    wrap.appendChild(btnGroup);
    containerEl.appendChild(wrap);
  }

  async function openModal(onSaved) {
    const sess = _getSessionToken();
    if (!sess) {
      alert('กรุณาเข้าสู่ระบบตัวแทนก่อนตั้งค่าโซนทำเลหลักครับ');
      return;
    }
    await init(false);
    const zonesDict = (_zonesMaster && _zonesMaster.zones) ? _zonesMaster.zones : {};
    const verified = global._siwasupVerifiedMember || {};
    const fp = verified.farming_profile || {};
    let selectedPrimary = fp.primary_zone_id || '';
    let selectedSecondary = Array.isArray(fp.secondary_zone_ids) ? fp.secondary_zone_ids.slice(0, 2) : [];

    const existing = document.getElementById('farming-zone-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'farming-zone-modal';
    overlay.className = 'fixed inset-0 z-[10050] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';

    const card = document.createElement('div');
    card.className = 'bg-white w-full max-w-xl rounded-2xl border border-slate-200/80 shadow-xl overflow-hidden flex flex-col max-h-[88vh]';

    const header = document.createElement('div');
    header.className = 'px-5 py-4 border-b border-slate-100 flex items-center justify-between';
    header.innerHTML = `
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-900">ตั้งค่าโซนทำเลหลัก (Primary Farming Zone)</h3>
          <p class="text-[11px] text-slate-500">เลือก 1 โซนหลัก + สูงสุด 2 โซนรอง เพื่อดันทรัพย์โซนถนัดขึ้นด้านบน (ยังค้นหาได้ทั่วประเทศ)</p>
        </div>
      </div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer';
    closeBtn.textContent = '✕';
    closeBtn.onclick = () => overlay.remove();
    header.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'p-4 sm:p-5 overflow-y-auto space-y-4 text-xs';

    const statusBox = document.createElement('div');
    statusBox.className = 'p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1';

    const renderStatus = () => {
      statusBox.innerHTML = '';
      const pLine = document.createElement('div');
      pLine.className = 'text-slate-700';
      const pStrong = document.createElement('span');
      pStrong.className = 'font-bold text-slate-900';
      pStrong.textContent = 'โซนหลัก: ';
      const pVal = document.createElement('span');
      pVal.textContent = selectedPrimary && zonesDict[selectedPrimary] ? zonesDict[selectedPrimary].label_th : 'ทุกพื้นที่ / ทั่วประเทศ (ยังไม่ระบุ)';
      pLine.appendChild(pStrong);
      pLine.appendChild(pVal);

      const sLine = document.createElement('div');
      sLine.className = 'text-slate-600';
      const sStrong = document.createElement('span');
      sStrong.className = 'font-bold text-slate-800';
      sStrong.textContent = `โซนรอง (${selectedSecondary.length}/2): `;
      const sVal = document.createElement('span');
      sVal.textContent = selectedSecondary.length > 0
        ? selectedSecondary.map(z => (zonesDict[z] ? zonesDict[z].label_th : z)).join(', ')
        : '-';
      sLine.appendChild(sStrong);
      sLine.appendChild(sVal);

      statusBox.appendChild(pLine);
      statusBox.appendChild(sLine);
    };
    renderStatus();
    body.appendChild(statusBox);

    const grouped = {};
    Object.values(zonesDict).forEach(z => {
      const reg = z.region_th || 'อื่นๆ';
      if (!grouped[reg]) grouped[reg] = [];
      grouped[reg].push(z);
    });

    const listWrap = document.createElement('div');
    listWrap.className = 'space-y-4';

    const refreshRows = () => {
      listWrap.innerHTML = '';
      Object.entries(grouped).forEach(([region, items]) => {
        const sec = document.createElement('div');
        sec.className = 'space-y-1.5';
        const regTitle = document.createElement('div');
        regTitle.className = 'text-[11px] font-bold text-slate-500 uppercase tracking-wide px-1';
        regTitle.textContent = region;
        sec.appendChild(regTitle);

        items.forEach(z => {
          const isP = selectedPrimary === z.zone_id;
          const isS = selectedSecondary.includes(z.zone_id);
          const row = document.createElement('div');
          row.className = `flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border transition ${
            isP ? 'bg-amber-50/70 border-amber-300' : (isS ? 'bg-slate-50 border-slate-300' : 'bg-white border-slate-200/80')
          }`;

          const lbl = document.createElement('span');
          lbl.className = 'font-medium text-slate-800';
          lbl.textContent = z.label_th;

          const acts = document.createElement('div');
          acts.className = 'flex items-center gap-1.5 shrink-0';

          const btnP = document.createElement('button');
          btnP.type = 'button';
          btnP.className = isP
            ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-amber-300 cursor-pointer'
            : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer';
          btnP.textContent = isP ? '★ โซนหลัก' : 'ตั้งเป็นหลัก';
          btnP.onclick = () => {
            if (selectedPrimary === z.zone_id) {
              selectedPrimary = '';
              selectedSecondary = [];
            } else {
              selectedPrimary = z.zone_id;
              selectedSecondary = selectedSecondary.filter(id => id !== z.zone_id);
            }
            renderStatus();
            refreshRows();
          };

          const btnS = document.createElement('button');
          btnS.type = 'button';
          btnS.disabled = isP || !selectedPrimary;
          btnS.className = isS
            ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white cursor-pointer'
            : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer';
          btnS.textContent = isS ? '✓ โซนรอง' : '+ โซนรอง';
          btnS.onclick = () => {
            if (!selectedPrimary || isP) return;
            if (isS) {
              selectedSecondary = selectedSecondary.filter(id => id !== z.zone_id);
            } else {
              if (selectedSecondary.length >= 2) {
                alert('เลือกโซนรองได้สูงสุด 2 โซนครับ');
                return;
              }
              selectedSecondary.push(z.zone_id);
            }
            renderStatus();
            refreshRows();
          };

          acts.appendChild(btnP);
          acts.appendChild(btnS);
          row.appendChild(lbl);
          row.appendChild(acts);
          sec.appendChild(row);
        });
        listWrap.appendChild(sec);
      });
    };
    refreshRows();
    body.appendChild(listWrap);

    const footer = document.createElement('div');
    footer.className = 'px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer';
    resetBtn.textContent = 'รีเซ็ตเป็นทั่วประเทศ';
    resetBtn.onclick = () => {
      selectedPrimary = '';
      selectedSecondary = [];
      renderStatus();
      refreshRows();
    };

    const rightBtns = document.createElement('div');
    rightBtns.className = 'flex items-center gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer';
    cancelBtn.textContent = 'ยกเลิก';
    cancelBtn.onclick = () => overlay.remove();

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-amber-300 hover:bg-slate-800 cursor-pointer';
    saveBtn.textContent = 'บันทึกโซนถนัด';
    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      saveBtn.textContent = 'กำลังบันทึก...';
      try {
        const resp = await fetch(API_BASE + '/api/v1/me/farming-zones', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sess,
          },
          body: JSON.stringify({
            primary_zone_id: selectedPrimary || null,
            secondary_zone_ids: selectedPrimary ? selectedSecondary : [],
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          alert(data.error || 'บันทึกไม่สำเร็จ');
          saveBtn.disabled = false;
          saveBtn.textContent = 'บันทึกโซนถนัด';
          return;
        }
        if (global._siwasupVerifiedMember && data.member) {
          Object.assign(global._siwasupVerifiedMember, data.member);
        }
        const code = (data.data && data.data.agent_code) || resolveActiveAgentCode();
        if (code) {
          if (!_publicAgentZones) _publicAgentZones = { agents: {} };
          if (!_publicAgentZones.agents) _publicAgentZones.agents = {};
          if (selectedPrimary) {
            _publicAgentZones.agents[code] = { p: selectedPrimary, s: selectedSecondary.slice(0, 2) };
          } else {
            delete _publicAgentZones.agents[code];
          }
        }
        _boostEnabled = true;
        overlay.remove();
        if (typeof onSaved === 'function') onSaved(data);
      } catch (err) {
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + err.message);
        saveBtn.disabled = false;
        saveBtn.textContent = 'บันทึกโซนถนัด';
      }
    };

    rightBtns.appendChild(cancelBtn);
    rightBtns.appendChild(saveBtn);
    footer.appendChild(resetBtn);
    footer.appendChild(rightBtns);

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(footer);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  global.SiwasupFarmingZone = {
    init,
    normalizeAdminName,
    indexCatalogLocations,
    buildAgentZoneWeightMap,
    prioritizeByFarmingZone,
    applyToFilteredList,
    renderToggleBanner,
    openModal,
    isBoostEnabled: () => _boostEnabled,
  };
})(window);
