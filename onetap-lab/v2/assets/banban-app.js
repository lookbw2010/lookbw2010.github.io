/* 반반(BANBAN) — 13개 플레이 공통 스크립트
   ① 광고 슬롯 제어 ② 유입 기록 ③ 공유(모바일=공유 시트 / PC=원클릭 링크 복사)
   ④ PC 독립 팝업창 안에서 푸터 링크 분기(메인 창으로 / 새 탭으로)
   의존성 없음. 각 플레이는 이 파일 하나만 불러오면 공통 동작이 붙습니다. */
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

  /* ── 3) 공유: 모바일은 OS 공유 시트, PC는 원클릭 클립보드 복사 ── */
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
    var title = o.title || document.title;
    if (MOBILE && navigator.share) {
      return navigator.share({ title: title, text: o.text || '', url: url })
        .then(function () { })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copy(url);
        });
    }
    return copy(url);
  }

  window.BANBAN = {
    root: ROOT,
    abs: abs,
    mobile: MOBILE,
    inPopup: IN_POPUP,
    slug: SLUG,
    appUrl: function (slug) { return abs('apps/' + (slug || SLUG) + '/'); },
    share: share,
    copy: copy,
    toast: toast
  };

  /* ── 4) 푸터 '이 플레이 공유' 버튼 ── */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bb-share]');
    if (!b) return;
    e.preventDefault();
    share({
      title: (document.title || '반반').replace(/\s*\|.*$/, '') + ' | 반반',
      text: '설치 없이 링크 하나로 즐기는 반반 인터랙티브 플레이',
      url: abs('apps/' + SLUG + '/')
    });
  });

  /* ── 5) PC 독립 팝업창 안에서의 링크 분기 ──
     팝업 안에서 메인 홈이 열려 갇히는 문제를 없앤다.
       · 반반 홈        → 메인 창(window.opener)으로 포커스 후 팝업 닫기
       · 섹션 이동(#services 등) → 메인 창을 그 위치로 이동하고 팝업 닫기
       · 정책/소개(#privacy·#terms·#about·#guide·#faq) → 새 탭에서 넓게 열기
     팝업이 아니면(휴대폰·직접 연 탭) 아무것도 가로채지 않는다. */
  var POLICY_HASH = { '#privacy': 1, '#terms': 1, '#about': 1, '#guide': 1, '#faq': 1 };

  function isHomeLink(url) {
    if (url.origin !== location.origin) return false;
    var p = url.pathname.replace(/\/+$/, '/');
    return /\/index\.html$/.test(p) || p === ROOT.replace(/\/+$/, '/') || p === '/';
  }

  if (IN_POPUP) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || a.target === '_blank') return;
      var url;
      try { url = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
      if (!isHomeLink(url)) return;
      // 반반 사이트의 홈/정책 페이지로 나가는 링크만 가로챈다.
      e.preventDefault();

      if (POLICY_HASH[url.hash]) {                     // 정책·소개 → 새 탭(넓은 화면)
        var w = window.open(url.href, '_blank', 'noopener');
        if (!w) location.href = url.href;
        return;
      }
      if (window.opener) {                             // 홈·섹션 → 메인 창으로
        try {
          if (url.hash && url.hash !== '#top') window.opener.location.href = url.href;
          window.opener.focus();
        } catch (err) { }
        setTimeout(function () { try { window.close(); } catch (err) { } }, 40);
        return;
      }
      window.open(url.href, '_blank', 'noopener');      // 팝업이 아니면 새 탭
    });
  }

  /* ── 6) 전체 화면형 앱은 오른쪽 '반반' 탭 → 안내 시트 ── */
  var isSheet = document.documentElement.getAttribute('data-bb-sheet') === '1' ||
    document.body.getAttribute('data-bb-sheet') === '1';
  var foot = document.getElementById('bbFoot');
  if (isSheet && foot) {
    document.body.classList.add('bb-sheet-mode');
    var tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'bb-tab';
    tab.setAttribute('aria-label', '반반 플레이 안내 열기');
    tab.innerHTML = '<i>✦</i>BANBAN';
    document.body.appendChild(tab);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'bb-sheet-close';
    close.setAttribute('aria-label', '반반 안내 닫기');
    close.textContent = '✕';
    document.body.appendChild(close);

    var open = function () {
      document.body.classList.add('bb-open');
      try { foot.querySelector('.bb-sheet-close, h2').focus({ preventScroll: true }); } catch (e) {}
    };
    var shut = function () {
      document.body.classList.remove('bb-open');
      try { tab.focus({ preventScroll: true }); } catch (e) {}
    };
    tab.addEventListener('click', open);
    close.addEventListener('click', shut);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('bb-open')) shut();
    });
  }

  /* ── 7) 반반 통계에 '플레이 열림' 기록 (같은 브라우저의 어드민 대시보드에 표시) ── */
  if (SLUG) {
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
      try {
        var ch = new BroadcastChannel('banban_v2_sync');
        ch.postMessage({ type: 'stats', at: Date.now() });
        ch.close();
      } catch (e) {}
    } catch (e) {}
  }
})();
