/* 반반(BANBAN) V2 — 약관·개인정보처리방침·FAQ 공용 페이지 렌더러
   · 어드민 [약관·FAQ 관리]에서 저장한 본문을 우선 표시한다.
   · 저장 위치: localStorage('banban_legal_v1') → Supabase banban_kv('legal:v1')
   · 저장본이 없으면 assets/banban-legal-defaults.js 기본 본문을 쓴다. */
(function () {
  'use strict';

  var LEGAL_KEY = 'banban_legal_v1';
  var DOC = document.body.getAttribute('data-doc') || 'terms';
  var DEFAULTS = window.BANBAN_LEGAL_DEFAULTS || { terms: '', privacy: '', faq: '', meta: {} };
  var META = (DEFAULTS.meta || {})[DOC] || {};

  var $ = function (s) { return document.querySelector(s); };
  var bodyEl = $('#legalBody');
  var updatedEl = $('#legalUpdated');

  function fmt(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }

  function paint(html, at) {
    if (typeof html === 'string' && html.trim()) bodyEl.innerHTML = html;
    if (at) updatedEl.textContent = '최종 수정: ' + fmt(at);
    bodyEl.querySelectorAll('a[href^="http"]').forEach(function (a) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
  }

  function metaOf(legal) {
    var d = legal && legal.docs && legal.docs[DOC];
    return d && d.html ? d : null;
  }

  /* 1) 기본값 먼저 표시 (오프라인에서도 항상 보인다) */
  paint(DEFAULTS[DOC] || '<p>준비 중입니다.</p>', 0);
  document.title = ($('#legalTitle').textContent || META.title || '안내') + ' | 반반 BANBAN';

  /* 2) 이 기기에 저장된 수정본 */
  var localLegal = null;
  try { localLegal = JSON.parse(localStorage.getItem(LEGAL_KEY) || 'null'); } catch (e) {}
  if (metaOf(localLegal)) paint(metaOf(localLegal).html, metaOf(localLegal).updatedAt);

  /* 3) Supabase 최신본 */
  function adoptCloud(v) {
    if (!v || !v.docs) return;
    var cur = metaOf(localLegal);
    var next = metaOf(v);
    if (!next) return;
    if (!localLegal || (v.updatedAt || 0) >= (localLegal.updatedAt || 0)) {
      localLegal = v;
      try { localStorage.setItem(LEGAL_KEY, JSON.stringify(v)); } catch (e) {}
      paint(next.html, next.updatedAt || v.updatedAt);
    }
  }
  var SB = window.BANBAN_SB;
  if (SB) {
    SB.pull('legal:v1').then(function (row) { if (row) adoptCloud(row.value); });
    SB.subscribe('legal:v1', function (row) { adoptCloud(row.value); });
  }

  /* 4) 미리보기 모드 표시 */
  var qs = new URLSearchParams(location.search);
  if (qs.get('preview')) {
    var bar = $('#bbPreviewBar');
    if (bar) bar.hidden = false;
  }

  var top = $('#legalTop');
  if (top) top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  document.querySelectorAll('[data-doc-link]').forEach(function (a) {
    if (a.getAttribute('data-doc-link') === DOC) a.setAttribute('aria-current', 'page');
  });

  /* 5) 문의 — 메일 앱을 강제로 열지 않고 문의 팝업을 띄운다.
     (assets/banban-contact.js 가 있으면 그쪽이 처리하고, 없으면 여기서 한 번만 불러와 연다) */
  function ensureContact(done) {
    if (window.BANBAN_CONTACT && window.BANBAN_CONTACT.open) { done(); return; }
    var s = document.createElement('script');
    s.src = 'assets/banban-contact.js';
    s.onload = function () { done(); };
    s.onerror = function () { done(); };
    document.head.appendChild(s);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bb-contact]');
    if (!b || (window.BANBAN_CONTACT && window.BANBAN_CONTACT.open)) return;
    e.preventDefault();
    var subject = b.getAttribute('data-subject') || '[반반] 문의';
    ensureContact(function () {
      if (window.BANBAN_CONTACT && window.BANBAN_CONTACT.open) window.BANBAN_CONTACT.open({ subject: subject });
    });
  });
})();
