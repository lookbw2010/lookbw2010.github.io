/* 반반(BANBAN) — 플레이 공통 스크립트
   ① 광고 슬롯 제어 ② 유입 기록 ③ 공유(모든 기기 원클릭 링크 복사 + 토스트)
   ④ PC 독립 팝업창 안에서 푸터 링크 분기(부모 메인 창으로 / 일반 새 탭으로)
   ⑤ 비공개 미리보기(?preview=1) 안내 바
   의존성 없음. 각 플레이는 이 파일 하나만 불러오면 공통 동작이 붙습니다.
   [2026-12-23] 플레이 열림(app_view)·내부 공유(share) banban_stats 서버 전송 추가 */
(function () {
  'use strict';

  /* ── 0) 이 파일 위치로 사이트 루트를 계산한다.
     · 지금(정적 호스팅): https://<host>/onetap-lab/v2/
     · 도메인 연결 후     : https://banban.co.kr/            ← 코드 수정 없이 자동
     도메인을 코드로 고정하고 싶으면 banban-app.js보다 먼저
     window.BANBAN_SITE_ORIGIN = 'https://banban.co.kr'; 한 줄을 넣으면 됩니다. */
  var SELF = document.currentScript;
  function siteRoot() {
    var base;
    try { base = new URL('../', SELF && SELF.src ? SELF.src : location.href); }
    catch (e) { base = new URL('/', location.href); }
    var origin = String(window.BANBAN_SITE_ORIGIN || '').replace(/\/+$/, '');
    return (origin || base.origin) + base.pathname;
  }
  var ROOT = siteRoot();
  var ROOT_PATH = (function () { try { return new URL(ROOT).pathname; } catch (e) { return '/'; } })();
  function abs(rel) { try { return new URL(rel || '', ROOT).href; } catch (e) { return ROOT; } }

  var MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  /* PC에서 카드가 460×820 독립 팝업으로 열리면 window.name='banban_<slug>' */
  var IN_POPUP = !!window.opener || String(window.name || '').indexOf('banban_') === 0;

  var PATH = location.pathname;
  var m = PATH.match(/\/apps\/([^\/]+)\//);
  var SLUG = m ? m[1] : '';
  var qs = new URLSearchParams(location.search);

  /* ── 1) 광고 슬롯: 품스 모드(?mode=pumss)·제휴 유입(?ref=, utm_source=pumss)에서는 자동 숨김 ── */
  var hideAd = qs.get('mode') === 'pumss' ||
    qs.has('ref') ||
    qs.get('utm_source') === 'pumss' ||
    qs.get('ad') === 'off';
  var ad = document.getElementById('bbAd');
  if (ad && hideAd) { ad.hidden = true; ad.setAttribute('aria-hidden', 'true'); }

  /* ── 2) 토스트 ── */
  var tEl = null, tTimer = null;
  function toast(msg) {
    if (!tEl) {
      tEl = document.createElement('div');
      tEl.className = 'bb-note';
      tEl.setAttribute('role', 'status');
      tEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(tEl);
    }
    tEl.textContent = msg;
    tEl.classList.add('on');
    clearTimeout(tTimer);
    tTimer = setTimeout(function () { tEl.classList.remove('on'); }, 3200);
  }

  /* ── 3) 공유: 모바일·PC 구분 없이 원클릭 클립보드 복사 + 토스트 ── */
  function copy(text) {
    var done = function () {
      toast('링크가 복사되었습니다! 친구나 단톡방에 공유해보세요.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(done, function () { legacy(); });
    }
    return legacy();
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      if (ok) done(); else toast('주소창의 링크를 복사해 주세요.');
    }
  }
  function share(opts) {
    var o = opts || {};
    var url = o.url || location.href;
    /* 모바일·PC 구분 없이 OS 공유 시트 없이 즉시 링크를 복사하고 토스트로 안내한다. */
    return copy(url);
  }

  window.BANBAN = {
    root: ROOT,
    abs: abs,
    mobile: MOBILE,
    inPopup: IN_POPUP,
    slug: SLUG,
    appUrl: function (slug) { return abs('apps/' + (slug || SLUG) + '/'); },
    /* 공유·복사는 여기서 한 번만 세고 그대로 실행한다(각 플레이의 공유 버튼 공통) */
    share: function (o) { count('share'); return share(o); },
    copy: function (t) { count('share'); return copy(t); },
    count: count,
    toast: toast
  };

  /* ── 4) 푸터 '이 플레이 공유' 버튼 ── */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bb-share]');
    if (!b) return;
    e.preventDefault();
    count('share');
    share({
      title: (document.title || '반반').replace(/\s*\|.*$/, '') + ' | 반반',
      text: '설치 없이 링크 하나로 즐기는 반반 인터랙티브 플레이',
      /* 공유 링크에는 ?s=1 을 붙인다 — 받은 사람이 열면 '열람'으로 집계된다(cntSharedOpen) */
      url: abs('apps/' + SLUG + '/') + '?s=1'
    });
  });

  /* ── 5) PC 독립 팝업창 안에서의 링크 분기 ──
     Edge는 팝업 안에서 window.open(..., '_blank')을 다시 팝업으로 띄우는 경우가 있다.
     그래서 팝업에서는
       · 반반 사이트 안의 링크(홈 · 섹션 · 약관/개인정보/FAQ) → 부모 메인 창(window.opener)을
         그 주소로 이동 + 포커스하고 팝업은 닫는다.
       · 부모 창에 접근할 수 없을 때 → 팝업 옵션 없이 일반 새 탭(anchor target=_blank)으로 연다.
     팝업이 아니면(휴대폰 · 직접 연 탭) 아무것도 가로채지 않는다. */
  function isSiteLink(url) {
    if (url.origin !== location.origin) return false;
    var p = url.pathname;
    return p.indexOf(ROOT_PATH) === 0 || p === '/' || /^\/(index|terms|privacy|faq)\.html$/.test(p);
  }
  function openAsTab(url) {
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
  }

  if (IN_POPUP) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || a.target === '_blank' || a.hasAttribute('download')) return;
      var url;
      try { url = new URL(href, location.href); } catch (err) { return; }
      if (!isSiteLink(url)) return;
      e.preventDefault();

      if (window.opener && !window.opener.closed) {
        try {
          window.opener.location.href = url.href;
          window.opener.focus();
          setTimeout(function () { try { window.close(); } catch (err) { } }, 30);
          return;
        } catch (err) { /* 부모 창 접근 불가 → 아래 새 탭 */ }
      }
      openAsTab(url.href);
    });
  }

  /* ── 6) 비공개 미리보기 안내 바 ── */
  if (qs.get('preview')) {
    var metaRobots = document.createElement('meta');
    metaRobots.name = 'robots';
    metaRobots.content = 'noindex,nofollow';
    document.head.appendChild(metaRobots);
    var bar = document.createElement('div');
    bar.className = 'bb-preview-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="pb-lock" aria-hidden="true">🔒</span><span>비공개 미리보기 모드 <em>— 일반 방문자에게는 노출되지 않습니다</em></span>';
    (document.body || document.documentElement).insertBefore(bar, (document.body || document.documentElement).firstChild);
    document.documentElement.classList.add('bb-preview-on');
  }

  /* ── 7) '플레이 방법' 입구를 12개 플레이에서 통일 ──
     · 전체 화면 고정(overflow:hidden·position:fixed)이라 하단 푸터가 화면 밖에 있는 플레이
       (도미노·별빛·겉과 속·무한 줌인·고민 블랙홀)는 오른쪽 '? 플레이 방법' 탭이 항상 떠 있고,
       누르면 하단 #bbFoot(플레이 방법·자주 묻는 질문·반반 홈)을 전체 화면 시트로 연다.
     · 일반 플레이는 아래로 스크롤하면 같은 푸터가 그대로 보이므로(레이아웃 유지)
       본문을 가리지 않도록 탭을 띄우지 않는다. (스크롤로도 푸터에 닿지 않는 화면에서만 탭 표시) */
  var isSheet = document.documentElement.getAttribute('data-bb-sheet') === '1' ||
    document.body.getAttribute('data-bb-sheet') === '1';
  var foot = document.getElementById('bbFoot');
  if (foot) {
    if (isSheet) document.body.classList.add('bb-sheet-mode');

    var tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'bb-tab';
    tab.setAttribute('aria-controls', 'bbFoot');
    tab.setAttribute('aria-expanded', 'false');
    tab.setAttribute('aria-label', '플레이 방법 열기');
    tab.hidden = true;
    tab.innerHTML = '<i aria-hidden="true">?</i><span class="lbl">플레이 방법</span>';
    document.body.appendChild(tab);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'bb-sheet-close';
    close.setAttribute('aria-label', '플레이 방법 닫기');
    close.textContent = '✕';
    document.body.appendChild(close);

    /* 푸터 시트 좌상단 '반반 홈' — 시트를 열었을 때 바로 메인으로 돌아갈 수 있게 */
    var sheetHome = document.createElement('a');
    sheetHome.className = 'bb-sheet-home bb-home';
    sheetHome.href = abs('index.html');
    sheetHome.setAttribute('aria-label', '반반 홈으로 돌아가기');
    sheetHome.innerHTML = '<span class="arw" aria-hidden="true">←</span>반반 홈';
    document.body.appendChild(sheetHome);

    /* 푸터를 스크롤로 볼 수 있으면 탭을 띄우지 않는다 → 본문을 가리지 않음 */
    function needTab() {
      if (isSheet) return true;
      if (getComputedStyle(foot).display === 'none') return true;
      var de = document.documentElement;
      return (de.scrollHeight - window.innerHeight) <= 24;
    }
    function syncTab() {
      var need = needTab();
      tab.hidden = !need;
      if (!need && de_open()) shut(true);
    }
    function de_open() { return document.documentElement.classList.contains('bb-foot-open'); }
    window.addEventListener('resize', syncTab);
    window.addEventListener('orientationchange', syncTab);

    var footY = 0;
    var open = function () {
      /* 푸터가 흐름에서 빠지며 문서 높이가 줄어 스크롤이 튀지 않도록 위치를 기억했다가 되돌린다 */
      footY = window.scrollY || window.pageYOffset || 0;
      document.documentElement.classList.add('bb-foot-open');
      tab.setAttribute('aria-expanded', 'true');
      try { foot.scrollTop = 0; } catch (e) {}
      try { close.focus({ preventScroll: true }); } catch (e) {}
    };
    var shut = function (silent) {
      document.documentElement.classList.remove('bb-foot-open');
      tab.setAttribute('aria-expanded', 'false');
      requestAnimationFrame(function () {
        if (footY) { try { window.scrollTo(0, footY); } catch (e) {} }
        if (!silent) { try { tab.focus({ preventScroll: true }); } catch (e) {} }
      });
    };
    /* 폴더 순서 때문에 open/shut 참조를 함수 선언 이후에 쓴다 */
    syncTab();
    tab.addEventListener('click', open);
    close.addEventListener('click', function () { shut(); });
    document.addEventListener('keydown', function (e) {
      if (!document.documentElement.classList.contains('bb-foot-open')) return;
      if (e.key === 'Escape') { shut(); return; }
      if (e.key !== 'Tab') return;
      var f = foot.querySelectorAll('a[href],button,summary,details');
      var list = [close].concat(Array.prototype.slice.call(f));
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    /* 주소 끝에 #bbFoot 로 들어오면 바로 열어 준다 (푸터 '플레이 방법' 링크 공유 대비) */
    if ((location.hash || '').toLowerCase() === '#bbfoot') setTimeout(open, 60);
  }

  /* ── 7-2) 하단 '문의하기' 는 메일 앱을 강제로 열지 않고 문의 팝업을 띄운다.
     버튼은 `data-bb-contact`, 실제 연결은 assets/banban-contact.js 가 [data-bb-contact]·mailto 를 모두 받아 처리한다. ── */

  /* ── 8) iOS 사파리: body가 스크롤을 막고 있는데 내용이 화면보다 길면 세로 스크롤을 허용한다.
     (전체 화면형 플레이에서 아래쪽 버튼·결과가 잘려 '스크롤이 멈춘' 것처럼 보이는 문제 방지) ── */
  function allowVerticalScrollIfClipped() {
    try {
      var cs = getComputedStyle(document.body);
      var de = document.documentElement;
      if (cs.overflowY !== 'hidden') return;
      if (de.scrollHeight <= window.innerHeight + 8) return;
      /* body가 화면 높이에 맞춰진 전체화면 앱이면 body 안 세로 스크롤을 허용한다.
         반면 body가 내용 높이만큼 늘어난 페이지에 overflow-y:auto를 주면 body가 별도
         스크롤 컨테이너가 되어(overflow-x가 hidden이면 overflow-y는 auto로 계산됨)
         Chromium·Edge에서 마우스 휠이 window에 닿지 않고 오른쪽 스크롤바를 끌어야만
         움직이는 상태가 된다 → body 잠금을 풀고 문서 스크롤로 돌려준다. */
      var bodyFitsViewport = document.body.clientHeight <= window.innerHeight + 8;
      de.style.overflowY = 'auto';
      de.style.webkitOverflowScrolling = 'touch';
      if (bodyFitsViewport) {
        document.body.style.overflowY = 'auto';
        document.body.style.overscrollBehaviorY = 'none';
      } else {
        document.body.style.overflow = '';
        document.body.style.overflowX = '';
        document.body.style.overflowY = '';
        document.body.style.overscrollBehaviorY = '';
      }
    } catch (e) {}
  }
  setTimeout(allowVerticalScrollIfClipped, 350);
  window.addEventListener('load', function () { setTimeout(allowVerticalScrollIfClipped, 80); });

  /* ── 9) iOS 사파리: 스크롤 잠금이 남아 있으면 풀어 준다 (bfcache 복귀 대비) ── */
  var unlock = function () {
    document.documentElement.classList.remove('bb-scroll-lock');
    if (document.body && document.body.style.top) document.body.style.top = '';
  };
  window.addEventListener('pageshow', unlock);
  window.addEventListener('pagehide', unlock);

  /* ── 9-2) [2026-12-23] banban_stats 서버 전송 (열림 app_view · 내부 공유 share) ──
     · banban-app-core.js 의 stRow() 와 같은 행 구조로 banban_stats 에 한 행씩 INSERT 한다.
     · 상용(banban.co.kr·www.banban.co.kr)은 상용 DB, 그 외(lookbw2010.github.io·localhost 등)는 테스트 DB.
     · sb_publishable 키는 JWT가 아니므로 apikey 헤더만 보낸다(Authorization: Bearer 금지).
     · 실패해도 화면·콘솔에 영향을 주지 않고 조용히 무시한다. */
  var ST_IS_PROD = /(^|\.)banban\.co\.kr$/i.test(location.hostname);
  var ST_STATS_URL = (ST_IS_PROD
    ? 'https://mokzjdwfbsikxbgxmwlu.supabase.co'
    : 'https://dptvyzqpkgaepxnfmfwn.supabase.co') + '/rest/v1/banban_stats';
  var ST_STATS_KEY = ST_IS_PROD
    ? 'sb_publishable_G1GvfiYV1gru8g-wccRrPw_1pSgW2D2'
    : 'sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma';
  function statSrc() {
    return qs.get('utm_source') || (qs.get('ref') ? 'ref:' + qs.get('ref') : (document.referrer ? 'referrer' : 'direct'));
  }
  function statRefHost() {
    try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; }
  }
  function statVid() {
    var v = '';
    try { v = localStorage.getItem('banban_v2_vid') || ''; } catch (e) { }
    if (!v) {
      v = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      try { localStorage.setItem('banban_v2_vid', v); } catch (e) { }
    }
    return v;
  }
  function sendStat(eventType, extra) {
    try {
      if (!SLUG || qs.get('preview') || !window.fetch) return;
      var ex = extra || {};
      var row = {
        slug: String(SLUG).slice(0, 60),
        event_type: String(eventType).slice(0, 20),
        src: String(statSrc()).slice(0, 60),
        referrer: statRefHost().slice(0, 200),
        vid: String(statVid()).slice(0, 40),
        path: String(location.pathname).slice(0, 200),
        how: String(ex.how || '').slice(0, 16),
        created_at: new Date().toISOString()
      };
      fetch(ST_STATS_URL, {
        method: 'POST', cache: 'no-store', keepalive: true,
        headers: {
          'apikey': ST_STATS_KEY, 'Accept': 'application/json',
          'Content-Type': 'application/json', 'Prefer': 'return=minimal'
        },
        body: JSON.stringify([row])
      }).catch(function () { });
    } catch (e) { }
  }

  /* ── 10) 반반 통계에 '플레이 열림' 기록 (같은 브라우저의 어드민 대시보드에 표시) ── */
  if (SLUG && !qs.get('preview')) {
    try {
      var KEY = 'banban_v2_stats';
      var raw = localStorage.getItem(KEY);
      var st = raw ? JSON.parse(raw) : { v: 1, events: [], createdAt: Date.now() };
      if (!st.events) st.events = [];
      var vid = localStorage.getItem('banban_v2_vid');
      if (!vid) {
        vid = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('banban_v2_vid', vid);
      }
      st.events.push({
        t: 'app_view', ts: Date.now(), slug: SLUG, vid: vid,
        src: qs.get('utm_source') || (qs.get('ref') ? 'ref:' + qs.get('ref') : (document.referrer ? 'referrer' : 'direct'))
      });
      if (st.events.length > 3000) st.events = st.events.slice(-3000);
      localStorage.setItem(KEY, JSON.stringify(st));
      sendStat('app_view', { how: '' });
      try {
        var ch = new BroadcastChannel('banban_v2_sync');
        ch.postMessage({ type: 'stats', at: Date.now() });
        ch.close();
      } catch (e) {}
    } catch (e) {}
  }

  /* ── 11) '반했어요' 카운터 ───────────────────────────────────────────────
     · 결과 완성(done) · 공유(share) · 공유 링크로 결과 열람(view)을
       Supabase banban_kv 의 counts:v2 한 행에 모아 센다. (서버 비용 0원)
     · 이 파일은 숫자를 화면에 그리지 않는다. 표시는 메인 페이지(banban-app-core.js)만 한다.
     · 같은 세션에서 같은 이유로는 한 번만 올린다(새로고침 연타 폭증 방지).
     · 네트워크가 없으면 이 기기에 쌓아 두었다가 다음 방문에 합쳐 올린다. */
  var CNT_ROW = 'counts:v2';
  var CNT_PEND = 'banban_v2_count_pending';
  /* DB 자동 분기: 상용(banban.co.kr·www.banban.co.kr)은 상용 홈 DB, 그 외(lookbw2010.github.io·localhost 등)는 테스트 DB */
  var CNT_IS_PROD = /(^|\.)banban\.co\.kr$/i.test(location.hostname);
  var CNT_BASE = CNT_IS_PROD
    ? 'https://mokzjdwfbsikxbgxmwlu.supabase.co/rest/v1/banban_kv'
    : 'https://dptvyzqpkgaepxnfmfwn.supabase.co/rest/v1/banban_kv';
  var CNT_KEY = CNT_IS_PROD
    ? 'sb_publishable_G1GvfiYV1gru8g-wccRrPw_1pSgW2D2'
    : 'sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma';
  var cntFlushing = false, cntTimer = 0;

  function cntPendRead() {
    var out = {};
    try {
      var o = JSON.parse(localStorage.getItem(CNT_PEND) || 'null');
      if (o && typeof o === 'object') {
        Object.keys(o).forEach(function (k) {
          var n = Math.round(+o[k]);
          if (k && n > 0) out[k] = n;
        });
      }
    } catch (e) { }
    return out;
  }
  function cntPendWrite(o) {
    try {
      if (o && Object.keys(o).length) localStorage.setItem(CNT_PEND, JSON.stringify(o));
      else localStorage.removeItem(CNT_PEND);
    } catch (e) { }
  }
  function cntNorm(v) {
    var by = {}, total = 0;
    if (v && typeof v === 'object' && v.by && typeof v.by === 'object') {
      Object.keys(v.by).forEach(function (k) {
        var n = Math.round(+v.by[k]);
        if (n > 0) { by[k] = n; total += n; }
      });
    }
    return { v: 2, by: by, total: total };
  }
  function cntApi(qsStr, opts) {
    if (!window.fetch) return Promise.resolve(null);
    opts = opts || {};
    var ctrl = null, t = 0;
    try {
      if (window.AbortController) { ctrl = new AbortController(); opts.signal = ctrl.signal; }
    } catch (e) { ctrl = null; }
    if (ctrl) t = setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, 8000);
    opts.cache = 'no-store';
    opts.headers = opts.headers || {};
    /* sb_publishable 키는 JWT가 아니므로 apikey 헤더로만 보낸다(Authorization 금지) */
    if (!opts.headers.apikey) opts.headers.apikey = CNT_KEY;
    if (!opts.headers.Accept) opts.headers.Accept = 'application/json';
    return fetch(CNT_BASE + qsStr, opts).then(function (res) {
      return res.text().then(function (txt) {
        var body = null;
        try { body = txt ? JSON.parse(txt) : null; } catch (e) { body = null; }
        return { ok: !!res.ok, body: body };
      });
    }).catch(function () { return null; }).then(function (out) {
      if (t) clearTimeout(t);
      return out;
    });
  }
  function cntPull() {
    return cntApi('?select=value&key=eq.' + encodeURIComponent(CNT_ROW) + '&limit=1');
  }
  function cntPush(val) {
    return cntApi('?on_conflict=key', {
      method: 'POST',
      headers: {
        'apikey': CNT_KEY,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify([{ key: CNT_ROW, value: val, updated_at: new Date().toISOString() }])
    });
  }
  function cntSchedule(ms) {
    if (cntTimer) clearTimeout(cntTimer);
    cntTimer = setTimeout(function () { cntTimer = 0; cntFlush(); }, ms || 1200);
  }
  /* 이 기기에 쌓인 증가분을 서버 값에 더해 올린다. 다른 기기와 겹치면 한 번 더 확인해 메운다. */
  function cntFlush() {
    if (!SLUG) return;
    /* 이미 올리는 중이면 끝난 뒤 다시 시도한다(그냥 return 하면 그 증가분이 묶여 버린다) */
    if (cntFlushing) { cntSchedule(1200); return; }
    var pend = cntPendRead();
    var keys = Object.keys(pend);
    if (!keys.length) return;
    cntFlushing = true;
    cntPull().then(function (r) {
      /* 읽기에 실패하면(오프라인) 지금 올리지 않는다 — 남의 숫자를 덮어쓸 수 있기 때문 */
      if (!r || !r.ok) { cntFlushing = false; cntSchedule(20000); return; }
      var row = Array.isArray(r.body) ? r.body[0] : null;
      var base = cntNorm(row && row.value);
      var want = cntNorm(base);
      keys.forEach(function (k) { want.by[k] = (want.by[k] || 0) + pend[k]; });
      want.total = 0;
      Object.keys(want.by).forEach(function (k) { want.total += want.by[k]; });
      cntPush(want).then(function (w) {
        if (!w || !w.ok) { cntFlushing = false; cntSchedule(20000); return; }
        cntPull().then(function (r2) {
          var after = cntNorm(r2 && r2.ok && Array.isArray(r2.body) && r2.body[0] ? r2.body[0].value : null);
          var remain = {};
          keys.forEach(function (k) {
            if ((after.by[k] || 0) < (base.by[k] || 0) + pend[k]) remain[k] = pend[k];
          });
          cntPendWrite(remain);
          cntFlushing = false;
          /* 쌓여 있는 증가분(올리는 동안 들어온 것 포함)이 있으면 이어서 올린다 */
          if (Object.keys(cntPendRead()).length) cntSchedule(Object.keys(remain).length ? 5000 : 1000);
        });
      });
    }).catch(function () { cntFlushing = false; });
  }
  /* 같은 세션·같은 이유로는 한 번만 */
  function count(reason) {
    if (!SLUG || qs.get('preview')) return;
    var r = String(reason || 'done');
    var k = 'bbcnt:' + SLUG + ':' + r;
    try {
      if (sessionStorage.getItem(k) === '1') return;
      sessionStorage.setItem(k, '1');
    } catch (e) { }
    /* [2026-12-23] 내부 공유 클릭은 banban_stats 에도 share 1행을 남긴다(같은 세션 1회, 중복 가드 통과 시) */
    if (r === 'share') sendStat('share', { how: 'copy' });
    var p = cntPendRead();
    p[SLUG] = (p[SLUG] || 0) + 1;
    cntPendWrite(p);
    cntSchedule(1000);
  }
  /* 공유 링크로 결과를 열었는지 — 주소에 결과 값이 담겨 있으면 '열람'으로 센다 */
  function cntSharedOpen() {
    try {
      var h = location.hash || '';
      if (h.length > 2 && h.toLowerCase() !== '#bbfoot' && /^#(c=|m=|[A-Za-z0-9_-]{8,})/.test(h)) return true;
      var skip = {
        preview: 1, ref: 1, mode: 1, ad: 1, debug: 1,
        utm_source: 1, utm_medium: 1, utm_campaign: 1, fbclid: 1, gclid: 1
      };
      var found = false;
      qs.forEach(function (v, k) { if (!skip[k]) found = true; });
      return found;
    } catch (e) { return false; }
  }
  if (SLUG && !qs.get('preview')) {
    if (cntSharedOpen()) count('view');
    if (Object.keys(cntPendRead()).length) cntSchedule(1500);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Object.keys(cntPendRead()).length) cntFlush();
    });
    window.addEventListener('pagehide', function () {
      if (Object.keys(cntPendRead()).length) cntFlush();
    });
  }
})();
