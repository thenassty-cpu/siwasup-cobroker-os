/**
 * Siwasup Co-Broker OS - Progressive Hybrid Saved Cart (js/saved_cart.js)
 * Unified Favorites, Rating (1-3), Multi-Color Tags, Price-Drop & Sold Guard,
 * Persistent Bundle Cart (#bundle-modal) & JS-Injected Bottom Sheet Drawer (#saved-drawer).
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'siwasup_saved_v2';
  const LEGACY_FAV_KEY = 'siwasup_favorites';
  const LEGACY_BACKUP_KEY = 'siwasup_favorites_backup_v1';
  const MAX_FLEX_ITEMS = 10;
  const MAX_NOTE_LENGTH = 120;
  const VALID_COLORS = ['red', 'amber', 'emerald', 'blue'];

  const DEFAULT_COLOR_LABELS = {
    red: 'เคสด่วนนัดชม',
    amber: 'รอเช็กวงเงิน',
    emerald: 'พร้อมโอน/ต่อรอง',
    blue: 'ตัวเลือกสำรอง'
  };

  const COLOR_THEME = {
    red: {
      dot: 'bg-rose-500',
      ring: 'ring-rose-500',
      chipActive: 'bg-rose-500 text-white border-rose-500',
      chipIdle: 'bg-rose-50 text-rose-700 border-rose-200'
    },
    amber: {
      dot: 'bg-amber-400',
      ring: 'ring-amber-400',
      chipActive: 'bg-amber-500 text-white border-amber-500',
      chipIdle: 'bg-amber-50 text-amber-800 border-amber-200'
    },
    emerald: {
      dot: 'bg-emerald-500',
      ring: 'ring-emerald-500',
      chipActive: 'bg-emerald-600 text-white border-emerald-600',
      chipIdle: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    },
    blue: {
      dot: 'bg-sky-500',
      ring: 'ring-sky-500',
      chipActive: 'bg-sky-600 text-white border-sky-600',
      chipIdle: 'bg-sky-50 text-sky-700 border-sky-200'
    }
  };

  function safeReadJSON(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.warn(`[CartStore] Read error on "${key}":`, err);
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn(`[CartStore] Write error on "${key}" (RAM fallback):`, err);
      return false;
    }
  }

  function normalizeId(id) {
    return String(id ?? '').trim();
  }

  function clampRating(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 1;
    return Math.min(3, Math.max(1, Math.round(num)));
  }

  function getPropsList() {
    if (typeof window.allProperties !== 'undefined' && Array.isArray(window.allProperties)) {
      return window.allProperties;
    }
    if (typeof allProperties !== 'undefined' && Array.isArray(allProperties)) {
      return allProperties;
    }
    return [];
  }

  function findPropertyById(propId) {
    const id = normalizeId(propId);
    if (!id) return null;
    return getPropsList().find(p => normalizeId(p.id) === id) || null;
  }

  function extractPrice(prop) {
    if (!prop) return null;
    const raw = prop.price_num ?? prop.price ?? prop.salePrice ?? prop.netPrice ?? null;
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
    const str = String(raw).trim();
    const cleaned = str.replace(/,/g, '').match(/[\d.]+/);
    if (!cleaned) return null;
    let num = Number(cleaned[0]);
    if (!Number.isFinite(num) || num <= 0) return null;
    if (str.includes('ล้าน') && num < 1000) num = Math.round(num * 1_000_000);
    return num;
  }

  function isPropertySold(prop) {
    if (!prop) return false;
    if (prop.is_image_soldout === true || prop.isSold === true) return true;
    const st = String(prop.status || '').toLowerCase();
    return st === 'sold_archive' || st === 'auction_hidden' || st === 'transferred' || st === 'sold' || st === 'closed';
  }

  function isAgentMode() {
    if (typeof window.isWhiteLabelMode === 'function' && window.isWhiteLabelMode()) return false;
    const mode = (typeof window.currentMode === 'string') ? window.currentMode.toLowerCase() : 'client';
    return mode === 'owner' || mode === 'employee' || mode === 'free_agent' || mode === 'admin' || mode === 'agent';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cssEscapeSafe(val) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(val);
    return String(val).replace(/["\\]/g, '\\$&');
  }

  // ===========================================================================
  // CartStore
  // ===========================================================================
  const CartStore = (() => {
    const listeners = new Set();

    function createEmptyState() {
      return {
        version: 2,
        items: {},
        colorLabels: { ...DEFAULT_COLOR_LABELS },
        selectedBundleIds: []
      };
    }

    function sanitizeLoadedState(rawState) {
      const base = createEmptyState();
      if (!rawState || typeof rawState !== 'object') return base;

      if (rawState.items && typeof rawState.items === 'object' && !Array.isArray(rawState.items)) {
        Object.entries(rawState.items).forEach(([rawKey, val]) => {
          const id = normalizeId(val?.id || rawKey);
          if (!id || !val || typeof val !== 'object') return;
          base.items[id] = {
            id,
            rating: clampRating(val.rating ?? 1),
            colors: Array.isArray(val.colors)
              ? [...new Set(val.colors.filter(c => VALID_COLORS.includes(c)))]
              : [],
            note: String(val.note || '').slice(0, MAX_NOTE_LENGTH),
            savedPrice: Number.isFinite(Number(val.savedPrice)) && Number(val.savedPrice) > 0
              ? Number(val.savedPrice)
              : null,
            addedAt: Number(val.addedAt) || Date.now(),
            updatedAt: Number(val.updatedAt) || Date.now(),
            lastSentAt: Number(val.lastSentAt) || null
          };
        });
      }

      if (rawState.colorLabels && typeof rawState.colorLabels === 'object') {
        VALID_COLORS.forEach(c => {
          const customName = String(rawState.colorLabels[c] || '').trim();
          if (customName) base.colorLabels[c] = customName.slice(0, 40);
        });
      }

      if (Array.isArray(rawState.selectedBundleIds)) {
        base.selectedBundleIds = [...new Set(rawState.selectedBundleIds.map(normalizeId).filter(Boolean))];
      }

      return base;
    }

    function loadAndMigrateState() {
      const existingV2 = safeReadJSON(STORAGE_KEY, null);
      if (existingV2 && existingV2.version === 2) {
        return sanitizeLoadedState(existingV2);
      }

      const migrated = createEmptyState();
      const legacyRaw = safeReadJSON(LEGACY_FAV_KEY, []);

      if (Array.isArray(legacyRaw) && legacyRaw.length > 0) {
        safeWriteJSON(LEGACY_BACKUP_KEY, legacyRaw);
        const now = Date.now();
        legacyRaw.forEach((rawItem, idx) => {
          const id = normalizeId(typeof rawItem === 'object' ? rawItem?.id : rawItem);
          if (!id) return;
          const prop = findPropertyById(id);
          migrated.items[id] = {
            id,
            rating: 1,
            colors: [],
            note: '',
            savedPrice: extractPrice(prop),
            addedAt: now - idx,
            updatedAt: now - idx,
            lastSentAt: null
          };
        });
      }

      safeWriteJSON(STORAGE_KEY, migrated);
      return migrated;
    }

    let state = loadAndMigrateState();

    function syncLegacyGlobals() {
      const savedIds = Object.keys(state.items);
      if (typeof window !== 'undefined') {
        if (window.savedFavorites instanceof Set) {
          window.savedFavorites.clear();
          savedIds.forEach(id => window.savedFavorites.add(id));
        } else {
          window.savedFavorites = new Set(savedIds);
        }

        if (window.selectedBundleIds instanceof Set) {
          window.selectedBundleIds.clear();
          state.selectedBundleIds.forEach(id => window.selectedBundleIds.add(id));
        } else {
          window.selectedBundleIds = new Set(state.selectedBundleIds);
        }
      }
      safeWriteJSON(LEGACY_FAV_KEY, savedIds);
    }

    function patchSingleCardHeartDOM(propId) {
      if (typeof document === 'undefined') return;
      const id = normalizeId(propId);
      const item = state.items[id] || null;
      const isSaved = Boolean(item);
      const rating = item ? item.rating : 0;

      document.querySelectorAll(`[data-fav-btn="${cssEscapeSafe(id)}"]`).forEach(btn => {
        btn.classList.toggle('is-saved', isSaved);
        btn.classList.toggle('bg-rose-600', isSaved);
        btn.classList.toggle('text-white', isSaved);
        btn.classList.toggle('border', isSaved);
        btn.classList.toggle('border-rose-400', isSaved);
        btn.classList.toggle('capsule-bokeh', !isSaved);
        btn.setAttribute('aria-pressed', String(isSaved));
        btn.dataset.rating = String(rating);

        const svg = btn.querySelector('svg');
        if (svg) {
          svg.classList.toggle('fill-white', isSaved);
          svg.classList.toggle('stroke-none', isSaved);
        }

        const badgeEl = btn.querySelector('[data-fav-rating-badge]');
        if (badgeEl) {
          badgeEl.textContent = rating > 1 ? String(rating) : '';
          badgeEl.classList.toggle('hidden', rating <= 1);
        }
      });
    }

    function updateBottomBarsUI() {
      if (typeof document === 'undefined') return;
      const savedCount = Object.keys(state.items).length;
      const bundleCount = state.selectedBundleIds.length;

      document.querySelectorAll('[data-saved-count]').forEach(el => {
        el.textContent = String(savedCount);
      });

      document.querySelectorAll('[data-bundle-count], #bundle-count').forEach(el => {
        el.textContent = String(bundleCount);
      });

      const showBundle = bundleCount > 0 && isAgentMode();
      const bundleBar = document.getElementById('bundle-bar');
      if (bundleBar) {
        bundleBar.classList.toggle('hidden', !showBundle);
        bundleBar.classList.toggle('flex', showBundle);
      }
      document.body.classList.toggle('has-bundle-bar', showBundle);
      const mBundleBtn = document.getElementById('mobile-header-bundle-btn');
      if (mBundleBtn) {
        mBundleBtn.classList.toggle('hidden', !showBundle);
        mBundleBtn.classList.toggle('flex', showBundle);
      }

      const fab = document.getElementById('saved-floating-fab');
      if (fab) {
        const showFab = isAgentMode() && savedCount > 0 && bundleCount === 0;
        fab.classList.toggle('hidden', !showFab);
      }
    }

    function getPublicSnapshot() {
      return {
        savedCount: Object.keys(state.items).length,
        bundleCount: state.selectedBundleIds.length,
        colorLabels: { ...state.colorLabels },
        selectedBundleIds: [...state.selectedBundleIds]
      };
    }

    function persist(reason = 'update', targetId = null) {
      safeWriteJSON(STORAGE_KEY, state);
      syncLegacyGlobals();
      updateBottomBarsUI();

      const snapshot = getPublicSnapshot();
      listeners.forEach(fn => {
        try {
          fn(snapshot, { reason, targetId });
        } catch (err) {
          console.error('[CartStore] Listener error:', err);
        }
      });
    }

    syncLegacyGlobals();

    return {
      VALID_COLORS,
      MAX_FLEX_ITEMS,

      has(propId) {
        return Boolean(state.items[normalizeId(propId)]);
      },

      getItem(propId) {
        const item = state.items[normalizeId(propId)];
        return item ? { ...item, colors: [...item.colors] } : null;
      },

      getItemsMap() {
        return JSON.parse(JSON.stringify(state.items));
      },

      getSavedCount() {
        return Object.keys(state.items).length;
      },

      getColorLabels() {
        return { ...state.colorLabels };
      },

      setColorLabel(colorKey, newLabel) {
        if (!VALID_COLORS.includes(colorKey)) return false;
        const trimmed = String(newLabel || '').trim().slice(0, 40);
        state.colorLabels[colorKey] = trimmed || DEFAULT_COLOR_LABELS[colorKey];
        persist('color-label', colorKey);
        return true;
      },

      toggle(propId, explicitPrice = null) {
        const id = normalizeId(propId);
        if (!id) return false;

        let added = false;
        if (state.items[id]) {
          delete state.items[id];
          state.selectedBundleIds = state.selectedBundleIds.filter(bid => bid !== id);
        } else {
          const prop = findPropertyById(id);
          const price = explicitPrice ?? extractPrice(prop);
          const now = Date.now();
          state.items[id] = {
            id,
            rating: 1,
            colors: [],
            note: '',
            savedPrice: Number.isFinite(Number(price)) && Number(price) > 0 ? Number(price) : null,
            addedAt: now,
            updatedAt: now,
            lastSentAt: null
          };
          added = true;
        }

        patchSingleCardHeartDOM(id);
        persist(added ? 'add' : 'remove', id);
        return added;
      },

      setRating(propId, rating, explicitPrice = null) {
        const id = normalizeId(propId);
        if (!id) return null;

        const nextRating = clampRating(rating);
        const now = Date.now();

        if (!state.items[id]) {
          const prop = findPropertyById(id);
          state.items[id] = {
            id,
            rating: nextRating,
            colors: [],
            note: '',
            savedPrice: explicitPrice ?? extractPrice(prop),
            addedAt: now,
            updatedAt: now,
            lastSentAt: null
          };
        } else {
          state.items[id].rating = nextRating;
          state.items[id].updatedAt = now;
        }

        patchSingleCardHeartDOM(id);
        persist('rating', id);
        return this.getItem(id);
      },

      toggleColor(propId, colorKey) {
        const id = normalizeId(propId);
        if (!id || !VALID_COLORS.includes(colorKey) || !state.items[id]) return null;

        const colors = state.items[id].colors;
        const idx = colors.indexOf(colorKey);
        if (idx > -1) colors.splice(idx, 1);
        else colors.push(colorKey);

        state.items[id].updatedAt = Date.now();
        persist('color', id);
        return [...colors];
      },

      setNote(propId, noteText) {
        const id = normalizeId(propId);
        if (!id || !state.items[id]) return false;

        state.items[id].note = String(noteText || '').trim().slice(0, MAX_NOTE_LENGTH);
        state.items[id].updatedAt = Date.now();
        persist('note', id);
        return true;
      },

      remove(propId) {
        const id = normalizeId(propId);
        if (!state.items[id]) return false;
        delete state.items[id];
        state.selectedBundleIds = state.selectedBundleIds.filter(bid => bid !== id);
        patchSingleCardHeartDOM(id);
        persist('remove', id);
        return true;
      },

      queryEnrichedItems(filters = {}) {
        const {
          minRating = 1,
          exactRating = null,
          color = null,
          onlyPriceDrop = false,
          excludeSold = false
        } = filters;

        const propMap = new Map(getPropsList().map(p => [normalizeId(p.id), p]));
        let backfilledPrice = false;

        const results = Object.values(state.items).map(saved => {
          const prop = propMap.get(saved.id) || null;
          const currentPrice = extractPrice(prop);

          if (saved.savedPrice === null && currentPrice !== null) {
            saved.savedPrice = currentPrice;
            backfilledPrice = true;
          }

          const isSold = isPropertySold(prop);
          const priceDiff = (saved.savedPrice !== null && currentPrice !== null)
            ? currentPrice - saved.savedPrice
            : 0;
          const isPriceDropped = priceDiff < 0;

          return {
            ...saved,
            colors: [...saved.colors],
            property: prop,
            currentPrice,
            isSold,
            isPriceDropped,
            priceDropAmount: isPriceDropped ? Math.abs(priceDiff) : 0
          };
        });

        if (backfilledPrice) safeWriteJSON(STORAGE_KEY, state);

        return results
          .filter(item => {
            if (exactRating !== null && item.rating !== exactRating) return false;
            if (item.rating < minRating) return false;
            if (color && !item.colors.includes(color)) return false;
            if (onlyPriceDrop && !item.isPriceDropped) return false;
            if (excludeSold && item.isSold) return false;
            return true;
          })
          .sort((a, b) => {
            if (a.isSold !== b.isSold) return a.isSold ? 1 : -1;
            if (b.rating !== a.rating) return b.rating - a.rating;
            return b.updatedAt - a.updatedAt;
          });
      },

      getBundleIds() {
        return [...state.selectedBundleIds];
      },

      getOrderedBundleProperties() {
        const propMap = new Map(getPropsList().map(p => [normalizeId(p.id), p]));
        return state.selectedBundleIds.map(id => propMap.get(id)).filter(Boolean);
      },

      toggleBundleId(propId) {
        const id = normalizeId(propId);
        if (!id) return false;
        const idx = state.selectedBundleIds.indexOf(id);
        if (idx > -1) state.selectedBundleIds.splice(idx, 1);
        else state.selectedBundleIds.push(id);
        persist('bundle-toggle', id);
        return idx === -1;
      },

      saveBundleIds(orderedIds) {
        if (!Array.isArray(orderedIds)) return;
        state.selectedBundleIds = [...new Set(orderedIds.map(normalizeId).filter(Boolean))];
        persist('bundle-set');
      },

      transferFilteredToBundle(filters = {}, maxItems = MAX_FLEX_ITEMS) {
        if (!isAgentMode()) return { addedIds: [], newlyAddedCount: 0, totalBundleCount: 0, skippedSoldCount: 0, truncatedCount: 0 };
        const allMatched = this.queryEnrichedItems({ ...filters, excludeSold: false });
        const available = allMatched.filter(item => !item.isSold && item.property !== null);
        const skippedSoldCount = allMatched.length - available.length;

        const propMap = new Map(getPropsList().map(p => [normalizeId(p.id), p]));
        const existingValid = state.selectedBundleIds.filter(id => {
          const p = propMap.get(id);
          return p && !isPropertySold(p);
        });
        const existingSet = new Set(existingValid);
        const newlyAddedIds = available.map(i => i.id).filter(id => !existingSet.has(id));
        const merged = [...existingValid, ...newlyAddedIds];

        // Sort merged list by rating (3 -> 2 -> 1 -> 0 for non-favorited) while keeping order
        merged.sort((a, b) => {
          const ra = state.items[a]?.rating || 0;
          const rb = state.items[b]?.rating || 0;
          return rb - ra;
        });

        const selected = merged.slice(0, maxItems);
        const truncatedCount = Math.max(0, merged.length - selected.length);

        state.selectedBundleIds = selected;

        if (filters.color && typeof document !== 'undefined') {
          const clientInput = document.getElementById('bundle-client-name');
          const label = state.colorLabels[filters.color];
          if (clientInput && !clientInput.value.trim() && label && label !== DEFAULT_COLOR_LABELS[filters.color]) {
            clientInput.value = label;
          }
        }

        persist('bundle-transfer');
        return {
          addedIds: selected,
          newlyAddedCount: newlyAddedIds.length,
          totalBundleCount: selected.length,
          skippedSoldCount,
          truncatedCount
        };
      },

      markBundleSentAndClear() {
        const now = Date.now();
        state.selectedBundleIds.forEach(id => {
          if (state.items[id]) state.items[id].lastSentAt = now;
        });
        state.selectedBundleIds = [];
        persist('bundle-sent-clear');
      },

      exportShortlistUrl(baseUrl = window.location.href) {
        const url = new URL(baseUrl);
        ['id', 'property', 'prop', 'src', 'q', 'cat', 'type', 'budget', 'province', 'ids'].forEach((k) => {
          url.searchParams.delete(k);
        });
        url.hash = '';
        url.searchParams.set('view', 'client');
        if (!url.searchParams.get('ref')) {
          const myRef = (typeof window.resolveVerifiedMemberRef === 'function' ? window.resolveVerifiedMemberRef(window._siwasupVerifiedMember) : '') || (typeof localStorage !== 'undefined' ? localStorage.getItem('siwasup_my_agent_ref') : '') || '';
          if (myRef) url.searchParams.set('ref', myRef);
        }
        const maskId = (raw) => (typeof window.maskClientPropCode === 'function' ? window.maskClientPropCode(raw) : raw);
        const enriched = this.queryEnrichedItems({ excludeSold: true });
        const maskedIds = enriched.map(item => maskId(item.id)).filter(Boolean);
        const encoded = enriched.map(item => `${maskId(item.id)}.${item.rating}`).join(',');
        if (maskedIds.length > 0) url.searchParams.set('ids', maskedIds.join(','));
        if (encoded) url.searchParams.set('shortlist', encoded);
        else url.searchParams.delete('shortlist');
        return url.toString();
      },

      importShortlistFromUrl(searchString = window.location.search) {
        const params = new URLSearchParams(searchString);
        const raw = params.get('shortlist');
        if (!raw) return 0;

        let imported = 0;
        const now = Date.now();
        raw.split(',').forEach((token, idx) => {
          const [rawId, rawRate] = token.split('.');
          let id = normalizeId(rawId);
          if (!id) return;
          if (!findPropertyById(id) && typeof window.maskClientPropCode === 'function') {
            const upperId = id.toUpperCase();
            const matched = getAllProperties().find(p => String(window.maskClientPropCode(p.id) || '').toUpperCase() === upperId);
            if (matched) id = normalizeId(matched.id);
          }
          const rating = clampRating(rawRate || 1);
          const existing = state.items[id];

          if (!existing) {
            const prop = findPropertyById(id);
            state.items[id] = {
              id,
              rating,
              colors: [],
              note: '',
              savedPrice: extractPrice(prop),
              addedAt: now - idx,
              updatedAt: now - idx,
              lastSentAt: null
            };
            imported++;
          } else if (rating > existing.rating) {
            existing.rating = rating;
            imported++;
          }
        });

        if (imported > 0) persist('import-url');
        return imported;
      },

      refreshUI() {
        syncLegacyGlobals();
        Object.keys(state.items).forEach(patchSingleCardHeartDOM);
        updateBottomBarsUI();
      },

      subscribe(callback) {
        if (typeof callback !== 'function') return () => {};
        listeners.add(callback);
        return () => listeners.delete(callback);
      }
    };
  })();

  // ===========================================================================
  // SavedDrawerUI (JS-Injected Drawer + Micro-Toast + Floating Agent Pill)
  // ===========================================================================
  const SavedDrawerUI = (() => {
    let isOpen = false;
    let showColorEditor = false;
    let editingNotePropId = null;
    const pendingRemoveSet = new Set();
    let toastTimer = null;
    let lastToastPropId = null;

    function clearPendingRemove() {
      pendingRemoveSet.clear();
    }

    let activeFilter = {
      preset: 'all',
      color: null
    };

    function injectDOM() {
      if (typeof document === 'undefined' || !document.body) return;
      if (!document.getElementById('saved-micro-toast')) {
        const toastHtml = `
          <div id="saved-micro-toast"
               class="pointer-events-none fixed inset-x-3 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] z-[92] flex justify-center opacity-0 translate-y-2 transition-all duration-200">
            <div class="pointer-events-auto flex items-center gap-1.5 rounded-full bg-slate-900/95 px-3 py-2 text-xs text-white shadow-xl border border-white/15 backdrop-blur-md">
              <span class="pl-0.5">บันทึกแล้ว</span>
              <button type="button" id="toast-btn-pick-2"
                      class="rounded-full bg-rose-500/80 hover:bg-rose-500 px-2 py-0.5 font-semibold text-white active:scale-95 cursor-pointer">
                2❤️
              </button>
              <button type="button" id="toast-btn-top-pick"
                      class="rounded-full bg-rose-600 hover:bg-rose-500 px-2.5 py-0.5 font-bold text-white active:scale-95 cursor-pointer">
                3❤️
              </button>
              <button type="button" id="toast-btn-open-drawer"
                      class="pl-0.5 font-semibold text-sky-300 underline underline-offset-2 cursor-pointer">
                เปิดตะกร้า
              </button>
            </div>
          </div>`;
        document.body.insertAdjacentHTML('beforeend', toastHtml);
      }

      if (!document.getElementById('saved-floating-fab')) {
        const fabHtml = `
          <button type="button" id="saved-floating-fab" onclick="openSavedDrawer()"
                  class="hidden fixed bottom-[76px] right-4 sm:right-6 z-30 inline-flex items-center gap-1.5 rounded-full bg-neutral-950/90 hover:bg-neutral-900 text-white border border-[#C2A460]/60 px-3.5 py-2.5 text-xs font-bold shadow-xl backdrop-blur-md active:scale-95 transition-all cursor-pointer">
            <svg class="w-3.5 h-3.5 text-rose-500 fill-rose-500" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            <span>ตะกร้า</span>
            <span data-saved-count class="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">0</span>
          </button>`;
        document.body.insertAdjacentHTML('beforeend', fabHtml);
      }

      if (!document.getElementById('saved-drawer')) {
        const drawerHtml = `
          <div id="saved-drawer" class="fixed inset-0 z-[95] hidden" role="dialog" aria-modal="true" aria-labelledby="saved-drawer-title">
            <div id="saved-drawer-backdrop" class="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px] opacity-0 transition-opacity duration-200"></div>
            <div id="saved-drawer-panel"
                 class="absolute inset-x-0 bottom-0 mx-auto max-w-xl flex max-h-[88dvh] translate-y-full flex-col rounded-t-2xl bg-slate-50 shadow-2xl transition-transform duration-200 ease-out">
              <div class="shrink-0 rounded-t-2xl border-b border-slate-200 bg-white px-3.5 pt-2.5 pb-2.5">
                <div class="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300"></div>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <h2 id="saved-drawer-title" class="text-base font-bold text-slate-900">ตะกร้าบ้านที่คัดไว้</h2>
                    <span id="saved-drawer-total-badge" class="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-600">0</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-drawer-action="toggle-color-editor" id="btn-toggle-color-editor"
                            class="hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer">
                      <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 20h9M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                      <span>แก้ชื่อสี</span>
                    </button>
                    <button type="button" data-drawer-action="close"
                            class="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                            aria-label="ปิดหน้าต่างตะกร้า">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                  </div>
                </div>
                <div id="saved-drawer-filters" class="mt-2.5 flex flex-wrap items-center gap-1.5"></div>
                <div id="saved-color-editor" class="mt-2.5 hidden rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <div class="mb-1.5 flex items-center justify-between">
                    <span class="text-[11px] font-semibold text-slate-700">ตั้งชื่อป้ายสีแยกเคสลูกค้า / สถานะ</span>
                    <span class="text-[10px] text-slate-400">บันทึกอัตโนมัติ</span>
                  </div>
                  <div id="saved-color-editor-inputs" class="grid grid-cols-2 gap-1.5"></div>
                </div>
              </div>
              <div id="saved-drawer-list" class="flex-1 space-y-2 overflow-y-auto overscroll-contain p-3"></div>
              <div id="saved-drawer-footer" class="shrink-0 border-t border-slate-200 bg-white px-3.5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"></div>
            </div>
          </div>`;
        document.body.insertAdjacentHTML('beforeend', drawerHtml);
      }
    }

    function formatPriceShort(num) {
      const val = Number(num);
      if (!Number.isFinite(val) || val <= 0) return 'สอบถามราคา';
      if (val >= 1_000_000) {
        const mb = (val / 1_000_000).toFixed(2).replace(/\.?0+$/, '');
        return `${mb} ลบ.`;
      }
      return `${val.toLocaleString('th-TH')} บ.`;
    }

    function formatLastSent(ts) {
      if (!ts) return '';
      const d = new Date(ts);
      const now = new Date();
      const timeStr = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      if (d.toDateString() === now.toDateString()) return `ส่งล่าสุด วันนี้ ${timeStr}`;
      const dateStr = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
      return `ส่งล่าสุด ${dateStr} ${timeStr}`;
    }

    function extractDisplayFields(enrichedItem) {
      const p = enrichedItem.property || {};
      const id = enrichedItem.id;
      const title = p.title || p.name || p.projectName || `รหัสทรัพย์ ${id}`;
      const code = (!isAgentMode() && typeof window.maskClientPropCode === 'function')
        ? window.maskClientPropCode(p.code || id)
        : (p.code || id);
      const image = p.main_image || p.image || p.thumbnail || p.cover || (Array.isArray(p.images) ? p.images[0] : '') || '';
      const zone = p.zone || p.district || p.province_th || p.location || '';
      return { id, title, code, image, zone };
    }

    function buildStoreFilterQuery() {
      return {
        exactRating: activeFilter.preset === 'top3' ? 3 : null,
        onlyPriceDrop: activeFilter.preset === 'pricedrop',
        color: isAgentMode() ? activeFilter.color : null,
        excludeSold: false
      };
    }

    function renderFilterChips() {
      const container = document.getElementById('saved-drawer-filters');
      const editorBtn = document.getElementById('btn-toggle-color-editor');
      if (!container) return;

      const agent = isAgentMode();
      if (editorBtn) editorBtn.classList.toggle('hidden', !agent);

      const allItems = CartStore.queryEnrichedItems();
      const top3Count = allItems.filter(i => i.rating === 3).length;
      const dropCount = allItems.filter(i => i.isPriceDropped).length;
      const labels = CartStore.getColorLabels();

      const baseBtnClass = 'shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer';
      const activeBase = 'bg-slate-900 text-white border-slate-900';
      const idleBase = 'bg-white text-slate-600 border-slate-200';

      let html = `
        <button type="button" data-drawer-action="filter-preset" data-preset="all"
                class="${baseBtnClass} ${activeFilter.preset === 'all' && !activeFilter.color ? activeBase : idleBase}">
          ทั้งหมด (${allItems.length})
        </button>
        <button type="button" data-drawer-action="filter-preset" data-preset="top3"
                class="${baseBtnClass} ${activeFilter.preset === 'top3' ? 'bg-rose-500 text-white border-rose-500' : idleBase}">
          3❤️ ตัวเต็ง (${top3Count})
        </button>`;

      if (dropCount > 0 || activeFilter.preset === 'pricedrop') {
        html += `
          <button type="button" data-drawer-action="filter-preset" data-preset="pricedrop"
                  class="${baseBtnClass} ${activeFilter.preset === 'pricedrop' ? 'bg-emerald-600 text-white border-emerald-600' : idleBase}">
            ลดราคา (${dropCount})
          </button>`;
      }

      if (pendingRemoveSet.size > 0) {
        footerEl.innerHTML = `
          <div class="flex items-center gap-2">
            <button type="button" data-drawer-action="cancel-batch-remove"
                    class="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 active:bg-slate-100 cursor-pointer">
              ยกเลิก
            </button>
            <button type="button" data-drawer-action="confirm-batch-remove"
                    class="min-w-0 flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 002 2h6a2 2 0 002-2V6"/></svg>
              <span>ลบที่เลือก (${pendingRemoveSet.size} รายการ)</span>
            </button>
          </div>`;
      } else if (agent) {
        CartStore.VALID_COLORS.forEach(c => {
          const count = allItems.filter(i => i.colors.includes(c)).length;
          const isSelected = activeFilter.color === c;
          const theme = COLOR_THEME[c];
          html += `
            <button type="button" data-drawer-action="filter-color" data-color="${c}"
                    class="${baseBtnClass} flex items-center gap-1.5 ${isSelected ? theme.chipActive : theme.chipIdle}">
              <span class="h-2 w-2 rounded-full ${isSelected ? 'bg-white' : theme.dot}"></span>
              <span class="max-w-[96px] truncate">${escapeHtml(labels[c])}</span>
              <span class="opacity-80">(${count})</span>
            </button>`;
        });
      }

      container.innerHTML = html;
    }

    function renderColorLabelEditor() {
      const wrapper = document.getElementById('saved-color-editor');
      const grid = document.getElementById('saved-color-editor-inputs');
      if (!wrapper || !grid) return;

      const shouldShow = isAgentMode() && showColorEditor;
      wrapper.classList.toggle('hidden', !shouldShow);
      if (!shouldShow) return;

      const labels = CartStore.getColorLabels();
      grid.innerHTML = CartStore.VALID_COLORS.map(c => `
        <label class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
          <span class="h-3 w-3 shrink-0 rounded-full ${COLOR_THEME[c].dot}"></span>
          <input type="text" maxlength="40"
                 data-color-label-input="${c}"
                 value="${escapeHtml(labels[c])}"
                 placeholder="ชื่อป้ายสี..."
                 class="w-full min-w-0 bg-transparent text-xs text-slate-800 focus:outline-none" />
        </label>
      `).join('');
    }

    function renderRatingHeartSvg(uid, isGhost) {
      if (isGhost) {
        return `<svg class="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-35" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#fda4af"/></svg>`;
      }
      return `<svg class="h-4 w-4 drop-shadow-xs" viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="saved-hg-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="55%" stop-color="#e11d48"/><stop offset="100%" stop-color="#9f1239"/></linearGradient></defs><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="url(#saved-hg-${uid})"/><path d="M7.5 5.2c-1.3 0-2.4.8-2.8 2" stroke="#ffe4e6" stroke-width="1.3" stroke-linecap="round" opacity="0.75"/></svg>`;
    }

    function renderCardItem(item, agent) {
      const { id, title, code, image, zone } = extractDisplayFields(item);
      const safeId = escapeHtml(id);
      const isEditingNote = editingNotePropId === id;

      const thumbHtml = image
        ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" loading="lazy" class="h-full w-full object-cover" />`
        : `<div class="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-400">${escapeHtml(code)}</div>`;

      const soldOverlay = item.isSold
        ? `<span class="absolute inset-0 flex items-center justify-center bg-slate-900/75 text-[11px] font-bold text-white">ขายแล้ว</span>`
        : '';

      const priceDropBadge = (!item.isSold && item.isPriceDropped)
        ? `<span class="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">ลดราคาลง!</span>`
        : '';

      const inBundleBadge = (agent && !item.isSold && CartStore.getBundleIds().includes(id))
        ? `<span class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">อยู่ในถาดส่ง</span>`
        : '';

      const safeGradBase = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
      const ratingButtons = [3, 2, 1].map(r => {
        const active = item.rating >= r;
        return `
          <button type="button"
                  data-drawer-action="set-rating"
                  data-prop-id="${safeId}"
                  data-rating="${r}"
                  aria-label="ตั้งระดับความสนใจ ${r} หัวใจ"
                  title="ตั้งเป็น ${r} หัวใจ"
                  class="flex h-7 w-6 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-90 cursor-pointer">
            ${renderRatingHeartSvg(`${safeGradBase}-${r}`, !active)}
          </button>`;
      }).join('');

      let agentRowHtml = '';
      if (pendingRemoveSet.size > 0) {
        footerEl.innerHTML = `
          <div class="flex items-center gap-2">
            <button type="button" data-drawer-action="cancel-batch-remove"
                    class="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 active:bg-slate-100 cursor-pointer">
              ยกเลิก
            </button>
            <button type="button" data-drawer-action="confirm-batch-remove"
                    class="min-w-0 flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 002 2h6a2 2 0 002-2V6"/></svg>
              <span>ลบที่เลือก (${pendingRemoveSet.size} รายการ)</span>
            </button>
          </div>`;
      } else if (agent) {
        const colorDots = CartStore.VALID_COLORS.map(c => {
          const hasColor = item.colors.includes(c);
          const theme = COLOR_THEME[c];
          return `
            <button type="button"
                    data-drawer-action="toggle-item-color"
                    data-prop-id="${safeId}"
                    data-color="${c}"
                    aria-label="ติดป้ายสี ${c}"
                    class="flex h-7 w-7 items-center justify-center rounded-full cursor-pointer">
              <span class="h-4 w-4 rounded-full ${theme.dot} transition-transform ${hasColor ? `scale-110 ring-2 ring-offset-1 ${theme.ring}` : 'opacity-30'}"></span>
            </button>`;
        }).join('');

        const sentText = formatLastSent(item.lastSentAt);

        agentRowHtml = isEditingNote
          ? `
            <div class="mt-1.5 flex items-center gap-1.5 border-t border-slate-100 pt-1.5">
              <input type="text" maxlength="120"
                     data-note-input="${safeId}"
                     value="${escapeHtml(item.note)}"
                     placeholder="พิมพ์โน้ตเคสนี้ เช่น ชอบแปลงมุม..."
                     class="min-w-0 flex-1 rounded-lg border border-sky-400 bg-slate-50 px-2.5 py-1 text-xs text-slate-800 focus:outline-none" />
              <button type="button" data-drawer-action="save-note" data-prop-id="${safeId}"
                      class="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer">
                บันทึก
              </button>
            </div>`
          : `
            <div class="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1.5">
              <div class="flex items-center -ml-1">${colorDots}</div>
              <button type="button" data-drawer-action="edit-note" data-prop-id="${safeId}"
                      class="max-w-[56%] truncate rounded px-1.5 py-0.5 text-right text-xs cursor-pointer ${item.note ? 'font-medium text-slate-700 bg-amber-50' : 'text-slate-400 hover:text-slate-600'}">
                ${item.note ? escapeHtml(item.note) : '+ โน้ตสั้นๆ'}
              </button>
            </div>
            ${sentText ? `<div class="mt-0.5 text-right text-[10px] text-slate-400">${escapeHtml(sentText)}</div>` : ''}`;
      }

      const isMarkedRemove = pendingRemoveSet.has(id);
      return `
        <div class="rounded-xl border p-2.5 shadow-sm transition-all ${isMarkedRemove ? 'border-rose-400 bg-rose-50/50 ring-1 ring-rose-300' : 'border-slate-200 bg-white'} ${item.isSold ? 'opacity-60' : ''}">
          <div class="flex items-start gap-2.5">
            <button type="button" data-drawer-action="open-property" data-prop-id="${safeId}"
                    class="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 text-left cursor-pointer">
              ${thumbHtml}
              ${soldOverlay}
            </button>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-1">
                <button type="button" data-drawer-action="open-property" data-prop-id="${safeId}"
                        class="min-w-0 flex-1 text-left cursor-pointer">
                  <div class="truncate text-xs font-bold text-slate-800">${escapeHtml(title)}</div>
                  <div class="truncate text-[11px] text-slate-400">${escapeHtml(code)}${zone ? ` • ${escapeHtml(zone)}` : ''}</div>
                </button>
                <div class="group inline-flex shrink-0 items-center gap-0.5 rounded-full border border-rose-100 bg-rose-50 px-1.5 py-0.5">
                  ${ratingButtons}
                </div>
              </div>
              <div class="mt-1.5 flex items-center justify-between gap-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-sm font-extrabold ${item.isSold ? 'text-slate-500 line-through' : 'text-emerald-700'}">
                    ${escapeHtml(formatPriceShort(item.currentPrice ?? item.savedPrice))}
                  </span>
                  ${priceDropBadge}
                  ${inBundleBadge}
                </div>
                ${isMarkedRemove
                  ? `<button type="button" data-drawer-action="remove-item" data-prop-id="${safeId}"
                             class="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-rose-700 active:scale-95 transition-all inline-flex items-center gap-1 cursor-pointer"
                             aria-label="ยกเลิกการเลือกลบ">
                       <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 002 2h6a2 2 0 002-2V6"/></svg>
                       <span>เตรียมลบ</span>
                     </button>`
                  : `<button type="button" data-drawer-action="remove-item" data-prop-id="${safeId}"
                             class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                             aria-label="เลือกลบออกจากตะกร้า">
                       <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 002 2h6a2 2 0 002-2V6"/></svg>
                     </button>`}
              </div>
            </div>
          </div>
          ${agentRowHtml}
        </div>`;
    }

    function renderListAndFooter() {
      const listEl = document.getElementById('saved-drawer-list');
      const footerEl = document.getElementById('saved-drawer-footer');
      const totalBadgeEl = document.getElementById('saved-drawer-total-badge');
      if (!listEl || !footerEl) return;

      const agent = isAgentMode();
      const totalSaved = CartStore.getSavedCount();
      if (totalBadgeEl) totalBadgeEl.textContent = String(totalSaved);

      const filteredItems = CartStore.queryEnrichedItems(buildStoreFilterQuery());
      const availableFiltered = filteredItems.filter(i => !i.isSold && i.property !== null);
      const soldInFilterCount = filteredItems.length - availableFiltered.length;

      if (filteredItems.length === 0) {
        const hasFilter = activeFilter.preset !== 'all' || activeFilter.color !== null;
        listEl.innerHTML = `
          <div class="flex flex-col items-center justify-center py-12 text-center">
            <p class="text-sm font-semibold text-slate-700">
              ${hasFilter ? 'ไม่พบรายการตามตัวกรองที่เลือก' : 'ยังไม่มีบ้านที่บันทึกไว้ในตะกร้า'}
            </p>
            <p class="mt-1 text-xs text-slate-400">
              ${hasFilter ? 'ลองสลับดูหมวดอื่น หรือล้างตัวกรองเพื่อดูทั้งหมด' : 'แตะรูปหัวใจบนการ์ดทรัพย์ที่ชอบเพื่อเก็บมาเปรียบเทียบที่นี่'}
            </p>
            ${hasFilter ? `
              <button type="button" data-drawer-action="reset-filter"
                      class="mt-3 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">
                ดูรายการทั้งหมด (${totalSaved})
              </button>` : ''}
          </div>`;
      } else {
        listEl.innerHTML = filteredItems.map(item => renderCardItem(item, agent)).join('');
      }

      if (pendingRemoveSet.size > 0) {
        footerEl.innerHTML = `
          <div class="flex items-center gap-2">
            <button type="button" data-drawer-action="cancel-batch-remove"
                    class="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 active:bg-slate-100 cursor-pointer">
              ยกเลิก
            </button>
            <button type="button" data-drawer-action="confirm-batch-remove"
                    class="min-w-0 flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 002 2h6a2 2 0 002-2V6"/></svg>
              <span>ลบที่เลือก (${pendingRemoveSet.size} รายการ)</span>
            </button>
          </div>`;
      } else if (agent) {
        const existingBundleIds = CartStore.getBundleIds();
        const existingSet = new Set(existingBundleIds);
        const newlyAddedCount = availableFiltered.filter(i => !existingSet.has(i.id)).length;
        const mergedCount = Math.min(existingBundleIds.length + newlyAddedCount, CartStore.MAX_FLEX_ITEMS);
        const overLimit = (existingBundleIds.length + newlyAddedCount) > CartStore.MAX_FLEX_ITEMS;

        let helperNotice = 'เรียงทรัพย์ตัวเต็ง 3❤️ ขึ้นเป็นการ์ดใบแรกอัตโนมัติ (ไม่ทับถาดเดิม)';
        if (soldInFilterCount > 0 && overLimit) {
          helperNotice = `ตัดทรัพย์ขายแล้ว ${soldInFilterCount} หลัง • รวมสูงสุด ${CartStore.MAX_FLEX_ITEMS} ใบเข้า Flex`;
        } else if (soldInFilterCount > 0) {
          helperNotice = `ตัดทรัพย์ที่ขายแล้วออกอัตโนมัติ ${soldInFilterCount} รายการ`;
        } else if (overLimit) {
          helperNotice = `LINE Flex รองรับสูงสุดชุดละ ${CartStore.MAX_FLEX_ITEMS} ใบ (คัดตัวเต็งขึ้นก่อนให้แล้ว)`;
        }

        let ctaText = `โยนเข้ามัดรวมส่งลูกค้า (${mergedCount} รายการ)`;
        if (existingBundleIds.length > 0 && newlyAddedCount > 0) {
          ctaText = `เพิ่มเข้ามัดรวม (+${newlyAddedCount} หลัง • รวมเป็น ${mergedCount})`;
        } else if (existingBundleIds.length > 0 && newlyAddedCount === 0) {
          ctaText = `เปิดถาดมัดรวมส่งลูกค้า (${existingBundleIds.length} รายการ)`;
        }

        footerEl.innerHTML = `
          <div class="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
            <span class="truncate">${escapeHtml(helperNotice)}</span>
          </div>
          <button type="button" data-drawer-action="transfer-to-bundle"
                  ${mergedCount === 0 ? 'disabled' : ''}
                  class="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer">
            ${escapeHtml(ctaText)}
          </button>`;
      } else {
        const validCount = availableFiltered.length;
        footerEl.innerHTML = `
          <div class="flex items-center gap-2">
            <button type="button" data-drawer-action="copy-shortlist-link"
                    ${validCount === 0 ? 'disabled' : ''}
                    class="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-xs font-bold text-slate-700 active:bg-slate-100 disabled:opacity-40 cursor-pointer">
              คัดลอกลิงก์
            </button>
            <button type="button" data-drawer-action="client-send-inquiry"
                    ${validCount === 0 ? 'disabled' : ''}
                    class="min-w-0 flex-1 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:bg-slate-300 cursor-pointer">
              ส่งรายการนัดชมให้ตัวแทน (${validCount})
            </button>
          </div>`;
      }

      if (editingNotePropId) {
        const inputEl = listEl.querySelector(`[data-note-input="${cssEscapeSafe(editingNotePropId)}"]`);
        if (inputEl) {
          inputEl.focus();
          inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);
        }
      }
    }

    function renderAll() {
      if (!isOpen) return;
      renderFilterChips();
      renderColorLabelEditor();
      renderListAndFooter();
    }

    function setBottomBarsTemporarilyHidden(hidden) {
      ['client-sticky-bottom-bar', 'bundle-bar', 'saved-floating-fab', 'nassty-hub-fab', 'team-bug-fab'].forEach(barId => {
        const el = document.getElementById(barId);
        if (el) {
          el.classList.toggle('pointer-events-none', hidden);
          el.classList.toggle('opacity-0', hidden);
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.restoreSavedDrawerOverlays = () => {
        document.body.style.overflow = '';
        setBottomBarsTemporarilyHidden(false);
      };
    }

    function openDrawer() {
      injectDOM();
      bindEvents();
      const root = document.getElementById('saved-drawer');
      const backdrop = document.getElementById('saved-drawer-backdrop');
      const panel = document.getElementById('saved-drawer-panel');
      if (!root || !backdrop || !panel) return;

      hideMicroToast();
      clearPendingRemove();
      isOpen = true;
      editingNotePropId = null;
      root.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      setBottomBarsTemporarilyHidden(true);

      renderAll();

      requestAnimationFrame(() => {
        backdrop.classList.remove('opacity-0');
        panel.classList.remove('translate-y-full');
      });
    }

    function closeDrawer(keepBodyLock = false) {
      const root = document.getElementById('saved-drawer');
      const backdrop = document.getElementById('saved-drawer-backdrop');
      const panel = document.getElementById('saved-drawer-panel');
      if (!root || !backdrop || !panel || !isOpen) return;

      isOpen = false;
      clearPendingRemove();
      editingNotePropId = null;
      backdrop.classList.add('opacity-0');
      panel.classList.add('translate-y-full');

      setTimeout(() => {
        if (!isOpen) {
          root.classList.add('hidden');
          setBottomBarsTemporarilyHidden(false);
          if (!keepBodyLock || document.body.classList.contains('modal-open')) {
            document.body.style.overflow = '';
          }
        }
      }, 200);
    }

    function handleTransferToBundle() {
      if (!isAgentMode()) return;
      const result = CartStore.transferFilteredToBundle(buildStoreFilterQuery());
      if (!result.addedIds.length) return;

      closeDrawer(false);
      if (typeof window.updateBundleBar === 'function') window.updateBundleBar();
      if (typeof window.openBundleModal === 'function') {
        window.openBundleModal();
      }
    }

    function buildClientInquiryText() {
      const items = CartStore.queryEnrichedItems({ ...buildStoreFilterQuery(), excludeSold: true });
      const topPicks = items.filter(i => i.rating === 3);
      const others = items.filter(i => i.rating < 3);
      const shareUrl = CartStore.exportShortlistUrl();

      const lines = ['สวัสดีครับ/ค่ะ สนใจสอบถามและนัดชมรายการบ้านที่คัดไว้ดังนี้:'];
      if (topPicks.length > 0) {
        lines.push(`\n❤️ ตัวเต็งอยากนัดชม (${topPicks.length} หลัง):`);
        topPicks.forEach(i => {
          const { title, code } = extractDisplayFields(i);
          const safeTitle = (typeof window.sanitizeForClientMode === 'function') ? window.sanitizeForClientMode(title, true) : title;
          const safeCode = (typeof window.maskClientPropCode === 'function') ? window.maskClientPropCode(i.id) : code;
          lines.push(`- [${safeCode}] ${safeTitle} (${formatPriceShort(i.currentPrice ?? i.savedPrice)})`);
        });
      }
      if (others.length > 0) {
        lines.push(`\n🤍 ตัวเลือกเปรียบเทียบ (${others.length} หลัง):`);
        others.forEach(i => {
          const { title, code } = extractDisplayFields(i);
          const safeTitle = (typeof window.sanitizeForClientMode === 'function') ? window.sanitizeForClientMode(title, true) : title;
          const safeCode = (typeof window.maskClientPropCode === 'function') ? window.maskClientPropCode(i.id) : code;
          lines.push(`- [${safeCode}] ${safeTitle}`);
        });
      }
      lines.push(`\nดูรายการที่คัดไว้ทั้งหมด:\n${shareUrl}`);
      return lines.join('\n');
    }

    function notifyToast(msg) {
      if (typeof window.showToast === 'function') window.showToast(msg);
      else alert(msg);
    }

    async function copyTextSafe(text, successMsg) {
      try {
        await navigator.clipboard.writeText(text);
        notifyToast(successMsg);
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        notifyToast(successMsg);
      }
    }

    async function handleClientSendInquiry() {
      const messageText = buildClientInquiryText();

      if (window.liff && typeof window.liff.isInClient === 'function' && window.liff.isInClient()) {
        try {
          await window.liff.sendMessages([{ type: 'text', text: messageText }]);
          closeDrawer();
          notifyToast('ส่งรายการที่คัดไว้เข้าแชทเรียบร้อยแล้วครับ');
          return;
        } catch (err) {
          console.warn('[SavedDrawerUI] LIFF sendMessages fallback:', err);
        }
      }

      if (navigator.share) {
        try {
          await navigator.share({ title: 'รายการบ้านที่สนใจนัดชม', text: messageText });
          return;
        } catch (_) {}
      }

      await copyTextSafe(messageText, 'คัดลอกข้อความนัดชมแล้ว ส่งวางในแชท LINE ได้เลยครับ');
    }

    function showMicroToast(propId) {
      injectDOM();
      bindEvents();
      const toast = document.getElementById('saved-micro-toast');
      if (!toast || isOpen) return;

      lastToastPropId = String(propId);
      toast.classList.remove('opacity-0', 'translate-y-2');

      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(hideMicroToast, 2600);
    }

    function hideMicroToast() {
      const toast = document.getElementById('saved-micro-toast');
      if (!toast) return;
      toast.classList.add('opacity-0', 'translate-y-2');
      if (toastTimer) clearTimeout(toastTimer);
    }

    function bindEvents() {
      const root = document.getElementById('saved-drawer');
      if (!root || root.dataset.bound === '1') return;
      root.dataset.bound = '1';

      root.addEventListener('click', (e) => {
        if (e.target.id === 'saved-drawer-backdrop') {
          closeDrawer();
          return;
        }

        const btn = e.target.closest('[data-drawer-action]');
        if (!btn) return;

        const action = btn.dataset.drawerAction;
        const propId = btn.dataset.propId;

        switch (action) {
          case 'close':
            closeDrawer();
            break;
          case 'toggle-color-editor':
            showColorEditor = !showColorEditor;
            renderColorLabelEditor();
            break;
          case 'filter-preset':
            activeFilter.preset = btn.dataset.preset || 'all';
            if (activeFilter.preset === 'all') activeFilter.color = null;
            renderAll();
            break;
          case 'filter-color': {
            const clickedColor = btn.dataset.color;
            activeFilter.color = activeFilter.color === clickedColor ? null : clickedColor;
            renderAll();
            break;
          }
          case 'reset-filter':
            activeFilter = { preset: 'all', color: null };
            renderAll();
            break;
          case 'set-rating':
            CartStore.setRating(propId, Number(btn.dataset.rating));
            break;
          case 'toggle-item-color':
            if (isAgentMode()) CartStore.toggleColor(propId, btn.dataset.color);
            break;
          case 'edit-note':
            if (isAgentMode()) {
              editingNotePropId = propId;
              renderListAndFooter();
            }
            break;
          case 'save-note': {
            const input = root.querySelector(`[data-note-input="${cssEscapeSafe(propId)}"]`);
            if (input && isAgentMode()) CartStore.setNote(propId, input.value);
            editingNotePropId = null;
            renderListAndFooter();
            break;
          }
          case 'remove-item':
            if (pendingRemoveSet.has(propId)) {
              pendingRemoveSet.delete(propId);
            } else {
              pendingRemoveSet.add(propId);
            }
            renderListAndFooter();
            break;
          case 'cancel-batch-remove':
            clearPendingRemove();
            renderListAndFooter();
            break;
          case 'confirm-batch-remove': {
            const idsToRemove = Array.from(pendingRemoveSet);
            clearPendingRemove();
            idsToRemove.forEach((idToRemove) => {
              if (editingNotePropId === idToRemove) editingNotePropId = null;
              CartStore.remove(idToRemove);
            });
            renderAll();
            break;
          }
          case 'open-property':
            closeDrawer();
            if (typeof window.openPropertyDetailModal === 'function') {
              window.openPropertyDetailModal(propId);
              const detailEl = document.getElementById('property-detail-modal');
              if (detailEl && typeof MutationObserver !== 'undefined') {
                const obs = new MutationObserver(() => {
                  if (detailEl.classList.contains('hidden')) {
                    obs.disconnect();
                    openDrawer();
                  }
                });
                obs.observe(detailEl, { attributes: true, attributeFilter: ['class'] });
              }
            }
            break;
          case 'transfer-to-bundle':
            handleTransferToBundle();
            break;
          case 'copy-shortlist-link':
            copyTextSafe(CartStore.exportShortlistUrl(), 'คัดลอกลิงก์ตะกร้าบ้านเรียบร้อยแล้วครับ');
            break;
          case 'client-send-inquiry':
            handleClientSendInquiry();
            break;
        }
      });

      root.addEventListener('change', (e) => {
        const colorInput = e.target.closest('[data-color-label-input]');
        if (colorInput && isAgentMode()) {
          CartStore.setColorLabel(colorInput.dataset.colorLabelInput, colorInput.value);
        }
      });

      root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeDrawer();
          return;
        }
        if (e.key === 'Enter' && e.target.matches('[data-note-input]')) {
          e.preventDefault();
          const propId = e.target.dataset.noteInput;
          if (isAgentMode()) CartStore.setNote(propId, e.target.value);
          editingNotePropId = null;
          renderListAndFooter();
        }
      });

      document.getElementById('toast-btn-pick-2')?.addEventListener('click', () => {
        if (lastToastPropId) {
          CartStore.setRating(lastToastPropId, 2);
          notifyToast('ตั้งเป็น 2❤️ แล้ว');
        }
        hideMicroToast();
      });
      document.getElementById('toast-btn-top-pick')?.addEventListener('click', () => {
        if (lastToastPropId) {
          CartStore.setRating(lastToastPropId, 3);
          notifyToast('ตั้งเป็นตัวเต็ง 3❤️ แล้ว');
        }
        hideMicroToast();
      });
      document.getElementById('toast-btn-open-drawer')?.addEventListener('click', () => {
        openDrawer();
      });

      CartStore.subscribe((_snapshot, meta) => {
        if (!isOpen) return;
        if (meta.reason === 'color-label') {
          renderFilterChips();
          return;
        }
        renderAll();
      });
    }

    function checkSoldCartAlert() {
      try {
        const allSaved = CartStore.queryEnrichedItems({});
        const soldOnes = allSaved.filter(i => i.isSold);
        if (!soldOnes.length) return;
        const sig = soldOnes.map(i => i.pid || i.id).sort().join(',');
        if (sessionStorage.getItem('siwasup_sold_cart_alerted') === sig) return;
        sessionStorage.setItem('siwasup_sold_cart_alerted', sig);
        notifyToast(`⚠️ มี ${soldOnes.length} หลังในตะกร้าของคุณเพิ่งขายแล้ว/ตัดสต๊อก — กดดูในตะกร้าได้ครับ`);
      } catch (_e) {}
    }

    function init() {
      injectDOM();
      bindEvents();
      CartStore.refreshUI();
      setTimeout(checkSoldCartAlert, 1500);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }

    return {
      open: openDrawer,
      close: closeDrawer,
      refresh: renderAll,
      showMicroToast
    };
  })();

  window.CartStore = CartStore;
  window.SavedDrawerUI = SavedDrawerUI;
  window.openSavedDrawer = SavedDrawerUI.open;
  window.closeSavedDrawer = SavedDrawerUI.close;
  window.showSavedMicroToast = SavedDrawerUI.showMicroToast;
})();
