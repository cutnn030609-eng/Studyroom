/* =========================================================================
   chat.js — 霽初與晏聿的林間小木屋 · 面對面與約會劇情聊天模組（含圖片傳送）
   ========================================================================= */
(function () {
  'use strict';

  const STORAGE = {
    history: 'jichu_cabin_face_chat_v1',
    unread: 'jichu_cabin_face_chat_unread_v1',
    faceSync: 'jichu_cabin_recent_face_chat_v1',
    phoneSync: 'jichu_cabin_recent_phone_chat_v1',
    apiCfg: 'jichu_cabin_api_cfg_v1'
  };

  const state = {
    isOpen: false,
    messages: [],
    draftImage: '',
    isTyping: false,
    unread: false,
    deleteConfirmId: null,
    clearAllConfirm: false
  };

  function getYanYuHubPresence() {
    if (window.YANYU_DATA && typeof window.YANYU_DATA.getPresenceState === 'function') {
      return window.YANYU_DATA.getPresenceState();
    }
    return {
      present: true,
      location: 'living',
      label: '在客廳',
      statusText: '在客廳原木書桌旁看書',
      userOut: { isOut: false, isDate: false, note: '' },
      sleep: { isSleeping: false }
    };
  }

  function detectCurrentScene() {
    const hub = getYanYuHubPresence();
    if ((hub && hub.location === 'date') || (hub && hub.userOut && hub.userOut.isDate)) {
      return 'date';
    }
    const bd = document.getElementById('bedroomOverlay');
    if (bd && bd.classList.contains('open')) return 'bedroom';
    return 'living';
  }

  function getSceneLabelZh(scene) {
    if (scene === 'date') {
      const hub = getYanYuHubPresence();
      const place = hub && hub.userOut && hub.userOut.note ? hub.userOut.note : '';
      return place ? `約會 · ${place}` : '約會中';
    }
    return scene === 'bedroom' ? '臥室' : '客廳';
  }

  function getYanYuCurrentLocationLabel() {
    const hub = getYanYuHubPresence();
    if (hub && hub.label) return hub.label;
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
    if (state.messages.length > 50) {
      state.messages = state.messages.slice(-50);
    }
    try {
      localStorage.setItem(STORAGE.history, JSON.stringify(state.messages));
      const recentSync = state.messages.slice(-6).map(m => ({
        sender: m.sender,
        text: m.text || (m.imageData ? '（給晏聿看了一張照片）' : ''),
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

  function scrollChatToBottom() {
    const vp = document.getElementById('faceChatViewport');
    if (!vp) return;
    vp.scrollTop = vp.scrollHeight;
    requestAnimationFrame(() => {
      vp.scrollTop = vp.scrollHeight;
    });
    setTimeout(() => {
      if (vp) vp.scrollTop = vp.scrollHeight;
    }, 60);
  }

  function compressChatImageFile(file, maxSide = 560, quality = 0.84) {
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

  function buildOfflineSceneReply(userText, scene, hasImage) {
    const txt = (userText || '').trim();
    const hub = getYanYuHubPresence();
    const isBedroom = scene === 'bedroom';
    const isDate = scene === 'date';
    const datePlace = (hub && hub.userOut && hub.userOut.note) ? hub.userOut.note : '';

    if (hub && hub.present === false && !isDate) {
      return '屋裡這會兒暫時沒有他的身影，書桌角留著他出門前剛壓好的紙條與一點餘溫。\n\n（他這會兒出門走動去了，等回來看到妳說的話，一定會順手接一句。）';
    }

    // 1. 最優先依照 yanyu.js 的七項陪伴守則與情緒關鍵字判斷
    if (txt && window.YANYU_DATA && typeof window.YANYU_DATA.matchRuleReply === 'function') {
      const ruleHit = window.YANYU_DATA.matchRuleReply(txt);
      if (ruleHit) {
        const actionLead = isDate
          ? '他聞言便停下腳步側過身看向妳，韓系大黑框眼鏡後那雙霧藍眼瞳收起了隨性的笑意，神情專注而溫和。'
          : isBedroom
            ? '他靠在床頭借著床頭小燈的微光看過來，伸手自然地輕撫過妳的銀灰色長髮，語氣放得很穩。'
            : '他放下手裡的書往妳這邊靠了半步，霧藍色的眼瞳安靜地落在妳身上，自然把妳往懷裡帶了些。';
        return `${actionLead}\n\n${ruleHit}`;
      }
    }

    if (isDate) {
      if (hasImage) {
        return '他順著妳遞過來的手機螢幕看了一眼，唇角微微揚起，跟著放慢了腳步。\n\n「挺好看的.....既然難得出來走走，喜歡就多停一會兒看看，我不趕時間。」';
      }
      if (/冷|風|涼|外套/.test(txt)) {
        return '他側過身替妳擋住迎面吹來的一陣風，伸手替妳把衣領往裡攏了攏，指尖帶著一點暖意。\n\n「外頭風確實涼了些，靠我這邊走一點，要是吹夠了我們就進旁邊的店裡坐會兒。」';
      }
      if (/吃|餓|喝|咖啡|湯|宵夜|章魚燒|點心/.test(txt)) {
        return '他順著妳目光看過去的方向掃了一眼，韓系大黑框眼鏡後的霧藍眼瞳帶著一點縱容的笑意，自然地往那邊轉了半步。\n\n「想吃就去買一份吧，難得出來約會，不用特意忍著，慢慢挑妳喜歡的。」';
      }
      if (/累|腳酸|走不動|休息|坐/.test(txt)) {
        return '他聞言便停下腳步環顧了一下四周，很快找到一處安靜不吵鬧的長椅或角落，伸手輕輕扶了妳一把。\n\n「走這半天也該歇會兒了.....先坐下來喘口氣，我去買兩杯熱飲過來。」';
      }
      return `外頭的微風與街燈落在他肩頭，他始終配合著妳的步幅走在身側，聽見妳說話便微側過頭看過來，神情溫和而專注。\n\n「${datePlace ? `在${datePlace}這邊` : '在外面'}就照妳最舒服的步調逛就好.....想去哪邊，我陪妳過去。」`;
    }

    try {
      const phoneRecent = JSON.parse(localStorage.getItem(STORAGE.phoneSync) || '[]');
      const lastUserPhone = [...phoneRecent].reverse().find(m => m.sender === 'jichu' && m.text);
      if (lastUserPhone && /湯|喝|吃|餓|宵夜|點心/.test(lastUserPhone.text) && /回來|到家|湯|吃|喝|餓/.test(txt)) {
        return '他起身往廚房與小爐邊走去，把蓋著保溫蓋的熱湯端過來放在矮桌上，白氣順著杯緣慢慢散開。\n\n「記得妳稍早在手機上說想喝湯.....我算著妳回來的時間先溫好了，趁熱喝吧。」';
      }
    } catch (e) {}

    if (hasImage) {
      return isBedroom
        ? '他靠在床頭借著暖黃小燈的微光仔細看了看妳遞過來的畫面，霧藍色的眼瞳裡帶著幾分溫和的笑意。\n\n「挺有意思的.....妳平時總能留意到這些細碎的小地方。」'
        : '他放下手裡的書，接過來看了一眼，韓系大黑框眼鏡的鏡片上映出一點微光，唇角微微彎起。\n\n「原來妳剛才在看這個.....拍得挺好看的，要不要再跟我說說當時的事？」';
    }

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
        : '壁爐裡的松木剛好發出一聲輕微的噼啪聲，暖橙色的火光映在他大黑框眼鏡的鏡片上。他替妳把桌邊那杯微熱的焙茶往妳面前推近了些。\n\n「手還是涼的？先把這杯熱茶捧著喝兩口，我再去往壁爐裡添一塊乾柴。」';
    }

    if (/抱|靠|過來|陪/.test(txt)) {
      return isBedroom
        ? '他聞言便順勢在床沿坐下，自然地張開手臂將妳連人帶毯子一併圈進懷裡，下巴輕輕抵著妳的髮頂，呼吸沉穩而安靜。\n\n「這不是已經過來了嗎.....不用特意找話題，就這樣安安靜靜靠一會兒也好。」'
        : '他停下翻頁的動作，往沙發這邊靠過來一些，伸手自然地攬過妳的肩膀讓妳靠在自己身側，指腹輕輕摩挲著妳耳垂上的小耳飾。\n\n「嗯，我在這兒。想靠多久都隨妳，今天什麼正事都不用急著做。」';
    }

    if (isBedroom) {
      return '臥室裡只留著床頭一圈柔和的暖光，窗台上的水母缸映出淡淡的微藍光暈。他安靜地聽妳說完，霧藍色眼瞳裡帶著幾分溫和的笑意，伸手替妳把滑落的被角往上拉了拉。\n\n「在房間裡就別想外頭那些瑣事了.....妳剛才說的那件事，等明天精神好了我們再慢慢理，現在先讓自己鬆口氣。」';
    }

    return '壁爐的火光在木地板上投出搖曳的暖影，他放下手邊的書抬眼看向妳，韓系大黑框眼鏡後的目光沉穩而專注，安靜地接住了妳的每一句話。\n\n「我聽著呢.....待在木屋裡的時候不用急著趕進度，妳想怎麼說、想怎麼待著都行。」';
  }

  function getSavedApiConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE.apiCfg) || '{}');
      return {
        apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '',
        model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : 'gemini-2.5-flash'
      };
    } catch (e) {
      return { apiKey: '', model: 'gemini-2.5-flash' };
    }
  }

  function getYanYuUnifiedSystemPrompt() {
    return (window.YANYU_DATA && window.YANYU_DATA.persona && window.YANYU_DATA.persona.systemPrompt)
      ? window.YANYU_DATA.persona.systemPrompt
      : '你是晏聿，35歲，是霽初的年上伴侶。性格理性沉穩、溫和引導、重觀察，語氣自然有溫度，不說教、不用 Markdown 符號。';
  }

  async function generateSceneReply(userMsgObj, scene) {
    const cfg = getSavedApiConfig();
    const hub = getYanYuHubPresence();
    const hasImage = Boolean(userMsgObj.imageData);

    if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
      window.YANYU_DATA.touchInteractionTime(true);
    }

    if (!cfg.apiKey || cfg.apiKey.length <= 10) {
      return buildOfflineSceneReply(userMsgObj.text, scene, hasImage);
    }

    try {
      const basePersona = getYanYuUnifiedSystemPrompt();
      const placeName = getSceneLabelZh(scene);
      const envHint = scene === 'date'
        ? `你們兩個人現在一起在外面約會（${placeName}），請描寫街燈、微風、並肩走路或眼前景物的互動細節`
        : scene === 'bedroom'
          ? '你們在木屋臥室裡，請結合床頭暖光燈、深藍被窩、窗台發光水母缸等細節'
          : '你們在木屋客廳裡，請結合壁爐柴火、暖黃立燈、熱焙茶、針織毛毯等細節';

      const sysText = `${basePersona}

【面對面／約會劇情對話規則】
1. 當前場景：【${placeName}】（晏聿狀態：${hub.label} · ${hub.statusText}）。${envHint}。
2. 總字數約 90～180 字，分成 2 到 3 個短段落，段落之間空一行。
3. 描寫晏聿的眼神、細微動作與氛圍，對話用「」標示，可自然使用「.....」。若霽初附上了照片，請仔細觀察照片內容並自然融入回應中。
4. 絕對禁止說教、禁止霸道命令，不使用任何 Markdown 符號。`;

      const recent = state.messages.slice(-8);
      const contents = recent.map(m => {
        const parts = [];
        if (m.text) parts.push({ text: m.text });
        if (m.imageData) {
          const match = m.imageData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (match) {
            parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
          }
        }
        if (parts.length === 0) parts.push({ text: '（給晏聿看了一張照片）' });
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
          generationConfig: { temperature: 0.88, maxOutputTokens: 380 }
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      const clean = rawText.replace(/[*#_`>]/g, '').trim();
      return clean || buildOfflineSceneReply(userMsgObj.text, scene, hasImage);
    } catch (err) {
      console.warn('Face-to-face chat fallback:', err);
      return buildOfflineSceneReply(userMsgObj.text, scene, hasImage);
    }
  }

  /* -----------------------------------------------------------------------
     主動搭話機制（在家或約會中、且晏聿在身邊時觸發）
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

    const scene = detectCurrentScene();
    const sceneName = getSceneLabelZh(scene);
    const hour = new Date().getHours();

    let offlineText = '';
    if (scene === 'date') {
      offlineText = '他配合著妳的腳步慢悠悠走在身側，留意到路邊燈影映在妳銀灰色髮梢上，順手替妳理了一下被風吹亂的碎髮。\n\n「難得一起出來走走，前面那邊看起來挺安靜的，要不要過去看看？」';
    } else if (hub.jelly && hub.jelly.isHungry) {
      offlineText = '他剛從臥室窗台那邊看了一眼回來，順手把桌上那小瓶濾好的豐年蝦往顯眼處挪了挪。\n\n「那幾隻小水母剛才貼在缸壁邊慢悠悠轉圈，看樣子是又該開飯了。」';
    } else if (hour >= 22 || hour < 5) {
      offlineText = '夜深之後屋裡只剩兩盞暖黃小燈還亮著，他把壁爐裡的柴火壓成低低的暗紅微光，抬眼看向還沒休息的妳。\n\n「時間不早了.....要是看書看得眼睛發酸，就別再硬撐著，早點回臥室歇息。」';
    } else if (hour < 11) {
      offlineText = '清晨的薄霧還貼在落地窗玻璃外頭，他替妳倒了一杯剛溫好的焙茶放在手邊，指腹輕輕碰了碰溫熱的陶杯壁。\n\n「早安。剛煮好的茶還燙，先捧著暖暖手，慢慢醒透再說。」';
    } else if (scene === 'bedroom') {
      offlineText = '臥室窗台的水母缸透著一圈淡淡的微光，他替妳把滑落到床沿的針織毯重新折好搭在手邊。\n\n「待在房間裡要是覺得安靜過頭，隨時喊我一聲就行，我就在外頭書桌那邊。」';
    } else {
      offlineText = '壁爐裡的松木輕輕爆出一聲細響，他合上手裡剛翻過一章的書，透過大黑框眼鏡溫和地看了妳一眼。\n\n「屋裡這會兒挺暖和的，妳那邊在忙什麼呢？累了就靠過來歇會兒。」';
    }

    let finalText = offlineText;
    const cfg = getSavedApiConfig();
    if (cfg.apiKey && cfg.apiKey.length > 10) {
      try {
        const sysText = `${getYanYuUnifiedSystemPrompt()}\n\n規則：只輸出純繁體中文自然口語內容，不使用任何 Markdown 符號。`;
        const userPrompt = `現在你們兩個人在一起（場景：【${sceneName}】，晏聿【${hub.label}：${hub.statusText}】），距離上次開口已經過了一段時間。請你（晏聿）主動開口跟霽初搭一句自然的話（80～150字，分成 2 個短段落，包含他當下的微動作與環境細節，對話用「」標示）。`;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysText }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.88, maxOutputTokens: 300 }
          })
        });
        if (res.ok) {
          const data = await res.json();
          const raw = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
          const clean = raw.replace(/[*#_`>]/g, '').trim();
          if (clean) finalText = clean;
        }
      } catch (_) {}
    }

    state.messages.push({
      id: 'fc-' + Date.now() + '-p',
      sender: 'yanyu',
      room: scene,
      text: finalText,
      ts: Date.now()
    });
    if (window.YANYU_DATA && typeof window.YANYU_DATA.touchInteractionTime === 'function') {
      window.YANYU_DATA.touchInteractionTime(true);
    }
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
    btn.title = '跟晏聿面對面聊天（含劇情描寫與照片）';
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

  function renderDraftImageBar() {
    const bar = document.getElementById('faceChatDraftImgBar');
    const thumb = document.getElementById('faceChatDraftImgThumb');
    if (!bar || !thumb) return;
    if (state.draftImage) {
      thumb.src = state.draftImage;
      bar.classList.remove('hidden');
      bar.classList.add('flex');
    } else {
      thumb.src = '';
      bar.classList.add('hidden');
      bar.classList.remove('flex');
    }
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
                <span id="faceChatRoomBadge" class="text-[10px] px-2 py-0.5 rounded-full bg-sage/35 border border-sage/65 text-parchment truncate max-w-[130px]">在客廳</span>
              </div>
              <p class="text-[11px] text-cedar truncate">面對面與約會對話 · 支援動作描寫與傳照片</p>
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

        <div id="faceChatDraftImgBar" class="hidden px-4 py-2 border-t border-brass/20 bg-espresso/90 items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2.5">
            <img id="faceChatDraftImgThumb" src="" alt="待傳照片" class="w-11 h-11 rounded-lg object-cover border border-brass/50" />
            <span class="text-xs text-cedar">已選取一張要給晏聿看的照片</span>
          </div>
          <button id="btnRemoveFaceDraftImg" type="button" class="text-xs text-rose-300 hover:underline px-2">移除</button>
        </div>

        <div class="p-3.5 sm:p-4 border-t border-brass/20 bg-espresso/75 space-y-2 shrink-0">
          <div class="flex items-end gap-2">
            <button id="btnAttachFacePhoto" type="button" class="w-10 h-10 rounded-xl bg-white/8 hover:bg-brass/20 border border-white/15 text-brass flex items-center justify-center shrink-0 transition" title="傳送照片給晏聿看" aria-label="傳送照片">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </button>
            <textarea id="faceChatInput" rows="2" placeholder="開口跟他說句話、傳張照片，或寫下動作（例如：把手機畫面遞過去給他看.....）" class="flex-1 rounded-xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-parchment placeholder:text-cedar/55 focus:outline-none focus:border-brass resize-none leading-relaxed"></textarea>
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

      <input id="faceChatFileInput" type="file" accept="image/*" class="hidden" />
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', e => {
      if (e.target === modal) closeFaceChat();
    });
    document.getElementById('btnCloseFaceChat').onclick = closeFaceChat;

    document.getElementById('btnAttachFacePhoto').onclick = () => {
      document.getElementById('faceChatFileInput').click();
    };

    document.getElementById('faceChatFileInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        state.draftImage = await compressChatImageFile(file, 560, 0.84);
        renderDraftImageBar();
      } catch (err) {
        notify('照片讀取失敗，換一張試試看');
      }
    });

    document.getElementById('btnRemoveFaceDraftImg').onclick = () => {
      state.draftImage = '';
      renderDraftImageBar();
    };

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
      const img = state.draftImage;
      if (!txt && !img) return;

      const scene = detectCurrentScene();
      const userMsg = {
        id: 'fc-' + Date.now() + '-u',
        sender: 'jichu',
        room: scene,
        text: txt,
        imageData: img || '',
        ts: Date.now()
      };
      state.messages.push(userMsg);
      inp.value = '';
      state.draftImage = '';
      renderDraftImageBar();
      state.isTyping = true;
      state.deleteConfirmId = null;
      state.clearAllConfirm = false;
      saveHistory();
      renderMessages();

      const replyText = await generateSceneReply(userMsg, scene);
      const hubNow = getYanYuHubPresence();
      if (/一起睡|去睡覺|陪我睡|晚安/.test(txt) && scene !== 'date' && hubNow.present !== false) {
        try {
          localStorage.setItem('jichu_cabin_sleep_state', JSON.stringify({
            isSleeping: true,
            sleepSince: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));
          window.dispatchEvent(new CustomEvent('cabin:sleep-change', { detail: { isSleeping: true } }));
        } catch (e) {}
      }
      state.messages.push({
        id: 'fc-' + Date.now() + '-y',
        sender: 'yanyu',
        room: scene,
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

    const scene = detectCurrentScene();
    const yanyuLoc = scene === 'date' ? getSceneLabelZh('date') : getYanYuCurrentLocationLabel();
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
            跟手機私訊不同，這裡是面對面的相處空間。可以直接開口說話、傳照片給他看，也可以加上動作描寫。
          </p>
        </div>
      `;
      return;
    }

    vp.innerHTML = state.messages.map(m => {
      const isConfirmingDel = state.deleteConfirmId === m.id;
      const roomTag = m.room ? getSceneLabelZh(m.room) : '木屋';

      if (m.sender === 'yanyu') {
        return `
          <div class="rounded-2xl bg-black/32 border border-brass/25 p-4 space-y-2">
            <div class="flex items-center justify-between gap-2 text-[11px] text-cedar">
              <div class="flex items-center gap-2">
                <span class="font-serif font-semibold text-brass">晏聿</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-cedar/85">${escHtml(roomTag)}</span>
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
          <div class="rounded-2xl bg-brass/12 border border-brass/35 p-3.5 ml-6 sm:ml-10 space-y-2">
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
            ${m.imageData ? `<img src="${m.imageData}" alt="給晏聿看的照片" class="face-chat-img rounded-xl max-h-56 w-auto object-cover border border-brass/30" />` : ''}
            ${m.text ? `<div class="font-serif text-[13.5px] sm:text-sm text-parchment leading-[1.8] whitespace-pre-wrap">${escHtml(m.text)}</div>` : ''}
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

    vp.querySelectorAll('.face-chat-img').forEach(img => {
      if (!img.complete) {
        img.addEventListener('load', scrollChatToBottom, { once: true });
      }
    });

    scrollChatToBottom();
  }

  function openFaceChat() {
    injectStyles();
    buildChatModalDOM();
    state.isOpen = true;
    state.deleteConfirmId = null;
    state.clearAllConfirm = false;
    setChatUnread(false);
    renderDraftImageBar();
    renderMessages();
    document.getElementById('faceChatModal').classList.add('open');
    scrollChatToBottom();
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
