/* 반반(BANBAN) V2 — 운영 데이터 실시간 동기화 (Supabase KV + localStorage 폴백)
   ─────────────────────────────────────────────────────────────────────────
   · 저장하는 것: 플레이 목록·순서·공개 상태·배너/팝업·약관/FAQ  (개인정보 없음)
   · 저장하지 않는 것: 하객 이름·연락처·참석 여부, 청첩장 내용 → 청첩장은 URL 해시(#c=)만 사용
   · Supabase 테이블이 없거나 · 오프라인 · 권한 오류일 때는 localStorage만으로 조용히 동작한다.
   · 상태 문구에는 '왜' 연결이 안 되는지(네트워크/도메인, 권한, 일시정지, 테이블 없음)를 짧게 남긴다.
   · 상용 배포(banban.co.kr)는 Cloudflare·Supabase가 아니라 회사 기존 서버·DB 기준이다.
     (DEV_HANDOFF.md 참고 — 이 파일의 REST 주소만 회사 API로 바꾸면 화면은 그대로 동작)
   ─────────────────────────────────────────────────────────────────────────
   [2026-12-04] CORS·캐시 정리 (실측)
     · GET 캐시 우회는 fetch의 `cache:'no-store'`로 한다. 실제 브라우저에서 확인한 결과
       cache-control/pragma 요청 헤더가 붙지만 Supabase CORS가 그대로 허용한다(200/401 정상 응답).
     · URL에 `_=<timestamp>` 같은 임의 파라미터를 붙이면 PostgREST가 `400 PGRST100`으로 거절한다.
     · 헤더는 apikey 하나만 보낸다. sb_publishable_... 키는 JWT가 아니므로 Authorization: Bearer를
       함께 보내면 Supabase가 401로 거부한다.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var PROJECT_URL = 'https://dptvyzqpkgaepxnfmfwn.supabase.co';
  var PUBLISHABLE_KEY = 'sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma';
  var TABLE = 'banban_kv';
  var SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  var POLL_MS = 12000;
  var REQ_TIMEOUT_MS = 8000;

  var state = { mode: 'local', table: 'unknown', note: '', checkedAt: 0, lastSyncAt: 0, detail: '' };
  var listeners = [];
  var subs = {};            // key -> [cb]
  var lastSeen = {};        // key -> updated_at
  var client = null, sdkPromise = null, pollTimer = null, realtimeTried = false;

  function emit() {
    listeners.slice().forEach(function (fn) { try { fn(status()); } catch (e) {} });
  }
  function status() {
    return {
      mode: state.mode, table: state.table, note: state.note, detail: state.detail,
      checkedAt: state.checkedAt, lastSyncAt: state.lastSyncAt, url: PROJECT_URL
    };
  }
  function setMode(mode, note, detail) {
    var changed = state.mode !== mode || state.note !== note || state.detail !== (detail || '');
    state.mode = mode;
    state.note = note || '';
    state.detail = detail || '';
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

  /* ── 오류 문구: 브라우저가 주는 메시지를 사람이 읽을 수 있게 짧게 ── */
  function shortErr(err) {
    var m = (err && (err.message || err.name)) || 'unknown';
    m = String(m).replace(/\s+/g, ' ').trim();
    if (/aborted|timeout/i.test(m)) return '응답 없음(8초 초과)';
    if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(m)) return '네트워크·도메인 응답 없음';
    if (/SSL|TLS|certificate/i.test(m)) return '보안 연결 실패';
    return m.length > 48 ? m.slice(0, 48) : m;
  }

  /* ── 오류 분류: 네트워크 / 테이블 없음 / 권한 없음 / 일시정지 / 기타 ── */
  function classify(r) {
    if (!r) { setMode('local', '오프라인 · 이 기기 저장소로만 동작'); return 'offline'; }
    if (r.err) {
      var msg = shortErr(r.err);
      setMode('local', '연결 실패 (' + msg + ') · 이 기기 저장소로만 동작', msg);
      return 'offline';
    }
    var res = r.res, body = r.body;
    if (!res) { setMode('local', '오프라인 · 이 기기 저장소로만 동작'); return 'offline'; }
    if (res.ok) { state.table = 'ready'; setMode('cloud', 'Supabase 연결됨'); return 'ok'; }
    var code = body && (body.code || (body.error && body.error.code));
    if (code === '42501' || /permission denied/i.test((body && body.message) || '')) {
      setMode('local', 'Supabase 테이블 권한 없음 · GRANT SQL 1회 실행 필요', '42501');
      return 'denied';
    }
    if (res.status === 404 || code === 'PGRST205' || code === '42P01') {
      state.table = 'missing';
      setMode('local', 'Supabase 테이블 없음 · SQL 1회 실행 필요', code || '404');
      return 'missing';
    }
    if (res.status === 401 || res.status === 403) {
      setMode('local', 'Supabase 권한 오류 · 키/정책 확인 필요 (' + res.status + ')', code || String(res.status));
      return 'denied';
    }
    if (res.status === 540) {
      setMode('local', 'Supabase 프로젝트 일시정지 · 대시보드에서 Resume 필요', '540');
      return 'paused';
    }
    setMode('local', 'Supabase 응답 오류 (' + res.status + (code ? ' · ' + code : '') + ')', code || String(res.status));
    return 'error';
  }

  function fetchJson(url, opts) {
    if (!end() || !window.fetch) return Promise.resolve({ res: null, body: null, err: null });
    opts = opts || {};
    var ctrl = null, timer = null;
    try {
      if (window.AbortController) { ctrl = new AbortController(); opts.signal = ctrl.signal; }
    } catch (e) { ctrl = null; }
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, REQ_TIMEOUT_MS);
    return fetch(url, opts).then(function (res) {
      return res.text().then(function (txt) {
        var body = null;
        try { body = txt ? JSON.parse(txt) : null; } catch (e) { body = { raw: txt }; }
        return { res: res, body: body, err: null };
      });
    }).catch(function (err) {
      return { res: null, body: null, err: err || new Error('network error') };
    }).then(function (out) {
      if (timer) clearTimeout(timer);
      return out;
    });
  }

  /* ── 읽기/쓰기 ── */
  function pull(key) {
    if (!end()) return Promise.resolve(null);
    /* GET은 cache:'no-store'로 캐시를 건너뛴다(임의 쿼리 파라미터는 PostgREST가 400으로 거절) */
    var q = '?select=key,value,updated_at&key=eq.' + encodeURIComponent(key) + '&limit=1';
    return fetchJson(end() + q, { headers: headers(), cache: 'no-store' }).then(function (r) {
      var kind = classify(r);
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
      var kind = classify(r);
      state.checkedAt = Date.now();
      if (kind === 'ok') { state.lastSyncAt = Date.now(); emit(); return true; }
      emit();
      return false;
    });
  }

  /* ── 연결 진단(어드민 '연결 테스트' 버튼): 왜 안 되는지 한 줄로 ── */
  function diagnose() {
    var info = {
      url: end(), ok: false, status: 0, code: '', message: '', mode: 'local', ms: 0,
      note: '', detail: ''
    };
    if (!end()) { info.message = '주소·키 설정 없음'; info.note = info.message; return Promise.resolve(info); }
    var t0 = Date.now();
    return fetchJson(end() + '?select=key&limit=1', { headers: headers(), cache: 'no-store' }).then(function (r) {
      info.ms = Date.now() - t0;
      var kind = classify(r);
      info.mode = state.mode;
      info.note = state.note;
      info.detail = state.detail;
      if (r && r.res) {
        info.status = r.res.status;
        info.ok = !!r.res.ok;
        var c = r.body && (r.body.code || (r.body.error && r.body.error.code));
        info.code = c ? String(c) : '';
        info.message = r.res.ok ? 'HTTP ' + r.res.status + ' · ' + info.ms + 'ms' : 'HTTP ' + r.res.status + (c ? ' · ' + c : '');
      } else {
        info.message = 'HTTP 응답 없음 · ' + shortErr(r && r.err) + ' · ' + info.ms + 'ms';
      }
      info.kind = kind;
      state.checkedAt = Date.now();
      emit();
      return info;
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
    diagnose: diagnose,
    onStatus: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    _poll: poll
  };
})();
