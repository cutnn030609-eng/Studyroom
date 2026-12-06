/* =========================================================================
   reading.js — 霽初與晏聿的林間小木屋 · 沙發陪伴角落模組（含暖黃立燈開關）
   ========================================================================= */
(function () {
  'use strict';

  const STORAGE = {
    fallbackImg: 'jichu_sofa_img_fb_v1',
    lampPref: 'jichu_sofa_lamp_on_v1'
  };

  const ACTIVITIES = [
    {
      id: 'read',
      icon: '📖',
      label: '一起看書',
      soloLabel: '窩在沙發看書',
      desc: '各拿一本書窩在沙發兩端，偶爾交換一個眼神',
      soloDesc: '拉過針織毯窩在沙發裡，伴著壁爐火光慢慢翻頁',
      startWhisper: '「好，那我把旁邊的暖黃立燈再調柔一點，妳挑好頁數就開始吧。」',
      endWhisper: '「這段時間到了，書先夾上書籤歇會兒，別把眼睛盯酸了。」',
      chimeType: 'chime'
    },
    {
      id: 'anime',
      icon: '🎬',
      label: '一起看動漫',
      soloLabel: '裹著毯子看動漫',
      desc: '蓋同一條針織毯，抱著抱枕看幾集喜歡的番',
      soloDesc: '抱著軟抱枕窩進沙發角落，悠哉看幾集喜歡的番',
      startWhisper: '「毯子分妳一半，點心我也放矮桌上了，按下播放鍵吧。」',
      endWhisper: '「看完這一段剛好休息一下，要不要喝口溫焙茶潤潤喉？」',
      chimeType: 'bright'
    },
    {
      id: 'nap',
      icon: '💤',
      label: '靠著小睡一下',
      soloLabel: '裹著毛毯打個盹',
      desc: '把環境音調輕，靠在他肩頭安心閉眼打個盹',
      soloDesc: '把立燈調柔、拉好他留下的毛毯，安心閉眼補個眠',
      startWhisper: '「困了就靠過來閉眼睡會兒，時間到了我輕聲叫妳，不會睡過頭的。」',
      endWhisper: '「時間差不多囉，慢慢睜眼伸個懶腰，不急著馬上起身。」',
      chimeType: 'soft'
    },
    {
      id: 'chill',
      icon: '☕',
      label: '什麼都不做發呆',
      soloLabel: '一個人安靜發呆',
      desc: '聽著壁爐柴火聲，光明正大放空偷懶',
      soloDesc: '聽著窗外林風與壁爐柴火聲，光明正大放空偷懶',
      startWhisper: '「什麼都不做最舒服了，就這樣安安靜靜靠著待一會兒吧。」',
      endWhisper: '「發呆時間結束啦，有沒有覺得肩膀鬆下來一點？」',
      chimeType: 'chime'
    }
  ];

  const DURATIONS = [
    { min: 15, label: '15 分鐘', sub: '短短喘口氣' },
    { min: 25, label: '25 分鐘', sub: '剛好一回合' },
    { min: 45, label: '45 分鐘', sub: '沉靜陪伴' },
    { min: 60, label: '60 分鐘', sub: '完整一小時' },
    { min: 0,  label: '不限時',  sub: '自由窩著' }
  ];

  function isYanYuPresentNow() {
    if (window.YANYU_DATA && typeof window.YANYU_DATA.getPresenceState === 'function') {
      const pres = window.YANYU_DATA.getPresenceState();
      return Boolean(pres && pres.present);
    }
    return true;
  }

  function resolveSessionLines(act) {
    if (window.YANYU_DATA && typeof window.YANYU_DATA.getSofaSessionLines === 'function') {
      return window.YANYU_DATA.getSofaSessionLines(act.id);
    }
    return {
      isSolo: false,
      startWhisper: act.startWhisper,
      endWhisper: act.endWhisper
    };
  }

  function getDisplayActLabel(act) {
    return isYanYuPresentNow() ? act.label : (act.soloLabel || act.label);
  }

  function loadInitialLampState() {
    try {
      const saved = localStorage.getItem(STORAGE.lampPref);
      if (saved === '0') return false;
    } catch (e) {}
    return true;
  }

  const state = {
    isOpen: false,
    lampOn: loadInitialLampState(),
    step: 'activity',
    selectedAct: ACTIVITIES[0],
    selectedMin: 25,
    remainingSec: 25 * 60,
    elapsedSec: 0,
    isRunning: false,
    timerId: null,
    audioCtx: null
  };

  function getReadingState() {
    const act = state.selectedAct || ACTIVITIES[0];
    return {
      isOpen: Boolean(state.isOpen),
      isRunning: Boolean(state.isRunning),
      activityId: act ? act.id : 'read',
      activityLabel: act ? getDisplayActLabel(act) : '一起看書',
      activityIcon: act ? act.icon : '📖',
      durationMin: Number(state.selectedMin || 0),
      remainingSec: Number(state.remainingSec || 0),
      elapsedSec: Number(state.elapsedSec || 0)
    };
  }

  function emitReadingChange() {
    window.dispatchEvent(new CustomEvent('cabin:reading-change', {
      detail: getReadingState()
    }));
  }

  function playCompletionSound(type = 'chime') {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const ctx = state.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const notes = type === 'soft'
        ? [523.25, 392.00]
        : type === 'bright'
          ? [587.33, 783.99, 987.77]
          : [659.25, 523.25];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.24);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.24);
        gain.gain.exponentialRampToValueAtTime(type === 'soft' ? 0.08 : 0.13, now + idx * 0.24 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.24 + 0.85);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.24);
        osc.stop(now + idx * 0.24 + 0.9);
      });
    } catch (e) {}
  }

  const sofaPhotoDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open('CabinSofaDB', 1);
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
          tx.objectStore('assets').put(dataUrl, 'sofaPhoto');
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
          const req = tx.objectStore('assets').get('sofaPhoto');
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
          tx.objectStore('assets').delete('sofaPhoto');
          tx.oncomplete = resolve;
        });
      } catch (e) {}
      try { localStorage.removeItem(STORAGE.fallbackImg); } catch (e) {}
    }
  };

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

  function injectStyles() {
    if (document.getElementById('cabin-sofa-styles')) return;
    const style = document.createElement('style');
    style.id = 'cabin-sofa-styles';
    style.textContent = `
      #sofaOverlay {
        position: fixed;
        inset: 0;
        z-index: 38;
        background: #120e0b;
        display: none;
        opacity: 0;
        transition: opacity 0.35s ease;
        overflow: hidden;
      }
      #sofaOverlay.open {
        display: block;
        opacity: 1;
      }

      #sofaViewport {
        width: 100vw;
        height: 100dvh;
        overflow-y: auto;
        overflow-x: hidden;
        position: relative;
        scrollbar-width: none;
      }
      #sofaViewport::-webkit-scrollbar { display: none; }

      #sofaStage {
        position: relative;
        width: 100%;
        min-height: 100dvh;
        max-width: 760px;
        margin: 0 auto;
        background: #14110f;
        overflow: hidden;
        box-shadow: 0 0 60px rgba(0, 0, 0, 0.85);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      #sofaBgImg {
        width: 100%;
        height: 100dvh;
        object-fit: cover;
        object-position: center center;
        display: block;
        pointer-events: none;
        transition: filter 0.75s ease;
      }

      #sofaGrade, #sofaTint {
        position: absolute;
        inset: 0;
        pointer-events: none;
        transition: background 0.75s ease, opacity 0.75s ease;
      }
      #sofaGrade { mix-blend-mode: multiply; }

      #sofaWarmLampGlow {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background:
          radial-gradient(circle at 62% 28%, rgba(255, 214, 145, 0.44) 0%, rgba(235, 172, 88, 0.22) 34%, rgba(217, 152, 68, 0) 68%),
          radial-gradient(circle at 46% 52%, rgba(255, 224, 172, 0.26) 0%, rgba(255, 224, 172, 0) 62%);
        mix-blend-mode: screen;
        transition: opacity 0.65s ease;
      }

      #sofaTopTimerBar {
        position: fixed;
        top: calc(env(safe-area-inset-top, 0px) + 64px);
        left: 50%;
        transform: translateX(-50%);
        z-index: 42;
      }

      #sofaBottomActionBar {
        position: fixed;
        left: 50%;
        transform: translateX(-50%);
        bottom: calc(env(safe-area-inset-bottom, 0px) + 18px);
        z-index: 42;
        width: min(90vw, 340px);
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .sofa-back-btn {
        position: fixed;
        left: 14px;
        top: 50%;
        transform: translateY(-50%);
        z-index: 42;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 8px 11px 8px 8px;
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
      .sofa-back-btn:hover {
        background: rgba(40, 29, 20, 0.94);
        border-color: rgba(217, 167, 96, 0.8);
      }
      body.hide-labels .sofa-back-text { display: none; }
      body.hide-labels .sofa-back-btn { padding: 9px; }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById('sofaOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'sofaOverlay';
    overlay.setAttribute('aria-label', '沙發陪伴角落');

    overlay.innerHTML = `
      <div id="sofaTopTimerBar" class="hidden glass-pill rounded-full px-4 py-1.5 flex items-center gap-2 text-xs text-parchment shadow-xl">
        <span id="sofaTopIcon">📖</span>
        <span id="sofaTopActLabel" class="font-serif text-cedar">一起看書</span>
        <span id="sofaTopCountdown" class="font-serif text-sm sm:text-base font-semibold tabular-nums text-brass">25:00</span>
      </div>

      <div id="sofaBottomActionBar" class="hidden">
        <button id="btnSofaTopChange" type="button" class="glass-pill py-2.5 px-3 rounded-2xl text-xs font-serif font-medium text-parchment hover:bg-white/15 transition text-center shadow-lg">
          重選
        </button>
        <button id="btnSofaTopPause" type="button" class="py-2.5 px-3 rounded-2xl bg-brass text-espresso hover:opacity-95 text-xs font-serif font-semibold transition text-center shadow-lg">
          暫停
        </button>
      </div>

      <div class="fixed top-28 right-3 z-[43] flex flex-col gap-2">
        <button id="btnSofaLampToggle" type="button" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center transition" title="開關沙發暖黃立燈" aria-label="開關沙發暖黃立燈">
          <svg id="sofaLampSvg" class="w-4 h-4 text-brass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18h6" />
            <path d="M10 22h4" />
            <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
          </svg>
        </button>

        <button id="btnSofaPhotoSettings" type="button" class="glass-pill rounded-full w-9 h-9 flex items-center justify-center text-parchment hover:bg-white/10 transition" title="更換沙發合照底圖" aria-label="設定沙發底圖">
          <svg class="w-4 h-4 text-brass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </button>
      </div>

      <input id="sofaImageInput" type="file" accept="image/*" class="hidden" />

      <button id="btnBackFromSofa" class="sofa-back-btn" aria-label="回到客廳" title="回到客廳">
        <svg class="w-4 h-4 text-brass shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        <span class="sofa-back-text font-serif text-xs tracking-wider">回到客廳</span>
      </button>

      <div id="sofaViewport">
        <div id="sofaStage">
          <img id="sofaBgImg" alt="霽初與晏聿的沙發角落" draggable="false" />

          <div id="sofaFallbackBg" class="hidden absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#231913] via-[#1a130e] to-[#120d09]">
            <p class="font-serif text-base text-parchment/90 mb-2">還沒放上你們一起坐在沙發上的照片</p>
            <p class="text-xs text-cedar mb-4">選取照片後會永久保存在瀏覽器裡，隨時都能窩在這裡</p>
            <button id="btnSofaFallbackPick" class="px-4 py-2 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition">
              選取沙發合照
            </button>
          </div>

          <div id="sofaGrade"></div>
          <div id="sofaTint"></div>
          <div id="sofaWarmLampGlow"></div>
        </div>
      </div>

      <div id="sofaChoiceModal" class="fixed inset-0 z-[52] hidden items-center justify-center p-4 bg-black/62 backdrop-blur-[4px]">
        <div class="glass-panel rounded-2xl w-full max-w-sm p-5 space-y-4 text-sm">
          <div class="flex items-center justify-between border-b border-brass/20 pb-3">
            <div>
              <h3 id="sofaModalTitle" class="font-serif text-base font-semibold text-parchment">窩在沙發上，想一起做什麼？</h3>
              <p id="sofaModalSub" class="text-[11px] text-cedar mt-0.5">挑一件此刻最想做的事就好</p>
            </div>
            <button id="btnCloseSofaChoice" class="p-1 rounded-lg hover:bg-white/10 text-cedar" title="先單純看看合照">✕</button>
          </div>

          <div id="sofaStepActivity" class="space-y-2"></div>

          <div id="sofaStepDuration" class="hidden space-y-3">
            <div class="grid grid-cols-2 gap-2" id="sofaDurationGrid"></div>
            <div class="flex items-center justify-between pt-1">
              <button id="btnSofaBackStep" class="text-xs text-cedar hover:text-parchment transition">‹ 重選活動</button>
              <span class="text-[11px] text-cedar/80">點選時間立即開始</span>
            </div>
          </div>
        </div>
      </div>

      <div id="sofaPhotoModal" class="fixed inset-0 z-[55] hidden items-center justify-center p-4 bg-black/68 backdrop-blur-[4px]">
        <div class="glass-panel rounded-2xl w-full max-w-sm p-5 space-y-4 text-sm">
          <div class="flex items-center justify-between border-b border-brass/20 pb-3">
            <h3 class="font-serif text-base font-semibold text-parchment">沙發合照設定</h3>
            <button id="btnCloseSofaPhotoModal" class="p-1 rounded-lg hover:bg-white/10 text-cedar">✕</button>
          </div>
          <p class="text-xs text-cedar leading-relaxed">
            選取你們一起坐在沙發上的照片後，會以原解析度保存在瀏覽器（IndexedDB），重新整理不會消失。
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <button id="btnSofaPickPhoto" class="px-4 py-2 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition">
              選取／更換照片
            </button>
            <button id="btnSofaResetPhoto" class="px-3.5 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-xs text-cedar hover:text-parchment transition">
              清除照片
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
  }

  async function initSofaImage() {
    const img = document.getElementById('sofaBgImg');
    const fallback = document.getElementById('sofaFallbackBg');

    const candidates = [];
    const saved = await sofaPhotoDB.load();
    if (saved) candidates.push(saved);
    candidates.push('./sofa_room.jpg');

    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
        return;
      }
      img.src = candidates[idx++];
    };

    img.onload = () => {
      img.classList.remove('hidden');
      fallback.classList.add('hidden');
    };
    img.onerror = tryNext;
    tryNext();
  }

  function handleSofaFile(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      await sofaPhotoDB.save(dataUrl);
      document.getElementById('sofaBgImg').src = dataUrl;
      notify('已載入沙發合照並永久保存');
    };
    reader.readAsDataURL(file);
  }

  function updateSofaLampButtonUI() {
    const btn = document.getElementById('btnSofaLampToggle');
    const svg = document.getElementById('sofaLampSvg');
    if (!btn || !svg) return;
    if (state.lampOn) {
      btn.style.borderColor = 'rgba(217, 167, 96, 0.78)';
      btn.style.boxShadow = '0 0 14px rgba(217, 167, 96, 0.38)';
      svg.classList.remove('text-cedar');
      svg.classList.add('text-brass');
    } else {
      btn.style.borderColor = 'rgba(217, 167, 96, 0.25)';
      btn.style.boxShadow = 'none';
      svg.classList.remove('text-brass');
      svg.classList.add('text-cedar');
    }
  }

  function syncAtmosphereFromLivingRoom() {
    const { timeOfDay, weather } = getLivingRoomState();
    const img = document.getElementById('sofaBgImg');
    const grade = document.getElementById('sofaGrade');
    const tint = document.getElementById('sofaTint');
    const glow = document.getElementById('sofaWarmLampGlow');
    if (!img || !grade || !tint) return;

    const lampOn = Boolean(state.lampOn);
    updateSofaLampButtonUI();

    if (glow) glow.style.opacity = '0';

    if (lampOn) {
      const isNightLike = timeOfDay === 'night' || timeOfDay === 'dusk';
      img.style.filter = isNightLike
        ? 'brightness(0.86) contrast(1.04) saturate(1.06)'
        : 'brightness(0.96) contrast(1.01) saturate(1.04)';
      grade.style.background = isNightLike
        ? 'linear-gradient(180deg, rgba(92, 56, 36, 0.34), rgba(44, 28, 18, 0.28))'
        : 'linear-gradient(180deg, rgba(98, 62, 42, 0.14), rgba(42, 26, 18, 0.10))';
      tint.style.background = isNightLike
        ? 'rgba(235, 152, 78, 0.11)'
        : 'rgba(235, 165, 92, 0.06)';
    } else {
      if (timeOfDay === 'morning') {
        img.style.filter = 'brightness(1.02) contrast(0.98) saturate(0.98)';
        grade.style.background = 'linear-gradient(180deg, rgba(185, 212, 222, 0.18), rgba(235, 224, 208, 0.05))';
        tint.style.background = 'rgba(205, 225, 230, 0.05)';
      } else if (timeOfDay === 'afternoon') {
        img.style.filter = 'brightness(0.98) contrast(1.0) saturate(1.0)';
        grade.style.background = 'transparent';
        tint.style.background = weather === 'breeze' ? 'rgba(255, 224, 175, 0.08)' : 'transparent';
      } else if (timeOfDay === 'dusk') {
        img.style.filter = 'brightness(0.76) contrast(1.05) saturate(1.02)';
        grade.style.background = 'linear-gradient(180deg, rgba(98, 58, 40, 0.42), rgba(35, 24, 20, 0.36))';
        tint.style.background = 'rgba(232, 138, 68, 0.08)';
      } else {
        img.style.filter = 'brightness(0.54) contrast(1.08) saturate(0.90)';
        grade.style.background = 'linear-gradient(180deg, rgba(16, 22, 38, 0.70), rgba(12, 16, 26, 0.62))';
        tint.style.background = 'rgba(18, 25, 42, 0.22)';
      }
    }
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function openChoiceModal(step = 'activity') {
    state.step = step;
    const modal = document.getElementById('sofaChoiceModal');
    const stepAct = document.getElementById('sofaStepActivity');
    const stepDur = document.getElementById('sofaStepDuration');
    const titleEl = document.getElementById('sofaModalTitle');
    const subEl = document.getElementById('sofaModalSub');
    const presentNow = isYanYuPresentNow();

    if (step === 'activity') {
      titleEl.textContent = presentNow
        ? '窩在沙發上，想一起做什麼？'
        : '晏聿暫時出門了，想在沙發上做什麼？';
      subEl.textContent = presentNow
        ? '挑一件此刻最想做的事就好'
        : '他出門前已經先把毛毯搭在扶手上了';
      stepAct.classList.remove('hidden');
      stepDur.classList.add('hidden');

      stepAct.innerHTML = ACTIVITIES.map(act => `
        <button type="button" data-act-id="${act.id}" class="sofa-act-choice w-full text-left p-3 rounded-xl bg-black/28 hover:bg-brass/20 border border-white/12 hover:border-brass/60 transition flex items-center gap-3">
          <span class="text-xl shrink-0">${act.icon}</span>
          <div class="min-w-0">
            <div class="font-serif text-sm font-semibold text-parchment">${presentNow ? act.label : act.soloLabel}</div>
            <div class="text-[11px] text-cedar truncate mt-0.5">${presentNow ? act.desc : act.soloDesc}</div>
          </div>
        </button>
      `).join('');

      stepAct.querySelectorAll('.sofa-act-choice').forEach(btn => {
        btn.onclick = () => {
          const found = ACTIVITIES.find(a => a.id === btn.dataset.actId);
          if (found) state.selectedAct = found;
          emitReadingChange();
          openChoiceModal('duration');
        };
      });
    } else {
      titleEl.textContent = `${state.selectedAct.icon} ${getDisplayActLabel(state.selectedAct)} · 要進行多久？`;
      subEl.textContent = '選好時間後，上方會顯示時間、下方可控制重選與暫停';
      stepAct.classList.add('hidden');
      stepDur.classList.remove('hidden');

      const grid = document.getElementById('sofaDurationGrid');
      grid.innerHTML = DURATIONS.map(d => `
        <button type="button" data-dur-min="${d.min}" class="sofa-dur-choice p-3 rounded-xl bg-black/28 hover:bg-brass/20 border border-white/12 hover:border-brass/60 transition text-left">
          <div class="font-serif text-sm font-semibold text-brass">${d.label}</div>
          <div class="text-[10px] text-cedar mt-0.5">${d.sub}</div>
        </button>
      `).join('');

      grid.querySelectorAll('.sofa-dur-choice').forEach(btn => {
        btn.onclick = () => {
          const mins = Number(btn.dataset.durMin);
          startCompanionSession(mins);
        };
      });
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeChoiceModal() {
    const modal = document.getElementById('sofaChoiceModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function stopSofaTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.isRunning = false;
  }

  function updateTopTimerBarUI() {
    const bar = document.getElementById('sofaTopTimerBar');
    const bottomBar = document.getElementById('sofaBottomActionBar');
    if (!bar) return;
    bar.classList.remove('hidden');
    if (bottomBar) bottomBar.classList.toggle('hidden', !state.isOpen);

    document.getElementById('sofaTopIcon').textContent = state.selectedAct.icon;
    document.getElementById('sofaTopActLabel').textContent = getDisplayActLabel(state.selectedAct);
    document.getElementById('sofaTopCountdown').textContent = state.selectedMin === 0
      ? formatMMSS(state.elapsedSec)
      : formatMMSS(state.remainingSec);

    const pauseBtn = document.getElementById('btnSofaTopPause');
    if (pauseBtn) {
      if (state.selectedMin > 0 && state.remainingSec <= 0) {
        pauseBtn.textContent = '再一輪';
      } else {
        pauseBtn.textContent = state.isRunning ? '暫停' : '繼續';
      }
    }
  }

  function startCompanionSession(mins) {
    stopSofaTimer();
    closeChoiceModal();

    state.selectedMin = mins;
    state.remainingSec = mins * 60;
    state.elapsedSec = 0;
    state.isRunning = true;

    const lines = resolveSessionLines(state.selectedAct);

    updateTopTimerBarUI();
    emitReadingChange();
    notify(lines.startWhisper);

    state.timerId = setInterval(() => {
      if (!state.isRunning) return;
      state.elapsedSec += 1;

      if (state.selectedMin === 0) {
        document.getElementById('sofaTopCountdown').textContent = formatMMSS(state.elapsedSec);
      } else {
        state.remainingSec -= 1;
        document.getElementById('sofaTopCountdown').textContent = formatMMSS(state.remainingSec);

        if (state.remainingSec <= 0) {
          stopSofaTimer();
          updateTopTimerBarUI();
          emitReadingChange();
          playCompletionSound(state.selectedAct.chimeType);
          const endLines = resolveSessionLines(state.selectedAct);
          notify(endLines.endWhisper);
        }
      }
    }, 1000);
  }

  function bindEvents() {
    document.getElementById('btnBackFromSofa').onclick = () => closeSofa();

    document.getElementById('btnSofaLampToggle').onclick = () => {
      state.lampOn = !state.lampOn;
      try { localStorage.setItem(STORAGE.lampPref, state.lampOn ? '1' : '0'); } catch (e) {}
      syncAtmosphereFromLivingRoom();
      notify(state.lampOn ? '已點亮沙發旁的暖黃立燈' : '已調暗沙發立燈');
    };

    const imgInput = document.getElementById('sofaImageInput');
    const pickPhoto = () => imgInput.click();
    document.getElementById('btnSofaFallbackPick').onclick = pickPhoto;
    document.getElementById('btnSofaPickPhoto').onclick = pickPhoto;

    imgInput.addEventListener('change', e => {
      if (e.target.files[0]) handleSofaFile(e.target.files[0]);
      e.target.value = '';
    });

    const photoModal = document.getElementById('sofaPhotoModal');
    document.getElementById('btnSofaPhotoSettings').onclick = () => {
      photoModal.classList.remove('hidden');
      photoModal.classList.add('flex');
    };
    document.getElementById('btnCloseSofaPhotoModal').onclick = () => {
      photoModal.classList.add('hidden');
      photoModal.classList.remove('flex');
    };
    photoModal.addEventListener('click', e => {
      if (e.target === photoModal) {
        photoModal.classList.add('hidden');
        photoModal.classList.remove('flex');
      }
    });

    document.getElementById('btnSofaResetPhoto').onclick = async () => {
      await sofaPhotoDB.clear();
      initSofaImage();
      photoModal.classList.add('hidden');
      photoModal.classList.remove('flex');
      notify('已清除沙發合照');
    };

    document.getElementById('btnCloseSofaChoice').onclick = closeChoiceModal;
    document.getElementById('btnSofaBackStep').onclick = () => openChoiceModal('activity');

    document.getElementById('btnSofaTopChange').onclick = () => {
      stopSofaTimer();
      emitReadingChange();
      openChoiceModal('activity');
    };

    document.getElementById('btnSofaTopPause').onclick = () => {
      if (state.selectedMin > 0 && state.remainingSec <= 0) {
        startCompanionSession(state.selectedMin);
        return;
      }
      state.isRunning = !state.isRunning;
      updateTopTimerBarUI();
      emitReadingChange();
    };

    window.addEventListener('cabin:atmosphere-change', syncAtmosphereFromLivingRoom);
  }

  function openSofa() {
    injectStyles();
    buildDOM();
    if (!openSofa._bound) {
      openSofa._bound = true;
      bindEvents();
      initSofaImage();
    }

    if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
      window.YANYU_DATA.touchInteractionTime(false);
    }

    const overlay = document.getElementById('sofaOverlay');
    overlay.classList.add('open');
    state.isOpen = true;
    const bottomBar = document.getElementById('sofaBottomActionBar');
    if (bottomBar && !document.getElementById('sofaTopTimerBar').classList.contains('hidden')) {
      bottomBar.classList.remove('hidden');
    }
    syncAtmosphereFromLivingRoom();
    emitReadingChange();

    if (!state.isRunning && state.elapsedSec === 0) {
      openChoiceModal('activity');
    }
  }

  function closeSofa() {
    const overlay = document.getElementById('sofaOverlay');
    if (overlay) overlay.classList.remove('open');
    const bottomBar = document.getElementById('sofaBottomActionBar');
    if (bottomBar) bottomBar.classList.add('hidden');
    state.isOpen = false;
    emitReadingChange();
  }

  window.CabinSofa = {
    open: openSofa,
    close: closeSofa,
    getReadingState
  };
})();
