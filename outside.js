/* =========================================================================
   outside.js — 霽初的外出模式畫面
   功能：切換「出門中」後遮蔽小木屋內部、自訂外出背景圖（IndexedDB 永久保存）、
         僅保留「打開手機」與「回家」兩個按鈕，並同步通知晏聿
   ========================================================================= */
(function () {
  'use strict';

  const STORAGE = {
    fallbackImg: 'jichu_outside_img_fb_v1'
  };

  const state = {
    isOpen: false
  };

  /* -----------------------------------------------------------------------
     1. INDEXEDDB 外出背景圖永久保存
     ----------------------------------------------------------------------- */
  const outsidePhotoDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open('CabinOutsideDB', 1);
        req.onupgradeneeded = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets');
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = () => reject(req.error);
      });
    },
    async save(dataUrl) {
      try {
        const db = await this.open();
        await new Promise((resolve, reject) => {
          const tx = db.transaction('assets', 'readwrite');
          tx.objectStore('assets').put(dataUrl, 'outsidePhoto');
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
        return true;
      } catch (e) {
        try { localStorage.setItem(STORAGE.fallbackImg, dataUrl); } catch (_) {}
        return false;
      }
    },
    async load() {
      try {
        const db = await this.open();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction('assets', 'readonly');
          const req = tx.objectStore('assets').get('outsidePhoto');
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        try { return localStorage.getItem(STORAGE.fallbackImg); } catch (_) { return null; }
      }
    },
    async clear() {
      try {
        const db = await this.open();
        await new Promise(resolve => {
          const tx = db.transaction('assets', 'readwrite');
          tx.objectStore('assets').delete('outsidePhoto');
          tx.oncomplete = resolve;
        });
      } catch (e) {}
      try { localStorage.removeItem(STORAGE.fallbackImg); } catch (e) {}
    }
  };

  function notify(msg) {
    if (window.CabinRooms && typeof window.CabinRooms.showToast === 'function') {
      window.CabinRooms.showToast(msg);
    }
  }

  function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getUserPresence() {
    const today = getTodayStr();
    if (window.CabinRooms && typeof window.CabinRooms.getUserPresence === 'function') {
      const up = window.CabinRooms.getUserPresence();
      if (up && up.date === today && up.mode === 'out') return up;
    }
    try {
      const raw = JSON.parse(localStorage.getItem('jichu_cabin_user_presence') || 'null');
      if (raw && raw.date === today && raw.mode === 'out') return raw;
    } catch (e) {}
    return { mode: 'home', note: '', date: today };
  }

  /* -----------------------------------------------------------------------
     2. 樣式與 DOM 建立
     ----------------------------------------------------------------------- */
  function injectStyles() {
    if (document.getElementById('cabin-outside-styles')) return;
    const style = document.createElement('style');
    style.id = 'cabin-outside-styles';
    style.textContent = `
      #outsideOverlay {
        position: fixed;
        inset: 0;
        z-index: 46;
        background: #0f131a;
        display: none;
        opacity: 0;
        transition: opacity 0.35s ease;
        overflow: hidden;
      }
      #outsideOverlay.open {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        opacity: 1;
      }
      #outsideBgImg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center center;
        pointer-events: none;
        z-index: 0;
      }
      .outside-scrim {
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(12, 16, 24, 0.55) 0%, rgba(12, 16, 24, 0.25) 48%, rgba(12, 16, 24, 0.78) 100%);
        pointer-events: none;
        z-index: 1;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById('outsideOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'outsideOverlay';
    overlay.setAttribute('aria-label', '外出模式');

    overlay.innerHTML = `
      <img id="outsideBgImg" class="hidden" alt="外出風景" draggable="false" />

      <div id="outsideDefaultBg" class="absolute inset-0 bg-gradient-to-b from-[#1a2433] via-[#222b38] to-[#131720] pointer-events-none z-0"></div>
      <div class="outside-scrim"></div>

      <div class="relative z-10 pt-4 px-4 flex items-start justify-between gap-2">
        <div class="glass-pill rounded-2xl px-4 py-2.5 space-y-0.5 max-w-[78vw]">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]"></span>
            <span class="font-serif text-sm font-semibold text-parchment">出門在外</span>
            <span id="outsideClockText" class="text-xs text-cedar tabular-nums">--:--</span>
          </div>
          <p id="outsideNoteDisplay" class="text-xs text-cedar truncate">正在外面走走 · 暫時看不到小木屋裡面</p>
        </div>

        <button id="btnOutsidePhotoSettings" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center text-parchment hover:bg-white/10 transition shrink-0" title="更換外出背景照片" aria-label="設定外出背景">
          <svg class="w-4 h-4 text-brass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </button>
      </div>

      <input id="outsideImageInput" type="file" accept="image/*" class="hidden" />

      <div class="relative z-10 px-6 text-center pointer-events-none max-w-md mx-auto">
        <p id="outsideCenterHeadline" class="font-serif text-sm text-parchment/88 leading-relaxed tracking-wider">小木屋的壁爐與燈火正留著等妳回來</p>
        <p class="text-[11px] text-cedar/85 mt-1.5">想聯絡晏聿的話，可以打開手機傳訊息給他</p>
      </div>

      <div class="relative z-10 pb-10 px-6 flex items-center justify-center gap-4 max-w-md w-full mx-auto">
        <button id="btnOutsideOpenPhone" type="button" class="flex-1 py-3.5 px-4 rounded-2xl glass-pill border border-[#f2a3b8]/45 hover:bg-white/15 text-parchment flex items-center justify-center gap-2 transition shadow-xl relative">
          <span id="outsidePhoneUnreadDot" class="hidden absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-400 border border-espresso"></span>
          <span class="text-base">📱</span>
          <span class="font-serif text-sm font-semibold tracking-wide">手機</span>
        </button>

        <button id="btnOutsideGoHome" type="button" class="flex-1 py-3.5 px-4 rounded-2xl bg-brass text-espresso hover:opacity-95 flex items-center justify-center gap-2 transition shadow-xl">
          <span class="text-base">🏠</span>
          <span class="font-serif text-sm font-semibold tracking-wide">回家</span>
        </button>
      </div>

      <div id="outsidePhotoModal" class="fixed inset-0 z-[55] hidden items-center justify-center p-4 bg-black/68 backdrop-blur-[4px]">
        <div class="glass-panel rounded-2xl w-full max-w-sm p-5 space-y-4 text-sm">
          <div class="flex items-center justify-between border-b border-brass/20 pb-3">
            <h3 class="font-serif text-base font-semibold text-parchment">外出背景照片</h3>
            <button id="btnCloseOutsidePhotoModal" class="p-1 rounded-lg hover:bg-white/10 text-cedar">✕</button>
          </div>
          <p class="text-xs text-cedar leading-relaxed">
            選取妳喜歡的外出街景、咖啡廳或天空照片後，會永久保存在瀏覽器（IndexedDB）裡。
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <button id="btnOutsidePickPhoto" class="px-4 py-2 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition">
              選取／更換照片
            </button>
            <button id="btnOutsideResetPhoto" class="px-3.5 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-xs text-cedar hover:text-parchment transition">
              恢復預設背景
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
  }

  /* -----------------------------------------------------------------------
     3. 底圖載入與狀態同步
     ----------------------------------------------------------------------- */
  async function initOutsideImage() {
    const img = document.getElementById('outsideBgImg');
    const defBg = document.getElementById('outsideDefaultBg');
    if (!img || !defBg) return;

    const candidates = [];
    const saved = await outsidePhotoDB.load();
    if (saved) candidates.push(saved);
    candidates.push('./outside_bg.jpg');

    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) {
        img.classList.add('hidden');
        defBg.classList.remove('hidden');
        return;
      }
      img.src = candidates[idx++];
    };

    img.onload = () => {
      img.classList.remove('hidden');
      defBg.classList.add('hidden');
    };
    img.onerror = tryNext;
    tryNext();
  }

  function handleOutsideFile(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      await outsidePhotoDB.save(dataUrl);
      document.getElementById('outsideBgImg').src = dataUrl;
      notify('已載入外出背景照片並永久保存');
    };
    reader.readAsDataURL(file);
  }

  function refreshOutsideInfo() {
    const now = new Date();
    const clk = document.getElementById('outsideClockText');
    if (clk) {
      clk.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    const pres = getUserPresence();
    const noteEl = document.getElementById('outsideNoteDisplay');
    if (noteEl) {
      noteEl.textContent = pres.note
        ? `外出事由：${pres.note}`
        : '正在外面走走 · 暫時看不到小木屋裡面';
    }
    const headEl = document.getElementById('outsideCenterHeadline');
    if (headEl && window.YANYU_DATA && typeof window.YANYU_DATA.pickOutsideHeadline === 'function') {
      headEl.textContent = window.YANYU_DATA.pickOutsideHeadline();
    }
  }

  function bindEvents() {
    document.getElementById('btnOutsideOpenPhone').onclick = () => {
      const dot = document.getElementById('outsidePhoneUnreadDot');
      if (dot) dot.classList.add('hidden');
      if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
        window.CabinPhone.open('messages');
      } else {
        window.dispatchEvent(new CustomEvent('cabin:open-phone'));
      }
    };

    document.getElementById('btnOutsideGoHome').onclick = () => {
      if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
        window.YANYU_DATA.touchInteractionTime(true);
      }
      if (window.CabinRooms && typeof window.CabinRooms.setUserPresence === 'function') {
        window.CabinRooms.setUserPresence('home', '');
      }
      closeOutside();
      notify('推開木屋大門回家囉，晏聿知道妳回來了');
    };

    const imgInput = document.getElementById('outsideImageInput');
    document.getElementById('btnOutsidePickPhoto').onclick = () => imgInput.click();
    imgInput.addEventListener('change', e => {
      if (e.target.files[0]) handleOutsideFile(e.target.files[0]);
      e.target.value = '';
    });

    const photoModal = document.getElementById('outsidePhotoModal');
    document.getElementById('btnOutsidePhotoSettings').onclick = () => {
      photoModal.classList.remove('hidden');
      photoModal.classList.add('flex');
    };
    document.getElementById('btnCloseOutsidePhotoModal').onclick = () => {
      photoModal.classList.add('hidden');
      photoModal.classList.remove('flex');
    };
    photoModal.addEventListener('click', e => {
      if (e.target === photoModal) {
        photoModal.classList.add('hidden');
        photoModal.classList.remove('flex');
      }
    });

    document.getElementById('btnOutsideResetPhoto').onclick = async () => {
      await outsidePhotoDB.clear();
      initOutsideImage();
      photoModal.classList.add('hidden');
      photoModal.classList.remove('flex');
      notify('已恢復預設外出背景');
    };

    window.addEventListener('cabin:phone-unread', e => {
      const dot = document.getElementById('outsidePhoneUnreadDot');
      if (dot) dot.classList.toggle('hidden', !(e.detail && e.detail.unread));
    });
  }

  function openOutside() {
    injectStyles();
    buildDOM();
    if (!openOutside._bound) {
      openOutside._bound = true;
      bindEvents();
      initOutsideImage();
      setInterval(() => { if (state.isOpen) refreshOutsideInfo(); }, 15000);
    }

    if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
      window.YANYU_DATA.touchInteractionTime(true);
    }

    refreshOutsideInfo();
    const overlay = document.getElementById('outsideOverlay');
    if (overlay) {
      overlay.style.display = 'flex';
      requestAnimationFrame(() => overlay.classList.add('open'));
    }
    state.isOpen = true;
  }

  function closeOutside() {
    const photoModal = document.getElementById('outsidePhotoModal');
    if (photoModal) {
      photoModal.classList.add('hidden');
      photoModal.classList.remove('flex');
    }
    const overlay = document.getElementById('outsideOverlay');
    if (overlay) {
      overlay.classList.remove('open');
      overlay.style.display = 'none';
    }
    state.isOpen = false;
  }

  window.CabinOutside = {
    open: openOutside,
    close: closeOutside
  };

  window.addEventListener('load', () => {
    setTimeout(() => {
      const pres = getUserPresence();
      if (pres && pres.mode === 'out') {
        openOutside();
      }
    }, 250);
  });
})();
