/* ============================================================================
 * phone.js — 霽初的淡粉色手機（滿版介面 ＋ 訊息 ＋ 視訊陪讀 ＋ 月曆 ＋ 耳環 ＋ 記帳 ＋ 設定）
 * ============================================================================ */

(function () {
  'use strict';

  const DB_NAME = 'JichuPinkPhoneDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  const KEY_EARRINGS = 'earrings_list_v1';
  const KEY_WALLPAPER = 'phone_wallpaper_v1';
  const KEY_THEME = 'phone_theme_v1';
  const KEY_EXPENSES = 'expenses_list_v1';
  const KEY_CHAT = 'chat_messages_v1';
  const KEY_EVENTS = 'calendar_events_v1';
  const KEY_YANYU_CAM_POOL = 'yanyu_video_pool_v1';
  const KEY_JICHU_CAM_SELF = 'jichu_video_self_v1';
  const KEY_USER_PRESENCE = 'jichu_cabin_user_presence';
  const KEY_UNREAD_LS = 'jichu_cabin_phone_unread_v1';
  const KEY_CAL_SYNC_LS = 'jichu_cabin_calendar_summary_v1';
  const KEY_PHONE_CHAT_SYNC_LS = 'jichu_cabin_recent_phone_chat_v1';
  const API_CFG_KEY = 'jichu_cabin_api_cfg_v1';

  const EXPENSE_CATEGORIES = ['食費', '娛樂', '必須', '固定'];

  const VIDEO_AMBIENT_TRACKS = [
    { key: 'fire',  src: './fire.mp3',  label: '壁爐柴火聲' },
    { key: 'rain',  src: './rain.mp3',  label: '細雨打窗' },
    { key: 'birds', src: './birds.mp3', label: '林間鳥鳴' },
    { key: 'pages', src: './pages.mp3', label: '輕柔翻書聲' }
  ];

  const VIDEO_ACTIVITIES = [
    {
      id: 'read',
      icon: '📖',
      label: '一起看書',
      desc: '各拿一本書隔著螢幕安靜翻頁，偶爾抬眼看彼此',
      startWhisper: '「好，鏡頭我架在書桌角了，妳翻開書就開始吧。」',
      endWhisper: '「這段時間到了，先停下來喝口水、眨眨眼睛休息一下。」',
      chimeType: 'chime'
    },
    {
      id: 'anime',
      icon: '🎬',
      label: '一起看動漫',
      desc: '開著視訊同步按下播放鍵，邊看邊分享畫面',
      startWhisper: '「我這邊也準備好了，妳按下播放鍵我們就一起看。」',
      endWhisper: '「看完這一段剛好喘口氣，要不要去拿點小點心？」',
      chimeType: 'bright'
    },
    {
      id: 'nap',
      icon: '💤',
      label: '靠著小睡一下',
      desc: '開著鏡頭讓他在那端守著，安心趴著或閉眼打個盹',
      startWhisper: '「累了就趴著閉眼睡會兒吧，鏡頭我開著，時間到叫妳。」',
      endWhisper: '「時間差不多囉，慢慢醒過來伸個懶腰，別著涼了。」',
      chimeType: 'soft'
    },
    {
      id: 'chill',
      icon: '☕',
      label: '什麼都不做發呆',
      desc: '就這樣開著視訊各自放空，享受安靜陪伴感',
      startWhisper: '「什麼都不做也行，就這樣掛著視訊待一會兒吧。」',
      endWhisper: '「發呆時間結束啦，有沒有覺得輕鬆一點？」',
      chimeType: 'chime'
    }
  ];

  const VIDEO_DURATIONS = [
    { min: 15, label: '15 分鐘', sub: '短短喘口氣' },
    { min: 25, label: '25 分鐘', sub: '剛好一回合' },
    { min: 45, label: '45 分鐘', sub: '沉靜陪伴' },
    { min: 60, label: '60 分鐘', sub: '完整一小時' },
    { min: 0,  label: '不限時',  sub: '自由掛著' }
  ];

  const EVENT_COLORS = [
    { id: 'blue',   name: '霧藍',   dot: '#5b8fd9', pillLight: 'bg-[#e8f0fc] text-[#2b589c] border-[#c4d8f7]', pillDark: 'bg-[#1d2c45] text-[#9ec2fa] border-[#334d78]' },
    { id: 'amber',  name: '暖琥珀', dot: '#d99342', pillLight: 'bg-[#fcf2e3] text-[#945819] border-[#f5dab3]', pillDark: 'bg-[#3d2b18] text-[#f7c588] border-[#694927]' },
    { id: 'sage',   name: '鼠尾草', dot: '#569e7a', pillLight: 'bg-[#e7f6ee] text-[#236947] border-[#bfe6d2]', pillDark: 'bg-[#193628] text-[#86e0b3] border-[#2c5e46]' },
    { id: 'pink',   name: '柔櫻粉', dot: '#db7691', pillLight: 'bg-[#fcebf0] text-[#9e3e58] border-[#f5c6d3]', pillDark: 'bg-[#42222c] text-[#f7adc0] border-[#6e3849]' },
    { id: 'purple', name: '薰衣草', dot: '#8e73cc', pillLight: 'bg-[#f1ecfc] text-[#573c96] border-[#d8ccf7]', pillDark: 'bg-[#2c2245] text-[#c7b3fa] border-[#4b3a75]' },
    { id: 'coral',  name: '暖珊瑚', dot: '#d96b6b', pillLight: 'bg-[#fdeaea] text-[#9c3333] border-[#f7c6c6]', pillDark: 'bg-[#421f1f] text-[#faa5a5] border-[#6e3333]' }
  ];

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

  function getTodayIsoDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTomorrowIsoDate() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getCurrentMonthKey() {
    return getTodayIsoDate().slice(0, 7);
  }

  function shiftMonthKey(ym, delta) {
    const [yStr, mStr] = ym.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function getCalendarMonthBounds() {
    const base = getCurrentMonthKey();
    return {
      minMonth: shiftMonthKey(base, -2),
      maxMonth: shiftMonthKey(base, 2)
    };
  }

  function clampCalendarMonth(ym) {
    const { minMonth, maxMonth } = getCalendarMonthBounds();
    if (ym < minMonth) return minMonth;
    if (ym > maxMonth) return maxMonth;
    return ym;
  }

  function getNowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function formatMsgTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const today = getTodayIsoDate();
    const msgDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (msgDate === today) return `${hh}:${mm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function readStoredUnreadFlag() {
    try {
      return localStorage.getItem(KEY_UNREAD_LS) === '1';
    } catch (e) {
      return false;
    }
  }

  const phoneState = {
    isOpen: false,
    screen: 'home',
    themeMode: 'light',
    messages: [],
    chatDraftImage: '',
    chatIsTyping: false,
    chatUnread: readStoredUnreadFlag(),
    chatClearConfirm: false,
    events: [],
    presence: { mode: 'home', note: '', date: getTodayIsoDate() },
    calMonth: getCurrentMonthKey(),
    calSelectedDate: getTodayIsoDate(),
    calShowAddForm: false,
    calDraftTitle: '',
    calDraftColor: 'blue',
    calDraftAllDay: false,
    calDraftStart: '09:00',
    calDraftEnd: '12:00',
    calDraftLocation: '',
    calDraftRepeat: false,
    calDraftRepeatDays: [new Date().getDay()],
    calDelConfirmId: null,
    earrings: [],
    currentPickId: null,
    currentRemark: '',
    isGeneratingRemark: false,
    draftPhotoData: '',
    deleteConfirmId: null,
    expenses: [],
    accTab: 'daily',
    accMonth: getCurrentMonthKey(),
    accDraftDate: getTodayIsoDate(),
    accDraftCat: '食費',
    accDraftPay: 'cash',
    accDelConfirmId: null,
    accDelMonthConfirm: false,
    accYanYuNote: '',
    accLoadingRemark: false,
    wallpaper: { type: 'preset', value: 'wp-blush' },

    // 視訊陪讀狀態
    yanyuCamPool: [],
    currentYanyuCamId: null,
    jichuCamSelf: '',
    vidModalStep: 'closed', // 'closed' | 'activity' | 'duration' | 'album'
    vidSelectedAct: VIDEO_ACTIVITIES[0],
    vidSelectedMin: 25,
    vidRemainingSec: 25 * 60,
    vidElapsedSec: 0,
    vidIsRunning: false,
    vidTimerId: null,
    vidDelConfirmId: null,
    vidAudioPanelOpen: false,
    vidAudioCtx: null
  };

  /* =========================================================================
     0. 視訊環境音引擎（支援背景／鎖屏續播；按下暫停或關閉視訊畫面即停止）
     ========================================================================= */
  const vidAmbientEngine = {
    players: {},
    selected: { fire: false, rain: false, birds: false, pages: false },
    pausedByUserOrExit: false,

    configureSession() {
      if ('audioSession' in navigator) {
        try { navigator.audioSession.type = 'playback'; } catch (e) {}
      }
      if ('mediaSession' in navigator) {
        try {
          if (typeof MediaMetadata !== 'undefined') {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: '晏聿的視訊陪讀環境音',
              artist: '林間小木屋',
              album: '視訊陪讀',
              artwork: [{ src: './icon.png', sizes: '512x512', type: 'image/png' }]
            });
          }
          navigator.mediaSession.setActionHandler('play', () => {
            if (phoneState.isOpen && phoneState.screen === 'video' && !phoneState.vidIsRunning) {
              this.resumeSelected();
            }
          });
          navigator.mediaSession.setActionHandler('pause', () => {
            this.stopAll(false);
          });
        } catch (e) {}
      }
    },

    ensurePlayer(key, src) {
      if (!this.players[key]) {
        const audio = new Audio(src);
        audio.loop = true;
        audio.preload = 'auto';
        audio.playsInline = true;
        audio.volume = 0.45;
        this.players[key] = audio;
      }
      return this.players[key];
    },

    isOnVideoActiveScreen() {
      return Boolean(phoneState.isOpen && phoneState.screen === 'video');
    },

    async toggleTrack(key, src, label) {
      this.configureSession();
      const next = !this.selected[key];
      this.selected[key] = next;

      const audio = this.ensurePlayer(key, src);
      if (next) {
        this.pausedByUserOrExit = false;
        try {
          await audio.play();
          if ('mediaSession' in navigator) {
            try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
          }
        } catch (err) {
          this.selected[key] = false;
          notifyToast(`無法播放「${label}」，請確認 ${src.replace('./', '')} 已在同目錄`);
        }
      } else {
        audio.pause();
        if (!this.hasAnySelected()) {
          if ('mediaSession' in navigator) {
            try { navigator.mediaSession.playbackState = 'paused'; } catch (e) {}
          }
        }
      }

      if (this.isOnVideoActiveScreen()) {
        renderPhoneScreen();
      }
    },

    stopAll(clearSelection = false) {
      Object.entries(this.players).forEach(([k, audio]) => {
        if (audio) {
          try { audio.pause(); } catch (e) {}
        }
        if (clearSelection) {
          this.selected[k] = false;
        }
      });
      if (!clearSelection) {
        this.pausedByUserOrExit = true;
      }
      if ('mediaSession' in navigator) {
        try { navigator.mediaSession.playbackState = 'paused'; } catch (e) {}
      }
    },

    async resumeSelected() {
      if (!this.isOnVideoActiveScreen()) return;
      this.configureSession();
      this.pausedByUserOrExit = false;
      let startedAny = false;
      for (const tr of VIDEO_AMBIENT_TRACKS) {
        if (this.selected[tr.key]) {
          const audio = this.ensurePlayer(tr.key, tr.src);
          try {
            await audio.play();
            startedAny = true;
          } catch (e) {}
        }
      }
      if (startedAny && 'mediaSession' in navigator) {
        try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
      }
    },

    hasAnySelected() {
      return Object.values(this.selected).some(Boolean);
    },

    isAnyPlaying() {
      return Object.entries(this.selected).some(([k, on]) => {
        const p = this.players[k];
        return Boolean(on && p && !p.paused);
      });
    }
  };

  /* =========================================================================
     1. UNREAD BADGE SYNC ACROSS ALL 3 SCENES (LIVING ROOM, BEDROOM, OUTSIDE)
     ========================================================================= */
  function syncUnreadIndicatorsAcrossScenes() {
    const unread = Boolean(phoneState.chatUnread);
    try {
      localStorage.setItem(KEY_UNREAD_LS, unread ? '1' : '0');
    } catch (e) {}

    const deskBubble = document.getElementById('deskPhoneMsgBubble');
    if (deskBubble) deskBubble.classList.toggle('hidden', !unread);

    const bdPhoneBtn = document.getElementById('hsBedroomPhone');
    if (bdPhoneBtn) {
      let bdBubble = document.getElementById('bedroomPhoneMsgBubble');
      if (!bdBubble) {
        bdBubble = document.createElement('span');
        bdBubble.id = 'bedroomPhoneMsgBubble';
        bdBubble.className = 'hidden absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap bg-[#362028]/92 border border-[#f2a3b8]/75 text-[#ffe6ee] shadow-lg animate-bounce pointer-events-none z-20';
        bdBubble.textContent = '💬 新訊息';
        bdPhoneBtn.appendChild(bdBubble);
      }
      bdBubble.classList.toggle('hidden', !unread);
    }

    const outPhoneBtn = document.getElementById('btnOutsidePhone');
    if (outPhoneBtn) {
      if (getComputedStyle(outPhoneBtn).position === 'static') {
        outPhoneBtn.style.position = 'relative';
      }
      let outBadge = document.getElementById('outsidePhoneMsgBadge');
      if (!outBadge) {
        outBadge = document.createElement('span');
        outBadge.id = 'outsidePhoneMsgBadge';
        outBadge.className = 'hidden absolute -top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap bg-[#d95374] border border-[#ffd6e0] text-white shadow-md animate-bounce pointer-events-none z-20';
        outBadge.textContent = '💬 新訊息';
        outPhoneBtn.appendChild(outBadge);
      }
      outBadge.classList.toggle('hidden', !unread);
    }

    window.dispatchEvent(new CustomEvent('cabin:phone-unread', {
      detail: { unread }
    }));
  }

  function setPhoneUnread(flag) {
    phoneState.chatUnread = Boolean(flag);
    syncUnreadIndicatorsAcrossScenes();
  }

  /* =========================================================================
     2. INDEXEDDB STORAGE & SHARED CALENDAR / CHAT / VIDEO SYNC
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

  function syncCalendarSummaryToSharedHub() {
    try {
      const todayStr = getTodayIsoDate();
      const tomorrowStr = getTomorrowIsoDate();
      const todayList = getEventsForDate(todayStr).map(describeEventLine);
      const tomorrowList = getEventsForDate(tomorrowStr).map(describeEventLine);
      localStorage.setItem(KEY_CAL_SYNC_LS, JSON.stringify({
        date: todayStr,
        today: todayList,
        tomorrow: tomorrowList,
        updatedAt: Date.now()
      }));
    } catch (e) {}
  }

  function syncRecentPhoneChatToSharedHub() {
    try {
      const recentSync = phoneState.messages.slice(-6).map(m => ({
        sender: m.sender,
        text: m.text || (m.imageData ? '（傳了一張照片）' : ''),
        ts: m.ts || Date.now()
      }));
      localStorage.setItem(KEY_PHONE_CHAT_SYNC_LS, JSON.stringify(recentSync));
    } catch (e) {}
  }

  function syncPresenceFromSharedHub() {
    const todayStr = getTodayIsoDate();
    if (window.CabinRooms && typeof window.CabinRooms.getUserPresence === 'function') {
      const up = window.CabinRooms.getUserPresence();
      if (up && (up.mode === 'home' || up.mode === 'out' || up.mode === 'date')) {
        phoneState.presence = {
          mode: up.mode,
          note: String(up.note || ''),
          date: up.date || todayStr
        };
        return true;
      }
    }
    try {
      const lsRaw = JSON.parse(localStorage.getItem(KEY_USER_PRESENCE) || 'null');
      if (lsRaw && lsRaw.date === todayStr && (lsRaw.mode === 'home' || lsRaw.mode === 'out' || lsRaw.mode === 'date')) {
        phoneState.presence = {
          mode: lsRaw.mode,
          note: String(lsRaw.note || ''),
          date: todayStr
        };
        return true;
      }
    } catch (e) {}
    phoneState.presence = { mode: 'home', note: '', date: todayStr };
    return false;
  }

  function getYanYuHubState() {
    if (window.YANYU_DATA && typeof window.YANYU_DATA.getPresenceState === 'function') {
      return window.YANYU_DATA.getPresenceState();
    }
    return {
      present: true,
      location: 'living',
      label: '在客廳',
      statusText: '在客廳原木書桌旁看書'
    };
  }

  function getVideoStudyState() {
    const act = phoneState.vidSelectedAct || VIDEO_ACTIVITIES[0];
    const isActive = Boolean((phoneState.isOpen && phoneState.screen === 'video') || phoneState.vidIsRunning);
    return {
      isOpen: isActive,
      isRunning: Boolean(phoneState.vidIsRunning),
      activityId: act.id,
      activityLabel: `視訊${act.label}`,
      activityIcon: act.icon,
      durationMin: Number(phoneState.vidSelectedMin || 0),
      remainingSec: Number(phoneState.vidRemainingSec || 0),
      elapsedSec: Number(phoneState.vidElapsedSec || 0)
    };
  }

  function emitVideoStudyChange() {
    window.dispatchEvent(new CustomEvent('cabin:reading-change', {
      detail: getVideoStudyState()
    }));
  }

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
    const savedExpenses = await phoneDB.get(KEY_EXPENSES);
    if (Array.isArray(savedExpenses)) {
      phoneState.expenses = savedExpenses;
    }
    const savedEvents = await phoneDB.get(KEY_EVENTS);
    if (Array.isArray(savedEvents)) {
      phoneState.events = savedEvents;
    }
    syncCalendarSummaryToSharedHub();

    syncPresenceFromSharedHub();

    const savedChat = await phoneDB.get(KEY_CHAT);
    if (Array.isArray(savedChat)) {
      phoneState.messages = savedChat;
    }
    syncRecentPhoneChatToSharedHub();

    const savedWp = await phoneDB.get(KEY_WALLPAPER);
    if (savedWp && savedWp.type && savedWp.value) {
      phoneState.wallpaper = savedWp;
    }
    const savedTheme = await phoneDB.get(KEY_THEME);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      phoneState.themeMode = savedTheme;
    }

    const savedCamPool = await phoneDB.get(KEY_YANYU_CAM_POOL);
    if (Array.isArray(savedCamPool)) {
      phoneState.yanyuCamPool = savedCamPool;
    }
    const savedSelfCam = await phoneDB.get(KEY_JICHU_CAM_SELF);
    if (typeof savedSelfCam === 'string') {
      phoneState.jichuCamSelf = savedSelfCam;
    }
  }

  async function saveEarrings() { await phoneDB.set(KEY_EARRINGS, phoneState.earrings); }
  async function saveExpenses() { await phoneDB.set(KEY_EXPENSES, phoneState.expenses); }
  async function saveEvents() {
    await phoneDB.set(KEY_EVENTS, phoneState.events);
    syncCalendarSummaryToSharedHub();
  }
  async function saveChatMessages() {
    if (phoneState.messages.length > 80) {
      phoneState.messages = phoneState.messages.slice(-80);
    }
    syncRecentPhoneChatToSharedHub();
    await phoneDB.set(KEY_CHAT, phoneState.messages);
  }
  async function saveWallpaper() { await phoneDB.set(KEY_WALLPAPER, phoneState.wallpaper); }
  async function saveThemeMode() { await phoneDB.set(KEY_THEME, phoneState.themeMode); }
  async function saveYanyuCamPool() { await phoneDB.set(KEY_YANYU_CAM_POOL, phoneState.yanyuCamPool); }
  async function saveJichuCamSelf() { await phoneDB.set(KEY_JICHU_CAM_SELF, phoneState.jichuCamSelf); }

  /* =========================================================================
     3. CALENDAR QUERY & LIVE PRESENCE RESOLVER
     ========================================================================= */
  function getEventsForDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();

    return phoneState.events
      .filter(ev => {
        if (ev.repeatWeekly && Array.isArray(ev.repeatDays)) {
          if (ev.date && dateStr < ev.date) return false;
          return ev.repeatDays.includes(dow);
        }
        return ev.date === dateStr;
      })
      .sort((a, b) => {
        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;
        return (a.startTime || '00:00').localeCompare(b.startTime || '00:00');
      });
  }

  function describeEventLine(ev) {
    const timeStr = ev.allDay ? '全天' : `${ev.startTime || '00:00'}～${ev.endTime || '23:59'}`;
    const locStr = ev.location ? `（地點：${ev.location}）` : '';
    return `${timeStr} ${ev.title}${locStr}`;
  }

  function getJichuLiveContext() {
    syncPresenceFromSharedHub();
    const yanyuHub = getYanYuHubState();
    const todayStr = getTodayIsoDate();
    const tomorrowStr = getTomorrowIsoDate();
    const nowTime = getNowHHMM();
    const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const nowDow = weekDays[new Date().getDay()];

    const todayEvents = getEventsForDate(todayStr);
    const tomorrowEvents = getEventsForDate(tomorrowStr);

    const activeNow = [];
    const upcomingToday = [];
    const finishedToday = [];

    todayEvents.forEach(ev => {
      if (ev.allDay) {
        activeNow.push(ev);
      } else {
        const st = ev.startTime || '00:00';
        const et = ev.endTime || '23:59';
        if (nowTime >= st && nowTime <= et) {
          activeNow.push(ev);
        } else if (nowTime < st) {
          upcomingToday.push(ev);
        } else {
          finishedToday.push(ev);
        }
      }
    });

    const manualOut = phoneState.presence.date === todayStr && phoneState.presence.mode === 'out';
    const manualDate = phoneState.presence.date === todayStr && phoneState.presence.mode === 'date';
    const manualHome = phoneState.presence.date === todayStr && phoneState.presence.mode === 'home';

    let shortBadge = '在窩裡';
    if (manualDate) {
      shortBadge = phoneState.presence.note ? `約會 · ${phoneState.presence.note}` : '約會中';
    } else if (manualOut) {
      shortBadge = phoneState.presence.note ? `出門中 · ${phoneState.presence.note}` : '出門中';
    } else if (activeNow.length > 0 && !manualHome) {
      const first = activeNow[0];
      shortBadge = first.allDay ? `今日：${first.title}` : `進行中：${first.title}（至 ${first.endTime}）`;
    } else if (upcomingToday.length > 0) {
      shortBadge = `在窩裡 · ${upcomingToday[0].startTime} ${upcomingToday[0].title}`;
    } else if (finishedToday.length > 0) {
      shortBadge = `已回窩裡 · 剛結束${finishedToday[finishedToday.length - 1].title}`;
    }

    const lines = [
      `現在時間：${todayStr}（${nowDow}）${nowTime}`,
      `晏聿此刻狀態：${yanyuHub.label}（${yanyuHub.statusText}）`,
      `霽初狀態牌：${manualDate ? `與晏聿約會中${phoneState.presence.note ? `（地點：${phoneState.presence.note}）` : ''}` : manualOut ? `出門中${phoneState.presence.note ? `（備註：${phoneState.presence.note}）` : ''}` : '在窩裡'}`
    ];

    if (activeNow.length > 0) {
      lines.push(`此刻時段行程：${activeNow.map(describeEventLine).join('；')}`);
    }
    if (upcomingToday.length > 0) {
      lines.push(`今天稍後行程：${upcomingToday.map(describeEventLine).join('；')}`);
    }
    if (finishedToday.length > 0) {
      lines.push(`今天已結束行程：${finishedToday.map(describeEventLine).join('；')}`);
    }
    if (todayEvents.length === 0) {
      lines.push('今天月曆：沒有排定外出或課表班表，整天自由時間。');
    }
    if (tomorrowEvents.length > 0) {
      lines.push(`明天（${tomorrowStr}）行程預告：${tomorrowEvents.map(describeEventLine).join('；')}`);
    }

    return {
      shortBadge,
      promptBlock: lines.join('\n'),
      activeNow,
      upcomingToday,
      finishedToday,
      tomorrowEvents,
      manualOut,
      manualDate,
      yanyuHub
    };
  }

  /* =========================================================================
     4. IMAGE COMPRESSION & GENTLE CHIME HELPERS
     ========================================================================= */
  function compressImageFile(file, maxSide = 680, quality = 0.85) {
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

  function playGentleVideoChime(type = 'chime') {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!phoneState.vidAudioCtx) phoneState.vidAudioCtx = new AudioCtx();
      const ctx = phoneState.vidAudioCtx;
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

  /* =========================================================================
     5. YAN YU AI ENGINE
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

  function getYanYuBasePrompt() {
    const base = (window.YANYU_DATA && window.YANYU_DATA.persona && window.YANYU_DATA.persona.systemPrompt)
      ? window.YANYU_DATA.persona.systemPrompt
      : '你是晏聿，35歲，是霽初的年上伴侶。性格理性沉穩、溫和引導、重觀察，語氣自然有溫度，不說教、不用 Markdown 符號。';
    const cfg = getSavedApiConfig();
    const extra = cfg.privatePersona.trim() ? `\n【私密補充】\n${cfg.privatePersona.trim()}` : '';
    return `${base}${extra}`;
  }

  function buildOfflineChatFallback(userText, hasImage) {
    const ctx = getJichuLiveContext();
    const txt = (userText || '').trim();

    if (hasImage && !txt) {
      return '照片收到了，剛忙完手邊的事就點開來看——這會兒在外面晃晃，還是已經準備回窩裡了？';
    }
    if (/累|困|睏|想睡|好累|疲/.test(txt)) {
      return ctx.tomorrowEvents.length > 0
        ? `今天也辛苦了，明天還有「${ctx.tomorrowEvents[0].title}」，今晚別再硬撐著滑手機，早點洗漱躺下。`
        : '累了就先靠著歇一會兒，反正今天也沒有非趕不可的事，不用勉強自己撐著。';
    }
    if (/吃|餓|晚餐|午餐|早餐|宵夜|咖啡|奶茶|湯/.test(txt)) {
      if (ctx.activeNow.length > 0) {
        return `這會兒還在「${ctx.activeNow[0].title}」吧？再忙也記得先墊墊肚子，別空著胃硬扛。`;
      }
      if (/湯/.test(txt)) {
        return '知道了，等妳回來之前我先替妳溫一碗熱湯，路上慢慢走別著急。';
      }
      return '剛好看見妳問吃的——想吃點熱呼呼的，還是隨便買些順口的小點心？別餓過頭了。';
    }
    if (/下班|下課|回家|到家|回來/.test(txt)) {
      return '到家就好，先把包放下換身舒服的衣服，喝口溫水喘口氣。';
    }
    if (/出門|去上課|上班|打工/.test(txt)) {
      return '路上慢慢走別急，出門前檢查一下耳扣跟鑰匙都帶齊了沒。';
    }
    if (!ctx.yanyuHub.present) {
      return '我這會兒剛好暫時出門了，看到訊息晚點回妳，妳那邊一切順利嗎？';
    }
    if (ctx.activeNow.length > 0) {
      return `看月曆這會兒妳應該正在「${ctx.activeNow[0].title}」，趁空檔摸魚傳訊息過來？忙完記得跟我說一聲。`;
    }
    if (ctx.upcomingToday.length > 0) {
      return `距離「${ctx.upcomingToday[0].title}」還有一點時間，先在窩裡安心待著，等時間快到我再提醒妳。`;
    }
    if (window.YANYU_DATA && typeof window.YANYU_DATA.pickOfflineReply === 'function') {
      return window.YANYU_DATA.pickOfflineReply(txt);
    }
    return `訊息看見了，我現在${ctx.yanyuHub.label}，妳那邊這會兒在忙什麼？`;
  }

  async function generateYanYuChatReply(userMsgObj) {
    const cfg = getSavedApiConfig();
    const ctx = getJichuLiveContext();

    if (!cfg.apiKey || cfg.apiKey.length <= 10) {
      return buildOfflineChatFallback(userMsgObj.text, Boolean(userMsgObj.imageData));
    }

    try {
      const sysText = `${getYanYuBasePrompt()}

【手機即時訊息規則】
1. 這是你們在手機通訊軟體裡的私訊對話，請用自然、貼近、有呼吸感的口吻回覆（1～3句、約 25～85 字，像真人發私訊，不要加書信開頭結尾，也不要用任何 Markdown 符號）。
2. 絕對禁止說教、禁止指責或強勢命令，語氣穩重溫柔、帶一點偏心與觀察力。
3. 以下是你們目前的即時狀態與月曆（請自然融入對話背景，不要生硬背誦資料）：
${ctx.promptBlock}`;

      const recent = phoneState.messages.slice(-10);
      const contents = recent.map(m => {
        const parts = [];
        if (m.text) parts.push({ text: m.text });
        if (m.imageData) {
          const match = m.imageData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (match) {
            parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
          }
        }
        if (parts.length === 0) parts.push({ text: '（傳了一張照片）' });
        return {
          role: m.sender === 'jichu' ? 'user' : 'model',
          parts
        };
      });

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysText }] },
          contents,
          generationConfig: { temperature: 0.88, maxOutputTokens: 200 }
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      const clean = rawText.replace(/[*#_`>]/g, '').trim();
      return clean || buildOfflineChatFallback(userMsgObj.text, Boolean(userMsgObj.imageData));
    } catch (err) {
      return buildOfflineChatFallback(userMsgObj.text, Boolean(userMsgObj.imageData));
    }
  }

  async function maybeSendProactiveMessage() {
    const ctx = getJichuLiveContext();
    if (!ctx.manualOut) return;

    const now = Date.now();
    const lastMsg = phoneState.messages[phoneState.messages.length - 1];
    const gapMs = lastMsg ? (now - (lastMsg.ts || 0)) : Infinity;
    if (gapMs < 3 * 3600 * 1000) return;

    const hour = new Date().getHours();

    let offlineProactive = '';
    if (ctx.activeNow.length > 0) {
      offlineProactive = `看妳這會兒應該在「${ctx.activeNow[0].title}」，先不打擾妳忙，有空檔再回我就好。`;
    } else if (ctx.upcomingToday.length > 0) {
      offlineProactive = `等會兒 ${ctx.upcomingToday[0].startTime} 就要「${ctx.upcomingToday[0].title}」了吧？在外面別趕太急，注意安全。`;
    } else if (ctx.finishedToday.length > 0) {
      offlineProactive = `今天「${ctx.finishedToday[ctx.finishedToday.length - 1].title}」應該結束了，準備要回小木屋了嗎？`;
    } else if (hour >= 21 || hour < 5) {
      offlineProactive = '這麼晚還在外面嗎？回程路上多留意，屋裡的立燈我一直替妳亮著。';
    } else if (hour < 11) {
      offlineProactive = '早安，看妳一大早就出門了，早餐記得吃點熱的，別空著胃忙。';
    } else {
      offlineProactive = '在外面忙得還順利嗎？屋裡壁爐跟茶都溫著，忙完隨時回來歇著。';
    }

    let finalText = offlineProactive;
    const cfg = getSavedApiConfig();
    if (cfg.apiKey && cfg.apiKey.length > 10) {
      try {
        const sysText = `${getYanYuBasePrompt()}\n\n規則：霽初現在人不在家（出門在外），請主動傳一則簡短自然的手機私訊關心她（20～45字，不加引號，不用 Markdown）。參考她此刻的月曆狀態：\n${ctx.promptBlock}`;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysText }] },
            contents: [{ role: 'user', parts: [{ text: '我現在出門在外，請根據現在時間與我的月曆狀態，主動傳一句簡短自然的私訊給我。' }] }],
            generationConfig: { temperature: 0.85, maxOutputTokens: 110 }
          })
        });
        if (res.ok) {
          const data = await res.json();
          const raw = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
          const clean = raw.replace(/[*#_`>「」]/g, '').trim();
          if (clean) finalText = clean;
        }
      } catch (_) {}
    }

    phoneState.messages.push({
      id: 'msg-' + Date.now(),
      sender: 'yanyu',
      text: finalText,
      ts: Date.now()
    });
    await saveChatMessages();
    if (!(phoneState.isOpen && phoneState.screen === 'messages')) {
      setPhoneUnread(true);
    }
    if (phoneState.isOpen) renderPhoneScreen();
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
      const sysText = `${getYanYuBasePrompt()}\n\n嚴格規則：\n1. 只針對照片裡這「一副耳環」給出簡短具體的評價或陪伴感小提醒（25～55字，加引號）。\n2. 絕對禁止推薦任何衣服、服裝風格或穿搭組合，只談耳飾本身與襯托她的氣質。\n3. 不要使用任何 Markdown 符號或條列。`;
      const match = earring.imageData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const parts = [
        {
          text: earring.note
            ? `這是本週挑出來要戴的耳環（備註：${earring.note}），請給一句晏聿的小評價。`
            : '這是本週挑出來要戴的耳環照片，請仔細看它的款式質感，給一句晏聿的小評價。'
        }
      ];
      if (match) {
        parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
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

  async function generateYanYuLedgerRemark(summaryObj) {
    const fallback = summaryObj.total === 0
      ? '「這個月帳本還乾乾淨淨的，有花費再隨手記進來就好，不用刻意湊數字。」'
      : `「這月一共記了 ${summaryObj.count} 筆、合計 $${summaryObj.total.toLocaleString('zh-TW')}，自己心裡有數就很穩當了。」`;

    const cfg = getSavedApiConfig();
    if (!cfg.apiKey || cfg.apiKey.length <= 10 || summaryObj.total === 0) {
      return fallback;
    }

    try {
      const sysText = `${getYanYuBasePrompt()}\n\n嚴格規則：絕對禁止說教、禁止指責花錢或要求省錢，用溫和偏心帶一點輕鬆玩笑的口吻回應（30～60字，加引號，不用 Markdown 符號）。`;
      const catLine = EXPENSE_CATEGORIES.map(c => `${c} $${summaryObj.byCat[c] || 0}`).join('、');
      const prompt = `霽初點開手機帳本請你瞄一眼 ${summaryObj.monthLabel} 的月度總結：總計 $${summaryObj.total}（現金 $${summaryObj.cashTotal}、信用卡 $${summaryObj.cardTotal}），分類明細為 ${catLine}。請給一句自然簡短的回應。`;

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysText }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.85, maxOutputTokens: 140 }
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      const clean = rawText.replace(/[*#_`>]/g, '').trim();
      return clean || fallback;
    } catch (err) {
      return fallback;
    }
  }

  /* =========================================================================
     6. STYLES & DOM INJECTION (FULL-SCREEN VIRTUAL PHONE OS)
     ========================================================================= */
  function injectPhoneStyles() {
    if (document.getElementById('jichu-pink-phone-styles')) return;
    const style = document.createElement('style');
    style.id = 'jichu-pink-phone-styles';
    style.textContent = `
      .pink-phone-fullscreen {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background-size: cover;
        background-position: center;
        transition: background 0.35s ease;
      }
      .pink-phone-safe-top {
        padding-top: max(12px, env(safe-area-inset-top));
      }
      .pink-phone-safe-bottom {
        padding-bottom: max(10px, env(safe-area-inset-bottom));
      }
      .pink-app-icon {
        position: relative;
        width: 64px;
        height: 64px;
        border-radius: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 24px rgba(42, 24, 30, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.65);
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
      .pay-cash-light { color: #197856; }
      .pay-card-light { color: #2f5fb3; }
      .pay-cash-dark  { color: #5eead4; }
      .pay-card-dark  { color: #93c5fd; }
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
      <span id="deskPhoneMsgBubble" class="${phoneState.chatUnread ? '' : 'hidden'} absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap bg-[#362028]/92 border border-[#f2a3b8]/70 text-[#ffe6ee] shadow-lg animate-bounce">
        💬 新訊息
      </span>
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
    modal.className = 'fixed inset-0 z-[60] hidden flex-col';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', '霽初的手機畫面');
    modal.innerHTML = `
      <div id="pinkPhoneScreen" class="pink-phone-fullscreen">
        <div id="phoneStatusBar" class="pink-phone-safe-top px-5 pb-2 flex items-center justify-between text-xs font-medium z-20 shrink-0 transition-colors max-w-[480px] w-full mx-auto">
          <span id="phoneClockText" class="tabular-nums font-semibold">16:20</span>
          <button id="btnClosePinkPhone" class="px-3 py-1 rounded-full bg-black/28 hover:bg-black/45 text-white text-[11px] flex items-center gap-1 transition backdrop-blur-sm" title="放下手機" aria-label="放下手機">
            <span>放下手機</span><span>✕</span>
          </button>
        </div>

        <div id="pinkPhoneBody" class="flex-1 overflow-y-auto custom-scroll flex flex-col max-w-[480px] w-full mx-auto"></div>

        <div class="pink-phone-safe-bottom pt-2 flex justify-center shrink-0 z-20 max-w-[480px] w-full mx-auto">
          <button id="btnPhoneHomeBar" class="w-32 h-1.5 rounded-full transition" title="回到手機桌面" aria-label="回到手機桌面"></button>
        </div>
      </div>

      <input id="phoneEarringFileInput" type="file" accept="image/*" class="hidden" />
      <input id="phoneWallpaperFileInput" type="file" accept="image/*" class="hidden" />
      <input id="phoneChatFileInput" type="file" accept="image/*" class="hidden" />
      <input id="phoneYanyuCamPoolInput" type="file" accept="image/*" multiple class="hidden" />
      <input id="phoneJichuCamSelfInput" type="file" accept="image/*" class="hidden" />
    `;

    document.body.appendChild(modal);

    document.getElementById('btnClosePinkPhone').onclick = closePhoneModal;
    document.getElementById('btnPhoneHomeBar').onclick = () => {
      if (phoneState.screen !== 'home') {
        if (phoneState.screen === 'video') {
          vidAmbientEngine.stopAll(false);
        }
        phoneState.screen = 'home';
        phoneState.vidModalStep = 'closed';
        phoneState.vidAudioPanelOpen = false;
        emitVideoStudyChange();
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
        const compressed = await compressImageFile(file, 1080, 0.86);
        phoneState.wallpaper = { type: 'custom', value: compressed };
        await saveWallpaper();
        applyPhoneWallpaper();
        renderPhoneScreen();
        notifyToast('已換上新的手機桌布');
      } catch (err) {
        notifyToast('桌布讀取失敗，請再試一次');
      }
    });

    document.getElementById('phoneChatFileInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        phoneState.chatDraftImage = await compressImageFile(file, 520, 0.84);
        renderPhoneScreen();
      } catch (err) {
        notifyToast('照片讀取失敗，換一張試試看');
      }
    });

    document.getElementById('phoneYanyuCamPoolInput').addEventListener('change', async e => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      try {
        let added = 0;
        for (const f of files) {
          const dataUrl = await compressImageFile(f, 720, 0.85);
          const item = {
            id: 'ycam-' + Date.now() + '-' + Math.floor(Math.random() * 9999),
            imageData: dataUrl,
            addedAt: Date.now()
          };
          phoneState.yanyuCamPool.push(item);
          phoneState.currentYanyuCamId = item.id;
          added += 1;
        }
        await saveYanyuCamPool();
        renderPhoneScreen();
        notifyToast(`已將 ${added} 張照片放進晏聿視訊相簿`);
      } catch (err) {
        notifyToast('照片讀取失敗，請再試一次');
      }
    });

    document.getElementById('phoneJichuCamSelfInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        phoneState.jichuCamSelf = await compressImageFile(file, 720, 0.85);
        await saveJichuCamSelf();
        renderPhoneScreen();
        notifyToast('已更新妳的視訊鏡頭畫面');
      } catch (err) {
        notifyToast('照片讀取失敗，換一張試試看');
      }
    });
  }

  /* =========================================================================
     7. SCREEN ROUTER & SHARED HELPERS
     ========================================================================= */
  function notifyToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('opacity-0');
    clearTimeout(notifyToast._tid);
    notifyToast._tid = setTimeout(() => t.classList.add('opacity-0'), 2600);
  }

  function escHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtMoney(n) {
    const val = Math.round(Number(n) || 0);
    return '$' + val.toLocaleString('zh-TW');
  }

  function formatMonthLabel(ym) {
    const [y, m] = ym.split('-');
    return `${y}年${parseInt(m, 10)}月`;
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
      homeBar.className = `w-32 h-1.5 rounded-full transition ${
        isDark ? 'bg-white/65 hover:bg-white' : 'bg-[#4b3139]/45 hover:bg-[#4b3139]/75'
      }`;
    }
  }

  function pickRandomYanyuCamPhoto(avoidCurrent = false) {
    const pool = phoneState.yanyuCamPool;
    if (!Array.isArray(pool) || pool.length === 0) {
      phoneState.currentYanyuCamId = null;
      return null;
    }
    let candidates = pool;
    if (avoidCurrent && pool.length > 1 && phoneState.currentYanyuCamId) {
      candidates = pool.filter(x => x.id !== phoneState.currentYanyuCamId);
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    phoneState.currentYanyuCamId = chosen.id;
    return chosen;
  }

  function enterVideoStudyScreen() {
    phoneState.screen = 'video';
    pickRandomYanyuCamPhoto(true);
    phoneState.vidDelConfirmId = null;
    phoneState.vidAudioPanelOpen = false;
    if (!phoneState.vidIsRunning && phoneState.vidElapsedSec === 0) {
      phoneState.vidModalStep = 'activity';
    } else {
      phoneState.vidModalStep = 'closed';
    }
    emitVideoStudyChange();
    renderPhoneScreen();
  }

  function openPhoneModal(targetScreen) {
    injectPhoneModal();
    syncPresenceFromSharedHub();
    applyPhoneWallpaper();
    updatePhoneClock();
    phoneState.isOpen = true;
    if (targetScreen && ['home', 'messages', 'video', 'calendar', 'earrings', 'accounting', 'settings'].includes(targetScreen)) {
      if (targetScreen === 'video') {
        enterVideoStudyScreen();
      } else {
        if (phoneState.screen === 'video') vidAmbientEngine.stopAll(false);
        phoneState.screen = targetScreen;
      }
    }
    phoneState.calMonth = clampCalendarMonth(phoneState.calMonth);
    phoneState.deleteConfirmId = null;
    phoneState.accDelConfirmId = null;
    phoneState.accDelMonthConfirm = false;
    phoneState.calDelConfirmId = null;
    phoneState.chatClearConfirm = false;
    renderPhoneScreen();
    const m = document.getElementById('jichuPhoneModal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    maybeSendProactiveMessage();
  }

  function closePhoneModal() {
    if (phoneState.screen === 'video') {
      vidAmbientEngine.stopAll(false);
    }
    phoneState.isOpen = false;
    phoneState.vidAudioPanelOpen = false;
    const m = document.getElementById('jichuPhoneModal');
    if (m) {
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
    emitVideoStudyChange();
  }

  function renderPhoneScreen() {
    const body = document.getElementById('pinkPhoneBody');
    if (!body) return;
    applyPhoneWallpaper();

    if (phoneState.screen === 'home') {
      renderHomeScreen(body);
    } else if (phoneState.screen === 'messages') {
      renderMessagesApp(body);
    } else if (phoneState.screen === 'video') {
      renderVideoStudyApp(body);
    } else if (phoneState.screen === 'calendar') {
      renderCalendarApp(body);
    } else if (phoneState.screen === 'earrings') {
      renderEarringsApp(body);
    } else if (phoneState.screen === 'accounting') {
      renderAccountingApp(body);
    } else if (phoneState.screen === 'settings') {
      renderSettingsApp(body);
    }
  }

  /* =========================================================================
     8. HOME SCREEN
     ========================================================================= */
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

    const liveCtx = getJichuLiveContext();
    const lastMsg = phoneState.messages[phoneState.messages.length - 1];

    body.innerHTML = `
      <div class="flex-1 flex flex-col justify-between px-6 pt-6 pb-4">
        <div class="text-center ${textTone}">
          <p class="text-sm tracking-widest opacity-90 font-serif">${dateLine}</p>
          <div id="phoneHomeBigClock" class="text-6xl font-light tracking-tight tabular-nums mt-1.5 font-serif">
            ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}
          </div>
        </div>

        <div class="${cardClass} rounded-2xl p-4 my-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full ${liveCtx.manualDate ? 'bg-rose-400' : liveCtx.manualOut || liveCtx.activeNow.length > 0 ? 'bg-amber-400' : 'bg-emerald-400'} shrink-0"></span>
              <p class="text-xs font-serif font-semibold ${titleTone} truncate">${escHtml(liveCtx.shortBadge)}</p>
            </div>
            <p class="text-[11px] ${subTone} mt-1 truncate">
              ${lastMsg ? `晏聿：${escHtml(lastMsg.text || '（傳了一張照片）')}` : '點開訊息可以隨時跟晏聿聊聊'}
            </p>
          </div>
          <button id="btnWidgetQuickMsg" class="pink-btn-primary px-3.5 py-2 rounded-xl text-xs font-medium shrink-0">
            回訊息
          </button>
        </div>

        <div class="grid grid-cols-3 gap-y-6 gap-x-4 pt-2 pb-4">
          <button id="appIconMessages" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #274238, #192b24)' : 'linear-gradient(145deg, #eefcf5, #c8edd9)'};">
              ${phoneState.chatUnread ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white"></span>` : ''}
              <svg class="w-8 h-8 ${isDark ? 'text-[#7ce3b3]' : 'text-[#287a53]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <span class="text-xs font-medium ${textTone}">訊息</span>
          </button>

          <button id="appIconVideoStudy" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #422936, #281720)' : 'linear-gradient(145deg, #fff1f5, #f5c6d4)'};">
              ${phoneState.vidIsRunning ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white animate-pulse"></span>` : ''}
              <svg class="w-8 h-8 ${isDark ? 'text-[#f5a8be]' : 'text-[#b54e6b]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="23 7 16 12 23 17 23 7" />
                <rect x="1" y="5" width="15" height="14" rx="2.5" ry="2.5" />
              </svg>
            </div>
            <span class="text-xs font-medium ${textTone}">視訊陪讀</span>
          </button>

          <button id="appIconCalendar" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #253652, #182336)' : 'linear-gradient(145deg, #f2f7ff, #d4e4fc)'};">
              <div class="flex flex-col items-center leading-none">
                <span class="text-[10px] font-bold tracking-wider ${isDark ? 'text-[#93c5fd]' : 'text-[#3664b0]'}">${now.getMonth() + 1}月</span>
                <span class="text-2xl font-serif font-bold mt-0.5 ${isDark ? 'text-[#eef5ff]' : 'text-[#223c69]'}">${now.getDate()}</span>
              </div>
            </div>
            <span class="text-xs font-medium ${textTone}">月曆</span>
          </button>

          <button id="appIconEarrings" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #4a3139, #2f1f24)' : 'linear-gradient(145deg, #fff5f7, #f4c6d2)'};">
              <svg class="w-8 h-8 ${isDark ? 'text-[#f3a8bc]' : 'text-[#b85d75]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 5a3 3 0 0 1 6 0c0 2-3 3-3 5" />
                <circle cx="12" cy="14" r="3.5" fill="rgba(217,167,96,0.28)" />
                <path d="M12 17.5V20" />
              </svg>
            </div>
            <span class="text-xs font-medium ${textTone}">耳環輪值</span>
          </button>

          <button id="appIconAccounting" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #46342a, #2c2019)' : 'linear-gradient(145deg, #fff9f0, #f5dec0)'};">
              <svg class="w-8 h-8 ${isDark ? 'text-[#f3c48d]' : 'text-[#9e6632]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="3" />
                <line x1="8" y1="8" x2="16" y2="8" />
                <line x1="8" y1="12" x2="16" y2="12" />
                <line x1="8" y1="16" x2="13" y2="16" />
              </svg>
            </div>
            <span class="text-xs font-medium ${textTone}">隨手記帳</span>
          </button>

          <button id="appIconSettings" class="pink-app-btn flex flex-col items-center gap-2">
            <div class="pink-app-icon" style="background: ${isDark ? 'linear-gradient(145deg, #3b2d32, #251c1f)' : 'linear-gradient(145deg, #f8f2f4, #dfd0d5)'};">
              <svg class="w-8 h-8 ${isDark ? 'text-[#e3c8d0]' : 'text-[#6b525a]'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </div>
            <span class="text-xs font-medium ${textTone}">手機設定</span>
          </button>
        </div>
      </div>
    `;

    document.getElementById('btnWidgetQuickMsg').onclick = () => {
      phoneState.screen = 'messages';
      setPhoneUnread(false);
      renderPhoneScreen();
    };
    document.getElementById('appIconMessages').onclick = () => {
      phoneState.screen = 'messages';
      setPhoneUnread(false);
      renderPhoneScreen();
    };
    document.getElementById('appIconVideoStudy').onclick = () => {
      enterVideoStudyScreen();
    };
    document.getElementById('appIconCalendar').onclick = () => {
      phoneState.calMonth = clampCalendarMonth(phoneState.calMonth);
      phoneState.screen = 'calendar';
      renderPhoneScreen();
    };
    document.getElementById('appIconEarrings').onclick = () => {
      phoneState.screen = 'earrings';
      renderPhoneScreen();
    };
    document.getElementById('appIconAccounting').onclick = () => {
      phoneState.screen = 'accounting';
      renderPhoneScreen();
    };
    document.getElementById('appIconSettings').onclick = () => {
      phoneState.screen = 'settings';
      renderPhoneScreen();
    };
  }

  /* =========================================================================
     9. APP 1: INSTANT MESSAGING
     ========================================================================= */
  function renderMessagesApp(body) {
    setPhoneUnread(false);
    const isDark = phoneState.themeMode === 'dark';
    const appBg = isDark ? 'bg-[#1e1418]/94 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/92 border-[#4a313a]' : 'bg-white/85 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const yanyuBubbleCls = isDark
      ? 'bg-[#2e1e24] border border-[#4f343e] text-[#f7e6eb]'
      : 'bg-white/92 border border-[#ebd0d8] text-[#3b262c] shadow-sm';
    const inputClass = isDark
      ? 'bg-[#170f12] border-[#4c333c] text-[#f8eaee] placeholder:text-[#9c7d87] focus:border-[#e598ab]'
      : 'bg-white border-[#e6c7d0] text-[#36262b] placeholder:text-[#a3858e] focus:border-[#cf7b91]';

    const liveCtx = getJichuLiveContext();

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden rounded-t-3xl">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0 gap-2">
          <button id="btnBackHomeFromMsg" class="text-xs ${backBtnTone} font-medium flex items-center gap-0.5 shrink-0">
            <span>‹</span><span>桌面</span>
          </button>
          <div class="text-center min-w-0 flex-1">
            <h3 class="font-serif text-sm font-semibold ${headingTone}">晏聿</h3>
            <p class="text-[10px] ${subTone} truncate">
              ${phoneState.chatIsTyping ? '正在輸入中...' : `晏聿${escHtml(liveCtx.yanyuHub.label)} · ${escHtml(liveCtx.shortBadge)}`}
            </p>
          </div>
          <button id="btnClearChatHistory" class="text-[11px] ${phoneState.chatClearConfirm ? 'text-rose-400 font-semibold' : subTone} shrink-0">
            ${phoneState.chatClearConfirm ? '確認清空' : '清空'}
          </button>
        </div>

        <div id="chatMessagesViewport" class="flex-1 overflow-y-auto custom-scroll px-4 py-3.5 space-y-3.5">
          ${phoneState.messages.length === 0 ? `
            <div class="text-center py-10 px-4 space-y-2">
              <p class="font-serif text-sm ${headingTone}">跟晏聿的私人對話框</p>
              <p class="text-xs ${subTone} leading-relaxed">
                這裡會直接讀取妳在「月曆」寫下的作息、頂部狀態牌與晏聿的動態，隨時傳句話或照片過來都行。
              </p>
            </div>
         ` : phoneState.messages.map(m => {
            const delBtnHtml = `
              <button type="button" data-del-msg="${escHtml(m.id)}" title="刪除這句訊息" class="del-single-msg-btn text-[10px] px-1.5 py-0.5 rounded transition ${
                phoneState.chatDelMsgId === m.id
                  ? 'bg-rose-500 text-white font-semibold'
                  : `${subTone} hover:text-rose-400`
              }">
                ${phoneState.chatDelMsgId === m.id ? '確認刪句' : '✕'}
              </button>
            `;

            if (m.sender === 'yanyu') {
              return `
                <div class="flex items-end gap-2.5">
                  <div class="w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-serif text-xs font-semibold ${
                    isDark ? 'bg-[#462d36] text-[#f7c6d4] border border-[#6e4654]' : 'bg-[#f7dce3] text-[#8f4258] border border-[#e6b8c5]'
                  }">晏</div>
                  <div class="max-w-[78%] space-y-1">
                    <div class="rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[13px] leading-relaxed ${yanyuBubbleCls}">
                      ${escHtml(m.text)}
                    </div>
                    <div class="flex items-center gap-2 pl-1">
                      <span class="text-[10px] ${subTone} tabular-nums">${formatMsgTime(m.ts)}</span>
                      ${delBtnHtml}
                    </div>
                  </div>
                </div>
              `;
            } else {
              return `
                <div class="flex flex-col items-end">
                  <div class="max-w-[78%] space-y-1">
                    <div class="rounded-2xl rounded-br-sm px-3.5 py-2.5 text-[13px] leading-relaxed pink-btn-primary space-y-1.5">
                      ${m.imageData ? `<img src="${m.imageData}" alt="傳送的照片" class="rounded-xl max-h-48 w-auto object-cover" />` : ''}
                      ${m.text ? `<div>${escHtml(m.text)}</div>` : ''}
                    </div>
                    <div class="flex items-center justify-end gap-2 pr-1">
                      ${delBtnHtml}
                      <span class="text-[10px] ${subTone} tabular-nums">${formatMsgTime(m.ts)}</span>
                    </div>
                  </div>
                </div>
              `;
            }
          }).join('')}

          ${phoneState.chatIsTyping ? `
            <div class="flex items-end gap-2.5">
              <div class="w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-serif text-xs font-semibold ${
                isDark ? 'bg-[#462d36] text-[#f7c6d4]' : 'bg-[#f7dce3] text-[#8f4258]'
              }">晏</div>
              <div class="rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs ${yanyuBubbleCls} opacity-85">
                正在看妳的訊息...
              </div>
            </div>
          ` : ''}
        </div>

        ${phoneState.chatDraftImage ? `
          <div class="px-4 py-2 border-t ${navBg} flex items-center justify-between shrink-0">
            <div class="flex items-center gap-2.5">
              <img src="${phoneState.chatDraftImage}" class="w-11 h-11 rounded-lg object-cover border border-[#dfa4b4]" alt="待傳照片" />
              <span class="text-xs ${subTone}">已選取一張照片</span>
            </div>
            <button id="btnRemoveChatDraftImg" type="button" class="text-xs ${backBtnTone} px-2">移除</button>
          </div>
        ` : ''}

        <div class="px-3.5 py-2.5 border-t ${navBg} flex items-center gap-2 shrink-0">
          <button id="btnAttachChatPhoto" type="button" class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
            isDark ? 'bg-[#362329] text-[#f2a3b8]' : 'bg-[#f7e4ea] text-[#a84d65]'
          }" title="傳送照片" aria-label="傳送照片">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>
          <input id="chatMessageInput" type="text" placeholder="傳訊息給晏聿..." class="flex-1 min-w-0 px-3.5 py-2 rounded-full border text-xs focus:outline-none ${inputClass}" />
          <button id="btnSendChatMessage" type="button" class="pink-btn-primary px-4 py-2 rounded-full text-xs font-medium shrink-0">
            傳送
          </button>
        </div>
      </div>
    `;

    const vp = document.getElementById('chatMessagesViewport');
    if (vp) vp.scrollTop = vp.scrollHeight;

    document.getElementById('btnBackHomeFromMsg').onclick = () => {
      phoneState.screen = 'home';
      phoneState.chatClearConfirm = false;
      renderPhoneScreen();
    };

    document.getElementById('btnClearChatHistory').onclick = async () => {
      if (!phoneState.chatClearConfirm) {
        phoneState.chatClearConfirm = true;
        renderPhoneScreen();
        notifyToast('再點一次「確認清空」就會清除對話紀錄');
        return;
      }
      phoneState.messages = [];
      phoneState.chatClearConfirm = false;
      await saveChatMessages();
      renderPhoneScreen();
      notifyToast('已清空聊天紀錄');
    };
    body.querySelectorAll('.del-single-msg-btn').forEach(btn => {
      btn.onclick = async () => {
        const msgId = btn.dataset.delMsg;
        if (phoneState.chatDelMsgId !== msgId) {
          phoneState.chatDelMsgId = msgId;
          renderPhoneScreen();
          notifyToast('再點一次「確認刪句」就會刪掉這一句');
          return;
        }
        phoneState.messages = phoneState.messages.filter(x => x.id !== msgId);
        phoneState.chatDelMsgId = null;
        await saveChatMessages();
        renderPhoneScreen();
        notifyToast('已刪掉那一句訊息');
      };
    });

    document.getElementById('btnAttachChatPhoto').onclick = () => {
      document.getElementById('phoneChatFileInput').click();
    };

    const rmDraftBtn = document.getElementById('btnRemoveChatDraftImg');
    if (rmDraftBtn) {
      rmDraftBtn.onclick = () => {
        phoneState.chatDraftImage = '';
        renderPhoneScreen();
      };
    }

    const sendAction = async () => {
      if (phoneState.chatIsTyping) return;
      const inp = document.getElementById('chatMessageInput');
      const txt = inp ? inp.value.trim() : '';
      const img = phoneState.chatDraftImage;
      if (!txt && !img) return;

      const userMsg = {
        id: 'msg-' + Date.now() + '-u',
        sender: 'jichu',
        text: txt,
        imageData: img || '',
        ts: Date.now()
      };
      phoneState.messages.push(userMsg);
      phoneState.chatDraftImage = '';
      phoneState.chatIsTyping = true;
      phoneState.chatClearConfirm = false;
      await saveChatMessages();
      renderPhoneScreen();

      const replyText = await generateYanYuChatReply(userMsg);
      phoneState.messages.push({
        id: 'msg-' + Date.now() + '-y',
        sender: 'yanyu',
        text: replyText,
        ts: Date.now()
      });
      phoneState.chatIsTyping = false;
      await saveChatMessages();
      if (phoneState.isOpen && phoneState.screen === 'messages') {
        renderPhoneScreen();
      } else {
        setPhoneUnread(true);
      }
    };

    document.getElementById('btnSendChatMessage').onclick = sendAction;
    const chatInp = document.getElementById('chatMessageInput');
    if (chatInp) {
      chatInp.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendAction();
        }
      });
    }
  }

  /* =========================================================================
     9.5 APP 1.5: VIDEO CALL STUDY / COMPANION (視訊陪讀 · 上下雙鏡頭 + 環境音)
     ========================================================================= */
  function stopVideoStudyTimer() {
    if (phoneState.vidTimerId) {
      clearInterval(phoneState.vidTimerId);
      phoneState.vidTimerId = null;
    }
    phoneState.vidIsRunning = false;
  }

  function startVideoStudySession(mins) {
    stopVideoStudyTimer();
    phoneState.vidModalStep = 'closed';
    phoneState.vidSelectedMin = mins;
    phoneState.vidRemainingSec = mins * 60;
    phoneState.vidElapsedSec = 0;
    phoneState.vidIsRunning = true;

    emitVideoStudyChange();
    renderPhoneScreen();
    notifyToast(phoneState.vidSelectedAct.startWhisper);

    if (vidAmbientEngine.hasAnySelected()) {
      vidAmbientEngine.resumeSelected();
    }

    phoneState.vidTimerId = setInterval(() => {
      if (!phoneState.vidIsRunning) return;
      phoneState.vidElapsedSec += 1;

      const countdownEl = document.getElementById('vidStudyCountdownText');
      if (phoneState.vidSelectedMin === 0) {
        if (countdownEl) countdownEl.textContent = formatMMSS(phoneState.vidElapsedSec);
      } else {
        phoneState.vidRemainingSec -= 1;
        if (countdownEl) countdownEl.textContent = formatMMSS(phoneState.vidRemainingSec);

        if (phoneState.vidRemainingSec <= 0) {
          stopVideoStudyTimer();
          emitVideoStudyChange();
          playGentleVideoChime(phoneState.vidSelectedAct.chimeType);
          notifyToast(phoneState.vidSelectedAct.endWhisper);
          if (phoneState.isOpen && phoneState.screen === 'video') {
            renderPhoneScreen();
          }
        }
      }
    }, 1000);
  }

  function renderVideoStudyApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const act = phoneState.vidSelectedAct || VIDEO_ACTIVITIES[0];
    const currentYanyuCam = phoneState.yanyuCamPool.find(x => x.id === phoneState.currentYanyuCamId)
      || (phoneState.yanyuCamPool.length > 0 ? phoneState.yanyuCamPool[0] : null);

    const timeDisplay = phoneState.vidSelectedMin === 0
      ? formatMMSS(phoneState.vidElapsedSec)
      : formatMMSS(phoneState.vidRemainingSec);

    const pauseLabel = (phoneState.vidSelectedMin > 0 && phoneState.vidRemainingSec <= 0)
      ? '再一輪'
      : (phoneState.vidIsRunning ? '暫停' : '繼續');

    const anyAudioOn = vidAmbientEngine.isAnyPlaying();

    const modalCardCls = isDark
      ? 'bg-[#281b20]/96 border border-[#543742] text-[#f8eaee]'
      : 'bg-[#fff9fb]/96 border border-[#e8c3ce] text-[#36262b]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';

    body.innerHTML = `
      <div class="relative flex-1 flex flex-col bg-[#140e11] text-[#f8eaee] overflow-hidden rounded-t-3xl">
        <!-- 頂部懸浮視訊狀態列 -->
        <div class="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-1.5 pointer-events-none">
          <button id="btnBackHomeFromVideo" type="button" class="pointer-events-auto px-2.5 py-1.5 rounded-full bg-black/52 hover:bg-black/70 backdrop-blur-md border border-white/15 text-xs text-white flex items-center gap-0.5 transition shrink-0">
            <span>‹</span><span>桌面</span>
          </button>

          <!-- 中上方活動與倒數計時膠囊 -->
          <div class="pointer-events-auto px-3 py-1.5 rounded-full bg-black/58 backdrop-blur-md border border-[#f2a3b8]/45 flex items-center gap-1.5 shadow-lg min-w-0">
            <span class="text-xs shrink-0">${act.icon}</span>
            <span class="font-serif text-[11px] text-[#f7dce3] truncate">${escHtml(act.label)}</span>
            <span id="vidStudyCountdownText" class="font-serif text-xs sm:text-sm font-bold tabular-nums text-[#ffd5e1] shrink-0">${timeDisplay}</span>
          </div>

          <div class="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button id="btnToggleVidAudioPanel" type="button" class="px-2.5 py-1.5 rounded-full backdrop-blur-md border text-xs transition flex items-center gap-1 ${
              anyAudioOn
                ? 'bg-[#cf7b91]/45 border-[#f7b5c6] text-white'
                : 'bg-black/52 hover:bg-black/70 border-white/15 text-[#f7dce3]'
            }" title="視訊環境音" aria-label="視訊環境音">
              <span class="${anyAudioOn ? 'text-[#ffd5e1]' : ''}">♫</span>
            </button>

            <button id="btnOpenYanyuCamAlbum" type="button" class="px-2.5 py-1.5 rounded-full bg-black/52 hover:bg-black/70 backdrop-blur-md border border-white/15 text-[11px] text-[#f7dce3] transition" title="管理晏聿視訊照片庫">
              相簿 (${phoneState.yanyuCamPool.length})
            </button>
          </div>
        </div>

        <!-- 上半部：晏聿的鏡頭畫面（隨機抽取） -->
        <div class="relative flex-1 min-h-0 border-b border-white/15 bg-[#1c1317] flex items-center justify-center overflow-hidden">
          ${currentYanyuCam ? `
            <img src="${currentYanyuCam.imageData}" alt="晏聿的視訊畫面" class="w-full h-full object-cover object-center" />
            <div class="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent pointer-events-none"></div>
            <div class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
          ` : `
            <div class="px-6 text-center space-y-2.5">
              <p class="font-serif text-sm text-[#f8eaee]">還沒放進晏聿的視訊照片</p>
              <p class="text-[11px] text-[#c4a6b0] leading-relaxed">
                點下方按鈕一次匯入幾張他的照片，以後每次打開視訊都會隨機抽一張出現在這裡
              </p>
              <button id="btnEmptyAddYanyuCam" type="button" class="pink-btn-primary px-4 py-2 rounded-xl text-xs font-medium">
                + 匯入晏聿照片
              </button>
            </div>
          `}

          <div class="absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between">
            <span class="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[10px] text-white/95 flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span class="font-serif">LIVE · 晏聿</span>
            </span>

            ${phoneState.yanyuCamPool.length > 1 ? `
              <button id="btnShuffleYanyuCam" type="button" class="px-2.5 py-1 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm border border-white/15 text-[10px] text-[#f7dce3] transition">
                ↻ 換一張畫面
              </button>
            ` : ''}
          </div>
        </div>

        <!-- 下半部：霽初自己的鏡頭畫面 -->
        <div class="relative flex-1 min-h-0 bg-[#171013] flex items-center justify-center overflow-hidden">
          ${phoneState.jichuCamSelf ? `
            <img src="${phoneState.jichuCamSelf}" alt="霽初的視訊畫面" class="w-full h-full object-cover object-center" />
            <div class="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 to-transparent pointer-events-none"></div>
          ` : `
            <div class="px-6 text-center space-y-2.5">
              <p class="font-serif text-sm text-[#f8eaee]">妳的視訊畫面</p>
              <p class="text-[11px] text-[#c4a6b0]">選一張自己當下的照片或書桌畫面放在下方鏡頭</p>
              <button id="btnEmptyPickJichuCam" type="button" class="px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs text-white transition">
                選取我的照片
              </button>
            </div>
          `}

          <div class="absolute top-2.5 left-3 right-3 z-10 flex items-center justify-between">
            <span class="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[10px] text-white/90 font-serif">
              霽初（我方鏡頭）
            </span>
            <button id="btnChangeJichuCam" type="button" class="px-2.5 py-1 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm border border-white/15 text-[10px] text-[#f7dce3] transition">
              更換我的畫面
            </button>
          </div>

          <div class="absolute bottom-3 left-4 right-4 z-20 grid grid-cols-2 gap-2.5">
            <button id="btnVidChangeActivity" type="button" class="py-2.5 px-3 rounded-2xl bg-black/62 hover:bg-black/78 backdrop-blur-md border border-white/20 text-xs font-serif font-medium text-white transition shadow-lg">
              重選
            </button>
            <button id="btnVidTogglePause" type="button" class="pink-btn-primary py-2.5 px-3 rounded-2xl text-xs font-serif font-semibold transition shadow-lg">
              ${pauseLabel}
            </button>
          </div>
        </div>

        <!-- 視訊環境音小面板（連到 fire.mp3 / rain.mp3 / birds.mp3 / pages.mp3） -->
        ${phoneState.vidAudioPanelOpen ? `
          <div id="vidAudioPopover" class="absolute top-14 right-3 z-30 w-60 rounded-2xl ${modalCardCls} p-3.5 shadow-2xl space-y-2.5">
            <div class="flex items-center justify-between border-b border-current/10 pb-2">
              <div>
                <span class="font-serif text-xs font-semibold block">視訊環境音</span>
                <span class="text-[10px] ${subTone}">支援背景／鎖屏續播；暫停或離開視訊即關</span>
              </div>
              <button id="btnCloseVidAudioPopover" type="button" class="text-xs ${subTone}">✕</button>
            </div>
            <div class="space-y-1.5">
              ${VIDEO_AMBIENT_TRACKS.map(tr => {
                const active = Boolean(vidAmbientEngine.selected[tr.key] && !vidAmbientEngine.pausedByUserOrExit);
                return `
                  <button type="button" data-vtrack="${tr.key}" data-vsrc="${tr.src}" data-vlabel="${tr.label}" class="vid-ambient-item w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between transition ${
                    active
                      ? 'bg-[#cf7b91] border-[#f7b5c6] text-white font-semibold'
                      : (isDark ? 'bg-black/30 border-white/10 text-[#f8eaee] hover:bg-white/10' : 'bg-white border-[#ecd0d8] text-[#36262b] hover:bg-[#fcebf0]')
                  }">
                    <span>${tr.label}</span>
                    <span class="text-[10px]">${active ? '播放中' : '開啟'}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 彈窗層：活動選擇 / 時間選擇 / 晏聿相簿管理 -->
        ${phoneState.vidModalStep !== 'closed' ? `
          <div id="vidOverlayModalBackdrop" class="absolute inset-0 z-30 bg-black/72 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="${modalCardCls} rounded-2xl w-full max-w-sm max-h-[82%] flex flex-col overflow-hidden shadow-2xl">
              ${phoneState.vidModalStep === 'activity' ? `
                <div class="px-4 py-3.5 border-b border-current/10 flex items-center justify-between">
                  <div>
                    <h4 class="font-serif text-sm font-semibold">視訊陪讀 · 想一起做什麼？</h4>
                    <p class="text-[11px] ${subTone} mt-0.5">挑一件此刻最想做的事就好</p>
                  </div>
                  <button id="btnCloseVidModal" type="button" class="p-1 text-xs ${subTone}">✕</button>
                </div>
                <div class="p-4 space-y-2 overflow-y-auto custom-scroll">
                  ${VIDEO_ACTIVITIES.map(item => `
                    <button type="button" data-vid-act="${item.id}" class="vid-act-btn w-full text-left p-3 rounded-xl ${isDark ? 'bg-black/30 hover:bg-[#462d36]' : 'bg-white hover:bg-[#fcebf0]'} border ${isDark ? 'border-white/10' : 'border-[#ecd0d8]'} transition flex items-center gap-3">
                      <span class="text-xl shrink-0">${item.icon}</span>
                      <div class="min-w-0">
                        <div class="font-serif text-xs font-semibold">${item.label}</div>
                        <div class="text-[11px] ${subTone} truncate mt-0.5">${item.desc}</div>
                      </div>
                    </button>
                  `).join('')}
                </div>
              ` : phoneState.vidModalStep === 'duration' ? `
                <div class="px-4 py-3.5 border-b border-current/10 flex items-center justify-between">
                  <div>
                    <h4 class="font-serif text-sm font-semibold">${act.icon} ${act.label} · 要進行多久？</h4>
                    <p class="text-[11px] ${subTone} mt-0.5">點選時間立即開始計時</p>
                  </div>
                  <button id="btnCloseVidModal" type="button" class="p-1 text-xs ${subTone}">✕</button>
                </div>
                <div class="p-4 space-y-3">
                  <div class="grid grid-cols-2 gap-2">
                    ${VIDEO_DURATIONS.map(d => `
                      <button type="button" data-vid-min="${d.min}" class="vid-dur-btn p-3 rounded-xl ${isDark ? 'bg-black/30 hover:bg-[#462d36] border-white/10' : 'bg-white hover:bg-[#fcebf0] border-[#ecd0d8]'} border text-left transition">
                        <div class="font-serif text-xs font-semibold text-[#d46b87]">${d.label}</div>
                        <div class="text-[10px] ${subTone} mt-0.5">${d.sub}</div>
                      </button>
                    `).join('')}
                  </div>
                  <div class="flex items-center justify-between pt-1">
                    <button id="btnVidBackToAct" type="button" class="text-xs ${subTone} hover:underline">‹ 重選活動</button>
                    <span class="text-[10px] ${subTone}">時間到會有溫柔鈴聲提醒</span>
                  </div>
                </div>
              ` : `
                <div class="px-4 py-3.5 border-b border-current/10 flex items-center justify-between">
                  <div>
                    <h4 class="font-serif text-sm font-semibold">晏聿視訊照片庫（${phoneState.yanyuCamPool.length} 張）</h4>
                    <p class="text-[11px] ${subTone} mt-0.5">每次打開視訊陪讀都會從這裡隨機抽一張</p>
                  </div>
                  <button id="btnCloseVidModal" type="button" class="p-1 text-xs ${subTone}">✕</button>
                </div>
                <div class="p-4 space-y-3 overflow-y-auto custom-scroll flex-1">
                  <button id="btnBatchAddYanyuCam" type="button" class="w-full py-2.5 rounded-xl pink-btn-primary text-xs font-semibold">
                    + 從相簿選取照片（可多選）
                  </button>
                  ${phoneState.yanyuCamPool.length === 0 ? `
                    <p class="text-xs ${subTone} text-center py-6">目前相簿還是空的，點上方按鈕加入幾張他的照片吧</p>
                  ` : `
                    <div class="grid grid-cols-3 gap-2">
                      ${phoneState.yanyuCamPool.map(pic => `
                        <div class="relative aspect-square rounded-xl overflow-hidden border ${pic.id === phoneState.currentYanyuCamId ? 'border-[#e598ab] ring-2 ring-[#e598ab]' : 'border-white/15'}">
                          <img src="${pic.imageData}" data-pick-ycam="${pic.id}" class="pick-ycam-img w-full h-full object-cover cursor-pointer" alt="晏聿照片" />
                          <button type="button" data-del-ycam="${pic.id}" class="del-ycam-btn absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white text-[10px] flex items-center justify-center">
                            ${phoneState.vidDelConfirmId === pic.id ? '!' : '✕'}
                          </button>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              `}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    document.getElementById('btnBackHomeFromVideo').onclick = () => {
      vidAmbientEngine.stopAll(false);
      phoneState.screen = 'home';
      phoneState.vidModalStep = 'closed';
      phoneState.vidAudioPanelOpen = false;
      emitVideoStudyChange();
      renderPhoneScreen();
    };

    document.getElementById('btnToggleVidAudioPanel').onclick = () => {
      phoneState.vidAudioPanelOpen = !phoneState.vidAudioPanelOpen;
      renderPhoneScreen();
    };

    const closeAudioPopBtn = document.getElementById('btnCloseVidAudioPopover');
    if (closeAudioPopBtn) {
      closeAudioPopBtn.onclick = () => {
        phoneState.vidAudioPanelOpen = false;
        renderPhoneScreen();
      };
    }

    body.querySelectorAll('.vid-ambient-item').forEach(btn => {
      btn.onclick = () => {
        vidAmbientEngine.toggleTrack(btn.dataset.vtrack, btn.dataset.vsrc, btn.dataset.vlabel);
      };
    });

    document.getElementById('btnOpenYanyuCamAlbum').onclick = () => {
      phoneState.vidModalStep = 'album';
      phoneState.vidAudioPanelOpen = false;
      phoneState.vidDelConfirmId = null;
      renderPhoneScreen();
    };

    const emptyAddBtn = document.getElementById('btnEmptyAddYanyuCam');
    if (emptyAddBtn) {
      emptyAddBtn.onclick = () => document.getElementById('phoneYanyuCamPoolInput').click();
    }

    const shuffleBtn = document.getElementById('btnShuffleYanyuCam');
    if (shuffleBtn) {
      shuffleBtn.onclick = () => {
        pickRandomYanyuCamPhoto(true);
        renderPhoneScreen();
      };
    }

    const emptySelfBtn = document.getElementById('btnEmptyPickJichuCam');
    if (emptySelfBtn) {
      emptySelfBtn.onclick = () => document.getElementById('phoneJichuCamSelfInput').click();
    }
    document.getElementById('btnChangeJichuCam').onclick = () => {
      document.getElementById('phoneJichuCamSelfInput').click();
    };

    document.getElementById('btnVidChangeActivity').onclick = () => {
      stopVideoStudyTimer();
      emitVideoStudyChange();
      phoneState.vidAudioPanelOpen = false;
      phoneState.vidModalStep = 'activity';
      renderPhoneScreen();
    };

    document.getElementById('btnVidTogglePause').onclick = () => {
      if (phoneState.vidSelectedMin > 0 && phoneState.vidRemainingSec <= 0) {
        startVideoStudySession(phoneState.vidSelectedMin);
        return;
      }
      const nextRunning = !phoneState.vidIsRunning;
      phoneState.vidIsRunning = nextRunning;
      if (!nextRunning) {
        vidAmbientEngine.stopAll(false);
      } else if (vidAmbientEngine.hasAnySelected()) {
        vidAmbientEngine.resumeSelected();
      }
      emitVideoStudyChange();
      renderPhoneScreen();
    };

    const closeModalBtn = document.getElementById('btnCloseVidModal');
    if (closeModalBtn) {
      closeModalBtn.onclick = () => {
        phoneState.vidModalStep = 'closed';
        renderPhoneScreen();
      };
    }

    body.querySelectorAll('.vid-act-btn').forEach(btn => {
      btn.onclick = () => {
        const found = VIDEO_ACTIVITIES.find(a => a.id === btn.dataset.vidAct);
        if (found) phoneState.vidSelectedAct = found;
        phoneState.vidModalStep = 'duration';
        renderPhoneScreen();
      };
    });

    body.querySelectorAll('.vid-dur-btn').forEach(btn => {
      btn.onclick = () => {
        const mins = Number(btn.dataset.vidMin);
        startVideoStudySession(mins);
      };
    });

    const backToActBtn = document.getElementById('btnVidBackToAct');
    if (backToActBtn) {
      backToActBtn.onclick = () => {
        phoneState.vidModalStep = 'activity';
        renderPhoneScreen();
      };
    }

    const batchAddBtn = document.getElementById('btnBatchAddYanyuCam');
    if (batchAddBtn) {
      batchAddBtn.onclick = () => document.getElementById('phoneYanyuCamPoolInput').click();
    }

    body.querySelectorAll('.pick-ycam-img').forEach(img => {
      img.onclick = () => {
        phoneState.currentYanyuCamId = img.dataset.pickYcam;
        phoneState.vidModalStep = 'closed';
        renderPhoneScreen();
      };
    });

    body.querySelectorAll('.del-ycam-btn').forEach(btn => {
      btn.onclick = async e => {
        e.stopPropagation();
        const id = btn.dataset.delYcam;
        if (phoneState.vidDelConfirmId !== id) {
          phoneState.vidDelConfirmId = id;
          renderPhoneScreen();
          notifyToast('再點一次紅色驚嘆號確認移除這張照片');
          return;
        }
        phoneState.yanyuCamPool = phoneState.yanyuCamPool.filter(x => x.id !== id);
        if (phoneState.currentYanyuCamId === id) {
          pickRandomYanyuCamPhoto(false);
        }
        phoneState.vidDelConfirmId = null;
        await saveYanyuCamPool();
        renderPhoneScreen();
        notifyToast('已從視訊相簿移除');
      };
    });
  }

  /* =========================================================================
     10. APP 2: CALENDAR
     ========================================================================= */
  function getSavedTitlePresets() {
    const seen = new Map();
    phoneState.events.forEach(ev => {
      if (ev.title && !seen.has(ev.title)) {
        seen.set(ev.title, ev.color || 'blue');
      }
    });
    return Array.from(seen.entries()).slice(0, 8).map(([title, color]) => ({ title, color }));
  }

  function renderCalendarApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const appBg = isDark ? 'bg-[#1e1418]/94 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/90 border-[#4a313a]' : 'bg-white/80 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';
    const inputClass = isDark
      ? 'bg-[#170f12] border-[#4c333c] text-[#f8eaee] placeholder:text-[#9c7d87] focus:border-[#e598ab]'
      : 'bg-white border-[#e6c7d0] text-[#36262b] placeholder:text-[#a3858e] focus:border-[#cf7b91]';

    const { minMonth, maxMonth } = getCalendarMonthBounds();
    phoneState.calMonth = clampCalendarMonth(phoneState.calMonth);
    const canGoPrev = phoneState.calMonth > minMonth;
    const canGoNext = phoneState.calMonth < maxMonth;

    const todayStr = getTodayIsoDate();

    const [yStr, mStr] = phoneState.calMonth.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    const firstDow = new Date(year, monthIdx, 1).getDay();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr: ds, events: getEventsForDate(ds) });
    }

    const selectedEvents = getEventsForDate(phoneState.calSelectedDate);
    const [, selM, selD] = phoneState.calSelectedDate.split('-').map(Number);
    const selDowName = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][
      new Date(Number(phoneState.calSelectedDate.slice(0, 4)), selM - 1, selD).getDay()
    ];
    const presets = getSavedTitlePresets();
    const weekNames = ['日', '一', '二', '三', '四', '五', '六'];

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden rounded-t-3xl">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromCal" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <div class="flex items-center gap-2.5">
            <button id="btnPrevCalMonth" ${canGoPrev ? '' : 'disabled'} class="w-7 h-7 rounded-full text-xs flex items-center justify-center ${
              canGoPrev ? `hover:bg-black/10 ${subTone}` : 'opacity-25 cursor-not-allowed ' + subTone
            }">‹</button>
            <span class="font-serif text-sm font-semibold ${headingTone} tabular-nums">${formatMonthLabel(phoneState.calMonth)}</span>
            <button id="btnNextCalMonth" ${canGoNext ? '' : 'disabled'} class="w-7 h-7 rounded-full text-xs flex items-center justify-center ${
              canGoNext ? `hover:bg-black/10 ${subTone}` : 'opacity-25 cursor-not-allowed ' + subTone
            }">›</button>
          </div>
          <button id="btnJumpCalToday" class="text-xs ${backBtnTone} font-medium">今天</button>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-3.5 space-y-3.5">
          <div class="${cardClass} rounded-2xl p-3">
            <div class="grid grid-cols-7 text-center text-[11px] ${subTone} pb-2">
              ${weekNames.map(w => `<span>${w}</span>`).join('')}
            </div>
            <div class="grid grid-cols-7 gap-y-1.5 text-center">
              ${cells.map(cell => {
                if (!cell) return `<div></div>`;
                const isSelected = cell.dateStr === phoneState.calSelectedDate;
                const isToday = cell.dateStr === todayStr;
                const cellTone = isSelected
                  ? 'pink-btn-primary font-bold'
                  : isToday
                    ? (isDark ? 'bg-[#3d262f] text-[#f7b5c6] font-bold' : 'bg-[#f9e1e8] text-[#a84d65] font-bold')
                    : headingTone;
                const dots = cell.events.slice(0, 3).map(ev => {
                  const col = EVENT_COLORS.find(c => c.id === ev.color) || EVENT_COLORS[0];
                  return `<span class="w-1.5 h-1.5 rounded-full" style="background:${isSelected ? '#ffffff' : col.dot};"></span>`;
                }).join('');
                return `
                  <button type="button" data-date="${cell.dateStr}" class="cal-day-btn flex flex-col items-center justify-center py-1.5 rounded-xl transition ${cellTone}">
                    <span class="text-xs tabular-nums leading-tight">${cell.day}</span>
                    <div class="h-2 flex items-center justify-center gap-0.5 mt-0.5">${dots}</div>
                  </button>
                `;
              }).join('')}
            </div>
            <p class="text-[10px] ${subTone} text-center pt-2 opacity-80">
              顯示範圍：${parseInt(minMonth.slice(5), 10)}月 ～ ${parseInt(maxMonth.slice(5), 10)}月（前後各兩個月）
            </p>
          </div>

          <div class="flex items-center justify-between px-0.5">
            <h4 class="font-serif text-sm font-semibold ${headingTone}">${selM}月${selD}日 ${selDowName}</h4>
            <button id="btnToggleCalAdd" type="button" class="text-xs px-3 py-1 rounded-full pink-btn-primary font-medium">
              ${phoneState.calShowAddForm ? '收起' : '+ 新增行程'}
            </button>
          </div>

          ${phoneState.calShowAddForm ? `
            <div class="${cardClass} rounded-2xl p-3.5 space-y-3">
              ${presets.length > 0 ? `
                <div class="space-y-1">
                  <span class="text-[11px] ${subTone}">點選用過的標題快速帶入：</span>
                  <div class="flex flex-wrap gap-1.5">
                    ${presets.map(p => {
                      const col = EVENT_COLORS.find(c => c.id === p.color) || EVENT_COLORS[0];
                      return `
                        <button type="button" data-preset-title="${escHtml(p.title)}" data-preset-color="${p.color}" class="cal-preset-pill px-2.5 py-0.5 rounded-full border text-[11px] font-medium flex items-center gap-1 ${isDark ? col.pillDark : col.pillLight}">
                          <span class="w-1.5 h-1.5 rounded-full" style="background:${col.dot};"></span>
                          <span>${escHtml(p.title)}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}

              <input id="calTitleInput" type="text" value="${escHtml(phoneState.calDraftTitle)}" placeholder="輸入標題（例如：上課、打工、約會…）" class="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${inputClass}" />

              <div class="flex items-center justify-between gap-2">
                <span class="text-xs ${subTone}">標記顏色：</span>
                <div class="flex items-center gap-2.5">
                  ${EVENT_COLORS.map(c => {
                    const active = phoneState.calDraftColor === c.id;
                    return `
                      <button type="button" data-ev-color="${c.id}" title="${c.name}" class="cal-color-btn w-6 h-6 rounded-full transition flex items-center justify-center ${active ? 'ring-2 ring-offset-1 ring-[#cf7b91] scale-110' : 'opacity-80'}" style="background:${c.dot};">
                        ${active ? '<span class="w-1.5 h-1.5 rounded-full bg-white"></span>' : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="space-y-1.5 pt-0.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs ${subTone}">時間段</span>
                  <label class="flex items-center gap-1.5 text-xs ${headingTone} cursor-pointer">
                    <input id="calAllDayCheck" type="checkbox" ${phoneState.calDraftAllDay ? 'checked' : ''} class="accent-[#cf7b91]" />
                    <span>全天</span>
                  </label>
                </div>
                ${!phoneState.calDraftAllDay ? `
                  <div class="flex items-center gap-2">
                    <input id="calStartInput" type="time" value="${phoneState.calDraftStart}" class="flex-1 px-2.5 py-1.5 rounded-xl border text-xs tabular-nums focus:outline-none ${inputClass}" />
                    <span class="text-xs ${subTone}">～</span>
                    <input id="calEndInput" type="time" value="${phoneState.calDraftEnd}" class="flex-1 px-2.5 py-1.5 rounded-xl border text-xs tabular-nums focus:outline-none ${inputClass}" />
                  </div>
                ` : ''}
              </div>

              <input id="calLocInput" type="text" value="${escHtml(phoneState.calDraftLocation)}" placeholder="地點（選填，例如：文化大學、店裡）" class="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${inputClass}" />

              <div class="space-y-1.5">
                <label class="flex items-center gap-1.5 text-xs ${headingTone} cursor-pointer">
                  <input id="calRepeatCheck" type="checkbox" ${phoneState.calDraftRepeat ? 'checked' : ''} class="accent-[#cf7b91]" />
                  <span>每週固定重複（適合固定課表或班表）</span>
                </label>
                ${phoneState.calDraftRepeat ? `
                  <div class="grid grid-cols-7 gap-1 pt-0.5">
                    ${weekNames.map((wn, idx) => {
                      const on = phoneState.calDraftRepeatDays.includes(idx);
                      return `
                        <button type="button" data-dow="${idx}" class="cal-dow-btn py-1.5 rounded-lg text-[11px] font-medium transition ${
                          on ? 'pink-btn-primary' : (isDark ? 'bg-[#24181d] text-[#b899a3]' : 'bg-white/80 text-[#84626c]')
                        }">${wn}</button>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </div>

              <button id="btnSaveCalEvent" type="button" class="w-full py-2 rounded-xl pink-btn-primary text-xs font-semibold">
                存進行事曆
              </button>
            </div>
          ` : ''}

          ${selectedEvents.length === 0 ? `
            <div class="rounded-2xl border border-dashed ${isDark ? 'border-[#493039] text-[#b899a3]' : 'border-[#e4c1cb] text-[#84626c]'} py-6 px-4 text-center text-xs">
              這天沒有排定行程，可以安心窩在屋裡
            </div>
          ` : `
            <div class="space-y-2.5">
              ${selectedEvents.map(ev => {
                const col = EVENT_COLORS.find(c => c.id === ev.color) || EVENT_COLORS[0];
                const timeBadge = ev.allDay ? '全天' : `${ev.startTime} – ${ev.endTime}`;
                return `
                  <div class="${cardClass} rounded-2xl p-3.5 flex items-center justify-between gap-2.5">
                    <div class="flex items-start gap-2.5 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style="background:${col.dot};"></span>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="font-serif text-sm font-semibold ${headingTone}">${escHtml(ev.title)}</span>
                          ${ev.repeatWeekly ? `<span class="text-[10px] px-1.5 py-0.5 rounded ${isDark ? 'bg-[#362329] text-[#f2a3b8]' : 'bg-[#f7dce3] text-[#a84d65]'}">每週</span>` : ''}
                        </div>
                        <p class="text-xs ${subTone} mt-0.5 tabular-nums">
                          ${timeBadge}${ev.location ? ` · 📍${escHtml(ev.location)}` : ''}
                        </p>
                      </div>
                    </div>
                    <button type="button" data-cal-del="${ev.id}" class="del-cal-btn w-6 h-6 rounded-full text-xs flex items-center justify-center shrink-0 ${subTone} hover:text-rose-400">
                      ${phoneState.calDelConfirmId === ev.id ? '!' : '✕'}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    document.getElementById('btnBackHomeFromCal').onclick = () => {
      phoneState.screen = 'home';
      renderPhoneScreen();
    };

    document.getElementById('btnPrevCalMonth').onclick = () => {
      if (!canGoPrev) return;
      phoneState.calMonth = clampCalendarMonth(shiftMonthKey(phoneState.calMonth, -1));
      renderPhoneScreen();
    };

    document.getElementById('btnNextCalMonth').onclick = () => {
      if (!canGoNext) return;
      phoneState.calMonth = clampCalendarMonth(shiftMonthKey(phoneState.calMonth, 1));
      renderPhoneScreen();
    };

    document.getElementById('btnJumpCalToday').onclick = () => {
      const td = getTodayIsoDate();
      phoneState.calMonth = clampCalendarMonth(td.slice(0, 7));
      phoneState.calSelectedDate = td;
      renderPhoneScreen();
    };

    body.querySelectorAll('.cal-day-btn').forEach(btn => {
      btn.onclick = () => {
        phoneState.calSelectedDate = btn.dataset.date;
        const [yy, mm, dd] = btn.dataset.date.split('-').map(Number);
        phoneState.calDraftRepeatDays = [new Date(yy, mm - 1, dd).getDay()];
        phoneState.calDelConfirmId = null;
        renderPhoneScreen();
      };
    });

    document.getElementById('btnToggleCalAdd').onclick = () => {
      phoneState.calShowAddForm = !phoneState.calShowAddForm;
      renderPhoneScreen();
    };

    if (phoneState.calShowAddForm) {
      const syncDraftFromInputs = () => {
        const t = document.getElementById('calTitleInput');
        const l = document.getElementById('calLocInput');
        const s = document.getElementById('calStartInput');
        const e = document.getElementById('calEndInput');
        if (t) phoneState.calDraftTitle = t.value;
        if (l) phoneState.calDraftLocation = l.value;
        if (s) phoneState.calDraftStart = s.value;
        if (e) phoneState.calDraftEnd = e.value;
      };

      body.querySelectorAll('.cal-preset-pill').forEach(btn => {
        btn.onclick = () => {
          syncDraftFromInputs();
          phoneState.calDraftTitle = btn.dataset.presetTitle;
          phoneState.calDraftColor = btn.dataset.presetColor;
          renderPhoneScreen();
        };
      });

      body.querySelectorAll('.cal-color-btn').forEach(btn => {
        btn.onclick = () => {
          syncDraftFromInputs();
          phoneState.calDraftColor = btn.dataset.evColor;
          renderPhoneScreen();
        };
      });

      const allDayChk = document.getElementById('calAllDayCheck');
      if (allDayChk) {
        allDayChk.onchange = e => {
          syncDraftFromInputs();
          phoneState.calDraftAllDay = e.target.checked;
          renderPhoneScreen();
        };
      }

      const repChk = document.getElementById('calRepeatCheck');
      if (repChk) {
        repChk.onchange = e => {
          syncDraftFromInputs();
          phoneState.calDraftRepeat = e.target.checked;
          renderPhoneScreen();
        };
      }

      body.querySelectorAll('.cal-dow-btn').forEach(btn => {
        btn.onclick = () => {
          syncDraftFromInputs();
          const d = Number(btn.dataset.dow);
          if (phoneState.calDraftRepeatDays.includes(d)) {
            if (phoneState.calDraftRepeatDays.length > 1) {
              phoneState.calDraftRepeatDays = phoneState.calDraftRepeatDays.filter(x => x !== d);
            }
          } else {
            phoneState.calDraftRepeatDays.push(d);
          }
          renderPhoneScreen();
        };
      });

      document.getElementById('btnSaveCalEvent').onclick = async () => {
        syncDraftFromInputs();
        const title = phoneState.calDraftTitle.trim();
        if (!title) {
          notifyToast('請先輸入行程標題喔');
          document.getElementById('calTitleInput')?.focus();
          return;
        }
        const ev = {
          id: 'cal-' + Date.now() + '-' + Math.floor(Math.random() * 999),
          title,
          color: phoneState.calDraftColor,
          date: phoneState.calSelectedDate,
          allDay: phoneState.calDraftAllDay,
          startTime: phoneState.calDraftStart || '09:00',
          endTime: phoneState.calDraftEnd || '12:00',
          location: phoneState.calDraftLocation.trim(),
          repeatWeekly: phoneState.calDraftRepeat,
          repeatDays: phoneState.calDraftRepeat ? [...phoneState.calDraftRepeatDays] : [],
          createdAt: Date.now()
        };
        phoneState.events.push(ev);
        phoneState.calDraftTitle = '';
        phoneState.calDraftLocation = '';
        phoneState.calShowAddForm = false;
        await saveEvents();
        renderPhoneScreen();
        notifyToast(`已加入「${ev.title}」`);
      };
    }

    body.querySelectorAll('.del-cal-btn').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.calDel;
        if (phoneState.calDelConfirmId !== id) {
          phoneState.calDelConfirmId = id;
          renderPhoneScreen();
          notifyToast('再點一次紅色驚嘆號確認刪除行程');
          return;
        }
        phoneState.events = phoneState.events.filter(x => x.id !== id);
        phoneState.calDelConfirmId = null;
        await saveEvents();
        renderPhoneScreen();
        notifyToast('已刪除該行程');
      };
    });
  }

  /* =========================================================================
     11. APP 3: EARRINGS ROTATION
     ========================================================================= */
  function renderEarringsApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const unwornList = phoneState.earrings.filter(e => !e.worn);
    const wornList = phoneState.earrings.filter(e => e.worn);
    const currentPick = phoneState.earrings.find(e => e.id === phoneState.currentPickId) || null;

    const appBg = isDark ? 'bg-[#1e1418]/94 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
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
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden rounded-t-3xl">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromEarrings" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <h3 class="font-serif text-sm font-semibold ${headingTone}">每週耳環輪值</h3>
          <button id="btnToggleAddEarring" class="text-xs px-3 py-1 rounded-full pink-btn-primary font-medium">
            + 新增照片
          </button>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          <div id="addEarringBox" class="${phoneState.draftPhotoData ? '' : 'hidden'} ${cardClass} rounded-2xl p-3.5 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-serif font-semibold ${headingTone}">新增耳環照片</span>
              <button id="btnCancelDraftEarring" class="text-xs ${subTone}">取消</button>
            </div>
            <div class="flex items-center gap-3">
              <button id="btnPickDraftPhoto" type="button" class="w-20 h-20 rounded-xl border-2 border-dashed ${isDark ? 'border-[#7a505e] bg-[#181013]' : 'border-[#dfa4b4] bg-white/80'} flex flex-col items-center justify-center overflow-hidden shrink-0">
                ${phoneState.draftPhotoData
                  ? `<img src="${phoneState.draftPhotoData}" class="w-full h-full object-cover" alt="預覽" />`
                  : `<span class="text-lg text-[#e598ab]">+</span><span class="text-[10px] ${subTone}">選照片</span>`
                }
              </button>
              <div class="flex-1 space-y-2">
                <input id="draftEarringNote" type="text" placeholder="小備註（選填，不填也可以）" class="w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none ${inputClass}" />
                <button id="btnConfirmSaveEarring" type="button" class="w-full py-2 rounded-xl pink-btn-primary text-xs font-medium">
                  放進待戴耳環盒
                </button>
              </div>
            </div>
          </div>

          <div class="${cardClass} rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h4 class="font-serif text-sm font-semibold ${headingTone}">本週搭配挑選</h4>
                <p class="text-[11px] ${subTone} mt-0.5">點照片左上角 ↓ / ↑ 可自由上下移動</p>
              </div>
              <button id="btnPickWeeklyEarring" class="pink-btn-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0">
                ✦ 本週搭配
              </button>
            </div>

            ${currentPick ? `
              <div class="rounded-xl ${resultBoxClass} border p-3.5 space-y-2.5">
                <div class="flex items-center gap-3.5">
                  <img src="${currentPick.imageData}" alt="本週搭配耳環" class="w-24 h-24 rounded-xl object-cover border border-[#e6c5cf]/50 shrink-0 shadow-sm" />
                  <div class="min-w-0 flex-1 space-y-1">
                    <span class="inline-block text-[10px] px-2 py-0.5 rounded-full ${isDark ? 'bg-[#5a3542] text-[#ffdce5]' : 'bg-[#f7dce3] text-[#a84d65]'} font-medium">本週選中</span>
                    <p class="font-serif text-sm font-semibold ${headingTone} truncate">
                      ${escHtml(currentPick.note || '未命名耳飾')}
                    </p>
                    <p class="text-[11px] ${subTone}">已自動移入下方「本輪已戴過」</p>
                  </div>
                </div>

                <div class="rounded-xl ${remarkBoxClass} border p-3 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-serif font-semibold ${isDark ? 'text-[#f2a3b8]' : 'text-[#9c4c62]'}">晏聿的小評價</span>
                    <button id="btnReRollRemark" class="text-[11px] ${isDark ? 'text-[#f2a3b8]/85' : 'text-[#9c4c62]/80'} hover:underline">換一句</button>
                  </div>
                  <p class="font-serif text-xs leading-relaxed ${isDark ? 'text-[#f5e3e8]' : 'text-[#462e35]'}">
                    ${phoneState.isGeneratingRemark ? '（晏聿正拿著照片端詳這副耳飾...）' : escHtml(phoneState.currentRemark || pickOfflineRemark(currentPick))}
                  </p>
                </div>
              </div>
            ` : `
              <div class="rounded-xl ${emptyBoxClass} border border-dashed py-5 px-3 text-center text-xs">
                ${phoneState.earrings.length === 0
                  ? '先點右上角「+ 新增照片」把妳的耳環放進來吧'
                  : '按下「✦ 本週搭配」，從待戴區挑一副耳環'}
              </div>
            `}
          </div>

          <div class="space-y-2.5">
            <div class="flex items-center justify-between px-0.5">
              <h4 class="font-serif text-xs font-semibold ${headingTone}">本輪待戴（${unwornList.length} 副）</h4>
              <span class="text-[11px] ${subTone}">↓ 移至已戴 · ✕ 移除</span>
            </div>
            ${unwornList.length === 0 ? `
              <div class="rounded-xl ${emptyBoxClass} border py-5 text-center text-xs">
                ${phoneState.earrings.length === 0 ? '目前還沒有耳環照片' : '這一輪全部都戴過囉！再按一次「本週搭配」就會全部回來'}
              </div>
            ` : `
              <div class="grid grid-cols-3 gap-2.5">
                ${unwornList.map(item => `
                  <div class="earring-thumb-card group bg-white" data-earring-id="${item.id}">
                    <img src="${item.imageData}" alt="${escHtml(item.note || '耳環')}" class="w-full h-full object-cover" />
                    <button type="button" data-move-id="${item.id}" data-move-to="worn" title="手動移到已戴過" class="move-earring-btn absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-[#cf7b91]/90 hover:bg-[#b85d75] text-white text-xs font-bold flex items-center justify-center shadow">
                      ↓
                    </button>
                    ${item.note ? `<span class="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[10px] px-1.5 py-0.5 truncate">${escHtml(item.note)}</span>` : ''}
                    <button type="button" data-del-id="${item.id}" class="del-earring-btn absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white text-[11px] flex items-center justify-center">
                      ${phoneState.deleteConfirmId === item.id ? '!' : '✕'}
                    </button>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <div class="space-y-2.5 pt-1">
            <div class="flex items-center justify-between px-0.5">
              <h4 class="font-serif text-xs font-semibold ${subTone}">本輪已戴過（${wornList.length} 副）</h4>
              ${wornList.length > 0 ? `<button id="btnResetCycleNow" class="text-[11px] ${backBtnTone} hover:underline">全部放回待戴區</button>` : ''}
            </div>
            ${wornList.length === 0 ? `
              <div class="rounded-xl ${emptyBoxClass} border py-4 text-center text-[11px]">
                挑中或手動下移的耳環會暫時在這裡，點 ↑ 可隨時單獨放回待戴區
              </div>
            ` : `
              <div class="grid grid-cols-3 gap-2.5">
                ${wornList.map(item => `
                  <div class="earring-thumb-card opacity-90 bg-white" data-earring-id="${item.id}">
                    <img src="${item.imageData}" alt="${escHtml(item.note || '已戴過耳環')}" class="w-full h-full object-cover" />
                    <button type="button" data-move-id="${item.id}" data-move-to="unworn" title="放回待戴區" class="move-earring-btn absolute top-1.5 left-1.5 px-2 h-6 rounded-full bg-[#cf7b91]/90 hover:bg-[#b85d75] text-white text-[10px] font-semibold flex items-center justify-center gap-0.5 shadow">
                      <span>↑</span>${item.id === phoneState.currentPickId ? '<span>本週</span>' : ''}
                    </button>
                    ${item.note ? `<span class="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[10px] px-1.5 py-0.5 truncate">${escHtml(item.note)}</span>` : ''}
                    <button type="button" data-del-id="${item.id}" class="del-earring-btn absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white text-[11px] flex items-center justify-center">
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

    body.querySelectorAll('.move-earring-btn').forEach(btn => {
      btn.onclick = async e => {
        e.stopPropagation();
        const id = btn.dataset.moveId;
        const target = btn.dataset.moveTo;
        const item = phoneState.earrings.find(x => x.id === id);
        if (!item) return;

        if (target === 'worn') {
          item.worn = true;
          notifyToast('已手動移到「本輪已戴過」');
        } else {
          item.worn = false;
          item.isCurrentPick = false;
          if (phoneState.currentPickId === id) {
            phoneState.currentPickId = null;
            phoneState.currentRemark = '';
          }
          notifyToast('已放回「本輪待戴」');
        }
        phoneState.deleteConfirmId = null;
        await saveEarrings();
        renderPhoneScreen();
      };
    });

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

  /* =========================================================================
     12. APP 4: POCKET EXPENSE TRACKER
     ========================================================================= */
  function formatDayHeader(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const w = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][dt.getDay()];
    const isToday = dateStr === getTodayIsoDate();
    return `${m}月${d}日 ${w}${isToday ? ' · 今天' : ''}`;
  }

  function renderAccountingApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const appBg = isDark ? 'bg-[#1e1418]/94 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/90 border-[#4a313a]' : 'bg-white/80 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';
    const inputClass = isDark
      ? 'bg-[#170f12] border-[#4c333c] text-[#f8eaee] placeholder:text-[#9c7d87] focus:border-[#e598ab]'
      : 'bg-white border-[#e6c7d0] text-[#36262b] placeholder:text-[#a3858e] focus:border-[#cf7b91]';

    const cashColorClass = isDark ? 'pay-cash-dark' : 'pay-cash-light';
    const cardColorClass = isDark ? 'pay-card-dark' : 'pay-card-light';

    const monthItems = phoneState.expenses
      .filter(x => (x.date || '').startsWith(phoneState.accMonth))
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    let monthTotal = 0;
    let cashTotal = 0;
    let cardTotal = 0;
    const byCat = { '食費': 0, '娛樂': 0, '必須': 0, '固定': 0 };

    monthItems.forEach(item => {
      const amt = Number(item.amount) || 0;
      monthTotal += amt;
      if (item.payment === 'card') cardTotal += amt;
      else cashTotal += amt;
      if (Object.prototype.hasOwnProperty.call(byCat, item.category)) {
        byCat[item.category] += amt;
      } else {
        byCat['必須'] += amt;
      }
    });

    const dayGroups = [];
    const dayMap = new Map();
    monthItems.forEach(item => {
      if (!dayMap.has(item.date)) {
        const grp = { date: item.date, total: 0, items: [] };
        dayMap.set(item.date, grp);
        dayGroups.push(grp);
      }
      const g = dayMap.get(item.date);
      g.total += Number(item.amount) || 0;
      g.items.push(item);
    });

    const activeDaysCount = dayGroups.length;
    const avgDaily = activeDaysCount > 0 ? Math.round(monthTotal / activeDaysCount) : 0;

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden rounded-t-3xl">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromAcc" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <div class="flex items-center gap-2.5">
            <button id="btnPrevAccMonth" class="w-7 h-7 rounded-full hover:bg-black/10 text-xs flex items-center justify-center ${subTone}">‹</button>
            <span class="font-serif text-sm font-semibold ${headingTone} tabular-nums">${formatMonthLabel(phoneState.accMonth)}</span>
            <button id="btnNextAccMonth" class="w-7 h-7 rounded-full hover:bg-black/10 text-xs flex items-center justify-center ${subTone}">›</button>
          </div>
          <span class="text-xs font-serif font-semibold ${backBtnTone} tabular-nums">${fmtMoney(monthTotal)}</span>
        </div>

        <div class="px-4 pt-3 pb-1 shrink-0">
          <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl ${isDark ? 'bg-[#170f12]' : 'bg-[#f4e4e9]'} text-xs">
            <button type="button" data-acc-tab="daily" class="acc-subtab-btn py-1.5 rounded-lg font-serif font-medium transition ${
              phoneState.accTab === 'daily' ? 'pink-btn-primary' : subTone
            }">記一筆＆日計</button>
            <button type="button" data-acc-tab="summary" class="acc-subtab-btn py-1.5 rounded-lg font-serif font-medium transition ${
              phoneState.accTab === 'summary' ? 'pink-btn-primary' : subTone
            }">月度總結</button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          ${phoneState.accTab === 'daily' ? `
            <div class="${cardClass} rounded-2xl p-3.5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="font-serif text-xs font-semibold ${headingTone}">新增花費</span>
                <input id="accDateInput" type="date" value="${phoneState.accDraftDate}" class="px-2.5 py-1 rounded-lg border text-xs tabular-nums focus:outline-none ${inputClass}" />
              </div>

              <div class="grid grid-cols-4 gap-2">
                ${EXPENSE_CATEGORIES.map(cat => {
                  const active = phoneState.accDraftCat === cat;
                  const cls = active
                    ? 'pink-btn-primary font-semibold'
                    : (isDark ? 'bg-[#24181d] border border-[#4a313a] text-[#d6bcc4]' : 'bg-white/80 border border-[#e8cad3] text-[#5e414a]');
                  return `<button type="button" data-cat="${cat}" class="acc-cat-btn py-1.5 rounded-xl text-xs transition ${cls}">${cat}</button>`;
                }).join('')}
              </div>

              <div class="flex items-center gap-2">
                <button type="button" data-pay="cash" class="acc-pay-btn px-3 py-2 rounded-xl border text-xs font-semibold transition shrink-0 ${
                  phoneState.accDraftPay === 'cash'
                    ? (isDark ? 'border-[#5eead4] bg-[#133830] text-[#5eead4]' : 'border-[#197856] bg-[#e6f6ef] text-[#197856]')
                    : (isDark ? 'border-[#4a313a] bg-[#24181d] text-[#9c7d87]' : 'border-[#e8cad3] bg-white/70 text-[#9b7a84]')
                }">● 現金</button>

                <button type="button" data-pay="card" class="acc-pay-btn px-3 py-2 rounded-xl border text-xs font-semibold transition shrink-0 ${
                  phoneState.accDraftPay === 'card'
                    ? (isDark ? 'border-[#93c5fd] bg-[#182c49] text-[#93c5fd]' : 'border-[#2f5fb3] bg-[#eaf1fc] text-[#2f5fb3]')
                    : (isDark ? 'border-[#4a313a] bg-[#24181d] text-[#9c7d87]' : 'border-[#e8cad3] bg-white/70 text-[#9b7a84]')
                }">● 信用卡</button>

                <input id="accAmountInput" type="number" inputmode="numeric" min="1" placeholder="金額" class="w-full min-w-0 px-3 py-2 rounded-xl border text-xs font-semibold tabular-nums focus:outline-none ${inputClass}" />
              </div>

              <div class="flex items-center gap-2">
                <input id="accNoteInput" type="text" placeholder="備註（例如：午餐、咖啡、車票…選填）" class="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs focus:outline-none ${inputClass}" />
                <button id="btnAddExpense" type="button" class="pink-btn-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0">記下來</button>
              </div>
            </div>

            <div class="flex items-center justify-between px-1 text-[11px]">
              <span class="${subTone}">每日明細（自動加總當日花費）</span>
              <div class="flex items-center gap-3 font-medium">
                <span class="${cashColorClass}">● 現金</span>
                <span class="${cardColorClass}">● 信用卡</span>
              </div>
            </div>

            ${dayGroups.length === 0 ? `
              <div class="rounded-2xl border border-dashed ${isDark ? 'border-[#493039] text-[#b899a3]' : 'border-[#e4c1cb] text-[#84626c]'} py-9 px-4 text-center text-xs">
                ${formatMonthLabel(phoneState.accMonth)} 還沒有記帳紀錄，在上面填個金額就能開始記囉
              </div>
            ` : dayGroups.map(grp => `
              <div class="${cardClass} rounded-2xl p-3.5 space-y-2">
                <div class="flex items-center justify-between pb-2 border-b ${isDark ? 'border-[#4a313a]' : 'border-[#edd2da]'}">
                  <span class="font-serif text-xs font-semibold ${headingTone}">${formatDayHeader(grp.date)}</span>
                  <span class="text-xs font-serif font-bold ${backBtnTone} tabular-nums">日計 ${fmtMoney(grp.total)}</span>
                </div>
                <div class="space-y-2">
                  ${grp.items.map(it => {
                    const payCls = it.payment === 'card' ? cardColorClass : cashColorClass;
                    const badgeCls = isDark ? 'bg-[#362329] text-[#f2c6d2]' : 'bg-[#f7e4ea] text-[#784956]';
                    return `
                      <div class="flex items-center justify-between gap-2 text-xs py-0.5">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 ${badgeCls}">${escHtml(it.category)}</span>
                          <span class="truncate text-xs ${it.note ? headingTone : subTone}">${escHtml(it.note || (it.payment === 'card' ? '信用卡消費' : '現金支出'))}</span>
                        </div>
                        <div class="flex items-center gap-2.5 shrink-0">
                          <span class="font-semibold tabular-nums ${payCls}">${fmtMoney(it.amount)}</span>
                          <button type="button" data-exp-id="${it.id}" class="del-exp-btn w-5 h-5 rounded-full text-[11px] flex items-center justify-center ${subTone} hover:text-rose-400">
                            ${phoneState.accDelConfirmId === it.id ? '!' : '✕'}
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          ` : `
            <div class="${cardClass} rounded-2xl p-4 space-y-3">
              <div class="flex items-baseline justify-between">
                <div>
                  <p class="text-xs ${subTone}">${formatMonthLabel(phoneState.accMonth)} 總支出</p>
                  <div class="font-serif text-3xl font-bold ${headingTone} tabular-nums mt-0.5">${fmtMoney(monthTotal)}</div>
                </div>
                <div class="text-right text-[11px] ${subTone}">
                  <div>共記 ${monthItems.length} 筆</div>
                  <div class="mt-0.5">有記帳日均 ${fmtMoney(avgDaily)}</div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2.5 pt-2.5 border-t ${isDark ? 'border-[#4a313a]' : 'border-[#edd2da]'}">
                <div class="rounded-xl p-3 ${isDark ? 'bg-[#182925]/80 border border-[#2c4f46]' : 'bg-[#eef9f4] border border-[#cdeadd]'}">
                  <div class="text-[11px] font-medium ${cashColorClass}">● 現金支付合計</div>
                  <div class="font-serif text-base font-bold tabular-nums mt-0.5 ${cashColorClass}">${fmtMoney(cashTotal)}</div>
                </div>
                <div class="rounded-xl p-3 ${isDark ? 'bg-[#192438]/80 border border-[#2d4369]' : 'bg-[#eff5fd] border border-[#cfe0fa]'}">
                  <div class="text-[11px] font-medium ${cardColorClass}">● 信用卡支付合計</div>
                  <div class="font-serif text-base font-bold tabular-nums mt-0.5 ${cardColorClass}">${fmtMoney(cardTotal)}</div>
                </div>
              </div>
            </div>

            <div class="${cardClass} rounded-2xl p-4 space-y-3">
              <h4 class="font-serif text-sm font-semibold ${headingTone}">四項分類總結</h4>
              <div class="space-y-3">
                ${EXPENSE_CATEGORIES.map(cat => {
                  const val = byCat[cat] || 0;
                  const pct = monthTotal > 0 ? Math.round((val / monthTotal) * 100) : 0;
                  return `
                    <div class="space-y-1">
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-medium ${headingTone}">${cat}</span>
                        <span class="tabular-nums ${subTone}">
                          <strong class="${headingTone}">${fmtMoney(val)}</strong> (${pct}%)
                        </span>
                      </div>
                      <div class="w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#170f12]' : 'bg-[#f2dfe5]'}">
                        <div class="h-full rounded-full" style="width:${pct}%; background: linear-gradient(90deg, #e598ab, #cf7b91);"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="${cardClass} rounded-2xl p-4 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-serif text-xs font-semibold ${headingTone}">晏聿的隨手備註</span>
                <button id="btnAskYanYuLedger" type="button" class="text-xs px-3 py-1 rounded-full pink-btn-primary font-medium">
                  讓晏聿瞄一眼
                </button>
              </div>
              <p class="font-serif text-xs leading-relaxed ${subTone}">
                ${phoneState.accLoadingRemark
                  ? '（晏聿正拿著細框眼鏡看妳這個月的數字...）'
                  : escHtml(phoneState.accYanYuNote || '平時只替妳安靜加總；想聽我說兩句的時候再按右上角按鈕就好。')}
              </p>
            </div>

            ${monthItems.length > 0 ? `
              <div class="pt-1 flex justify-center">
                <button id="btnDeleteAccMonth" type="button" class="px-4 py-2 rounded-xl border text-xs font-medium transition ${
                  phoneState.accDelMonthConfirm
                    ? 'border-rose-400 bg-rose-500/20 text-rose-400 font-semibold'
                    : (isDark ? 'border-[#4a313a] text-[#b899a3] hover:text-rose-300' : 'border-[#e4c1cb] text-[#84626c] hover:text-rose-600')
                }">
                  ${phoneState.accDelMonthConfirm
                    ? `確定要清空 ${formatMonthLabel(phoneState.accMonth)} 的全部 ${monthItems.length} 筆紀錄？（再點一次）`
                    : `清空 ${formatMonthLabel(phoneState.accMonth)} 的記帳紀錄`}
                </button>
              </div>
            ` : ''}
          `}
        </div>
      </div>
    `;

    document.getElementById('btnBackHomeFromAcc').onclick = () => {
      phoneState.screen = 'home';
      phoneState.accDelMonthConfirm = false;
      renderPhoneScreen();
    };

    document.getElementById('btnPrevAccMonth').onclick = () => {
      phoneState.accMonth = shiftMonthKey(phoneState.accMonth, -1);
      phoneState.accYanYuNote = '';
      phoneState.accDelMonthConfirm = false;
      renderPhoneScreen();
    };

    document.getElementById('btnNextAccMonth').onclick = () => {
      phoneState.accMonth = shiftMonthKey(phoneState.accMonth, 1);
      phoneState.accYanYuNote = '';
      phoneState.accDelMonthConfirm = false;
      renderPhoneScreen();
    };

    body.querySelectorAll('.acc-subtab-btn').forEach(btn => {
      btn.onclick = () => {
        phoneState.accTab = btn.dataset.accTab;
        phoneState.accDelMonthConfirm = false;
        renderPhoneScreen();
      };
    });

    if (phoneState.accTab === 'daily') {
      const dateIn = document.getElementById('accDateInput');
      if (dateIn) {
        dateIn.onchange = e => {
          if (e.target.value) {
            phoneState.accDraftDate = e.target.value;
            phoneState.accMonth = e.target.value.slice(0, 7);
            renderPhoneScreen();
          }
        };
      }

      body.querySelectorAll('.acc-cat-btn').forEach(btn => {
        btn.onclick = () => {
          phoneState.accDraftCat = btn.dataset.cat;
          renderPhoneScreen();
        };
      });

      body.querySelectorAll('.acc-pay-btn').forEach(btn => {
        btn.onclick = () => {
          phoneState.accDraftPay = btn.dataset.pay;
          renderPhoneScreen();
        };
      });

      const submitExpense = async () => {
        const amtIn = document.getElementById('accAmountInput');
        const noteIn = document.getElementById('accNoteInput');
        const amt = Math.round(Number(amtIn ? amtIn.value : 0));
        if (!amt || amt <= 0) {
          notifyToast('請先輸入花費金額喔');
          if (amtIn) amtIn.focus();
          return;
        }
        const dateVal = (document.getElementById('accDateInput')?.value || phoneState.accDraftDate || getTodayIsoDate());
        const item = {
          id: 'exp-' + Date.now() + '-' + Math.floor(Math.random() * 999),
          date: dateVal,
          category: phoneState.accDraftCat,
          payment: phoneState.accDraftPay,
          amount: amt,
          note: (noteIn ? noteIn.value.trim() : ''),
          createdAt: Date.now()
        };
        phoneState.expenses.unshift(item);
        phoneState.accMonth = dateVal.slice(0, 7);
        phoneState.accYanYuNote = '';
        await saveExpenses();
        renderPhoneScreen();
        notifyToast(`已記下 ${item.category} ${fmtMoney(amt)}`);
      };

      const addBtn = document.getElementById('btnAddExpense');
      if (addBtn) addBtn.onclick = submitExpense;

      const amtInput = document.getElementById('accAmountInput');
      if (amtInput) {
        amtInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitExpense();
          }
        });
      }

      body.querySelectorAll('.del-exp-btn').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.expId;
          if (phoneState.accDelConfirmId !== id) {
            phoneState.accDelConfirmId = id;
            renderPhoneScreen();
            notifyToast('再點一次紅色驚嘆號確認刪除這筆帳');
            return;
          }
          phoneState.expenses = phoneState.expenses.filter(x => x.id !== id);
          phoneState.accDelConfirmId = null;
          phoneState.accYanYuNote = '';
          await saveExpenses();
          renderPhoneScreen();
          notifyToast('已刪除這筆紀錄');
        };
      });
    } else {
      const askBtn = document.getElementById('btnAskYanYuLedger');
      if (askBtn) {
        askBtn.onclick = async () => {
          phoneState.accLoadingRemark = true;
          renderPhoneScreen();
          const remark = await generateYanYuLedgerRemark({
            monthLabel: formatMonthLabel(phoneState.accMonth),
            total: monthTotal,
            cashTotal,
            cardTotal,
            count: monthItems.length,
            byCat
          });
          phoneState.accYanYuNote = remark;
          phoneState.accLoadingRemark = false;
          if (phoneState.isOpen && phoneState.screen === 'accounting') {
            renderPhoneScreen();
          }
        };
      }

      const delMonthBtn = document.getElementById('btnDeleteAccMonth');
      if (delMonthBtn) {
        delMonthBtn.onclick = async () => {
          if (!phoneState.accDelMonthConfirm) {
            phoneState.accDelMonthConfirm = true;
            renderPhoneScreen();
            notifyToast('再點一次按鈕就會清空整個月份的紀錄喔');
            return;
          }
          const targetMonth = phoneState.accMonth;
          phoneState.expenses = phoneState.expenses.filter(x => !(x.date || '').startsWith(targetMonth));
          phoneState.accDelMonthConfirm = false;
          phoneState.accYanYuNote = '';
          await saveExpenses();
          renderPhoneScreen();
          notifyToast(`已清空 ${formatMonthLabel(targetMonth)} 的所有記帳`);
        };
      }
    }
  }

  /* =========================================================================
     13. APP 5: PHONE SETTINGS
     ========================================================================= */
  function renderSettingsApp(body) {
    const isDark = phoneState.themeMode === 'dark';
    const appBg = isDark ? 'bg-[#1e1418]/94 text-[#f8eaee]' : 'bg-[#fdf6f8]/94 text-[#36262b]';
    const navBg = isDark ? 'bg-[#281b20]/90 border-[#4a313a]' : 'bg-white/80 border-[#edd2da]';
    const backBtnTone = isDark ? 'text-[#f2a3b8]' : 'text-[#b85d75]';
    const headingTone = isDark ? 'text-[#f9ecef]' : 'text-[#472d35]';
    const subTone = isDark ? 'text-[#c4a6b0]' : 'text-[#84626c]';
    const cardClass = isDark ? 'pink-card-dark' : 'pink-card-glass';

    body.innerHTML = `
      <div class="flex-1 flex flex-col ${appBg} backdrop-blur-md overflow-hidden rounded-t-3xl">
        <div class="px-4 py-2.5 border-b ${navBg} flex items-center justify-between shrink-0">
          <button id="btnBackHomeFromSettings" class="text-xs ${backBtnTone} font-medium flex items-center gap-1">
            <span>‹</span><span>桌面</span>
          </button>
          <h3 class="font-serif text-sm font-semibold ${headingTone}">手機設定</h3>
          <span class="w-8"></span>
        </div>

        <div class="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          <div class="${cardClass} rounded-2xl p-4 space-y-3">
            <div>
              <h4 class="font-serif text-sm font-semibold ${headingTone}">外觀顯示模式</h4>
              <p class="text-[11px] ${subTone} mt-0.5">依桌布明暗切換手機字體與介面底色</p>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <button type="button" data-theme="light" class="theme-mode-btn rounded-xl p-3 border text-left transition flex items-center gap-2.5 ${
                !isDark
                  ? 'border-[#cf7b91] bg-[#f9e6ec] text-[#472d35] shadow-sm'
                  : 'border-[#4a313a] bg-[#24181d] text-[#c4a6b0]'
              }">
                <span class="w-6 h-6 rounded-full bg-[#fff5f8] border border-[#e3b8c5] flex items-center justify-center text-xs text-[#b85d75] shrink-0">☀</span>
                <div>
                  <div class="text-xs font-semibold">淺色模式</div>
                  <div class="text-[10px] opacity-75">亮色桌布・深字</div>
                </div>
              </button>

              <button type="button" data-theme="dark" class="theme-mode-btn rounded-xl p-3 border text-left transition flex items-center gap-2.5 ${
                isDark
                  ? 'border-[#e598ab] bg-[#3d262f] text-[#fff5f7] shadow-sm'
                  : 'border-[#ecd0d8] bg-white/70 text-[#6e525b]'
              }">
                <span class="w-6 h-6 rounded-full bg-[#24171c] border border-[#6e4956] flex items-center justify-center text-xs text-[#f3b5c6] shrink-0">☾</span>
                <div>
                  <div class="text-xs font-semibold">深色模式</div>
                  <div class="text-[10px] opacity-75">深色桌布・淺字</div>
                </div>
              </button>
            </div>
          </div>

          <div class="${cardClass} rounded-2xl p-4 space-y-3">
            <div>
              <h4 class="font-serif text-sm font-semibold ${headingTone}">更改手機桌布</h4>
              <p class="text-[11px] ${subTone} mt-0.5">可以上傳自己的照片，或挑選內建柔霧色調</p>
            </div>

            <button id="btnUploadCustomWp" type="button" class="w-full py-2.5 rounded-xl pink-btn-primary text-xs font-medium">
              從相簿選取桌布照片
            </button>

            <div class="grid grid-cols-2 gap-2.5 pt-1">
              ${PRESET_WALLPAPERS.map(wp => {
                const active = phoneState.wallpaper.type === 'preset' && phoneState.wallpaper.value === wp.id;
                const btnTone = active
                  ? (isDark ? 'border-[#e598ab] bg-[#3d262f] text-[#fff5f7]' : 'border-[#cf7b91] bg-[#f9e6ec] text-[#472d35]')
                  : (isDark ? 'border-[#4a313a] bg-[#24181d] text-[#d6bcc4]' : 'border-[#ecd0d8] bg-white/70 text-[#472d35]');
                return `
                  <button type="button" data-wp-id="${wp.id}" class="preset-wp-btn rounded-xl p-2.5 border text-left flex items-center gap-2.5 transition ${btnTone}">
                    <span class="w-7 h-7 rounded-lg shrink-0 border border-black/15" style="background:${wp.css};"></span>
                    <span class="text-xs font-medium">${wp.name}</span>
                  </button>
                `;
              }).join('')}
            </div>

            ${phoneState.wallpaper.type === 'custom' ? `
              <button id="btnResetDefaultWp" type="button" class="w-full py-2 rounded-xl border ${isDark ? 'border-[#5a3b46] text-[#d6bcc4] hover:bg-white/5' : 'border-[#dfb8c3] text-[#7c5a64] hover:bg-white/70'} text-xs transition">
                恢復預設柔霧櫻粉桌布
              </button>
            ` : ''}
          </div>

          <div class="${cardClass} rounded-2xl p-4 space-y-1.5">
            <h4 class="font-serif text-sm font-semibold ${headingTone}">本機資料狀態</h4>
            <p class="text-xs ${subTone}">
              已登錄 <span class="font-semibold ${backBtnTone}">${phoneState.earrings.length}</span> 副耳飾、<span class="font-semibold ${backBtnTone}">${phoneState.yanyuCamPool.length}</span> 張視訊照片、<span class="font-semibold ${backBtnTone}">${phoneState.events.length}</span> 項月曆行程、累積 <span class="font-semibold ${backBtnTone}">${phoneState.expenses.length}</span> 筆記帳紀錄，均保存在本機資料庫中。
            </p>
          </div>
          <div class="${cardClass} rounded-2xl p-4 space-y-2.5">
            <div>
              <h4 class="font-serif text-sm font-semibold ${headingTone}">手機資料打包與搬移</h4>
              <p class="text-[11px] ${subTone} mt-0.5">
                打包月曆、記帳、耳環輪值與目前留存的聊天紀錄（.json），換手機可一鍵還原
              </p>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-0.5">
              <button id="btnExportPhonePack" type="button" class="pink-btn-primary py-2 rounded-xl text-xs font-semibold">
                打包手機存檔
              </button>
              <button id="btnImportPhonePack" type="button" class="py-2 rounded-xl border ${isDark ? 'border-[#5a3b46] text-[#d6bcc4] hover:bg-white/5' : 'border-[#dfb8c3] text-[#7c5a64] hover:bg-white/70'} text-xs font-medium transition">
                還原手機存檔
              </button>
            </div>
            <input id="phonePackFileInput" type="file" accept="application/json,.json" class="hidden" />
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
    const exportPackBtn = document.getElementById('btnExportPhonePack');
    if (exportPackBtn) {
      exportPackBtn.onclick = () => {
        const d = new Date();
        const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const packPayload = {
          type: 'jichu_pink_phone_pack_v1',
          exportedAt: new Date().toISOString(),
          events: phoneState.events,
          expenses: phoneState.expenses,
          earrings: phoneState.earrings,
          messages: phoneState.messages,
          themeMode: phoneState.themeMode,
          wallpaper: phoneState.wallpaper
        };
        const blob = new Blob([JSON.stringify(packPayload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jichu_phone_pack_${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        notifyToast('已打包月曆、記帳、耳環與目前聊天紀錄');
      };
    }

    const packFileInput = document.getElementById('phonePackFileInput');
    const importPackBtn = document.getElementById('btnImportPhonePack');
    if (importPackBtn && packFileInput) {
      importPackBtn.onclick = () => packFileInput.click();
      packFileInput.onchange = async e => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
          const text = await file.text();
          const data = JSON.parse(text);
          if (!data || typeof data !== 'object') {
            notifyToast('這份檔案格式不對喔');
            return;
          }
          if (Array.isArray(data.events)) {
            phoneState.events = data.events;
            await saveEvents();
          }
          if (Array.isArray(data.expenses)) {
            phoneState.expenses = data.expenses;
            await saveExpenses();
          }
          if (Array.isArray(data.earrings)) {
            phoneState.earrings = data.earrings;
            const cur = phoneState.earrings.find(x => x.isCurrentPick);
            phoneState.currentPickId = cur ? cur.id : null;
            phoneState.currentRemark = cur ? (cur.lastRemark || '') : '';
            await saveEarrings();
          }
          if (Array.isArray(data.messages)) {
            phoneState.messages = data.messages;
            await saveChatMessages();
          }
          if (data.themeMode === 'light' || data.themeMode === 'dark') {
            phoneState.themeMode = data.themeMode;
            await saveThemeMode();
          }
          if (data.wallpaper && data.wallpaper.type && data.wallpaper.value) {
            phoneState.wallpaper = data.wallpaper;
            await saveWallpaper();
          }
          applyPhoneWallpaper();
          renderPhoneScreen();
          notifyToast('已還原這支手機的存檔資料');
        } catch (err) {
          notifyToast('讀取手機存檔失敗，請確認檔案是否完整');
        }
      };
    }
  }

  /* =========================================================================
     14. BOOTSTRAP
     ========================================================================= */
  async function initPinkPhone() {
    injectPhoneStyles();
    injectDeskPhoneHotspot();
    await loadPhoneData();
    syncUnreadIndicatorsAcrossScenes();
    setInterval(updatePhoneClock, 15000);
    setInterval(maybeSendProactiveMessage, 15 * 60 * 1000);
    setInterval(syncUnreadIndicatorsAcrossScenes, 2500);

    window.addEventListener('cabin:user-presence-change', e => {
      const detail = (e && e.detail) || {};
      if (detail.mode === 'home' || detail.mode === 'out' || detail.mode === 'date') {
        phoneState.presence = {
          mode: detail.mode,
          note: String(detail.note || ''),
          date: detail.date || getTodayIsoDate()
        };
        if (detail.mode === 'out') {
          setTimeout(() => {
            syncUnreadIndicatorsAcrossScenes();
            maybeSendProactiveMessage();
          }, 400);
        }
        if (phoneState.isOpen && phoneState.screen === 'home') {
          renderPhoneScreen();
        }
      }
    });
  }

  window.CabinPhone = {
    open: openPhoneModal,
    close: closePhoneModal,
    setScreen: screenName => openPhoneModal(screenName),
    getUnread: () => Boolean(phoneState.chatUnread),
    getVideoStudyState
  };
  window.addEventListener('cabin:open-phone', () => openPhoneModal());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPinkPhone);
  } else {
    initPinkPhone();
  }
})();
