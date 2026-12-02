/* 반반(BANBAN) — 플레이 공통 안내 · 광고 슬롯 제어 · 유입 기록 (의존성 없음) */
(function () {
  'use strict';

  var PATH = location.pathname;
  var m = PATH.match(/\/apps\/([^\/]+)\//);
  var SLUG = m ? m[1] : '';

  /* 1) 광고 슬롯: 품스 모드(?mode=pumss)나 제휴 유입(?ref=, utm_source=pumss)에서는 자동 숨김 */
  var qs = new URLSearchParams(location.search);
  var hideAd = qs.get('mode') === 'pumss' ||
    qs.has('ref') ||
    qs.get('utm_source') === 'pumss' ||
    qs.get('ad') === 'off';
  var ad = document.getElementById('bbAd');
  if (ad && hideAd) { ad.hidden = true; ad.setAttribute('aria-hidden', 'true'); }

  /* 2) 전체 화면형 앱은 오른쪽 '반반' 탭 → 안내 시트 */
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

  /* 3) 반반 통계에 '플레이 열림' 기록 (같은 브라우저의 어드민 대시보드에 표시) */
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
