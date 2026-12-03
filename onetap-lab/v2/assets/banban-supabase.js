/* 반반(BANBAN) V2 — 운영 데이터 실시간 동기화 (Supabase KV + localStorage 폴백)
   ─────────────────────────────────────────────────────────────────────────
   · 저장하는 것: 플레이 목록·순서·공개 상태·배너/팝업·약관/FAQ  (개인정보 없음)
   · 저장하지 않는 것: 하객 이름·연락처·참석 여부, 청첩장 내용 → 청첩장은 URL 해시(#c=)만 사용
   · Supabase 테이블이 없거나 · 오프라인 · 권한 오류일 때는 localStorage만으로 조용히 동작한다.
   · 상용 배포(banban.co.kr)는 Cloudflare·Supabase가 아니라 회사 기존 서버·DB 기준이다.
     (DEV_HANDOFF.md 참고 — 이 파일의 REST 주소만 회사 API로 바꾸면 화면은 그대로 동작)
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var PROJECT_URL = 'https://dptvyzqpkgaepxmfmfwn.supabase.co';
  var PUBLISHABLE_KEY = 'sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma';
  var TABLE = 'banban_kv';
  var SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  var POLL_MS = 12000;

  var state = { mode: 'local', table: 'unknown', note: '', checkedAt: 0, lastSyncAt: 0 };
  var listeners = [];
  var subs = {};            // key -> [cb]
  var lastSeen = {};        // key -> updated_at
  var client = null, sdkPromise = null, pollTimer = null, realtimeTried = false;

  function emit() {
    listeners.slice().forEach(function (fn) { try { fn(status()); } catch (e) {} });
  }
  function status() {
    return { mode: state.mode, table: state.table, note: state.note, checkedAt: state.checkedAt, lastSyncAt: state.lastSyncAt };
  }
  function setMode(mode, note) {
    var changed = state.mode !== mode || state.note !== note;
    state.mode = mode;
    state.note = note || '';
    if (changed) emit();
  }

  /* sb_publishable_... 키는 JWT가 아니므로 apikey 헤더로만 보낸다.
     (Authorization: Bearer 를 함께 보내면 Supabase가 요청을 거부해 오프라인으로 떨어진다) */
  function headers(extra) {
    var h = {
      'apikey': PUBLISHABLE_KEY,
      'Accept': 'application/json'
    };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function end() {
    if (!PROJECT_URL || !PUBLISHABLE_KEY) return '';
    return PROJECT_URL + '/rest/v1/' + TABLE;
  }

  /* ── 오류 분류: 테이블 없음 / 권한 없음 / 오프라인 ── */
  function classify(res, body) {
    if (!res) { setMode('local', '오프라인 · 이 기기 저장소로만 동작'); return 'offline'; }
    if (res.ok) { state.table = 'ready'; setMode('cloud', 'Supabase 연결됨'); return 'ok'; }
    var code = body && (body.code || body.error && body.error.code);
    if (res.status === 404 || code === 'PGRST205' || code === '42P01') {
      state.table = 'missing';
      setMode('local', 'Supabase 테이블 없음 · SQL 1회 실행 필요');
      return 'missing';
    }
    if (res.status === 401 || res.status === 403) {
      setMode('local', 'Supabase 권한 오류 · 키/정책 확인 필요');
      return 'denied';
    }
    setMode('local', 'Supabase 일시 오류 (' + res.status + ')');
    return 'error';
  }

  function fetchJson(url, opts) {
    if (!end() || !window.fetch) return Promise.resolve({ res: null, body: null });
    return fetch(url, opts).then(function (res) {
      return res.text().then(function (txt) {
        var body = null;
        try { body = txt ? JSON.parse(txt) : null; } catch (e) { body = { raw: txt }; }
        return { res: res, body: body };
      });
    }).catch(function () { return { res: null, body: null }; });
  }

  /* ── 읽기/쓰기 ── */
  function pull(key) {
    if (!end()) return Promise.resolve(null);
    var q = '?select=key,value,updated_at&key=eq.' + encodeURIComponent(key) + '&limit=1';
    return fetchJson(end() + q, { headers: headers(), cache: 'no-store' }).then(function (r) {
      var kind = classify(r.res, r.body);
      state.checkedAt = Date.now();
      if (kind !== 'ok') { emit(); return null; }
      var row = Array.isArray(r.body) ? r.body[0] : (r.body && r.body.key ? r.body : null);
      if (!row) { emit(); return null; }
      state.lastSyncAt = Date.now();
      lastSeen[key] = row.updated_at || '';
      return { key: key, value: row.value, updatedAt: Date.parse(row.updated_at || '') || 0, raw: row.updated_at };
    });
  }

  function push(key, value) {
    if (!end()) return Promise.resolve(false);
    return fetchJson(end() + '?on_conflict=key', {
      method: 'POST',
      headers: headers({
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify([{ key: key, value: value, updated_at: new Date().toISOString() }])
    }).then(function (r) {
      var kind = classify(r.res, r.body);
      state.checkedAt = Date.now();
      if (kind === 'ok') { state.lastSyncAt = Date.now(); emit(); return true; }
      emit();
      return false;
    });
  }

  /* ── 실시간: supabase-js(CDN) 구독 + 폴링 폴백 ── */
  function loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve(window.supabase);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SDK_URL;
      s.async = true;
      var t = setTimeout(function () { reject(new Error('sdk-timeout')); }, 6000);
      s.onload = function () { clearTimeout(t); resolve(window.supabase); };
      s.onerror = function () { clearTimeout(t); reject(new Error('sdk-load')); };
      document.head.appendChild(s);
    });
    return sdkPromise;
  }

  function startRealtime() {
    if (realtimeTried) return;
    realtimeTried = true;
    loadSdk().then(function (lib) {
      if (!lib || !lib.createClient) return;
      client = lib.createClient(PROJECT_URL, PUBLISHABLE_KEY, { auth: { persistSession: false } });
      client.channel('banban_kv_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, function (payload) {
          var row = payload && (payload.new || payload.old);
          if (!row || !row.key) return;
          var cbs = subs[row.key];
          if (!cbs || !cbs.length) return;
          if (row.updated_at && lastSeen[row.key] === row.updated_at) return;
          lastSeen[row.key] = row.updated_at || '';
          if (payload.eventType === 'DELETE') return;
          cbs.slice().forEach(function (cb) { try { cb({ key: row.key, value: row.value, updatedAt: Date.parse(row.updated_at || '') || 0 }); } catch (e) {} });
        })
        .subscribe(function (st) {
          if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { client = null; }
        });
    }).catch(function () { /* 폴링으로 계속 */ });
  }

  function poll() {
    if (document.visibilityState !== 'visible') return;
    Object.keys(subs).forEach(function (key) {
      if (!subs[key] || !subs[key].length) return;
      pull(key).then(function (row) {
        if (!row) return;
        var raw = row.raw || '';
        if (lastSeen[key] && lastSeen[key] === raw) return;
        lastSeen[key] = raw;
        subs[key].slice().forEach(function (cb) { try { cb(row); } catch (e) {} });
      });
    });
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') poll();
    });
    window.addEventListener('focus', poll);
  }

  function subscribe(key, cb) {
    if (!key || typeof cb !== 'function') return function () {};
    subs[key] = subs[key] || [];
    subs[key].push(cb);
    startPolling();
    startRealtime();
    return function () {
      subs[key] = (subs[key] || []).filter(function (f) { return f !== cb; });
    };
  }

  /* ── 상태 배지 문구 ── */
  function label() {
    if (state.mode === 'cloud') return 'Supabase 실시간 연결';
    if (state.mode === 'local') return state.note || '로컬 저장 모드';
    return '로컬 저장 모드';
  }

  window.BANBAN_SB = {
    url: PROJECT_URL,
    table: TABLE,
    hasConfig: !!(PROJECT_URL && PUBLISHABLE_KEY),
    pull: pull,
    push: push,
    subscribe: subscribe,
    status: status,
    label: label,
    onStatus: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    _poll: poll
  };
})();
