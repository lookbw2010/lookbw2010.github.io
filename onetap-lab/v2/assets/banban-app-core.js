/* 반반(BANBAN) V2 — 프론트엔드 코어 (렌더링 · 추적 · 팝업 · 실시간 동기화) */
(function () {
  'use strict';

  var STORE_KEY = 'banban_v2_store';
  var STATS_KEY = 'banban_v2_stats';
  var CH_NAME = 'banban_v2_sync';
  var CAT = { game: '게임', letter: '편지·치유', life: '생활·유틸', b2b: 'B2B 쇼케이스' };

  /* ── 유틸 ── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ── 저장소 ── */
  function loadStore() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) {}
    var store = null;
    if (raw) { try { store = JSON.parse(raw); } catch (e) {} }
    if (!store || !Array.isArray(store.plays) || !store.plays.length) {
      store = clone(window.BANBAN_DEFAULTS);
      store.updatedAt = Date.now();
      saveStore(store, true);
      return store;
    }
    /* 새 기본 플레이가 추가된 경우 병합 */
    var have = {};
    store.plays.forEach(function (p) { have[p.slug] = true; });
    var added = false;
    (window.BANBAN_DEFAULTS.plays || []).forEach(function (p) {
      if (!have[p.slug]) { store.plays.push(clone(p)); added = true; }
    });
    if (added) { store.updatedAt = Date.now(); saveStore(store, true); }
    return store;
  }
  function saveStore(store, quiet) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
    if (!quiet) return;
  }

  var STORE = loadStore();
  var FILTER = 'all';

  /* ── 방문/유입 추적 ── */
  var qs = new URLSearchParams(location.search);
  function sourceLabel() {
    var utm = qs.get('utm_source');
    if (utm) return utm;
    var ref = qs.get('ref');
    if (ref) return 'ref:' + ref;
    if (qs.get('mode') === 'pumss') return 'pumss';
    var r = document.referrer;
    if (!r) return 'direct';
    try {
      var h = new URL(r).hostname;
      if (h === location.hostname) return 'internal';
      if (h.indexOf('pumss') >= 0) return 'pumss';
      if (h.indexOf('google') >= 0) return 'google';
      if (h.indexOf('naver') >= 0) return 'naver';
      if (h.indexOf('kakao') >= 0) return 'kakao';
      return h.replace(/^www\./, '');
    } catch (e) { return 'referrer'; }
  }
  function visitorId() {
    var vid = null;
    try { vid = localStorage.getItem('banban_v2_vid'); } catch (e) {}
    if (!vid) {
      vid = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      try { localStorage.setItem('banban_v2_vid', vid); } catch (e) {}
    }
    return vid;
  }
  function track(t, extra) {
    try {
      var st = { v: 1, events: [], createdAt: Date.now() };
      var raw = localStorage.getItem(STATS_KEY);
      if (raw) { try { st = JSON.parse(raw); } catch (e) {} }
      if (!st.events) st.events = [];
      var ev = { t: t, ts: Date.now(), vid: visitorId(), src: sourceLabel(), ref: document.referrer || '' };
      if (extra) { for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) ev[k] = extra[k]; }
      st.events.push(ev);
      if (st.events.length > 3000) st.events = st.events.slice(-3000);
      localStorage.setItem(STATS_KEY, JSON.stringify(st));
      try {
        var ch = new BroadcastChannel(CH_NAME);
        ch.postMessage({ type: 'stats', at: Date.now() });
        ch.close();
      } catch (e) {}
    } catch (e) {}
  }

  /* ── 카드 마크업 ── */
  function styleVars(p) {
    return '--tint:' + p.tint + ';--accent:' + p.accent + ';--cta1:' + p.cta1 + ';--cta2:' + p.cta2;
  }
  var ARROW = '<span class="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg></span>';
  var CAP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3l14 8-6.2 2.2L9 21z"/></svg>';
  var MCTA = '바로 열기 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function playCard(p) {
    var tags = (p.tags || []).map(function (t) {
      return '<span class="tag ' + esc(t[1]) + '">' + esc(t[0]) + '</span>';
    }).join('');
    var sub = p.sub ? '<span class="sub"> — ' + esc(p.sub) + '</span>' : '';
    var isB2B = p.cat === 'b2b';
    var href = p.url || '#';
    var open = isB2B
      ? 'data-b2b="' + esc(p.slug) + '"'
      : 'data-play="' + esc(p.slug) + '" data-url="' + esc(p.url) + '"';
    var visualOpen = isB2B ? '<button type="button" class="visual" ' + open + ' aria-label="' + esc(p.title) + ' 안내 보기">' : '<a class="visual" href="' + esc(href) + '" ' + open + ' aria-label="' + esc(p.title) + ' 바로 열기">';
    var visualClose = isB2B ? '</button>' : '</a>';
    var titleOpen = isB2B ? '<button type="button" ' + open + '>' : '<a href="' + esc(href) + '" ' + open + '>';
    var titleClose = isB2B ? '</button>' : '</a>';
    var lic = '';
    if (isB2B && p.license) {
      var L = { proposal: '제안 시안', contracted: '계약 진행', licensed: '라이선스 완료', expired: '라이선스 만료' };
      lic = '<div class="mini"><span class="lic-badge ' + esc(p.license.status) + '">' + esc(L[p.license.status] || p.license.status) + '</span>' +
        (p.license.expires ? '<span class="lic-date">~' + esc(p.license.expires) + '</span>' : '') + '</div>';
    }
    return '' +
      '<article class="card' + (isB2B ? ' card-b2b' : '') + '" data-cat="' + esc(p.cat) + '" data-slug="' + esc(p.slug) + '" style="' + styleVars(p) + '">' +
        visualOpen +
          p.art + ARROW +
          '<span class="cap">' + CAP + esc(p.cap || '') + '</span>' +
        visualClose +
        '<div class="card-body">' +
          '<span class="m-badge' + (isB2B ? ' special b2b' : '') + '">' + (isB2B ? 'B2B 쇼케이스' : (CAT[p.cat] || p.cat)) + '</span>' +
          '<h3>' + titleOpen + esc(p.title) + sub + titleClose + '</h3>' +
          '<p>' + esc(p.desc) + '</p>' +
          '<div class="tags">' + tags + '</div>' +
          lic +
          '<div class="card-foot"><button type="button" class="share-btn" data-share="' + esc(p.slug) + '" aria-label="' + esc(p.title) + ' 링크 공유">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>공유</button></div>' +
          (isB2B
            ? '<button type="button" class="m-cta" ' + open + '>안내 보기 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>'
            : '<a class="m-cta" href="' + esc(href) + '" ' + open + '>' + MCTA + '</a>') +
        '</div>' +
      '</article>';
  }

  function publishedList() {
    return STORE.plays.filter(function (p) { return p.published; });
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return (a.order || 99) - (b.order || 99);
    });
  }

  /* ── 렌더 ── */
  var grid = document.getElementById('grid');
  var empty = document.getElementById('empty');
  var countNote = document.getElementById('countNote');
  var scWrap = document.getElementById('b2bShowcase');
  var scGrid = document.getElementById('scGrid');
  var pillB2b = document.getElementById('pillB2b');

  function render() {
    var pub = publishedList();
    var publicPlays = sorted(pub.filter(function (p) { return p.cat !== 'b2b'; }));
    var b2bPub = pub.filter(function (p) { return p.cat === 'b2b'; });

    /* 상단 B2B 쇼케이스: 공개 + 상단 고정만 */
    var showcase = b2bPub.filter(function (p) { return p.pinned; });
    if (showcase.length) {
      scWrap.hidden = false;
      scGrid.innerHTML = showcase.map(playCard).join('');
    } else {
      scWrap.hidden = true;
      scGrid.innerHTML = '';
    }

    /* 필터 pill */
    if (pillB2b) pillB2b.hidden = b2bPub.length === 0;

    /* 그리드: 공개 플레이 + (B2B 중 고정되지 않은 것) */
    var list = publicPlays.concat(b2bPub.filter(function (p) { return !p.pinned; }));
    if (FILTER !== 'all') list = list.filter(function (p) { return p.cat === FILTER; });
    list = sorted(list);

    grid.innerHTML = list.map(playCard).join('');
    empty.hidden = list.length !== 0;

    var n = publicPlays.length;
    countNote.innerHTML = '지금 공개 <b>' + n + '</b>개 · 계속 추가 중';
    document.querySelectorAll('.pill').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === FILTER));
      if (b.getAttribute('data-cat') === 'all') b.textContent = '전체 ' + n;
    });
  }

  document.querySelectorAll('.pill').forEach(function (b) {
    b.addEventListener('click', function () {
      FILTER = b.getAttribute('data-cat');
      render();
      track('filter', { slug: FILTER });
    });
  });

  /* ── 클릭 위임: 플레이 열기 · B2B 안내 · 공유 ── */
  document.addEventListener('click', function (e) {
    var share = e.target.closest('[data-share]');
    if (share) {
      e.preventDefault();
      sharePlay(share.getAttribute('data-share'));
      return;
    }
    var b2b = e.target.closest('[data-b2b]');
    if (b2b) {
      e.preventDefault();
      var slug = b2b.getAttribute('data-b2b');
      track('b2b_click', { slug: slug });
      var p = findPlay(slug);
      openB2B(p);
      return;
    }
    var link = e.target.closest('[data-play]');
    if (link) {
      e.preventDefault();
      openPlay(link.getAttribute('data-play'), link.getAttribute('data-url'));
    }
  });

  function findPlay(slug) {
    for (var i = 0; i < STORE.plays.length; i++) if (STORE.plays[i].slug === slug) return STORE.plays[i];
    return null;
  }

  function openPlay(slug, url) {
    if (!url) return;
    var abs = new URL(url, location.href).href;
    track('play_click', { slug: slug });
    if (window.innerWidth >= 768) {
      var w = window.open(abs, 'banban_' + slug, 'width=460,height=820,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes');
      if (!w) showToast(slug, abs);
      else { try { w.focus(); } catch (e) {} }
    } else {
      location.href = abs;
    }
  }

  /* PC 팝업 차단 안내 */
  var toast = document.getElementById('toast');
  var toastMsg = document.getElementById('toastMsg');
  var toastLink = document.getElementById('toastLink');
  var toastX = document.getElementById('toastX');
  var toastTimer = null;
  function showToast(slug, abs) {
    var p = findPlay(slug);
    toastMsg.textContent = '팝업이 차단되었습니다. 아래 버튼으로 열어 주세요.';
    toastLink.href = abs;
    toastLink.textContent = (p ? p.title : '플레이') + ' 바로 열기';
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 12000);
  }
  if (toastX) toastX.addEventListener('click', function () { toast.hidden = true; });

  /* 공유 */
  function sharePlay(slug) {
    var p = findPlay(slug);
    if (!p) return;
    var url = new URL(p.url || 'index.html', location.href).href;
    track('share', { slug: slug, how: navigator.share ? 'native' : 'copy' });
    if (navigator.share) {
      navigator.share({ title: '반반 · ' + p.title, text: p.desc, url: url }).catch(function () {});
      return;
    }
    var done = function () { showMiniToast('링크를 복사했어요. 카톡·문자에 붙여 보세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { showMiniToast(url); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = url; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { showMiniToast(url); }
      document.body.removeChild(ta);
    }
  }
  function showMiniToast(msg) {
    toastMsg.textContent = msg;
    toastLink.href = '#';
    toastLink.textContent = '';
    toastLink.style.display = 'none';
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; toastLink.style.display = ''; }, 3500);
  }

  /* ── 모달 ── */
  var modal = document.getElementById('modal');
  var mTitle = document.getElementById('modalTitle');
  var mKicker = document.getElementById('modalKicker');
  var mBody = document.getElementById('modalBody');
  var mX = document.getElementById('modalX');
  var lastFocus = null;
  var META = {
    about: { k: 'BANBAN · 반반', t: '한 번 보면 반하고, 놀면 또 반하는' },
    guide: { k: '이용 안내', t: '이용 가이드' },
    faq: { k: '이용 안내', t: '자주 묻는 질문 (FAQ)' },
    privacy: { k: '정책', t: '개인정보처리방침' },
    terms: { k: '정책', t: '이용약관' },
    pumss: { k: 'PARTNERSHIP', t: '제휴 · 품스(PUMSS) 안내' },
    b2b: { k: 'B2B', t: '기업·브랜드 맞춤 제작' },
    quick: { k: '문의하기', t: '무엇을 도와드릴까요?' }
  };
  function openModal(key) {
    var tpl = document.getElementById('t-' + key);
    if (!tpl) return;
    var meta = META[key] || { k: '반반 BANBAN', t: '안내' };
    mTitle.textContent = meta.t;
    mKicker.textContent = meta.k;
    mBody.innerHTML = '';
    mBody.appendChild(tpl.content.cloneNode(true));
    mBody.scrollTop = 0;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeMenu();
    try { mX.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  mX.addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });
  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-open]');
    if (!opener) return;
    var key = opener.getAttribute('data-open');
    if (!key || key === 'none') return;
    if (opener.tagName === 'A' && (opener.getAttribute('href') || '').charAt(0) === '#') e.preventDefault();
    e.preventDefault();
    openModal(key);
  });
  document.getElementById('fab').addEventListener('click', function () { openModal('quick'); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-close-modal]')) return;
    closeModal();
    setTimeout(function () {
      var s = document.getElementById('services');
      if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  });

  /* B2B 상세 */
  function openB2B(p) {
    if (!p) return;
    var L = { proposal: '제안 시안', contracted: '계약 진행', licensed: '라이선스 완료', expired: '라이선스 만료' };
    var lic = p.license || {};
    mTitle.textContent = p.title;
    mKicker.textContent = 'B2B 쇼케이스 · ' + (lic.partner || '반반 제안');
    mBody.innerHTML =
      '<img class="big" src="' + esc((p.art.match(/src="([^"]+)"/) || [, ''])[1]) + '" alt="' + esc(p.title) + ' 시안">' +
      '<p class="ip-notice"><b>[제안용 시안]</b>해당 브랜드·구단 로고 및 아트워크의 상표권·저작권은 각 원저작권자에 있으며, 실제 상용 배포 시 정식 라이선스 계약 후 적용됩니다.</p>' +
      '<p>' + esc(p.desc) + '</p>' +
      '<div class="kv">' +
        '<div><span>라이선스</span><b>' + esc(L[lic.status] || '제안') + '</b></div>' +
        '<div><span>파트너</span><b>' + esc(lic.partner || '-') + '</b></div>' +
        '<div><span>만료일</span><b>' + esc(lic.expires || '-') + '</b></div>' +
      '</div>' +
      '<h3>B2B로 붙이면</h3>' +
      '<ul><li>브랜드 로고·컬러·문구만 얹어 <b>귀사 전용 플레이</b>로 제작합니다.</li>' +
      '<li>쿠폰·알림톡·신청 폼·통계까지 붙인 캠페인형으로 확장할 수 있습니다.</li>' +
      '<li>품스 개인품이 있으면 고객에게 바로 배포하고 반응을 확인할 수 있습니다.</li></ul>' +
      '<div class="actions">' +
        '<a class="mailto" href="mailto:pumss@pumss.co.kr?subject=%5B%EB%B0%98%EB%B0%98%5D%20' + encodeURIComponent(p.title) + '%20%EC%A0%9C%EC%9E%91%20%EB%AC%B8%EC%9D%98">✉️ 이 모델로 제작 문의</a>' +
        '<button type="button" class="btn btn-ghost" data-open="pumss">품스 제휴 안내</button>' +
      '</div>';
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    try { mX.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ── 모바일 메뉴 ── */
  var menuBtn = document.getElementById('menuBtn');
  var mobileMenu = document.getElementById('mobileMenu');
  function closeMenu() {
    if (!mobileMenu) return;
    mobileMenu.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', '메뉴 열기');
  }
  menuBtn.addEventListener('click', function () {
    var open = mobileMenu.hidden;
    mobileMenu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  });
  document.querySelectorAll('[data-close-menu]').forEach(function (el) {
    el.addEventListener('click', closeMenu);
  });

  /* ── 맨 위로 ── */
  var toTop = document.getElementById('toTop');
  if (toTop) toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ── 실시간 동기화 ── */
  function reloadStore() {
    STORE = loadStore();
    render();
  }
  try {
    var ch = new BroadcastChannel(CH_NAME);
    ch.onmessage = function (e) {
      if (!e.data) return;
      if (e.data.type === 'store') reloadStore();
    };
  } catch (e) {}
  window.addEventListener('storage', function (e) {
    if (e.key === STORE_KEY) reloadStore();
  });

  /* ── 해시로 정책 모달 바로 열기 ── */
  function openFromHash() {
    var h = (location.hash || '').replace('#', '');
    if (h && META[h]) openModal(h);
  }
  window.addEventListener('hashchange', openFromHash);

  /* ── 시작 ── */
  render();
  track('view', { path: location.pathname });
  openFromHash();
})();
