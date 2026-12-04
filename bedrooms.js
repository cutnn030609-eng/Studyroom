/* =========================================================================
   bedrooms.js — 霽初與晏聿的林間小木屋 · 臥室模組
   功能：同步客廳天色與天氣、水母缸飢餓餵食、睡眠狀態連動、床頭手機直連、晏聿狀態同步
   ========================================================================= */
(function () {
  'use strict';

  const STORAGE = {
    sleepState: 'jichu_cabin_sleep_state',
    jellyfish: 'jichu_cabin_jellyfish_v1',
    fallbackImg: 'jichu_bedroom_img_fb_v1'
  };

  // 每 4 小時提醒一次餵食豐年蝦
  const HUNGER_INTERVAL_MS = 4 * 60 * 60 * 1000;

  const state = {
    isOpen: false,
    isSleeping: false,
    sleepSince: null,
    jelly: {
      lastFedAt: Date.now() - (HUNGER_INTERVAL_MS + 60000),
      feedCount: 0
    },
    weatherParticles: {
      mist: [],
      rain: [],
      snow: [],
      motes: []
    },
    animFrame: null
  };

  /* -----------------------------------------------------------------------
     1. INDEXEDDB 臥室底圖永久保存
     ----------------------------------------------------------------------- */
  const bedroomPhotoDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open('CabinBedroomDB', 1);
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
          tx.objectStore('assets').put(dataUrl, 'bedroomPhoto');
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
          const req = tx.objectStore('assets').get('bedroomPhoto');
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
          tx.objectStore('assets').delete('bedroomPhoto');
          tx.oncomplete = resolve;
        });
      } catch (e) {}
      try { localStorage.removeItem(STORAGE.fallbackImg); } catch (e) {}
    }
  };

  /* -----------------------------------------------------------------------
     2. 狀態讀取與跨檔案連動（水母 & 睡眠 & 天氣）
     ----------------------------------------------------------------------- */
  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE.sleepState) || 'null');
      if (s && typeof s === 'object') {
        state.isSleeping = Boolean(s.isSleeping);
        state.sleepSince = s.sleepSince || null;
      }
    } catch (e) {}

    try {
      const j = JSON.parse(localStorage.getItem(STORAGE.jellyfish) || 'null');
      if (j && typeof j === 'object' && j.lastFedAt) {
        state.jelly = {
          lastFedAt: Number(j.lastFedAt),
          feedCount: Number(j.feedCount || 0)
        };
      }
    } catch (e) {}
  }

  function saveSleepState() {
    const payload = {
      isSleeping: state.isSleeping,
      sleepSince: state.sleepSince,
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(STORAGE.sleepState, JSON.stringify(payload));
    } catch (e) {}

    window.dispatchEvent(new CustomEvent('cabin:sleep-change', { detail: payload }));
  }

  function saveJellyState() {
    try {
      localStorage.setItem(STORAGE.jellyfish, JSON.stringify(state.jelly));
    } catch (e) {}
  }

  function isJellyHungry() {
    return (Date.now() - state.jelly.lastFedAt) >= HUNGER_INTERVAL_MS;
  }

  function getLivingRoomState() {
    if (window.CabinRooms && typeof window.CabinRooms.getState === 'function') {
      return window.CabinRooms.getState();
    }
    return { timeOfDay: 'afternoon', weather: 'mist', hideLabels: false };
  }

  function notify(msg) {
    if (window.CabinRooms && typeof window.CabinRooms.showToast === 'function') {
      window.CabinRooms.showToast(msg);
    }
  }

  /* -----------------------------------------------------------------------
     3. 樣式與 DOM 注入
     ----------------------------------------------------------------------- */
  function injectStyles() {
    if (document.getElementById('cabin-bedroom-styles')) return;
    const style = document.createElement('style');
    style.id = 'cabin-bedroom-styles';
    style.textContent = `
      #bedroomOverlay {
        position: fixed;
        inset: 0;
        z-index: 38;
        background: #120e0b;
        display: none;
        opacity: 0;
        transition: opacity 0.35s ease;
        overflow: hidden;
      }
      #bedroomOverlay.open {
        display: block;
        opacity: 1;
      }

      #bedroomViewport {
        width: 100vw;
        height: 100dvh;
        overflow-y: auto;
        overflow-x: hidden;
        position: relative;
        scrollbar-width: none;
      }
      #bedroomViewport::-webkit-scrollbar { display: none; }

      #bedroomStage {
        position: relative;
        width: 100%;
        min-height: 100dvh;
        max-width: 680px;
        margin: 0 auto;
        aspect-ratio: 9 / 16;
        background: #14110f;
        overflow: hidden;
        box-shadow: 0 0 60px rgba(0, 0, 0, 0.85);
      }

      #bedroomBgImg {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center center;
        display: block;
        pointer-events: none;
        transition: filter 1.1s ease;
      }

      #bedroomGrade, #bedroomTint {
        position: absolute;
        inset: 0;
        pointer-events: none;
        transition: background 1.1s ease, opacity 1.1s ease;
      }
      #bedroomGrade { mix-blend-mode: multiply; }

      #bedroomWeatherCanvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }

      /* 睡眠暗燈遮罩 */
      #bedroomSleepVeil {
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at 75% 78%, rgba(10, 12, 20, 0.42) 0%, rgba(8, 10, 16, 0.78) 70%);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.9s ease;
      }
      #bedroomOverlay.sleeping #bedroomSleepVeil {
        opacity: 1;
      }

      /* 飢餓氣泡跳動動畫 */
      @keyframes hungryFloat {
        0%, 100% { transform: translate(-50%, 0); }
        50% { transform: translate(-50%, -5px); }
      }
      .jelly-hungry-bubble {
        position: absolute;
        left: 50%;
        bottom: calc(100% + 4px);
        transform: translateX(-50%);
        background: rgba(24, 34, 48, 0.92);
        border: 1px solid rgba(168, 216, 255, 0.65);
        color: #e4f3ff;
        font-size: 11px;
        padding: 3px 9px;
        border-radius: 999px;
        white-space: nowrap;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55), 0 0 12px rgba(145, 205, 255, 0.35);
        animation: hungryFloat 2s ease-in-out infinite;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .jelly-hungry-bubble.hidden {
        display: none !important;
      }

      /* 餵食飄浮粒子 */
      @keyframes shrimpRise {
        0% { opacity: 1; transform: translate(-50%, 0) scale(1); }
        100% { opacity: 0; transform: translate(-50%, -28px) scale(0.85); }
      }
      .shrimp-pop {
        position: absolute;
        left: 14%;
        top: 43%;
        pointer-events: none;
        font-size: 12px;
        color: #bce0ff;
        text-shadow: 0 2px 8px rgba(0,0,0,0.8);
        animation: shrimpRise 1.3s ease-out forwards;
        z-index: 25;
      }

      /* 回到客廳按鈕 */
      .living-arrow-btn {
        position: fixed;
        right: 14px;
        top: 50%;
        transform: translateY(-50%);
        z-index: 42;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 8px 9px 8px 11px;
        border-radius: 999px;
        background: rgba(21, 16, 12, 0.8);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(217, 167, 96, 0.42);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
        color: #f4ead5;
        cursor: pointer;
        transition: background 0.25s ease, border-color 0.25s ease;
      }
      .living-arrow-btn:hover {
        background: rgba(40, 29, 20, 0.94);
        border-color: rgba(217, 167, 96, 0.8);
      }
      body.hide-labels .living-arrow-text { display: none; }
      body.hide-labels .living-arrow-btn { padding: 9px; }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById('bedroomOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'bedroomOverlay';
    overlay.setAttribute('aria-label', '霽初與晏聿的臥室');

    overlay.innerHTML = `
      <!-- 頂部狀態與設定列 -->
      <div class="fixed top-3 left-3 right-3 z-[43] flex items-center justify-between gap-2 pointer-events-none">
        <div class="glass-pill pointer-events-auto rounded-full px-3.5 py-2 flex items-center gap-2 text-xs sm:text-sm text-parchment">
          <span id="bdSleepDot" class="w-2 h-2 rounded-full bg-brass inline-block"></span>
          <span class="font-serif">我們的臥室</span>
          <span class="text-cedar">·</span>
          <span id="bdAtmosLabel" class="text-xs text-cedar">同步客廳天色</span>
        </div>

        <div class="flex items-center gap-2 pointer-events-auto">
          <button id="btnBedroomCompanion" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center font-serif text-sm font-semibold text-brass hover:bg-brass/15 transition relative" title="晏聿的陪讀角落與近況" aria-label="晏聿狀態">
            <span>晏</span>
            <span id="bdPresenceDot" class="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-espresso"></span>
          </button>

          <button id="btnBedroomSettings" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center text-parchment hover:bg-white/10 transition" title="臥室底圖與水母設定" aria-label="臥室設定">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 尚未載入房間照片提示條 -->
      <div id="bdLoadPhotoBanner" class="hidden fixed top-16 left-1/2 -translate-x-1/2 z-[43] glass-pill rounded-full pl-3.5 pr-2.5 py-1.5 flex items-center gap-2 text-xs text-parchment max-w-[92vw]">
        <button id="btnBdBannerUpload" class="flex items-center gap-1.5 hover:text-brass transition truncate">
          <span class="text-brass">✦</span>
          <span class="truncate">點此放入妳準備好的臥室照片</span>
        </button>
        <button id="btnBdBannerClose" class="p-1 rounded-full hover:bg-white/10 text-cedar shrink-0" aria-label="關閉">✕</button>
      </div>

      <input id="bedroomImageInput" type="file" accept="image/*" class="hidden" />

      <!-- 右側返回客廳箭頭 -->
      <button id="btnBackToLiving" class="living-arrow-btn" aria-label="回到客廳" title="回到客廳">
        <span class="living-arrow-text font-serif text-xs tracking-wider">回到客廳</span>
        <svg class="w-4 h-4 text-brass shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>

      <!-- 臥室主視覺舞台 -->
      <div id="bedroomViewport">
        <div id="bedroomStage">
          <img id="bedroomBgImg" alt="霽初與晏聿的臥室" draggable="false" />

          <!-- 尚未上傳底圖時的備用柔和背景 -->
          <div id="bedroomFallbackBg" class="hidden absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#1c2326] via-[#171412] to-[#110d0b]">
            <p class="font-serif text-base text-parchment/90 mb-2">臥室底圖尚未放入</p>
            <p class="text-xs text-cedar mb-4">點擊右上角設定齒輪，選取房間照片即可永久保存</p>
            <button id="btnBdFallbackPick" class="px-4 py-2 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition">
              選取房間照片
            </button>
          </div>

          <div id="bedroomGrade"></div>
          <div id="bedroomTint"></div>
          <canvas id="bedroomWeatherCanvas"></canvas>
          <div id="bedroomSleepVeil"></div>

          <!-- 1. 窗台水母缸熱點 -->
          <button id="hsBdJellyfish" class="hotspot-btn" style="left: 11%; top: 48%;" aria-label="水母缸">
            <span id="bdJellyHungryBubble" class="jelly-hungry-bubble hidden">
              <span>🦐</span>
              <span>肚子餓了</span>
            </span>
            <span class="hotspot-dot" style="background: radial-gradient(circle, #f0f9ff 20%, #7cc4fa 85%);"></span>
            <span class="hotspot-label font-serif">
              <span id="bdJellyLabelText">水母缸</span>
            </span>
          </button>

          <!-- 2. 大床睡眠熱點 -->
          <button id="hsBdBed" class="hotspot-btn" style="left: 58%; top: 63%;" aria-label="大床睡眠狀態">
            <span class="hotspot-dot"></span>
            <span class="hotspot-label font-serif">
              <span id="bdBedLabelText">大床 · 準備睡覺</span>
            </span>
          </button>

          <!-- 3. 床頭櫃手機熱點 -->
          <button id="hsBdPhone" class="hotspot-btn" style="left: 88%; top: 83%;" aria-label="打開床頭手機">
            <span id="bdPhoneMsgBubble" class="hidden absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap bg-[#362028]/92 border border-[#f2a3b8]/70 text-[#ffe6ee] shadow-lg animate-bounce">
              💬 新訊息
            </span>
            <span class="hotspot-label font-serif">床頭手機</span>
            <span class="hotspot-dot"></span>
          </button>
        </div>
      </div>

      <!-- 臥室設定彈窗 -->
      <div id="bedroomSettingsModal" class="fixed inset-0 z-[55] hidden items-center justify-center p-4 bg-black/68 backdrop-blur-[4px]">
        <div class="glass-panel rounded-2xl w-full max-w-sm p-5 space-y-4 text-sm">
          <div class="flex items-center justify-between border-b border-brass/20 pb-3">
            <h3 class="font-serif text-base font-semibold text-parchment">臥室設定與狀態</h3>
            <button id="btnCloseBdSettings" class="p-1 rounded-lg hover:bg-white/10 text-cedar">✕</button>
          </div>

          <div class="rounded-xl bg-black/28 border border-white/12 p-3.5 space-y-2.5">
            <h4 class="font-serif text-sm font-semibold text-brass">房間底圖</h4>
            <p class="text-[11px] text-cedar leading-relaxed">
              選取房間照片後會以原解析度永久保存在瀏覽器（IndexedDB），重新整理不會消失。
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <button id="btnBdPickPhoto" class="px-3.5 py-1.5 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition">
                選取／更換房間照片
              </button>
              <button id="btnBdResetPhoto" class="px-3 py-1.5 rounded-xl border border-white/15 hover:bg-white/10 text-xs text-cedar hover:text-parchment transition">
                清除底圖
              </button>
            </div>
          </div>

          <div class="rounded-xl bg-black/28 border border-white/12 p-3.5 space-y-2">
            <div class="flex items-center justify-between">
              <h4 class="font-serif text-sm font-semibold text-parchment">小水母照顧紀錄</h4>
              <span id="bdSettingsJellyStatus" class="text-[11px] text-sky-300">狀態良好</span>
            </div>
            <p id="bdSettingsJellyMeta" class="text-[11px] text-cedar">累積餵食 0 次</p>
            <div class="pt-1 flex gap-2">
              <button id="btnBdSettingsFeedNow" class="px-3 py-1.5 rounded-lg bg-sky-400/20 border border-sky-300/40 text-sky-200 text-xs hover:bg-sky-400/30 transition">
                現在餵豐年蝦
              </button>
              <button id="btnBdSettingsTestHungry" class="px-3 py-1.5 rounded-lg border border-white/15 text-cedar hover:text-parchment text-xs transition">
                測試飢餓氣泡
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
  }

  /* -----------------------------------------------------------------------
     4. 底圖載入與處理
     ----------------------------------------------------------------------- */
  async function initBedroomImage() {
    const img = document.getElementById('bedroomBgImg');
    const fallback = document.getElementById('bedroomFallbackBg');
    const banner = document.getElementById('bdLoadPhotoBanner');

    const candidates = [];
    const saved = await bedroomPhotoDB.load();
    if (saved) candidates.push(saved);
    candidates.push('./bedroom_room.jpg');

    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
        banner.classList.remove('hidden');
        return;
      }
      img.src = candidates[idx++];
    };

    img.onload = () => {
      img.classList.remove('hidden');
      fallback.classList.add('hidden');
      banner.classList.add('hidden');
    };
    img.onerror = tryNext;
    tryNext();
  }

  function handleBedroomFile(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      await bedroomPhotoDB.save(dataUrl);
      document.getElementById('bedroomBgImg').src = dataUrl;
      notify('已載入臥室底圖並永久保存');
    };
    reader.readAsDataURL(file);
  }

  /* -----------------------------------------------------------------------
     5. 同步客廳光影、晏聿狀態燈與窗外天氣粒子
     ----------------------------------------------------------------------- */
  const TIME_ZH = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
  const WEATHER_ZH = { breeze: '晴朗微風', mist: '林間微霧', rain: '細雨打窗', snow: '靜夜小雪' };

  function syncBedroomPresenceDot(forcePresent) {
    const dot = document.getElementById('bdPresenceDot');
    if (!dot) return;
    const isPresent = typeof forcePresent === 'boolean'
      ? forcePresent
      : (window.CabinRooms && typeof window.CabinRooms.getPresence === 'function'
          ? window.CabinRooms.getPresence()
          : true);
    dot.className = isPresent
      ? 'absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-espresso bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
      : 'absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-espresso bg-cedar/65';
  }

  function syncAtmosphereFromLivingRoom() {
    const { timeOfDay, weather } = getLivingRoomState();
    const img = document.getElementById('bedroomBgImg');
    const grade = document.getElementById('bedroomGrade');
    const tint = document.getElementById('bedroomTint');
    const label = document.getElementById('bdAtmosLabel');

    if (label) {
      label.textContent = `${TIME_ZH[timeOfDay] || '午後'} · ${WEATHER_ZH[weather] || '林間微霧'}`;
    }

    if (!img || !grade || !tint) return;

    if (timeOfDay === 'morning') {
      img.style.filter = 'brightness(1.06) contrast(0.98) saturate(0.98)';
      grade.style.background = 'linear-gradient(180deg, rgba(185, 212, 222, 0.2), rgba(235, 224, 208, 0.06))';
      tint.style.background = 'rgba(205, 225, 230, 0.06)';
    } else if (timeOfDay === 'afternoon') {
      img.style.filter = 'brightness(1.0) contrast(1.0) saturate(1.0)';
      grade.style.background = 'transparent';
      tint.style.background = weather === 'breeze' ? 'rgba(255, 224, 175, 0.08)' : 'transparent';
    } else if (timeOfDay === 'dusk') {
      img.style.filter = 'brightness(0.84) contrast(1.06) saturate(1.08)';
      grade.style.background = 'linear-gradient(180deg, rgba(98, 58, 40, 0.42), rgba(35, 24, 20, 0.35))';
      tint.style.background = 'rgba(232, 138, 68, 0.1)';
    } else {
      img.style.filter = 'brightness(0.58) contrast(1.12) saturate(0.92)';
      grade.style.background = 'linear-gradient(180deg, rgba(16, 22, 38, 0.72), rgba(12, 16, 26, 0.62))';
      tint.style.background = 'rgba(18, 25, 42, 0.24)';
    }
  }

  function resizeBedroomWeather() {
    const canvas = document.getElementById('bedroomWeatherCanvas');
    const stage = document.getElementById('bedroomStage');
    if (!canvas || !stage) return;
    canvas.width = stage.clientWidth;
    canvas.height = stage.clientHeight;
    const w = canvas.width;
    const h = canvas.height;

    state.weatherParticles.mist = Array.from({ length: 12 }, () => ({
      x: w * (0.05 + Math.random() * 0.69),
      y: h * (0.12 + Math.random() * 0.42),
      r: Math.random() * 75 + 45,
      vx: Math.random() * 0.18 + 0.05,
      alpha: Math.random() * 0.11 + 0.04
    }));
    state.weatherParticles.rain = Array.from({ length: 95 }, () => ({
      x: w * (0.05 + Math.random() * 0.69),
      y: h * (0.12 + Math.random() * 0.43),
      len: Math.random() * 16 + 10,
      speed: Math.random() * 5 + 6
    }));
    state.weatherParticles.snow = Array.from({ length: 65 }, () => ({
      x: w * (0.05 + Math.random() * 0.69),
      y: h * (0.12 + Math.random() * 0.43),
      r: Math.random() * 2 + 1,
      vy: Math.random() * 0.7 + 0.35,
      drift: Math.random() * Math.PI * 2
    }));
    state.weatherParticles.motes = Array.from({ length: 28 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.7 + 0.6,
      vx: (Math.random() - 0.5) * 0.2,
      vy: (Math.random() - 0.5) * 0.15 - 0.04,
      alpha: Math.random() * 0.4 + 0.12
    }));
  }

  function renderBedroomWeatherLoop() {
    if (!state.isOpen) {
      state.animFrame = null;
      return;
    }
    const canvas = document.getElementById('bedroomWeatherCanvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const { timeOfDay, weather } = getLivingRoomState();

      ctx.clearRect(0, 0, w, h);

      if (weather !== 'breeze') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(w * 0.04, h * 0.12, w * 0.70, h * 0.43);
        ctx.clip();

        if (weather === 'mist') {
          state.weatherParticles.mist.forEach(m => {
            m.x += m.vx;
            if (m.x - m.r > w * 0.75) m.x = w * 0.04 - m.r;
            const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
            g.addColorStop(0, `rgba(225, 236, 232, ${m.alpha})`);
            g.addColorStop(1, 'rgba(225, 236, 232, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (weather === 'rain') {
          ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(205, 222, 238, 0.32)' : 'rgba(235, 245, 250, 0.48)';
          ctx.lineWidth = 1.1;
          state.weatherParticles.rain.forEach(r => {
            ctx.beginPath();
            ctx.moveTo(r.x, r.y);
            ctx.lineTo(r.x - 2.4, r.y + r.len);
            ctx.stroke();
            r.y += r.speed;
            r.x -= 0.9;
            if (r.y > h * 0.55) {
              r.y = h * 0.12;
              r.x = w * (0.05 + Math.random() * 0.69);
            }
          });
        } else if (weather === 'snow') {
          ctx.fillStyle = 'rgba(246, 249, 252, 0.78)';
          state.weatherParticles.snow.forEach(s => {
            s.drift += 0.015;
            s.y += s.vy;
            s.x += Math.sin(s.drift) * 0.4;
            if (s.y > h * 0.55) {
              s.y = h * 0.12;
              s.x = w * (0.05 + Math.random() * 0.69);
            }
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
          });
        }
        ctx.restore();
      } else {
        state.weatherParticles.motes.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = w;
          if (p.x > w) p.x = 0;
          if (p.y < 0) p.y = h;
          if (p.y > h) p.y = 0;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 228, 172, ${p.alpha})`;
          ctx.fill();
        });
      }
    }
    state.animFrame = requestAnimationFrame(renderBedroomWeatherLoop);
  }

  /* -----------------------------------------------------------------------
     6. 水母缸飢餓判斷與餵食互動 + 睡眠狀態 + 手機連接
     ----------------------------------------------------------------------- */
  function updateJellyfishUI() {
    const hungry = isJellyHungry();
    const bubble = document.getElementById('bdJellyHungryBubble');
    const label = document.getElementById('bdJellyLabelText');
    const statusEl = document.getElementById('bdSettingsJellyStatus');
    const metaEl = document.getElementById('bdSettingsJellyMeta');

    if (bubble) {
      bubble.classList.toggle('hidden', !hungry);
    }
    if (label) {
      label.textContent = hungry ? '餵食水母' : '水母缸';
    }

    const lastDate = new Date(state.jelly.lastFedAt);
    const timeStr = `${String(lastDate.getHours()).padStart(2, '0')}:${String(lastDate.getMinutes()).padStart(2, '0')}`;

    if (statusEl) {
      statusEl.textContent = hungry ? '肚子餓了（等待餵食）' : '吃飽游動中';
      statusEl.className = hungry ? 'text-[11px] text-amber-300 font-medium' : 'text-[11px] text-sky-300';
    }
    if (metaEl) {
      metaEl.textContent = `上次餵食 ${timeStr} · 累積餵食 ${state.jelly.feedCount} 次`;
    }
  }

  function feedJellyfish() {
    const wasHungry = isJellyHungry();
    state.jelly.lastFedAt = Date.now();
    state.jelly.feedCount += 1;
    saveJellyState();
    updateJellyfishUI();

    const stage = document.getElementById('bedroomStage');
    if (stage) {
      const pop = document.createElement('div');
      pop.className = 'shrimp-pop font-serif';
      pop.textContent = wasHungry ? '🦐 咕嚕咕嚕～水母吃飽了' : '🦐 撒了一點豐年蝦';
      stage.appendChild(pop);
      setTimeout(() => pop.remove(), 1350);
    }

    notify(wasHungry ? '撒了剛孵好的豐年蝦，小水母開心地一傘一傘游起來了' : '小水母剛吃過不久，又追著新撒的豐年蝦游了一圈');
  }

  function updateSleepUI() {
    const overlay = document.getElementById('bedroomOverlay');
    const bedLabel = document.getElementById('bdBedLabelText');
    const topDot = document.getElementById('bdSleepDot');

    if (overlay) overlay.classList.toggle('sleeping', state.isSleeping);
    if (bedLabel) {
      bedLabel.textContent = state.isSleeping ? '大床 · 睡覺中（點擊起床）' : '大床 · 準備睡覺';
    }
    if (topDot) {
      topDot.className = state.isSleeping
        ? 'w-2 h-2 rounded-full bg-indigo-400 inline-block shadow-[0_0_8px_rgba(129,140,248,0.85)]'
        : 'w-2 h-2 rounded-full bg-brass inline-block';
    }
    syncAtmosphereFromLivingRoom();
  }

  function toggleSleepState() {
    state.isSleeping = !state.isSleeping;
    state.sleepSince = state.isSleeping ? new Date().toISOString() : null;
    saveSleepState();
    updateSleepUI();

    if (state.isSleeping) {
      notify('調暗了床頭燈，窩進被窩裡了（已同步睡眠狀態給晏聿）');
    } else {
      notify('掀開被子醒來了，早安');
    }
  }

  function openNightstandPhone() {
    if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
      window.CabinPhone.open();
      return;
    }
    if (typeof window.openPhoneModal === 'function') {
      window.openPhoneModal();
      return;
    }
    const phoneEl = document.getElementById('jichuPhoneModal') || document.getElementById('phoneModal');
    if (phoneEl) {
      phoneEl.classList.remove('hidden');
      phoneEl.classList.add('flex');
      return;
    }
    window.dispatchEvent(new CustomEvent('cabin:open-phone'));
    notify('正在拿起床頭櫃上的手機...');
  }

  /* -----------------------------------------------------------------------
     7. 事件綁定與對外介面
     ----------------------------------------------------------------------- */
  function bindEvents() {
    document.getElementById('btnBackToLiving').onclick = () => closeBedroom();

    document.getElementById('btnBedroomCompanion').onclick = () => {
      if (window.CabinRooms && typeof window.CabinRooms.openCompanion === 'function') {
        window.CabinRooms.openCompanion();
      }
    };

    const imgInput = document.getElementById('bedroomImageInput');
    const pickPhoto = () => imgInput.click();
    document.getElementById('btnBdBannerUpload').onclick = pickPhoto;
    document.getElementById('btnBdFallbackPick').onclick = pickPhoto;
    document.getElementById('btnBdPickPhoto').onclick = pickPhoto;
    document.getElementById('btnBdBannerClose').onclick = () => {
      document.getElementById('bdLoadPhotoBanner').classList.add('hidden');
    };

    imgInput.addEventListener('change', e => {
      if (e.target.files[0]) handleBedroomFile(e.target.files[0]);
      e.target.value = '';
    });

    document.getElementById('btnBdResetPhoto').onclick = async () => {
      await bedroomPhotoDB.clear();
      initBedroomImage();
      notify('已清除臥室底圖');
    };

    document.getElementById('hsBdJellyfish').onclick = feedJellyfish;
    document.getElementById('hsBdBed').onclick = toggleSleepState;
    document.getElementById('hsBdPhone').onclick = openNightstandPhone;

    const bdModal = document.getElementById('bedroomSettingsModal');
    document.getElementById('btnBedroomSettings').onclick = () => {
      updateJellyfishUI();
      bdModal.classList.remove('hidden');
      bdModal.classList.add('flex');
    };
    document.getElementById('btnCloseBdSettings').onclick = () => {
      bdModal.classList.add('hidden');
      bdModal.classList.remove('flex');
    };
    bdModal.addEventListener('click', e => {
      if (e.target === bdModal) {
        bdModal.classList.add('hidden');
        bdModal.classList.remove('flex');
      }
    });

    document.getElementById('btnBdSettingsFeedNow').onclick = feedJellyfish;
    document.getElementById('btnBdSettingsTestHungry').onclick = () => {
      state.jelly.lastFedAt = Date.now() - (HUNGER_INTERVAL_MS + 60000);
      saveJellyState();
      updateJellyfishUI();
      notify('已模擬水母肚子餓的狀態');
    };

    window.addEventListener('cabin:atmosphere-change', syncAtmosphereFromLivingRoom);
    window.addEventListener('cabin:presence-change', e => {
      syncBedroomPresenceDot(Boolean(e.detail && e.detail.present));
    });
    window.addEventListener('cabin:phone-unread', e => {
      const b = document.getElementById('bdPhoneMsgBubble');
      if (b) b.classList.toggle('hidden', !(e.detail && e.detail.unread));
    });
    window.addEventListener('resize', () => {
      if (state.isOpen) resizeBedroomWeather();
    });
  }

  function openBedroom() {
    injectStyles();
    buildDOM();
    if (!openBedroom._bound) {
      openBedroom._bound = true;
      loadState();
      bindEvents();
      initBedroomImage();
      setInterval(updateJellyfishUI, 60 * 1000);
    }

    const overlay = document.getElementById('bedroomOverlay');
    overlay.classList.add('open');
    state.isOpen = true;

    syncAtmosphereFromLivingRoom();
    syncBedroomPresenceDot();
    updateJellyfishUI();
    updateSleepUI();
    resizeBedroomWeather();
    if (!state.animFrame) renderBedroomWeatherLoop();
  }

  function closeBedroom() {
    const overlay = document.getElementById('bedroomOverlay');
    if (overlay) overlay.classList.remove('open');
    state.isOpen = false;
  }

  window.CabinBedroom = {
    open: openBedroom,
    close: closeBedroom,
    getSleepState: () => ({
      isSleeping: state.isSleeping,
      sleepSince: state.sleepSince
    }),
    getJellyfishState: () => ({
      isHungry: isJellyHungry(),
      lastFedAt: state.jelly.lastFedAt,
      feedCount: state.jelly.feedCount
    })
  };
})();
