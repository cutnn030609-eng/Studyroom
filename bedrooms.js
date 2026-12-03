/* ============================================================================
 * bedrooms.js — 臥室場景模組（對接 index.html、phone.js 與臥室背景圖）
 * ============================================================================ */
(function () {
  'use strict';

  const DB_NAME = 'JichuCabinBedroomDB';
  const STORE_NAME = 'assets';
  const LS_FALLBACK_BG = 'jichu_bedroom_bg_fb_v1';
  const LS_SLEEP_STATE = 'jichu_bedroom_sleep_v1';
  const LS_JELLY_LOG = 'jichu_bedroom_jelly_v1';
  const LS_CABIN_PREFS = 'jichu_cabin_prefs_v1';

  const bedroomDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open(DB_NAME, 1);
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
    async saveBg(dataUrl) {
      try {
        const db = await this.open();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(dataUrl, 'bedroomBg');
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
      } catch (_) {
        try { localStorage.setItem(LS_FALLBACK_BG, dataUrl); } catch (__) {}
      }
    },
    async loadBg() {
      try {
        const db = await this.open();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get('bedroomBg');
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
      } catch (_) {
        try { return localStorage.getItem(LS_FALLBACK_BG); } catch (__) { return null; }
      }
    },
    async clearBg() {
      try {
        const db = await this.open();
        await new Promise(resolve => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete('bedroomBg');
          tx.oncomplete = resolve;
        });
      } catch (_) {}
      try { localStorage.removeItem(LS_FALLBACK_BG); } catch (__) {}
    }
  };

  const bedState = {
    isOpen: false,
    bgDataUrl: '',
    showBoxes: false,
    isSleeping: false,
    sleepAt: '',
    toastTimer: null,
    atmosphereListenerBound: false
  };

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getNowHM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function readCabinAtmosphere() {
    if (window.CabinRooms && typeof window.CabinRooms.getState === 'function') {
      const st = window.CabinRooms.getState();
      return {
        timeOfDay: st.timeOfDay || 'afternoon',
        weather: st.weather || 'mist'
      };
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(LS_CABIN_PREFS) || '{}');
      return {
        timeOfDay: prefs.timeOfDay || 'afternoon',
        weather: prefs.weather || 'mist'
      };
    } catch (_) {
      return { timeOfDay: 'afternoon', weather: 'mist' };
    }
  }

  function showBedToast(msg) {
    if (window.CabinRooms && typeof window.CabinRooms.showToast === 'function') {
      window.CabinRooms.showToast(msg);
    }
    const toast = document.getElementById('bedroomToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.style.opacity = '1';
    clearTimeout(bedState.toastTimer);
    bedState.toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
    }, 2600);
  }

  function injectBedroomStyles() {
    if (document.getElementById('jichu-bedroom-styles')) return;
    const style = document.createElement('style');
    style.id = 'jichu-bedroom-styles';
    style.textContent = `
      @keyframes brimpFeedFall {
        0% { transform: translateY(0) scale(1); opacity: 1; }
        100% { transform: translateY(44px) scale(0.55); opacity: 0; }
      }
      @keyframes brimpRainMove {
        0% { background-position: 0 0; }
        100% { background-position: -14px 110px; }
      }
      .brimp-particle {
        position: absolute;
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: #ffd49e;
        box-shadow: 0 0 6px #ffbe73;
        pointer-events: none;
        animation: brimpFeedFall 1.5s ease-in forwards;
      }
      .bedroom-hotspot {
        position: absolute;
        cursor: pointer;
        border-radius: 12px;
        background: transparent;
        border: none;
        transition: background 0.2s ease, border-color 0.2s ease;
      }
      .bedroom-hotspot.show-box {
        border: 1.5px dashed rgba(244, 234, 213, 0.78);
        background: rgba(217, 167, 96, 0.16);
      }
    `;
    document.head.appendChild(style);
  }

  function ensureBedroomOverlay() {
    if (document.getElementById('jichuBedroomOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'jichuBedroomOverlay';
    overlay.className = 'fixed inset-0 z-40 hidden bg-[#0f0c0a]/95 backdrop-blur-sm flex items-center justify-center overflow-hidden select-none';
    overlay.innerHTML = `
      <div id="bedroomCanvas" class="relative h-full aspect-[9/16] max-w-full bg-[#171c20] overflow-hidden shadow-2xl transition-[filter] duration-700">
        <img id="bedroomBgImg" alt="臥室場景" class="w-full h-full object-cover object-center pointer-events-none hidden" />

        <div id="bedroomPlaceholder" class="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-[#c9b9a6] pointer-events-none">
          <p class="font-serif text-base">尚未放上臥室圖片</p>
          <p class="text-xs opacity-75 mt-1.5">點左上角「設定」就能上傳自己的臥室圖</p>
        </div>

        <!-- 窗戶位置（同步客廳時間與天氣，不攔截下方水母缸點擊） -->
        <div id="bedroomWindowLayer" style="left: 11%; top: 7%; width: 63%; height: 43%; z-index: 2;" class="absolute pointer-events-none overflow-hidden rounded-sm transition-all duration-700">
          <div id="bedroomWeatherFx" class="absolute inset-0"></div>
        </div>

        <!-- 互動熱區 1：窗台左側水母缸（點擊餵食） -->
        <button id="bedHsJellyfish" type="button" title="水母缸（點擊餵食）" aria-label="水母缸（點擊餵食）"
          class="bedroom-hotspot" style="left: 11%; top: 40%; width: 15%; height: 14%; z-index: 12;"></button>

        <!-- 互動熱區 2：右側大床（點擊睡覺並通知） -->
        <button id="bedHsBed" type="button" title="床鋪（點擊睡覺）" aria-label="床鋪（點擊睡覺）"
          class="bedroom-hotspot" style="left: 26%; top: 55%; width: 65%; height: 30%; z-index: 10;"></button>

        <!-- 互動熱區 3：右下角床頭櫃手機（連接 phone.js） -->
        <button id="bedHsPhone" type="button" title="床頭手機" aria-label="床頭手機"
          class="bedroom-hotspot" style="left: 86%; top: 81%; width: 12%; height: 7%; z-index: 15;"></button>

        <!-- 左上角設定按鈕（比照 index 風格） -->
        <button id="btnBedSettings" type="button" class="glass-pill fixed sm:absolute top-3 left-3 z-30 rounded-full px-3 py-2 flex items-center gap-1.5 text-xs text-[#f4ead5] hover:bg-white/10 transition">
          <svg class="w-3.5 h-3.5 text-[#d9a760]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span class="font-serif">設定</span>
        </button>

        <!-- 左上角設定選單 -->
        <div id="bedSettingsPopover" class="hidden glass-panel fixed sm:absolute top-14 left-3 z-30 w-56 rounded-2xl p-3.5 space-y-2.5 text-xs text-[#f4ead5]">
          <div class="font-serif font-semibold text-[#d9a760]">臥室設定</div>
          <button id="btnBedPickImage" type="button" class="w-full py-2 px-3 rounded-xl bg-[#d9a760] text-[#15100c] font-semibold hover:opacity-90 transition">
            放上／更換臥室圖片
          </button>
          <button id="btnBedClearImage" type="button" class="w-full py-1.5 px-3 rounded-xl border border-white/15 text-[#b7a690] hover:text-[#f4ead5] hover:bg-white/5 transition">
            清除目前圖片
          </button>
          <label class="flex items-center justify-between pt-1.5 border-t border-white/10 cursor-pointer text-[#cbbba6]">
            <span>顯示水母／床／手機框線</span>
            <input id="chkBedShowBoxes" type="checkbox" class="accent-[#d9a760]" />
          </label>
        </div>

        <!-- 右側返回客廳按鈕 -->
        <button id="btnBedBackCabin" type="button" title="回客廳" aria-label="回客廳"
          class="glass-pill absolute right-3.5 top-1/2 -translate-y-1/2 z-20 rounded-full px-3 py-2 flex items-center gap-1 text-xs text-[#f4ead5] hover:bg-white/10 transition">
          <span class="font-serif">回客廳</span>
          <span class="text-[#d9a760]">›</span>
        </button>

        <!-- 睡覺中遮罩 -->
        <div id="bedSleepOverlay" class="hidden absolute inset-0 z-30 bg-[#080a0d]/75 flex flex-col items-center justify-center px-6 text-center">
          <p class="font-serif text-base text-[#f4ead5] tracking-wider">已經躺下休息了</p>
          <p id="bedSleepMeta" class="text-xs text-[#b7a690] mt-1.5"></p>
          <button id="btnBedWakeUp" type="button" class="mt-5 px-4 py-2 rounded-full bg-white/12 border border-white/25 text-xs text-[#f4ead5] hover:bg-white/20 transition">
            起床開燈
          </button>
        </div>

        <!-- 臥室底部提示 -->
        <div id="bedroomToast" class="opacity-0 pointer-events-none transition-opacity duration-300 absolute bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#15100c]/90 border border-[#d9a760]/35 text-xs text-[#f4ead5] whitespace-nowrap"></div>
      </div>

      <input id="bedroomFileInput" type="file" accept="image/*" class="hidden" />
    `;

    document.body.appendChild(overlay);
    bindBedroomEvents();
  }

  function applyBedroomBgUI() {
    const img = document.getElementById('bedroomBgImg');
    const ph = document.getElementById('bedroomPlaceholder');
    if (!img || !ph) return;

    if (bedState.bgDataUrl) {
      img.src = bedState.bgDataUrl;
      img.classList.remove('hidden');
      ph.classList.add('hidden');
    } else {
      img.removeAttribute('src');
      img.classList.add('hidden');
      ph.classList.remove('hidden');
    }
  }

  function applyWindowSync() {
    const winLayer = document.getElementById('bedroomWindowLayer');
    const fxLayer = document.getElementById('bedroomWeatherFx');
    const canvas = document.getElementById('bedroomCanvas');
    if (!winLayer || !fxLayer) return;

    const { timeOfDay, weather } = readCabinAtmosphere();

    if (timeOfDay === 'night') {
      winLayer.style.background = 'rgba(12, 20, 42, 0.58)';
      if (canvas && !bedState.isSleeping) canvas.style.filter = 'brightness(0.82)';
    } else if (timeOfDay === 'dusk') {
      winLayer.style.background = 'rgba(198, 104, 58, 0.24)';
      if (canvas && !bedState.isSleeping) canvas.style.filter = 'brightness(0.95)';
    } else if (timeOfDay === 'morning') {
      winLayer.style.background = 'rgba(205, 226, 232, 0.14)';
      if (canvas && !bedState.isSleeping) canvas.style.filter = 'brightness(1.02)';
    } else {
      winLayer.style.background = 'rgba(255, 248, 232, 0.06)';
      if (canvas && !bedState.isSleeping) canvas.style.filter = 'brightness(1)';
    }

    fxLayer.style.backgroundImage = 'none';
    fxLayer.style.animation = 'none';

    if (weather === 'rain') {
      fxLayer.style.backgroundImage = 'radial-gradient(rgba(215, 234, 250, 0.52) 1px, transparent 1px)';
      fxLayer.style.backgroundSize = '16px 26px';
      fxLayer.style.animation = 'brimpRainMove 0.85s linear infinite';
    } else if (weather === 'snow') {
      fxLayer.style.backgroundImage = 'radial-gradient(rgba(250, 252, 255, 0.72) 1.5px, transparent 1.5px)';
      fxLayer.style.backgroundSize = '24px 24px';
      fxLayer.style.animation = 'brimpRainMove 3.2s linear infinite';
    } else if (weather === 'mist') {
      fxLayer.style.backgroundImage = 'radial-gradient(circle at 50% 45%, rgba(226, 236, 232, 0.22), transparent 72%)';
    }
  }

  function handleFeedJellyfish() {
    const tank = document.getElementById('bedHsJellyfish');
    if (tank) {
      for (let i = 0; i < 6; i++) {
        const dot = document.createElement('span');
        dot.className = 'brimp-particle';
        dot.style.left = `${18 + Math.random() * 64}%`;
        dot.style.top = '15%';
        dot.style.animationDelay = `${i * 0.12}s`;
        tank.appendChild(dot);
        setTimeout(() => dot.remove(), 1700);
      }
    }

    const today = getTodayKey();
    let log = { date: today, count: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem(LS_JELLY_LOG) || 'null');
      if (saved && saved.date === today) log = saved;
    } catch (_) {}

    log.count += 1;
    log.lastAt = getNowHM();
    try { localStorage.setItem(LS_JELLY_LOG, JSON.stringify(log)); } catch (_) {}

    showBedToast(`餵了水母一點豐年蝦（今天第 ${log.count} 次）`);
  }

  function applySleepUI() {
    const overlay = document.getElementById('bedSleepOverlay');
    const meta = document.getElementById('bedSleepMeta');
    const canvas = document.getElementById('bedroomCanvas');
    if (!overlay) return;

    if (bedState.isSleeping) {
      overlay.classList.remove('hidden');
      overlay.classList.add('flex');
      if (meta) meta.textContent = `就寢時間 ${bedState.sleepAt || getNowHM()} · 已通知晏聿`;
      if (canvas) canvas.style.filter = 'brightness(0.45)';
    } else {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
      applyWindowSync();
    }
  }

  function handleGoToSleep() {
    const nowHM = getNowHM();
    bedState.isSleeping = true;
    bedState.sleepAt = nowHM;

    const payload = {
      sleeping: true,
      sleepAt: nowHM,
      date: getTodayKey(),
      updatedAt: Date.now()
    };
    try { localStorage.setItem(LS_SLEEP_STATE, JSON.stringify(payload)); } catch (_) {}

    window.dispatchEvent(new CustomEvent('cabin:user-sleep', { detail: payload }));
    applySleepUI();
    showBedToast(`晚安，${nowHM} 躺下休息了，晏聿知道妳睡囉`);
  }

  function handleWakeUp() {
    const nowHM = getNowHM();
    bedState.isSleeping = false;
    const payload = {
      sleeping: false,
      wakeAt: nowHM,
      date: getTodayKey(),
      updatedAt: Date.now()
    };
    try { localStorage.setItem(LS_SLEEP_STATE, JSON.stringify(payload)); } catch (_) {}

    window.dispatchEvent(new CustomEvent('cabin:user-wake', { detail: payload }));
    applySleepUI();
    showBedToast('早安，已經把燈打開了');
  }

  function handleOpenPhoneFromBed() {
    if (typeof window.openPhoneModal === 'function') {
      window.openPhoneModal();
    } else {
      showBedToast('找不到 phone.js 的開啟方法');
    }
  }

  function bindBedroomEvents() {
    document.getElementById('btnBedBackCabin').onclick = () => {
      closeBedroom();
    };

    const pop = document.getElementById('bedSettingsPopover');
    document.getElementById('btnBedSettings').onclick = e => {
      e.stopPropagation();
      pop.classList.toggle('hidden');
    };

    document.getElementById('jichuBedroomOverlay').addEventListener('click', () => {
      if (pop && !pop.classList.contains('hidden')) pop.classList.add('hidden');
    });
    pop.addEventListener('click', e => e.stopPropagation());

    const fileInput = document.getElementById('bedroomFileInput');
    document.getElementById('btnBedPickImage').onclick = () => fileInput.click();
    fileInput.addEventListener('change', e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        bedState.bgDataUrl = reader.result;
        await bedroomDB.saveBg(bedState.bgDataUrl);
        applyBedroomBgUI();
        pop.classList.add('hidden');
        showBedToast('已放上臥室圖片');
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btnBedClearImage').onclick = async () => {
      bedState.bgDataUrl = '';
      await bedroomDB.clearBg();
      applyBedroomBgUI();
      pop.classList.add('hidden');
      showBedToast('已清除臥室圖片');
    };

    const chkBoxes = document.getElementById('chkBedShowBoxes');
    chkBoxes.onchange = e => {
      bedState.showBoxes = Boolean(e.target.checked);
      document.querySelectorAll('.bedroom-hotspot').forEach(el => {
        el.classList.toggle('show-box', bedState.showBoxes);
      });
    };

    document.getElementById('bedHsJellyfish').onclick = handleFeedJellyfish;
    document.getElementById('bedHsBed').onclick = handleGoToSleep;
    document.getElementById('bedHsPhone').onclick = handleOpenPhoneFromBed;
    document.getElementById('btnBedWakeUp').onclick = handleWakeUp;
  }

  async function openBedroom() {
    injectBedroomStyles();
    ensureBedroomOverlay();

    if (!bedState.bgDataUrl) {
      const saved = await bedroomDB.loadBg();
      if (saved) bedState.bgDataUrl = saved;
    }

    try {
      const sleepRaw = JSON.parse(localStorage.getItem(LS_SLEEP_STATE) || 'null');
      if (sleepRaw && sleepRaw.date === getTodayKey() && sleepRaw.sleeping) {
        bedState.isSleeping = true;
        bedState.sleepAt = sleepRaw.sleepAt || '';
      }
    } catch (_) {}

    applyBedroomBgUI();
    applyWindowSync();
    applySleepUI();

    if (!bedState.atmosphereListenerBound) {
      window.addEventListener('cabin:atmosphere-change', () => {
        if (bedState.isOpen) applyWindowSync();
      });
      bedState.atmosphereListenerBound = true;
    }

    const overlay = document.getElementById('jichuBedroomOverlay');
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    bedState.isOpen = true;
  }

  function closeBedroom() {
    const overlay = document.getElementById('jichuBedroomOverlay');
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
    }
    const pop = document.getElementById('bedSettingsPopover');
    if (pop) pop.classList.add('hidden');
    bedState.isOpen = false;
  }

  window.CabinBedroom = {
    open: openBedroom,
    close: closeBedroom,
    isSleeping: () => bedState.isSleeping
  };
})();
