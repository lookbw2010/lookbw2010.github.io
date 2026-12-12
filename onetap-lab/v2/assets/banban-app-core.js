/* 반반(BANBAN) V2 — 프론트엔드 코어 (렌더링 · 추적 · 팝업 · 실시간 동기화 · 미리보기)
   · 공유: 모바일=OS 공유 시트 / PC=원클릭 링크 복사 + 토스트
   · 주소: 이 파일 위치로 사이트 루트를 계산 → 도메인을 붙이면 자동으로 banban.co.kr 기준이 됨
   · 동기화: Supabase(운영 데이터만) ↔ localStorage 폴백 · 개인정보 저장 없음 */
(function () {
  'use strict';

  var STORE_KEY = 'banban_v2_store';
  var STATS_KEY = 'banban_v2_stats';
  var LEGAL_KEY = 'banban_legal_v1';
  var CH_NAME = 'banban_v2_sync';
  var PAGE_SIZE = 12;
  /* 내부 키는 'special'. 예전 'b2b' 값은 아래 migrate()에서 자동 변환한다. */
  var CAT = { game: '게임', letter: '편지·치유', life: '생활·유틸', special: '스페셜' };

  /* ── 카테고리(어드민에서 추가·이름 수정·순서·삭제) ──
     STORE.categories 가 진짜 원본이고, 없거나 비었을 때만 기본값을 쓴다.
     special 은 스페셜 컬렉션 전용이라 항상 존재하도록 보증한다. */
  function defaultCategories() { return clone((window.BANBAN_DEFAULTS && window.BANBAN_DEFAULTS.categories) || []);
  }
  function normalizeCategories(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (c) {
      if (!c) return;
      var key = String(c.key || '').trim();
      var label = String(c.label || '').trim();
      if (!key || !label) return;
      if (out.some(function (x) { return x.key === key; })) return;
      out.push({ key: key, label: label });
    });
    if (!out.some(function (x) { return x.key === 'special'; })) {
      out.push({ key: 'special', label: (CAT.special || '스페셜') });
    }
    return out;
  }
  function categories() {
    var c = STORE && STORE.categories;
    return Array.isArray(c) && c.length ? c : normalizeCategories(defaultCategories());
  }
  function catLabel(key) {
    var hit = categories().filter(function (c) { return c.key === key; })[0];
    return hit ? hit.label : (CAT[key] || key || '');
  }

  /* ── 사이트 루트: assets/banban-app-core.js 기준 한 단계 위 ── */
  var SELF = document.currentScript;
  function siteRoot() {
    var base;
    try { base = new URL('../', SELF && SELF.src ? SELF.src : location.href); }
    catch (e) { base = new URL('/', location.href); }
    var origin = String(window.BANBAN_SITE_ORIGIN || '').replace(/\/+$/, '');
    return (origin || base.origin) + base.pathname;
  }
  var ROOT = siteRoot();
  function siteUrl(rel) { try { return new URL(rel || '', ROOT).href; } catch (e) { return ROOT; } }
  var MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  var qs = new URLSearchParams(location.search);
  /* ── 비공개 미리보기: ?preview=1 (전체) / ?preview={slug} (해당 플레이만) ── */
  var PREVIEW = (function () {
    if (!qs.has('preview')) return null;
    var v = String(qs.get('preview') || '').trim();
    return (!v || v === '1' || v === 'true') ? '1' : v;
  })();
  function isPreview() { return !!PREVIEW; }

  /* ── 유틸 ── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ── 저장소 ── */
  /* 배너·팝업 저장본을 v2(ribbons[]/popups[])로 맞춘다. 예전 단일 ribbon/popup 저장본은
     배열 1번 항목으로 옮겨져 기존에 켜 둔 배너·팝업이 사라지지 않는다. */
  function ensurePromo(store) {
    if (!window.BANBAN_PROMO) return false;
    var before = JSON.stringify(store.promo || null);
    store.promo = window.BANBAN_PROMO.normalize(store.promo);
    return JSON.stringify(store.promo) !== before;
  }
  function migrate(store) {
    var changed = false;
    (store.plays || []).forEach(function (p) { if (p.cat === 'b2b') { p.cat = 'special'; changed = true; } });
    if (ensurePromo(store)) changed = true;
    if (changed) saveStore(store, true);
    return store;
  }
  function defaultsStore() {
    var d = clone(window.BANBAN_DEFAULTS);
    d.updatedAt = 0;           /* 기본값은 '수정 시각 없음' — Supabase 최신본을 덮어쓰지 않는다 */
    return d;
  }
  /* 저장본에 없는 새 기본 플레이(예: 스티커 시티)를 뒤에 붙인다 — Supabase 최신본을 받은 뒤에도 한 번 더 */
  function mergeDefaultPlays(store) {
    if (!store || !Array.isArray(store.plays)) return false;
    var have = {};
    store.plays.forEach(function (p) { have[p.slug] = true; });
    var added = false;
    (window.BANBAN_DEFAULTS.plays || []).forEach(function (p) {
      if (!have[p.slug]) { store.plays.push(clone(p)); added = true; }
    });
    if (added) saveStore(store, true);
    return added;
  }
  function loadStore() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) {}
    var store = null;
    if (raw) { try { store = JSON.parse(raw); } catch (e) {} }
    if (!store || !Array.isArray(store.plays) || !store.plays.length) {
      store = defaultsStore();
      saveStore(store, true);
      return store;
    }
    if (!store.promo) { store.promo = clone(window.BANBAN_DEFAULTS.promo); saveStore(store, true); }
    /* 카테고리: 예전 저장본에는 없으므로 기본값을 한 번 깔아 준다(이후 어드민에서 자유롭게 수정) */
    if (!Array.isArray(store.categories) || !store.categories.length) {
      store.categories = normalizeCategories(defaultCategories());
      saveStore(store, true);
    } else {
      var norm = normalizeCategories(store.categories);
      if (JSON.stringify(norm) !== JSON.stringify(store.categories)) { store.categories = norm; saveStore(store, true); }
    }
    /* 새 기본 플레이가 추가된 경우 병합 (수정 시각은 건드리지 않는다) */
    mergeDefaultPlays(store);
    return migrate(store);
  }
  function saveStore(store, quiet) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
    if (!quiet) { /* 프론트에서는 저장 알림 없음 */ }
  }

  var STORE = loadStore();
  var FILTER = 'all';
  var SHOWN = PAGE_SIZE;

  /* ── 약관·FAQ 저장본 (어드민 [약관·FAQ 관리]에서 수정) ── */
  var LEGAL = null;
  try { LEGAL = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null'); } catch (e) {}
  function legalHtml(key) {
    if (!LEGAL || !LEGAL.docs || !LEGAL.docs[key]) return '';
    return LEGAL.docs[key].html || '';
  }
  function legalUpdated(key) {
    if (!LEGAL || !LEGAL.docs || !LEGAL.docs[key]) return 0;
    return LEGAL.docs[key].updatedAt || LEGAL.updatedAt || 0;
  }

  /* ── '반했어요' 카운터 (표시 전용) ──
     · 집계는 각 플레이의 assets/banban-app.js 가 Supabase counts:v2 에 쌓는다.
     · 여기서는 그 값을 읽어 ① 히어로 상단 누적 ② 각 카드 아래 한 줄로만 보여 준다.
     · 어드민에서 끄면(STORE.counters.on === false) 두 곳 모두 숨긴다. 기본값은 ON. */
  var COUNTS_KEY = 'banban_v2_counts';
  var COUNTS = { by: {}, total: 0 };
  try {
    var cntCache = JSON.parse(localStorage.getItem(COUNTS_KEY) || 'null');
    if (cntCache && cntCache.by && typeof cntCache.by === 'object') COUNTS = { by: cntCache.by, total: +cntCache.total || 0 };
  } catch (e) { }
  function countersOn() {
    var c = STORE && STORE.counters;
    return !(c && c.on === false);
  }
  function trimZero(s) { return String(s).replace(/\.0$/, ''); }
  /* 0~9,999 → 1,240 / 10,000~99,999,999 → 1.2만 / 100,000,000~ → 1.2억 */
  function fmtCount(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n < 10000) return n.toLocaleString('en-US');
    if (n < 100000000) {
      var man = n / 10000;
      var m = man >= 100 ? String(Math.round(man)) : trimZero(man.toFixed(1));
      if (Math.round(man) < 10000) return m + '만';
    }
    var eok = n / 100000000;
    return (eok >= 100 ? String(Math.round(eok)) : trimZero(eok.toFixed(1))) + '억';
  }
  function countOf(slug) {
    var v = COUNTS && COUNTS.by ? +COUNTS.by[slug] : 0;
    return v > 0 ? v : 0;
  }
  /* 지금 화면에 있는(=공개된 비스페셜) 플레이만 합산한다 */
  function visibleTotal() {
    var sum = 0;
    (STORE.plays || []).forEach(function (p) {
      if (!p.published || p.cat === 'special') return;
      sum += countOf(p.slug);
    });
    return sum;
  }
  var HEART = '<span class="cc-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.7-9.3-9A5.3 5.3 0 0 1 12 6.6 5.3 5.3 0 0 1 21.3 12c-1.8 4.3-9.3 9-9.3 9z"/></svg></span>';
  /* 카드 한 줄 — 높이를 고정해 카드마다 카드 높이가 들썩이지 않게 한다.
     스페셜 카드는 어드민에서 '반했어요' 카운터 표시를 켠 플레이만 숫자를 함께 보여 준다. */
  function countLine(p) {
    if (p.cat === 'special') {
      var spN = countOf(p.slug);
      var spShow = countersOn() && p.showCount === true && spN > 0;
      return '<div class="card-meta">' +
        '<span class="m-badge special">✦ SPECIAL</span>' +
        (spShow
          ? '<span class="card-count" data-count="' + esc(p.slug) + '">' + HEART +
            '<span class="cc-tx"><b>' + fmtCount(spN) + '</b>번 반했어요</span></span>'
          : '') +
        '</div>';
    }
    if (!countersOn()) return '';
    var n = countOf(p.slug);
    return '<div class="card-count' + (n ? '' : ' is-zero') + '" data-count="' + esc(p.slug) + '"' +
      (n ? '' : ' aria-hidden="true"') + '>' + HEART + '<span class="cc-tx"><b>' + fmtCount(n) + '</b>번 반했어요</span></div>';
  }
  function paintCounts() {
    document.documentElement.classList.toggle('bb-count-off', !countersOn());
    var on = countersOn();
    var hero = document.getElementById('heroCount');
    if (hero) {
      var total = visibleTotal();
      var show = on && total > 0;
      hero.hidden = !show;
      if (show) {
        var num = document.getElementById('heroCountNum');
        if (num) num.textContent = fmtCount(total);
        hero.setAttribute('aria-label', '지금까지 ' + total.toLocaleString('ko-KR') + '번 반했어요');
      }
    }
    $$('.card-count[data-count]').forEach(function (el) {
      var n = countOf(el.getAttribute('data-count'));
      var b = el.querySelector('b');
      if (b) b.textContent = fmtCount(n);
      el.classList.toggle('is-zero', !n);
      if (n) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    });
  }
  function adoptCounts(v) {
    var by = {}, sum = 0;
    if (v && v.by && typeof v.by === 'object') {
      Object.keys(v.by).forEach(function (k) {
        var n = Math.round(+v.by[k]);
        if (n > 0) { by[k] = n; sum += n; }
      });
    }
    COUNTS = { by: by, total: sum };
    try { localStorage.setItem(COUNTS_KEY, JSON.stringify(COUNTS)); } catch (e) { }
    paintCounts();
  }

  /* ── 방문/유입 추적 ── */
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
    if (isPreview()) return;   /* 미리보기 방문은 통계에 넣지 않는다 */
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
  var COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.4"/><path d="M5 15V5.5A2.5 2.5 0 0 1 7.5 3H16"/></svg>';
  var PRIVATE_BADGE = '<span class="priv-badge">비공개</span>';

  function playCard(p) {
    var tags = (p.tags || []).map(function (t) {
      return '<span class="tag ' + esc(t[1]) + '">' + esc(t[0]) + '</span>';
    }).join('');
    var sub = p.sub ? '<span class="sub"> — ' + esc(p.sub) + '</span>' : '';
    var isSpecial = p.cat === 'special';
    var href = p.url || '#';
    var open = isSpecial
      ? 'data-special="' + esc(p.slug) + '"'
      : 'data-play="' + esc(p.slug) + '" data-url="' + esc(p.url) + '"';
    var visualOpen = isSpecial ? '<button type="button" class="visual" ' + open + ' aria-label="' + esc(p.title) + ' 안내 보기">' : '<a class="visual" href="' + esc(href) + '" ' + open + ' aria-label="' + esc(p.title) + ' 바로 열기">';
    var visualClose = isSpecial ? '</button>' : '</a>';
    var titleOpen = isSpecial ? '<button type="button" ' + open + '>' : '<a href="' + esc(href) + '" ' + open + '>';
    var titleClose = isSpecial ? '</button>' : '</a>';
    var lic = '';
    if (isSpecial && p.license) {
      var L = { proposal: '제안 시안', contracted: '계약 진행', licensed: '라이선스 완료', expired: '라이선스 만료' };
      lic = '<div class="mini"><span class="lic-badge ' + esc(p.license.status) + '">' + esc(L[p.license.status] || p.license.status) + '</span>' +
        (p.license.expires ? '<span class="lic-date">~' + esc(p.license.expires) + '</span>' : '') + '</div>';
    }
    var shareBtn = isPreview() ? '' :
      '<button type="button" class="share-btn" data-share="' + esc(p.slug) + '">' + COPY + '링크 복사</button>';
    return '' +
      '<article class="card' + (isSpecial ? ' card-special' : '') + '" data-cat="' + esc(p.cat) + '" data-slug="' + esc(p.slug) + '" style="' + styleVars(p) + '">' +
        (!p.published ? PRIVATE_BADGE : '') +
        visualOpen +
          (p.thumb ? '<img class="card-thumb" src="' + esc(p.thumb) + '" alt="" loading="lazy" decoding="async">' : p.art) + ARROW +
          '<span class="cap">' + CAP + esc(p.cap || '') + '</span>' +
        visualClose +
        '<div class="card-body">' +
          countLine(p) +
          (isSpecial ? '' : '<span class="m-badge">' + catLabel(p.cat) + '</span>') +
          '<h3>' + titleOpen + esc(p.title) + sub + titleClose + '</h3>' +
          '<p>' + esc(p.desc) + '</p>' +
          '<div class="tags">' + tags + '</div>' +
          lic +
          '<div class="card-foot">' + shareBtn + '</div>' +
          (isSpecial
            ? '<button type="button" class="m-cta" ' + open + '>안내 보기 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>'
            : '<a class="m-cta" href="' + esc(href) + '" ' + open + '>' + MCTA + '</a>') +
        '</div>' +
      '</article>';
  }

  function publishedList() {
    /* 미리보기 모드에서는 비공개 플레이도 함께 보여 준다 */
    return STORE.plays.filter(function (p) { return isPreview() || p.published; });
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
  var pillSpecial = document.getElementById('pillSpecial');
  var pillsWrap = document.querySelector('.pills');
  var moreBtn = document.getElementById('moreBtn');

  /* ── 카테고리 필터 알약: 어드민에서 바뀐 카테고리를 그대로 다시 그린다 ──
     매 렌더마다 innerHTML 을 갈아 버리면 필터 줄 가로 스크롤 위치가 초기화되므로
     구성(키·라벨·개수)이 바뀔 때만 다시 그리고, 나머지는 상태만 갱신한다. */
  var lastPillSig = '';
  function renderPills(n, specialVisible) {
    if (!pillsWrap) return;
    var cats = categories().filter(function (c) { return c.key !== 'special' || specialVisible; });
    var sig = cats.map(function (c) { return c.key + ':' + c.label; }).join('|') + '#' + n + '#' + FILTER;
    if (sig === lastPillSig) return;
    lastPillSig = sig;
    var html = '<button type="button" class="pill" data-cat="all">전체 ' + n + '</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="pill" data-cat="' + esc(c.key) + '">' + esc(c.label) + '</button>';
    });
    pillsWrap.innerHTML = html;
    if (pillSpecial) pillSpecial = document.getElementById('pillSpecial');
    $$('.pill', pillsWrap).forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === FILTER));
      b.addEventListener('click', function () {
        FILTER = b.getAttribute('data-cat');
        SHOWN = PAGE_SIZE;
        render();
        track('filter', { slug: FILTER });
      });
    });
  }

  function render() {
    /* 선택된 필터의 카테고리가 어드민에서 삭제됐으면 '전체'로 되돌린다 */
    if (FILTER !== 'all' && !categories().some(function (c) { return c.key === FILTER; })) FILTER = 'all';
    var pub = publishedList();
    var publicPlays = sorted(pub.filter(function (p) { return p.cat !== 'special'; }));
    var specialPub = pub.filter(function (p) { return p.cat === 'special'; });

    /* 상단 스페셜 쇼케이스: 공개 + 상단 고정만 (미리보기에서는 고정 스페셜 전부) */
    var showcase = specialPub.filter(function (p) { return p.pinned || (isPreview() && p.cat === 'special'); });
    if (showcase.length && PREVIEW !== '1' && FILTER === 'all') {
      scWrap.hidden = false;
      scGrid.innerHTML = showcase.map(playCard).join('');
    } else {
      scWrap.hidden = true;
      scGrid.innerHTML = '';
    }

    var list = publicPlays.concat(specialPub.filter(function (p) { return !p.pinned || PREVIEW === '1'; }));
    if (PREVIEW && PREVIEW !== '1') list = pub.filter(function (p) { return p.slug === PREVIEW; });
    else if (FILTER !== 'all') list = list.filter(function (p) { return p.cat === FILTER; });
    list = sorted(list);

    var view = list.slice(0, SHOWN);
    grid.innerHTML = view.map(playCard).join('');
    empty.hidden = list.length !== 0;

    if (moreBtn) {
      var left = list.length - view.length;
      moreBtn.hidden = left <= 0;
      moreBtn.textContent = '더보기 (' + left + '개)';
    }

    var n = isPreview() ? list.length : publicPlays.length;
    countNote.innerHTML = isPreview()
      ? '미리보기 <b>' + n + '</b>개 · 비공개 포함'
      : '지금 공개 <b>' + n + '</b>개 · 계속 추가 중';
    renderPills(n, specialPub.length > 0);
    paintCounts();
  }

  if (moreBtn) moreBtn.addEventListener('click', function () {
    SHOWN += PAGE_SIZE;
    render();
    track('more', { });
  });

  /* ── 미리보기 상단 바 ── */
  function paintPreviewBar() {
    if (isPreview()) {
      document.documentElement.classList.add('bb-preview-on');
      var pb = document.getElementById('bbPreviewBar');
      if (pb) document.documentElement.style.setProperty('--bb-preview-h', (pb.offsetHeight || 44) + 'px');
    }
    if (isPreview() && !document.querySelector('meta[name="robots"][data-preview]')) {
      var m = document.createElement('meta');
      m.name = 'robots';
      m.content = 'noindex,nofollow';
      m.setAttribute('data-preview', '1');
      document.head.appendChild(m);
    }
    var bar = document.getElementById('bbPreviewBar');
    if (!bar) return;
    bar.hidden = !isPreview();
    if (!isPreview()) return;
    var exit = document.getElementById('bbPreviewExit');
    if (exit && !exit.__bound) {
      exit.__bound = true;
      exit.addEventListener('click', function () {
        var u = new URL(location.href);
        u.searchParams.delete('preview');
        location.href = u.toString();
      });
    }
  }

  /* ── 상단 띠배너 · 중앙 팝업 (여러 개 등록 → 우선순위 1개만 노출 · 기본 빈 목록) ── */
  var PR = window.BANBAN_PROMO || null;
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function promoItems(kind) {
    var p = STORE.promo || {};
    var list = Array.isArray(p[kind]) ? p[kind] : [];
    return PR ? PR.sort(list) : list.slice();
  }
  /* 오늘 노출 조건 — on === true · 문구/제목 또는 이미지 있음 · from~to 안(비우면 제한 없음) */
  function activePromo(kind) {
    var day = PR ? PR.today() : '';
    return promoItems(kind).filter(function (it) {
      if (!it || it.on !== true) return false;
      if (!String(it.title || '').trim() && !it.image) return false;
      return PR ? PR.inPeriod(it, day) : true;
    });
  }
  /* 이벤트 팝업 닫기 함수 (ESC는 한 번만 등록해 쓴다 — renderPromo가 여러 번 돌아도
     keydown 리스너가 쌓이지 않도록) */
  var popupShut = null;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && popupShut) { e.stopPropagation(); popupShut(); }
  });

  var curRibId = null, curPopId = null, popupClosedOnce = false;

  function renderRibbon() {
    var ribEl = document.getElementById('bbRibbon');
    if (!ribEl) return;
    var list = activePromo('ribbons'), pick = null;
    for (var i = 0; i < list.length; i++) {
      if (sget('banban_ribbon_off_' + list[i].id) === '1') continue;   /* 이 세션에서 닫은 배너 */
      pick = list[i];
      break;
    }
    if (!pick) {
      ribEl.hidden = true;
      curRibId = null;
      document.documentElement.style.setProperty('--bb-ribbon-h', '0px');
      return;
    }
    if (!ribEl.hidden && curRibId === pick.id) {
      document.documentElement.style.setProperty('--bb-ribbon-h', ribEl.offsetHeight + 'px');
      return;
    }
    curRibId = pick.id;
    ribEl.hidden = false;
    ribEl.style.background = pick.bg || '#17161B';
    ribEl.style.color = pick.color || '#FFF7EC';
    var inner = pick.title ? (pick.link
      ? '<a href="' + esc(pick.link) + '" target="' + (pick.target === '_blank' ? '_blank' : '_self') + '" rel="noopener">' + esc(pick.title) + '</a>'
      : '<span>' + esc(pick.title) + '</span>') : '';
    ribEl.innerHTML = '<span class="rb-in">' +
      (pick.image ? '<img class="rb-img" src="' + esc(pick.image) + '" alt="' + esc(pick.title || '배너 이미지') + '">' : '') +
      inner +
      '<button type="button" class="rb-x" aria-label="배너 닫기">✕</button></span>';
    ribEl.querySelector('.rb-x').addEventListener('click', function () {
      ribEl.hidden = true;
      curRibId = null;
      document.documentElement.style.setProperty('--bb-ribbon-h', '0px');
      sset('banban_ribbon_off_' + pick.id, '1');
    });
    /* 띠배너가 있으면 우측 상단 문의 버튼이 가리지 않게 아래로 내린다 */
    requestAnimationFrame(function () {
      document.documentElement.style.setProperty('--bb-ribbon-h', ribEl.offsetHeight + 'px');
    });
    if (pick.image && pick.link) {
      var im = ribEl.querySelector('.rb-img');
      if (im) {
        im.addEventListener('click', function () {
          if (pick.target === '_blank') window.open(pick.link, '_blank', 'noopener');
          else location.href = pick.link;
        });
        im.style.cursor = 'pointer';
      }
    }
  }

  function renderPromoPopup() {
    var popEl = document.getElementById('bbPromoPop');
    if (!popEl) return;
    if (popupClosedOnce) {                       /* 한 번 닫으면 다음 팝업을 이어서 띄우지 않는다 */
      if (!popEl.hidden) { popEl.hidden = true; }
      popupShut = null;
      curPopId = null;
      setLock('promo', false);
      return;
    }
    var day = PR ? PR.today() : '';
    var list = activePromo('popups'), pick = null;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (sget('banban_popup_off_' + it.id) === '1') continue;         /* ✕ — 이 세션에서 닫음 */
      if (day && lget('banban_popup_hide_' + it.id) === day) continue; /* 오늘 그만 보기 */
      pick = it;
      break;
    }
    if (!pick) {
      if (!popEl.hidden) { popEl.hidden = true; popupShut = null; }
      curPopId = null;
      setLock('promo', false);
      return;
    }
    if (!popEl.hidden && curPopId === pick.id) { setLock('promo', true); return; }
    curPopId = pick.id;
    popEl.hidden = false;
    popEl.innerHTML =
      '<div class="pp-card" role="dialog" aria-modal="true"' + (pick.title ? ' aria-labelledby="ppTitle"' : ' aria-label="이벤트 팝업"') + '>' +
        '<button type="button" class="pp-x" aria-label="팝업 닫기">✕</button>' +
        (pick.image ? '<img class="pp-img" src="' + esc(pick.image) + '" alt="' + esc(pick.title || '이벤트 이미지') + '">' : '') +
        '<div class="pp-body">' +
        (pick.title ? '<h2 id="ppTitle">' + esc(pick.title) + '</h2>' : '') +
        (pick.body ? '<p>' + esc(pick.body).replace(/\n/g, '<br>') + '</p>' : '') +
        (pick.link ? '<a class="btn btn-ink pp-cta" href="' + esc(pick.link) + '" target="' + (pick.target === '_blank' ? '_blank' : '_self') + '" rel="noopener">자세히 보기</a>' : '') +
        '<button type="button" class="pp-today">오늘 그만 보기</button>' +
        '</div>' +
      '</div>';
    setLock('promo', true);
    var close = function (hideToday) {
      popupClosedOnce = true;
      popEl.hidden = true;
      popupShut = null;
      curPopId = null;
      setLock('promo', false);
      if (hideToday) lset('banban_popup_hide_' + pick.id, day || '1');
      else sset('banban_popup_off_' + pick.id, '1');
    };
    popupShut = function () { close(false); };
    popEl.querySelector('.pp-x').addEventListener('click', function () { close(false); });
    var todayBtn = popEl.querySelector('.pp-today');
    if (todayBtn) todayBtn.addEventListener('click', function () { close(true); });
    /* 배경 클릭 닫기 — 다시 그릴 때마다 리스너가 쌓이지 않도록 onclick 으로 교체 */
    popEl.onclick = function (e) { if (e.target === popEl) close(false); };
  }

  function renderPromo() {
    renderRibbon();
    renderPromoPopup();
  }

  /* ── 클릭 위임: 플레이 열기 · 스페셜 안내 · 링크 복사 ── */
  document.addEventListener('click', function (e) {
    var share = e.target.closest('[data-share]');
    if (share) {
      e.preventDefault();
      sharePlay(share.getAttribute('data-share'));
      return;
    }
    var sp = e.target.closest('[data-special]');
    if (sp) {
      e.preventDefault();
      var slug2 = sp.getAttribute('data-special');
      track('special_click', { slug: slug2 });
      openSpecial(findPlay(slug2));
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

  function previewUrl(url) {
    if (!isPreview()) return url;
    var u;
    try { u = new URL(url, location.href); } catch (e) { return url; }
    u.searchParams.set('preview', '1');
    return u.href;
  }

  /* 플레이 팝업 창 옵션 — 반반 페이지가 놓인 화면(멀티 모니터 포함)의 가운데에 뜨도록 좌표를 계산한다. */
  function popupFeatures() {
    var w = 460;
    var h = Math.min(820, Math.max(560, (screen.availHeight || 820) - 48));
    var sx = typeof window.screenX === 'number' ? window.screenX : (window.screenLeft || 0);
    var sy = typeof window.screenY === 'number' ? window.screenY : (window.screenTop || 0);
    var ow = window.outerWidth || window.innerWidth || w;
    var oh = window.outerHeight || window.innerHeight || h;
    var availLeft = (screen && typeof screen.availLeft === 'number') ? screen.availLeft : 0;
    var availTop = (screen && typeof screen.availTop === 'number') ? screen.availTop : 0;
    var left = Math.max(availLeft, Math.round(sx + (ow - w) / 2));
    var top = Math.max(availTop, Math.round(sy + (oh - h) / 2));
    return 'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes';
  }

  /* ZIP으로 등록한 플레이는 이 브라우저(IndexedDB)에 보관된 HTML을 그대로 연다.
     · 어드민 [패키지·신규 등록]에서 올린 파일은 서버가 아니라 이 기기에만 있으므로,
       apps/… 주소가 아니라 저장된 실행 파일로 연다. */
  function openPkgPlay(p, fallback) {
    var isPC = window.innerWidth >= 768;
    var w = isPC ? window.open('', 'banban_' + p.slug, popupFeatures()) : null;
    if (isPC && !w) { showToast(p.slug, fallback); return; }
    var done = false, timer = 0;
    function go(html) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!html) {
        if (w) { try { w.close(); } catch (e) {} }
        showMiniToast('이 브라우저에 패키지 파일이 없습니다. 어드민에서 ZIP을 다시 등록해 주세요.');
        return;
      }
      var u = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      if (w) { try { w.location = u; w.focus(); } catch (e) { location.href = u; } }
      else location.href = u;
    }
    try {
      var r = indexedDB.open('banban_v2_pkgs', 1);
      r.onupgradeneeded = function () {
        try { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); } catch (e) {}
      };
      r.onsuccess = function () {
        try {
          var db = r.result;
          if (!db.objectStoreNames.contains('files')) { go(null); return; }
          var req = db.transaction('files', 'readonly').objectStore('files').get(p.pkg);
          req.onsuccess = function () { go(req.result || null); };
          req.onerror = function () { go(null); };
        } catch (e) { go(null); }
      };
      r.onerror = function () { go(null); };
      timer = setTimeout(function () { go(null); }, 3000);
    } catch (e) { go(null); }
  }

  function openPlay(slug, url) {
    if (!url) return;
    var abs = previewUrl(siteUrl(url));
    track('play_click', { slug: slug });
    var pl = findPlay(slug);
    if (pl && pl.pkg && /^apps\//.test(pl.url || '')) { openPkgPlay(pl, abs); return; }
    if (window.innerWidth >= 768) {
      var w = window.open(abs, 'banban_' + slug, popupFeatures());
      if (!w) showToast(slug, abs);
      else { try { w.focus(); } catch (e) {} }
    } else {
      location.href = abs;
    }
  }

  /* 팝업 차단 안내 */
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
    toastLink.style.display = '';
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 12000);
  }
  if (toastX) toastX.addEventListener('click', function () { toast.hidden = true; });

  /* ── 공유: PC는 원클릭 링크 복사 + 토스트, 모바일은 OS 공유 시트 ── */
  function sharePlay(slug) {
    var p = findPlay(slug);
    if (!p) return;
    var url = p.cat === 'special' ? siteUrl('index.html') : siteUrl(p.url || 'index.html');
    shareLink(url, '반반 · ' + p.title, p.desc);
    track('share', { slug: slug, how: (MOBILE && navigator.share) ? 'native' : 'copy' });
  }
  function shareLink(url, title, text) {
    var doneMsg = '링크가 복사되었습니다! 친구나 단톡방에 공유해보세요.';
    if (MOBILE && navigator.share) {
      navigator.share({ title: title, text: text || '', url: url })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyLink(url, doneMsg);
        });
      return;
    }
    copyLink(url, doneMsg);
  }
  function copyLink(url, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { showMiniToast(msg); }, function () { legacyCopy(url, msg); });
    } else {
      legacyCopy(url, msg);
    }
  }
  function legacyCopy(url, msg) {
    var ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    showMiniToast(ok ? msg : '주소창의 주소를 복사해 주세요.');
  }
  function showMiniToast(msg) {
    toastMsg.textContent = msg;
    toastLink.href = '#';
    toastLink.textContent = '';
    toastLink.style.display = 'none';
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }

  /* ── 세로 스크롤 잠금 (body overflow만 건드리면 iOS에서 멈출 수 있어 고정 방식 사용)
     ─────────────────────────────────────────────────────────────────────────
     · 예전 방식은 '열 때 +1, 닫을 때 -1' 카운터였다. 모달 위에 모달을 겹쳐 열면
       (반반은 어떤 곳 → 제휴 문의 → 문의 팝업) 열 때는 두 번 세고 닫을 때는 팝업
       하나당 한 번만 세서 숫자가 남았고, 그 상태로 창을 닫으면 html.bb-scroll-lock과
       body{position:fixed}가 그대로 남아 'PC 화면이 움직이지 않는' 증상이 났다.
     · 지금은 '지금 무엇이 열려 있는지'를 id로 기억한다. 같은 id는 몇 번을 잠가도
       한 번으로 치고, 열린 것이 하나도 없을 때만 푼다. 잠금 해제 판단이 세는 순서에
       기대지 않으므로 팝업·모달을 어떤 순서로 닫아도 남지 않는다. */
  var LOCKS = {}, lockY = 0, lockOn = false;
  function applyLock() {
    if (lockOn) return;
    lockOn = true;
    lockY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('bb-scroll-lock');
    document.body.style.top = (-lockY) + 'px';
  }
  function releaseLock() {
    if (!lockOn) return;
    lockOn = false;
    document.documentElement.classList.remove('bb-scroll-lock');
    document.body.style.top = '';
    var y = lockY;
    lockY = 0;
    if (!y) return;
    /* 잠금을 푼 직후에는 브라우저가 아직 '고정된 body' 기준으로 높이를 계산 중이라
       scrollTo가 몇십 px 못 미치게 될 수 있다. 스타일 반영 뒤 한 번 더 맞춘다. */
    var restore = function () { try { window.scrollTo(0, y); } catch (e) {} };
    restore();
    requestAnimationFrame(function () {
      restore();
      requestAnimationFrame(function () {
        if (Math.abs((window.scrollY || 0) - y) > 2) restore();
      });
    });
  }
  function syncLock() {
    for (var id in LOCKS) { if (LOCKS[id]) { applyLock(); return; } }
    releaseLock();
  }
  function setLock(id, on) {
    if (on) LOCKS[id] = true;
    else delete LOCKS[id];
    syncLock();
  }
  function unlockAll() {
    LOCKS = {};
    releaseLock();
  }
  /* 플레이 페이지 등 다른 스크립트(문의 팝업)도 같은 잠금을 쓰도록 공개한다 */
  window.BANBAN_SCROLL = {
    lock: function (id) { setLock(id || 'overlay', true); },
    unlock: function (id) { setLock(id || 'overlay', false); },
    release: unlockAll,
    sync: syncLock,
    isLocked: function () { return lockOn; }
  };
  /* bfcache로 돌아온 페이지에 남아 있는 잠금만 둔다.
     평범한 첫 로드에서도 pageshow는 발생하므로, 이때 unlockAll을 부르면
     배너 팝업·해시로 연 모달의 잠금까지 지워져 배경이 스크롤됐다. */
  window.addEventListener('pageshow', function (e) { if (e.persisted) unlockAll(); });
  window.addEventListener('pagehide', unlockAll);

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
    b2b: { k: 'SPECIAL', t: '기업·브랜드 맞춤 제작' },
    quick: { k: '문의하기', t: '무엇을 도와드릴까요?' }
  };
  function openModal(key) {
    var tpl = document.getElementById('t-' + key);
    if (!tpl) return;
    var meta = META[key] || { k: '반반 BANBAN', t: '안내' };
    mTitle.textContent = meta.t;
    mKicker.textContent = meta.k;
    mBody.innerHTML = '';
    var saved = legalHtml(key);
    if (saved) {
      mBody.classList.add('legal-doc');
      mBody.innerHTML = saved;
    } else {
      mBody.classList.remove('legal-doc');
      mBody.appendChild(tpl.content.cloneNode(true));
    }
    mBody.scrollTop = 0;
    lastFocus = document.activeElement;
    modal.hidden = false;
    setLock('modal', true);
    closeMenu();
    try { mX.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    setLock('modal', false);
    /* 닫을 때 주소창 해시도 함께 지운다 — 남겨 두면 새로고침 시 openFromHash()가 같은 팝업을 다시 연다 */
    var h = (location.hash || '').replace('#', '');
    if (h && META[h] && history.replaceState) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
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
    e.preventDefault();
    openModal(key);
  });
  /* 우측 상단 [문의하기] — 기본 메일 앱을 강제로 열지 않고 문의 팝업을 띄운다 (assets/banban-contact.js) */
  function openContact(subject) {
    if (window.BANBAN_CONTACT && window.BANBAN_CONTACT.open) {
      window.BANBAN_CONTACT.open({ subject: subject || '[반반] 문의' });
      return true;
    }
    return false;
  }
  var fab = document.getElementById('fab');
  if (fab) fab.addEventListener('click', function () {
    if (!openContact('[반반] 문의')) openModal('quick');
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-close-modal]')) return;
    closeModal();
    setTimeout(function () {
      var s = document.getElementById('services');
      if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  });

  /* 스페셜 상세 */
  function openSpecial(p) {
    if (!p) return;
    var L = { proposal: '제안 시안', contracted: '계약 진행', licensed: '라이선스 완료', expired: '라이선스 만료' };
    var lic = p.license || {};
    mTitle.textContent = p.title;
    mKicker.textContent = 'SPECIAL COLLECTION · ' + (lic.partner || '반반 제안');
    mBody.classList.remove('legal-doc');
    mBody.innerHTML =
      '<img class="big" src="' + esc((p.art.match(/src="([^"]+)"/) || [, ''])[1]) + '" alt="' + esc(p.title) + ' 시안">' +
      '<p class="ip-notice"><b>[제안용 시안]</b>스페셜 쇼케이스에 표시된 브랜드·기업 로고 및 아트워크는 각 원저작권자의 상표·저작물이며, 실제 상용 배포 시 정식 라이선스 계약 후 적용됩니다. 예시 화면에 사용된 인물·정보는 가상의 샘플입니다.</p>' +
      '<p>' + esc(p.desc) + '</p>' +
      '<div class="kv">' +
        '<div><span>라이선스</span><b>' + esc(L[lic.status] || '제안') + '</b></div>' +
        '<div><span>파트너</span><b>' + esc(lic.partner || '-') + '</b></div>' +
        '<div><span>만료일</span><b>' + esc(lic.expires || '-') + '</b></div>' +
      '</div>' +
      '<h3>스페셜 컬렉션으로 붙이면</h3>' +
      '<ul><li>브랜드 로고·컬러·문구만 얹어 <b>귀사 전용 플레이</b>로 제작합니다.</li>' +
      '<li>쿠폰 코드·고객사 링크 연결·통계까지 붙인 캠페인형으로 확장할 수 있습니다.</li>' +
      '<li>품스 개인품이 있으면 고객에게 바로 배포하고 반응을 확인할 수 있습니다.</li></ul>' +
      '<div class="actions">' +
        '<button type="button" class="mailto" data-bb-contact data-subject="[반반] ' + esc(p.title) + ' 제작 문의">✉️ 이 모델로 제작 문의</button>' +
        '<button type="button" class="btn btn-ghost" data-open="pumss">품스 제휴 안내</button>' +
      '</div>';
    lastFocus = document.activeElement;
    modal.hidden = false;
    setLock('modal', true);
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
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function () {
      var open = mobileMenu.hidden;
      mobileMenu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    document.querySelectorAll('[data-close-menu]').forEach(function (el) {
      el.addEventListener('click', closeMenu);
    });
  }

  /* ── 맨 위로 ── */
  var toTop = document.getElementById('toTop');
  if (toTop) toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ── 실시간 동기화 (같은 브라우저 탭 + Supabase) ── */
  function reloadStore() {
    STORE = loadStore();
    render();
    renderPromo();
  }
  function adoptStore(remote) {
    if (!remote || !Array.isArray(remote.plays) || !remote.plays.length) return;
    if ((remote.updatedAt || 0) <= (STORE.updatedAt || 0)) return;
    STORE = migrate(clone(remote));
    if (!Array.isArray(STORE.categories) || !STORE.categories.length) STORE.categories = normalizeCategories(defaultCategories());
    mergeDefaultPlays(STORE);
    saveStore(STORE, true);
    render();
    renderPromo();
  }
  function adoptLegal(remote) {
    if (!remote || !remote.docs) return;
    if (LEGAL && (remote.updatedAt || 0) <= (LEGAL.updatedAt || 0)) return;
    LEGAL = clone(remote);
    try { localStorage.setItem(LEGAL_KEY, JSON.stringify(LEGAL)); } catch (e) {}
    if (!modal.hidden) {
      var cur = (location.hash || '').replace('#', '');
      if (cur && META[cur]) openModal(cur);
    }
  }
  try {
    var ch = new BroadcastChannel(CH_NAME);
    ch.onmessage = function (e) {
      if (!e.data) return;
      if (e.data.type === 'store') reloadStore();
      if (e.data.type === 'legal') {
        try { LEGAL = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null'); } catch (err) {}
        if (!modal.hidden) {
          var cur = (location.hash || '').replace('#', '');
          if (cur && META[cur]) openModal(cur);
        }
      }
    };
  } catch (e) {}
  window.addEventListener('storage', function (e) {
    if (e.key === STORE_KEY) reloadStore();
    if (e.key === LEGAL_KEY) {
      try { LEGAL = JSON.parse(e.newValue || 'null'); } catch (err) {}
    }
  });

  var SB = window.BANBAN_SB;
  if (SB) {
    SB.pull('store:v2').then(function (row) { if (row) adoptStore(row.value); });
    SB.subscribe('store:v2', function (row) { adoptStore(row.value); });
    SB.pull('legal:v1').then(function (row) { if (row) adoptLegal(row.value); });
    SB.subscribe('legal:v1', function (row) { adoptLegal(row.value); });
    SB.pull('counts:v2').then(function (row) { if (row && row.value) adoptCounts(row.value); });
    SB.subscribe('counts:v2', function (row) { if (row && row.value) adoptCounts(row.value); });
  }

  /* ── 해시로 정책 모달 바로 열기 ── */
  function openFromHash() {
    var h = (location.hash || '').replace('#', '');
    if (h && META[h]) openModal(h);
  }
  window.addEventListener('hashchange', openFromHash);

  /* ── 시작 ── */
  paintPreviewBar();
  render();
  renderPromo();
  track('view', { path: location.pathname });
  openFromHash();

  /* 다른 PC·휴대폰에서 저장한 약관/FAQ가 늦게 도착하면 열려 있는 모달도 갱신 */
  window.BANBAN_REFRESH_LEGAL = function () {
    try { LEGAL = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null'); } catch (e) {}
  };
})();
