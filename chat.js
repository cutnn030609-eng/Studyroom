/* =========================================================================
   chat.js — 霽初與晏聿的林間小木屋 · 在家面對面劇情聊天模組
   功能：客廳與臥室全屋通用入口、細膩動作與氛圍描寫、
         在家主動搭話與未讀小金點提示、與手機私訊記憶互通、單則刪除與清空
   ========================================================================= */
(function () {
  'use strict';

  const STORAGE = {
    history: 'jichu_cabin_face_chat_v1',
    unread: 'jichu_cabin_face_chat_unread_v1',
    faceSync: 'jichu_cabin_recent_face_chat_v1',
    phoneSync: 'jichu_cabin_recent_phone_chat_v1'
  };

  const state = {
    isOpen: false,
    messages: [],
    isTyping: false,
    unread: false,
    deleteConfirmId: null,
    clearAllConfirm: false
  };

  function detectCurrentRoom() {
    const bd = document.getElementById('bedroomOverlay');
    if (bd && bd.classList.contains('open')) return 'bedroom';
    return 'living';
  }

  function getRoomLabelZh(room) {
    return room === 'bedroom' ? '臥室' : '客廳';
  }

  function getYanYuHubPresence() {
    if (window.YANYU_DATA && typeof window.YANYU_DATA.getPresenceState === 'function') {
      return window.YANYU_DATA.getPresenceState();
    }
    return {
      present: true,
      location: 'living',
      label: '在客廳',
      statusText: '在客廳原木書桌旁看書',
      userOut: { isOut: false, note: '' },
      sleep: { isSleeping: false }
    };
  }

  function getYanYuCurrentLocationLabel() {
    const hub = getYanYuHubPresence();
    if (hub && hub.label) return hub.label;

    const badge = document.getElementById('companionPresenceBadge');
    const statusEl = document.getElementById('companionStatusText');
    const badgeTxt = badge ? badge.textContent.trim() : '';
    const statusTxt = statusEl ? statusEl.textContent.trim() : '';

    if (badgeTxt.includes('出門') || /步道|採買|散步|出門|不在屋裡/.test(statusTxt)) {
      return '暫時出門';
    }
    if (/臥室|水母缸|床頭|被褥/.test(statusTxt)) {
      return '在臥室';
    }
    return '在客廳';
  }

  function loadHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE.history) || '[]');
      if (Array.isArray(raw)) state.messages = raw;
    } catch (e) {
      state.messages = [];
    }
    try {
      state.unread = localStorage.getItem(STORAGE.unread) === '1';
    } catch (e) {
      state.unread = false;
    }
  }

  function saveHistory() {
    if (state.messages.length > 60) {
      state.messages = state.messages.slice(-60);
    }
    try {
      localStorage.setItem(STORAGE.history, JSON.stringify(state.messages));
      const recentSync = state.messages.slice(-6).map(m => ({
        sender: m.sender,
        text: m.text || '',
        ts: m.ts || Date.now()
      }));
      localStorage.setItem(STORAGE.faceSync, JSON.stringify(recentSync));
    } catch (e) {}
  }

  function setChatUnread(flag) {
    state.unread = Boolean(flag);
    try {
      localStorage.setItem(STORAGE.unread, state.unread ? '1' : '0');
    } catch (e) {}
    const dot = document.getElementById('topFaceChatUnreadDot');
    if (dot) dot.classList.toggle('hidden', !state.unread);
  }

  function formatTimeStamp(ts) {
    const d = ts ? new Date(ts) : new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function notify(msg) {
    if (window.CabinRooms && typeof window.CabinRooms.showToast === 'function') {
      window.CabinRooms.showToast(msg);
    }
  }

  function buildOfflineSceneReply(userText, room) {
    const txt = (userText || '').trim();
    const hub = getYanYuHubPresence();
    const isBedroom = room === 'bedroom';

    if (hub && hub.present === false) {
      return '屋裡這會兒暫時沒有他的身影，桌上留著一點他剛才離開前的痕跡。\n\n（他這會兒出門走動去了，等回來看到妳說的話，應該會順手接一句吧。）';
    }

    try {
      const phoneRecent = JSON.parse(localStorage.getItem(STORAGE.phoneSync) || '[]');
      const lastUserPhone = [...phoneRecent].reverse().find(m => m.sender === 'jichu' && m.text);
      if (lastUserPhone && /湯|喝|吃|餓|宵夜|點心/.test(lastUserPhone.text) && /回來|到家|湯|吃|喝|餓/.test(txt)) {
        return '他起身往廚房與小爐邊走去，把蓋著保溫蓋的熱湯端過來放在矮桌上，白氣順著杯緣慢慢散開。\n\n「記得妳稍早在手機上說想喝湯.....我算著妳回來的時間先溫好了，趁熱喝吧。」';
      }
    } catch (e) {}

    if (/水母|豐年蝦|餵/.test(txt)) {
      return isBedroom
        ? '他順著妳的視線看向窗台邊微亮的水母缸，指腹輕輕碰了碰玻璃外壁，水母正一傘一傘地慢悠悠游著。\n\n「剛才我替妳看過了，水溫很穩。要是覺得牠們游得慢了，隨時撒一點剛孵好的豐年蝦就行。」'
        : '他放下手裡的鋼筆，側過身朝臥室門邊的方向看了一眼，唇角帶著一點無奈又縱容的笑意。\n\n「又惦記著窗台那幾隻小水母了？走吧，我陪妳進去看看它們餓了沒。」';
    }

    if (/累|困|睏|想睡|睡覺|躺/.test(txt)) {
      return isBedroom
        ? '他伸手將床頭那盞暖黃小燈又調暗了幾分，順勢替妳掀開一角深藍色的柔軟被窩，掌心微暖地輕撫過妳的銀灰色長髮。\n\n「困了就別硬撐著說話了，快躺進來蓋好被子，我就在旁邊陪著妳。」'
        : '他合上手裡的舊精裝書，起身走過來替妳把滑落到膝蓋的針織毯重新攏好，指尖順勢輕輕理了理妳耳側的碎髮。\n\n「看妳眼皮都快垂下來了，要是真累了，我們現在就回房間躺下歇著。」';
    }

    if (/冷|涼|火|壁爐|茶/.test(txt)) {
      return isBedroom
        ? '他走過去把臥室窗戶的縫隙再扣緊些，回身拿起搭在椅背上的厚毛毯披到妳肩上，動作不疾不徐。\n\n「山裡入夜後確實涼得快，先把毯子裹好，我去客廳端杯剛溫好的焙茶進來給妳暖手。」'
        : '壁爐裡的松木剛好發出一聲輕微的噼啪聲，暖橙色的火光映在他細框眼鏡的鏡片上。他替妳把桌邊那杯微熱的焙茶往妳面前推近了些。\n\n「手還是涼的？先把這杯熱茶捧著喝兩口，我再去往壁爐裡添一塊乾柴。」';
    }

    if (/抱|靠|過來|陪/.test(txt)) {
      return isBedroom
        ? '他聞言便順勢在床沿坐下，自然地張開手臂將妳連人帶毯子一併圈進懷裡，下巴輕輕抵著妳的髮頂，呼吸沉穩而安靜。\n\n「這不是已經過來了嗎.....不用特意找話題，就這樣安安靜靜靠一會兒也好。」'
        : '他停下翻頁的動作，往沙發這邊靠過來一些，伸手自然地攬過妳的肩膀讓妳靠在自己身側，指腹輕輕摩挲著妳耳垂上的小耳飾。\n\n「嗯，我在這兒。想靠多久都隨妳，今天什麼正事都不用急著做。」';
    }

    if (isBedroom) {
      return '臥室裡只留著床頭一圈柔和的暖光，窗台上的水母缸映出淡淡的微藍光暈。他安靜地聽妳說完，灰色眼瞳裡帶著幾分溫和的笑意，伸手替妳把滑落的被角往上拉了拉。\n\n「在房間裡就別想外頭那些瑣事了.....妳剛才說的那件事，等明天精神好了我們再慢慢理，現在先讓自己鬆口氣。」';
    }

    return '壁爐的火光在木地板上投出搖曳的暖影，他放下手邊的書抬眼看向妳，細框眼鏡後的目光沉穩而專注，安靜地接住了妳的每一句話。\n\n「我聽著呢.....待在木屋裡的時候不用急著趕進度，妳想怎麼說、想怎麼待著都行。」';
  }

  async function generateSceneReply(userText, room) {
    const roomName = getRoomLabelZh(room);
    const hub = getYanYuHubPresence();
    if (window.CabinRooms && typeof window.CabinRooms.isApiEnabled === 'function' && window.CabinRooms.isApiEnabled()) {
      try {
        const recent = state.messages.slice(-6).map(m =>
          `${m.sender === 'jichu' ? '霽初' : '晏聿'}：${m.text}`
        ).join('\n');

        const prompt = `現在你們兩個人一起待在林間小木屋裡。霽初目前在【${roomName}】，晏聿目前的位置狀態是【${hub.label}：${hub.statusText}】。
請用晏聿的視角與口吻回覆霽初剛才說的話或做的動作。
【格式與文風要求】
1. 總字數約 90～180 字，分成 2 到 3 個短段落，段落之間空一行。
2. 結合現場環境細節（${room === 'bedroom' ? '床頭暖光燈、深藍被窩、窗台發光水母缸' : '壁爐柴火、暖黃立燈、熱焙茶、針織毛毯'}）描寫晏聿的眼神、細微動作與氛圍，對話用「」標示，可自然使用「.....」。
3. 絕對禁止說教、禁止霸道命令，語氣溫柔沉穩、貼近有呼吸感，不使用任何 Markdown 符號。

【最近幾句現場對話】
${recent}

【霽初剛剛說／做】
${userText}`;

        const aiReply = await window.CabinRooms.callGeminiAPI(prompt, 360);
        if (aiReply) return aiReply;
      } catch (err) {
        console.warn('Face-to-face chat fallback:', err);
      }
    }
    return buildOfflineSceneReply(userText, room);
  }

  /* -----------------------------------------------------------------------
     在家主動搭話機制（只在「在窩裡」且晏聿在屋內、未睡覺時觸發）
     ----------------------------------------------------------------------- */
  async function maybeSendProactiveFaceChat() {
    const hub = getYanYuHubPresence();
    if (!hub || hub.present === false) return;
    if (hub.userOut && hub.userOut.isOut) return;
    if (hub.sleep && hub.sleep.isSleeping) return;

    const now = Date.now();
    const lastMsg = state.messages[state.messages.length - 1];
    const gapMs = lastMsg ? (now - (lastMsg.ts || 0)) : Infinity;
    if (gapMs < 3 * 3600 * 1000) return;

    const room = detectCurrentRoom();
    const roomName = getRoomLabelZh(room);
    const hour = new Date().getHours();

    let offlineText = '';
    if (hub.jelly && hub.jelly.isHungry) {
      offlineText = '他剛從臥室窗台那邊看了一眼回來，順手把桌上那小瓶濾好的豐年蝦往顯眼處挪了挪。\n\n「那幾隻小水母剛才貼在缸壁邊慢悠悠轉圈，看樣子是又該開飯了。」';
    } else if (hour >= 22 || hour < 5) {
      offlineText = '夜深之後屋裡只剩兩盞暖黃小燈還亮著，他把壁爐裡的柴火壓成低低的暗紅微光，抬眼看向還沒休息的妳。\n\n「時間不早了.....要是看書看得眼睛發酸，就別再硬撐著，早點回臥室歇息。」';
    } else if (hour < 11) {
      offlineText = '清晨的薄霧還貼在落地窗玻璃外頭，他替妳倒了一杯剛溫好的焙茶放在手邊，指腹輕輕碰了碰溫熱的陶杯壁。\n\n「早安。剛煮好的茶還燙，先捧著暖暖手，慢慢醒透再說。」';
    } else if (room === 'bedroom') {
      offlineText = '臥室窗台的水母缸透著一圈淡淡的微光，他替妳把滑落到床沿的針織毯重新折好搭在手邊。\n\n「待在房間裡要是覺得安靜過頭，隨時喊我一聲就行，我就在外頭書桌那邊。」';
    } else {
      offlineText = '壁爐裡的松木輕輕爆出一聲細響，他合上手裡剛翻過一章的書，透過細框眼鏡溫和地看了妳一眼。\n\n「屋裡這會兒挺暖和的，妳那邊在忙什麼呢？累了就靠過來歇會兒。」';
    }

    let finalText = offlineText;
    if (window.CabinRooms && typeof window.CabinRooms.isApiEnabled === 'function' && window.CabinRooms.isApiEnabled()) {
      try {
        const prompt = `現在你們兩個人都在林間小木屋裡（霽初在【${roomName}】，晏聿【${hub.label}：${hub.statusText}】），距離上次開口已經過了一段時間。
請你（晏聿）主動開口跟霽初搭一句自然的話（80～150字，分成 2 個短段落，包含他當下的微動作與屋內光影細節，對話用「」標示，不使用任何 Markdown 符號）。`;
        const aiText = await window.CabinRooms.callGeminiAPI(prompt, 300);
        if (aiText) finalText = aiText;
      } catch (_) {}
    }

    state.messages.push({
      id: 'fc-' + Date.now() + '-p',
      sender: 'yanyu',
      room,
      text: finalText,
      ts: Date.now()
    });
    saveHistory();

    if (state.isOpen) {
      renderMessages();
    } else {
      setChatUnread(true);
    }
  }

  function injectStyles() {
    if (document.getElementById('cabin-face-chat-styles')) return;
    const style = document.createElement('style');
    style.id = 'cabin-face-chat-styles';
    style.textContent = `
      #faceChatModal {
        position: fixed;
        inset: 0;
        z-index: 54;
        background: rgba(10, 8, 6, 0.72);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      #faceChatModal.open {
        display: flex;
      }
    `;
    document.head.appendChild(style);
  }

  function injectHeaderChatButton() {
    const companionBtn = document.getElementById('btnTopCompanion');
    if (!companionBtn || document.getElementById('btnTopFaceChat')) return;

    const btn = document.createElement('button');
    btn.id = 'btnTopFaceChat';
    btn.className = 'glass-pill rounded-full w-9 h-9 flex items-center justify-center text-parchment hover:bg-brass/15 transition relative';
    btn.title = '跟晏聿面對面聊天（含劇情描寫）';
    btn.setAttribute('aria-label', '跟晏聿面對面說話');
    btn.innerHTML = `
      <span id="topFaceChatUnreadDot" class="${state.unread ? '' : 'hidden'} absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-espresso shadow-[0_0_8px_rgba(252,211,77,0.9)]"></span>
      <svg class="w-4 h-4 text-brass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    `;

    companionBtn.parentNode.insertBefore(btn, companionBtn);
    btn.onclick = openFaceChat;
  }

  function buildChatModalDOM() {
    if (document.getElementById('faceChatModal')) return;

    const modal = document.createElement('div');
    modal.id = 'faceChatModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', '與晏聿面對面交談');

    modal.innerHTML = `
      <div class="glass-panel rounded-2xl w-full max-w-lg h-[86dvh] max-h-[720px] flex flex-col overflow-hidden">
        <div class="px-4 sm:px-5 py-3.5 border-b border-brass/25 bg-espresso/80 flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-full bg-brass/20 border border-brass/50 flex items-center justify-center font-serif text-sm font-semibold text-brass shrink-0">
              晏
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="font-serif text-sm sm:text-base font-semibold text-parchment">與晏聿交談</h3>
                <span id="faceChatRoomBadge" class="text-[10px] px-2 py-0.5 rounded-full bg-sage/35 border border-sage/65 text-parchment">在客廳</span>
              </div>
              <p class="text-[11px] text-cedar truncate">面對面相處對話 · 支援動作與氛圍描寫</p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button id="btnClearFaceChat" type="button" class="text-[11px] px-2.5 py-1 rounded-lg border border-white/15 text-cedar hover:text-rose-300 hover:border-rose-400/40 transition">
              清空紀錄
            </button>
            <button id="btnCloseFaceChat" type="button" class="p-1.5 rounded-lg hover:bg-white/10 text-cedar hover:text-parchment transition" aria-label="關閉聊天">
              ✕
            </button>
          </div>
        </div>

        <div id="faceChatViewport" class="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4"></div>

        <div class="p-3.5 sm:p-4 border-t border-brass/20 bg-espresso/75 space-y-2 shrink-0">
          <div class="flex items-end gap-2">
            <textarea id="faceChatInput" rows="2" placeholder="開口跟他說句話，或寫下妳的動作（例如：靠過去把頭枕在他肩上.....）" class="flex-1 rounded-xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-parchment placeholder:text-cedar/55 focus:outline-none focus:border-brass resize-none leading-relaxed"></textarea>
            <button id="btnSendFaceChat" type="button" class="px-4 py-2.5 rounded-xl bg-brass text-espresso text-xs font-semibold hover:opacity-90 transition shrink-0">
              說話
            </button>
          </div>
          <div class="flex items-center justify-between text-[10px] text-cedar/80 px-0.5">
            <span>點對話框右上角 ✕ 可刪除單則紀錄</span>
            <span id="faceChatCountLabel">0 則對話</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', e => {
      if (e.target === modal) closeFaceChat();
    });
    document.getElementById('btnCloseFaceChat').onclick = closeFaceChat;

    document.getElementById('btnClearFaceChat').onclick = () => {
      if (state.messages.length === 0) return;
      if (!state.clearAllConfirm) {
        state.clearAllConfirm = true;
        document.getElementById('btnClearFaceChat').textContent = '確認清空？';
        document.getElementById('btnClearFaceChat').classList.add('text-rose-300', 'border-rose-400/60');
        notify('再點一次「確認清空？」就會清除全部對話紀錄');
        return;
      }
      state.messages = [];
      state.clearAllConfirm = false;
      state.deleteConfirmId = null;
      saveHistory();
      renderMessages();
      notify('已清空面對面對話紀錄');
    };

    const sendAction = async () => {
      if (state.isTyping) return;
      const inp = document.getElementById('faceChatInput');
      const txt = inp ? inp.value.trim() : '';
      if (!txt) return;

      const room = detectCurrentRoom();
      state.messages.push({
        id: 'fc-' + Date.now() + '-u',
        sender: 'jichu',
        room,
        text: txt,
        ts: Date.now()
      });
      inp.value = '';
      state.isTyping = true;
      state.deleteConfirmId = null;
      state.clearAllConfirm = false;
      saveHistory();
      renderMessages();

      const replyText = await generateSceneReply(txt, room);
      state.messages.push({
        id: 'fc-' + Date.now() + '-y',
        sender: 'yanyu',
        room,
        text: replyText,
        ts: Date.now()
      });
      state.isTyping = false;
      saveHistory();
      renderMessages();
    };

    document.getElementById('btnSendFaceChat').onclick = sendAction;
    document.getElementById('faceChatInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendAction();
      }
    });
  }

  function renderMessages() {
    const vp = document.getElementById('faceChatViewport');
    const countLbl = document.getElementById('faceChatCountLabel');
    const clearBtn = document.getElementById('btnClearFaceChat');
    const roomBadge = document.getElementById('faceChatRoomBadge');
    if (!vp) return;

    const yanyuLoc = getYanYuCurrentLocationLabel();
    if (roomBadge) {
      roomBadge.textContent = yanyuLoc;
    }
    if (countLbl) {
      countLbl.textContent = `${state.messages.length} 則對話`;
    }
    if (clearBtn && !state.clearAllConfirm) {
      clearBtn.textContent = '清空紀錄';
      clearBtn.classList.remove('text-rose-300', 'border-rose-400/60');
    }

    if (state.messages.length === 0 && !state.isTyping) {
      vp.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center px-6 py-10 space-y-2.5">
          <p class="font-serif text-sm text-parchment/90">晏聿目前：${escHtml(yanyuLoc)}</p>
          <p class="text-xs text-cedar leading-relaxed">
            跟手機私訊不同，這裡是面對面的相處空間。可以直接開口跟他說話，也可以加上動作或神態描寫。
          </p>
        </div>
      `;
      return;
    }

    vp.innerHTML = state.messages.map(m => {
      const isConfirmingDel = state.deleteConfirmId === m.id;
      const roomTag = m.room ? getRoomLabelZh(m.room) : '木屋';

      if (m.sender === 'yanyu') {
        return `
          <div class="rounded-2xl bg-black/32 border border-brass/25 p-4 space-y-2">
            <div class="flex items-center justify-between gap-2 text-[11px] text-cedar">
              <div class="flex items-center gap-2">
                <span class="font-serif font-semibold text-brass">晏聿</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-cedar/85">${roomTag}</span>
                <span class="tabular-nums opacity-75">${formatTimeStamp(m.ts)}</span>
              </div>
              <button type="button" data-del-msg="${m.id}" class="del-face-msg px-1.5 py-0.5 rounded text-[11px] transition ${
                isConfirmingDel ? 'bg-rose-500/25 text-rose-300 font-semibold' : 'text-cedar/65 hover:text-rose-300'
              }" title="刪除此則對話">
                ${isConfirmingDel ? '確認刪除' : '✕'}
              </button>
            </div>
            <div class="font-serif text-[13.5px] sm:text-sm text-parchment/95 leading-[1.85] whitespace-pre-wrap">${escHtml(m.text)}</div>
          </div>
        `;
      } else {
        return `
          <div class="rounded-2xl bg-brass/12 border border-brass/35 p-3.5 ml-6 sm:ml-10 space-y-1.5">
            <div class="flex items-center justify-between gap-2 text-[11px] text-cedar">
              <div class="flex items-center gap-2">
                <span class="font-serif font-semibold text-parchment">霽初</span>
                <span class="tabular-nums opacity-75">${formatTimeStamp(m.ts)}</span>
              </div>
              <button type="button" data-del-msg="${m.id}" class="del-face-msg px-1.5 py-0.5 rounded text-[11px] transition ${
                isConfirmingDel ? 'bg-rose-500/25 text-rose-300 font-semibold' : 'text-cedar/65 hover:text-rose-300'
              }" title="刪除此則對話">
                ${isConfirmingDel ? '確認刪除' : '✕'}
              </button>
            </div>
            <div class="font-serif text-[13.5px] sm:text-sm text-parchment leading-[1.8] whitespace-pre-wrap">${escHtml(m.text)}</div>
          </div>
        `;
      }
    }).join('') + (state.isTyping ? `
      <div class="rounded-2xl bg-black/28 border border-brass/20 p-3.5 font-serif text-xs text-cedar animate-pulse">
        （晏聿正看著妳，思索著要怎麼回應.....）
      </div>
    ` : '');

    vp.querySelectorAll('.del-face-msg').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.delMsg;
        if (state.deleteConfirmId !== id) {
          state.deleteConfirmId = id;
          renderMessages();
          notify('再點一次「確認刪除」即可移除這則對話');
          return;
        }
        state.messages = state.messages.filter(x => x.id !== id);
        state.deleteConfirmId = null;
        saveHistory();
        renderMessages();
        notify('已刪除該則對話');
      };
    });

    vp.scrollTop = vp.scrollHeight;
  }

  function openFaceChat() {
    injectStyles();
    buildChatModalDOM();
    state.isOpen = true;
    state.deleteConfirmId = null;
    state.clearAllConfirm = false;
    setChatUnread(false);
    renderMessages();
    document.getElementById('faceChatModal').classList.add('open');
  }

  function closeFaceChat() {
    const modal = document.getElementById('faceChatModal');
    if (modal) modal.classList.remove('open');
    state.isOpen = false;
  }

  window.CabinChat = {
    open: openFaceChat,
    close: closeFaceChat
  };

  window.addEventListener('load', () => {
    injectStyles();
    loadHistory();
    injectHeaderChatButton();
    setTimeout(maybeSendProactiveFaceChat, 2500);
    setInterval(maybeSendProactiveFaceChat, 15 * 60 * 1000);
  });
})();
