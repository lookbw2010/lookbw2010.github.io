/* ==========================================================================
   CLAPO — 공통 UI 유틸 (토스트 · 모달 · 복사/공유 · 포맷 · 언어 토글)
   ========================================================================== */
(function (global) {
  'use strict';
  var I = global.CLAPO_I18N;
  var t = function (k, v) { return I.t(k, v); };

  var C = {};

  C.qs = function (sel, root) { return (root || document).querySelector(sel); };
  C.qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  C.el = function (tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  C.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  C.param = function (name) {
    try { return new URL(location.href).searchParams.get(name); } catch (e) { return null; }
  };
  C.initials = function (name) {
    var s = String(name || '').trim();
    if (!s) return '♥';
    var first = s.split(/\s+/)[0] || s;
    if (/[가-힣]/.test(first)) return first.slice(0, 1);
    return first.slice(0, 1).toUpperCase();
  };
  C.today = function (iso) {
    try {
      var d = new Date(iso);
      return new Intl.DateTimeFormat(I.lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'short', day: 'numeric' }).format(d);
    } catch (e) { return ''; }
  };
  C.daysLeft = function (iso) {
    var ms = new Date(iso).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / 86400000));
  };
  C.duration = function (ms) {
    var s = Math.max(0, Math.round((ms || 0) / 1000));
    return '0:' + (s < 10 ? '0' : '') + s;
  };
  C.occasion = function (key) {
    var label = t('occ.' + key);
    return label === 'occ.' + key ? key : label;
  };

  /* ---------- 축하 목적 해석 (기본 목적 · 어드민 목적 · 직접 입력) ----------
     보드에 purposeLabel/purposeLabelEn/purposeEmoji 가 있으면 그걸,
     없으면 occasion 키(승진/결혼/기념일…)의 사전값을 씁니다.
     직접 입력 목적은 언제나 '{입력값} 축하해요' 형태로 헤드라인을 만듭니다. */
  var OCC_EMOJI = {
    promotion: '🚀', farewell: '🌿', birthday: '🎂', thanks: '💐', welcome: '👋',
    wedding: '💍', baby: '👶', newbaby: '👶', graduation: '🎓', anniversary: '🥂', custom: '✏️'
  };
  C.occasionEmoji = function (key) { return OCC_EMOJI[key] || '✏️'; };

  C.purposeOf = function (board) {
    board = board || {};
    var key = String(board.occasion == null ? '' : board.occasion);
    var en = I.lang === 'en';
    var dict = I.DICT || {};
    var known = !!((dict.ko && dict.ko['occ.' + key] != null) || (dict.en && dict.en['occ.' + key] != null));
    var label = '';
    var head = '';
    var share = '';

    if (key !== 'custom' && known) {
      /* 기본 9종(어드민이 이름을 바꿨으면 저장된 라벨 우선) */
      label = board.purposeLabel ? (en && board.purposeLabelEn ? board.purposeLabelEn : board.purposeLabel) : C.occasion(key);
      head = t('occ.' + key + '.head');
      share = t('occ.' + key + '.share');
    } else if (board.purposeLabel) {
      /* 직접 입력 · 어드민이 추가한 새 목적 */
      label = (en && board.purposeLabelEn) ? board.purposeLabelEn : board.purposeLabel;
      head = t('occ.custom.head', { label: label });
      share = t('occ.custom.share', { label: label });
    } else {
      label = key || t('occ.custom');
      head = t('occ.custom.head', { label: label });
      share = t('occ.custom.share', { label: label });
    }
    if (head.indexOf('occ.') === 0) head = t('occ.custom.head', { label: label });
    if (share.indexOf('occ.') === 0) share = t('occ.custom.share', { label: label });
    return {
      key: key,
      label: label,
      head: head,
      share: share,
      emoji: board.purposeEmoji || OCC_EMOJI[key] || '✏️'
    };
  };
  C.reducedMotion = function () {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ---------- 토스트 ---------- */
  C.toast = function (msg, ms) {
    var wrap = C.qs('.toast-wrap');
    if (!wrap) { wrap = C.el('div', 'toast-wrap'); document.body.appendChild(wrap); }
    var el = C.el('div', 'toast', C.esc(msg));
    el.setAttribute('role', 'status');
    wrap.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 300);
    }, ms || 2400);
  };

  /* ---------- 클립보드 / 공유 ---------- */
  C.copy = async function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        C.toast(t('common.copied'));
        return true;
      }
    } catch (e) {}
    try {
      var ta = C.el('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      C.toast(ok ? t('common.copied') : t('common.copyFail'));
      return ok;
    } catch (e2) {
      C.toast(t('common.copyFail'));
      return false;
    }
  };
  C.share = async function (data) {
    if (navigator.share) {
      try {
        await navigator.share(data);
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
      }
    }
    var ok = await C.copy(data.url);
    if (ok) C.toast(t('p3.shareFallback'));
    return ok;
  };

  /* ---------- 모달 ---------- */
  var lastFocus = null;
  var openStack = [];

  C.openModal = function (id, opts) {
    var m = typeof id === 'string' ? C.qs('#modal-' + id) || C.qs('[data-modal="' + id + '"]') : id;
    if (!m) return;
    lastFocus = document.activeElement;
    m.setAttribute('data-open', 'true');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    openStack.push(m);
    var focusable = m.querySelector('[data-autofocus]') || m.querySelector('input,textarea,button');
    if (focusable && !(opts && opts.noFocus)) {
      setTimeout(function () { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    m.dispatchEvent(new CustomEvent('clapo:open'));
  };
  C.closeModal = function (id) {
    var m = typeof id === 'string' ? C.qs('#modal-' + id) || C.qs('[data-modal="' + id + '"]') : id;
    if (!m) return;
    m.setAttribute('data-open', 'false');
    m.setAttribute('aria-hidden', 'true');
    openStack = openStack.filter(function (x) { return x !== m; });
    if (!openStack.length) document.body.style.overflow = '';
    m.dispatchEvent(new CustomEvent('clapo:close'));
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  };
  C.closeTop = function () {
    if (openStack.length) C.closeModal(openStack[openStack.length - 1]);
  };

  C.initModals = function (root) {
    root = root || document;
    C.qsa('.modal', root).forEach(function (m) {
      if (m.dataset.bound === '1') return;
      m.dataset.bound = '1';
      m.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]') || e.target.classList.contains('overlay')) {
          if (m.dataset.static === '1') return;
          C.closeModal(m);
        }
      });
    });
    if (!C._escBound) {
      C._escBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && openStack.length) {
          var top = openStack[openStack.length - 1];
          if (top.dataset.static === '1') return;
          C.closeModal(top);
        }
        if (e.key === 'Tab' && openStack.length) {
          var m = openStack[openStack.length - 1];
          var f = C.qsa('a[href],button:not([disabled]),input,textarea,select,[tabindex]:not([tabindex="-1"])', m)
            .filter(function (x) { return x.offsetParent !== null; });
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
    }
  };

  /* 확인 다이얼로그 (Promise<boolean>) */
  C.confirm = function (opts) {
    return new Promise(function (resolve) {
      var m = C.el('div', 'modal');
      m.id = 'modal-confirm';
      m.setAttribute('aria-hidden', 'false');
      m.innerHTML =
        '<div class="overlay" data-close></div>' +
        '<div class="dialog" role="dialog" aria-modal="true" style="max-width:460px">' +
        '<div class="modal-head"><h2>' + C.esc(opts.title) + '</h2>' +
        '<button class="x" data-close aria-label="' + t('common.close') + '">' + C.icon('x') + '</button></div>' +
        (opts.body ? '<p style="margin:0 0 18px;color:#5F5866;font-size:16px;line-height:1.65">' + C.esc(opts.body) + '</p>' : '') +
        (opts.checkbox ? (
          '<label style="display:flex;gap:10px;align-items:flex-start;font-size:15px;font-weight:700;color:#4C4553;line-height:1.5;margin:0 0 6px;cursor:pointer">' +
          '<input type="checkbox" id="cft-check" style="width:22px;height:22px;margin-top:2px;accent-color:#FF5A36;flex:0 0 auto">' +
          '<span>' + C.esc(opts.checkbox) + '</span></label>'
        ) : '') +
        '<div class="modal-foot">' +
        (opts.hideCancel ? '' : '<button class="btn btn-ghost" data-close>' + C.esc(opts.cancelText || t('common.cancel')) + '</button>') +
        '<button class="btn" data-ok ' + (opts.checkbox ? 'disabled' : '') + '>' + C.esc(opts.okText || t('common.confirm')) + '</button>' +
        '</div></div>';
      document.body.appendChild(m);
      C.initModals(document);
      C.openModal(m, { noFocus: false });
      var check = m.querySelector('#cft-check');
      var ok = m.querySelector('[data-ok]');
      if (check) check.addEventListener('change', function () { ok.disabled = !check.checked; });
      var settled = false;
      function done(v) {
        if (settled) return;
        settled = true;
        C.closeModal(m);
        setTimeout(function () { m.remove(); }, 50);
        resolve(v);
      }
      m.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { done(false); }); });
      ok.addEventListener('click', function () { done(true); });
      m.addEventListener('clapo:close', function once() {
        m.removeEventListener('clapo:close', once);
        if (!settled) { settled = true; resolve(false); }
      });
    });
  };

  /* ---------- 아이콘 ---------- */
  var ICONS = {
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>',
    arrow: '<svg class="ico-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    left: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg>',
    photo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/></svg>',
    share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v13M8 7l4-4 4 4"/></svg>',
    gift: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v9H4v-9M2 8h20v4H2zM12 8v13"/><path d="M12 8S9.5 3 7 4.5 8 8 12 8s5-3.5 5-3.5S14.5 3 12 8"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18M10.6 6.2A9.7 9.7 0 0 1 22 12a17 17 0 0 1-3.2 3.8M6.5 7.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.2-.9"/></svg>',
    lock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    volume: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    mute: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>',
    full: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    book: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/></svg>',
    card: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/></svg>',
    users: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.6-3.6 3.3-5.6 6.5-5.6s5.9 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 14.8c2.1.6 3.4 2.4 3.7 5.2"/></svg>',
    spark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 14 9l6.5 2L14 13l-2 6.5L10 13 3.5 11 10 9z"/></svg>',
    crown: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l4 3 5-6 5 6 4-3-2 11H5z"/></svg>',
    link: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg>',
    globe: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    dots: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
  };
  C.icon = function (name) { return ICONS[name] || ''; };

  /* ---------- 입력창 지우기(X) 버튼 ----------
     모든 텍스트 입력에 값이 있을 때만 X 버튼을 노출한다.
     - input[type=text|search|email|tel|url|password|number] / textarea 대상
     - 값 삭제 시 input·change 이벤트를 발생시켜 글자수·오류·폼 상태가 즉시 갱신
     - 클릭 후에도 해당 입력창 포커스 유지 */
  var CLEAR_INPUT_TYPES = ['text', 'search', 'email', 'tel', 'url', 'password', 'number'];

  C.attachClearButtons = function (root) {
    root = root || document;
    C.qsa('input,textarea', root).forEach(function (el) {
      if (el.dataset.clrBound === '1') return;
      if (el.tagName !== 'TEXTAREA') {
        var type = (el.getAttribute('type') || 'text').toLowerCase();
        if (CLEAR_INPUT_TYPES.indexOf(type) === -1) return;
      }
      if (el.disabled || el.readOnly) return;
      el.dataset.clrBound = '1';

      var wrap = C.el('span', 'clr-wrap' + (el.tagName === 'TEXTAREA' ? ' is-textarea' : ''));
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(el);

      var btn = C.el('button', 'clr-btn', ICONS.x);
      btn.type = 'button';
      btn.hidden = true;
      btn.tabIndex = -1;
      btn.setAttribute('data-i18n-aria', 'common.clearInput');
      btn.setAttribute('aria-label', t('common.clearInput'));
      btn.setAttribute('title', t('common.clearInput'));
      wrap.appendChild(btn);

      function sync() {
        btn.hidden = !el.value || !el.value.length;
      }
      el._clrSync = sync;

      el.addEventListener('input', sync);
      el.addEventListener('change', sync);
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (!el.value) return;
        el.value = '';
        try {
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (err) {}
        try { el.focus({ preventScroll: true }); el.setSelectionRange(0, 0); } catch (err) {}
        sync();
      });
      sync();
    });
  };

  /* 프로그램에서 값을 바꿨을 때(초기화 등) X 버튼 상태 동기화 */
  C.syncClearButtons = function (root) {
    C.qsa('input,textarea', root || document).forEach(function (el) {
      if (el._clrSync) el._clrSync();
    });
  };

  /* ---------- 언어 토글 ---------- */
  C.initLang = function () {
    C.qsa('.lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.lang === I.lang));
      b.addEventListener('click', function () {
        I.setLang(b.dataset.lang, { toast: true });
      });
    });
    I.apply(document);
    document.addEventListener('clapo:lang', function () {
      I.apply(document);
    });
  };

  /* ---------- 로고 마크 ---------- */
  C.logoMark = function () {
    return '<svg class="mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">' +
      '<path d="M13.2 25.6c-2.4-2.2-3.6-5-3.2-8 .3-2.6 2-4.4 4.6-4.6 2.2-.2 4.6 1 7 3.2" stroke="#FF5A36" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M26.8 25.6c2.4-2.2 3.6-5 3.2-8-.3-2.6-2-4.4-4.6-4.6-2.2-.2-4.6 1-7 3.2" stroke="#FFB29B" stroke-width="3.4" stroke-linecap="round"/>' +
      '<circle cx="20" cy="27.4" r="3.1" fill="#FF5A36"/></svg>';
  };

  /* ---------- 내 보드 렌더 (P1) ---------- */
  C.renderMyBoards = async function (mount) {
    var res = await global.CLAPO_STORE.listMyBoards();
    if (!res.ok || !res.boards.length) {
      mount.innerHTML = '<p style="font-size:14.5px;color:#9A93A0;margin:6px 2px 0">' + C.esc(t('p1.myboardsEmpty')) + '</p>';
      return;
    }
    var html = '<div class="myboards-head"><h3>' + C.esc(t('p1.myboards')) + '</h3><span class="count">' + res.boards.length + '</span></div><div class="mb-list">';
    res.boards.forEach(function (b) {
      html += '<a class="mb-item" href="manage.html?m=' + encodeURIComponent(b.secret) + '">' +
        '<span class="mb-avatar">' + C.esc(C.initials(b.recipient)) + '</span>' +
        '<span class="mb-body"><b>' + C.esc(b.recipient) + ' · ' + C.esc(C.purposeOf(b).label) + '</b>' +
        '<small>' + C.esc(C.today(b.createdAt)) + ' · ' + b.cards + '장 · ' + C.esc(t(b.plan === 'free' ? 'common.free' : (b.plan === 'team' ? 'price.team' : 'price.single'))) + '</small></span>' +
        '<span class="mb-go">' + C.esc(t('p1.myboardsOpen')) + ' →</span></a>';
    });
    html += '</div>';
    mount.innerHTML = html;
  };

  /* ---------- 오류 화면 ---------- */
  C.renderError = function (opts) {
    document.body.innerHTML = '';
    document.body.className = 'error-body';
    var html =
      '<div class="nav"><div class="wrap"><div class="nav-inner">' +
      '<a class="brand" href="index.html">' + C.logoMark() + 'clapo.</a>' +
      '<div class="nav-right"><div class="lang" role="group" aria-label="Language">' +
      '<button data-lang="ko" type="button">KO</button><button data-lang="en" type="button">EN</button></div>' +
      '<a class="btn btn-sm" href="index.html">' + t('err.cta') + '</a></div>' +
      '</div></div></div>' +
      '<main class="wrap"><div class="error-page">' +
      '<div class="big">' + (opts.emoji || '🎁') + '</div>' +
      '<h1>' + C.esc(opts.title) + '</h1>' +
      '<p>' + C.esc(opts.desc) + '</p>' +
      '<div class="actions"><a class="btn" href="index.html">' + t('err.cta') + '</a>' +
      '<a class="btn btn-ghost" href="new.html">' + t('nav.newBoard') + '</a></div>' +
      '</div></main>';
    document.body.innerHTML = html;
    C.initLang();
    C.initModals();
  };

  global.CLAPO = C;

  /* 입력창 지우기(X) 버튼 자동 적용 (문서 준비 후) */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { C.attachClearButtons(document); });
  } else {
    C.attachClearButtons(document);
  }
})(window);
