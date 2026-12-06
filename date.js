/* ============================================================================
 * date.js — 霽初與晏聿的林間小木屋・出門約會專屬場景模組
 * ============================================================================ */

(function () {
  'use strict';

  const DB_NAME = 'CabinDateSceneDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'assets';
  const KEY_BG = 'date_scene_bg_v1';
  const KEY_UNREAD_LS = 'jichu_cabin_phone_unread_v1';
  const KEY_CHAT_UNREAD_LS = 'jichu_cabin_face_chat_unread_v1';

  const state = {
    isOpen: false,
    placeNote: '',
    bgDataUrl: '',
    timeOfDay: 'afternoon',
    weather: 'mist'
  };

  /* -------------------------------------------------------------------------
     1. INDEXEDDB PERSISTENT BACKGROUND STORAGE
     ------------------------------------------------------------------------- */
  const dateBgDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = () => reject(req.error);
      });
    },
    async save(dataUrl) {
      try {
        const db = await this.open();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore('assets').put(dataUrl, KEY_BG);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
      } catch (e) {
        try { localStorage.setItem('jichu_date_bg_fb', dataUrl); } catch (_) {}
      }
    },
    async load() {
      try {
        const db = await this.open();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore('assets').get(KEY_BG);
          req.onsuccess = () => resolve(req.result || '');
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        try { return localStorage.getItem('jichu_date_bg_fb') || ''; } catch (_) { return ''; }
      }
    },
    async clear() {
      try {
        const db = await this.open();
        await new Promise(resolve => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore('assets').delete(KEY_BG);
          tx.oncomplete = resolve;
        });
      } catch (e) {}
      try { localStorage.removeItem('jichu_date_bg_fb'); } catch (e) {}
    }
  };

  function compressDateBgFile(file, maxSide = 1440, quality = 0.88) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* -------------------------------------------------------------------------
     2. STYLES & DOM INJECTION
     ------------------------------------------------------------------------- */
  function injectStyles() {
    if (document.getElementById('cabin-date-scene-styles')) return;
    const style = document.createElement('style');
    style.id = 'cabin-date-scene-styles';
    style.textContent = `
      #dateSceneOverlay {
        position: fixed;
        inset: 0;
        z-index: 44;
        display: none;
        flex-direction: column;
        justify-content: space-between;
        background-color: #14100d;
        overflow: hidden;
      }
      #dateSceneOverlay.open {
        display: flex !important;
      }
      #dateBgImage {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
        pointer-events: none;
        transition: filter 0.8s ease;
      }
      #dateFallbackBackdrop {
        position: absolute;
        inset: 0;
        background:
          radial-gradient(circle at 26% 24%, rgba(235, 184, 118, 0.22) 0%, transparent 45%),
          radial-gradient(circle at 78% 68%, rgba(124, 152, 138, 0.18) 0%, transparent 52%),
          linear-gradient(170deg, #1d1714 0%, #2a211b 48%, #15110e 100%);
        pointer-events: none;
      }
      #dateAtmosphereVeil {
        position: absolute;
        inset: 0;
        pointer-events: none;
        transition: background 0.8s ease;
      }
      .date-bottom-dock {
        padding-bottom: max(22px, calc(env(safe-area-inset-bottom) + 14px));
      }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById('dateSceneOverlay')) return;
    if (!document.body) return;

    const overlay = document.createElement('div');
    overlay.id = 'dateSceneOverlay';
    overlay.style.display = 'none';
    overlay.setAttribute('aria-label', '與晏聿一起出門約會');

    overlay.innerHTML = `
      <div id="dateFallbackBackdrop"></div>
      <img id="dateBgImage" class="hidden" alt="約會風景底圖" draggable="false" />
      <div id="dateAtmosphereVeil"></div>

      <div class="relative z-10 pt-16 px-3.5 sm:px-5 flex items-start justify-between gap-2 pointer-events-none">
        <div class="glass-pill rounded-2xl px-3.5 py-2.5 pointer-events-auto max-w-[76vw]">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.9)] shrink-0"></span>
            <span class="font-serif text-xs sm:text-sm font-semibold text-parchment">與晏聿約會中</span>
            <span id="dateClockText" class="text-xs text-cedar tabular-nums">--:--</span>
          </div>
          <p id="datePlaceSubtitle" class="text-[11px] text-cedar mt-1 truncate">
            並肩走在外面 · 隨時可以開口聊聊天
          </p>
        </div>

        <div class="flex items-center gap-1.5 pointer-events-auto shrink-0">
          <button id="btnPickDateBg" type="button" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center text-parchment hover:text-brass hover:bg-white/10 transition" title="更換約會背景底圖" aria-label="更換約會背景底圖">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>
          <button id="btnResetDateBg" type="button" class="hidden glass-pill rounded-full px-2.5 h-9 text-[11px] text-cedar hover:text-parchment transition" title="恢復預設夜色背景">
            預設
          </button>
        </div>
      </div>

      <div class="relative z-10 px-6 text-center pointer-events-none select-none space-y-2 my-auto max-w-md mx-auto">
        <p id="dateCenterHeadline" class="font-serif text-base sm:text-lg text-parchment/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          晏聿就走在妳身側，不疾不徐地陪著妳
        </p>
        <p id="dateCenterDetail" class="text-xs text-parchment/80 leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          點下方「聊天」可以邊走邊說話或拍照片給他看
        </p>
      </div>

      <div class="relative z-10 px-4 sm:px-6 date-bottom-dock">
        <div class="max-w-md mx-auto grid grid-cols-3 gap-2.5">
          <button id="btnDateChat" type="button" class="relative glass-pill rounded-2xl py-3.5 px-3 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-serif font-semibold text-parchment hover:bg-white/12 active:scale-[0.98] transition">
            <span id="dateChatUnreadDot" class="hidden absolute -top-1.5 right-2.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-espresso shadow-[0_0_8px_rgba(252,211,77,0.95)]"></span>
            <svg class="w-4 h-4 text-brass shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>聊天</span>
          </button>

          <button id="btnDatePhone" type="button" class="relative glass-pill rounded-2xl py-3.5 px-3 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-serif font-semibold text-parchment hover:bg-white/12 active:scale-[0.98] transition">
            <span id="datePhoneUnreadBadge" class="hidden absolute -top-2.5 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap bg-[#d95374] border border-[#ffd6e0] text-white shadow-md animate-bounce pointer-events-none">
              💬 新訊息
            </span>
            <svg class="w-4 h-4 text-[#f2a3b8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect x="5" y="2" width="14" height="20" rx="2.5" ry="2.5" />
              <line x1="12" y1="18" x2="12.01" y2="18" />
            </svg>
            <span>手機</span>
          </button>

          <button id="btnDateGoHome" type="button" class="rounded-2xl py-3.5 px-3 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-serif font-semibold bg-brass text-espresso shadow-[0_10px_24px_rgba(0,0,0,0.5)] hover:opacity-95 active:scale-[0.98] transition">
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
            </svg>
            <span>回家</span>
          </button>
        </div>
      </div>

      <input id="dateSceneBgInput" type="file" accept="image/*" class="hidden" />
    `;

    document.body.appendChild(overlay);

    document.getElementById('btnPickDateBg').onclick = () => {
      document.getElementById('dateSceneBgInput').click();
    };
    document.getElementById('dateSceneBgInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const compressed = await compressDateBgFile(file, 1440, 0.88);
        state.bgDataUrl = compressed;
        await dateBgDB.save(compressed);
        applyBackground();
        notify('已更換約會背景底圖');
      } catch (err) {
        notify('圖片讀取失敗，換一張試試看');
      }
    });

    document.getElementById('btnResetDateBg').onclick = async () => {
      state.bgDataUrl = '';
      await dateBgDB.clear();
      applyBackground();
      notify('已恢復預設約會背景');
    };

    document.getElementById('btnDateChat').onclick = () => {
      if (window.CabinChat && typeof window.CabinChat.open === 'function') {
        window.CabinChat.open();
      }
    };

    document.getElementById('btnDatePhone').onclick = () => {
      if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
        window.CabinPhone.open();
      } else {
        window.dispatchEvent(new CustomEvent('cabin:open-phone'));
      }
    };

    document.getElementById('btnDateGoHome').onclick = () => {
      if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
        window.YANYU_DATA.touchInteractionTime(true);
      }
      if (window.CabinRooms && typeof window.CabinRooms.setUserPresence === 'function') {
        window.CabinRooms.setUserPresence('home', '');
      }
      closeDateScene();
      notify('和晏聿一起回到溫暖的小木屋了');
    };
  }

  /* -------------------------------------------------------------------------
     3. VISUAL SYNC & UNREAD BADGES
     ------------------------------------------------------------------------- */
  function notify(msg) {
    if (window.CabinRooms && typeof window.CabinRooms.showToast === 'function') {
      window.CabinRooms.showToast(msg);
    }
  }

  function applyBackground() {
    const imgEl = document.getElementById('dateBgImage');
    const fbEl = document.getElementById('dateFallbackBackdrop');
    const resetBtn = document.getElementById('btnResetDateBg');
    if (!imgEl || !fbEl) return;

    if (state.bgDataUrl) {
      imgEl.src = state.bgDataUrl;
      imgEl.classList.remove('hidden');
      fbEl.classList.add('hidden');
      if (resetBtn) resetBtn.classList.remove('hidden');
    } else {
      imgEl.classList.add('hidden');
      fbEl.classList.remove('hidden');
      if (resetBtn) resetBtn.classList.add('hidden');
    }
    applyAtmosphereGrading();
  }

  function applyAtmosphereGrading() {
    const veil = document.getElementById('dateAtmosphereVeil');
    const imgEl = document.getElementById('dateBgImage');
    if (!veil) return;

    if (window.CabinRooms && typeof window.CabinRooms.getState === 'function') {
      const s = window.CabinRooms.getState();
      if (s && s.timeOfDay) state.timeOfDay = s.timeOfDay;
    }

    if (state.timeOfDay === 'morning') {
      if (imgEl) imgEl.style.filter = 'brightness(1.0) contrast(0.98)';
      veil.style.background = 'linear-gradient(180deg, rgba(16, 22, 26, 0.25) 0%, rgba(16, 22, 26, 0.1) 45%, rgba(12, 10, 8, 0.65) 100%)';
    } else if (state.timeOfDay === 'afternoon') {
      if (imgEl) imgEl.style.filter = 'brightness(0.98) contrast(1.0)';
      veil.style.background = 'linear-gradient(180deg, rgba(16, 14, 12, 0.25) 0%, rgba(16, 14, 12, 0.08) 45%, rgba(12, 10, 8, 0.68) 100%)';
    } else if (state.timeOfDay === 'dusk') {
      if (imgEl) imgEl.style.filter = 'brightness(0.86) contrast(1.05) saturate(1.06)';
      veil.style.background = 'linear-gradient(180deg, rgba(58, 34, 24, 0.34) 0%, rgba(28, 18, 14, 0.16) 45%, rgba(12, 10, 8, 0.74) 100%)';
    } else {
      if (imgEl) imgEl.style.filter = 'brightness(0.68) contrast(1.08)';
      veil.style.background = 'linear-gradient(180deg, rgba(12, 16, 28, 0.48) 0%, rgba(12, 16, 28, 0.24) 45%, rgba(10, 8, 6, 0.8) 100%)';
    }
  }

  function syncTextAndBadges() {
    const now = new Date();
    const clockEl = document.getElementById('dateClockText');
    if (clockEl) {
      clockEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }

    const subEl = document.getElementById('datePlaceSubtitle');
    const headEl = document.getElementById('dateCenterHeadline');
    const detailEl = document.getElementById('dateCenterDetail');
    const hub = (window.YANYU_DATA && typeof window.YANYU_DATA.getPresenceState === 'function')
      ? window.YANYU_DATA.getPresenceState()
      : null;

    if (subEl) {
      subEl.textContent = state.placeNote
        ? `約會地點：${state.placeNote} · 晏聿就在旁邊`
        : '並肩走在外面 · 隨時可以開口聊聊天';
    }
    if (headEl) {
      headEl.textContent = state.placeNote
        ? `正和晏聿一起待在「${state.placeNote}」`
        : '晏聿就走在妳身側，不疾不徐地陪著妳';
    }
    if (detailEl && hub && hub.activityDetail) {
      detailEl.textContent = hub.activityDetail;
    }

    let phoneUnread = false;
    let chatUnread = false;
    try { phoneUnread = localStorage.getItem(KEY_UNREAD_LS) === '1'; } catch (e) {}
    try { chatUnread = localStorage.getItem(KEY_CHAT_UNREAD_LS) === '1'; } catch (e) {}

    const phoneBadge = document.getElementById('datePhoneUnreadBadge');
    if (phoneBadge) phoneBadge.classList.toggle('hidden', !phoneUnread);

    const chatDot = document.getElementById('dateChatUnreadDot');
    if (chatDot) chatDot.classList.toggle('hidden', !chatUnread);
  }

  /* -------------------------------------------------------------------------
     4. OPEN / CLOSE & LIFECYCLE
     ------------------------------------------------------------------------- */
  function openDateScene(placeNote = '') {
    injectStyles();
    buildDOM();

    if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
      window.YANYU_DATA.touchInteractionTime(true);
    }

    if (window.CabinBedroom && typeof window.CabinBedroom.close === 'function') {
      window.CabinBedroom.close();
    }
    if (window.CabinSofa && typeof window.CabinSofa.close === 'function') {
      window.CabinSofa.close();
    }

    if (typeof placeNote === 'string') {
      state.placeNote = placeNote.trim();
    } else if (window.CabinRooms && typeof window.CabinRooms.getUserPresence === 'function') {
      const up = window.CabinRooms.getUserPresence();
      state.placeNote = (up && up.note) ? String(up.note).trim() : '';
    }
    state.isOpen = true;
    applyBackground();
    syncTextAndBadges();

    const overlay = document.getElementById('dateSceneOverlay');
    if (overlay) {
      overlay.style.display = 'flex';
      overlay.classList.add('open');
    }
  }

  function closeDateScene() {
    state.isOpen = false;
    const overlay = document.getElementById('dateSceneOverlay');
    if (overlay) {
      overlay.classList.remove('open');
      overlay.style.display = 'none';
    }
  }

  window.CabinDate = {
    open: openDateScene,
    close: closeDateScene,
    isOpen: () => state.isOpen
  };

  async function initDateModule() {
    injectStyles();
    buildDOM();
    state.bgDataUrl = await dateBgDB.load();
    applyBackground();

    try {
      const today = (() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      })();
      const raw = JSON.parse(localStorage.getItem('jichu_cabin_user_presence') || 'null');
      if (raw && raw.date === today && raw.mode === 'date') {
        openDateScene(raw.note || '');
      }
    } catch (e) {}

    setInterval(syncTextAndBadges, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDateModule);
  } else {
    initDateModule();
  }

  window.addEventListener('cabin:atmosphere-change', e => {
    const detail = (e && e.detail) || {};
    if (detail.timeOfDay) state.timeOfDay = detail.timeOfDay;
    applyAtmosphereGrading();
  });

  window.addEventListener('cabin:phone-unread', e => {
    const unread = Boolean(e && e.detail && e.detail.unread);
    const phoneBadge = document.getElementById('datePhoneUnreadBadge');
    if (phoneBadge) phoneBadge.classList.toggle('hidden', !unread);
  });

  window.addEventListener('cabin:user-presence-change', e => {
    const detail = (e && e.detail) || {};
    if (detail.mode === 'date') {
      openDateScene(detail.note || '');
    } else {
      closeDateScene();
    }
  });
})();
