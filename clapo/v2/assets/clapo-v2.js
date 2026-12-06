/* ==========================================================================
   CLAPO V2 — 한국어판 전면 무료 · 보드 목적별 선물 제휴 매칭 · B2B 문의
   --------------------------------------------------------------------------
   · V1(clapo/)은 건드리지 않고 v2/ 에서만 쓰는 추가 모듈입니다.
   · 저장소(localStorage)
       clapo_v2_affiliates     목적별 추천 상품(어드민 [🎁 선물·제휴 매칭]이 편집)
       clapo_v2_b2b_inquiries  B2B 문의 접수(어드민 [🏢 B2B 문의·세팅]이 확인)
       clapo_v2_b2b_setting    고객사 로고·컬러·환영 문구 세팅(3분 세팅)
   · P5(포장 직후) · P6(선물 열기 마지막) 하단 슬롯과 B2B 4칸 문의 모달을 만듭니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var AFF_KEY = 'clapo_v2_affiliates';
  var B2B_KEY = 'clapo_v2_b2b_inquiries';
  var SET_KEY = 'clapo_v2_b2b_setting';

  var PURPOSE_LABEL = {
    promotion: '승진', farewell: '퇴사', birthday: '생일', thanks: '감사',
    welcome: '신입 환영', wedding: '결혼', baby: '출산',
    graduation: '합격·졸업', anniversary: '기념일', all: '공통'
  };

  /* 기본 샘플 데이터 — 실제 제휴 링크는 어드민 [🎁 선물·제휴 매칭]에서 교체합니다. */
  var KAKAO = 'https://gift.kakao.com/';
  var MODAKSO = 'https://search.shopping.naver.com/search/all?query=%EB%AA%A8%EB%8B%A5%EC%86%8C';
  var COUPANG = 'https://www.coupang.com/';

  var DEFAULTS = [
    { id: 'af_birthday_kakao', purpose: 'birthday', channel: '카카오 선물하기', title: '생일 축하 케이크 + 꽃 배송', price: '₩29,000~', url: KAKAO, active: true },
    { id: 'af_birthday_modakso', purpose: 'birthday', channel: '모닥소 스마트스토어', title: '감성 캔들·디퓨저 소품 세트', price: '₩12,900~', url: MODAKSO, active: true },

    { id: 'af_grad_kakao', purpose: 'graduation', channel: '카카오 선물하기', title: '합격·졸업 축하 꽃다발', price: '₩25,000~', url: KAKAO, active: true },
    { id: 'af_grad_coupang', purpose: 'graduation', channel: '쿠팡 파트너스', title: '졸업 기념 머그·문구 세트', price: '₩15,900~', url: COUPANG, active: true },

    { id: 'af_wedding_modakso', purpose: 'wedding', channel: '모닥소 스마트스토어', title: '결혼 축하 캔들·꽃 소품', price: '₩18,000~', url: MODAKSO, active: true },
    { id: 'af_wedding_kakao', purpose: 'wedding', channel: '카카오 선물하기', title: '축하 화환·꽃 배송', price: '₩45,000~', url: KAKAO, active: true },

    { id: 'af_anniv_modakso', purpose: 'anniversary', channel: '모닥소 스마트스토어', title: '기념일 캔들·디퓨저 세트', price: '₩16,900~', url: MODAKSO, active: true },
    { id: 'af_anniv_kakao', purpose: 'anniversary', channel: '카카오 선물하기', title: '기념일 케이크 배송', price: '₩27,000~', url: KAKAO, active: true },

    { id: 'af_farewell_coupang', purpose: 'farewell', channel: '쿠팡 파트너스', title: '퇴사 기념 커피 기프티콘', price: '₩5,000~', url: COUPANG, active: true },
    { id: 'af_farewell_modakso', purpose: 'farewell', channel: '모닥소 스마트스토어', title: '떠나는 동료 감사 카드·소품', price: '₩9,900~', url: MODAKSO, active: true },

    { id: 'af_promotion_coupang', purpose: 'promotion', channel: '쿠팡 파트너스', title: '승진 축하 커피 기프티콘', price: '₩5,000~', url: COUPANG, active: true },
    { id: 'af_promotion_modakso', purpose: 'promotion', channel: '모닥소 스마트스토어', title: '새 자리 책상 소품 세트', price: '₩13,500~', url: MODAKSO, active: true },

    { id: 'af_thanks_coupang', purpose: 'thanks', channel: '쿠팡 파트너스', title: '감사 커피·차 기프티콘', price: '₩4,500~', url: COUPANG, active: true },
    { id: 'af_thanks_modakso', purpose: 'thanks', channel: '모닥소 스마트스토어', title: '감사 손편지 카드 세트', price: '₩8,500~', url: MODAKSO, active: true },

    { id: 'af_baby_kakao', purpose: 'baby', channel: '카카오 선물하기', title: '출산 축하 백일·돌 선물', price: '₩39,000~', url: KAKAO, active: true },
    { id: 'af_baby_modakso', purpose: 'baby', channel: '모닥소 스마트스토어', title: '아기 방 감성 소품', price: '₩14,000~', url: MODAKSO, active: true },

    { id: 'af_welcome_kakao', purpose: 'welcome', channel: '카카오 선물하기', title: '신입 환영 웰컴 키트', price: '₩19,000~', url: KAKAO, active: true },
    { id: 'af_welcome_coupang', purpose: 'welcome', channel: '쿠팡 파트너스', title: '신입 웰컴 굿즈(머그·노트)', price: '₩12,000~', url: COUPANG, active: true },

    { id: 'af_all_kakao', purpose: 'all', channel: '카카오 선물하기', title: '오늘 마음에 맞는 선물 큐레이션', price: '₩10,000~', url: KAKAO, active: true },
    { id: 'af_all_modakso', purpose: 'all', channel: '모닥소 스마트스토어', title: '감성 소품·꽃·캔들 모음', price: '₩12,900~', url: MODAKSO, active: true },
    { id: 'af_all_coupang', purpose: 'all', channel: '쿠팡 파트너스', title: '커피·기프티콘 실속 선물', price: '₩4,500~', url: COUPANG, active: true }
  ];

  /* 제휴 채널별 표준 대가성 고지 — 공정위·쿠팡 파트너스 기준 문구를 그대로 씁니다. */
  var CHANNEL_NOTICE = {
    '쿠팡 파트너스': '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    '카카오 선물하기': '카카오 선물하기 제휴 링크로, 구매 시 CLAPO(토브로스)가 일정액의 수수료를 제공받습니다.',
    '모닥소 스마트스토어': '네이버 쇼핑 파트너(스마트스토어) 제휴 링크로, 구매 시 CLAPO(토브로스)가 일정액의 수수료를 제공받습니다.'
  };

  function esc(s) {
    if (global.CLAPO && global.CLAPO.esc) return global.CLAPO.esc(s);
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null || raw === '') return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function uid(prefix) {
    var t = (global.CLAPO_STORE && global.CLAPO_STORE.token) ? global.CLAPO_STORE.token(10) : String(Date.now());
    return prefix + t;
  }
  function normalizeAffiliate(a, i) {
    return {
      id: String(a && a.id ? a.id : 'af_' + i),
      purpose: String(a && a.purpose ? a.purpose : 'all'),
      channel: String(a && a.channel ? a.channel : '').slice(0, 40),
      title: String(a && a.title ? a.title : '').slice(0, 70),
      price: String(a && a.price ? a.price : '').slice(0, 24),
      url: String(a && a.url ? a.url : '#').slice(0, 400),
      active: !(a && a.active === false),
      order: (a && typeof a.order === 'number') ? a.order : i
    };
  }

  /* ---------- 제휴 상품 저장소 ---------- */
  function loadAffiliates() {
    var arr = readJSON(AFF_KEY, null);
    if (!Array.isArray(arr)) {
      arr = DEFAULTS.map(function (d, i) { return normalizeAffiliate(d, i); });
      writeJSON(AFF_KEY, arr);
      return arr;
    }
    return arr.map(normalizeAffiliate).sort(function (a, b) { return a.order - b.order; })
      .map(function (a, i) { a.order = i; return a; });
  }
  function saveAffiliates(list) {
    var clean = (list || []).map(normalizeAffiliate).map(function (a, i) { a.order = i; return a; });
    var ok = writeJSON(AFF_KEY, clean);
    return { ok: ok, list: clean };
  }
  function resetAffiliates() {
    var arr = DEFAULTS.map(function (d, i) { return normalizeAffiliate(d, i); });
    writeJSON(AFF_KEY, arr);
    return arr;
  }

  function purposeIdOf(board) {
    if (!board) return 'all';
    var key = String(board.occasion || '');
    if (!key || key === 'custom') return 'all';
    if (Object.prototype.hasOwnProperty.call(PURPOSE_LABEL, key)) return key;
    return 'all';
  }
  function purposeLabelOf(board, id) {
    if (board && board.purposeLabel && purposeIdOf(board) === 'all') return board.purposeLabel;
    return PURPOSE_LABEL[id] || '공통';
  }
  function pickAffiliates(purposeId, max) {
    var all = loadAffiliates().filter(function (a) { return a.active && a.title && a.url; });
    var hit = all.filter(function (a) { return a.purpose === purposeId; });
    var rest = all.filter(function (a) { return a.purpose === 'all'; });
    var out = [];
    hit.concat(rest).forEach(function (a) {
      if (out.length >= (max || 3)) return;
      if (out.some(function (x) { return x.id === a.id; })) return;
      out.push(a);
    });
    if (!out.length) out = all.slice(0, max || 3);
    return out;
  }

  /* ---------- 슬롯 마크업 ---------- */
  function slotHTML(board, opts) {
    opts = opts || {};
    var pid = purposeIdOf(board);
    var items = pickAffiliates(pid, opts.max || 3);
    var label = purposeLabelOf(board, pid);
    var cards = items.map(function (a) {
      return '<a class="gift-card" href="' + esc(a.url) + '" target="_blank" rel="sponsored noopener noreferrer">' +
        '<span class="gc-ch">' + esc(a.channel) + '</span>' +
        '<b class="gc-title">' + esc(a.title) + '</b>' +
        (a.price ? '<span class="gc-price">' + esc(a.price) + '</span>' : '') +
        '<span class="gc-go">선물 보기</span></a>';
    }).join('');
    if (!cards) {
      cards = '<p class="gift-empty">지금은 추천 선물을 준비 중이에요. 곧 이 자리에 어울리는 선물이 나타납니다.</p>';
    }
    /* 대가성 고지는 제목 바로 아래에 둡니다 — 모바일에서 스크롤 없이 보이도록. */
    var seen = {};
    var notices = items.map(function (a) { return String(a.channel || '').trim(); })
      .filter(function (ch) { if (!ch || seen[ch]) return false; seen[ch] = 1; return true; })
      .map(function (ch) {
        return CHANNEL_NOTICE[ch] || (ch + ' 제휴 링크로, 구매 시 CLAPO(토브로스)가 일정액의 수수료를 제공받습니다.');
      });
    var noticeHTML = notices.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
    return '' +
      '<div class="gs-head">' +
        '<b>🎁 마음과 함께 가벼운 선물 보내기</b>' +
        '<span>이 순간에 어울리는 선물을 골라 봤어요</span>' +
        '<span class="gs-purpose">' + esc(label) + ' 추천</span>' +
      '</div>' +
      '<div class="gift-disclosure" role="note" aria-label="제휴 대가성 안내">' +
        '<span class="gd-tag">광고·제휴 고지</span>' +
        '<div class="gd-body">' +
          '<b>이 영역의 상품은 제휴(어필리에이트) 링크입니다. 구매가 이루어지면 CLAPO(토브로스)가 일정액의 수수료를 제공받습니다.</b>' +
          noticeHTML +
        '</div>' +
      '</div>' +
      '<div class="gift-cards">' + cards + '</div>' +
      '<p class="gift-note">상품 가격·배송·교환·환불은 판매처 기준입니다.</p>' +
      '<div class="adslot">' +
        '<span class="ad-tag">AD</span>' +
        '<div class="ad-body"><b>하단 배너 광고 지면</b><span>한국어판은 전면 무료로 운영되며, 이 지면의 광고가 서버·운영 비용을 댑니다.</span></div>' +
        '<a class="ad-cta" href="mailto:support@clapo.io?subject=CLAPO%20%EA%B4%91%EA%B3%A0%20%EC%A7%80%EB%A9%B4%20%EB%AC%B8%EC%9D%98">지면 문의</a>' +
      '</div>';
  }

  function mountGiftSlot(el, board, opts) {
    if (!el) return false;
    if (board && board.locale && board.locale !== 'ko') { el.hidden = true; el.innerHTML = ''; return false; }
    el.hidden = false;
    el.innerHTML = slotHTML(board, opts);
    return true;
  }

  /* ---------- P6 선물 추천 시트 ---------- */
  function ensureGiftModal() {
    if (qs('#modal-gift')) return qs('#modal-gift');
    var html = '' +
      '<div class="modal" id="modal-gift" data-modal="gift" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="gift-modal-title">' +
        '<div class="overlay" data-close></div>' +
        '<div class="dialog" style="max-width:640px">' +
          '<div class="modal-head">' +
            '<div><h2 id="gift-modal-title">🎁 마음과 함께 가는 선물</h2>' +
            '<p>이 선물에 어울리는 것만 골랐어요</p></div>' +
            '<button class="x" type="button" data-close aria-label="닫기">' + (global.CLAPO ? global.CLAPO.icon('x') : '×') + '</button>' +
          '</div>' +
          '<div id="gift-modal-body"></div>' +
        '</div>' +
      '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (global.CLAPO && global.CLAPO.initModals) global.CLAPO.initModals(document);
    return qs('#modal-gift');
  }
  function openGiftSheet(board) {
    ensureGiftModal();
    var body = qs('#gift-modal-body');
    body.innerHTML = '<div class="gift-slot compact" style="border-top:none;padding-top:0;margin-top:0"></div>';
    mountGiftSlot(body.querySelector('.gift-slot'), board);
    if (global.CLAPO) global.CLAPO.openModal('gift');
  }

  /* ---------- B2B 4칸 문의 ---------- */
  var B2B_PURPOSE = [
    { v: 'welcome', t: '① 신입 환영', s: '새로 오신 분 소개' },
    { v: 'founding', t: '② 창립기념', s: '회사·팀 기념일' },
    { v: 'farewell', t: '③ 퇴사 송별', s: '떠나는 분께' },
    { v: 'etc', t: '④ 기타', s: '행사·이벤트' }
  ];
  var B2B_PKG = [
    { v: 's', t: '~50명', s: '부서·소규모 팀' },
    { v: 'm', t: '50~200명', s: '지점·사업부' },
    { v: 'l', t: '200명 이상', s: '전사·대규모 행사' },
    { v: 'tbd', t: '아직 미정', s: '규모부터 상담' }
  ];
  var B2B_SCHEDULE = [
    { v: 'w2', t: '2주 이내' },
    { v: 'm1', t: '1개월 이내' },
    { v: 'm3', t: '2~3개월 이내' },
    { v: 'tbd', t: '일정 미정' }
  ];
  var b2bState = { purpose: '', pkg: '', schedule: '', date: '' };

  /* 금액은 화면에 노출하지 않고, 인원·규모에 맞춘 상담 요약만 보여 줍니다. */
  function quoteOf(scale) {
    if (scale === 'l') {
      return {
        name: '200명 이상 규모',
        lines: ['다중 보드·브랜드 화이트라벨 설계', '현장 스크린 송출·촬영본·전담 담당자', '규모에 맞춘 견적을 영업일 1일 안에 회신']
      };
    }
    if (scale === 'm') {
      return {
        name: '50~200명 규모',
        lines: ['보드 1개 이상 · 브랜드 로고·컬러 적용', '현장 스크린 송출 협의 · 기념 PDF', '규모에 맞춘 견적을 영업일 1일 안에 회신']
      };
    }
    if (scale === 'tbd') {
      return {
        name: '규모 미정',
        lines: ['행사 목적·일정부터 상담', '규모에 맞는 구성과 견적 제안', '영업일 1일 안에 회신']
      };
    }
    return {
      name: '~50명 규모',
      lines: ['보드 1개 · 브랜드 로고·컬러 적용', '기념 PDF · 링크 배포 문구·안내 카드', '규모에 맞춘 견적을 영업일 1일 안에 회신']
    };
  }

  function chipHTML(group, items) {
    return items.map(function (o) {
      return '<button type="button" class="b2b-chip" role="radio" aria-checked="false" data-b2b-' + group + '="' + o.v + '" aria-pressed="false">' +
        '<span>' + esc(o.t) + '<small>' + esc(o.s || '') + '</small></span></button>';
    }).join('');
  }

  function b2bFormHTML() {
    return '' +
      '<p class="b2b-lead">4가지만 골라 주시면 토브로스 담당자가 인원·규모에 맞는 견적 초안을 영업일 1일 안에 보내 드려요.</p>' +
      '<div class="b2b-step" data-step="purpose">' +
        '<p class="b2b-q"><span class="n">1</span>어떤 이벤트인가요?</p>' +
        '<div class="b2b-chips" role="radiogroup" aria-label="목적">' + chipHTML('purpose', B2B_PURPOSE) + '</div>' +
        '<p class="b2b-err">이벤트 목적을 하나 골라 주세요.</p>' +
      '</div>' +
      '<div class="b2b-step" data-step="pkg">' +
        '<p class="b2b-q"><span class="n">2</span>행사 인원·규모가 어떻게 되나요?</p>' +
        '<div class="b2b-chips" role="radiogroup" aria-label="인원·규모">' + chipHTML('pkg', B2B_PKG) + '</div>' +
        '<p class="b2b-err">인원·규모를 하나 골라 주세요.</p>' +
      '</div>' +
      '<div class="b2b-step" data-step="schedule">' +
        '<p class="b2b-q"><span class="n">3</span>희망 일정은 언제인가요?</p>' +
        '<div class="b2b-chips" role="radiogroup" aria-label="희망 일정">' + chipHTML('schedule', B2B_SCHEDULE) + '</div>' +
        '<div class="field" style="margin-top:12px"><label for="b2b-date">희망 날짜 <span class="hint">선택</span></label>' +
        '<input type="date" id="b2b-date" autocomplete="off"></div>' +
        '<p class="b2b-err">희망 일정을 하나 골라 주세요.</p>' +
      '</div>' +
      '<div class="b2b-step" data-step="company">' +
        '<p class="b2b-q"><span class="n">4</span>회사와 담당자를 알려 주세요</p>' +
        '<div class="field"><label for="b2b-company">회사명</label>' +
          '<input type="text" id="b2b-company" maxlength="40" autocomplete="organization" placeholder="예: 토브로스">' +
          '<p class="err">회사명을 입력해 주세요.</p></div>' +
        '<div class="b2b-row">' +
          '<div class="field"><label for="b2b-contact">담당자 연락처</label>' +
            '<input type="tel" id="b2b-contact" maxlength="24" autocomplete="tel" placeholder="010-0000-0000">' +
            '<p class="err">연락처를 입력해 주세요.</p></div>' +
          '<div class="field"><label for="b2b-email">이메일</label>' +
            '<input type="email" id="b2b-email" maxlength="80" autocomplete="email" placeholder="name@company.com">' +
            '<p class="err">이메일을 확인해 주세요.</p></div>' +
        '</div>' +
      '</div>' +
      '<div id="b2b-quote-live"></div>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-ghost" type="button" data-close>취소</button>' +
        '<button class="btn" type="button" id="b2b-submit">견적 초안 받기</button>' +
      '</div>' +
      '<p class="b2b-fine">입력한 내용은 이 브라우저(localStorage)에 접수 초안으로 저장되며, [토브로스에 메일로 보내기]를 누르면 메일 앱에서 support@clapo.io 로 전달됩니다. 운영: 토브로스</p>';
  }

  function ensureB2BModal() {
    if (qs('#modal-b2b')) return;
    var html = '' +
      '<div class="modal" id="modal-b2b" data-modal="b2b" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="b2b-title">' +
        '<div class="overlay" data-close></div>' +
        '<div class="dialog b2b-dialog">' +
          '<div class="modal-head">' +
            '<div><h2 id="b2b-title">🏢 기업·단체 맞춤 이벤트 문의</h2><p>사내 행사·창립기념·퇴사 송별을 브랜드답게</p></div>' +
            '<button class="x" type="button" data-close aria-label="닫기">' + (global.CLAPO ? global.CLAPO.icon('x') : '×') + '</button>' +
          '</div>' +
          '<div id="b2b-body"></div>' +
        '</div>' +
      '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (global.CLAPO && global.CLAPO.initModals) global.CLAPO.initModals(document);
    bindB2B();
  }

  function setChip(step, group, value) {
    b2bState[group] = value;
    qsa('[data-b2b-' + group + ']', qs('#modal-b2b')).forEach(function (b) {
      var on = b.getAttribute('data-b2b-' + group) === value;
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-checked', String(on));
    });
    var box = qs('[data-step="' + step + '"]');
    if (box) box.classList.remove('invalid');
    updateLiveQuote();
  }

  function updateLiveQuote() {
    var box = qs('#b2b-quote-live');
    if (!box) return;
    if (!b2bState.pkg) { box.innerHTML = ''; return; }
    var q = quoteOf(b2bState.pkg);
    box.innerHTML = '<div class="b2b-quote"><b>상담 요약 · ' + esc(q.name) + '</b>' +
      q.lines.map(function (l) { return '<span>· ' + esc(l) + '</span>'; }).join('') +
      '<span>· 희망 일정: ' + esc((B2B_SCHEDULE.filter(function (s) { return s.v === b2bState.schedule; })[0] || {}).t || '미정') +
      (b2bState.date ? ' · ' + esc(b2bState.date) : '') + '</span></div>';
  }

  function saveInquiry(obj) {
    var list = readJSON(B2B_KEY, []);
    if (!Array.isArray(list)) list = [];
    list.unshift(obj);
    if (list.length > 200) list.length = 200;
    writeJSON(B2B_KEY, list);
    return list;
  }

  function b2bSubmit() {
    var bad = false;
    if (!b2bState.purpose) { qs('[data-step="purpose"]').classList.add('invalid'); bad = true; }
    if (!b2bState.pkg) { qs('[data-step="pkg"]').classList.add('invalid'); bad = true; }
    if (!b2bState.schedule) { qs('[data-step="schedule"]').classList.add('invalid'); bad = true; }
    var company = qs('#b2b-company').value.trim();
    var contact = qs('#b2b-contact').value.trim();
    var email = qs('#b2b-email').value.trim();
    var stepC = qs('[data-step="company"]');
    var okCompany = true;
    function flag(input, good) {
      var field = input.closest('.field');
      field.classList.toggle('invalid', !good);
      if (!good) okCompany = false;
    }
    flag(qs('#b2b-company'), !!company);
    flag(qs('#b2b-contact'), contact.length >= 7);
    flag(qs('#b2b-email'), /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email));
    if (!okCompany) bad = true;
    stepC.classList.toggle('invalid', !okCompany);
    if (bad) {
      var first = qs('#modal-b2b .b2b-step.invalid');
      if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center' });
      return;
    }
    var q = quoteOf(b2bState.pkg);
    var inq = {
      id: uid('b2b_'),
      createdAt: new Date().toISOString(),
      purpose: b2bState.purpose,
      purposeLabel: (B2B_PURPOSE.filter(function (p) { return p.v === b2bState.purpose; })[0] || {}).t || b2bState.purpose,
      pkg: b2bState.pkg,
      pkgLabel: q.name,
      price: '',
      schedule: b2bState.schedule,
      scheduleLabel: (B2B_SCHEDULE.filter(function (s) { return s.v === b2bState.schedule; })[0] || {}).t || '미정',
      date: b2bState.date || '',
      company: company,
      contact: contact,
      email: email,
      status: 'new',
      source: (qs('#app-view') ? 'admin' : 'web'),
      quote: q
    };
    var stored = saveInquiry(inq);
    b2bState.last = inq;
    renderB2BDone(inq, stored.length);
  }

  function renderB2BDone(inq, total) {
    var body = qs('#b2b-body');
    body.innerHTML = '' +
      '<div class="b2b-done"><div class="big">🎉</div>' +
      '<h2>문의 내용을 저장했어요</h2>' +
      '<p>[토브로스에 메일로 보내기]를 누르면 메일 앱에 내용이 채워집니다.<br>보내 주시면 토브로스 담당자가 영업일 1일 안에 회신드려요.</p>' +
      '<div class="b2b-ticket">접수번호 ' + esc(inq.id) + '</div>' +
      '<div class="b2b-quote" style="text-align:left"><b>' + esc(inq.pkgLabel) + '</b>' +
        inq.quote.lines.map(function (l) { return '<span>· ' + esc(l) + '</span>'; }).join('') +
        '<span>· 목적: ' + esc(inq.purposeLabel) + ' · 희망 일정: ' + esc(inq.scheduleLabel) + (inq.date ? ' (' + esc(inq.date) + ')' : '') + '</span>' +
        '<span>· 담당자: ' + esc(inq.company) + ' / ' + esc(inq.contact) + ' / ' + esc(inq.email) + '</span>' +
        '<span>· 회신: 영업일 기준 1일 안 · 운영 토브로스</span>' +
      '</div></div>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-ghost" type="button" data-close>닫기</button>' +
        '<a class="btn" href="mailto:support@clapo.io?subject=' + encodeURIComponent('[CLAPO B2B] ' + inq.company + ' · ' + inq.pkgLabel + ' · 토브로스 문의') +
        '&amp;body=' + encodeURIComponent('접수번호: ' + inq.id + '\n회사명: ' + inq.company + '\n담당자: ' + inq.contact + '\n이메일: ' + inq.email +
          '\n목적: ' + inq.purposeLabel + '\n인원·규모: ' + inq.pkgLabel + '\n희망 일정: ' + inq.scheduleLabel + (inq.date ? ' ' + inq.date : '')) +
        '">토브로스에 메일로 보내기</a>' +
      '</div>';
    if (global.CLAPO) {
      global.CLAPO.initModals(document);
      if (global.CLAPO.attachClearButtons) global.CLAPO.attachClearButtons(body);
      global.CLAPO.toast('문의 초안이 저장됐어요 · 접수번호 ' + inq.id, 3200);
    }
    var wrap = qs('#modal-b2b .dialog');
    if (wrap && wrap.scrollTo) wrap.scrollTo({ top: 0 });
  }

  function bindB2B() {
    var modal = qs('#modal-b2b');
    /* 주의: CLAPO.initModals 가 dataset.bound 를 먼저 쓰므로 별도 플래그를 쓴다. */
    if (!modal || modal.dataset.v2bound === '1') return;
    modal.dataset.v2bound = '1';
    modal.addEventListener('click', function (e) {
      var b = e.target.closest('[data-b2b-purpose],[data-b2b-pkg],[data-b2b-schedule]');
      if (!b) return;
      if (b.hasAttribute('data-b2b-purpose')) setChip('purpose', 'purpose', b.getAttribute('data-b2b-purpose'));
      else if (b.hasAttribute('data-b2b-pkg')) setChip('pkg', 'pkg', b.getAttribute('data-b2b-pkg'));
      else setChip('schedule', 'schedule', b.getAttribute('data-b2b-schedule'));
    });
    modal.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'b2b-date') { b2bState.date = e.target.value || ''; updateLiveQuote(); }
    });
    modal.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'b2b-submit') b2bSubmit();
    });
  }

  function openB2B() {
    ensureB2BModal();
    b2bState = { purpose: '', pkg: '', schedule: '', date: '' };
    qs('#b2b-body').innerHTML = b2bFormHTML();
    if (global.CLAPO) {
      global.CLAPO.initModals(document);
      if (global.CLAPO.attachClearButtons) global.CLAPO.attachClearButtons(qs('#b2b-body'));
      global.CLAPO.openModal('b2b');
    }
    var box = qs('#modal-b2b .dialog');
    if (box && box.scrollTo) box.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 언어판 표시 ---------- */
  function isKo() { return !global.CLAPO_I18N || global.CLAPO_I18N.lang === 'ko'; }
  function applyLocale(root) {
    var ko = isKo();
    qsa('.v2-ko-only', root || document).forEach(function (el) { el.hidden = !ko; });
    qsa('.v2-en-only', root || document).forEach(function (el) { el.hidden = ko; });
  }

  /* ---------- 버전 배지 ---------- */
  function mountBadge() {
    var ko = isKo();
    qsa('.brand').forEach(function (b) {
      if (b.querySelector('.v2-chip')) return;
      b.insertAdjacentHTML('afterend',
        '<span class="v2-chip" title="CLAPO V2' + (ko ? ' · 한국 무료판' : '') + '"><b>V2</b>' +
        (ko ? '<span class="v2-free">한국 무료판</span>' : '') + '</span>');
    });
  }

  var V2 = {
    KEYS: { affiliates: AFF_KEY, b2b: B2B_KEY, setting: SET_KEY },
    DEFAULT_AFFILIATES: DEFAULTS.map(function (d, i) { return normalizeAffiliate(d, i); }),
    PURPOSE_LABEL: PURPOSE_LABEL,
    loadAffiliates: loadAffiliates,
    saveAffiliates: saveAffiliates,
    resetAffiliates: resetAffiliates,
    purposeIdOf: purposeIdOf,
    purposeLabelOf: purposeLabelOf,
    pickAffiliates: pickAffiliates,
    slotHTML: slotHTML,
    mountGiftSlot: mountGiftSlot,
    openGiftSheet: openGiftSheet,
    openB2B: openB2B,
    saveInquiry: saveInquiry,
    inquiries: function () {
      var l = readJSON(B2B_KEY, []);
      return Array.isArray(l) ? l : [];
    },
    writeInquiries: function (list) {
      var clean = Array.isArray(list) ? list.slice(0, 200) : [];
      writeJSON(B2B_KEY, clean);
      return clean;
    },
    loadSetting: function () { return readJSON(SET_KEY, null); },
    saveSetting: function (obj) { writeJSON(SET_KEY, obj); return obj; },
    isKo: isKo,
    applyLocale: applyLocale,
    mountBadge: mountBadge
  };
  global.CLAPO_V2 = V2;

  /* 전역 위임: 어느 화면이든 [data-b2b] 버튼이면 B2B 모달을 엽니다. */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-b2b]') : null;
    if (!t) return;
    e.preventDefault();
    openB2B();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { applyLocale(document); });
  } else {
    applyLocale(document);
  }
  document.addEventListener('clapo:lang', function () { applyLocale(document); });
})(window);
