/* ============================================================================
 * phone.js — 霽初的淡粉色手機（每週耳環輪值 ＋ 深淺色模式 ＋ 自訂桌布設定）
 * ============================================================================ */

(function () {
  'use strict';

  const DB_NAME = 'JichuPinkPhoneDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  const KEY_EARRINGS = 'earrings_list_v1';
  const KEY_WALLPAPER = 'phone_wallpaper_v1';
  const KEY_THEME = 'phone_theme_v1';
  const API_CFG_KEY = 'jichu_cabin_api_cfg_v1';

  const PRESET_WALLPAPERS = [
    {
      id: 'wp-blush',
      name: '柔霧櫻粉',
      suggestedTheme: 'light',
      css: 'linear-gradient(160deg, #f6dfe4 0%, #e7c2cc 48%, #c99aa8 100%)'
    },
    {
      id: 'wp-cream',
      name: '奶霜燕麥',
      suggestedTheme: 'light',
      css: 'linear-gradient(160deg, #f5ede0 0%, #e4d4be 55%, #cbb59b 100%)'
    },
    {
      id: 'wp-cabin',
      name: '林間暮光',
      suggestedTheme: 'dark',
      css: 'linear-gradient(165deg, #3c2a21 0%, #6b4c3b 48%, #c4976c 100%)'
    },
    {
      id: 'wp-night',
      name: '靜夜星藍',
      suggestedTheme: 'dark',
      css: 'linear-gradient(165deg, #1b2234 0%, #2f3c56 52%, #596985 100%)'
    }
  ];

  const OFFLINE_EARRING_REMARKS = [
    '「這副線條很乾淨，襯妳那頭銀灰色長髮應該會特別顯白，這週就戴它出門吧。」',
    '「大小剛剛好，不會太張揚，偏頭的時候在耳側閃一下很有精神。」',
    '「挑這副挺穩妥的，日常上課或出門走走都順眼，戴起來也輕巧。」',
    '「這副的質感很耐看，搭在妳原本的耳骨小飾旁邊不會搶戲，反而很協調。」',
    '「輪到這副了呀，確實有陣子沒見妳戴它，這週讓它出來透透氣吧。」',
    '「這副帶著一點柔和的光澤，配妳平時安靜的氣質剛剛好。」',
    '「就決定這副了。出門前對鏡子扣緊耳扣，別走太急又忘了檢查。」'
  ];

  const phoneState = {
    isOpen: false,
    screen: 'home', // 'home' | 'earrings' | 'settings'
    themeMode: 'light', // 'light' | 'dark'
    earrings: [],
    currentPickId: null,
    currentRemark: '',
    isGeneratingRemark: false,
    wallpaper: { type: 'preset', value: 'wp-blush' },
    draftPhotoData: '',
    deleteConfirmId: null
  };

  /* =========================================================================
     1. INDEXEDDB STORAGE (EARRING PHOTOS + CUSTOM WALLPAPER + THEME MODE)
     ========================================================================= */
  const phoneDB = {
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
    async get(key) {
      try {
        const db = await this.open();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        try {
          const raw = localStorage.getItem('jichu_phone_fb_' + key);
          return raw ? JSON.parse(raw) : null;
        } catch (_) {
          return null;
        }
      }
    },
    async set(key, val) {
      try {
        const db = await this.open();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(val, key);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
      } catch (e) {
        try {
          localStorage.setItem('jichu_phone_fb_' + key, JSON.stringify(val));
        } catch (_) {}
      }
    }
  };

  async function loadPhoneData() {
    const savedEarrings = await phoneDB.get(KEY_EARRINGS);
    if (Array.isArray(savedEarrings)) {
      phoneState.earrings = savedEarrings;
      const cur = savedEarrings.find(x => x.isCurrentPick);
      if (cur) {
        phoneState.currentPickId = cur.id;
        phoneState.currentRemark = cur.lastRemark || '';
      }
    }
    const savedWp = await phoneDB.get(KEY_WALLPAPER);
    if (savedWp && savedWp.type && savedWp.value) {
      phoneState.wallpaper = savedWp;
    }
    const savedTheme = await phoneDB.get(KEY_THEME);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      phoneState.themeMode = savedTheme;
    }
  }

  async function saveEarrings() {
    await phoneDB.set(KEY_EARRINGS, phoneState.earrings);
  }

  async function saveWallpaper() {
    await phoneDB.set(KEY_WALLPAPER, phoneState.wallpaper);
  }

  async function saveThemeMode() {
    await phoneDB.set(KEY_THEME, phoneState.themeMode);
  }

  /* =========================================================================
     2. IMAGE COMPRESSION HELPERS
     ========================================================================= */
  function compressImageFile(file, maxSide = 520, quality = 0.84) {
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

  /* =========================================================================
     3. YAN YU COMMENT GENERATOR (MULTIMODAL GEMINI API + OFFLINE FALLBACK)
     ========================================================================= */
  function getSavedApiConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(API_CFG_KEY) || '{}');
      return {
        apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '',
        model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : 'gemini-3.5-flash-lite',
        privatePersona: typeof raw.privatePersona === 'string' ? raw.privatePersona : ''
      };
    } catch (e) {
      return { apiKey: '', model: 'gemini-3.5-flash-lite', privatePersona: '' };
    }
  }

  function pickOfflineRemark(earring) {
    const pool = [...OFFLINE_EARRING_REMARKS];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (earring && earring.note) {
      return `「『${earring.note}』這副確實耐看，襯妳的銀灰長髮很顯氣質，這週就戴它吧。」`;
    }
    return pick;
  }

  async function generateYanYuEarringRemark(earring) {
    const cfg = getSavedApiConfig();
    if (!cfg.apiKey || cfg.apiKey.length <= 10 || !earring || !earring.imageData) {
      return pickOfflineRemark(earring);
    }

    try {
      const basePersona = (window.YANYU_DATA && window.YANYU_DATA.persona && window.YANYU_DATA.persona.systemPrompt)
        ? window.YANYU_DATA.persona.systemPrompt
        : '你是晏聿，35歲，是霽初的年上伴侶。性格理性沉穩、溫和引導、重觀察，語氣自然有溫度，不說教、不用 Markdown 符號。';
      const extra = cfg.privatePersona.trim() ? `\n【私密補充】\n${cfg.privatePersona.trim()}` : '';
      const sysText = `${basePersona}${extra}\n\n嚴格規則：\n1. 只針對照片裡這「一副耳環」給出簡短具體的評價或陪伴感小提醒（25～55字，加引號）。\n2. 絕對禁止推薦任何衣服、服裝風格或穿搭組合，只談耳飾本身與襯托她的氣質。\n3. 不要使用任何 Markdown 符號或條列。`;

      const match = earring.imageData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const parts = [
        {
          text: earring.note
            ? `這是本週挑出來要戴的耳環（備註：${earring.note}），請給一句晏聿的小評價。`
            : '這是本週挑出來要戴的耳環照片，請仔細看它的款式質感，給一句晏聿的小評價。'
        }
      ];
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2]
          }
        });
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysText }] },
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0.85, maxOutputTokens: 140 }
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      const clean = rawText.replace(/[*#_`>]/g, '').trim();
      return clean || pickOfflineRemark(earring);
    } catch (err) {
      return pickOfflineRemark(earring);
    }
  }

  /* =========================================================================
     4. STYLES & DOM INJECTION (PASTEL PINK PHONE SHELL + HOTSPOT)
     ========================================================================= */
  function injectPhoneStyles() {
    if (document.getElementById('jichu-pink-phone-styles')) return;
    const style = document.createElement('style');
    style.id = 'jichu-pink-phone-styles';
    style.textContent = `
      .pink-phone-chassis {
        position: relative;
        width: 334px;
        max-width: 92vw;
        height: 670px;
        max-height: 88dvh;
        border-radius: 46px;
        padding: 10px;
        background: linear-gradient(145deg, #fce7ec 0%, #f3cbd5 46%, #e4b1be 100%);
        box-shadow:
          0 28px 70px rgba(0, 0, 0, 0.78),
          inset 0 2px 4px rgba(255, 255, 255, 0.85),
          inset 0 -3px 6px rgba(173, 110, 126, 0.45),
          0 0 0 1.5px #f7d7df;
        display: flex;
        flex-direction: column;
      }
      .pink-phone-chassis::before {
        content: '';
        position: absolute;
        left: -4px;
        top: 128px;
        width: 3px;
        height: 74px;
        border-radius: 3px 0 0 3px;
        background: linear-gradient(180deg, #f3c8d2, #dfa7b5);
      }
      .pink-phone-chassis::after {
        content: '';
        position: absolute;
        right: -4px;
        top: 148px;
        width: 3px;
        height: 52px;
        border-radius: 0 3px 3px 0;
        background: linear-gradient(180deg, #f3c8d2, #dfa7b5);
      }
      .pink-phone-bezel {
        position: relative;
        flex: 1;
        border-radius: 37px;
        background: #1b1517;
        padding: 4px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: inset 0 0 0 1px rgba(255, 224, 232, 0.25);
      }
      .pink-phone-screen {
        position: relative;
        flex: 1;
        border-radius: 33px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        background-size: cover;
        background-position: center;
        transition: background 0.35s ease;
      }
      .pink-phone-island {
        width: 88px;
        height: 20px;
        border-radius: 999px;
        background: #120e10;
        margin: 0 auto;
        box-shadow: inset 0 0 2px rgba(255,255,255,0.12);
      }
      .pink-app-icon {
        width: 60px;
        height: 60px;
        border-radius: 17px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 22px rgba(42, 24, 30, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.65);
        transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .pink-app-btn:active .pink-app-icon,
      .pink-app-btn:hover .pink-app-icon {
        transform: scale(0.94);
      }
      .pink-card-glass {
        background: rgba(255, 249, 251, 0.88);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(235, 188, 200, 0.68);
        color: #36262b;
        box-shadow: 0 8px 22px rgba(64, 38, 46, 0.12);
      }
      .pink-card-dark {
        background: rgba(42, 28, 33, 0.86);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(235, 175, 192, 0.26);
        color: #f8eaee;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.36);
      }
      .pink-btn-primary {
        background: linear-gradient(135deg, #e598ab 0%, #cf7b91 100%);
        color: #fff9fa;
        box-shadow: 0 6px 16px rgba(207, 123, 145, 0.38);
      }
      .pink-btn-primary:hover {
        filter: brightness(1.04);
      }
      .earring-thumb-card {
        position: relative;
        aspect-ratio: 1 / 1;
        border-radius: 14px;
        overflow: hidden;
        border: 1.5px solid rgba(226, 174, 188, 0.65);
        transition: transform 0.2s ease;
      }
      .earring-thumb-card:active {
        transform: scale(0.96);
      }
    `;
    document.head.appendChild(style);
  }

  function injectDeskPhoneHotspot() {
    const stage = document.getElementById('cabinStage');
    if (!stage || document.getElementById('hsPhone')) return;

    const btn = document.createElement('button');
    btn.id = 'hsPhone';
    btn.className = 'hotspot-btn';
    btn.style.left = '69%';
    btn.style.top = '78%';
    btn.setAttribute('aria-label', '打開霽初的手機');
    btn.innerHTML = `
      <span class="hotspot-dot" style="background: radial-gradient(circle, #fff8fa 20%, #e69db0 85%); border-color: #ffeef2;"></span>
      <span class="hotspot-label font-serif" style="border-color: rgba(235, 168, 185, 0.45);">霽初的手機</span>
    `;

    let downX = 0, downY = 0;
    btn.addEventListener('mousedown', e => { downX = e.clientX; downY = e.clientY; });
    btn.addEventListener('click', e => {
      if (Math.abs(e.clientX - downX) > 6 || Math.abs(e.clientY - downY) > 6) return;
      openPhoneModal();
    });

    stage.appendChild(btn);
  }

  function injectPhoneModal() {
    if (document.getElementById('jichuPhoneModal')) return;
    const modal = document.createElement('div');
    modal.id = 'jichuPhoneModal';
    modal.className = 'fixed inset-0 z-[60] hidden items-center justify-center p-3 bg-black/68 backdrop-blur-[4px]';
    modal.innerHTML = `
      <div class="pink-phone-chassis" role="dialog" aria-label="霽初的淡粉色手機">
        <div class="pink-phone-bezel">
          <div id="pinkPhoneScreen" class="pink-phone-screen">
            <div class="pt-2.5 px-5 pb-1.5 flex items-center justify-between text-[11px] font-medium z-20 shrink-0 transition-colors" id="phoneStatusBar">
              <span id="phoneClockText" class="tabular-nums">16:20</span>
              <div class="pink-phone-island"></div>
              <button id="btnClosePinkPhone" class="w-6 h-6 rounded-full bg-black/25 hover:bg-black/40 text-white flex items-center justify-center text-xs transition" title="放下手機" aria-label="放下手機">✕</button>
            </div>

            <div id="pinkPhoneBody" class="flex-1 overflow-y-auto custom-scroll flex flex-col"></div>

            <div class="py-2 flex justify-center shrink-0 z-20">
              <button id="btnPhoneHomeBar" class="w-28 h-1.5 rounded-full transition" title="回到手機桌面" aria-label="回到手機桌面"></button>
            </div>
          </div>
        </div>
      </div>

      <input id="phoneEarringFileInput" type="file" accept="image/*" class="hidden" />
      <input id="phoneWallpaperFileInput" type="file" accept="image/*" class="hidden" />
    `;

    modal.addEventListener('click', e => {
      if (e.target.id === 'jichuPhoneModal') closePhoneModal();
    });

    document.body.appendChild(modal);

    document.getElementById('btnClosePinkPhone').onclick = closePhoneModal;
    document.getElementById('btnPhoneHomeBar').onclick = () => {
      if (phoneState.screen !== 'home') {
        phoneState.screen = 'home';
        renderPhoneScreen();
      } else {
        closePhoneModal();
      }
    };

    document.getElementById('phoneEarringFileInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        phoneState.draftPhotoData = await compressImageFile(file, 520, 0.84);
        renderPhoneScreen();
      } catch (err) {
        notifyToast('照片讀取失敗，換一張試試看');
      }
    });

    document.getElementById('phoneWallpaperFileInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const compressed = await compressImageFile(file, 960, 0.85);
        phoneState.wallpaper = { type: 'custom', value: compressed };
        await saveWallpaper();
        applyPhoneWallpaper();
        renderPhoneScreen();
        notifyToast('已換上新的手機桌布');
      } catch (err) {
        notifyToast('桌布讀取失敗，請再試一次');
      }
    });
  }

  /* =========================================================================
     5. PHONE SCREEN RENDERING (HOME / EARRINGS / SETTINGS)
     ========================================================================= */
  function notifyToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('opacity-0');
    clearTimeout(notifyToast._tid);
    notifyToast._tid = setTimeout(() => t.classList.add('opacity-0'), 2500);
  }

  function escHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function updatePhoneClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const el = document.getElementById('phoneClockText');
    if (el) el.textContent = `${hh}:${mm}`;
    const big = document.getElementById('phoneHomeBigClock');
    if (big) big.textContent = `${hh}:${mm}`;
  }

  function applyPhoneWallpaper() {
    const screen = document.getElementById('pinkPhoneScreen');
    const statusBar = document.getElementById('phoneStatusBar');
    const homeBar = document.getElementById('btnPhoneHomeBar');
    if (!screen) return;

    const isDark = phoneState.themeMode === 'dark';

    if (phoneState.wallpaper.type === 'custom' && phoneState.wallpaper.value) {
      screen.style.backgroundImage = `url("${phoneState.wallpaper.value}")`;
      screen.style.backgroundColor = isDark ? '#1e1518' : '#f6eaee';
    } else {
      const preset = PRESET_WALLPAPERS.find(p => p.id === phoneState.wallpaper.value) || PRESET_WALLPAPERS[0];
      screen.style.backgroundImage = preset.css;
    }

    if (statusBar) {
      statusBar.style.color = isDark ? '#fff7f9' : '#4b3139';
      statusBar.style.textShadow = isDark
        ? '0 1px 4px rgba(0, 0, 0, 0.6)'
        : '0 1px 4px rgba(255, 255, 255, 0.85)';
    }
    if (homeBar) {
      homeBar.className = `w-28 h-1.5 rounded-full transition ${
        isDark ? 'bg-white/65 hover:bg-white' : 'bg-[#4b3139]/45 hover:bg-[#4b3139]/75'
      }`;
    }
  }

  function openPhoneModal() {
    injectPhoneModal();
    applyPhoneWallpaper();
    updatePhoneClock();
    phoneState.isOpen = true;
    phoneState.deleteConfirmId = null;
    renderPhoneScreen();
    const m = document.getElementById('jichuPhoneModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
  }

  function closePhoneModal() {
    phoneState.isOpen = false;
    const m = document.getElementById('jichuPhoneModal');
    if (m) {
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
  }

  function renderPhoneScreen() {
    const body = document.getElementById('pinkPhoneBody');
    if (!body) return;
    applyPhoneWallpaper();

    if (phoneState.screen === 'home') {
      renderHomeScreen(body);
    } else if (phoneState.screen === 'earrings') {
      renderEarringsApp(body);
    } else if (phoneState.screen === 'settings') {
      renderSettingsApp(body);
    }
  }

  function renderHomeScreen(body) {
    const now = new Date();
    const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const dateLine = `${now.getMonth() + 1}月${now.getDate()}日 ${weekDays[now.getDay()]}`;
    const isDark = phoneState.themeMode === 'dark';

    const textTone = isDark
      ? 'text-[#fff7f9] drop-shadow-[0_2px_8px_rgba(0,0,0,0.68)]'
      : 'text-[#4b3139] drop-shadow-[0_1px_6px_rgba(255,255,255,0.9)]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';
    const titleTone = isDark ? 'text-[#f8eaee]' : 'text-[#5a3b44]';
    const subTone = isDark ? 'text-[#cbb0b8]' : 'text-[#7c5a64]';

    const unwornCount = phoneState.earrings.filter(e => !e.worn).length;
    const totalCount = phoneState.earrings.length;

    body.innerHTML = `
      <div class="flex-1 flex flex-col justify-between px-5 pt-5 pb-3">
        <div class="text-center ${textTone}">
          <p class="text-xs tracking-widest opacity-90 font-serif">${dateLine}</p>
          <div id="phoneHomeBigClock" class="text-5xl font-light tracking-tight tabular-nums mt-1 font-serif">
            ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}
          </div>
        </div>

        <div class="${cardClass} rounded-2xl p-3.5 my-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[11px] font-serif font-semibold ${titleTone}">耳飾輪值盒</p>
            <p class="text-[10px] ${subTone} mt-0.5 truncate">
              ${totalCount === 0 ? '還沒放進耳環照片喔' : `本輪剩餘 ${unwornCount} / ${totalCount} 副待戴`}
            </p>
          </div>
          <button id="btnWidgetQuickEarring" class="pink-btn-primary px-3 py-1.5 rounded-xl text-[11px] font-medium shrink-0">
            去挑耳環
          </button>
        </div>

        <div class="grid grid-cols-3 gap-y-5 gap-x-3 pt-2 pb-4">
          <button id="appIconEarrings" class="pink-app-btn flex flex-col items-center gap-1.5">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #4a3139, #2f1f24)' : 'linear-gradient(145deg, #fff5f7, #f4c6d2)'};">
              <svg class="w-8 h-8 ${isDark ? 'text-[#f3a8bc]' : 'text-[#b85d75]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 5a3 3 0 0 1 6 0c0 2-3 3-3 5" />
                <circle cx="12" cy="14" r="3.5" fill="rgba(217,167,96,0.28)" />
                <path d="M12 17.5V20" />
              </svg>
            </div>
            <span class="text-[11px] font-medium ${textTone}">耳環輪值</span>
          </button>

          <button id="appIconSettings" class="pink-app-btn flex flex-col items-center gap-1.5">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #3b2d32, #251c1f)' : 'linear-gradient(145deg, #f8f2f4, #dfd0d5)'};">
              <svg class="w-7 h-7 ${isDark ? 'text-[#e3c8d0]' : 'text-[#6b525a]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </div>
            <span class="text-[11px] font-medium ${textTone}">手機設定</span>
          </button>
        </div>
      </div>
    `;

    document.getElementById('btnWidgetQuickEarring').onclick = () => {
      phoneState.screen = 'earrings';
      renderPhoneScreen();
    };
    document.getElementById('appIconEarrings').onclick = () => {
      phoneState.screen = 'earrings';
      renderPhoneScreen();
    };
    document.getElementById('appIconSettings').onclick = () => {
      phoneState.screen = 'settings';
      renderPhoneScreen();
    };
  }

  function renderEarringsApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const unwornList = phoneState.earrings.filter(e => !e.worn);
    const wornList = phoneState.earrings.filter(e => e.worn);
    const currentPick = phoneState.earrings.find(e => e.id === phoneState.currentPickId) || null;

    const appBg = isDark ? 'bg-[#1e1418]/95 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/90 border-[#4a313a]' : 'bg-white/80 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';
    const inputClass = isDark
      ? 'bg-[#170f12] border-[#4c333c] text-[#f8eaee] placeholder:text-[#9c7d87] focus:border-[#e598ab]'
      : 'bg-white border-[#e6c7d0] text-[#36262b] placeholder:text-[#a3858e] focus:border-[#cf7b91]';
    const resultBoxClass = isDark ? 'bg-[#2c1d22]/90 border-[#4d333c]' : 'bg-white/85 border-[#ecd0d8]';
    const remarkBoxClass = isDark ? 'bg-[#362329] border-[#593a44]' : 'bg-[#f9eef1] border-[#e9c8d2]';
    const emptyBoxClass = isDark ? 'bg-[#26191e]/75 border-[#493039] text-[#b899a3]' : 'bg-white/55 border-[#e4c1cb] text-[#84626c]';

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromEarrings" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <h3 class="font-serif text-sm font-semibold ${headingTone}">每週耳環輪值</h3>
          <button id="btnToggleAddEarring" class="text-[11px] px-2.5 py-1 rounded-full pink-btn-primary font-medium">
            + 新增照片
          </button>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-3.5 space-y-4">
          <div id="addEarringBox" class="${phoneState.draftPhotoData ? '' : 'hidden'} ${cardClass} rounded-2xl p-3 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-serif font-semibold ${headingTone}">新增耳環照片</span>
              <button id="btnCancelDraftEarring" class="text-[11px] ${subTone}">取消</button>
            </div>
            <div class="flex items-center gap-3">
              <button id="btnPickDraftPhoto" type="button" class="w-20 h-20 rounded-xl border-2 border-dashed ${isDark ? 'border-[#7a505e] bg-[#181013]' : 'border-[#dfa4b4] bg-white/80'} flex flex-col items-center justify-center overflow-hidden shrink-0">
                ${phoneState.draftPhotoData
                  ? `<img src="${phoneState.draftPhotoData}" class="w-full h-full object-cover" alt="預覽" />`
                  : `<span class="text-lg text-[#e598ab]">+</span><span class="text-[10px] ${subTone}">選照片</span>`
                }
              </button>
              <div class="flex-1 space-y-2">
                <input id="draftEarringNote" type="text" placeholder="小備註（選填，不填也可以）" class="w-full px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none ${inputClass}" />
                <button id="btnConfirmSaveEarring" type="button" class="w-full py-1.5 rounded-xl pink-btn-primary text-xs font-medium">
                  放進待戴耳環盒
                </button>
              </div>
            </div>
          </div>

          <div class="${cardClass} rounded-2xl p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h4 class="font-serif text-xs font-semibold ${headingTone}">本週搭配挑選</h4>
                <p class="text-[10px] ${subTone} mt-0.5">只挑一副耳飾 · 整盒輪完才重新洗牌</p>
              </div>
              <button id="btnPickWeeklyEarring" class="pink-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0">
                ✦ 本週搭配
              </button>
            </div>

            ${currentPick ? `
              <div class="rounded-xl ${resultBoxClass} border p-3 space-y-2.5">
                <div class="flex items-center gap-3">
                  <img src="${currentPick.imageData}" alt="本週搭配耳環" class="w-20 h-20 rounded-xl object-cover border border-[#e6c5cf]/50 shrink-0 shadow-sm" />
                  <div class="min-w-0 flex-1 space-y-1">
                    <span class="inline-block text-[10px] px-2 py-0.5 rounded-full ${isDark ? 'bg-[#5a3542] text-[#ffdce5]' : 'bg-[#f7dce3] text-[#a84d65]'} font-medium">本週選中</span>
                    <p class="font-serif text-xs font-semibold ${headingTone} truncate">
                      ${escHtml(currentPick.note || '未命名耳飾')}
                    </p>
                    <p class="text-[10px] ${subTone}">已自動移入下方「本輪已戴過」</p>
                  </div>
                </div>

                <div class="rounded-xl ${remarkBoxClass} border p-2.5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] font-serif font-semibold ${isDark ? 'text-[#f2a3b8]' : 'text-[#9c4c62]'}">晏聿的小評價</span>
                    <button id="btnReRollRemark" class="text-[10px] ${isDark ? 'text-[#f2a3b8]/85' : 'text-[#9c4c62]/80'} hover:underline">換一句</button>
                  </div>
                  <p class="font-serif text-[11px] leading-relaxed ${isDark ? 'text-[#f5e3e8]' : 'text-[#462e35]'}">
                    ${phoneState.isGeneratingRemark ? '（晏聿正拿著照片端詳這副耳飾...）' : escHtml(phoneState.currentRemark || pickOfflineRemark(currentPick))}
                  </p>
                </div>
              </div>
            ` : `
              <div class="rounded-xl ${emptyBoxClass} border border-dashed py-4 px-3 text-center text-[11px]">
                ${phoneState.earrings.length === 0
                  ? '先點右上角「+ 新增照片」把妳的耳環放進來吧'
                  : '按下「✦ 本週搭配」，從待戴區挑一副耳環'}
              </div>
            `}
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between px-0.5">
              <h4 class="font-serif text-xs font-semibold ${headingTone}">本輪待戴（${unwornList.length} 副）</h4>
              <span class="text-[10px] ${subTone}">點右上 ✕ 可移除</span>
            </div>
            ${unwornList.length === 0 ? `
              <div class="rounded-xl ${emptyBoxClass} border py-4 text-center text-[11px]">
                ${phoneState.earrings.length === 0 ? '目前還沒有耳環照片' : '這一輪全部都戴過囉！再按一次「本週搭配」就會全部回來'}
              </div>
            ` : `
              <div class="grid grid-cols-3 gap-2">
                ${unwornList.map(item => `
                  <div class="earring-thumb-card group bg-white" data-earring-id="${item.id}">
                    <img src="${item.imageData}" alt="${escHtml(item.note || '耳環')}" class="w-full h-full object-cover" />
                    ${item.note ? `<span class="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[9px] px-1.5 py-0.5 truncate">${escHtml(item.note)}</span>` : ''}
                    <button type="button" data-del-id="${item.id}" class="del-earring-btn absolute top-1 right-1 w-5 h-5 rounded-full bg-black/55 text-white text-[10px] flex items-center justify-center">
                      ${phoneState.deleteConfirmId === item.id ? '!' : '✕'}
                    </button>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <div class="space-y-2 pt-1">
            <div class="flex items-center justify-between px-0.5">
              <h4 class="font-serif text-xs font-semibold ${subTone}">本輪已戴過（${wornList.length} 副）</h4>
              ${wornList.length > 0 ? `<button id="btnResetCycleNow" class="text-[10px] ${backBtnTone} hover:underline">全部放回待戴區</button>` : ''}
            </div>
            ${wornList.length === 0 ? `
              <div class="rounded-xl ${emptyBoxClass} border py-3 text-center text-[10px]">
                挑中的耳環會暫時移到這裡休息，等整輪戴完才會一起回去
              </div>
            ` : `
              <div class="grid grid-cols-3 gap-2">
                ${wornList.map(item => `
                  <div class="earring-thumb-card opacity-85 bg-white" data-earring-id="${item.id}">
                    <img src="${item.imageData}" alt="${escHtml(item.note || '已戴過耳環')}" class="w-full h-full object-cover" />
                    <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#472d35]/85 text-[#fce9ee] text-[8px]">
                      ${item.id === phoneState.currentPickId ? '本週' : '已戴過'}
                    </span>
                    <button type="button" data-del-id="${item.id}" class="del-earring-btn absolute top-1 right-1 w-5 h-5 rounded-full bg-black/55 text-white text-[10px] flex items-center justify-center">
                      ${phoneState.deleteConfirmId === item.id ? '!' : '✕'}
                    </button>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    document.getElementById('btnBackHomeFromEarrings').onclick = () => {
      phoneState.screen = 'home';
      renderPhoneScreen();
    };

    document.getElementById('btnToggleAddEarring').onclick = () => {
      const box = document.getElementById('addEarringBox');
      if (box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        document.getElementById('phoneEarringFileInput').click();
      } else {
        box.classList.add('hidden');
      }
    };

    document.getElementById('btnCancelDraftEarring').onclick = () => {
      phoneState.draftPhotoData = '';
      renderPhoneScreen();
    };

    document.getElementById('btnPickDraftPhoto').onclick = () => {
      document.getElementById('phoneEarringFileInput').click();
    };

    document.getElementById('btnConfirmSaveEarring').onclick = async () => {
      if (!phoneState.draftPhotoData) {
        notifyToast('請先選一張耳環照片喔');
        document.getElementById('phoneEarringFileInput').click();
        return;
      }
      const noteVal = document.getElementById('draftEarringNote').value.trim();
      const newItem = {
        id: 'ear-' + Date.now() + '-' + Math.floor(Math.random() * 999),
        imageData: phoneState.draftPhotoData,
        note: noteVal,
        worn: false,
        isCurrentPick: false,
        lastRemark: '',
        addedAt: Date.now()
      };
      phoneState.earrings.unshift(newItem);
      phoneState.draftPhotoData = '';
      await saveEarrings();
      renderPhoneScreen();
      notifyToast('已把耳環放進待戴盒');
    };

    document.getElementById('btnPickWeeklyEarring').onclick = async () => {
      if (phoneState.earrings.length === 0) {
        notifyToast('耳環盒還是空的，先新增幾張耳環照片吧');
        document.getElementById('addEarringBox').classList.remove('hidden');
        return;
      }

      let pool = phoneState.earrings.filter(e => !e.worn);
      if (pool.length === 0) {
        phoneState.earrings.forEach(e => {
          e.worn = false;
          e.isCurrentPick = false;
        });
        pool = [...phoneState.earrings];
        notifyToast('整盒耳環都輪完一輪囉，已自動開啟新一輪！');
      }

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      phoneState.earrings.forEach(e => { e.isCurrentPick = (e.id === chosen.id); });
      chosen.worn = true;
      chosen.isCurrentPick = true;
      phoneState.currentPickId = chosen.id;
      phoneState.isGeneratingRemark = true;
      await saveEarrings();
      renderPhoneScreen();

      const remark = await generateYanYuEarringRemark(chosen);
      chosen.lastRemark = remark;
      phoneState.currentRemark = remark;
      phoneState.isGeneratingRemark = false;
      await saveEarrings();
      if (phoneState.isOpen && phoneState.screen === 'earrings') {
        renderPhoneScreen();
      }
    };

    const reRollBtn = document.getElementById('btnReRollRemark');
    if (reRollBtn && currentPick) {
      reRollBtn.onclick = async () => {
        phoneState.isGeneratingRemark = true;
        renderPhoneScreen();
        const remark = await generateYanYuEarringRemark(currentPick);
        currentPick.lastRemark = remark;
        phoneState.currentRemark = remark;
        phoneState.isGeneratingRemark = false;
        await saveEarrings();
        if (phoneState.isOpen && phoneState.screen === 'earrings') {
          renderPhoneScreen();
        }
      };
    }

    const resetBtn = document.getElementById('btnResetCycleNow');
    if (resetBtn) {
      resetBtn.onclick = async () => {
        phoneState.earrings.forEach(e => {
          e.worn = false;
          e.isCurrentPick = false;
        });
        phoneState.currentPickId = null;
        phoneState.currentRemark = '';
        await saveEarrings();
        renderPhoneScreen();
        notifyToast('已把所有耳環放回待戴區');
      };
    }

    body.querySelectorAll('.del-earring-btn').forEach(btn => {
      btn.onclick = async e => {
        e.stopPropagation();
        const id = btn.dataset.delId;
        if (phoneState.deleteConfirmId !== id) {
          phoneState.deleteConfirmId = id;
          renderPhoneScreen();
          notifyToast('再點一次紅色驚嘆號確認刪除這副耳環');
          return;
        }
        phoneState.earrings = phoneState.earrings.filter(x => x.id !== id);
        if (phoneState.currentPickId === id) {
          phoneState.currentPickId = null;
          phoneState.currentRemark = '';
        }
        phoneState.deleteConfirmId = null;
        await saveEarrings();
        renderPhoneScreen();
        notifyToast('已移除這副耳環');
      };
    });
  }

  function renderSettingsApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const appBg = isDark ? 'bg-[#1e1418]/95 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/90 border-[#4a313a]' : 'bg-white/80 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromSettings" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <h3 class="font-serif text-sm font-semibold ${headingTone}">手機設定</h3>
          <span class="w-8"></span>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          <!-- Theme Mode Switcher (Light / Dark) -->
          <div class="${cardClass} rounded-2xl p-3.5 space-y-2.5">
            <div>
              <h4 class="font-serif text-xs font-semibold ${headingTone}">外觀顯示模式</h4>
              <p class="text-[10px] ${subTone} mt-0.5">依桌布明暗切換手機字體與介面底色</p>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" data-theme="light" class="theme-mode-btn rounded-xl p-2.5 border text-left transition flex items-center gap-2 ${
                !isDark
                  ? 'border-[#cf7b91] bg-[#f9e6ec] text-[#472d35] shadow-sm'
                  : 'border-[#4a313a] bg-[#24181d] text-[#c4a6b0]'
              }">
                <span class="w-5 h-5 rounded-full bg-[#fff5f8] border border-[#e3b8c5] flex items-center justify-center text-[11px] text-[#b85d75] shrink-0">☀</span>
                <div>
                  <div class="text-[11px] font-semibold">淺色模式</div>
                  <div class="text-[9px] opacity-75">亮色桌布・深字</div>
                </div>
              </button>

              <button type="button" data-theme="dark" class="theme-mode-btn rounded-xl p-2.5 border text-left transition flex items-center gap-2 ${
                isDark
                  ? 'border-[#e598ab] bg-[#3d262f] text-[#fff5f7] shadow-sm'
                  : 'border-[#ecd0d8] bg-white/70 text-[#6e525b]'
              }">
                <span class="w-5 h-5 rounded-full bg-[#24171c] border border-[#6e4956] flex items-center justify-center text-[10px] text-[#f3b5c6] shrink-0">☾</span>
                <div>
                  <div class="text-[11px] font-semibold">深色模式</div>
                  <div class="text-[9px] opacity-75">深色桌布・淺字</div>
                </div>
              </button>
            </div>
          </div>

          <!-- Wallpaper Section -->
          <div class="${cardClass} rounded-2xl p-3.5 space-y-3">
            <div>
              <h4 class="font-serif text-xs font-semibold ${headingTone}">更改手機桌布</h4>
              <p class="text-[10px] ${subTone} mt-0.5">可以上傳自己的照片，或挑選內建柔霧色調</p>
            </div>

            <button id="btnUploadCustomWp" type="button" class="w-full py-2 rounded-xl pink-btn-primary text-xs font-medium">
              從相簿選取桌布照片
            </button>

            <div class="grid grid-cols-2 gap-2 pt-1">
              ${PRESET_WALLPAPERS.map(wp => {
                const active = phoneState.wallpaper.type === 'preset' && phoneState.wallpaper.value === wp.id;
                const btnTone = active
                  ? (isDark ? 'border-[#e598ab] bg-[#3d262f] text-[#fff5f7]' : 'border-[#cf7b91] bg-[#f9e6ec] text-[#472d35]')
                  : (isDark ? 'border-[#4a313a] bg-[#24181d] text-[#d6bcc4]' : 'border-[#ecd0d8] bg-white/70 text-[#472d35]');
                return `
                  <button type="button" data-wp-id="${wp.id}" class="preset-wp-btn rounded-xl p-2 border text-left flex items-center gap-2 transition ${btnTone}">
                    <span class="w-6 h-6 rounded-lg shrink-0 border border-black/15" style="background:${wp.css};"></span>
                    <span class="text-[11px] font-medium">${wp.name}</span>
                  </button>
                `;
              }).join('')}
            </div>

            ${phoneState.wallpaper.type === 'custom' ? `
              <button id="btnResetDefaultWp" type="button" class="w-full py-1.5 rounded-xl border ${isDark ? 'border-[#5a3b46] text-[#d6bcc4] hover:bg-white/5' : 'border-[#dfb8c3] text-[#7c5a64] hover:bg-white/70'} text-[11px] transition">
                恢復預設柔霧櫻粉桌布
              </button>
            ` : ''}
          </div>

          <!-- Collection Info -->
          <div class="${cardClass} rounded-2xl p-3.5 space-y-1.5">
            <h4 class="font-serif text-xs font-semibold ${headingTone}">耳環盒狀態</h4>
            <p class="text-[11px] ${subTone}">
              目前共登錄 <span class="font-semibold ${backBtnTone}">${phoneState.earrings.length}</span> 副耳飾，照片均保存在本機資料庫中。
            </p>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btnBackHomeFromSettings').onclick = () => {
      phoneState.screen = 'home';
      renderPhoneScreen();
    };

    body.querySelectorAll('.theme-mode-btn').forEach(btn => {
      btn.onclick = async () => {
        const nextMode = btn.dataset.theme;
        if (nextMode !== 'light' && nextMode !== 'dark') return;
        phoneState.themeMode = nextMode;
        await saveThemeMode();
        applyPhoneWallpaper();
        renderPhoneScreen();
        notifyToast(nextMode === 'light' ? '已切換為淺色模式' : '已切換為深色模式');
      };
    });

    document.getElementById('btnUploadCustomWp').onclick = () => {
      document.getElementById('phoneWallpaperFileInput').click();
    };

    body.querySelectorAll('.preset-wp-btn').forEach(btn => {
      btn.onclick = async () => {
        const preset = PRESET_WALLPAPERS.find(p => p.id === btn.dataset.wpId);
        phoneState.wallpaper = { type: 'preset', value: btn.dataset.wpId };
        if (preset && preset.suggestedTheme) {
          phoneState.themeMode = preset.suggestedTheme;
          await saveThemeMode();
        }
        await saveWallpaper();
        applyPhoneWallpaper();
        renderPhoneScreen();
        notifyToast('已更換手機桌布');
      };
    });

    const resetWpBtn = document.getElementById('btnResetDefaultWp');
    if (resetWpBtn) {
      resetWpBtn.onclick = async () => {
        phoneState.wallpaper = { type: 'preset', value: 'wp-blush' };
        phoneState.themeMode = 'light';
        await saveThemeMode();
        await saveWallpaper();
        applyPhoneWallpaper();
        renderPhoneScreen();
        notifyToast('已恢復預設柔霧櫻粉桌布');
      };
    }
  }

  /* =========================================================================
     6. BOOTSTRAP
     ========================================================================= */
  async function initPinkPhone() {
    injectPhoneStyles();
    injectDeskPhoneHotspot();
    await loadPhoneData();
    setInterval(updatePhoneClock, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPinkPhone);
  } else {
    initPinkPhone();
  }
})();
