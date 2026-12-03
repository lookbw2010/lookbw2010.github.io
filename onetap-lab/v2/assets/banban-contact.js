/* 반반(BANBAN) — 문의 팝업 (서버 저장 0바이트)
   ─────────────────────────────────────────────────────────────────────────
   · 왜 필요한가: PC에서 `mailto:` 링크를 누르면 윈도우가 기본 메일 앱을 찾느라
     '앱 선택' 창을 띄운다. 그래서 문의는 팝업에서 주소 복사 → 내용 작성 →
     [내용 복사하기] 또는 [메일 앱으로 열기] 로 처리한다.
   · 개인정보: 입력한 제목·내용을 서버·DB·localStorage 어디에도 저장하지 않는다.
     [메일 앱으로 열기]를 누른 순간에만 사용자의 메일 앱이 열린다.
   · 쓰는 법:  BANBAN_CONTACT.open({ subject: '[반반] 제휴 문의' })
              또는 HTML에  <button data-bb-contact data-subject="...">문의</button>
              (기존 `mailto:pumss@pumss.co.kr` 링크도 자동으로 팝업으로 바뀐다)
   · 의존성 없음. 이 파일 하나만 불러오면 동작한다. */
(function () {
  'use strict';

  var EMAIL = 'pumss@pumss.co.kr';
  var DEFAULT_SUBJECT = '[반반] 문의';
  var HINT = '입력한 내용은 서버에 저장되지 않습니다. 복사해서 메일로 보내 주세요.';

  var CSS = ''
    + '.bbc-back{position:fixed;inset:0;z-index:9990;display:flex;align-items:center;justify-content:center;'
    + 'padding:20px;background:rgba(20,18,24,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);'
    + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Malgun Gothic","Noto Sans KR",sans-serif;'
    + 'overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}'
    + '.bbc-back[hidden]{display:none!important}'
    + '.bbc-card{position:relative;width:100%;max-width:560px;margin:auto;background:#FCFAF6;border-radius:22px;'
    + 'box-shadow:0 28px 80px rgba(15,12,20,.34);padding:30px 28px 26px;text-align:left;box-sizing:border-box;'
    + 'border:1px solid #E9E2D4}'
    + '.bbc-card *{box-sizing:border-box}'
    + '.bbc-x{position:absolute;right:14px;top:14px;width:44px;height:44px;border:0;border-radius:50%;'
    + 'background:#EFEAE0;color:#17161B;font-size:17px;font-weight:800;line-height:1;cursor:pointer}'
    + '.bbc-x:hover{background:#E5DFD2}'
    + '.bbc-kicker{margin:0 0 8px;font-size:12px;font-weight:900;letter-spacing:.18em;color:#B0813A}'
    + '.bbc-title{margin:0 0 8px;font-size:26px;line-height:1.3;font-weight:900;letter-spacing:-.03em;color:#17161B}'
    + '.bbc-desc{margin:0 0 18px;font-size:17px;line-height:1.7;color:#5B5F68;font-weight:500}'
    + '.bbc-mail{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 16px;margin:0 0 20px;'
    + 'border-radius:14px;background:#FFF6E8;border:1px solid #EFDFC2}'
    + '.bbc-mail b{font-size:18px;font-weight:900;color:#17161B;letter-spacing:-.01em;word-break:break-all}'
    + '.bbc-copy{min-height:44px;padding:0 16px;border-radius:11px;border:1.5px solid #DCC79C;background:#fff;'
    + 'color:#7A5B14;font-size:15px;font-weight:800;cursor:pointer}'
    + '.bbc-copy:hover{background:#FDF3E0}'
    + '.bbc-field{display:block;margin:0 0 14px}'
    + '.bbc-field span{display:block;margin:0 0 6px;font-size:14.5px;font-weight:800;color:#33323A}'
    + '.bbc-field input,.bbc-field textarea{width:100%;padding:13px 14px;border-radius:12px;border:1.5px solid #DFD8C9;'
    + 'background:#fff;color:#17161B;font-size:17px;line-height:1.6;font-family:inherit}'
    + '.bbc-field textarea{min-height:132px;resize:vertical}'
    + '.bbc-field input:focus,.bbc-field textarea:focus{outline:3px solid rgba(238,106,75,.28);border-color:#EE6A4B}'
    + '.bbc-hint{margin:0 0 18px;font-size:14.5px;line-height:1.65;color:#8C8A84;font-weight:600}'
    + '.bbc-acts{display:flex;gap:10px;flex-wrap:wrap}'
    + '.bbc-acts button{flex:1 1 190px;min-height:54px;border-radius:14px;border:0;cursor:pointer;'
    + 'font-size:17px;font-weight:900;letter-spacing:-.01em}'
    + '.bbc-primary{background:#EE6A4B;color:#fff}'
    + '.bbc-primary:hover{background:#DE5B3C}'
    + '.bbc-secondary{background:#fff;color:#17161B;border:1.5px solid #D8D1C2!important}'
    + '.bbc-secondary:hover{background:#F4F0E8}'
    + '.bbc-status{min-height:24px;margin:12px 0 0;font-size:14px;font-weight:800;color:#2E8F6E}'
    + '.bbc-status.warn{color:#B0413A}'
    + '.bbc-foot{margin:10px 0 0;font-size:14px;line-height:1.65;color:#8C8A84;font-weight:600}'
    + 'body.bbc-lock{overflow:hidden!important}'
    + '@media (max-width:520px){'
    + '.bbc-back{padding:0;align-items:flex-end}'
    + '.bbc-card{max-width:none;border-radius:22px 22px 0 0;padding:26px 18px calc(22px + env(safe-area-inset-bottom));'
    + 'max-height:94vh;overflow-y:auto}'
    + '.bbc-title{font-size:23px}'
    + '.bbc-desc{font-size:16.5px}'
    + '.bbc-acts button{flex:1 1 100%;font-size:16.5px}'
    + '}';

  var el = null, lastFocus = null, subjectEl = null, bodyEl = null, statusEl = null;

  /* ── 스크롤 잠금 ──
     · 같은 페이지에 모달·시트가 열려 있으면 그 잠금과 섞이지 않도록 사이트의 공용
       잠금 장치(window.BANBAN_SCROLL)를 'contact' 이름으로 함께 쓴다. 공용 장치는
       열린 것의 목록으로 판단하므로, 팝업을 닫아도 아래 모달이 열려 있으면 잠금이
       유지되고, 둘 다 닫히면 반드시 풀린다.
     · 이 파일 하나만 쓰는 페이지(플레이·약관)에는 공용 장치가 없으므로 기존처럼
       body.bbc-lock 클래스로 잠근다. (클래스만 더하고 빼므로 원래 상태로 돌아간다) */
  function lockPage() {
    if (window.BANBAN_SCROLL && window.BANBAN_SCROLL.lock) window.BANBAN_SCROLL.lock('contact');
    else document.body.classList.add('bbc-lock');
  }
  function unlockPage() {
    if (window.BANBAN_SCROLL && window.BANBAN_SCROLL.unlock) window.BANBAN_SCROLL.unlock('contact');
    else document.body.classList.remove('bbc-lock');
  }

  function injectCss() {
    if (document.getElementById('bbc-css')) return;
    var s = document.createElement('style');
    s.id = 'bbc-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function build() {
    injectCss();
    var back = document.createElement('div');
    back.className = 'bbc-back';
    back.id = 'bbcBack';
    back.hidden = true;
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    back.setAttribute('aria-labelledby', 'bbcTitle');
    back.innerHTML =
      '<div class="bbc-card">' +
        '<button type="button" class="bbc-x" id="bbcX" aria-label="문의 창 닫기">✕</button>' +
        '<p class="bbc-kicker">CONTACT · 반반 BANBAN</p>' +
        '<h2 class="bbc-title" id="bbcTitle">반반에 문의하기</h2>' +
        '<p class="bbc-desc">아래 주소로 메일을 보내 주세요. 제목·내용을 적은 뒤 <b>[내용 복사하기]</b>로 복사해 메일 앱이나 웹메일에 붙여넣으면 됩니다.</p>' +
        '<div class="bbc-mail"><b>' + EMAIL + '</b><button type="button" class="bbc-copy" id="bbcCopyAddr">주소 복사</button></div>' +
        '<label class="bbc-field"><span>제목</span><input id="bbcSubject" type="text" maxlength="120" autocomplete="off" placeholder="예: [반반] 브랜드 스페셜 제작 문의"></label>' +
        '<label class="bbc-field"><span>내용</span><textarea id="bbcBody" rows="5" maxlength="2000" placeholder="회사·성함·연락처와 원하시는 플레이를 적어 주세요."></textarea></label>' +
        '<p class="bbc-hint">' + HINT + '</p>' +
        '<div class="bbc-acts">' +
          '<button type="button" class="bbc-primary" id="bbcCopyAll">내용 복사하기</button>' +
          '<button type="button" class="bbc-secondary" id="bbcMailTo">메일 앱으로 열기</button>' +
        '</div>' +
        '<p class="bbc-status" id="bbcStatus" role="status" aria-live="polite"></p>' +
        '<p class="bbc-foot">영업일 기준 1~2일 안에 답변드립니다. 급한 문의는 메일 제목에 [급함]을 붙여 주세요.</p>' +
      '</div>';
    document.body.appendChild(back);

    el = back;
    subjectEl = back.querySelector('#bbcSubject');
    bodyEl = back.querySelector('#bbcBody');
    statusEl = back.querySelector('#bbcStatus');

    back.querySelector('#bbcX').addEventListener('click', close);
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    back.addEventListener('keydown', trap);
    back.querySelector('#bbcCopyAddr').addEventListener('click', function () {
      copyText(EMAIL, '주소가 복사되었습니다. ' + EMAIL);
    });
    back.querySelector('#bbcCopyAll').addEventListener('click', function () {
      copyText(mailText(), '내용이 복사되었습니다. 메일 앱·웹메일에 붙여넣어 보내 주세요.');
    });
    back.querySelector('#bbcMailTo').addEventListener('click', function () {
      var url = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subjectEl.value || DEFAULT_SUBJECT) +
        '&body=' + encodeURIComponent(bodyEl.value || '');
      try { window.location.href = url; } catch (e) {}
      say('메일 앱을 엽니다. 앱이 열리지 않으면 [내용 복사하기]로 복사해 주세요.', true);
    });
  }

  function mailText() {
    var s = (subjectEl.value || DEFAULT_SUBJECT).trim();
    var b = (bodyEl.value || '').trim();
    return '제목: ' + s + '\n\n' + (b || '(문의 내용을 적어 주세요)');
  }

  function say(msg, warn) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = 'bbc-status' + (warn ? ' warn' : '');
  }

  function copyText(text, okMsg) {
    var done = function () { say(okMsg, false); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      if (ok) done();
      else say('복사가 막혔습니다. 주소를 길게 눌러 직접 복사해 주세요.', true);
    }
  }

  function trap(e) {
    if (e.key === 'Escape') {
      /* ESC는 지금 가장 위에 떠 있는 이 팝업만 닫는다.
         (멈추지 않으면 아래 모달·플레이 방법 시트의 ESC 처리까지 같이 닫혀 버린다) */
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = el.querySelectorAll('button, input, textarea, a[href]');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function open(opts) {
    var o = opts || {};
    if (!el) build();
    lastFocus = document.activeElement;
    subjectEl.value = o.subject || DEFAULT_SUBJECT;
    bodyEl.value = o.body || '';
    say('', false);
    el.hidden = false;
    lockPage();
    try { subjectEl.focus({ preventScroll: true }); } catch (e) {}
  }

  function close() {
    if (!el || el.hidden) return;
    el.hidden = true;
    unlockPage();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* 기존 mailto 링크·[data-bb-contact] 버튼을 모두 팝업으로 연결한다. */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-bb-contact],a[href^="mailto:"],a[href^="MAILTO:"]');
    if (!t) return;
    if (t.hasAttribute('download') || t.target === '_blank') return;
    var href = t.getAttribute('href') || '';
    if (href && href.toLowerCase().indexOf('mailto:') !== 0 && !t.hasAttribute('data-bb-contact')) return;
    var addr = (href.replace(/^mailto:/i, '').split('?')[0] || '').toLowerCase();
    if (href && addr && addr !== EMAIL) return;      /* 다른 주소는 그대로 둔다 */
    e.preventDefault();
    var subject = t.getAttribute('data-subject') || '';
    if (!subject && href) {
      var q = href.split('?')[1] || '';
      var m = /(?:^|&)subject=([^&]*)/.exec(q);
      if (m) { try { subject = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (err) { subject = ''; } }
    }
    open({ subject: subject || DEFAULT_SUBJECT });
  });

  window.BANBAN_CONTACT = { open: open, close: close, email: EMAIL };
})();
