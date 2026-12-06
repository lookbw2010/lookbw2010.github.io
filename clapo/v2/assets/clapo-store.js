/* ==========================================================================
   CLAPO — 스토어 (백엔드 추상화)
   --------------------------------------------------------------------------
   · 기본값(local): localStorage 기반 '결제 리허설 DB'. 서버 없이 전 구간 실동작.
   · 서버 모드(supabase): CONFIG.mode = 'supabase' + url/anonKey 를 채우면
     같은 API 그대로 서버(Supabase RPC + Storage, Paddle 웹훅)로 전환됩니다.
     - 클라이언트는 절대 service_role 키를 갖지 않습니다.
     - 결제 상태(plan/paid_at)는 오직 Paddle 웹훅(Edge Function)만 갱신합니다.
     - 서버 계약(RPC): create_board / get_board / get_board_for_organizer /
       create_card / set_card_hidden / delete_card / set_board_theme / delete_board
   ========================================================================== */
(function (global) {
  'use strict';

  var CONFIG = {
    mode: 'local',                    // 'local' | 'supabase'
    supabase: {
      url: '',                        // 예: https://xxxx.supabase.co
      anonKey: ''                     // anon(공개) 키만. service_role 금지
    },
    paddle: {
      // 서버 모드에서 Paddle Checkout 오버레이를 띄울 때 사용
      clientToken: '',
      priceIdSingle: '',
      priceIdTeam: '',
      checkoutBase: 'https://pay.paddle.io/checkout'
    },
    limits: { freePeople: 10, maxCards: 100, maxName: 20, maxMessage: 300, maxRecipient: 30, maxOrganizer: 20, maxPurpose: 20 }
  };

  var KEY = 'clapo.boards.v1';
  var SEEN_KEY = 'clapo.seeded.v1';
  var TOMB_KEY = 'clapo.deleted.v1';
  var PURPOSES_KEY = 'clapo_purposes_v1';   // 어드민 [축하 목적 관리]와 공유하는 키
  var DEMO_SHARE = 'demoPromo2026';
  var DEMO_SECRET = 'demoSecret2026';

  /* ---------- 축하 목적 기본값 9종 ----------
     localStorage(clapo_purposes_v1)에 어드민이 저장한 목록이 있으면 그 목록을 쓰고,
     없으면 이 기본 9종을 P2 칩으로 표시합니다. (맨 뒤에 '직접 입력' 칩이 붙습니다) */
  var DEFAULT_PURPOSES = [
    { id: 'promotion',   emoji: '🚀', ko: '승진',       en: 'Promotion',   active: true, order: 1 },
    { id: 'farewell',    emoji: '🌿', ko: '퇴사',       en: 'Farewell',    active: true, order: 2 },
    { id: 'birthday',    emoji: '🎂', ko: '생일',       en: 'Birthday',    active: true, order: 3 },
    { id: 'thanks',      emoji: '💐', ko: '감사',       en: 'Thank You',   active: true, order: 4 },
    { id: 'welcome',     emoji: '👋', ko: '신입 환영',  en: 'Welcome',     active: true, order: 5 },
    { id: 'wedding',     emoji: '💍', ko: '결혼',       en: 'Wedding',     active: true, order: 6 },
    { id: 'baby',        emoji: '👶', ko: '출산',       en: 'New Baby',    active: true, order: 7 },
    { id: 'graduation',  emoji: '🎓', ko: '합격·졸업',  en: 'Graduation',  active: true, order: 8 },
    { id: 'anniversary', emoji: '🥂', ko: '기념일',     en: 'Anniversary', active: true, order: 9 }
  ];
  function copyDefaultPurposes() {
    return DEFAULT_PURPOSES.map(function (p) {
      return { id: p.id, emoji: p.emoji, ko: p.ko, en: p.en, active: true, order: p.order };
    });
  }
  function isInactive(p) {
    var a = p.active;
    if (a === undefined || a === null) return false;   // active 미지정은 활성으로 본다
    if (typeof a === 'string') return a.toLowerCase() === 'false' || a === '0' || a === 'n';
    return !a;
  }
  function normalizePurposes(raw) {
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (!p || typeof p !== 'object' || isInactive(p)) continue;
      var id = String(p.id != null ? p.id : (p.key != null ? p.key : '')).trim();
      var ko = String(p.ko != null ? p.ko : (p.labelKo != null ? p.labelKo : (p.label != null ? p.label : ''))).trim();
      var en = String(p.en != null ? p.en : (p.labelEn != null ? p.labelEn : '')).trim();
      if (!ko && !en) continue;
      if (!id) { id = 'p' + i; }
      out.push({
        id: id,
        emoji: String(p.emoji != null ? p.emoji : '').trim(),
        ko: ko || en,
        en: en || ko,
        order: (typeof p.order === 'number' && isFinite(p.order)) ? p.order : (100 + i)
      });
    }
    out.sort(function (a, b) { return a.order - b.order; });
    return out;
  }
  /* 어드민 목록을 그대로 읽는다. 키가 없거나 깨졌으면 기본 9종 폴백. */
  function readPurposes() {
    var raw = null;
    try { raw = localStorage.getItem(PURPOSES_KEY); } catch (e) { return { source: 'default', purposes: copyDefaultPurposes() }; }
    if (raw == null || raw === '') return { source: 'default', purposes: copyDefaultPurposes() };
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return { source: 'admin', purposes: normalizePurposes(parsed) };
      if (parsed && Array.isArray(parsed.items)) return { source: 'admin', purposes: normalizePurposes(parsed.items) };
    } catch (e) {}
    return { source: 'default', purposes: copyDefaultPurposes() };
  }

  /* ---------- 유틸 ---------- */
  var ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function token(len) {
    var out = '';
    var arr = new Uint8Array(len);
    if (global.crypto && global.crypto.getRandomValues) global.crypto.getRandomValues(arr);
    else for (var i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < len; j++) out += ALPHABET[arr[j] % ALPHABET.length];
    return out;
  }
  function uid(prefix) { return (prefix || 'c_') + token(12); }
  function now() { return new Date().toISOString(); }
  function addDays(iso, days) {
    var d = new Date(iso);
    d.setDate(d.getDate() + days);
    return d.toISOString();
  }
  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { boards: {} };
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || !obj.boards) return { boards: {} };
      return obj;
    } catch (e) { return { boards: {} }; }
  }
  function write(db) {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      return { ok: true };
    } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
        return { ok: false, error: 'quota' };
      }
      return { ok: false, error: 'storage' };
    }
  }
  function tombstones() {
    try { return JSON.parse(localStorage.getItem(TOMB_KEY) || '[]'); } catch (e) { return []; }
  }
  function addTombstone(share, secret) {
    var list = tombstones();
    list.push({ share: share, secret: secret, at: now() });
    if (list.length > 100) list = list.slice(-100);
    try { localStorage.setItem(TOMB_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function isDeleted(share, secret) {
    return tombstones().some(function (t) {
      return (share && t.share === share) || (secret && t.secret === secret);
    });
  }

  function blankBoard(input) {
    var created = now();
    return {
      id: token(22),
      secret: token(26),
      occasion: input.occasion,
      purposeLabel: input.purposeLabel ? String(input.purposeLabel).trim().slice(0, CONFIG.limits.maxPurpose) : null,
      purposeLabelEn: input.purposeLabelEn ? String(input.purposeLabelEn).trim().slice(0, CONFIG.limits.maxPurpose) : null,
      purposeEmoji: input.purposeEmoji ? String(input.purposeEmoji).trim().slice(0, 8) : null,
      recipient: String(input.recipient || '').trim().slice(0, CONFIG.limits.maxRecipient),
      organizer: String(input.organizer || '').trim().slice(0, CONFIG.limits.maxOrganizer),
      theme: input.theme === 'gala' ? 'gala' : 'daylight',
      locale: input.locale === 'en' ? 'en' : 'ko',
      status: 'collecting',   // collecting | packed | revealed | archived
      plan: 'free',           // free | single | team
      paidAt: null,
      txnId: null,
      createdAt: created,
      expiresAt: addDays(created, 90),
      demo: false,
      cards: []
    };
  }

  /* ---------- 데모 보드(샘플 1개, 4장 카드) ---------- */
  function demoBoard() {
    var created = addDays(now(), -2);
    return {
      id: DEMO_SHARE,
      secret: DEMO_SECRET,
      occasion: 'promotion',
      recipient: '지훈',
      organizer: '민수',
      theme: 'daylight',
      locale: 'ko',
      status: 'collecting',
      plan: 'free',
      paidAt: null,
      txnId: null,
      createdAt: created,
      expiresAt: addDays(created, 90),
      demo: true,
      cards: [
        {
          id: 'cdemo01', author: '함께 축하하는 우리 팀',
          message: '지훈님의 새로운 시작을 응원합니다!',
          photo: 'assets/demo/photo-team.webp', audio: null, audioMs: 0,
          hidden: false, createdAt: addDays(created, 0.2)
        },
        {
          id: 'cdemo02', author: '민수',
          message: '형, 진심으로 축하해요. 늘 든든했습니다.',
          photo: null, audio: 'assets/demo/voice-1.mp3', audioMs: 6300,
          hidden: false, createdAt: addDays(created, 0.3)
        },
        {
          id: 'cdemo03', author: '소연 드림',
          message: '지난 3년 함께해서 든든했습니다.\n새 자리에서도 빛날 거예요.',
          photo: null, audio: null, audioMs: 0,
          hidden: false, createdAt: addDays(created, 0.4)
        },
        {
          id: 'cdemo04', author: 'Alex',
          message: 'Congratulations on your promotion! Thank you for leading us with warmth and humor.',
          photo: 'assets/demo/photo-reveal.webp', audio: null, audioMs: 0,
          hidden: false, createdAt: addDays(created, 0.5)
        }
      ]
    };
  }

  function seeded() {
    var db = read();
    var changed = false;
    if (!db.boards[DEMO_SHARE]) {
      var seen = false;
      try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}
      if (!seen) {
        db.boards[DEMO_SHARE] = demoBoard();
        changed = true;
        try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
      }
    }
    if (changed) write(db);
    return db;
  }

  function find(db, pred) {
    var ids = Object.keys(db.boards);
    for (var i = 0; i < ids.length; i++) {
      var b = db.boards[ids[i]];
      if (pred(b)) return b;
    }
    return null;
  }

  function visibleCards(board) {
    return (board.cards || []).filter(function (c) { return !c.hidden; });
  }
  function isExpired(board) {
    return new Date(board.expiresAt).getTime() < Date.now();
  }
  /* V2: 한국어판(locale === 'ko')은 개인·단체 전면 무료 — 인원 10명 제한을 적용하지 않습니다. */
  function isFreeLocale(board) {
    return !!(board && board.locale === 'ko');
  }
  function isBlocked(board) {
    if (isExpired(board)) return true;
    if (isFreeLocale(board)) return (board.cards || []).length >= CONFIG.limits.maxCards;
    if (board.plan === 'free' && visibleCards(board).length >= CONFIG.limits.freePeople) return true;
    if ((board.cards || []).length >= CONFIG.limits.maxCards) return true;
    return false;
  }
  function publicView(board, opts) {
    if (!board) return null;
    var includeHidden = !!(opts && opts.includeHidden);
    var view = JSON.parse(JSON.stringify(board));
    delete view.secret;
    view.cards = includeHidden ? (board.cards || []).slice() : visibleCards(board);
    view.count = visibleCards(board).length;
    view.blocked = isBlocked(board);
    view.expired = isExpired(board);
    return view;
  }


  /* ---------- 미디어 저장 (IndexedDB) ----------
     사진·음성은 localStorage(5MB)에 넣지 않고 IndexedDB Blob 으로 보관합니다.
     카드에는 'idb:<id>' 참조만 남기므로 보드 JSON 이 가볍고, 큰 data URL 렌더링 이슈가 없습니다.
     IndexedDB 를 쓸 수 없는 환경에서는 기존처럼 data URL 로 폴백합니다. */
  var MEDIA_DB = 'clapo.media.v1';
  var mediaCache = {};
  var dbPromise = null;
  function openMediaDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) { reject(new Error('no_idb')); return; }
      var req = indexedDB.open(MEDIA_DB, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb')); };
      req.onblocked = function () { reject(new Error('blocked')); };
    });
    return dbPromise;
  }
  function idbPut(id, blob) {
    return openMediaDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(blob, id);
        tx.oncomplete = function () { resolve(id); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function idbGet(id) {
    return openMediaDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', 'readonly');
        var req = tx.objectStore('files').get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function idbDel(id) {
    return openMediaDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }
  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl).split(',');
    var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
    var bin = atob(parts[1] || '');
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }
  async function storeMedia(ref, prefix) {
    if (!ref) return null;
    var blob = null;
    if (typeof ref !== 'string') {
      blob = ref;                                  // Blob/File (작성 모달에서 바로 전달)
    } else if (String(ref).indexOf('data:') === 0) {
      blob = dataUrlToBlob(ref);                   // data URL (구버전 호환)
    } else {
      return ref;                                  // assets/... 경로
    }
    try {
      var id = (prefix || 'm_') + token(14);
      await idbPut(id, blob);
      return 'idb:' + id;
    } catch (e) {
      /* IndexedDB 불가(사생활 보호 모드 등) → 작은 파일만 data URL 로 폴백 */
      if (blob && blob.size <= 220 * 1024) {
        try { return await blobToDataUrl(blob); } catch (e2) { return null; }
      }
      return null;
    }
  }
  function mediaId(ref) {
    return (ref && String(ref).indexOf('idb:') === 0) ? String(ref).slice(4) : null;
  }
  async function mediaUrl(ref) {
    if (!ref) return '';
    var id = mediaId(ref);
    if (!id) return ref;
    if (mediaCache[id]) return mediaCache[id];
    try {
      var blob = await idbGet(id);
      if (!blob) return '';
      var url = URL.createObjectURL(blob);
      mediaCache[id] = url;
      return url;
    } catch (e) { return ''; }
  }
  function dropMedia(ref) {
    var id = mediaId(ref);
    if (id) { if (mediaCache[id]) { try { URL.revokeObjectURL(mediaCache[id]); } catch (e) {} delete mediaCache[id]; } idbDel(id); }
  }

  /* ---------- 저장 결과 래퍼 ---------- */
  function persist(db, result) {
    var w = write(db);
    if (!w.ok) return { ok: false, error: w.error };
    return result;
  }

  /* ---------- 로컬 어댑터 ---------- */
  var local = {
    async createBoard(input) {
      var db = seeded();
      var b = blankBoard(input);
      db.boards[b.id] = b;
      return persist(db, { ok: true, board: { id: b.id, secret: b.secret, recipient: b.recipient, organizer: b.organizer, theme: b.theme, occasion: b.occasion, purposeLabel: b.purposeLabel, purposeLabelEn: b.purposeLabelEn, purposeEmoji: b.purposeEmoji, createdAt: b.createdAt } });
    },
    async getBoardByShare(share) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: isDeleted(share, null) ? 'deleted' : 'notfound' };
      return { ok: true, board: publicView(b) };
    },
    async getBoardBySecret(secret) {
      var db = seeded();
      var b = find(db, function (x) { return x.secret === secret; });
      if (!b) return { ok: false, error: isDeleted(null, secret) ? 'deleted' : 'notfound' };
      return { ok: true, board: publicView(b, { includeHidden: true }) };
    },
    async addCard(share, input) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: 'notfound' };
      if (isExpired(b)) return { ok: false, error: 'expired' };
      if (input.submitId) {
        var dup = (b.cards || []).filter(function (c) { return c.submitId && c.submitId === input.submitId; })[0];
        if (dup) return { ok: true, card: dup, duplicate: true };
      }
      if (isBlocked(b)) {
        return {
          ok: false,
          error: (!isFreeLocale(b) && b.plan === 'free' && visibleCards(b).length >= CONFIG.limits.freePeople) ? 'limit' : 'closed'
        };
      }
      var photoRef = await storeMedia(input.photo || null, 'p_');
      var audioRef = await storeMedia(input.audio || null, 'a_');
      var card = {
        id: uid('cd_'),
        submitId: input.submitId || null,
        author: String(input.author || '').trim().slice(0, CONFIG.limits.maxName),
        message: String(input.message || '').trim().slice(0, CONFIG.limits.maxMessage),
        photo: photoRef,
        audio: audioRef,
        audioMs: input.audioMs || 0,
        hidden: false,
        createdAt: now()
      };
      b.cards.push(card);
      var out = persist(db, { ok: true, card: card });
      if (!out.ok) { b.cards.pop(); }
      return out;
    },
    async setCardHidden(secret, cardId, hidden) {
      var db = seeded();
      var b = find(db, function (x) { return x.secret === secret; });
      if (!b) return { ok: false, error: 'notfound' };
      var card = (b.cards || []).filter(function (c) { return c.id === cardId; })[0];
      if (!card) return { ok: false, error: 'notfound' };
      card.hidden = !!hidden;
      return persist(db, { ok: true, card: card });
    },
    async removeCard(secret, cardId) {
      var db = seeded();
      var b = find(db, function (x) { return x.secret === secret; });
      if (!b) return { ok: false, error: 'notfound' };
      var before = b.cards.length;
      var removed = b.cards.filter(function (c) { return c.id === cardId; })[0];
      b.cards = b.cards.filter(function (c) { return c.id !== cardId; });
      if (b.cards.length === before) return { ok: false, error: 'notfound' };
      if (removed) { dropMedia(removed.photo); dropMedia(removed.audio); }
      return persist(db, { ok: true });
    },
    async setTheme(secret, theme) {
      var db = seeded();
      var b = find(db, function (x) { return x.secret === secret; });
      if (!b) return { ok: false, error: 'notfound' };
      b.theme = theme === 'gala' ? 'gala' : 'daylight';
      return persist(db, { ok: true, board: publicView(b) });
    },
    /* 결제 리허설: 실제 서비스에서는 Paddle 웹훅만 호출합니다. */
    async markPaid(share, plan, txnId) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: 'notfound' };
      b.plan = plan === 'team' ? 'team' : 'single';
      b.paidAt = now();
      b.txnId = txnId || ('test_' + token(10));
      b.status = 'packed';
      b.expiresAt = addDays(b.paidAt, 365);
      return persist(db, { ok: true, board: publicView(b) });
    },
    /* V2: 한국어판 무료 포장 — 결제 없이 바로 포장 완료(status: packed) */
    async markPackedFree(share) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: 'notfound' };
      b.status = 'packed';
      b.packedAt = now();
      b.packedBy = 'free_ko';
      return persist(db, { ok: true, board: publicView(b) });
    },
    async markRevealed(share) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: 'notfound' };
      if (b.status === 'collecting' || b.status === 'packed') {
        b.status = 'revealed';
        return persist(db, { ok: true, board: publicView(b) });
      }
      return { ok: true, board: publicView(b) };
    },
    async publishFree(share) {
      var db = seeded();
      var b = find(db, function (x) { return x.id === share; });
      if (!b) return { ok: false, error: 'notfound' };
      b.status = 'revealed';
      return persist(db, { ok: true, board: publicView(b) });
    },
    async deleteBoard(secret) {
      var db = seeded();
      var b = find(db, function (x) { return x.secret === secret; });
      if (!b) return { ok: false, error: 'notfound' };
      (b.cards || []).forEach(function (c) { dropMedia(c.photo); dropMedia(c.audio); });
      addTombstone(b.id, b.secret);
      delete db.boards[b.id];
      return persist(db, { ok: true });
    },
    async listMyBoards() {
      var db = seeded();
      var list = Object.keys(db.boards).map(function (id) { return db.boards[id]; })
        .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })
        .slice(0, 20)
        .map(function (b) {
          return {
            id: b.id, secret: b.secret, recipient: b.recipient, organizer: b.organizer,
            occasion: b.occasion, purposeLabel: b.purposeLabel, purposeLabelEn: b.purposeLabelEn,
            purposeEmoji: b.purposeEmoji, theme: b.theme, plan: b.plan, status: b.status,
            createdAt: b.createdAt, demo: !!b.demo, cards: visibleCards(b).length
          };
        });
      return { ok: true, boards: list };
    }
  };

  /* ---------- 서버(Supabase) 어댑터 ----------
     서버 모드에서 필요한 계약:
       POST {url}/rest/v1/rpc/create_board            → { share_token, secret_token }
       POST {url}/rest/v1/rpc/get_board               → { board, cards }
       POST {url}/rest/v1/rpc/get_board_for_organizer → { board, cards }  (secret 해시 검증)
       POST {url}/rest/v1/rpc/create_card             → { card }  (10명 상한·금칙어·멱등 서버 검증)
       POST {url}/rest/v1/rpc/set_card_hidden / delete_card / set_board_theme / delete_board
       POST {url}/functions/v1/sign-media             → { uploadUrl, path } (비공개 버킷 업로드)
     plan/paid_at 은 Paddle 웹훅(Edge Function /paddle-webhook)만 갱신합니다.
  ------------------------------------------------------------------------- */
  function serverConfigured() {
    return CONFIG.mode === 'supabase' && !!(CONFIG.supabase.url && CONFIG.supabase.anonKey);
  }
  async function rpc(fn, params) {
    var res = await fetch(CONFIG.supabase.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: {
        'apikey': CONFIG.supabase.anonKey,
        'Authorization': 'Bearer ' + CONFIG.supabase.anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params || {})
    });
    if (!res.ok) {
      var msg = 'rpc_failed';
      try { var j = await res.json(); msg = j.message || j.error || msg; } catch (e) {}
      throw new Error(msg);
    }
    var text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  async function upload(path, dataUrl, contentType) {
    var blob = await (await fetch(dataUrl)).blob();
    var signed = await rpc('sign_media_upload', { p_path: path, p_type: contentType });
    var put = await fetch(signed.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType, 'x-upsert': 'false' },
      body: blob
    });
    if (!put.ok) throw new Error('upload_failed');
    return signed.path;
  }

  var server = {
    async createBoard(input) {
      var r = await rpc('create_board', {
        p_occasion: input.occasion, p_recipient: input.recipient,
        p_organizer: input.organizer, p_theme: input.theme, p_locale: input.locale
      });
      return { ok: true, board: { id: r.share_token, secret: r.secret_token, recipient: input.recipient, organizer: input.organizer, theme: input.theme, occasion: input.occasion, purposeLabel: input.purposeLabel || null, purposeLabelEn: input.purposeLabelEn || null, purposeEmoji: input.purposeEmoji || null, createdAt: now() } };
    },
    async getBoardByShare(share) {
      try {
        var r = await rpc('get_board', { p_share_token: share });
        if (!r) return { ok: false, error: 'notfound' };
        var b = r.board || r;
        b.cards = r.cards || b.cards || [];
        var view = publicView(b);
        return { ok: true, board: view };
      } catch (e) { return { ok: false, error: 'notfound' }; }
    },
    async getBoardBySecret(secret) {
      try {
        var r = await rpc('get_board_for_organizer', { p_secret_token: secret });
        if (!r) return { ok: false, error: 'notfound' };
        var b = r.board || r;
        b.cards = r.cards || b.cards || [];
        return { ok: true, board: publicView(b, { includeHidden: true }) };
      } catch (e) { return { ok: false, error: 'notfound' }; }
    },
    async addCard(share, input) {
      try {
        var photoPath = null, audioPath = null;
        if (input.photo && input.photo.slice(0, 5) === 'data:') {
          photoPath = await upload('cards/' + share + '/' + uid('p_') + '.webp', input.photo, 'image/webp');
        }
        if (input.audio && input.audio.slice(0, 5) === 'data:') {
          var type = input.audio.slice(5, input.audio.indexOf(';')) || 'audio/webm';
          audioPath = await upload('cards/' + share + '/' + uid('a_') + '.' + (type.indexOf('mp4') >= 0 ? 'm4a' : 'webm'), input.audio, type);
        }
        var r = await rpc('create_card', {
          p_share_token: share, p_author: input.author, p_message: input.message,
          p_photo_path: photoPath, p_audio_path: audioPath, p_audio_ms: input.audioMs || 0,
          p_submit_id: input.submitId || null
        });
        return { ok: true, card: r.card || r };
      } catch (e) {
        var msg = String(e && e.message || '');
        if (msg.indexOf('limit') >= 0) return { ok: false, error: 'limit' };
        return { ok: false, error: 'fail' };
      }
    },
    async setCardHidden(secret, cardId, hidden) {
      await rpc('set_card_hidden', { p_secret_token: secret, p_card_id: cardId, p_hidden: !!hidden });
      return { ok: true };
    },
    async removeCard(secret, cardId) {
      await rpc('delete_card', { p_secret_token: secret, p_card_id: cardId });
      return { ok: true };
    },
    async setTheme(secret, theme) {
      await rpc('set_board_theme', { p_secret_token: secret, p_theme: theme });
      return { ok: true };
    },
    async markPaid() {
      /* 서버 모드에서는 Paddle 웹훅만 결제 상태를 바꿉니다. */
      return { ok: false, error: 'webhook_only' };
    },
    async markPackedFree(share) {
      try { await rpc('publish_free', { p_share_token: share }); } catch (e) {}
      return { ok: true };
    },
    async markRevealed(share) {
      try { await rpc('mark_revealed', { p_share_token: share }); } catch (e) {}
      return { ok: true };
    },
    async publishFree(share) {
      try { await rpc('publish_free', { p_share_token: share }); } catch (e) {}
      return { ok: true };
    },
    async deleteBoard(secret) {
      await rpc('delete_board', { p_secret_token: secret });
      return { ok: true };
    },
    async listMyBoards() { return local.listMyBoards(); }
  };

  function adapter() { return serverConfigured() ? server : local; }

  /* ---------- 공개 API ---------- */
  var STORE = {
    CONFIG: CONFIG,
    limits: CONFIG.limits,
    demo: { share: DEMO_SHARE, secret: DEMO_SECRET },
    token: token,
    uid: uid,
    addDays: addDays,
    isExpired: isExpired,
    isBlocked: isBlocked,
    isFreeLocale: isFreeLocale,
    visibleCards: visibleCards,
    /* 축하 목적 목록 — 어드민 clapo_purposes_v1 공유, 없으면 기본 9종 폴백 */
    PURPOSES_KEY: PURPOSES_KEY,
    DEFAULT_PURPOSES: copyDefaultPurposes(),
    listPurposes: function () {
      var r = readPurposes();
      return { ok: true, source: r.source, purposes: r.purposes };
    },
    get mode() { return serverConfigured() ? 'supabase' : 'local'; },
    setMode: function (mode) { CONFIG.mode = mode; },
    createBoard: function () { return adapter().createBoard.apply(null, arguments); },
    getBoardByShare: function () { return adapter().getBoardByShare.apply(null, arguments); },
    getBoardBySecret: function () { return adapter().getBoardBySecret.apply(null, arguments); },
    addCard: function () { return adapter().addCard.apply(null, arguments); },
    setCardHidden: function () { return adapter().setCardHidden.apply(null, arguments); },
    removeCard: function () { return adapter().removeCard.apply(null, arguments); },
    setTheme: function () { return adapter().setTheme.apply(null, arguments); },
    markPaid: function () { return adapter().markPaid.apply(null, arguments); },
    markPackedFree: function () { return adapter().markPackedFree.apply(null, arguments); },
    markRevealed: function () { return adapter().markRevealed.apply(null, arguments); },
    publishFree: function () { return adapter().publishFree.apply(null, arguments); },
    deleteBoard: function () { return adapter().deleteBoard.apply(null, arguments); },
    listMyBoards: function () { return adapter().listMyBoards.apply(null, arguments); },
    /* 리빌/관리 링크 생성 (상대경로 → 절대 URL) */
    mediaUrl: mediaUrl,
    dropMedia: dropMedia,
    hydrateMedia: async function (root) {
      var els = Array.prototype.slice.call((root || document).querySelectorAll('[data-media]'));
      await Promise.all(els.map(async function (el) {
        var url = await mediaUrl(el.getAttribute('data-media'));
        if (!url) return;
        if (el.tagName === 'IMG') el.src = url;
        else { el.setAttribute('data-resolved', url); if (el.tagName === 'A') el.href = url; }
      }));
      return els.length;
    },
    shareUrl: function (token) { return new URL('board.html?b=' + encodeURIComponent(token), location.href).href; },
    revealUrl: function (token) { return new URL('reveal.html?v=' + encodeURIComponent(token), location.href).href; },
    manageUrl: function (secret) { return new URL('manage.html?m=' + encodeURIComponent(secret), location.href).href; }
  };

  global.CLAPO_STORE = STORE;
})(window);
