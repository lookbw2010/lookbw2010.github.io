/* 반반(BANBAN) V2 — 어드민 동작 (플레이 · 롤백 · 배너/팝업 · 약관/FAQ · 통계 · Supabase)
   [2026-12-23] 인기 순위 10개 제한 해제(전체 표시)
   · 저장: localStorage 즉시 + Supabase banban_kv (테이블/네트워크 문제 시 로컬만)
   · 개인정보는 저장하지 않는다. 청첩장은 URL 해시(#c=)만 사용.
   · 상용 배포(banban.co.kr)는 회사 기존 서버·DB 기준 — 이 파일의 저장소 연결만 교체하면 화면은 그대로. */
(function () {
  'use strict';

  var STORE_KEY = 'banban_v2_store';
  var STATS_KEY = 'banban_v2_stats';
  var SNAP_KEY = 'banban_v2_snapshots';
  var LEGAL_KEY = 'banban_legal_v1';
  var CH_NAME = 'banban_v2_sync';
  var PAGE = 12;
  var SB = window.BANBAN_SB;
  var CAT = { game: '게임', letter: '편지·치유', life: '생활·유틸', special: '스페셜 컬렉션' };
  /* 카테고리는 STORE.categories 가 원본 — 아래 catList()/catLabel() 로 항상 현재 값을 읽는다 */
  function catList() {
    var c = STORE && STORE.categories;
    return Array.isArray(c) && c.length ? c : clone((window.BANBAN_DEFAULTS && window.BANBAN_DEFAULTS.categories) || []);
  }
  function catLabel(key) {
    var hit = catList().filter(function (c) { return c.key === key; })[0];
    return hit ? hit.label : (CAT[key] || key || '');
  }
  /* 어드민 안의 모든 카테고리 <select> 를 현재 목록으로 다시 채운다(선택값 유지) */
  function fillCatSelects() {
    $$('select[name="cat"]').forEach(function (sel) {
      var cur = sel.value;
      sel.innerHTML = catList().map(function (c) {
        var label = c.key === 'special' ? (c.label || '스페셜') + ' 컬렉션' : c.label;
        return '<option value="' + esc(c.key) + '">' + esc(label) + '</option>';
      }).join('');
      if (cur && catList().some(function (c) { return c.key === cur; })) sel.value = cur;
    });
  }
  var LIC = { proposal: '제안 시안', contracted: '계약 진행', licensed: '라이선스 완료', expired: '라이선스 만료' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nowId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  /* ══════════ 관리자 인증 · 권한 (Supabase Auth + banban_admins) ══════════
     · 로그인: 이메일/비밀번호 → Supabase Auth(auth.signInWithPassword). 화면·소스에 비밀번호를 두지 않는다.
     · 권한: 로그인한 계정의 banban_admins 행(role·status)을 서버에서 읽어 판단한다(없으면 user_metadata.role).
     · 화면 숨김은 보조 수단 — 실제 조회·쓰기 권한은 Supabase RLS(banban-v2-supabase-patch.sql)가 서버에서 검사한다.
     · 계정 만들기·비밀번호 초기화는 Supabase 대시보드(Authentication → Users), 역할 연결은 [관리자 계정] 탭. */
  var ROLES = {
    super_admin: { label: '슈퍼 관리자', tabs: ['plays', 'special', 'stats', 'legal', 'promo', 'admins', 'settings'] },
    editor: { label: '운영 관리자', tabs: ['plays', 'special', 'stats', 'legal', 'promo'] },
    viewer: { label: '파트너 뷰어', tabs: ['stats'] }
  };
  var ROLE = null, ME = null, AUTH = null;
  var gate = $('#gate'), gateForm = $('#gateForm'), gateId = $('#gateId'), gatePw = $('#gatePw'),
    gateErr = $('#gateErr'), gateCard = $('.gate-card'), gateToast = $('#gateToast'), gTimer = null,
    gateBtn = gateForm ? gateForm.querySelector('button[type="submit"]') : null;

  function warn(msg) {
    if (!gateToast) return;
    gateToast.textContent = msg;
    gateToast.classList.add('on');
    clearTimeout(gTimer);
    gTimer = setTimeout(function () { gateToast.classList.remove('on'); }, 2800);
  }
  function gateBusy(on) {
    if (!gateBtn) return;
    gateBtn.disabled = !!on;
    gateBtn.textContent = on ? '확인 중…' : '로그인';
  }

  /* supabase-js 클라이언트(세션 유지) — CDN 스크립트는 banban-supabase.js 가 1회만 불러온다 */
  function authClient() {
    if (AUTH) return Promise.resolve(AUTH);
    if (!SB || !SB.sdk || !SB.url || !SB.key) return Promise.reject(new Error('Supabase 스크립트를 불러오지 못했습니다. 새로고침(Ctrl+Shift+R) 후 다시 시도해 주세요.'));
    return SB.sdk().then(function (lib) {
      if (!lib || !lib.createClient) throw new Error('Supabase SDK를 불러오지 못했습니다(네트워크 확인).');
      AUTH = lib.createClient(SB.url, SB.key, {
        auth: {
          persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
          storageKey: 'banban_admin_auth'
        }
      });
      AUTH.auth.onAuthStateChange(function (ev, session) {
        if (session && session.access_token) SB.setAuthToken(session.access_token);
        if (ev === 'SIGNED_OUT' && ROLE) lock();
      });
      return AUTH;
    });
  }

  /* 로그인한 계정의 권한을 서버(banban_admins)에서 읽는다 */
  function resolveRole(client, user) {
    return client.from('banban_admins').select('role,status,name,email').eq('user_id', user.id).maybeSingle()
      .then(function (res) {
        if (res && res.error) {
          var code = res.error.code || '';
          if (code === '42P01' || code === 'PGRST205') return { error: 'missing-table' };
          if (code === '42501' || /permission denied/i.test(res.error.message || '')) return { error: 'denied' };
          return { error: 'banban_admins 조회 오류 · ' + (res.error.message || code) };
        }
        var row = res && res.data;
        if (row) {
          if (row.status !== 'active') return { error: '정지된 계정입니다. 슈퍼 관리자에게 문의해 주세요.' };
          if (!ROLES[row.role]) return { error: '권한 값이 올바르지 않습니다 (' + row.role + ')' };
          return { role: row.role, me: row };
        }
        var meta = (user.user_metadata && user.user_metadata.role) || '';
        if (ROLES[meta]) return { role: meta, me: { role: meta, email: user.email || '', name: '', status: 'active' } };
        return { error: 'none' };
      });
  }

  /* 첫 관리자 등록 — banban_admins 가 비어 있을 때만 서버 함수가 허용한다 */
  function claimFirstAdmin(client) {
    return client.rpc('banban_claim_first_admin', { p_name: '' }).then(function (res) {
      if (res && res.error) return { error: res.error.message || '등록 실패' };
      return { ok: true };
    });
  }

  /* 로그인 응답 → 권한 확인(없으면 첫 관리자 등록 시도) → 화면 열기 */
  function enterAs(client, user, session) {
    if (session && session.access_token) SB.setAuthToken(session.access_token);
    return resolveRole(client, user).then(function (out) {
      if (out.role) return out;
      if (out.error === 'none') {
        return claimFirstAdmin(client).then(function (c) {
          if (!c.ok) throw new Error('이 계정은 반반 관리자로 등록되지 않았습니다. 슈퍼 관리자가 [관리자 계정]에서 역할을 연결해야 합니다.');
          return resolveRole(client, user).then(function (again) {
            if (again.role) return again;
            throw new Error('관리자로 등록했지만 권한을 읽지 못했습니다. 새로고침 후 다시 시도해 주세요.');
          });
        });
      }
      if (out.error === 'missing-table') throw new Error('banban_admins 테이블이 없습니다. Supabase SQL Editor에서 banban-v2-supabase-patch.sql을 먼저 1회 실행해 주세요.');
      if (out.error === 'denied') throw new Error('banban_admins 조회 권한이 없습니다. RLS 패치가 적용됐는지 확인해 주세요.');
      throw new Error(out.error || '권한을 확인하지 못했습니다.');
    }).then(function (out) {
      ME = out.me || null;
      return out.role;
    });
  }

  function applyRole(role) {
    ROLE = role;
    document.documentElement.setAttribute('data-role', role);
    $('#roleChip').className = 'role-chip ' + role;
    $('#roleChipText').textContent = ROLES[role].label;
    $$('.tab').forEach(function (t) {
      var k = t.dataset.tab;
      var locked = (k === 'admins' && role !== 'super_admin');
      t.classList.toggle('locked', locked);
      t.hidden = !locked && ROLES[role].tabs.indexOf(k) < 0;
    });
    renderAll();
    var cur = document.querySelector('.tab[aria-selected="true"]');
    var curKey = cur && cur.dataset.tab;
    if (!curKey || ROLES[role].tabs.indexOf(curKey) < 0) showTab(ROLES[role].tabs[0]);
    if (role === 'super_admin') renderAdmins();
    flashSave(ROLES[role].label + ' 화면');
  }

  function unlock(role) {
    gate.hidden = true;
    $('#admRoot').hidden = false;
    applyRole(role);
  }
  function shakeGate() {
    gateCard.classList.remove('shake');
    void gateCard.offsetWidth;
    gateCard.classList.add('shake');
  }
  function lock() {
    ROLE = null; ME = null;
    if (SB && SB.setAuthToken) SB.setAuthToken('');
    if (AUTH) { try { AUTH.auth.signOut(); } catch (e) {} }
    document.documentElement.removeAttribute('data-role');
    $('#admRoot').hidden = true;
    gate.hidden = false;
    gateId.value = '';
    gatePw.value = '';
    gateErr.textContent = '';
    gateBusy(false);
    try { gateId.focus({ preventScroll: true }); } catch (e) {}
  }

  gateForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = String(gateId.value || '').trim();
    var pw = String(gatePw.value || '');
    if (!email) {
      gateErr.textContent = '이메일을 입력해 주세요.';
      shakeGate();
      try { gateId.focus({ preventScroll: true }); } catch (e2) {}
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      gateErr.textContent = '이메일 형식을 확인해 주세요. (예: name@banban.co.kr)';
      shakeGate();
      try { gateId.focus({ preventScroll: true }); } catch (e2) {}
      return;
    }
    if (!pw) {
      gateErr.textContent = '비밀번호를 입력해 주세요.';
      shakeGate();
      try { gatePw.focus({ preventScroll: true }); } catch (e2) {}
      return;
    }
    gateErr.textContent = '';
    gateBusy(true);
    authClient().then(function (client) {
      return client.auth.signInWithPassword({ email: email, password: pw }).then(function (res) {
        if (res && res.error) {
          var m = res.error.message || '';
          if (/email not confirmed/i.test(m)) throw new Error('이메일 인증이 완료되지 않은 계정입니다. Supabase 대시보드에서 Confirm 처리해 주세요.');
          if (/invalid api key|No API key/i.test(m)) throw new Error('Supabase 키를 확인해 주세요(키가 교체되었을 수 있습니다).');
          if (/rate limit|too many/i.test(m)) throw new Error('시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.');
          throw new Error('이메일 또는 비밀번호가 맞지 않습니다. 다시 확인해 주세요.');
        }
        var user = res && res.data && res.data.user;
        if (!user) throw new Error('로그인 응답에 계정 정보가 없습니다. 잠시 후 다시 시도해 주세요.');
        return enterAs(client, user, res.data.session);
      });
    }).then(function (role) {
      gateBusy(false);
      gateErr.textContent = '';
      unlock(role);
    }).catch(function (err) {
      gateBusy(false);
      var msg = (err && err.message) || '로그인하지 못했습니다.';
      gateErr.textContent = msg;
      shakeGate();
      warn('로그인 실패 · ' + msg);
      gatePw.value = '';
      try { gatePw.focus(); } catch (e3) {}
      /* 비밀번호는 맞았는데 관리자 권한이 없는 경우 — 세션을 정리해 다음 시도를 깨끗하게 */
      if (/관리자로 등록되지|정지된 계정|권한 값이/.test(msg) && AUTH) { try { AUTH.auth.signOut(); } catch (e4) {} }
    });
  });
  $('#logoutBtn').addEventListener('click', lock);
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.tab.locked');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    flashSave('관리자 계정 관리는 슈퍼 관리자만 가능합니다');
  }, true);

  /* ══════════ 저장소 ══════════ */
  function defaultsStore() {
    var d = clone(window.BANBAN_DEFAULTS);
    d.updatedAt = Date.now();
    return d;
  }
  function loadStore() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) {}
    var st = null;
    if (raw) { try { st = JSON.parse(raw); } catch (e) {} }
    if (!st || !Array.isArray(st.plays) || !st.plays.length) {
      st = clone(window.BANBAN_DEFAULTS);
      st.updatedAt = 0;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) {}
      return st;
    }
    if (!st.promo) st.promo = clone(window.BANBAN_DEFAULTS.promo);
    if (!Array.isArray(st.categories) || !st.categories.length) {
      st.categories = clone((window.BANBAN_DEFAULTS && window.BANBAN_DEFAULTS.categories) || []);
    }
    var have = {};
    st.plays.forEach(function (p) { have[p.slug] = true; });
    var added = false;
    window.BANBAN_DEFAULTS.plays.forEach(function (p) {
      if (!have[p.slug]) { st.plays.push(clone(p)); added = true; }
    });
    if (added) try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) {}
    return st;
  }
  var STORE = loadStore();
  var saveTimer = null;
  function broadcast(type) {
    try {
      var ch = new BroadcastChannel(CH_NAME);
      ch.postMessage({ type: type, at: Date.now() });
      ch.close();
    } catch (e) {}
  }
  function commit(msg, opts) {
    STORE.updatedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(STORE)); } catch (e) {}
    broadcast('store');
    if (SB && !(opts && opts.localOnly)) SB.push('store:v2', STORE);
    flashSave(msg || '저장됨 · 프론트에 반영');
  }
  function saveStore(st) {
    if (st && st !== STORE) STORE = st;
    commit();
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { commit(); }, 320);
  }
  var saveState = $('#saveState'), saveMsg = $('#saveMsg'), flashTimer = null;
  function flashSave(msg) {
    saveMsg.textContent = msg || '저장됨 · 프론트에 반영';
    saveState.classList.add('on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { saveState.classList.remove('on'); }, 2000);
  }

  /* ══════════ 변경 기록(스냅샷) ══════════ */
  function readSnaps() {
    try {
      var a = JSON.parse(localStorage.getItem(SNAP_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function writeSnaps(a) {
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(a.slice(0, 10))); } catch (e) {}
    if (SB) SB.push('history:v1', { items: a.slice(0, 10), updatedAt: Date.now() });
    renderSnaps();
  }
  var lastSnapAt = 0;
  function snapshot(label, force) {
    var now = Date.now();
    if (!force && now - lastSnapAt < 1200) return;
    lastSnapAt = now;
    var snaps = readSnaps();
    var snap = {
      id: nowId(), at: now, label: label || '변경',
      plays: clone(STORE.plays), promo: clone(STORE.promo || {})
    };
    /* 업로드 이미지(dataURL)가 많으면 저장소 한도를 넘지 않도록 이미지 없는 사본으로 보관 */
    try {
      if (JSON.stringify(snap).length > 1200000) {
        snap.plays = snap.plays.map(function (p) {
          if (p.thumb && String(p.thumb).indexOf('data:') === 0) { var c = clone(p); delete c.thumb; return c; }
          return p;
        });
        snap.note = '이미지 제외';
      }
    } catch (e) {}
    snaps.unshift(snap);
    writeSnaps(snaps);
  }
  function fmtWhen(ts) {
    var d = new Date(ts), p = function (n) { return ('0' + n).slice(-2); };
    var diff = Math.round((Date.now() - ts) / 60000);
    var rel = diff < 1 ? '방금' : (diff < 60 ? diff + '분 전' : (diff < 1440 ? Math.round(diff / 60) + '시간 전' : Math.round(diff / 1440) + '일 전'));
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ' · ' + rel;
  }
  function renderSnaps() {
    var box = $('#snapList');
    if (!box) return;
    var snaps = readSnaps();
    box.innerHTML = snaps.map(function (s) {
      return '<div class="ver-item">' +
        '<span class="v-when">' + fmtWhen(s.at) + '</span>' +
        '<span class="v-lab">' + esc(s.label || '변경') + '</span>' +
        '<span class="v-cnt">플레이 ' + (s.plays || []).length + '개</span>' +
        '<button type="button" data-restore-all="' + esc(s.id) + '">이 버전으로 롤백</button>' +
        '</div>';
    }).join('');
    $('#snapEmpty').hidden = snaps.length !== 0;
  }
  function restoreAll(id) {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 되돌릴 수 없습니다'); return; }
    var snap = readSnaps().filter(function (s) { return s.id === id; })[0];
    if (!snap) return;
    if (!confirm('이 버전(' + fmtWhen(snap.at) + ' · ' + (snap.label || '변경') + ')으로 모든 플레이와 배너를 되돌릴까요?')) return;
    snapshot('롤백 전 상태', true);
    STORE.plays = clone(snap.plays || []);
    if (snap.promo) STORE.promo = clone(snap.promo);
    commit('이전 버전으로 롤백했습니다');
    renderAll();
  }

  /* ══════════ 탭 ══════════
     2026-12-08: [패키지·신규 등록] 탭을 없애고 [플레이 관리] → [+ 새 플레이] 모달 하나로 통일했다.
     예전 즐겨찾기·공유 링크의 #pkg 는 오류 없이 플레이 관리로 보낸다. */
  var TAB_KEYS = ['plays', 'special', 'stats', 'legal', 'promo', 'admins', 'settings'];
  var TAB_ALIAS = { pkg: 'plays', register: 'plays', new: 'plays' };
  function normalizeTab(name) {
    name = String(name || '').replace(/^#/, '');
    if (TAB_ALIAS[name]) return TAB_ALIAS[name];
    return TAB_KEYS.indexOf(name) >= 0 ? name : 'plays';
  }
  function showTab(name) {
    name = normalizeTab(name);
    $$('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
    $$('.panel').forEach(function (p) { p.hidden = p.id !== 'panel-' + name; });
    if (name === 'stats') renderStats();
    if (name === 'legal') renderLegal(true);
    if (name === 'promo') paintPromo();
    try { history.replaceState(null, '', '#' + name); } catch (e) {}
  }
  $$('.tab').forEach(function (t) { t.addEventListener('click', function () { showTab(t.dataset.tab); }); });
  /* #pkg 같은 예전 해시로 뒤늦게 이동해도 플레이 관리로 다시 맞춘다 (같은 문서 내 해시 변경) */
  window.addEventListener('hashchange', function () {
    var h = String(location.hash || '').replace(/^#/, '');
    if (TAB_ALIAS[h]) showTab(TAB_ALIAS[h]);
  });

  /* ══════════ 공통 렌더 ══════════ */
  function findPlay(slug) {
    for (var i = 0; i < STORE.plays.length; i++) if (STORE.plays[i].slug === slug) return STORE.plays[i];
    return null;
  }
  function counts() {
    $('#cntPlays').textContent = STORE.plays.length;
    $('#cntSpecial').textContent = STORE.plays.filter(function (p) { return p.cat === 'special'; }).length;
  }
  function thumbHTML(p) {
    var m = (p.art || '').match(/src="([^"]+)"/);
    var src = p.thumb || (m ? m[1] : '');
    if (src) return '<img src="' + esc(src) + '" alt="">';
    // 이미지 파일이 없는 플레이(코드 일러스트)는 프론트 카드와 같은 아트를 축소해 보여 준다.
    if (p.art && /class="art/.test(p.art)) {
      return '<span class="thumb-art" aria-hidden="true">' + p.art + '</span>';
    }
    return esc((p.title || '?').slice(0, 2));
  }
  function renderAll() {
    renderPlays(); renderSpecial(); renderAdmins(); paintPromo(); renderLegal(false); renderSnaps(); meta(); renderCats(); fillCatSelects();
    paintCounterSwitch(); refreshCounterMeta();
  }

  /* ══════════ '반했어요' 카운터 노출 ON/OFF (기본 ON) ══════════
     · STORE.counters.on 하나로 메인 상단·카드 아래 카운트를 함께 숨긴다.
     · 집계 데이터(counts:v2)는 건드리지 않는다 — 끄면 보이지만 않는다. */
  function countersOn() {
    var c = STORE.counters;
    return !(c && c.on === false);
  }
  function paintCounterSwitch() {
    var sw = $('#cntSwitch');
    if (!sw) return;
    var on = countersOn();
    sw.setAttribute('aria-pressed', String(on));
    var lb = $('#cntSwitchLabel');
    if (lb) lb.textContent = on ? 'ON' : 'OFF';
  }
  function fmtCnt(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n < 10000) return n.toLocaleString('en-US');
    var trim = function (s) { return String(s).replace(/\.0$/, ''); };
    if (n < 100000000) {
      var man = n / 10000;
      if (Math.round(man) < 10000) return (man >= 100 ? String(Math.round(man)) : trim(man.toFixed(1))) + '만';
    }
    var eok = n / 100000000;
    return (eok >= 100 ? String(Math.round(eok)) : trim(eok.toFixed(1))) + '억';
  }
  function refreshCounterMeta() {
    var el = $('#cntMeta');
    if (!el) return;
    if (!SB) { el.textContent = 'Supabase 스크립트를 불러오지 못했습니다.'; return; }
    SB.pull('counts:v2').then(function (row) {
      var v = row && row.value;
      if (!v || !v.by) { el.textContent = '아직 집계된 ‘반했어요’가 없습니다. 첫 플레이가 완성되면 여기에 표시됩니다.'; return; }
      var sum = 0, kinds = 0;
      Object.keys(v.by).forEach(function (k) { var n = +v.by[k] || 0; if (n > 0) { sum += n; kinds++; } });
      el.textContent = '지금 누적 ' + fmtCnt(sum) + '번 반했어요 · ' + kinds + '종 플레이 집계 중 (실시간)';
    });
  }
  var cntSwitchEl = $('#cntSwitch');
  if (cntSwitchEl) cntSwitchEl.addEventListener('click', function () {
    var on = !countersOn();
    var c = {};
    Object.keys(STORE.counters || {}).forEach(function (k) { c[k] = STORE.counters[k]; });
    c.on = on;
    STORE.counters = c;
    commit(on ? '카운터 노출 ON · 메인에 표시됩니다' : '카운터 노출 OFF · 메인에서 숨겼습니다');
    paintCounterSwitch();
  });

  /* ══════════ 카테고리 관리 ══════════ */
  var catRowsEl = $('#catRows'), catAddForm = $('#catAddForm'), catAddBtn = $('#catAddBtn');

  function catSelectHTML(cur, enabled) {
    var opts = catList().map(function (c) {
      var label = c.key === 'special' ? (c.label || '스페셜') + ' 컬렉션' : c.label;
      return '<option value="' + esc(c.key) + '"' + (c.key === cur ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
    /* 저장본에 없는 카테고리(예: 예전 값)를 쓰는 플레이는 그 값을 그대로 남겨 둔다 */
    if (cur && !catList().some(function (c) { return c.key === cur; })) {
      opts = '<option value="' + esc(cur) + '" selected>' + esc(cur) + ' (없는 카테고리)</option>' + opts;
    }
    return '<select data-f="cat" class="cat-inline"' + (enabled ? '' : ' disabled') + ' aria-label="카테고리">' + opts + '</select>';
  }
  function catPlayCount(key) { return STORE.plays.filter(function (p) { return p.cat === key; }).length; }

  function renderCats() {
    if (!catRowsEl) return;
    catRowsEl.innerHTML = catList().map(function (c) {
      var locked = c.key === 'special';
      return '<div class="cat-row' + (locked ? ' locked' : '') + '" data-key="' + esc(c.key) + '">' +
        '<span class="ord-btns">' +
          '<button type="button" data-cup aria-label="위로 이동" title="위로">▲</button>' +
          '<button type="button" data-cdown aria-label="아래로 이동" title="아래로">▼</button>' +
        '</span>' +
        '<input class="cat-label" data-f="label" value="' + esc(c.label) + '" maxlength="12" aria-label="카테고리 이름">' +
        '<code>' + esc(c.key) + '</code>' +
        '<span class="cnt">플레이 ' + catPlayCount(c.key) + '개</span>' +
        '<span class="acts">' +
          (locked ? '<span class="mini-badge special">컬렉션 전용 · 삭제 불가</span>'
                  : '<button type="button" class="btn small danger" data-catdel>삭제</button>') +
        '</span>' +
      '</div>';
    }).join('');
  }

  function autoCatKey(label) {
    var base = String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!base) base = 'cat';
    var key = base, i = 2;
    while (catList().some(function (c) { return c.key === key; })) key = base + '-' + (i++);
    return key;
  }

  if (catRowsEl) {
    catRowsEl.addEventListener('change', function (e) {
      var inp = e.target.closest('input[data-f="label"]');
      if (!inp) return;
      if (ROLE === 'viewer') { inp.value = inp.defaultValue; flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
      var row = inp.closest('.cat-row');
      var key = row.getAttribute('data-key');
      var c = catList().filter(function (x) { return x.key === key; })[0];
      if (!c) return;
      var label = inp.value.trim();
      if (!label) { inp.value = c.label; flashSave('카테고리 이름을 입력하세요'); return; }
      if (label === c.label) return;
      c.label = label;
      commit('카테고리 이름 변경 · ' + label);
      renderAll();
    });

    catRowsEl.addEventListener('click', function (e) {
      var row = e.target.closest('.cat-row');
      if (!row) return;
      var key = row.getAttribute('data-key');
      var list = catList();
      var idx = list.map(function (c) { return c.key; }).indexOf(key);
      if (idx < 0) return;
      if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }

      if (e.target.closest('[data-cup]') || e.target.closest('[data-cdown]')) {
        var to = e.target.closest('[data-cup]') ? idx - 1 : idx + 1;
        if (to < 0 || to >= list.length) return;
        var moved = list.splice(idx, 1)[0];
        list.splice(to, 0, moved);
        STORE.categories = list;
        commit('카테고리 순서 변경 · ' + moved.label);
        renderAll();
        return;
      }
      if (e.target.closest('[data-catdel]')) {
        if (key === 'special') { flashSave('‘스페셜’은 컬렉션 전용이라 삭제할 수 없습니다'); return; }
        var rest = list.filter(function (c) { return c.key !== key; });
        if (!rest.length) { flashSave('카테고리는 최소 1개는 남겨야 합니다'); return; }
        var target = rest.filter(function (c) { return c.key !== 'special'; })[0] || rest[0];
        var mine = list.filter(function (c) { return c.key === key; })[0];
        var n = catPlayCount(key);
        var msg = '‘' + mine.label + '’ 카테고리를 삭제할까요?';
        if (n) msg += '\n이 카테고리의 플레이 ' + n + '개는 ‘' + target.label + '’(으)로 옮겨집니다.';
        if (!confirm(msg)) return;
        snapshot('카테고리 삭제 · ' + mine.label);
        STORE.categories = rest;
        STORE.plays.forEach(function (p) { if (p.cat === key) p.cat = target.key; });
        commit('카테고리 삭제 · 플레이 ' + n + '개 → ' + target.label);
        renderAll();
      }
    });
  }

  if (catAddBtn) {
    catAddBtn.addEventListener('click', function () {
      if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
      catAddForm.hidden = !catAddForm.hidden;
      if (!catAddForm.hidden) catAddForm.elements.label.focus();
    });
  }
  var catAddCancel = $('#catAddCancel');
  if (catAddCancel) catAddCancel.addEventListener('click', function () { catAddForm.reset(); catAddForm.hidden = true; });

  if (catAddForm) {
    catAddForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
      var label = catAddForm.elements.label.value.trim();
      if (!label) { catAddForm.elements.label.focus(); return; }
      var key = (catAddForm.elements.key.value || '').trim().toLowerCase();
      if (key && !/^[a-z0-9\-]+$/.test(key)) { flashSave('영문 주소는 소문자·숫자·- 만 쓸 수 있습니다'); return; }
      if (!key) key = autoCatKey(label);
      if (catList().some(function (c) { return c.key === key; })) { flashSave('이미 쓰는 영문 주소입니다: ' + key); return; }
      var list = catList().slice();
      var specialIdx = list.map(function (c) { return c.key; }).indexOf('special');
      var item = { key: key, label: label };
      if (specialIdx >= 0) list.splice(specialIdx, 0, item); else list.push(item);
      STORE.categories = list;
      snapshot('카테고리 추가 · ' + label + ' (' + key + ')');
      commit('카테고리 추가 · ' + label);
      catAddForm.reset();
      catAddForm.hidden = true;
      renderAll();
    });
  }


  /* ══════════ 플레이 목록 ══════════ */
  var PFILTER = 'all', PSEARCH = '', PSHOWN = PAGE;

  function orderedAll() {
    return STORE.plays.slice().sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
  }
  function renumber(list) { list.forEach(function (p, i) { p.order = i + 1; }); }

  function rowHTML(p) {
    var isSp = p.cat === 'special';
    var canEdit = ROLE !== 'viewer';
    var lic = '';
    if (isSp) {
      var l = p.license || {};
      lic = '<span class="mini-badge special">' + esc(LIC[l.status] || '제안') + '</span>' +
        (l.expires ? ' <span class="p-meta" style="display:inline">~' + esc(l.expires) + '</span>' : '');
    }
    var badges = '<span class="mini-badge' + (p.published ? '' : ' off') + '">' + (p.published ? '공개' : '비공개') + '</span>' +
      (p.pinned ? '<span class="mini-badge pin">상단 고정</span>' : '') +
      (isSp ? '<span class="mini-badge special">스페셜</span>' : '');
    return '<div class="prow' + (p.published ? '' : ' off') + (isSp ? ' special' : '') + '" data-slug="' + esc(p.slug) + '">' +
      '<div class="ord">' +
        '<button type="button" data-move="up" aria-label="위로 이동" title="위로">▲</button>' +
        '<input type="number" min="1" max="999" data-f="order" value="' + (p.order || 99) + '" aria-label="노출 순서">' +
        '<button type="button" data-move="down" aria-label="아래로 이동" title="아래로">▼</button>' +
      '</div>' +
      '<div class="thumb">' + thumbHTML(p) + '</div>' +
      '<div class="main">' +
        '<div class="ttl" style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0 0 4px">' +
          '<span class="p-title">' + esc(p.title) + '</span>' + badges +
        '</div>' +
        '<p class="p-desc">' + esc(p.desc || '') + '</p>' +
        '<div class="p-meta">' +
          '<span>고유 주소명 <code>' + esc(p.slug) + '</code></span>' +
          '<span>실행 주소 <code>' + esc(p.url || '미지정') + '</code></span>' +
          (isSp ? '<span>라이선스 ' + lic + '</span>' : '') +
          '<span class="cat-pick">카테고리 ' + catSelectHTML(p.cat, canEdit) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="switch pub"><button type="button" data-toggle="published" aria-pressed="' + !!p.published + '" aria-label="공개"></button>공개</div>' +
      '<div class="switch pin"><button type="button" data-toggle="pinned" aria-pressed="' + !!p.pinned + '" aria-label="상단 고정"></button>고정</div>' +
      '<div class="acts">' +
        (canEdit ? '<button type="button" class="zip" data-zip="' + esc(p.slug) + '"' + (canZipPlay(p) ? ' title="이 플레이 원본을 .zip 으로 내려받기"' : ' disabled title="앱 원본 폴더가 없어 ZIP을 만들 수 없습니다 (제안 시안·외부 주소)"') + '>ZIP</button>' : '') +
        (canEdit ? '<button type="button" data-edit="' + esc(p.slug) + '">수정</button>' : '') +
        '<button type="button" data-preview="' + esc(p.slug) + '">새 창 미리보기 ↗</button>' +
        '<button type="button" data-copy="' + esc(p.slug) + '">미리보기 주소 복사</button>' +
        (canEdit ? '<button type="button" data-rollback="' + esc(p.slug) + '">복구/롤백</button>' : '') +
        (canEdit ? '<button type="button" class="danger" data-delplay="' + esc(p.slug) + '">삭제</button>' : '') +
      '</div>' +
    '</div>';
  }

  function filteredPlays() {
    var list = orderedAll();
    if (PFILTER === 'pub') list = list.filter(function (p) { return p.published; });
    if (PFILTER === 'off') list = list.filter(function (p) { return !p.published; });
    if (PFILTER === 'pinned') list = list.filter(function (p) { return p.pinned; });
    if (PSEARCH) {
      var q = PSEARCH.toLowerCase();
      list = list.filter(function (p) { return (p.title + ' ' + p.slug + ' ' + (p.url || '')).toLowerCase().indexOf(q) >= 0; });
    }
    return list;
  }
  function renderPlays() {
    var list = filteredPlays();
    var view = list.slice(0, PSHOWN);
    $('#playRows').innerHTML = view.map(rowHTML).join('');
    $('#playEmpty').hidden = list.length !== 0;
    var more = $('#playMore');
    var left = list.length - view.length;
    more.hidden = left <= 0;
    more.textContent = '더보기 (' + left + '개)';
    counts();
  }
  $('#playMore').addEventListener('click', function () { PSHOWN += PAGE; renderPlays(); });
  $$('.chip[data-pfilter]').forEach(function (c) {
    c.addEventListener('click', function () {
      PFILTER = c.dataset.pfilter;
      PSHOWN = PAGE;
      $$('.chip[data-pfilter]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      renderPlays();
    });
  });
  $('#playSearch').addEventListener('input', function (e) { PSEARCH = e.target.value.trim(); PSHOWN = PAGE; renderPlays(); });

  /* 행 이벤트: 순서 · 공개/고정 · 수정 · 미리보기 · 복사 · 롤백 · 삭제 */
  document.addEventListener('input', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-f');
    if (f !== 'order') return;
    var row = e.target.closest('.prow');
    if (!row) return;
    /* 숫자 입력은 change에서 처리 */
  });
  document.addEventListener('change', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-f');
    if (f === 'cat') {
      var r2 = e.target.closest('.prow');
      if (!r2) return;
      if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
      var p2 = findPlay(r2.dataset.slug);
      if (!p2 || p2.cat === e.target.value) return;
      snapshot('카테고리 변경 · ' + p2.title);
      p2.cat = e.target.value;
      commit('카테고리 변경 · ' + catLabel(p2.cat));
      renderAll();
      return;
    }
    if (f !== 'order') return;
    var row = e.target.closest('.prow');
    if (!row) return;
    applyOrder(row.dataset.slug, e.target.value);
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-toggle]');
    if (!t) return;
    var row = t.closest('.prow');
    if (!row) return;
    var p = findPlay(row.dataset.slug);
    if (!p) return;
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
    var key = t.getAttribute('data-toggle');
    if (key === 'pinned' && p.cat === 'special' && ROLE !== 'super_admin') {
      flashSave('스페셜 상단 고정은 슈퍼 관리자만 켤 수 있습니다');
      return;
    }
    snapshot((key === 'pinned' ? '상단 고정 ' : '공개 상태 ') + (p[key] ? 'OFF' : 'ON') + ' · ' + p.title);
    p[key] = !p[key];
    t.setAttribute('aria-pressed', String(p[key]));
    row.classList.toggle('off', !p.published);
    commit(key === 'pinned' ? (p.pinned ? '상단 고정 ON' : '상단 고정 OFF') : (p.published ? '공개 ON' : '비공개로 전환'));
    if (p.cat === 'special') renderSpecial();
  });

  function movePlay(slug, dir) {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 순서를 바꿀 수 없습니다'); return; }
    var list = orderedAll(), i = -1;
    for (var k = 0; k < list.length; k++) if (list[k].slug === slug) i = k;
    if (i < 0) return;
    var j = dir === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) { flashSave('이미 맨 ' + (dir === 'up' ? '위' : '아래') + '입니다'); return; }
    snapshot('노출 순서 변경 · ' + (dir === 'up' ? '위로' : '아래로'));
    var t = list[i]; list[i] = list[j]; list[j] = t;
    renumber(list);
    commit('노출 순서 ' + (j + 1) + '번으로 이동 · 프론트에 반영');
    renderPlays(); renderSpecial();
  }
  function applyOrder(slug, val) {
    if (ROLE === 'viewer') return;
    var n = parseInt(val, 10);
    if (isNaN(n)) { renderPlays(); return; }
    var list = orderedAll().filter(function (p) { return p.slug !== slug; });
    n = Math.max(1, Math.min(list.length + 1, n));
    var me = findPlay(slug);
    if (!me) return;
    snapshot('노출 순서 변경 · ' + me.title);
    list.splice(n - 1, 0, me);
    renumber(list);
    commit('노출 순서 ' + n + '번으로 이동 · 프론트에 반영');
    renderPlays(); renderSpecial();
  }
  document.addEventListener('click', function (e) {
    var mv = e.target.closest && e.target.closest('[data-move]');
    if (!mv) return;
    var row = mv.closest('.prow');
    if (!row) return;
    e.preventDefault();
    movePlay(row.dataset.slug, mv.getAttribute('data-move'));
  });

  /* 미리보기 주소 */
  function playPreviewUrl(p) {
    var u;
    try { u = new URL(p.url || ('apps/' + p.slug + '/'), location.href); }
    catch (err) { return location.href; }
    u.searchParams.set('preview', '1');
    return u.href;
  }
  function listPreviewUrl(slug) {
    try { return new URL('index.html?preview=' + encodeURIComponent(slug), location.href).href; }
    catch (e) { return 'index.html?preview=' + encodeURIComponent(slug); }
  }
  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flashSave(msg || '복사되었습니다'); }, function () { legacyCopy(text, msg); });
    } else legacyCopy(text, msg);
  }
  function legacyCopy(text, msg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    flashSave(ok ? (msg || '복사되었습니다') : '복사하지 못했습니다. 주소를 직접 선택해 주세요');
  }
  document.addEventListener('click', function (e) {
    var ed = e.target.closest && e.target.closest('[data-edit]');
    if (ed) { openEdit(ed.getAttribute('data-edit')); return; }
    var pv = e.target.closest && e.target.closest('[data-preview]');
    if (pv) {
      var p = findPlay(pv.getAttribute('data-preview'));
      if (!p) return;
      window.open(playPreviewUrl(p), '_blank', 'noopener');
      flashSave('미리보기 창을 열었습니다 · 상단에 비공개 안내 바가 표시됩니다');
      return;
    }
    var cp = e.target.closest && e.target.closest('[data-copy]');
    if (cp) {
      var p2 = findPlay(cp.getAttribute('data-copy'));
      if (!p2) return;
      copyText(playPreviewUrl(p2), '미리보기 주소를 복사했습니다 · 기획단에 붙여넣어 공유하세요');
    }
  });

  /* ══════════ 플레이 수정/등록 모달 ══════════ */
  var TINTS = [
    { id: 'peach', tint: '#FDF3E7', accent: '#CF6544', cta1: '#FF8A5C', cta2: '#F0526B' },
    { id: 'mint', tint: '#EFF7F2', accent: '#2E8F6E', cta1: '#54B98F', cta2: '#1F7E60' },
    { id: 'sky', tint: '#F1F5FB', accent: '#4A73A8', cta1: '#6C9BD4', cta2: '#3D6394' },
    { id: 'lilac', tint: '#EFEDF7', accent: '#6F61B5', cta1: '#8E7BEF', cta2: '#5B49BE' },
    { id: 'rose', tint: '#FDEFF2', accent: '#C25E7E', cta1: '#E88AA6', cta2: '#B94A6B' },
    { id: 'butter', tint: '#FBF3E0', accent: '#A87C2E', cta1: '#D9B364', cta2: '#96701F' }
  ];
  var NEWTINT = TINTS[0];
  var EDIT_SLUG = null, EDIT_THUMB = '', EDIT_ART = '', EDIT_TINT = TINTS[0];
  var playModal = $('#playModal'), playForm = $('#playForm');

  function tintByColors(p) {
    for (var i = 0; i < TINTS.length; i++) if (TINTS[i].tint === p.tint) return TINTS[i];
    return TINTS[0];
  }
  function paintSwatches() {
    $$('.sw-c').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tint === (EDIT_SLUG ? EDIT_TINT.id : NEWTINT.id))); });
  }
  function paintSlugPrev() {
    var v = (playForm.elements.slug.value || '').trim() || 'my-play';
    $('#slugPrev').textContent = '…/apps/' + v;
  }
  /* 썸네일 미리보기
     · 썸네일 URL/이미지가 있으면 그것을, 없으면 이 플레이의 [기본 그림](카드에 실제로 그려지는
       코드 일러스트 또는 assets/art 이미지)을 그대로 보여 준다. 목록 카드와 같은 그림이 보인다. */
  function paintThumbPrev() {
    var box = $('#playThumbPrev');
    var url = String(EDIT_THUMB || '').trim();
    if (url) {
      box.innerHTML = '<img src="' + esc(url) + '" alt="썸네일 미리보기">';
      box.setAttribute('data-kind', 'thumb');
      return;
    }
    if (EDIT_ART) {
      box.innerHTML = '<span class="tp-art" role="img" aria-label="기본 그림 미리보기" title="기본 그림">' + EDIT_ART + '</span>';
      box.setAttribute('data-kind', 'art');
      return;
    }
    box.innerHTML = '<span class="tp-empty">기본 그림</span>';
    box.setAttribute('data-kind', 'empty');
  }
  function openCreate() {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 플레이를 등록할 수 없습니다'); return; }
    EDIT_SLUG = null; NEWTINT = TINTS[0]; EDIT_THUMB = ''; EDIT_ART = '';
    playForm.reset();
    fillCatSelects();
    playForm.elements.slug.value = 'play-' + Date.now().toString(36).slice(-5);
    playForm.elements.order.value = '';
    $('#playModalTitle').textContent = '새 플레이 등록';
    $('#playModalDesc').innerHTML = '카드에 보일 정보와 <b>실제로 열릴 실행 파일 주소</b>를 입력하세요. <b>ZIP을 올리면 아래 칸이 자동으로 채워집니다.</b> 저장은 <b>[임시저장(비공개)]</b>과 <b>[저장 후 공개]</b> 두 가지뿐입니다.';
    $('#licBox').hidden = true;
    $('#fShowCount').checked = false;
    $('#showCountBox').hidden = true;
    $('#pmExtra').hidden = true;
    $('#pmErr').textContent = '';
    clearEditZip();
    pmZipMode(false);
    if (pmZipBox) pmZipBox.hidden = false;   /* 2026-12-08: 새 플레이에서도 ZIP 업로드 기본 노출 */
    paintSwatches(); paintSlugPrev(); paintThumbPrev();
    playModal.hidden = false;
    try { playForm.elements.title.focus(); } catch (e) {}
  }
  function openEdit(slug) {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 수정할 수 없습니다'); return; }
    var p = findPlay(slug);
    if (!p) return;
    EDIT_SLUG = slug;
    EDIT_THUMB = p.thumb || '';
    EDIT_ART = p.art || '';
    EDIT_TINT = tintByColors(p);
    playForm.reset();
    var f = playForm.elements;
    f.title.value = p.title || '';
    f.slug.value = p.slug || '';
    f.sub.value = p.sub || '';
    f.desc.value = p.desc || '';
    fillCatSelects();
    if (p.cat && catList().some(function (c) { return c.key === p.cat; })) f.cat.value = p.cat;
    else f.cat.value = (catList()[0] || { key: 'game' }).key;
    f.url.value = p.url || '';
    f.thumb.value = /^data:/.test(p.thumb || '') ? '' : (p.thumb || '');
    f.order.value = p.order || '';
    var lic = p.license || {};
    f.licStatus.value = lic.status || 'proposal';
    f.licExpires.value = lic.expires || '';
    f.licPartner.value = lic.partner || '';
    $('#licBox').hidden = p.cat !== 'special';
    $('#fShowCount').checked = p.showCount === true;
    $('#showCountBox').hidden = p.cat !== 'special';
    $('#playModalTitle').textContent = '플레이 수정 · ' + p.title;
    $('#playModalDesc').innerHTML = '저장하면 이 플레이의 카드·주소·썸네일이 바뀝니다. <b>[임시저장(비공개)]</b>은 공개하지 않고 저장만 하고, <b>[저장 후 공개]</b>는 바로 공개합니다.';
    $('#pmExtra').hidden = false;
    $('#pmErr').textContent = '';
    clearEditZip();
    pmZipMode(true);
    if (pmZipBox) pmZipBox.hidden = false;
    paintSwatches(); paintSlugPrev(); paintThumbPrev();
    playModal.hidden = false;
    try { f.title.focus(); } catch (e) {}
  }
  function closePlayModal() { playModal.hidden = true; }
  $('#addPlayBtn').addEventListener('click', openCreate);
  $('#pmCancel').addEventListener('click', closePlayModal);
  playModal.addEventListener('click', function (e) { if (e.target === playModal) closePlayModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !playModal.hidden) closePlayModal(); });
  $$('.sw-c').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = TINTS.filter(function (x) { return x.id === b.dataset.tint; })[0] || TINTS[0];
      if (EDIT_SLUG) EDIT_TINT = t; else NEWTINT = t;
      paintSwatches();
    });
  });
  playForm.elements.slug.addEventListener('input', paintSlugPrev);
  playForm.elements.cat.addEventListener('change', function () {
    $('#licBox').hidden = this.value !== 'special';
    $('#showCountBox').hidden = this.value !== 'special';
  });
  playForm.elements.thumb.addEventListener('input', function () {
    EDIT_THUMB = this.value.trim();
    paintThumbPrev();
  });
  $('#playThumbFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) { flashSave('이미지 파일만 올릴 수 있습니다'); return; }
    if (file.size > 3 * 1024 * 1024) { flashSave('3MB 이하 이미지만 올릴 수 있습니다'); return; }
    if (file.size > 500 * 1024) flashSave('500KB 이하를 권장합니다 · 지금 ' + Math.round(file.size / 1024) + 'KB');
    var fr = new FileReader();
    fr.onload = function () { EDIT_THUMB = String(fr.result || ''); paintThumbPrev(); };
    fr.readAsDataURL(file);
  });
  $('#playThumbClear').addEventListener('click', function () {
    EDIT_THUMB = ''; playForm.elements.thumb.value = ''; paintThumbPrev();
  });

  /* ── 새 플레이 모달의 ZIP 업로드 (2026-12-08 통합) ──
     · 새 등록: ZIP의 manifest·index·썸네일을 읽어 입력칸을 자동으로 채운다.
     · 수정: 메타 정보는 그대로 두고 [저장] 때 실행 파일만 ZIP으로 교체한다.
     · 둘 다 실제 저장은 [임시저장(비공개)]/[저장 후 공개]를 눌렀을 때만 한다. */
  var EDIT_ZIP = null;
  var pmZipBox = $('#pmZipBox'), pmZipInput = $('#pmZipInput'), pmZipResult = $('#pmZipResult'), pmZipClear = $('#pmZipClear');

  function pmZipMode(isEdit) {
    var t = $('#pmZipTitle'), h = $('#pmZipHint');
    if (t) t.textContent = isEdit ? 'ZIP 파일로 내용 교체 (선택)' : 'ZIP 파일로 한 번에 채우기 (선택)';
    if (h) h.innerHTML = isEdit
      ? '파일을 고르지 않으면 <b>위 정보(제목·설명·카테고리·주소·공개 여부)만</b> 수정됩니다. 새 <code>.zip</code>을 고르면 <b>[저장]할 때 이 플레이의 실행 파일</b>이 바뀝니다.'
      : 'ZIP을 고르면 <code>manifest.json</code>·<code>index.html</code>·썸네일을 읽어 <b>아래 입력칸(제목·주소명·부제·설명·카테고리·썸네일·실행 주소)을 자동으로 채웁니다.</b> ZIP 없이 주소만 직접 넣어 등록해도 됩니다.';
  }

  function clearEditZip() {
    EDIT_ZIP = null;
    if (pmZipInput) pmZipInput.value = '';
    if (pmZipResult) { pmZipResult.hidden = true; pmZipResult.className = 'zip-result'; pmZipResult.innerHTML = ''; }
    if (pmZipClear) pmZipClear.hidden = true;
  }
  function pmZipMsg(html, bad) {
    if (!pmZipResult) return;
    pmZipResult.hidden = false;
    pmZipResult.className = 'zip-result' + (bad ? ' bad' : '');
    pmZipResult.innerHTML = html;
  }
  /* manifest 값을 모달 입력칸에 그대로 옮긴다 (새 플레이 등록일 때만) */
  function fillFromPkg(pkg) {
    var f = playForm.elements, man = pkg.man || {};
    var slug = String(man.slug || '').toLowerCase().replace(/[^a-z0-9\-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!slug) slug = 'play-' + Date.now().toString(36).slice(-5);
    f.title.value = String(man.title || '업로드 플레이').slice(0, 40);
    f.slug.value = slug;
    f.sub.value = String(man.sub || '').slice(0, 24);
    f.desc.value = String(man.description || man.desc || '').slice(0, 200);
    fillCatSelects();
    var cat = String(man.category || '').toLowerCase();
    f.cat.value = catList().some(function (c) { return c.key === cat; }) ? cat : (catList()[0] || { key: 'game' }).key;
    f.url.value = /^https?:\/\//i.test(String(man.url || '')) ? man.url : ('apps/' + slug + '/');
    f.thumb.value = '';
    EDIT_THUMB = pkg.thumb || '';
    $('#licBox').hidden = f.cat.value !== 'special';
    paintSwatches(); paintSlugPrev(); paintThumbPrev();
  }
  async function loadZipIntoModal(file) {
    if (!file) return;
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 ZIP을 올릴 수 없습니다'); return; }
    EDIT_ZIP = null;
    if (pmZipClear) pmZipClear.hidden = true;
    pmZipMsg('⏳ ZIP을 확인하는 중… <code>' + esc(file.name || '') + '</code>', false);
    try {
      var pkg = await parsePkgZip(file);
      pkg.thumb = pkg.thumbBytes ? await toDataURL(pkg.thumbBytes, pkg.thumbName) : '';
      EDIT_ZIP = pkg;
      if (pmZipClear) pmZipClear.hidden = false;
      if (EDIT_SLUG) {
        pmZipMsg(pkgSummaryHTML(pkg, true) +
          '<br><b>[저장]하면 이 플레이의 실행 파일이 위 ZIP으로 바뀝니다.</b> 고유 주소명·노출 순서·상단 고정·통계는 그대로입니다.', false);
      } else {
        fillFromPkg(pkg);
        var dup = findPlay(String((pkg.man || {}).slug || '').toLowerCase());
        pmZipMsg(pkgSummaryHTML(pkg, true) +
          '<br><b>아래 입력칸을 ZIP 값으로 채웠습니다.</b> 저장 전에 확인·수정하세요.' +
          (dup ? '<br>⚠️ 이미 <b>' + esc(dup.title) + '</b>(' + esc(dup.slug) + ') 플레이가 있습니다. 그대로 저장하면 확인 후 <b>카드 순서·고정은 그대로 두고 파일만 교체</b>합니다. 새 플레이로 만들려면 <b>고유 주소명</b>을 바꾸세요.' : ''), false);
      }
    } catch (err) {
      pmZipMsg('<b>❌ ZIP을 쓸 수 없습니다</b><br>' + esc(err.message) +
        '<br>다른 파일을 고르거나, ZIP 없이 위 정보만으로 저장할 수 있습니다.', true);
    }
  }
  if (pmZipInput) pmZipInput.addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    pmZipInput.value = '';          /* 같은 파일을 다시 골라도 change 가 나도록 */
    loadZipIntoModal(file);
  });
  if (pmZipBox) {
    ['dragenter', 'dragover'].forEach(function (ev) {
      pmZipBox.addEventListener(ev, function (e) { e.preventDefault(); pmZipBox.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      pmZipBox.addEventListener(ev, function (e) { e.preventDefault(); pmZipBox.classList.remove('over'); });
    });
    pmZipBox.addEventListener('drop', function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && /\.zip$/i.test(file.name || '')) loadZipIntoModal(file);
      else if (file) flashSave('ZIP(.zip) 파일만 올릴 수 있습니다');
    });
  }
  if (pmZipClear) pmZipClear.addEventListener('click', function () { clearEditZip(); });

  /* 미리보기 (저장 전 입력값 기준) */
  function currentPreviewTarget() {
    var f = playForm.elements;
    var slug = (f.slug.value || '').trim() || 'preview';
    var url = (f.url.value || '').trim() || ('apps/' + slug + '/');
    try {
      var u = new URL(url, location.href);
      u.searchParams.set('preview', '1');
      return u.href;
    } catch (e) { return location.href; }
  }
  $('#pmPreview').addEventListener('click', function () {
    window.open(currentPreviewTarget(), '_blank', 'noopener');
    flashSave('미리보기 창을 열었습니다');
  });
  $('#pmCopy').addEventListener('click', function () {
    copyText(currentPreviewTarget(), '미리보기 주소를 복사했습니다');
  });
  $('#pmListPreview').addEventListener('click', function () {
    var slug = (playForm.elements.slug.value || '').trim();
    window.open(listPreviewUrl(slug), '_blank', 'noopener');
  });

  async function submitPlay(mode) {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 저장할 수 없습니다'); return; }
    var f = playForm.elements;
    var title = f.title.value.trim();
    var slug = f.slug.value.trim().toLowerCase();
    var url = f.url.value.trim();
    var err = $('#pmErr');
    var published = mode === 'publish';
    if (title.length < 1) { err.textContent = '제목을 입력하세요.'; f.title.focus(); return; }
    if (!/^[a-z0-9\-]+$/.test(slug)) { err.textContent = '고유 주소명은 영문 소문자·숫자·하이픈만 됩니다. 예) spin-60'; f.slug.focus(); return; }
    var dup = findPlay(slug);
    if (dup && slug !== EDIT_SLUG) {
      /* 이미 있는 주소명 — ZIP이 있으면 확인 후 '파일만 교체', 없으면 주소명 변경 안내 */
      if (!EDIT_ZIP) {
        err.textContent = '이미 같은 고유 주소명이 있습니다: ' + slug + ' — 주소명을 바꾸면 새 플레이로 등록됩니다. ZIP을 올렸다면 기존 카드의 파일만 교체할 수도 있습니다.';
        f.slug.focus();
        return;
      }
      if (!confirm('이미 "' + dup.title + '"(' + dup.slug + ') 플레이가 있습니다.\n\n[확인] 기존 카드의 순서·상단 고정·통계는 그대로 두고 실행 파일만 새 ZIP으로 교체합니다.\n[취소] 교체하지 않습니다. 새 플레이로 등록하려면 고유 주소명을 다른 이름으로 바꿔 주세요.')) {
        err.textContent = '교체를 취소했습니다. 새 플레이로 등록하려면 고유 주소명을 바꿔 주세요.';
        f.slug.focus();
        return;
      }
      try {
        await idbPut(dup.slug, EDIT_ZIP.html);
        try { await idbPut('files:' + dup.slug, EDIT_ZIP.files || []); } catch (e1) {}
      } catch (e2) {
        err.textContent = 'ZIP 저장에 실패했습니다(' + (e2 && e2.message ? e2.message : '브라우저 저장 공간') + '). 다른 ZIP으로 다시 시도하세요.';
        return;
      }
      snapshot('패키지 ZIP 교체 · ' + dup.title);
      dup.pkg = dup.slug;
      dup.url = 'apps/' + dup.slug + '/';
      if (EDIT_ZIP.thumb) dup.thumb = EDIT_ZIP.thumb;
      dup.published = published;
      dup.zipAt = new Date().toISOString();
      commit((published ? '공개 저장' : '임시저장(비공개)') + ' · ZIP 교체 · ' + dup.title);
      renderPlays(); renderSpecial(); renderPkgs();
      closePlayModal();
      flashSave('ZIP 교체 완료 · 카드 순서·고정·제목은 그대로');
      var drow = $('#playRows .prow[data-slug="' + dup.slug + '"]');
      if (drow) drow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!url) { err.textContent = '실행 파일 주소를 입력해야 카드가 실제로 열립니다. 예) apps/my-game/'; f.url.focus(); return; }
    if (!/^(https?:\/\/|\/|\.\/|[a-zA-Z0-9])/.test(url)) { err.textContent = '실행 주소 형식을 확인하세요.'; f.url.focus(); return; }

    var cat = f.cat.value;
    var tint = EDIT_SLUG ? EDIT_TINT : NEWTINT;
    if (!EDIT_SLUG && EDIT_ZIP) {
      /* 새 플레이인데 저장보다 먼저 ZIP을 브라우저 저장소에 넣어 둔다(실패하면 등록하지 않음) */
      try {
        await idbPut(slug, EDIT_ZIP.html);
        try { await idbPut('files:' + slug, EDIT_ZIP.files || []); } catch (e1) {}
      } catch (e2) {
        err.textContent = 'ZIP 저장에 실패했습니다(' + (e2 && e2.message ? e2.message : '브라우저 저장 공간') + '). 다른 ZIP으로 다시 시도하세요.';
        return;
      }
    }
    snapshot(EDIT_SLUG ? '플레이 수정 · ' + title : '플레이 추가 · ' + title);

    if (EDIT_SLUG) {
      var p = findPlay(EDIT_SLUG);
      var oldSlug = p.slug;
      p.title = title;
      p.sub = f.sub.value.trim();
      p.desc = f.desc.value.trim() || p.desc || '새로 등록된 플레이입니다.';
      p.cat = cat;
      if (slug !== oldSlug) {
        p.slug = slug;
        if (String(p.url || '') === 'apps/' + oldSlug + '/') p.url = 'apps/' + slug + '/';
      }
      p.url = url;
      p.thumb = EDIT_THUMB || '';
      p.published = published;
      p.showCount = cat === 'special' ? !!f.showCount.checked : false;
      p.tint = tint.tint; p.accent = tint.accent; p.cta1 = tint.cta1; p.cta2 = tint.cta2;
      if (cat === 'special') {
        p.license = {
          status: f.licStatus.value || 'proposal',
          expires: f.licExpires.value || '',
          partner: f.licPartner.value.trim() || '반반 제안'
        };
      }
      if (f.order.value) {
        var n = parseInt(f.order.value, 10);
        if (!isNaN(n)) {
          var list = orderedAll().filter(function (x) { return x.slug !== p.slug; });
          n = Math.max(1, Math.min(list.length + 1, n));
          list.splice(n - 1, 0, p);
          renumber(list);
        }
      }
      /* ZIP 파일로 내용 교체 — 고르지 않았으면 위 메타 정보만 바뀐 채로 끝난다.
         고른 경우에만 저장하고, slug·order·통계는 그대로 두고 파일만 갈아 끼운다. */
      if (EDIT_ZIP) {
        try {
          await idbPut(slug, EDIT_ZIP.html);
          try { await idbPut('files:' + slug, EDIT_ZIP.files || []); } catch (e1) {}
          if (oldSlug !== slug) { await idbDel(oldSlug); await idbDel('files:' + oldSlug); }
        } catch (e2) {
          $('#pmErr').textContent = 'ZIP 저장에 실패했습니다(' + (e2 && e2.message ? e2.message : '브라우저 저장 공간') + '). 다른 ZIP으로 다시 시도하세요.';
          return;
        }
        p.pkg = slug;
        p.url = 'apps/' + slug + '/';
        if (EDIT_ZIP.thumb) p.thumb = EDIT_ZIP.thumb;
        p.zipAt = new Date().toISOString();
      }
      commit((published ? '공개 저장' : '임시저장(비공개)') + (EDIT_ZIP ? ' · ZIP 교체' : '') + ' · ' + title);
    } else {
      var maxOrder = STORE.plays.reduce(function (m, x) { return Math.max(m, x.order || 0); }, 0);
      STORE.plays.forEach(function (x) { x.order = (x.order || 0) + 1; });
      var np = {
        slug: slug, title: title, sub: f.sub.value.trim(), cat: cat,
        desc: f.desc.value.trim() || '새로 등록된 플레이입니다.',
        tags: [[catLabel(cat), 't-mint'], ['NEW', 't-peach']],
        cap: title, url: url, thumb: EDIT_THUMB || '',
        tint: tint.tint, accent: tint.accent, cta1: tint.cta1, cta2: tint.cta2,
        art: '<span class="art" aria-hidden="true" style="display:grid;place-items:center;background:linear-gradient(150deg,' + tint.tint + ',' + tint.accent + '22);font:900 30px/1 sans-serif;color:' + tint.accent + '">NEW</span>',
        published: published, pinned: false, order: 1,
        showCount: cat === 'special' ? !!f.showCount.checked : false
      };
      if (EDIT_ZIP) {
        np.pkg = slug;
        np.url = 'apps/' + slug + '/';
        np.zipAt = new Date().toISOString();
        if (EDIT_ZIP.thumb) {
          np.thumb = EDIT_ZIP.thumb;
          np.art = '<img src="' + EDIT_ZIP.thumb + '" alt="' + esc(title) + ' 썸네일" loading="lazy">';
        }
      }
      if (cat === 'special') {
        np.license = {
          status: f.licStatus.value || 'proposal',
          expires: f.licExpires.value || '',
          partner: f.licPartner.value.trim() || '반반 제안'
        };
      }
      STORE.plays.push(np);
      renumber(orderedAll());
      commit((published ? '새 플레이 등록 · 공개' : '새 플레이 등록 · 임시저장') + ' · ' + title);
    }
    renderPlays(); renderSpecial(); renderPkgs();
    closePlayModal();
    var row = $('#playRows .prow[data-slug="' + slug + '"]');
    if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('#pmSaveDraft').addEventListener('click', function () { submitPlay('draft'); });
  $('#pmSavePublish').addEventListener('click', function () { submitPlay('publish'); });
  playForm.addEventListener('submit', function (e) { e.preventDefault(); submitPlay('draft'); });

  /* ══════════ 플레이 삭제 ══════════ */
  document.addEventListener('click', function (e) {
    var d = e.target.closest && e.target.closest('[data-delplay]');
    if (!d) return;
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 삭제할 수 없습니다'); return; }
    var slug = d.getAttribute('data-delplay');
    var p = findPlay(slug);
    if (!p) return;
    if (!confirm('"' + p.title + '" 플레이를 목록에서 삭제할까요?\n삭제해도 [최근 변경 기록]에서 되돌릴 수 있습니다.')) return;
    snapshot('플레이 삭제 · ' + p.title);
    STORE.plays = STORE.plays.filter(function (x) { return x.slug !== slug; });
    commit('플레이 삭제됨 · 필요하면 [최근 변경 기록]에서 롤백하세요');
    renderPlays(); renderSpecial();
  });
  $('#openFront').addEventListener('click', function () { window.open('index.html', '_blank', 'noopener'); });

  /* ══════════ 이전 버전 롤백 (특정 플레이) ══════════ */
  var RB_SLUG = null;
  function openRollback(slug) {
    RB_SLUG = slug;
    var p = findPlay(slug);
    var cur = p ? JSON.stringify(p) : null;
    var snaps = readSnaps().filter(function (s) {
      var t = (s.plays || []).filter(function (x) { return x.slug === slug; })[0];
      if (!t) return !!cur;               /* 지금은 없고 예전에 있던 경우(복구 가능) */
      return JSON.stringify(t) !== cur;
    });
    $('#rbTitle').textContent = (p ? p.title : slug) + ' · 이전 버전으로 롤백';
    $('#rbDesc').textContent = p
      ? '이 플레이만 되돌립니다. 지금 상태도 자동으로 저장되니, 되돌린 뒤 다시 복구할 수 있습니다.'
      : '지금 목록에 없는 플레이입니다. 예전 기록에서 되살릴 수 있습니다.';
    $('#rbList').innerHTML = snaps.map(function (s) {
      var t = (s.plays || []).filter(function (x) { return x.slug === slug; })[0];
      return '<div class="ver-item">' +
        '<span class="v-when">' + fmtWhen(s.at) + '</span>' +
        '<span class="v-lab">' + esc(s.label || '변경') + (t ? ' · 제목 "' + esc(t.title) + '"' : ' · 이 버전에는 없음') + '</span>' +
        '<button type="button" data-restore-play="' + esc(s.id) + '">' + (t ? '이 버전으로 복구' : '이 버전 상태로(삭제)') + '</button>' +
        '</div>';
    }).join('');
    $('#rbEmpty').hidden = snaps.length !== 0;
    rollbackModal.hidden = false;
  }
  var rollbackModal = $('#rollbackModal');
  $('#rbCancel').addEventListener('click', function () { rollbackModal.hidden = true; });
  rollbackModal.addEventListener('click', function (e) { if (e.target === rollbackModal) rollbackModal.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !rollbackModal.hidden) rollbackModal.hidden = true; });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rollback]');
    if (!b) return;
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 되돌릴 수 없습니다'); return; }
    openRollback(b.getAttribute('data-rollback'));
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-restore-all]');
    if (b) restoreAll(b.getAttribute('data-restore-all'));
    var pb = e.target.closest && e.target.closest('[data-restore-play]');
    if (!pb) return;
    if (ROLE === 'viewer') return;
    var snap = readSnaps().filter(function (s) { return s.id === pb.getAttribute('data-restore-play'); })[0];
    if (!snap) return;
    var target = (snap.plays || []).filter(function (x) { return x.slug === RB_SLUG; })[0];
    if (!confirm((target ? '"' + target.title + '" 플레이를 ' : '이 플레이를 삭제한 상태로 ') + fmtWhen(snap.at) + ' 버전으로 되돌릴까요?')) return;
    snapshot('플레이 복구 전 · ' + RB_SLUG, true);
    if (target) {
      var i = -1;
      for (var k = 0; k < STORE.plays.length; k++) if (STORE.plays[k].slug === RB_SLUG) { i = k; break; }
      if (i >= 0) STORE.plays[i] = clone(target); else STORE.plays.push(clone(target));
    } else {
      STORE.plays = STORE.plays.filter(function (x) { return x.slug !== RB_SLUG; });
    }
    commit('이전 버전으로 복구 · ' + RB_SLUG);
    renderPlays(); renderSpecial();
    rollbackModal.hidden = true;
  });

  /* ══════════ 스페셜 컬렉션 탭 ══════════ */
  function renderSpecial() {
    var list = STORE.plays.filter(function (p) { return p.cat === 'special'; })
      .sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
    $('#specialRows').innerHTML = list.map(rowHTML).join('') ||
      '<p class="empty-note">스페셜 모델이 없습니다. 플레이 관리에서 카테고리를 스페셜로 바꾸거나 새로 등록하세요.</p>';
    $('#cntSpecial').textContent = list.length;
  }

  /* ══════════ ZIP · 패키지 (기존 기능 유지) ══════════ */
  /* ══════════ ZIP ══════════ */
  var crcTable = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = crcTable[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function u16(n) { return [n & 255, (n >>> 8) & 255]; }
  function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
  function makeZip(files) {
    var enc = new TextEncoder();
    var locals = [], centrals = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var lh = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      locals.push(new Uint8Array(lh), name, data);
      var ch = [].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset));
      centrals.push(new Uint8Array(ch), name);
      offset += 30 + name.length + data.length;
    });
    var cd = new Blob(centrals), cdSize = cd.size;
    var eocd = [].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0));
    return new Blob(locals.concat([cd, new Uint8Array(eocd)]), { type: 'application/zip' });
  }

  /* ══════════ 플레이별 ZIP 내려받기 (2026-12-07) ══════════
     · 기존 정적 플레이: assets/banban-app-files.js 의 파일 목록으로 apps/{slug}/ 전체를 fetch
     · 패키지 플레이: IndexedDB 에 저장한 원본 파일 묶음을 그대로 ZIP 으로
     · manifest.json·thumb.svg 가 없으면 플레이 정보로 최소 메타를 만들어 함께 넣는다(재업로드 호환) */
  var APP_FILES = window.BANBAN_APP_FILES || {};
  function canZipPlay(p) {
    if (!p) return false;
    if (p.pkg) return true;
    return !!(APP_FILES[p.slug] && APP_FILES[p.slug].length);
  }
  function playManifest(p) {
    return {
      slug: p.slug,
      title: p.title || p.slug,
      sub: p.sub || '',
      description: p.desc || '',
      category: p.cat || 'game',
      entry: 'index.html',
      thumbnail: 'thumb.svg',
      version: '1.0.0',
      source: 'banban-admin-zip',
      exportedAt: new Date().toISOString()
    };
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function splitTitle(s, n) {
    var a = String(s || '').trim().split(/\s+/), lines = [], cur = '';
    a.forEach(function (w) {
      if (cur && (cur + ' ' + w).length > n) { lines.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) lines.push(cur);
    if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')];
    return lines.slice(0, 2);
  }
  function thumbSvg(p) {
    var bg = p.tint || '#FBF1E2', fg = p.accent || '#B0813A';
    var lines = splitTitle(p.title || p.slug, 8);
    var sub = String(p.sub || catLabel(p.cat) || '').slice(0, 20);
    var tspans = lines.map(function (ln, i) {
      return '<tspan x="160" dy="' + (i === 0 ? 0 : 32) + '">' + xmlEsc(ln) + '</tspan>';
    }).join('');
    var y = lines.length > 1 ? 104 : 118;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240">' +
      '<rect width="320" height="240" fill="' + xmlEsc(bg) + '"/>' +
      '<circle cx="272" cy="46" r="34" fill="' + xmlEsc(fg) + '" opacity=".12"/>' +
      '<circle cx="44" cy="202" r="48" fill="' + xmlEsc(fg) + '" opacity=".08"/>' +
      '<text text-anchor="middle" font-family="-apple-system,Apple SD Gothic Neo,Malgun Gothic,sans-serif" font-size="27" font-weight="800" fill="' + xmlEsc(fg) + '" y="' + y + '">' + tspans + '</text>' +
      '<text x="160" y="' + (y + 40) + '" text-anchor="middle" font-family="-apple-system,Apple SD Gothic Neo,Malgun Gothic,sans-serif" font-size="13" font-weight="600" fill="' + xmlEsc(fg) + '" opacity=".75">' + xmlEsc(sub) + '</text>' +
      '<text x="160" y="224" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="2" fill="' + xmlEsc(fg) + '" opacity=".55">BANBAN</text>' +
      '</svg>';
  }
  function withZipMeta(files, p) {
    var enc = new TextEncoder();
    var names = files.map(function (f) { return f.name; });
    var out = files.slice();
    if (names.indexOf('manifest.json') < 0) {
      out.push({ name: 'manifest.json', data: enc.encode(JSON.stringify(playManifest(p), null, 2)) });
    }
    if (names.indexOf('thumb.svg') < 0) {
      out.push({ name: 'thumb.svg', data: enc.encode(thumbSvg(p)) });
    }
    return out;
  }
  function saveBlob(blob, filename) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  async function staticPlayFiles(p) {
    var list = APP_FILES[p.slug];
    if (!list || !list.length) throw new Error('앱 원본 폴더(apps/' + p.slug + '/)가 없습니다. 제안 시안으로만 등록된 플레이입니다.');
    var base = (p.url && /^apps\//.test(p.url)) ? p.url : ('apps/' + p.slug + '/');
    if (base.slice(-1) !== '/') base += '/';
    var out = [], bytes = 0;
    for (var i = 0; i < list.length; i++) {
      var path = list[i];
      var res = await fetch(base + path, { cache: 'no-store' });
      if (!res.ok) throw new Error(path + ' 파일을 읽지 못했습니다 (HTTP ' + res.status + '). assets/banban-app-files.js 목록을 다시 생성해 주세요.');
      var buf = new Uint8Array(await res.arrayBuffer());
      out.push({ name: path, data: buf });
      bytes += buf.length;
    }
    return { files: out, bytes: bytes };
  }
  async function pkgPlayFiles(p) {
    var stored = await idbGet('files:' + p.slug);
    if (stored && stored.length) {
      var files = stored.map(function (f) {
        return { name: f.name, data: f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data) };
      });
      var bytes = files.reduce(function (n, f) { return n + f.data.length; }, 0);
      return { files: files, bytes: bytes };
    }
    var html = await idbGet(p.slug);
    if (typeof html !== 'string' || !html) throw new Error('이 브라우저 저장소에 패키지 원본이 없습니다. ZIP을 다시 등록해 주세요.');
    return { files: [{ name: 'index.html', data: new TextEncoder().encode(html) }], bytes: html.length };
  }
  var ZIP_BUSY = {};
  async function downloadPlayZip(slug, btn) {
    var p = findPlay(slug);
    if (!p) return;
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 ZIP을 내려받을 수 없습니다'); return; }
    if (ZIP_BUSY[slug]) return;
    if (!canZipPlay(p)) {
      flashSave('이 플레이(' + p.title + ')는 앱 원본 없이 제안 시안으로만 등록되어 ZIP을 만들 수 없습니다');
      return;
    }
    ZIP_BUSY[slug] = true;
    var label = btn ? btn.textContent : 'ZIP';
    if (btn) { btn.disabled = true; btn.textContent = 'ZIP 준비…'; }
    try {
      var result = p.pkg ? await pkgPlayFiles(p) : await staticPlayFiles(p);
      var files = withZipMeta(result.files, p);
      var blob = makeZip(files);
      saveBlob(blob, slug + '.zip');
      flashSave(p.title + ' — ' + files.length + '개 파일 · ' + (blob.size / 1024).toFixed(0) + 'KB ZIP을 내려받았습니다');
    } catch (err) {
      flashSave('ZIP을 만들지 못했습니다: ' + err.message);
    } finally {
      ZIP_BUSY[slug] = false;
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zip]');
    if (!b) return;
    e.preventDefault();
    downloadPlayZip(b.getAttribute('data-zip'), b);
  });

  function parseZip(buf) {
    var dv = new DataView(buf), eocd = -1;
    var min = Math.max(0, buf.byteLength - 65558);
    for (var i = buf.byteLength - 22; i >= min; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('ZIP 형식이 아닙니다 (EOCD를 찾지 못했습니다).');
    var count = dv.getUint16(eocd + 10, true);
    var cdOff = dv.getUint32(eocd + 16, true);
    var p = cdOff, out = [];
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var usize = dv.getUint32(p + 24, true);
      var nlen = dv.getUint16(p + 28, true);
      var elen = dv.getUint16(p + 30, true);
      var clen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = new TextDecoder('utf-8').decode(new Uint8Array(buf, p + 46, nlen));
      out.push({ name: name, method: method, csize: csize, usize: usize, lho: lho });
      p += 46 + nlen + elen + clen;
    }
    return out;
  }
  async function extractEntry(buf, e) {
    var dv = new DataView(buf);
    var nlen = dv.getUint16(e.lho + 26, true);
    var elen = dv.getUint16(e.lho + 28, true);
    var start = e.lho + 30 + nlen + elen;
    var data = new Uint8Array(buf, start, e.csize);
    if (e.method === 0) return data;
    if (e.method === 8 && 'DecompressionStream' in window) {
      var ds = new DecompressionStream('deflate-raw');
      var stream = new Blob([data]).stream().pipeThrough(ds);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    throw new Error(e.name + ' — 지원하지 않는 압축 방식(' + e.method + ')');
  }

  /* ZIP 파서 — [+ 새 플레이]의 ZIP 자동 채움과 [수정] 모달의 'ZIP 파일로 내용 교체'가
     같은 규칙을 쓴다: 경로 유지(공통 최상위 폴더 1단계만 제거) · ../ 차단 · manifest.json·index.html 필수 · 20MB 이하 */
  async function parsePkgZip(file) {
    if (!file) throw new Error('파일을 선택하세요.');
    if (file.size > 20 * 1024 * 1024) throw new Error('20MB 이하 ZIP만 업로드할 수 있습니다.');
    var buf = await file.arrayBuffer();
    var entries = parseZip(buf);
    var datas = {}, rawNames = [], total = 0;
    /* ZIP 경로 유지 — 예전에는 폴더를 전부 지워 vendor/three.module.js 같은
       하위 파일이 index.html 참조와 어긋났습니다(2026-12-07 수정).
       공통 최상위 폴더(예: typopop/)가 하나뿐이면 그 한 단계만 벗겨 냅니다. */
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var raw = String(e.name || '').replace(/\\/g, '/');
      if (!raw || raw.slice(-1) === '/') continue;
      if (raw.indexOf('../') >= 0 || raw.charAt(0) === '/') throw new Error('ZIP 안에 상위 폴더로 나가는 경로가 있습니다: ' + raw);
      datas[raw] = await extractEntry(buf, e);
      total += datas[raw].length;
      rawNames.push(raw);
    }
    if (!rawNames.length) throw new Error('ZIP 안에 파일이 없습니다.');
    var roots = rawNames.map(function (n) { return n.split('/')[0]; });
    var commonRoot = rawNames.every(function (n) { return n.indexOf('/') > 0 && n.split('/')[0] === roots[0]; }) ? roots[0] + '/' : '';
    var files = {};
    rawNames.forEach(function (n) {
      var rel = commonRoot && n.indexOf(commonRoot) === 0 ? n.slice(commonRoot.length) : n;
      files[rel] = datas[n];
    });
    var names = Object.keys(files);
    var manRaw = files['manifest.json'];
    if (!manRaw) throw new Error('manifest.json 이 없습니다. ZIP 루트에 manifest.json · index.html 을 넣어 주세요.');
    var man;
    try { man = JSON.parse(new TextDecoder('utf-8').decode(manRaw)); }
    catch (err) { throw new Error('manifest.json 을 읽지 못했습니다 (JSON 형식 확인).'); }
    var idx = files['index.html'];
    if (!idx) throw new Error('index.html 이 없습니다. ZIP 루트에 manifest.json · index.html 을 넣어 주세요.');
    var thumbName = man.thumbnail || names.filter(function (n) { return /\.(svg|png|jpe?g|webp)$/i.test(n); })[0] || '';
    return {
      fileName: file.name || 'package.zip',
      size: file.size,
      names: names,
      total: total,
      files: names.map(function (n) { return { name: n, data: files[n] }; }),
      html: new TextDecoder('utf-8').decode(idx),
      htmlBytes: idx.length,
      thumbName: thumbName,
      thumbBytes: thumbName && files[thumbName] ? files[thumbName] : null,
      man: man
    };
  }

  /* 미리보기 문구 — 신규 등록 결과 박스와 [수정] 모달의 교체 확인 박스가 같은 형식을 쓴다 */
  function pkgSummaryHTML(pkg, withList) {
    return '<b>✅ ZIP 확인 완료</b><br>' +
      '<code>' + esc(pkg.fileName) + '</code> · 파일 <b>' + pkg.names.length + '개</b> · 압축 해제 <b>' + (pkg.total / 1024).toFixed(1) + 'KB</b>' +
      (pkg.size ? ' · ZIP ' + (pkg.size / 1024).toFixed(0) + 'KB' : '') + '<br>' +
      'manifest: <code>' + esc(pkg.man.title || '-') + '</code> / <code>' + esc(pkg.man.slug || '-') + '</code> / <code>' + esc(pkg.man.category || '-') + '</code><br>' +
      'index.html ' + (pkg.htmlBytes / 1024).toFixed(1) + 'KB' + (pkg.thumbName ? ' · 썸네일 <code>' + esc(pkg.thumbName) + '</code>' : ' · 썸네일 없음') +
      (withList === false ? '' : '<ul>' + pkg.names.slice(0, 8).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + (pkg.names.length > 8 ? '<li>외 ' + (pkg.names.length - 8) + '개</li>' : '') + '</ul>');
  }

  function toDataURL(u8, name) {
    return new Promise(function (res) {
      var type = /\.svg$/i.test(name) ? 'image/svg+xml' : ('image/' + name.split('.').pop().replace('jpg', 'jpeg'));
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { res(''); };
      fr.readAsDataURL(new Blob([u8], { type: type }));
    });
  }

  function demoFiles() {
    var enc = new TextEncoder();
    var thumbSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20204A"/><stop offset="1" stop-color="#5B3E86"/></linearGradient></defs><rect width="320" height="240" fill="url(#g)"/><g fill="#FFE9A8"><circle cx="60" cy="50" r="4"/><circle cx="250" cy="70" r="3"/><circle cx="180" cy="40" r="2.5"/><circle cx="90" cy="180" r="2"/><circle cx="270" cy="180" r="3.5"/></g><path d="M160 60l14 34 36 4-27 24 8 36-31-19-31 19 8-36-27-24 36-4z" fill="#FFD166"/><text x="160" y="215" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#fff">별똥별 잡기</text></svg>';
    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>별똥별 잡기 — 반반</title>' +
      '<style>html,body{height:100%;margin:0}body{background:radial-gradient(circle at 50% 30%,#252550,#101024 70%);color:#fff;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;user-select:none}' +
      'h1{font-size:24px;margin:0 0 6px}p{margin:0 0 18px;color:#B9B6D6;font-size:15px}' +
      '.score{font-size:52px;font-weight:900;color:#FFD166;line-height:1}' +
      '.star{position:absolute;font-size:38px;cursor:pointer;transition:transform .12s;filter:drop-shadow(0 0 12px rgba(255,209,102,.7))}' +
      '.star:active{transform:scale(.8)}' +
      'button{margin-top:22px;min-height:54px;padding:0 26px;border-radius:999px;border:0;background:#FFD166;color:#221C05;font-size:17px;font-weight:800;cursor:pointer}' +
      '.time{font-size:14px;color:#9C99BD;margin-top:10px}</style></head><body>' +
      '<h1>별똥별 잡기</h1><p>10초 동안 별을 최대한 많이 눌러 보세요.</p>' +
      '<div class="score" id="s">0</div><div class="time" id="t">10.0초</div>' +
      '<button id="b">시작하기</button>' +
      '<script>(function(){var s=0,run=false,left=10,timer=null;var S=document.getElementById("s"),T=document.getElementById("t"),B=document.getElementById("b");' +
      'function spawn(){var e=document.createElement("div");e.className="star";e.textContent="★";e.style.left=(8+Math.random()*78)+"%";e.style.top=(22+Math.random()*58)+"%";' +
      'e.addEventListener("click",function(){if(!run)return;s++;S.textContent=s;e.remove();spawn();});document.body.appendChild(e);}' +
      'B.addEventListener("click",function(){s=0;left=10;run=true;S.textContent=0;B.style.display="none";document.querySelectorAll(".star").forEach(function(x){x.remove()});spawn();' +
      'timer=setInterval(function(){left-=0.1;T.textContent=left.toFixed(1)+"초";if(left<=0){clearInterval(timer);run=false;document.querySelectorAll(".star").forEach(function(x){x.remove()});T.textContent="끝! "+s+"개 잡았어요";B.textContent="다시 하기";B.style.display="";}},100);});})();<\/script>' +
      '</body></html>';
    var man = JSON.stringify({
      slug: 'demo-star-catch', title: '별똥별 잡기', sub: '10초 순발력',
      description: '10초 동안 화면에 나타나는 별을 최대한 많이 누르는 순발력 미니게임. 설치 없이 바로 플레이.',
      category: 'game', entry: 'index.html', thumbnail: 'thumb.svg', version: '1.0.0'
    }, null, 2);
    return [
      { name: 'manifest.json', data: enc.encode(man) },
      { name: 'index.html', data: enc.encode(html) },
      { name: 'thumb.svg', data: enc.encode(thumbSvg) }
    ];
  }
  $('#demoZipBtn').addEventListener('click', async function () {
    /* 예전 '데모 ZIP 원클릭 등록' — 이제는 같은 통합 흐름으로 새 플레이 모달을 열어 ZIP을 물린다 */
    var blob = makeZip(demoFiles());
    var file = new File([blob], 'demo-star-catch.zip', { type: 'application/zip' });
    openCreate();
    await loadZipIntoModal(file);
    try { pmZipBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  });
  $('#demoZipDownload').addEventListener('click', function () {
    var blob = makeZip(demoFiles());
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'banban-demo-star-catch.zip';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });

  /* IndexedDB 패키지 저장 */
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('banban_v2_pkgs', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbPut(key, val) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(val, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function idbGet(key) {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('files', 'readonly');
        var req = tx.objectStore('files').get(key);
        req.onsuccess = function () { res(req.result); };
        req.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function idbDel(key) {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(key);
        tx.oncomplete = res; tx.onerror = res;
      });
    });
  }
  /* 패키지 보관함 목록 — 예전 패키지 탭에서 플레이 관리 맨 아래 <details> 로 옮겼다 */
  async function renderPkgs() {
    var pkgPlays = STORE.plays.filter(function (p) { return p.pkg; });
    if (!$('#pkgEmpty') || !$('#pkgList')) return;
    $('#pkgEmpty').hidden = pkgPlays.length !== 0;
    $('#pkgList').innerHTML = pkgPlays.map(function (p) {
      return '<div class="pkg-item"><div class="t">' + thumbHTML(p) + '</div><div class="sp"><div class="nm">' + esc(p.title) + '</div><div class="sub">' + esc(p.slug) + ' · ' + (p.published ? '공개' : '비공개') + ' · IndexedDB</div></div>' +
        '<button class="btn small zip" data-zip="' + esc(p.slug) + '" title="이 패키지 원본을 .zip 으로 내려받기">ZIP</button>' +
        '<button class="btn small danger" data-delpkg="' + esc(p.slug) + '">삭제</button></div>';
    }).join('') || '';
  }
  document.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-delpkg]');
    if (!b) return;
    var slug = b.getAttribute('data-delpkg');
    if (!confirm('이 패키지 플레이를 삭제할까요? [최근 변경 기록]에서 되돌릴 수 있습니다.')) return;
    snapshot('패키지 플레이 삭제 · ' + slug);
    STORE.plays = STORE.plays.filter(function (p) { return p.slug !== slug; });
    await idbDel(slug);
    await idbDel('files:' + slug);
    saveStore(STORE); renderPlays(); renderSpecial(); renderPkgs();
    flashSave('삭제됨');
  });

  /* ══════════ 배너 · 팝업 (다중 목록 · 등록 · 수정 · 삭제 · 순서 · 기간) ══════════
     · 데이터: STORE.promo.ribbons[] / popups[] (banban-data.js 의 BANBAN_PROMO 가 스키마·정규화 담당)
     · 프론트(index.html)는 이 목록에서 오늘 노출 조건을 만족하는 '가장 순서가 빠른 1개'만 보여 준다. */
  var PR = window.BANBAN_PROMO || null;
  var PDF = PR ? PR.def : {
    ribbon: { id: '', on: false, title: '', body: '', image: '', link: '', target: '_self', from: '', to: '', order: 1, updatedAt: 0, bg: '#17161B', color: '#FFF7EC' },
    popup: { id: '', on: false, title: '', body: '', image: '', link: '', target: '_self', from: '', to: '', order: 1, updatedAt: 0 }
  };
  /* 종류별 화면 요소 — ribbon(띠배너) / popup(중앙 팝업) */
  var PK = {
    ribbon: {
      list: 'ribbons', one: '배너', modal: '#bnModal', form: '#bnForm', prev: '#bnImgPrev',
      file: '#bnFile', img: '#bnImage', err: '#bnErr', preview: '#bnPreview', modalTitle: '#bnModalTitle',
      box: '#bnList', empty: '#bnEmpty', count: '#bnCount', add: '#bnAdd'
    },
    popup: {
      list: 'popups', one: '팝업', modal: '#ppModal', form: '#ppForm', prev: '#ppImgPrev',
      file: '#ppFile', img: '#ppImage', err: '#ppErr', preview: '#ppPreview', modalTitle: '#ppModalTitle',
      box: '#ppList', empty: '#ppEmpty', count: '#ppCount', add: '#ppAdd'
    }
  };
  var KINDS = ['ribbon', 'popup'];
  var pImg = { ribbon: '', popup: '' };
  var pEditing = { kind: 'ribbon', id: null };

  function promoData() {
    if (!STORE.promo || typeof STORE.promo !== 'object') STORE.promo = { version: 2, ribbons: [], popups: [] };
    var p = STORE.promo;
    /* 예전 단일 ribbon/popup 저장본이면 여기서 한 번 배열로 옮긴다. 이미 배열이면 그대로 쓴다(항목 참조 유지). */
    if (!Array.isArray(p.ribbons) || !Array.isArray(p.popups) || p.ribbon || p.popup) {
      STORE.promo = PR ? PR.normalize(p) : { version: 2, ribbons: Array.isArray(p.ribbons) ? p.ribbons : [], popups: Array.isArray(p.popups) ? p.popups : [] };
    }
    return STORE.promo;
  }
  function promoList(kind) {
    var arr = promoData()[PK[kind].list];
    return PR ? PR.sort(arr) : arr.slice().sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); });
  }
  function promoFind(kind, id) {
    var arr = promoData()[PK[kind].list];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }
  function promoNewKind(kind) { return PR ? PR.newId(kind) : (kind === 'ribbon' ? 'rb_' : 'pp_') + Date.now().toString(36); }
  function promoStatusOf(it) { return PR ? PR.status(it) : (it && it.on ? { key: 'live', label: '노출 중' } : { key: 'off', label: '꺼짐' }); }
  function promoPeriodText(it) {
    if (!it.from && !it.to) return '기간 제한 없음';
    return (it.from || '시작일 없음') + ' ~ ' + (it.to || '종료일 없음');
  }
  function imgPrev(box, src) {
    if (!box) return;
    box.innerHTML = src ? '<img src="' + esc(src) + '" alt="등록된 이미지 미리보기">' : '<span class="none">등록된 이미지가 없습니다.</span>';
  }
  function promoGuard() {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return false; }
    return true;
  }

  function promoRow(kind, it, i, n) {
    var st = promoStatusOf(it);
    var title = String(it.title || '').trim();
    return '<div class="pv-item' + (st.key === 'off' ? ' is-off' : '') + '" data-kind="' + kind + '" data-id="' + esc(it.id) + '">' +
      '<div class="pv-thumb' + (kind === 'popup' ? ' sq' : '') + '">' +
        (it.image ? '<img src="' + esc(it.image) + '" alt="">' : '<b>' + esc(title ? title.slice(0, 14) : '이미지 없음') + '</b>') +
      '</div>' +
      '<div class="pv-main">' +
        '<div class="pv-top"><span class="pv-badge ' + st.key + '">' + st.label + '</span>' +
          '<span class="pv-order">순서 ' + (i + 1) + '번째</span></div>' +
        '<div class="pv-title">' + esc(title || (kind === 'ribbon' ? '(문구 없음)' : '(제목 없음)')) + '</div>' +
        '<div class="pv-sub">' + esc(promoPeriodText(it)) + ' · ' + (it.link ? '링크 ' + (it.target === '_blank' ? '새 탭' : '같은 창') : '링크 없음') + '</div>' +
      '</div>' +
      '<div class="pv-acts">' +
        '<span class="pv-mv">' +
          '<button type="button" data-mv="up" aria-label="순서 위로" title="순서 위로"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" data-mv="down" aria-label="순서 아래로" title="순서 아래로"' + (i === n - 1 ? ' disabled' : '') + '>▼</button>' +
        '</span>' +
        '<button type="button" class="tgl" data-on aria-pressed="' + (it.on === true) + '">' + (it.on ? '노출 ON' : '노출 OFF') + '</button>' +
        '<button type="button" class="btn small" data-edit>수정</button>' +
        '<button type="button" class="btn small danger" data-del>삭제</button>' +
      '</div>' +
    '</div>';
  }
  function paintPromoList(kind) {
    var cfg = PK[kind], arr = promoList(kind);
    var box = $(cfg.box), empty = $(cfg.empty), cnt = $(cfg.count);
    if (cnt) cnt.textContent = arr.length;
    if (empty) empty.hidden = arr.length !== 0;
    if (box) box.innerHTML = arr.map(function (it, i) { return promoRow(kind, it, i, arr.length); }).join('');
  }
  /* 탭을 열거나 저장할 때 두 목록을 함께 다시 그린다 */
  function paintPromo() {
    paintPromoList('ribbon');
    paintPromoList('popup');
  }

  /* ── 등록/수정 모달 ── */
  function paintPromoPreview(kind) {
    var cfg = PK[kind], form = $(cfg.form), box = $(cfg.preview);
    if (!form || !box) return;
    var title = String(form.elements.title.value || '');
    var body = form.elements.body ? String(form.elements.body.value || '') : '';
    if (kind === 'ribbon') {
      box.style.background = form.elements.bg.value || '#17161B';
      box.style.color = form.elements.color.value || '#FFF7EC';
      box.style.borderStyle = 'solid';
      box.innerHTML = (pImg.ribbon ? '<img src="' + esc(pImg.ribbon) + '" alt="" style="max-height:90px;object-fit:contain">' : '') +
        (title ? '<div style="padding:2px 0">' + esc(title) + '</div>' : (pImg.ribbon ? '' : '띠배너 문구를 입력하면 여기에 보입니다.'));
    } else {
      box.style.background = '';
      box.style.color = '';
      box.style.borderStyle = '';
      box.style.textAlign = 'left';
      box.innerHTML = (pImg.popup ? '<img src="' + esc(pImg.popup) + '" alt="" style="max-height:130px;object-fit:contain;margin:0 auto 8px;display:block;border-radius:8px">' : '') +
        (title ? '<b style="display:block;font-size:16px;color:#17161B">' + esc(title) + '</b>' : '') +
        (body ? '<div style="margin-top:6px;font-weight:600">' + esc(body).replace(/\n/g, '<br>') + '</div>' : '') +
        (!pImg.popup && !title && !body ? '팝업 제목을 입력하면 여기에 보입니다.' : '');
    }
  }
  function openPromoModal(kind, id) {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 변경할 수 없습니다'); return; }
    var cfg = PK[kind], form = $(cfg.form), modal = $(cfg.modal);
    if (!form || !modal) return;
    var it = id ? promoFind(kind, id) : null;
    var d = it || PDF[kind];
    pEditing = { kind: kind, id: it ? it.id : null };
    pImg[kind] = String(d.image || '');
    form.reset();
    form.elements.title.value = d.title || '';
    if (form.elements.body) form.elements.body.value = d.body || '';
    if (form.elements.link) form.elements.link.value = d.link || '';
    if (form.elements.target) form.elements.target.value = d.target === '_blank' ? '_blank' : '_self';
    if (form.elements.from) form.elements.from.value = d.from || '';
    if (form.elements.to) form.elements.to.value = d.to || '';
    if (form.elements.on) form.elements.on.checked = d.on === true;
    if (form.elements.bg) form.elements.bg.value = d.bg || '#17161B';
    if (form.elements.color) form.elements.color.value = d.color || '#FFF7EC';
    $(cfg.img).value = /^data:/.test(pImg[kind]) ? '' : pImg[kind];
    $(cfg.file).value = '';
    imgPrev($(cfg.prev), pImg[kind]);
    $(cfg.err).textContent = '';
    $(cfg.modalTitle).textContent = (kind === 'ribbon' ? '상단 띠배너' : '중앙 팝업') + (it ? ' 수정' : ' 등록');
    paintPromoPreview(kind);
    modal.hidden = false;
    try { form.elements.title.focus({ preventScroll: true }); } catch (e) {}
    /* 자동 포커스가 모달 내용을 아래로 스크롤시키면 제목이 가려지므로 항상 맨 위에서 연다 */
    requestAnimationFrame(function () {
      var card = modal.querySelector('.modal-card');
      if (card) card.scrollTop = 0;
    });
  }
  function closePromoModal(kind) {
    var cfg = PK[kind || pEditing.kind];
    if (!cfg) return;
    var m = $(cfg.modal);
    if (m) m.hidden = true;
  }
  function promoErr(kind, msg) {
    var el = $(PK[kind].err);
    if (el) el.textContent = msg || '';
  }
  function savePromo(kind, e) {
    if (e) e.preventDefault();
    if (!promoGuard()) return;
    var cfg = PK[kind], form = $(cfg.form);
    var title = String(form.elements.title.value || '').trim();
    var from = form.elements.from ? String(form.elements.from.value || '') : '';
    var to = form.elements.to ? String(form.elements.to.value || '') : '';
    var on = form.elements.on ? form.elements.on.checked === true : false;
    if (from && to && from > to) { promoErr(kind, '종료일이 시작일보다 빠릅니다. 기간을 다시 확인해 주세요.'); form.elements.to.focus(); return; }
    if (on && !title && !pImg[kind]) {
      promoErr(kind, (kind === 'ribbon' ? '문구나 이미지 중 하나' : '제목') + '는 있어야 노출할 수 있습니다.');
      form.elements.title.focus();
      return;
    }
    promoErr(kind, '');
    var arr = promoData()[cfg.list];
    var it = pEditing.id ? promoFind(kind, pEditing.id) : null;
    var isNew = !it;
    snapshot((kind === 'ribbon' ? '배너' : '팝업') + (isNew ? ' 등록 · ' : ' 수정 · ') + (title || '새 항목'), true);
    if (!it) {
      it = clone(PDF[kind]);
      it.id = promoNewKind(kind);
      it.order = arr.length + 1;
      it.updatedAt = Date.now();
      arr.push(it);
    }
    it.title = title;
    if (form.elements.body) it.body = String(form.elements.body.value || '').trim();
    it.image = pImg[kind] || '';
    if (form.elements.link) it.link = String(form.elements.link.value || '').trim();
    if (form.elements.target) it.target = form.elements.target.value === '_blank' ? '_blank' : '_self';
    if (form.elements.from) it.from = from;
    if (form.elements.to) it.to = to;
    if (form.elements.bg) it.bg = form.elements.bg.value || '#17161B';
    if (form.elements.color) it.color = form.elements.color.value || '#FFF7EC';
    it.on = on;
    it.updatedAt = Date.now();
    closePromoModal(kind);
    commit((kind === 'ribbon' ? '배너' : '팝업') + (isNew ? ' 등록 · 프론트에 반영' : ' 수정 · 프론트에 반영'));
    paintPromo();
  }

  function togglePromo(kind, id) {
    if (!promoGuard()) return;
    var it = promoFind(kind, id);
    if (!it) return;
    if (!it.on && !String(it.title || '').trim() && !it.image) {
      flashSave(PK[kind].one + ' 문구나 이미지를 먼저 등록하세요');
      openPromoModal(kind, id);
      return;
    }
    snapshot(PK[kind].one + ' ' + (it.on ? 'OFF' : 'ON') + ' · ' + (it.title || id), true);
    it.on = !it.on;
    it.updatedAt = Date.now();
    commit(it.on ? PK[kind].one + ' 노출 ON · 프론트에 반영' : PK[kind].one + ' 노출 OFF');
    paintPromo();
  }
  function movePromo(kind, id, dir) {
    if (!promoGuard()) return;
    var arr = promoList(kind);
    var i = -1;
    for (var k = 0; k < arr.length; k++) if (arr[k].id === id) { i = k; break; }
    var j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= arr.length) return;
    /* 순서 값을 1..n 으로 정리한 뒤 이웃과 맞바꾼다 */
    arr.forEach(function (it, n) { it.order = n + 1; });
    var a = arr[i], b = arr[j], tmp = a.order;
    a.order = b.order;
    b.order = tmp;
    a.updatedAt = b.updatedAt = Date.now();
    snapshot(PK[kind].one + ' 순서 변경 · ' + (a.title || a.id), true);
    commit(PK[kind].one + ' 노출 순서 변경');
    paintPromo();
  }
  function deletePromo(kind, id) {
    if (!promoGuard()) return;
    var it = promoFind(kind, id);
    if (!it) return;
    if (!confirm('[' + PK[kind].one + '] "' + (it.title || '(제목 없음)') + '"을(를) 삭제할까요?\n삭제 후 [최근 변경 기록]에서 되돌릴 수 있습니다.')) return;
    snapshot(PK[kind].one + ' 삭제 · ' + (it.title || id), true);
    var store = promoData();
    store[PK[kind].list] = store[PK[kind].list].filter(function (x) { return x.id !== id; });
    commit(PK[kind].one + ' 삭제');
    paintPromo();
  }

  /* 목록 클릭 위임 — 수정 / 삭제 / ON·OFF / 순서 */
  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-promo-add]');
    if (add) { openPromoModal(add.getAttribute('data-promo-add'), null); return; }
    var closeBtn = e.target.closest('[data-promo-close]');
    if (closeBtn) { closePromoModal(closeBtn.getAttribute('data-promo-close')); return; }
    var row = e.target.closest('.pv-item');
    if (!row) return;
    var kind = row.getAttribute('data-kind'), id = row.getAttribute('data-id');
    if (!PK[kind] || !id) return;
    if (e.target.closest('[data-edit]')) { openPromoModal(kind, id); return; }
    if (e.target.closest('[data-del]')) { deletePromo(kind, id); return; }
    if (e.target.closest('[data-on]')) { togglePromo(kind, id); return; }
    var mv = e.target.closest('[data-mv]');
    if (mv && !mv.disabled) movePromo(kind, id, mv.getAttribute('data-mv'));
  });

  /* 모달 입력 — 미리보기 갱신 + 이미지 파일 */
  KINDS.forEach(function (kind) {
    var cfg = PK[kind], form = $(cfg.form);
    if (!form) return;
    form.addEventListener('submit', function (e) { savePromo(kind, e); });
    ['title', 'body', 'bg', 'color'].forEach(function (k) {
      if (!form.elements[k]) return;
      form.elements[k].addEventListener('input', function () { paintPromoPreview(kind); });
    });
    $(cfg.img).addEventListener('input', function () {
      pImg[kind] = this.value.trim();
      imgPrev($(cfg.prev), pImg[kind]);
      paintPromoPreview(kind);
    });
    $(cfg.file).addEventListener('change', function () {
      var el = this, file = el.files && el.files[0];
      el.value = '';
      if (!file) return;
      if (!/^image\//.test(file.type)) { promoErr(kind, '이미지 파일만 올릴 수 있습니다.'); return; }
      if (file.size > 3 * 1024 * 1024) { promoErr(kind, '3MB 이하 이미지만 올릴 수 있습니다.'); return; }
      if (file.size > 500 * 1024) flashSave('500KB 이하를 권장합니다 · 지금 ' + Math.round(file.size / 1024) + 'KB');
      var fr = new FileReader();
      fr.onload = function () {
        pImg[kind] = String(fr.result || '');
        $(cfg.img).value = '';
        imgPrev($(cfg.prev), pImg[kind]);
        paintPromoPreview(kind);
        promoErr(kind, '');
      };
      fr.readAsDataURL(file);
    });
    var modal = $(cfg.modal);
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closePromoModal(kind); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    KINDS.forEach(function (kind) {
      var m = $(PK[kind].modal);
      if (m && !m.hidden) closePromoModal(kind);
    });
  });

  $('#promoOpenFront').addEventListener('click', function () { window.open('index.html', '_blank', 'noopener'); });

  /* ══════════ 관리자 계정 관리 (banban_admins + Supabase Auth) ══════════
     · 할 수 있는 것: 허용 계정·역할 조회, 역할 변경, 정지/해제, 권한 회수(=banban_admins 행 삭제)
     · 할 수 없는 것: 로그인 계정 새로 만들기·비밀번호 바꾸기 — publishable 키로는 auth.users 를 다룰 수 없다.
       → 계정은 Supabase 대시보드(Authentication → Users)에서 만들고, 여기서 이메일로 역할을 연결한다.
         (연결은 서버 함수 banban_link_admin 이 auth.users 에서 user_id 를 찾아 넣는다) */
  var ADMINS = [];
  var ADMINS_STATE = 'loading';   /* loading | ready | error */
  var ADMINS_ERR = '';

  function adminsClient() { return AUTH ? Promise.resolve(AUTH) : authClient(); }

  function loadAdmins() {
    ADMINS_STATE = 'loading';
    return adminsClient().then(function (client) {
      return client.from('banban_admins').select('user_id,email,name,role,status,created_at')
        .order('created_at', { ascending: true });
    }).then(function (res) {
      if (res && res.error) {
        var code = res.error.code || '';
        ADMINS_STATE = 'error';
        ADMINS_ERR = (code === '42P01' || code === 'PGRST205')
          ? 'banban_admins 테이블이 없습니다. Supabase SQL Editor에서 banban-v2-supabase-patch.sql을 먼저 실행해 주세요.'
          : (code === '42501' ? '계정 목록 조회 권한이 없습니다(RLS). 슈퍼 관리자 계정으로 로그인해 주세요.'
            : '계정 목록을 불러오지 못했습니다 · ' + (res.error.message || code));
        ADMINS = [];
        return ADMINS;
      }
      ADMINS = (res && Array.isArray(res.data)) ? res.data : [];
      ADMINS_STATE = 'ready';
      ADMINS_ERR = '';
      return ADMINS;
    }).catch(function (e) {
      ADMINS_STATE = 'error';
      ADMINS_ERR = (e && e.message) || '계정 목록을 불러오지 못했습니다.';
      ADMINS = [];
      return ADMINS;
    });
  }

  function roleOptions(cur) {
    return Object.keys(ROLES).map(function (k) {
      return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + ROLES[k].label + '</option>';
    }).join('');
  }

  function paintAdmins() {
    var body = $('#accBody');
    if (!body) return;
    var note = $('#accNote');
    if (note) {
      var t = ADMINS_STATE === 'error' ? ('⚠ ' + ADMINS_ERR)
        : (ADMINS_STATE === 'loading' ? '계정 목록을 불러오는 중…'
          : (ADMINS.length ? '' : '아직 연결된 관리자 계정이 없습니다. [+ 권한 부여]로 연결하세요.'));
      note.textContent = t;
      note.hidden = !t;
    }
    if (!ADMINS.length) {
      body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#8E9099;padding:22px 8px">'
        + (ADMINS_STATE === 'loading' ? '불러오는 중…' : '표시할 계정이 없습니다.') + '</td></tr>';
      return;
    }
    var canEdit = ROLE === 'super_admin';
    body.innerHTML = ADMINS.map(function (a) {
      var uid = esc(a.user_id);
      var mine = !!(ME && ME.user_id && a.user_id === ME.user_id);
      return '<tr data-uid="' + uid + '">' +
        '<td><span class="nm">' + esc(a.name || '(이름 없음)') + (mine ? ' <em style="font-style:normal;font-size:11px;color:#B0813A">나</em>' : '') + '</span></td>' +
        '<td><span class="mail">' + esc(a.email || '') + '</span></td>' +
        '<td>' + (canEdit
          ? '<select data-acc-role="' + uid + '" aria-label="권한 변경" style="padding:4px 6px;border:1px solid #DBD4C5;border-radius:8px;background:#fff;font-size:13px">' + roleOptions(a.role) + '</select>'
          : '<span class="acc-role ' + esc(a.role) + '">' + esc(ROLES[a.role] ? ROLES[a.role].label : a.role) + '</span>') +
        '</td>' +
        '<td><span class="acc-state ' + esc(a.status) + '">' + (a.status === 'active' ? '활성' : '정지') + '</span></td>' +
        '<td><div class="acc-act">' + (canEdit
          ? '<button type="button" data-acc-toggle="' + uid + '">' + (a.status === 'paused' ? '해제' : '정지') + '</button>' +
            '<button type="button" class="danger" data-acc-del="' + uid + '">권한 회수</button>'
          : '') + '</div></td></tr>';
    }).join('');
  }

  function renderAdmins() {
    if (ROLE !== 'super_admin' && ROLE !== 'editor' && ROLE !== 'viewer') return Promise.resolve();
    paintAdmins();
    return loadAdmins().then(function () { paintAdmins(); });
  }

  /* 계정 목록에서 한 행만 바꾼다(서버 RLS 가 슈퍼 관리자만 허용) */
  function patchAdmin(uid, patch, okMsg) {
    if (!AUTH) return Promise.resolve(false);
    return AUTH.from('banban_admins').update(patch).eq('user_id', uid).select('user_id').then(function (res) {
      if (res && res.error) {
        flashSave('변경하지 못했습니다 · ' + (res.error.message || res.error.code || ''));
        return false;
      }
      flashSave(okMsg || '변경했습니다');
      return renderAdmins().then(function () { return true; });
    }).catch(function (e) {
      flashSave('변경하지 못했습니다 · ' + ((e && e.message) || '네트워크'));
      return false;
    });
  }

  var accModal = $('#accModal'), accForm = $('#accForm'), accErr = $('#accErr');
  function openAccModal() {
    if (ROLE !== 'super_admin') { flashSave('관리자 계정 연결은 슈퍼 관리자만 가능합니다'); return; }
    accErr.textContent = '';
    accForm.reset();
    accForm.elements.role.value = 'editor';
    accModal.hidden = false;
    try { accForm.elements.name.focus(); } catch (e) {}
  }
  function closeAccModal() { accModal.hidden = true; }
  $('#accAddBtn').addEventListener('click', openAccModal);
  $('#accCancel').addEventListener('click', closeAccModal);
  accModal.addEventListener('click', function (e) { if (e.target === accModal) closeAccModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !accModal.hidden) closeAccModal(); });

  accForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (ROLE !== 'super_admin') { accErr.textContent = '슈퍼 관리자만 역할을 연결할 수 있습니다.'; return; }
    var name = accForm.elements.name.value.trim(), email = accForm.elements.email.value.trim(), role = accForm.elements.role.value;
    if (name.length < 2) { accErr.textContent = '이름을 2자 이상 적어 주세요.'; accForm.elements.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { accErr.textContent = '이메일 형식을 확인해 주세요.'; accForm.elements.email.focus(); return; }
    if (ADMINS.some(function (a) { return String(a.email || '').toLowerCase() === email.toLowerCase(); })) {
      accErr.textContent = '이미 연결된 이메일입니다. 아래 목록에서 역할을 바꿔 주세요.'; accForm.elements.email.focus(); return;
    }
    var btn = accForm.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = '연결 중…'; }
    accErr.textContent = '';
    adminsClient().then(function (client) {
      return client.rpc('banban_link_admin', { p_email: email, p_role: role, p_name: name });
    }).then(function (res) {
      if (res && res.error) {
        accErr.textContent = res.error.message || '연결하지 못했습니다.';
        return;
      }
      closeAccModal();
      flashSave(name + ' 님을 ' + ROLES[role].label + '(으)로 연결');
      return renderAdmins();
    }).catch(function (err) {
      accErr.textContent = (err && err.message) || '연결하지 못했습니다. 네트워크를 확인해 주세요.';
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = '역할 연결'; }
    });
  });

  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-acc-role]');
    if (!sel) return;
    if (ROLE !== 'super_admin') { flashSave('권한 변경은 슈퍼 관리자만 가능합니다'); return; }
    var uid = sel.getAttribute('data-acc-role');
    var role = sel.value;
    if (!ROLES[role]) return;
    patchAdmin(uid, { role: role, updated_at: new Date().toISOString() }, '권한을 ' + ROLES[role].label + '(으)로 변경');
  });

  document.addEventListener('click', function (e) {
    var del = e.target.closest && e.target.closest('[data-acc-del]');
    if (del) {
      if (ROLE !== 'super_admin') { flashSave('권한 회수는 슈퍼 관리자만 가능합니다'); return; }
      var uid = del.getAttribute('data-acc-del');
      var row = ADMINS.filter(function (a) { return a.user_id === uid; })[0];
      if (!row) return;
      if (ME && ME.user_id === uid) { flashSave('본인 계정의 권한은 회수할 수 없습니다'); return; }
      if (!confirm((row.name || row.email) + ' 님의 반반 관리자 권한을 회수할까요?\n(로그인 계정 자체는 Supabase Authentication 에 남아 있습니다)')) return;
      if (!AUTH) return;
      AUTH.from('banban_admins').delete().eq('user_id', uid).then(function (res) {
        if (res && res.error) { flashSave('회수하지 못했습니다 · ' + (res.error.message || '')); return; }
        flashSave('관리자 권한 회수');
        return renderAdmins();
      }).catch(function (err2) { flashSave('회수하지 못했습니다 · ' + ((err2 && err2.message) || '네트워크')); });
      return;
    }
    var tg = e.target.closest && e.target.closest('[data-acc-toggle]');
    if (tg) {
      if (ROLE !== 'super_admin') { flashSave('상태 변경은 슈퍼 관리자만 가능합니다'); return; }
      var uid2 = tg.getAttribute('data-acc-toggle');
      var b = ADMINS.filter(function (a) { return a.user_id === uid2; })[0];
      if (!b) return;
      if (ME && ME.user_id === uid2) { flashSave('본인 계정은 정지할 수 없습니다'); return; }
      var next = b.status === 'paused' ? 'active' : 'paused';
      patchAdmin(uid2, { status: next, updated_at: new Date().toISOString() }, next === 'paused' ? '계정 정지' : '계정 활성화');
    }
  });

  /* ══════════ 약관 · 개인정보처리방침 · FAQ ══════════ */
  var LDEF = window.BANBAN_LEGAL_DEFAULTS || { terms: '', privacy: '', faq: '', meta: {} };
  var LEGAL = (function () {
    var l = null;
    try { l = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null'); } catch (e) {}
    if (!l || typeof l !== 'object') l = { version: 1, updatedAt: 0, docs: {}, history: [] };
    if (!l.docs) l.docs = {};
    if (!Array.isArray(l.history)) l.history = [];
    return l;
  })();
  var LEGAL_DOC = 'terms';
  var LEGAL_META = { terms: '이용약관', privacy: '개인정보처리방침', faq: '자주 묻는 질문' };

  /* ── 약관·FAQ는 HTML 대신 '일반 글'로 쓰고 읽는다 ── */
  function stripTags(x) {
    return String(x || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function decodeEnt(s) {
    return String(s || '')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/g, "'").replace(/&#x27;/gi, "'");
  }
  /* 저장된 HTML → 사람이 읽는 일반 텍스트 (기존 HTML 데이터도 그대로 호환) */
  function htmlToText(html, doc) {
    var s = String(html || '');
    if (doc === 'faq') {
      s = s.replace(/<details[^>]*>([\s\S]*?)<\/details>/gi, function (m, inner) {
        var q = (inner.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) || [])[1] || '';
        var a = (inner.match(/<div[^>]*class="a"[^>]*>([\s\S]*?)<\/div>/i) || [])[1]
          || inner.replace(/<summary[\s\S]*?<\/summary>/i, '');
        return 'Q. ' + decodeEnt(stripTags(q)) + '\nA. ' + decodeEnt(stripTags(a)) + '\n\n';
      });
    }
    s = s.replace(/<br\s*\/?>/gi, '\n');
    s = s.replace(/<\/summary>/gi, '\n');
    s = s.replace(/<\/p>|<\/h[1-6]>|<\/li>|<\/div>|<\/details>/gi, '\n\n');
    s = s.replace(/<li[^>]*>/gi, '- ');
    s = s.replace(/<[^>]*>/g, '');
    s = decodeEnt(s);
    s = s.split('\n').map(function (l) { return l.replace(/[ \t]+$/g, ''); }).join('\n');
    s = s.replace(/\n{3,}/g, '\n\n').trim();
    return s;
  }
  /* 일반 텍스트 → 화면 서식(제목·문단·목록·FAQ 카드). HTML을 몰라도 쓰고 고칠 수 있다. */
  function textToHtml(text, doc) {
    var src = String(text || '').replace(/\r\n/g, '\n');
    var lines = src.split('\n');
    var out = [], para = [], list = [];
    var isFaq = doc === 'faq' || /(^|\n)\s*Q\s*[.:)]/.test(src);
    function flushPara() { if (para.length) { out.push('<p>' + esc(para.join(' ')) + '</p>'); para = []; } }
    function flushList() { if (list.length) { out.push('<ul>' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'); list = []; } }
    var i = 0;
    while (i < lines.length) {
      var line = lines[i].replace(/\s+$/, '').trim();
      if (!line) { flushPara(); flushList(); i++; continue; }

      var qm = line.match(/^Q\s*[.:)]\s*(.*)$/i);
      if (isFaq && qm) {
        flushPara(); flushList();
        var question = qm[1].trim(), ans = [];
        i++;
        while (i < lines.length) {
          var l2 = lines[i].trim();
          if (!l2) { if (ans.length) { i++; break; } i++; continue; }
          if (/^Q\s*[.:)]/i.test(l2)) break;
          var am = l2.match(/^A\s*[.:)]\s*(.*)$/i);
          if (am) { if (am[1]) ans.push(am[1].trim()); i++; continue; }
          ans.push(l2); i++;
        }
        if (question) {
          out.push('<details class="faq"' + (out.length === 0 ? ' open' : '') + '><summary>' + esc(question) +
            '</summary><div class="a"><p>' + esc(ans.join(' ') || '-') + '</p></div></details>');
        }
        continue;
      }

      if (/^[-·•*]\s+/.test(line)) { flushPara(); list.push(line.replace(/^[-·•*]\s+/, '')); i++; continue; }

      var isHead = /^(제\s*\d+\s*조|\[[^\]]{1,30}\])/.test(line)
        || (/^\d+[.)]\s+/.test(line) && line.length <= 44 && !/[.。]$/.test(line));
      if (isHead) { flushPara(); flushList(); out.push('<h3>' + esc(line) + '</h3>'); i++; continue; }

      flushList();
      para.push(line);
      i++;
    }
    flushPara(); flushList();
    return out.join('\n') || '<p>본문이 비어 있습니다.</p>';
  }
  function legalText(doc) {
    var d = LEGAL.docs[doc];
    if (d && typeof d.text === 'string') return d.text;
    return htmlToText((d && d.html) || LDEF[doc] || '', doc);
  }
  function legalHtml(doc) {
    var d = LEGAL.docs[doc];
    if (d && d.html) return d.html;
    if (d && typeof d.text === 'string') return textToHtml(d.text, doc);
    return LDEF[doc] || '';
  }
  function fmtDate(ts) {
    if (!ts) return '기본 문구';
    var d = new Date(ts);
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function paintLegalPreview() {
    var ed = $('#legalEditor');
    var v = String(ed.value || '').trim();
    $('#legalPreview').innerHTML = v ? textToHtml(v, LEGAL_DOC) : '<p style="color:#9A968C">본문이 비어 있습니다.</p>';
  }
  function renderLegal(resetEditor) {
    if (!$('#panel-legal')) return;
    $$('.legal-menu button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.legal === LEGAL_DOC));
    });
    $('#legalTitle').textContent = LEGAL_META[LEGAL_DOC];
    var meta = LEGAL.docs[LEGAL_DOC];
    $('#legalMeta').textContent = meta
      ? '마지막 저장: ' + fmtDate(meta.updatedAt) + ' · 저장하면 프론트에 바로 반영됩니다.'
      : '아직 고친 적이 없어 기본 문구를 보여 줍니다.';
    if (resetEditor || document.activeElement !== $('#legalEditor')) {
      $('#legalEditor').value = legalText(LEGAL_DOC);
      paintLegalPreview();
    }
    renderLegalVersions();
  }
  function renderLegalVersions() {
    var box = $('#legalVersions');
    if (!box) return;
    var list = (LEGAL.history || []).slice(0, 10);
    box.innerHTML = list.map(function (h, i) {
      return '<div class="legal-ver">' +
        '<span>' + fmtDate(h.at) + ' · ' + esc(LEGAL_META[h.doc] || h.doc) + '</span>' +
        '<span style="flex:1"></span>' +
        '<button type="button" data-legal-restore="' + i + '">이 버전으로 되돌리기</button>' +
        '</div>';
    }).join('');
    $('#legalVersEmpty').hidden = list.length !== 0;
  }
  function saveLegal() {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 저장할 수 없습니다'); return; }
    var text = String($('#legalEditor').value || '').trim();
    if (!text) { $('#legalMsg').textContent = '본문이 비어 있습니다.'; return; }
    var at = Date.now();
    var html = textToHtml(text, LEGAL_DOC);
    LEGAL.docs[LEGAL_DOC] = { text: text, html: html, updatedAt: at };
    LEGAL.updatedAt = at;
    LEGAL.history.unshift({ at: at, doc: LEGAL_DOC, text: text, html: html });
    LEGAL.history = LEGAL.history.slice(0, 10);
    try { localStorage.setItem(LEGAL_KEY, JSON.stringify(LEGAL)); } catch (e) {}
    if (SB) SB.push('legal:v1', LEGAL);
    broadcast('legal');
    $('#legalMsg').textContent = LEGAL_META[LEGAL_DOC] + ' 저장 완료 · terms/privacy/faq 페이지와 모달에 반영됩니다.';
    renderLegal(false);
    flashSave('약관·FAQ 저장 · 프론트에 반영');
  }
  $$('.legal-menu button').forEach(function (b) {
    b.addEventListener('click', function () { LEGAL_DOC = b.dataset.legal; $('#legalMsg').textContent = ''; renderLegal(true); });
  });
  $('#legalEditor').addEventListener('input', paintLegalPreview);
  $('#legalSave').addEventListener('click', saveLegal);
  $('#legalDefault').addEventListener('click', function () {
    if (!confirm(LEGAL_META[LEGAL_DOC] + ' 본문을 기본 문구로 되돌릴까요? (저장을 눌러야 반영됩니다)')) return;
    $('#legalEditor').value = htmlToText(LDEF[LEGAL_DOC] || '', LEGAL_DOC);
    paintLegalPreview();
    $('#legalMsg').textContent = '기본 문구를 불러왔습니다. [저장]을 눌러 적용하세요.';
  });
  $('#legalCopy').addEventListener('click', function () { copyText($('#legalEditor').value, '본문을 복사했습니다'); });
  $('#legalPreviewOpen').addEventListener('click', function () {
    window.open(LEGAL_DOC + '.html', '_blank', 'noopener');
  });
  $('#legalOpen').addEventListener('click', function () { window.open(LEGAL_DOC + '.html', '_blank', 'noopener'); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-legal-restore]');
    if (!b) return;
    if (ROLE === 'viewer') return;
    var h = LEGAL.history[parseInt(b.getAttribute('data-legal-restore'), 10)];
    if (!h) return;
    if (!confirm('이 버전(' + fmtDate(h.at) + ' · ' + (LEGAL_META[h.doc] || h.doc) + ')으로 되돌릴까요?')) return;
    LEGAL_DOC = h.doc;
    $('#legalEditor').value = (typeof h.text === 'string' ? h.text : htmlToText(h.html || '', h.doc));
    paintLegalPreview();
    renderLegal(true);
    $('#legalMsg').textContent = '되돌릴 본문을 불러왔습니다. [저장]을 눌러 확정하세요.';
  });

  /* ══════════ 통계 (Supabase banban_stats · 전 방문자 + localStorage 폴백) ══════════
     · 원본 행: public.banban_stats — event_type · slug · src · referrer · vid · path · how · created_at
     · 조회: RLS(banban_is_admin())를 통과한 로그인 계정이 기간별로 읽는다. 테이블이 없거나 실패하면 이 기기 기록으로 폴백한다.
     · 개인정보는 담지 않는다 — vid 는 익명 난수(v_...)뿐이고 IP·이름·연락처는 저장하지 않는다. */
  var STATS_RANGE = 7;          /* 0 = 전체 */
  var STATS_MAX = 20000;        /* 한 번에 읽는 최대 행 */
  var statsCache = { at: 0, ev: null, range: -1, source: 'local', note: '' };
  var statsLoading = null;

  function readStats() {
    var st = { events: [] };
    try {
      var raw = localStorage.getItem(STATS_KEY);
      if (raw) st = JSON.parse(raw);
    } catch (e) {}
    if (!st.events) st.events = [];
    return st;
  }
  function fmtTime(ts) {
    var d = new Date(ts);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function rangeStartTs() {
    if (!STATS_RANGE) return 0;
    var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (STATS_RANGE - 1));
    return d.getTime();
  }
  function localEvents() {
    var ev = (readStats().events || []).filter(function (e) { return e && typeof e.ts === 'number' && isFinite(e.ts); });
    var from = rangeStartTs();
    return from ? ev.filter(function (e) { return e.ts >= from; }) : ev;
  }
  function rowToEvent(r) {
    return {
      t: r.event_type, ts: Date.parse(r.created_at) || 0,
      slug: r.slug || '', src: r.src || '', vid: r.vid || '',
      ref: r.referrer || '', path: r.path || '', how: r.how || ''
    };
  }
  /* PostgREST 는 한 번에 1000행까지만 주므로 offset 으로 이어 읽는다 */
  function fetchRemoteEvents() {
    if (!AUTH || !SB || !SB.hasAuthToken || !SB.hasAuthToken()) return Promise.reject(new Error('로그인 세션이 없습니다'));
    var cols = 'event_type,slug,src,referrer,vid,path,how,created_at';
    var out = [], offset = 0, page = 1000;
    function next() {
      var q = AUTH.from('banban_stats').select(cols).order('created_at', { ascending: true }).range(offset, offset + page - 1);
      var from = rangeStartTs();
      if (from) q = q.gte('created_at', new Date(from).toISOString());
      return q.then(function (res) {
        if (res && res.error) throw res.error;
        var rows = (res && res.data) || [];
        rows.forEach(function (r) { out.push(rowToEvent(r)); });
        offset += rows.length;
        if (rows.length === page && out.length < STATS_MAX) return next();
        return out.slice(0, STATS_MAX);
      });
    }
    return next();
  }
  function loadEvents(force) {
    var fresh = statsCache.ev && statsCache.range === STATS_RANGE && (Date.now() - statsCache.at < 10000);
    if (!force && fresh) return Promise.resolve(statsCache);
    if (statsLoading) return statsLoading;
    statsLoading = fetchRemoteEvents().then(function (ev) {
      statsCache = { at: Date.now(), ev: ev, range: STATS_RANGE, source: 'cloud', note: '' };
      return statsCache;
    }).catch(function (e) {
      var code = (e && (e.code || e.message)) || '연결 실패';
      var note = (code === '42P01' || code === 'PGRST205') ? 'banban_stats 테이블이 없습니다 · SQL 패치 1회 실행 필요'
        : (code === '42501' || /permission denied/i.test(String(code)) ? '통계 조회 권한이 없습니다 · RLS 확인 필요'
          : '서버 통계를 불러오지 못했습니다 · ' + String(code).slice(0, 80));
      statsCache = { at: Date.now(), ev: localEvents(), range: STATS_RANGE, source: 'local', note: note };
      return statsCache;
    }).then(function (c) { statsLoading = null; return c; });
    return statsLoading;
  }

  function paintStats(ev, meta) {
    meta = meta || {};
    var rangeLabel = STATS_RANGE ? ('최근 ' + STATS_RANGE + '일') : '전체 기간';
    var srcLabel = meta.source === 'cloud' ? 'Supabase banban_stats · 전 방문자' : '이 기기 기록(localStorage)'; 
    var noteEl = $('#statsNote');
    if (noteEl) {
      noteEl.textContent = '기간 ' + rangeLabel + ' · ' + srcLabel + (meta.note ? ' · ⚠ ' + meta.note : '');
      noteEl.style.color = meta.note ? '#C0403A' : '';
    }
    var pv = ev.filter(function (e) { return e.t === 'view'; }).length;
    var uvSet = {}, clicks = 0, opens = 0, shares = 0;
    ev.forEach(function (e) {
      if (e.vid) uvSet[e.vid] = 1;
      if (e.t === 'play_click') clicks++;
      if (e.t === 'app_view') opens++;
      if (e.t === 'share') shares++;
    });
    $('#mPV').textContent = pv; $('#mUV').textContent = Object.keys(uvSet).length;
    $('#mClick').textContent = clicks; $('#mOpen').textContent = opens; $('#mShare').textContent = shares;

    var days = [], map = {};
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      var k = dayKey(d); map[k] = 0; days.push({ k: k, d: d });
    }
    ev.forEach(function (e) {
      if (e.t !== 'view') return;
      var k = dayKey(new Date(e.ts));
      if (map[k] != null) map[k]++;
    });
    var max = Math.max.apply(null, days.map(function (x) { return map[x.k]; }).concat([1]));
    $('#chart7').innerHTML = days.map(function (x) {
      var v = map[x.k], h = Math.round((v / max) * 120);
      return '<div class="bar-wrap"><span class="bar-val">' + (v || '') + '</span><div class="bar" style="height:' + Math.max(v ? 6 : 2, h) + 'px"></div><span class="bar-lab">' + (x.d.getMonth() + 1) + '/' + x.d.getDate() + '</span></div>';
    }).join('');
  /* chartNote: 기간·출처 안내 */
    $('#chartNote').textContent = pv
      ? ('기간 ' + rangeLabel + ' 합계 ' + pv + ' PV · 오늘 ' + map[dayKey(new Date())] + ' PV · ' + (meta.source === 'cloud' ? '전체 방문자(서버)' : '이 기기 기록'))
      : ('기간 ' + rangeLabel + '에 기록이 없습니다.' + (meta.source === 'cloud' ? '' : ' 프론트를 열면 여기에 쌓입니다.'));

    var bySlug = {};
    ev.forEach(function (e) {
      if (e.t !== 'play_click' && e.t !== 'app_view') return;
      var s = e.slug || '(기타)';
      bySlug[s] = bySlug[s] || { click: 0, open: 0 };
      if (e.t === 'play_click') bySlug[s].click++;
      else bySlug[s].open++;
    });
    var rows = Object.keys(bySlug).map(function (s) {
      var p = findPlay(s);
      return { slug: s, title: p ? p.title : s, click: bySlug[s].click, open: bySlug[s].open, total: bySlug[s].click + bySlug[s].open };
    }).sort(function (a, b) { return b.total - a.total; });
    var top = rows.length ? rows[0].total : 1;
    /* [2026-12-23] 인기 순위 10개 제한 해제(전체 표시) */
    $('#rankBody').innerHTML = rows.map(function (r, i) {
      return '<tr><td class="num" style="text-align:left;color:#A0A3AA">' + (i + 1) + '</td>' +
        '<td><div class="nm">' + esc(r.title) + '</div><div style="font-size:11.5px;color:#A0A3AA">' + esc(r.slug) + '</div></td>' +
        '<td class="barc"><div class="minibar"><i style="width:' + Math.round((r.total / top) * 100) + '%"></i></div></td>' +
        '<td class="num">' + r.click + '</td><td class="num">' + r.open + '</td></tr>';
    }).join('');
    $('#rankEmpty').hidden = rows.length !== 0;

    var src = {};
    ev.forEach(function (e) {
      if (e.t !== 'view') return;
      var s = e.src || 'direct';
      src[s] = (src[s] || 0) + 1;
    });
    var srcArr = Object.keys(src).map(function (k) { return { k: k, n: src[k] }; }).sort(function (a, b) { return b.n - a.n; });
    var total = srcArr.reduce(function (a, b) { return a + b.n; }, 0);
    var colors = ['#EE6A4B', '#7C63D8', '#2E8F6E', '#B0813A', '#3B69A6', '#C25E7E', '#8E9099'];
    if (!total) {
      $('#donut').style.background = '#F1EDE4';
      $('#donut').innerHTML = '<b>데이터 없음</b>';
      $('#legend').innerHTML = '';
      $('#srcRows').innerHTML = '';
    } else {
      var acc = 0, stops = [];
      srcArr.forEach(function (s, i) {
        var from = (acc / total) * 360, to = ((acc + s.n) / total) * 360;
        stops.push(colors[i % colors.length] + ' ' + from + 'deg ' + to + 'deg');
        acc += s.n;
      });
      $('#donut').style.background = 'conic-gradient(' + stops.join(',') + ')';
      $('#donut').innerHTML = '<b>유입 ' + total + '건</b>';
      $('#legend').innerHTML = srcArr.slice(0, 6).map(function (s, i) {
        return '<span><i style="background:' + colors[i % colors.length] + '"></i>' + esc(s.k) + ' ' + Math.round((s.n / total) * 100) + '%</span>';
      }).join('');
      $('#srcRows').innerHTML = srcArr.map(function (s) {
        return '<div class="src-row"><span class="nm">' + esc(s.k) + '</span><span class="mini"><i style="width:' + Math.round((s.n / total) * 100) + '%"></i></span><span class="pct">' + s.n + '</span></div>';
      }).join('');
    }

    var names = { view: '진입', play_click: '클릭', app_view: '플레이 열림', share: '공유', filter: '필터', special_click: '스페셜', more: '더보기' };
    var last = ev.slice(-12).reverse();
    $('#events').innerHTML = last.map(function (e) {
      return '<div class="ev"><span class="ty">' + (names[e.t] || e.t) + '</span><span>' + esc(e.slug || e.path || '') + (e.src ? ' · ' + esc(e.src) : '') + '</span><span class="tm">' + fmtTime(e.ts) + '</span></div>';
    }).join('');
    $('#eventsEmpty').hidden = last.length !== 0;
  }

  /* 화면에 그리기 = 조회 후 paint (서버 → 실패 시 이 기기) */
  function renderStats(force) {
    return loadEvents(force).then(function (c) { paintStats(c.ev, c); });
  }
  /* ══════════ 통계 엑셀(.xlsx) 내보내기 ══════════
     · 외부 CDN 없이 브라우저에서 실제 Excel 통합 문서를 만든다(assets/banban-xlsx.js).
     · 시트 8장: 요약 · 일자별 추이 · 시간대별 분포 · 플레이별 성과 · 일자별_플레이
                · 카테고리·필터 · 유입 경로 · 원본 이벤트 로그
     · 모든 역할(파트너 뷰어 포함)이 내려받을 수 있고, 개인정보는 담지 않는다
       (방문자ID는 익명 난수 v_… 뿐이다). */
  var EV_LABEL = { view: '진입', play_click: '클릭', app_view: '플레이 열림', share: '공유', filter: '필터', special_click: '스페셜', more: '더보기' };
  var PLAY_EV = { play_click: 1, app_view: 1, share: 1, special_click: 1 };
  function pad2(n) { return ('0' + n).slice(-2); }
  function fmtDT(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' +
      pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function rate(a, b) { return b ? Math.round((a / b) * 1000) / 10 : 0; }
  function sumVids(o) { return Object.keys(o || {}).length; }
  function head(list) { return list.map(function (t) { return { v: t, s: 2 }; }); }

  /* '반했어요' 누적은 Supabase(counts:v2)에만 있다 — 6초 안에 못 받아오면 0으로 두고 파일은 만든다. */
  function pullLikeCounts() {
    if (!SB || !SB.pull) return Promise.resolve({});
    var timer = new Promise(function (res) { setTimeout(function () { res(null); }, 6000); });
    var req = SB.pull('counts:v2').then(function (row) {
      var by = row && row.value && row.value.by;
      return (by && typeof by === 'object') ? by : {};
    }, function () { return {}; });
    return Promise.race([req, timer]).then(function (by) { return by || {}; });
  }

  /* 원본 이벤트 → 집계 한 번에 (events 를 주면 그 목록, 없으면 이 기기 기록) */
  function statsData(countsBy, events) {
    var ev = (events || localEvents()).filter(function (e) { return e && typeof e.ts === 'number' && isFinite(e.ts); })
      .slice().sort(function (a, b) { return a.ts - b.ts; });
    var hours = [], h;
    for (h = 0; h < 24; h++) hours.push({ pv: 0, click: 0, open: 0, share: 0 });
    var days = {}, srcs = {}, filters = {}, plays = {}, dayPlay = {};
    var tot = { pv: 0, clicks: 0, opens: 0, shares: 0, filters: 0, specials: 0, uvs: {} };
    ev.forEach(function (e) {
      var d = new Date(e.ts), k = dayKey(d), hh = d.getHours();
      var day = days[k] || (days[k] = { pv: 0, uv: {}, click: 0, open: 0, share: 0, special: 0 });
      if (e.vid) { tot.uvs[e.vid] = 1; day.uv[e.vid] = 1; }
      if (e.t === 'view') {
        tot.pv++; day.pv++; hours[hh].pv++;
        var s = e.src || 'direct';
        var sr = srcs[s] || (srcs[s] = { n: 0, vids: {} });
        sr.n++; if (e.vid) sr.vids[e.vid] = 1;
      } else if (e.t === 'play_click') { tot.clicks++; day.click++; hours[hh].click++; }
      else if (e.t === 'app_view') { tot.opens++; day.open++; hours[hh].open++; }
      else if (e.t === 'share') { tot.shares++; day.share++; hours[hh].share++; }
      else if (e.t === 'special_click') { tot.specials++; day.special++; }
      else if (e.t === 'filter') {
        tot.filters++;
        var fk = e.slug || '(값 없음)';
        filters[fk] = (filters[fk] || 0) + 1;
      }
      if (PLAY_EV[e.t]) {
        var sl = e.slug || '(기타)';
        var pr = plays[sl] || (plays[sl] = { click: 0, open: 0, share: 0, special: 0, ev: 0, vids: {} });
        pr.ev++;
        if (e.vid) pr.vids[e.vid] = 1;
        if (e.t === 'play_click') pr.click++;
        else if (e.t === 'app_view') pr.open++;
        else if (e.t === 'share') pr.share++;
        else pr.special++;
        var dk = k + '|' + sl;
        var dp = dayPlay[dk] || (dayPlay[dk] = { uv: {}, click: 0, open: 0, share: 0 });
        if (e.vid) dp.uv[e.vid] = 1;
        if (e.t === 'play_click') dp.click++;
        else if (e.t === 'app_view') dp.open++;
        else if (e.t === 'share') dp.share++;
      }
    });
    return { ev: ev, hours: hours, days: days, srcs: srcs, filters: filters, plays: plays, dayPlay: dayPlay, tot: tot, counts: countsBy || {} };
  }

  /* 등록된 모든 플레이(0건 포함) + 기록에만 있는 슬러그. 총 이벤트 내림차순. */
  function playStatRows(D) {
    var seen = {}, list = [], titleOf = {};
    function push(o) { list.push(o); titleOf[o.slug] = o.title; }
    STORE.plays.forEach(function (p) {
      var r = D.plays[p.slug] || { click: 0, open: 0, share: 0, special: 0, ev: 0, vids: {} };
      seen[p.slug] = 1;
      push({
        title: p.title || p.slug, slug: p.slug, cat: catLabel(p.cat),
        pub: p.published ? '공개' : '비공개', pin: p.pinned ? 'O' : '',
        uv: sumVids(r.vids), click: r.click, open: r.open, share: r.share,
        shareRate: rate(r.share, r.open), like: Math.max(0, Number(D.counts[p.slug]) || 0), ev: r.ev
      });
    });
    Object.keys(D.plays).forEach(function (sl) {
      if (seen[sl]) return;
      var r = D.plays[sl];
      push({
        title: (findPlay(sl) ? findPlay(sl).title : sl) + ' (등록되지 않은 플레이)', slug: sl, cat: '-',
        pub: '-', pin: '', uv: sumVids(r.vids), click: r.click, open: r.open, share: r.share,
        shareRate: rate(r.share, r.open), like: Math.max(0, Number(D.counts[sl]) || 0), ev: r.ev
      });
    });
    list.sort(function (a, b) {
      return (b.ev - a.ev) || (b.click - a.click) || String(a.title).localeCompare(String(b.title), 'ko');
    });
    return { list: list, titleOf: titleOf };
  }

  function sheetSummary(D, P) {
    var tot = D.tot, likeSum = 0, opens = 0, clickSum = 0, shareSum = 0;
    Object.keys(D.counts).forEach(function (k) { likeSum += Math.max(0, Number(D.counts[k]) || 0); });
    P.list.forEach(function (p) { opens += p.open; clickSum += p.click; shareSum += p.share; });
    var pub = STORE.plays.filter(function (p) { return p.published; }).length;
    var first = D.ev.length ? D.ev[0].ts : 0, last = D.ev.length ? D.ev[D.ev.length - 1].ts : 0;
    var rows = [
      head(['지표', '값', '비고']),
      ['기준일시', fmtDT(Date.now()), '파일을 내려받은 시각(한국 시간)'],
      ['데이터 수집 기간', D.ev.length ? fmtDT(first) + ' ~ ' + fmtDT(last) : '기록 없음', '조회 기간의 원본 이벤트 기준(Supabase banban_stats · 실패 시 이 기기 기록)'],
      ['출력 권한', (ROLES[ROLE] ? ROLES[ROLE].label : '-') + ' (' + (ROLE || '-') + ')', '어드민 로그인 계정 권한'],
      ['총 PV (페이지뷰)', tot.pv, '프론트 진입 합계'],
      ['순 방문 (UV)', sumVids(tot.uvs), '익명 방문자ID 기준 고유 방문'],
      ['플레이 클릭', tot.clicks, '카드 → 열기'],
      ['플레이 열림', tot.opens, '앱 페이지 실제 진입'],
      ['공유 횟수', tot.shares, '링크 복사 · 네이티브 공유'],
      ['필터 클릭', tot.filters, '프론트 카테고리 탭 클릭'],
      ['스페셜 클릭', tot.specials, '스페셜 컬렉션 카드 클릭'],
      ['클릭 전환율 (%)', { v: rate(tot.clicks, tot.pv), s: 3 }, '플레이 클릭 ÷ PV × 100'],
      ['공유율 (%)', { v: rate(tot.shares, tot.opens), s: 3 }, '공유 ÷ 플레이 열림 × 100'],
      ["총 '반했어요' 누적", likeSum, 'Supabase counts:v2 집계값 합계(연결 실패 시 0)'],
      ['기록된 총 이벤트 수', D.ev.length, '원본 이벤트 로그 기준(최대 3,000건 보관)'],
      ['등록 플레이 수', STORE.plays.length, '공개 ' + pub + ' · 비공개 ' + (STORE.plays.length - pub)],
      ['플레이 활동 합계', '클릭 ' + clickSum + ' · 열림 ' + opens + ' · 공유 ' + shareSum, '플레이별 성과 시트 합계']
    ];
    return { name: '요약', cols: [22, 34, 52], rows: rows };
  }

  function dayKeys(D, withLast7) {
    var keys = Object.keys(D.days);
    if (withLast7) {
      for (var i = 6; i >= 0; i--) {
        var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
        var k = dayKey(d);
        if (keys.indexOf(k) < 0) keys.push(k);
      }
    }
    keys.sort();
    return keys;
  }

  function sheetDaily(D) {
    var keys = dayKeys(D, true);
    var rows = [head(['날짜', 'PV', 'UV', '클릭', '열림', '공유', '스페셜 클릭'])];
    var sum = { pv: 0, click: 0, open: 0, share: 0, special: 0 };
    keys.forEach(function (k) {
      var d = D.days[k] || { pv: 0, uv: {}, click: 0, open: 0, share: 0, special: 0 };
      sum.pv += d.pv; sum.click += d.click; sum.open += d.open; sum.share += d.share; sum.special += d.special;
      rows.push([k, d.pv, sumVids(d.uv), d.click, d.open, d.share, d.special]);
    });
    rows.push([{ v: '합계', s: 5 }, { v: sum.pv, s: 5 }, { v: sumVids(D.tot.uvs), s: 5 },
      { v: sum.click, s: 5 }, { v: sum.open, s: 5 }, { v: sum.share, s: 5 }, { v: sum.special, s: 5 }]);
    return { name: '일자별 추이', cols: [14, 10, 10, 10, 10, 10, 13], rows: rows };
  }

  function sheetHourly(D) {
    var rows = [head(['시간대', 'PV', '클릭', '열림', '공유'])];
    for (var h = 0; h < 24; h++) {
      var x = D.hours[h];
      rows.push([pad2(h) + '시', x.pv, x.click, x.open, x.share]);
    }
    var sum = { pv: 0, click: 0, open: 0, share: 0 };
    D.hours.forEach(function (x) { sum.pv += x.pv; sum.click += x.click; sum.open += x.open; sum.share += x.share; });
    rows.push([{ v: '합계', s: 5 }, { v: sum.pv, s: 5 }, { v: sum.click, s: 5 }, { v: sum.open, s: 5 }, { v: sum.share, s: 5 }]);
    return { name: '시간대별 분포', cols: [12, 10, 10, 10, 10], rows: rows };
  }

  function sheetPlays(P) {
    var rows = [head(['순위', '플레이명', '슬러그', '카테고리', '공개상태', '상단고정',
      '순방문(UV)', '클릭수', '열림수', '공유수', '공유율(%)', '반했어요 누적', '총 이벤트'])];
    if (!P.list.length) {
      rows.push(['-', '(등록된 플레이가 없습니다)', '', '', '', '', 0, 0, 0, 0, 0, 0, 0]);
    }
    P.list.forEach(function (p, i) {
      rows.push([i + 1, p.title, p.slug, p.cat, p.pub, p.pin,
        p.uv, p.click, p.open, p.share, { v: p.shareRate, s: 3 }, p.like, p.ev]);
    });
    return {
      name: '플레이별 성과',
      cols: [7, 30, 20, 12, 10, 10, 12, 10, 10, 10, 12, 14, 11],
      rows: rows
    };
  }

  function sheetDailyPlay(D, P) {
    var keys = dayKeys(D, true);
    var rows = [head(['날짜', '플레이명', '슬러그', '카테고리', 'UV', '클릭', '열림', '공유'])];
    var catOf = {};
    STORE.plays.forEach(function (p) { catOf[p.slug] = catLabel(p.cat); });
    var plays = P.list.slice().sort(function (a, b) {
      return String(a.title).localeCompare(String(b.title), 'ko');
    });
    keys.forEach(function (k) {
      plays.forEach(function (p) {
        var dp = D.dayPlay[k + '|' + p.slug] || { uv: {}, click: 0, open: 0, share: 0 };
        rows.push([k, p.title, p.slug, catOf[p.slug] || p.cat, sumVids(dp.uv), dp.click, dp.open, dp.share]);
      });
    });
    return { name: '일자별_플레이', cols: [13, 30, 20, 12, 8, 8, 8, 8], rows: rows };
  }

  function sheetCategory(D) {
    var cats = catList(), byKey = {};
    function rec(k) { return byKey[k] || (byKey[k] = { plays: 0, click: 0, open: 0, share: 0, like: 0 }); }
    STORE.plays.forEach(function (p) {
      var c = rec(p.cat || 'etc');
      c.plays++;
      var r = D.plays[p.slug];
      if (r) { c.click += r.click; c.open += r.open; c.share += r.share; }
      c.like += Math.max(0, Number(D.counts[p.slug]) || 0);
    });
    var rows = [head(['카테고리', '영문키', '플레이 수', '클릭', '열림', '공유', '공유율(%)', '반했어요 누적'])],
      sum = { plays: 0, click: 0, open: 0, share: 0, like: 0 };
    function line(label, key, c) {
      sum.plays += c.plays; sum.click += c.click; sum.open += c.open; sum.share += c.share; sum.like += c.like;
      rows.push([label, key, c.plays, c.click, c.open, c.share, { v: rate(c.share, c.open), s: 3 }, c.like]);
    }
    cats.forEach(function (c) {
      line(c.label + (c.key === 'special' ? ' 컬렉션' : ''), c.key, rec(c.key));
    });
    Object.keys(byKey).forEach(function (k) {
      if (cats.some(function (c) { return c.key === k; })) return;
      line(k === 'etc' ? '기타(미분류)' : '기타 · ' + k, k, byKey[k]);
    });
    /* 등록된 플레이 목록에 없는 슬러그(지난 링크·외부 유입 등)의 활동도 합계에서 빠지지 않게 모은다 */
    var known = {};
    STORE.plays.forEach(function (p) { known[p.slug] = 1; });
    var etc = { plays: 0, click: 0, open: 0, share: 0, like: 0 };
    Object.keys(D.plays).forEach(function (sl) {
      if (known[sl]) return;
      etc.click += D.plays[sl].click;
      etc.open += D.plays[sl].open;
      etc.share += D.plays[sl].share;
      etc.like += Math.max(0, Number(D.counts[sl]) || 0);
    });
    if (etc.click || etc.open || etc.share || etc.like) line('기타(등록되지 않은 플레이)', '-', etc);
    rows.push([{ v: '합계', s: 5 }, { v: '', s: 5 }, { v: sum.plays, s: 5 }, { v: sum.click, s: 5 },
      { v: sum.open, s: 5 }, { v: sum.share, s: 5 }, { v: rate(sum.share, sum.open), s: 5 }, { v: sum.like, s: 5 }]);

    rows.push([]);
    rows.push([{ v: '■ 프론트 필터 탭 클릭', s: 4 }]);
    rows.push(head(['필터(카테고리 키)', '클릭 수', '비중(%)']));
    var fk = Object.keys(D.filters).map(function (k) { return { k: k, n: D.filters[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var ft = fk.reduce(function (a, b) { return a + b.n; }, 0);
    if (!fk.length) rows.push(['(필터 클릭 기록 없음)', 0, { v: 0, s: 3 }]);
    fk.forEach(function (f) { rows.push([f.k, f.n, { v: rate(f.n, ft), s: 3 }]); });
    if (fk.length) rows.push([{ v: '합계', s: 5 }, { v: ft, s: 5 }, { v: 100, s: 5 }]);
    return { name: '카테고리·필터', cols: [22, 16, 10, 10, 10, 10, 12, 14], rows: rows };
  }

  function sheetSource(D) {
    var list = Object.keys(D.srcs).map(function (k) {
      return { k: k, n: D.srcs[k].n, uv: sumVids(D.srcs[k].vids) };
    }).sort(function (a, b) { return b.n - a.n; });
    var total = list.reduce(function (a, b) { return a + b.n; }, 0);
    var rows = [head(['유입원 / 담당자 (?ref=)', '건수(PV)', 'UV', '비중(%)'])];
    if (!list.length) rows.push(['(기록 없음)', 0, 0, { v: 0, s: 3 }]);
    list.forEach(function (s) {
      var label = /^ref:/.test(s.k) ? s.k.replace(/^ref:/, '') + ' (?ref= 담당자)' : s.k;
      rows.push([label, s.n, s.uv, { v: rate(s.n, total), s: 3 }]);
    });
    if (list.length) {
      rows.push([{ v: '합계', s: 5 }, { v: total, s: 5 }, { v: sumVids(D.tot.uvs), s: 5 }, { v: 100, s: 5 }]);
    }
    return { name: '유입 경로', cols: [34, 12, 10, 12], rows: rows };
  }

  function sheetEvents(D, P) {
    var rows = [head(['일시', '이벤트 유형', '이벤트 코드', '플레이명', '슬러그', '유입원', '메타(공유방식 · 경로 · 리퍼러)', '익명 방문자ID'])];
    var last = D.ev.slice(-500).reverse();
    if (!last.length) rows.push(['(기록 없음)', '', '', '', '', '', '', '']);
    last.forEach(function (e) {
      var title = e.slug ? (P.titleOf[e.slug] || (findPlay(e.slug) ? findPlay(e.slug).title : '')) : '';
      var meta = [];
      if (e.how) meta.push('공유방식=' + e.how);
      if (e.path) meta.push('경로=' + e.path);
      if (e.ref) meta.push('리퍼러=' + e.ref);
      rows.push([
        fmtDT(e.ts), EV_LABEL[e.t] || e.t, e.t || '',
        title || (e.t === 'filter' ? '필터:' + (e.slug || '') : ''),
        e.slug || '', e.src || '', meta.join(' · '), e.vid || ''
      ]);
    });
    return { name: '원본 이벤트 로그', cols: [20, 14, 14, 26, 18, 22, 46, 22], rows: rows };
  }

  function buildStatsSheets(countsBy, events) {
    var D = statsData(countsBy, events);
    var P = playStatRows(D);
    return [
      sheetSummary(D, P),
      sheetDaily(D),
      sheetHourly(D),
      sheetPlays(P),
      sheetDailyPlay(D, P),
      sheetCategory(D),
      sheetSource(D),
      sheetEvents(D, P)
    ];
  }

  function downloadStatsExcel() {
    var btn = $('#statsExcel');
    var label = btn ? btn.textContent : '';
    if (!window.BANBAN_XLSX) {
      flashSave('엑셀 생성기를 불러오지 못했습니다 · 새로고침(Ctrl+Shift+R) 후 다시 시도하세요');
      return Promise.resolve(false);
    }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 만드는 중…'; }
    return Promise.all([loadEvents(true), pullLikeCounts()]).then(function (arr) {
      var by = arr[1] || {};
      var d = new Date();
      var name = 'banban-stats-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.xlsx';
      try {
        window.BANBAN_XLSX.download(name, buildStatsSheets(by, arr[0] && arr[0].ev));
        flashSave('통계 엑셀(.xlsx) 파일을 내려받았습니다');
        return true;
      } catch (e) {
        flashSave('엑셀 파일을 만들지 못했습니다 · ' + (e && e.message ? e.message : '알 수 없는 오류'));
        return false;
      }
    }).then(function (ok) {
      if (btn) { btn.disabled = false; btn.textContent = label || '📥 엑셀 다운로드'; }
      return ok;
    });
  }
  var statsExcelBtn = $('#statsExcel');
  if (statsExcelBtn) statsExcelBtn.addEventListener('click', function () { downloadStatsExcel(); });

  $('#statsRefresh').addEventListener('click', function () { renderStats(true); });

  /* 기간 필터 — 서버 조회 범위를 바꾼다(오늘 1 · 7일 · 30일 · 전체) */
  $$('[data-srange]').forEach(function (b) {
    b.addEventListener('click', function () {
      STATS_RANGE = parseInt(b.getAttribute('data-srange'), 10) || 0;
      $$('[data-srange]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      statsCache = { at: 0, ev: null, range: -1, source: 'local', note: '' };
      renderStats(true);
    });
  });

  $('#statsReset').addEventListener('click', function () {
    if (ROLE === 'viewer') { flashSave('파트너 뷰어는 통계를 초기화할 수 없습니다'); return; }
    if (!confirm('이 브라우저에 쌓인 통계 기록을 지울까요?\n서버(banban_stats)에 쌓인 통계는 지워지지 않습니다 — 서버 기록은 Supabase SQL Editor에서 delete from public.banban_stats; 로 지웁니다.')) return;
    try { localStorage.removeItem(STATS_KEY); localStorage.removeItem('banban_v2_statq'); } catch (e) {}
    renderStats(true); flashSave('이 브라우저 기록을 지웠습니다');
  });
  setInterval(function () {
    if (!$('#panel-stats').hidden && document.visibilityState === 'visible') renderStats(false);
  }, 8000);
  try {
    var ch = new BroadcastChannel(CH_NAME);
    ch.onmessage = function (e) {
      if (!e.data) return;
      if (e.data.type === 'stats' && !$('#panel-stats').hidden) renderStats();
      if (e.data.type === 'store') {
        var raw = localStorage.getItem(STORE_KEY);
        if (raw) { try { STORE = JSON.parse(raw); } catch (err) {} }
        renderPlays(); renderSpecial(); renderPkgs();
        flashSave('다른 탭의 변경을 반영');
      }
      if (e.data.type === 'legal') {
        try { LEGAL = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null') || LEGAL; } catch (err) {}
        if (!$('#panel-legal').hidden) renderLegal(false);
      }
    };
  } catch (e) {}
  window.addEventListener('storage', function (e) {
    if (e.key === STORE_KEY) {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { try { STORE = JSON.parse(raw); } catch (err) {} }
      renderPlays(); renderSpecial(); renderPkgs();
    }
    if (e.key === STATS_KEY && !$('#panel-stats').hidden) renderStats();
  });

  /* ══════════ 설정 · Supabase ══════════ */
  /* 2026-12-11 — 테이블·RLS 구성은 패치 SQL 파일 하나로 통합했다(banban_kv · banban_stats · banban_admins).
     이 화면의 [SQL 복사]는 “적용 확인”용이며, 실제 생성은 패치 파일을 SQL Editor에서 1회 실행한다. */
  var SQL = [
    '-- 반반(BANBAN) V2 — Supabase 구성은 패치 파일로 통합되었습니다.',
    '-- Supabase Dashboard → SQL Editor 에서 banban-v2-supabase-patch.sql 을 1회 실행하세요.',
    '--   생성: banban_kv(운영 데이터) · banban_stats(방문 통계) · banban_admins(관리자 역할)',
    '--   정책: anon 은 통계 INSERT·counts:v2 만 / 어드민은 로그인(authenticated) 후 role 기준',
    '',
    '-- 적용 확인 (행 수 · 테이블 존재)',
    "select 'banban_kv' as 테이블, count(*) as 행 from public.banban_kv",
    "union all select 'banban_stats', count(*) from public.banban_stats",
    "union all select 'banban_admins', count(*) from public.banban_admins",
    "union all select '정책 수', count(*)::bigint from pg_policies where schemaname='public' and tablename like 'banban_%';"
  ].join('\n');
  if ($('#sbSql')) $('#sbSql').textContent = SQL;
  $('#sbSqlCopy').addEventListener('click', function () { copyText(SQL, '테이블 생성 SQL을 복사했습니다 · Supabase SQL Editor에 붙여넣고 Run'); });
  var sbBannerCopy = $('#sbBannerCopy');
  if (sbBannerCopy) sbBannerCopy.addEventListener('click', function () { copyText(SQL, '테이블 생성 SQL을 복사했습니다'); });
  var sbBannerGo = $('#sbBannerGo');
  if (sbBannerGo) sbBannerGo.addEventListener('click', function () { showTab('settings'); window.scrollTo({ top: 0, behavior: 'smooth' }); });

  function updateSbStatus() {
    var st = SB ? SB.status() : { mode: 'local', note: 'Supabase 스크립트 없음' };
    var txt = SB ? SB.label() : '로컬 저장 모드';
    var pill = $('#livePill'), lt = $('#liveText');
    if (lt) lt.textContent = txt;
    if (pill) {
      pill.className = 'sb-pill' + (st.mode === 'cloud' ? ' ok' : (st.table === 'missing' ? ' warn' : ''));
      pill.title = st.note || '';
    }
    if ($('#sbState')) $('#sbState').value = txt;
    var banner = $('#sbBanner');
    if (banner) banner.hidden = !(st.table === 'missing');
  }
  function adoptCloudStore(v) {
    if (!v || !Array.isArray(v.plays)) return;
    if ((v.updatedAt || 0) <= (STORE.updatedAt || 0)) return;
    STORE = clone(v);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(STORE)); } catch (e) {}
    renderPlays(); renderSpecial(); paintCounterSwitch(); paintPromo(); flashSave('다른 PC의 변경을 불러왔습니다');
  }
  function adoptCloudLegal(v) {
    if (!v || !v.docs) return;
    if (LEGAL && (v.updatedAt || 0) <= (LEGAL.updatedAt || 0)) return;
    LEGAL = clone(v);
    try { localStorage.setItem(LEGAL_KEY, JSON.stringify(LEGAL)); } catch (e) {}
    renderLegal(false);
  }
  if (SB) {
    SB.onStatus(updateSbStatus);
    SB.pull('store:v2').then(function (row) { if (row) adoptCloudStore(row.value); updateSbStatus(); });
    SB.subscribe('store:v2', function (row) { adoptCloudStore(row.value); });
    SB.pull('legal:v1').then(function (row) { if (row) adoptCloudLegal(row.value); });
    SB.subscribe('legal:v1', function (row) { adoptCloudLegal(row.value); });
  }
  updateSbStatus();

  $('#sbPull').addEventListener('click', function () {
    if (!SB) return;
    Promise.all([SB.pull('store:v2'), SB.pull('legal:v1')]).then(function (rows) {
      var got = 0;
      if (rows[0]) { adoptCloudStore(rows[0].value); got++; }
      if (rows[1]) { adoptCloudLegal(rows[1].value); got++; }
      flashSave(got ? 'Supabase에서 최신 내용을 불러왔습니다' : '불러올 내용이 없거나 연결할 수 없습니다');
      updateSbStatus();
    });
  });
  $('#sbPush').addEventListener('click', function () {
    if (!SB) return;
    SB.push('store:v2', STORE).then(function (ok1) {
      SB.push('legal:v1', LEGAL).then(function (ok2) {
        flashSave(ok1 || ok2 ? 'Supabase에 올렸습니다 · 다른 기기에 반영됩니다' : '올리지 못했습니다 · 테이블/연결 상태를 확인하세요');
        updateSbStatus();
      });
    });
  });
  var sbTestBtn = $('#sbTest');
  if (sbTestBtn) sbTestBtn.addEventListener('click', function () {
    var out = $('#sbDiag');
    if (!SB || !SB.diagnose) {
      if (out) out.textContent = '❌ Supabase 스크립트를 불러오지 못했습니다 · 새로고침(Ctrl+Shift+R) 후 다시 시도하세요';
      flashSave('Supabase 스크립트 없음 · 강력 새로고침 필요');
      return;
    }
    if (out) out.textContent = '연결 확인 중…';
    SB.diagnose().then(function (d) {
      var line = d.ok
        ? '✅ 연결 정상 · ' + d.message
        : '❌ 연결 실패 · 사유: ' + (d.detail || d.note || '알 수 없음') + ' · ' + (d.message || '');
      line += ' · 주소 ' + d.url;
      if (out) out.textContent = line;
      flashSave(d.ok ? 'Supabase 연결 정상 (' + d.ms + 'ms)' : 'Supabase 연결 실패 · 사유를 화면에 표시했습니다');
      updateSbStatus();
    });
  });

  /* 설정 */
  $('#exportBtn').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(STORE, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'banban-v2-store.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });
  $('#importFile').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var obj = JSON.parse(fr.result);
        if (!obj.plays || !Array.isArray(obj.plays)) throw new Error('plays 배열이 없습니다');
        snapshot('JSON 가져오기', true);
        STORE = obj; commit('가져오기 완료'); renderPlays(); renderSpecial(); renderPkgs();
      } catch (err) { alert('가져오기 실패: ' + err.message); }
    };
    fr.readAsText(f); e.target.value = '';
  });
  $('#resetStore').addEventListener('click', function () {
    if (!confirm('모든 플레이 설정을 기본값으로 되돌릴까요? 등록한 새 플레이는 사라지지만, [최근 변경 기록]에서 되돌릴 수 있습니다.')) return;
    snapshot('기본값 복원', true);
    STORE = defaultsStore(); commit('기본값 복원'); renderPlays(); renderSpecial(); renderPkgs();
  });
  function meta() {
    var d = new Date(STORE.updatedAt || Date.now());
    if ($('#storeMeta')) $('#storeMeta').textContent = '플레이 ' + STORE.plays.length + '개 · 마지막 저장 ' + d.toLocaleString('ko-KR');
  }

  /* ══════════ 모달 배경 스크롤 잠금 ══════════
     어떤 경로로 닫혀도(취소·배경 클릭·ESC·저장 후 자동 닫힘) 잠금이 남지 않도록
     각 모달의 hidden 속성만 지켜보고 판단한다. */
  (function modalScrollLock() {
    var mods = $$('.modal-back');
    function sync() {
      var any = mods.some(function (m) { return !m.hidden; });
      document.documentElement.classList.toggle('adm-lock', any);
    }
    if (window.MutationObserver) {
      var mo = new MutationObserver(sync);
      mods.forEach(function (m) { mo.observe(m, { attributes: true, attributeFilter: ['hidden'] }); });
    }
    sync();
    window.addEventListener('pageshow', function (e) { if (e.persisted) sync(); });
  })();

  /* ══════════ 시작 ══════════ */
  renderAll();
  try { renderPkgs(); } catch (e) {}
  showTab((location.hash || '#plays').slice(1));
  setInterval(meta, 10000);

  /* 저장된 Supabase 세션이 있으면 바로 열고, 없으면 로그인 화면 */
  (function boot() {
    $('#admRoot').hidden = true;
    gate.hidden = false;
    authClient().then(function (client) {
      return client.auth.getSession().then(function (res) {
        var session = res && res.data && res.data.session;
        if (!session || !session.user) {
          try { gateId.focus({ preventScroll: true }); } catch (e) {}
          return;
        }
        gateErr.textContent = '세션 확인 중…';
        gateBusy(true);
        return enterAs(client, session.user, session).then(function (role) {
          gateBusy(false); gateErr.textContent = '';
          unlock(role);
        });
      });
    }).catch(function (e) {
      gateBusy(false);
      gateErr.textContent = 'Supabase 인증을 시작하지 못했습니다 · ' + ((e && e.message) || '스크립트/네트워크를 확인해 주세요');
      try { gateId.focus({ preventScroll: true }); } catch (e2) {}
    });
  })();
})();
