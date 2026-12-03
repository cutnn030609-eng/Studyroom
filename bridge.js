/* ============================================================================
 * bridge.js — 林間小木屋全屋記憶中樞（書桌紙條 ↔ 手機訊息 ↔ 月曆 ↔ 書櫃 ↔ 耳環 ↔ 記帳）
 * ============================================================================ */

(function () {
  'use strict';

  const PHONE_DB_NAME = 'JichuPinkPhoneDB';
  const PHONE_STORE = 'kv';
  const origFetch = window.fetch.bind(window);

  /* =========================================================================
     1. DATE & TIME HELPERS
     ========================================================================= */
  function getTodayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getTomorrowIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getNowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* =========================================================================
     2. READ PHONE INDEXEDDB (CALENDAR, PRESENCE, IM CHAT, EARRINGS, LEDGER)
     ========================================================================= */
  function readAllPhoneData() {
    return new Promise(resolve => {
      const result = {
        earrings: [],
        expenses: [],
        messages: [],
        events: [],
        presence: null
      };

      if (!window.indexedDB) return resolve(result);

      try {
        const req = indexedDB.open(PHONE_DB_NAME, 1);
        req.onerror = () => resolve(result);
        req.onsuccess = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(PHONE_STORE)) {
            db.close();
            return resolve(result);
          }
          try {
            const tx = db.transaction(PHONE_STORE, 'readonly');
            const store = tx.objectStore(PHONE_STORE);

            const keys = [
              ['earrings', 'earrings_list_v1'],
              ['expenses', 'expenses_list_v1'],
              ['messages', 'chat_messages_v1'],
              ['events', 'calendar_events_v1'],
              ['presence', 'presence_status_v1']
            ];

            let pending = keys.length;
            keys.forEach(([prop, k]) => {
              const g = store.get(k);
              g.onsuccess = () => {
                if (g.result !== undefined && g.result !== null) {
                  result[prop] = g.result;
                }
                if (--pending === 0) {
                  db.close();
                  resolve(result);
                }
              };
              g.onerror = () => {
                if (--pending === 0) {
                  db.close();
                  resolve(result);
                }
              };
            });
          } catch (_) {
            db.close();
            resolve(result);
          }
        };
      } catch (_) {
        resolve(result);
      }
    });
  }

  /* =========================================================================
     3. READ MAIN CABIN LOCALSTORAGE (DESK NOTES, BOOKSHELF)
     ========================================================================= */
  function readCabinLocalStorage() {
    const snapshot = {
      deskNotes: [],
      books: []
    };

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.includes('api_cfg') || key.startsWith('jichu_phone_fb_')) continue;

        const raw = localStorage.getItem(key);
        if (!raw || (raw[0] !== '[' && raw[0] !== '{')) continue;

        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (_) {
          continue;
        }

        if (Array.isArray(parsed) && parsed.length > 0) {
          const sample = parsed[0];
          if (!sample || typeof sample !== 'object') continue;

          if (
            ('userText' in sample || 'noteText' in sample || 'question' in sample || 'prompt' in sample) &&
            ('reply' in sample || 'yanyuReply' in sample || 'answer' in sample || 'response' in sample)
          ) {
            parsed.forEach(item => {
              const u = item.userText || item.noteText || item.question || item.prompt || item.text || '';
              const r = item.reply || item.yanyuReply || item.answer || item.response || '';
              const t = item.time || item.dateStr || item.createdAt || '';
              if (u || r) {
                snapshot.deskNotes.push({ user: String(u).trim(), yanyu: String(r).trim(), time: String(t) });
              }
            });
          } else if ('title' in sample && ('author' in sample || 'progress' in sample || 'quote' in sample || 'review' in sample || 'category' in sample)) {
            parsed.forEach(b => {
              if (b && b.title) {
                const parts = [`《${b.title}》`];
                if (b.author) parts.push(`作者：${b.author}`);
                if (b.progress) parts.push(`進度：${b.progress}`);
                if (b.note || b.review || b.thought) parts.push(`筆記：${b.note || b.review || b.thought}`);
                snapshot.books.push(parts.join('，'));
              }
            });
          }
        } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          if (Array.isArray(parsed.notes)) {
            parsed.notes.forEach(n => {
              const u = n.userText || n.text || n.user || '';
              const r = n.reply || n.yanyu || '';
              if (u || r) snapshot.deskNotes.push({ user: String(u).trim(), yanyu: String(r).trim(), time: String(n.time || '') });
            });
          }
          if (Array.isArray(parsed.books)) {
            parsed.books.forEach(b => {
              if (b && b.title) snapshot.books.push(`《${b.title}》${b.note ? `（${b.note}）` : ''}`);
            });
          }
        }
      }
    } catch (_) {}

    return snapshot;
  }

  /* =========================================================================
     4. FORMAT UNIFIED HOUSEHOLD MEMORY CONTEXT
     ========================================================================= */
  function getEventsForDate(events, dateStr) {
    if (!Array.isArray(events)) return [];
    const [y, m, d] = dateStr.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    return events
      .filter(ev => {
        if (ev.repeatWeekly && Array.isArray(ev.repeatDays)) {
          if (ev.date && dateStr < ev.date) return false;
          return ev.repeatDays.includes(dow);
        }
        return ev.date === dateStr;
      })
      .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
  }

  function describeEv(ev) {
    const t = ev.allDay ? '全天' : `${ev.startTime || '00:00'}～${ev.endTime || '23:59'}`;
    const loc = ev.location ? `（地點：${ev.location}）` : '';
    return `${t} ${ev.title}${loc}`;
  }

  async function buildUnifiedContext(isPhoneChat) {
    const [phone, cabin] = await Promise.all([
      readAllPhoneData(),
      Promise.resolve(readCabinLocalStorage())
    ]);

    const todayStr = getTodayIso();
    const tomorrowStr = getTomorrowIso();
    const nowTime = getNowHHMM();
    const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const nowDow = weekDays[new Date().getDay()];

    const sections = [];

    if (!isPhoneChat) {
      const todayEvs = getEventsForDate(phone.events, todayStr);
      const tomorrowEvs = getEventsForDate(phone.events, tomorrowStr);
      const manualOut = phone.presence && phone.presence.date === todayStr && phone.presence.mode === 'out';

      const calLines = [
        `現在時間：${todayStr}（${nowDow}）${nowTime}`,
        `此刻狀態牌：${manualOut ? `出門中${phone.presence.note ? `（${phone.presence.note}）` : ''}` : '在窩裡'}`
      ];
      if (todayEvs.length > 0) {
        calLines.push(`今日月曆行程：${todayEvs.map(describeEv).join('；')}`);
      } else {
        calLines.push('今日月曆行程：無排定外出或課表班表，整天在窩裡自由時間。');
      }
      if (tomorrowEvs.length > 0) {
        calLines.push(`明天（${tomorrowStr}）預告：${tomorrowEvs.map(describeEv).join('；')}`);
      }
      sections.push(`【手機月曆與即時狀態】\n${calLines.join('\n')}`);
    }

    if (!isPhoneChat && Array.isArray(phone.messages) && phone.messages.length > 0) {
      const recentIM = phone.messages.slice(-6).map(m => {
        const who = m.sender === 'jichu' ? '霽初' : '晏聿';
        const content = m.text || (m.imageData ? '（傳了一張照片）' : '');
        return `- ${who}：${content}`;
      });
      sections.push(`【剛才在手機「訊息」裡的私訊紀錄（請保持記憶連貫）】\n${recentIM.join('\n')}`);
    }

    if (isPhoneChat && cabin.deskNotes.length > 0) {
      const recentNotes = cabin.deskNotes.slice(-4).map(n => {
        const lines = [];
        if (n.user) lines.push(`- 霽初留紙條：${n.user}`);
        if (n.yanyu) lines.push(`  晏聿回字：${n.yanyu}`);
        return lines.join('\n');
      });
      sections.push(`【剛才在書桌「桌角紙條」的往來紀錄（請保持記憶連貫）】\n${recentNotes.join('\n')}`);
    }

    if (Array.isArray(phone.earrings) && phone.earrings.length > 0) {
      const currentPick = phone.earrings.find(e => e.isCurrentPick);
      const unwornCount = phone.earrings.filter(e => !e.worn).length;
      if (currentPick) {
        sections.push(
          `【耳環輪值盒】本週挑中的耳環：${currentPick.note ? `「${currentPick.note}」` : '（未命名照片款）'}（待戴盒還剩 ${unwornCount}/${phone.earrings.length} 副）。注意：聊天時絕不推薦衣服穿搭。`
        );
      }
    }

    if (cabin.books.length > 0) {
      sections.push(`【小木屋書櫃藏書】\n${cabin.books.slice(0, 8).map(b => `- ${b}`).join('\n')}`);
    }

    if (Array.isArray(phone.expenses) && phone.expenses.length > 0) {
      const monthKey = todayStr.slice(0, 7);
      const monthItems = phone.expenses.filter(x => (x.date || '').startsWith(monthKey));
      const todaySum = phone.expenses
        .filter(x => x.date === todayStr)
        .reduce((s, x) => s + (Number(x.amount) || 0), 0);
      const monthSum = monthItems.reduce((s, x) => s + (Number(x.amount) || 0), 0);
      sections.push(
        `【隨手記帳背景（低調知悉，除非霽初主動問起，否則不要主動提錢或說教）】今日花費 $${todaySum}，本月累積 $${monthSum}（共 ${monthItems.length} 筆）。`
      );
    }

    if (sections.length === 0) return '';
    return `\n\n====================\n【林間小木屋全屋同步記憶】\n${sections.join('\n\n')}\n====================`;
  }

  /* =========================================================================
     5. FETCH INTERCEPTOR (AUTOMATICALLY ENRICHES GEMINI API CALLS)
     ========================================================================= */
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');

    if (
      url.includes('generativelanguage.googleapis.com') &&
      url.includes(':generateContent') &&
      init &&
      typeof init.body === 'string'
    ) {
      try {
        const payload = JSON.parse(init.body);
        const existingSys = payload?.systemInstruction?.parts?.map(p => p.text || '').join('\n') || '';
        const firstUserText = payload?.contents?.[0]?.parts?.map(p => p.text || '').join('\n') || '';

        const isEarringEval = existingSys.includes('只針對照片裡這「一副耳環」');
        const isLedgerGlance = firstUserText.includes('點開手機帳本請你瞄一眼');
        const isConnTest = firstUserText.trim().length <= 12 && /測試|連線|test/i.test(firstUserText);

        if (!isEarringEval && !isLedgerGlance && !isConnTest) {
          const isPhoneChat = existingSys.includes('【手機即時訊息規則】');
          const bridgeBlock = await buildUnifiedContext(isPhoneChat);

          if (bridgeBlock) {
            if (!payload.systemInstruction) {
              payload.systemInstruction = { parts: [{ text: bridgeBlock.trim() }] };
            } else if (Array.isArray(payload.systemInstruction.parts) && payload.systemInstruction.parts.length > 0) {
              payload.systemInstruction.parts[0].text = (payload.systemInstruction.parts[0].text || '') + bridgeBlock;
            } else {
              payload.systemInstruction.parts = [{ text: bridgeBlock.trim() }];
            }

            const nextInit = Object.assign({}, init, { body: JSON.stringify(payload) });
            return origFetch(input, nextInit);
          }
        }
      } catch (_) {}
    }

    return origFetch(input, init);
  };

  window.CABIN_BRIDGE = {
    version: '1.0',
    getSnapshot: () => buildUnifiedContext(false)
  };
})();
