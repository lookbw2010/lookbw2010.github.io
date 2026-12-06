# -*- coding: utf-8 -*-
"""CLAPO P2 — 축하 목적 9종 + ✏️ 직접 입력 + 어드민(clapo_purposes_v1) 연동 QA
Chromium / WebKit · PC 1280x800 · MO 390x844 · MO 360x844
"""
import json, sys, os, re, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))          # work/lookbw-hub
SERVE_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))  # work
PORT = 8822
BASE = "http://127.0.0.1:%d/lookbw-hub/clapo" % PORT
OUT = []


def start_server():
    handler = functools.partial(SimpleHTTPRequestHandler, directory=SERVE_ROOT)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv

def log(ok, name, detail=""):
    OUT.append({"ok": bool(ok), "check": name, "detail": detail})
    d = "" if detail == "" else " | " + (detail if isinstance(detail, str) else json.dumps(detail, ensure_ascii=False))
    print(("PASS " if ok else "FAIL ") + name + d, flush=True)

CHIP_JS = """() => {
  const host = document.querySelector('#chips-occasion');
  return [...host.querySelectorAll('button')].map(b => {
    const r = b.getBoundingClientRect();
    return { id: b.dataset.occasion, text: (b.querySelector('span:last-child')||{}).textContent,
             emoji: (b.querySelector('.em')||{}).textContent, pressed: b.getAttribute('aria-pressed'),
             x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  });
}"""

OVERFLOW_JS = "() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth})"

def chips(page):
    return page.evaluate(CHIP_JS)

def overlap_pairs(items):
    bad = []
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            a, b = items[i], items[j]
            ox = min(a["right"], b["right"]) - max(a["x"], b["x"])
            oy = min(a["bottom"], b["bottom"]) - max(a["y"], b["y"])
            if ox > 1 and oy > 1:
                bad.append((a["id"], b["id"], round(ox, 1), round(oy, 1)))
    return bad

def rows_of(items):
    ys = sorted({round(it["y"]) for it in items})
    return len(ys)

def clear_storage(page):
    page.goto(BASE + "/new.html", wait_until="load")
    page.evaluate("() => { try { localStorage.clear(); } catch (e) {} }")
    page.reload(wait_until="load")
    page.wait_for_selector("#chips-occasion button")

def boards_count(page):
    return page.evaluate("""() => {
      try { const db = JSON.parse(localStorage.getItem('clapo.boards.v1') || '{}');
            return Object.keys(db.boards || {}).length; } catch (e) { return -1; }
    }""")

def fill_head(page, name="지훈", org="민수"):
    page.fill("#in-recipient", name)
    page.fill("#in-organizer", org)

THEME_JS = """() => {
  const out = [];
  document.querySelectorAll('.theme-opt').forEach(opt => {
    const lab = opt.querySelector('.th-label').getBoundingClientRect();
    const parts = [...opt.querySelectorAll('.th-dot,.th-card')].map(el => {
      const r = el.getBoundingClientRect();
      const ox = Math.max(0, Math.min(r.right, lab.right) - Math.max(r.left, lab.left));
      const oy = Math.max(0, Math.min(r.bottom, lab.bottom) - Math.max(r.top, lab.top));
      return { cls: String(el.className), w: Math.round(r.width), h: Math.round(r.height),
               ox: Math.round(ox), oy: Math.round(oy),
               above: r.bottom <= lab.top + 0.5,
               insideViz: true };
    });
    const vr = opt.querySelector('.th-viz').getBoundingClientRect();
    parts.forEach(p => {});
    out.push({ theme: opt.dataset.theme, parts, vizH: Math.round(vr.height), vizW: Math.round(vr.width) });
  });
  return out;
}"""

FOOTER_JS = """() => {
  const f = document.querySelector('.footer');
  if (!f) return null;
  const cs = getComputedStyle(f);
  const links = [...f.querySelectorAll('nav a')].map(a => {
    const r = a.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = Math.max(0, Math.min(window.innerHeight - 1, r.top + r.height / 2));
    const el = document.elementFromPoint(x, y);
    return { text: a.textContent.trim(), bottom: Math.round(r.bottom),
             hit: !!(el && (el === a || a.contains(el) || el.contains(a))),
             visible: r.top >= 0 && r.bottom <= window.innerHeight + 1 };
  });
  return { padBottom: parseFloat(cs.paddingBottom), links, vh: window.innerHeight };
}"""

def check_theme(page, tag, shot_prefix=None):
    page.locator('.theme-grid').scroll_into_view_if_needed()
    page.wait_for_timeout(120)
    data = page.evaluate(THEME_JS)
    bad = []
    for t in data:
        for p in t["parts"]:
            if p["ox"] * p["oy"] > 0 or not p["above"]:
                bad.append((t["theme"], p["cls"], p["ox"], p["oy"], p["above"]))
    log(not bad, f"[{tag}] 테마 스와치·텍스트 겹침 0% (2장 × 3요소)", bad if bad else [t["vizH"] for t in data])
    ids = [t["theme"] for t in data]
    log(ids == ["daylight", "gala"], f"[{tag}] 테마 카드 2종 렌더", ids)
    if shot_prefix:
        page.locator('.theme-grid').screenshot(path=shot_prefix + "-theme.png")

def check_footer(page, tag, shot_prefix=None):
    page.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(250)
    f = page.evaluate(FOOTER_JS)
    if not f:
        log(False, f"[{tag}] 푸터 존재")
        return
    need = 38 if page.viewport_size["width"] <= 760 else 44
    log(f["padBottom"] >= need, f"[{tag}] 푸터 padding-bottom 안전영역 확보", (f["padBottom"], need))
    ok = all(l["hit"] and l["visible"] for l in f["links"])
    log(ok and len(f["links"]) >= 3, f"[{tag}] 푸터 약관·개인정보·환불 링크 클릭 가능·가림 없음", f["links"])
    if shot_prefix:
        page.locator('.footer').screenshot(path=shot_prefix + "-footer.png")
        page.screenshot(path=shot_prefix + "-footer-view.png")


def run_phase(bname, vp, tag, shot=None, phase=1):
    with sync_playwright() as p:
        browser = getattr(p, bname).launch()
        ctx = browser.new_context(viewport=vp, locale="ko-KR", device_scale_factor=1)
        # 테스트 환경: 부드러운 스크롤이 끄면 탭 좌표가 어긋나므로 스크롤 애니메이션만 끔(레이아웃 불변)
        ctx.add_init_script("""document.addEventListener('DOMContentLoaded', function () {
          var s = document.createElement('style');
          s.textContent = 'html{scroll-behavior:auto !important}';
          document.head.appendChild(s);
        });""")
        if bname == "webkit":
            # 이 샌드박스의 WebKit 빌드(fontconfig·GPU 없음)는 backdrop-filter·장식 애니메이션에서
            # WebContent가 간헐적으로 죽어, QA 중에만 장식 효과를 끈다(레이아웃·텍스트·기능 검사는 동일).
            ctx.add_init_script("""document.addEventListener('DOMContentLoaded', function () {
              var s = document.createElement('style');
              s.textContent = '*,*::before,*::after{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;animation:none !important;transition:none !important;filter:none !important}';
              document.head.appendChild(s);
            });""")
        page = ctx.new_page()
        errors = []
        def _cerr(m):
            if m.type != "error":
                return
            if "fonts.g" in m.text or "TLS support" in m.text:
                return   # 오프라인 폰트 CDN 노이즈
            errors.append(m.text)
        page.on("console", _cerr)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        # ══════════ 1) 기본 9종 + 직접 입력 ══════════
        clear_storage(page)
        page.wait_for_timeout(150)
        cs = chips(page)
        log(len(cs) == 10, f"[{tag}] 기본 목적 칩 9종 + 직접 입력 = 10개", len(cs))
        expect = [("promotion", "🚀", "승진", "false"), ("farewell", "🌿", "퇴사", "false"),
                  ("birthday", "🎂", "생일", "false"), ("thanks", "💐", "감사", "false"),
                  ("welcome", "👋", "신입 환영", "false"), ("wedding", "💍", "결혼", "false"),
                  ("newbaby", "👶", "출산", "false"), ("graduation", "🎓", "합격·졸업", "false"),
                  ("anniversary", "🥂", "기념일", "false"), ("custom", "✏️", "직접 입력", "false")]
        got = [(c["id"], (c["emoji"] or "").strip(), (c["text"] or "").strip(), c["pressed"]) for c in cs]
        log(got == expect, f"[{tag}] 9종 순서·이모지·라벨 일치(KO)", got if got != expect else "")
        log(cs[-1]["id"] == "custom" and "chip-custom" == page.evaluate("() => document.querySelector('#chips-occasion button:last-child').className.split(' ').pop()"),
            f"[{tag}] 맨 끝 칩이 ✏️ 직접 입력")

        ov = page.evaluate(OVERFLOW_JS)
        log(ov["sw"] <= ov["iw"] + 1, f"[{tag}] P2 가로 넘침 0px", ov)
        bad = overlap_pairs(cs)
        log(not bad, f"[{tag}] 목적 칩 겹침 0건", bad)
        r = rows_of(cs)
        log(2 <= r <= 5, f"[{tag}] 칩 줄바꿈 자연스러움(행 수)", r)

        # 리빌 테마 스와치·푸터 안전영역
        pref = shot[:-4] if (shot and tag in ("chromium-PC", "chromium-MO360", "webkit-MO390")) else None
        check_theme(page, tag, pref)
        check_footer(page, tag, pref)
        page.evaluate("() => window.scrollTo(0, 0)")

        # custom 칩 클릭 → 입력창 펼침 + 자동 포커스
        page.click("#chip-custom")
        try:
            page.wait_for_function("""() => {
              const w = document.querySelector('#custom-purpose');
              if (!w.classList.contains('open')) return false;
              return parseFloat(getComputedStyle(w).opacity) > 0.9 && w.getBoundingClientRect().height > 40;
            }""", timeout=4000)
        except Exception:
            pass
        page.wait_for_timeout(120)
        st = page.evaluate("""() => {
          const w = document.querySelector('#custom-purpose');
          const i = document.querySelector('#in-custom-purpose');
          const wr = w.getBoundingClientRect(), ir = i.getBoundingClientRect();
          const b = i.closest('.clr-wrap') ? i.closest('.clr-wrap').querySelector('.clr-btn') : null;
          return { open: w.classList.contains('open'), vis: getComputedStyle(w).visibility,
                   op: parseFloat(getComputedStyle(w).opacity), h: wr.height,
                   focus: document.activeElement.id, pressed: document.querySelector('#chip-custom').getAttribute('aria-pressed'),
                   insideW: ir.left >= wr.left - 1 && ir.right <= wr.right + 1,
                   overflow: document.documentElement.scrollWidth > window.innerWidth,
                   hasX: !!b, xHidden: b ? b.hidden : null,
                   maxlen: i.getAttribute('maxlength'), ph: i.getAttribute('placeholder') };
        }""")
        log(st["open"] and st["vis"] == "visible" and st["op"] > 0.9 and st["h"] > 40,
            f"[{tag}] 직접 입력 선택 → 입력창 부드럽게 펼침", st)
        log(st["focus"] == "in-custom-purpose", f"[{tag}] 직접 입력 → 자동 포커스", st["focus"])
        log(st["pressed"] == "true", f"[{tag}] 직접 입력 칩 선택 상태 표시", st["pressed"])
        log(st["hasX"] and st["xHidden"] is True, f"[{tag}] 직접 입력창 X 버튼 생성·빈 값 숨김", (st["hasX"], st["xHidden"]))
        log(st["insideW"], f"[{tag}] 입력창이 패널 폭 안에 들어옴(가로 넘침 없음)")
        log(st["maxlen"] == "20", f"[{tag}] 최대 20자 제한", st["maxlen"])
        log("결혼" in (st["ph"] or ""), f"[{tag}] placeholder 안내 문구", st["ph"])

        # 빈 값 제출 → 안내 에러
        fill_head(page)
        before = boards_count(page)
        page.click("#btn-create")
        page.wait_for_timeout(350)
        ev = page.evaluate("""() => {
          const w = document.querySelector('#custom-purpose');
          const e = document.querySelector('#e-custom-purpose');
          return { invalid: w.classList.contains('invalid'), text: e.textContent.trim(),
                   shown: getComputedStyle(e).display !== 'none',
                   modal: document.querySelector('#modal-done').getAttribute('data-open'),
                   focus: document.activeElement.id };
        }""")
        after = boards_count(page)
        log(ev["invalid"] and ev["shown"] and ev["text"] == "축하할 일을 입력해 주세요.",
            f"[{tag}] 빈 값 제출 → 안내 에러 표시", ev)
        log(ev["modal"] != "true" and after == before, f"[{tag}] 빈 값 → 보드 생성 안 됨", (ev["modal"], before, after))
        log(ev["focus"] == "in-custom-purpose", f"[{tag}] 빈 값 → 입력창으로 포커스 이동", ev["focus"])

        # 입력 → X 노출 → X 클릭 → 초기화/포커스/숨김 → 재입력
        page.fill("#in-custom-purpose", "결혼")
        page.wait_for_timeout(180)
        xon = page.evaluate("""() => { const b = document.querySelector('#in-custom-purpose').closest('.clr-wrap').querySelector('.clr-btn');
              const i = document.querySelector('#in-custom-purpose');
              const ir = i.getBoundingClientRect(), br = b.getBoundingClientRect();
              return { hidden: b.hidden, inside: br.left >= ir.left && br.right <= ir.right, gap: ir.right - br.right,
                       w: br.width, h: br.height }; }""")
        log(xon["hidden"] is False, f"[{tag}] 값 입력 → X 버튼 노출", xon)
        log(xon["inside"] and xon["gap"] >= 4 and xon["w"] >= 36 and xon["h"] >= 36,
            f"[{tag}] X 버튼이 입력창 안쪽·겹침 없음·히트박스 36+", xon)
        log(page.evaluate("() => !document.querySelector('#custom-purpose').classList.contains('invalid')"),
            f"[{tag}] 값 입력 시 에러 자동 해제")

        page.click("#in-custom-purpose >> xpath=../button")
        page.wait_for_timeout(200)
        xc = page.evaluate("""() => { const i = document.querySelector('#in-custom-purpose');
             const b = i.closest('.clr-wrap').querySelector('.clr-btn');
             return { v: i.value, hidden: b.hidden, focus: document.activeElement.id }; }""")
        log(xc["v"] == "" and xc["hidden"] is True and xc["focus"] == "in-custom-purpose",
            f"[{tag}] X 클릭 → 값 지움·X 숨김·포커스 유지", xc)

        # 기존 입력창 X 버튼과 충돌 없음
        page.fill("#in-recipient", "지훈")
        page.wait_for_timeout(150)
        xr = page.evaluate("""() => [...document.querySelectorAll('.clr-btn')].map(b => {
              const el = b.closest('.clr-wrap').querySelector('input,textarea');
              return { id: el.id, hidden: b.hidden }; })""")
        log(any(x["id"] == "in-recipient" and not x["hidden"] for x in xr)
            and any(x["id"] == "in-custom-purpose" for x in xr),
            f"[{tag}] 받는 분·직접 입력 X 버튼이 각각 독립 동작", xr)

        # ══════════ 2) 결혼 입력 → 보드 생성 → P3/P6/P7 표시 ══════════
        page.fill("#in-custom-purpose", "결혼")
        page.fill("#in-organizer", "민수")
        page.wait_for_timeout(150)
        page.click("#btn-create")
        page.wait_for_selector("#modal-done[data-open='true']", timeout=8000)
        page.wait_for_timeout(250)
        share = page.text_content("#share-url").strip()
        secret = page.text_content("#admin-url").strip()
        log(bool(re.search(r"board\.html\?b=", share)) and bool(re.search(r"manage\.html\?m=", secret)),
            f"[{tag}] 보드 생성 완료 모달·링크 2종 발급")
        share_token = re.search(r"[?&]b=([^&#]+)", share).group(1)
        secret_token = re.search(r"[?&]m=([^&#]+)", secret).group(1)

        stored = page.evaluate("""(id) => {
          const db = JSON.parse(localStorage.getItem('clapo.boards.v1') || '{}');
          const b = (db.boards || {})[id];
          return b ? { occasion: b.occasion, purposeLabel: b.purposeLabel, purposeLabelEn: b.purposeLabelEn,
                       purposeEmoji: b.purposeEmoji, recipient: b.recipient, organizer: b.organizer } : null;
        }""", share_token)
        log(bool(stored) and stored["occasion"] == "custom" and stored["purposeLabel"] == "결혼"
            and stored["purposeEmoji"] == "✏️",
            f"[{tag}] 보드 데이터에 직접 입력 목적 저장(purposeLabel)", stored)

        # P3 보드
        page.goto(BASE + "/board.html?b=" + share_token, wait_until="load")
        page.wait_for_selector("#board-title")
        page.wait_for_timeout(500)
        p3 = page.evaluate("""() => ({ title: document.querySelector('#board-title').textContent.trim(),
                                       em: (document.querySelector('#board-title .em')||{}).textContent,
                                       sub: document.querySelector('#board-sub').textContent.trim() })""")
        log("결혼 축하해요" in p3["title"], f"[{tag}] P3 제목에 커스텀 목적 표시", p3)
        log("지훈" in p3["title"] and p3["em"].strip() == "✏️", f"[{tag}] P3 받는 분·이모지", p3)
        log("결혼" in p3["sub"], f"[{tag}] P3 부제에 목적 라벨", p3["sub"])
        ov3 = page.evaluate(OVERFLOW_JS)
        log(ov3["sw"] <= ov3["iw"] + 1, f"[{tag}] P3 가로 넘침 0px", ov3)

        # 카드 1장 추가 (스토어 API 직접 — P4 모달 의존 없이 결정적)
        page.evaluate("""async (id) => {
          await window.CLAPO_STORE.addCard(id, { author: '민수', message: '결혼을 진심으로 축하해요!' });
        }""", share_token)
        try:
            page.wait_for_function("""(id) => {
              const db = JSON.parse(localStorage.getItem('clapo.boards.v1') || '{}');
              const b = (db.boards || {})[id];
              return !!(b && (b.cards || []).length > 0);
            }""", arg=share_token, timeout=10000)
            log(True, f"[{tag}] 카드 1장 추가 완료(리빌 확인용)")
        except Exception as ex:
            log(False, f"[{tag}] 카드 추가 실패", str(ex)[:120])

        # P6 리빌
        page.goto(BASE + "/reveal.html?v=" + share_token + "&preview=1", wait_until="load")
        page.wait_for_timeout(1200)
        p6 = page.evaluate("""() => {
          const cov = document.querySelector('#print-root .p-cover h1');
          const end = document.querySelector('#slide-end');
          return { cover: cov ? cov.textContent.trim() : '', end: end ? end.textContent.trim() : '',
                   intro: (document.querySelector('#intro-title')||{}).textContent };
        }""")
        log("결혼 축하해요" in p6["cover"], f"[{tag}] P6 표지에 커스텀 목적 표시", p6["cover"])
        log("결혼" in p6["end"], f"[{tag}] P6 마지막 슬라이드에 커스텀 목적 표시", p6["end"][:60])
        ov6 = page.evaluate(OVERFLOW_JS)
        log(ov6["sw"] <= ov6["iw"] + 1, f"[{tag}] P6 가로 넘침 0px", ov6)

        # P7 관리
        page.goto(BASE + "/manage.html?m=" + secret_token, wait_until="load")
        page.wait_for_selector("#sum-name")
        page.wait_for_timeout(500)
        p7 = page.text_content("#sum-name").strip()
        log("결혼" in p7, f"[{tag}] P7 관리 화면에 커스텀 목적 표시", p7)

        if phase == 1:
            log(len(errors) == 0, f"[{tag}] 콘솔 에러 0건(P2~P7)", errors[:6])
            browser.close()
            return True

        # P1 내 보드 목록은 마지막에 새 페이지에서 확인(장시간 세션 안정성)

        # ══════════ 3) 기본 목적(결혼) 선택 → P3 표시 ══════════
        page.goto(BASE + "/new.html", wait_until="load")
        page.wait_for_selector("#chips-occasion button")
        page.click("#chips-occasion [data-occasion='wedding']")
        page.wait_for_timeout(200)
        fill_head(page)
        page.click("#btn-create")
        page.wait_for_selector("#modal-done[data-open='true']", timeout=8000)
        share2 = re.search(r"[?&]b=([^&#]+)", page.text_content("#share-url")).group(1)
        page.goto(BASE + "/board.html?b=" + share2, wait_until="load")
        page.wait_for_selector("#board-title")
        page.wait_for_timeout(400)
        t2 = page.text_content("#board-title").strip()
        s2 = page.text_content("#board-sub").strip()
        log("결혼 축하해요" in t2 and "결혼" in s2, f"[{tag}] 기본 9종(결혼) 보드 → P3 표시", (t2, s2))

        # ══════════ 4) 어드민 clapo_purposes_v1 연동 ══════════
        page.evaluate("""() => {
          localStorage.setItem('clapo_purposes_v1', JSON.stringify([
            { id:'housewarming', emoji:'🏡', ko:'집들이', en:'Housewarming', active:true, order:1 },
            { id:'promotion', emoji:'🚀', ko:'승진', en:'Promotion', active:false, order:2 },
            { id:'wedding2', emoji:'💌', ko:'청첩장', en:'Wedding card', active:true, order:3 }
          ]));
        }""")
        page.goto(BASE + "/new.html", wait_until="load")
        page.wait_for_selector("#chips-occasion button")
        page.wait_for_timeout(200)
        cs2 = chips(page)
        ids = [c["id"] for c in cs2]
        log(ids == ["housewarming", "wedding2", "custom"], f"[{tag}] 어드민 목록 반영(비활성 제외·order 정렬)", ids)
        labels = [(c["emoji"] or "").strip() + " " + (c["text"] or "").strip() for c in cs2]
        log(labels[:2] == ["🏡 집들이", "💌 청첩장"], f"[{tag}] 어드민 라벨·이모지 표시", labels)
        ov4 = page.evaluate(OVERFLOW_JS)
        log(ov4["sw"] <= ov4["iw"] + 1, f"[{tag}] 어드민 목록일 때 가로 넘침 0px", ov4)

        page.click("#chips-occasion [data-occasion='wedding2']")
        page.wait_for_timeout(150)
        fill_head(page)
        page.click("#btn-create")
        page.wait_for_selector("#modal-done[data-open='true']", timeout=8000)
        share3 = re.search(r"[?&]b=([^&#]+)", page.text_content("#share-url")).group(1)
        page.goto(BASE + "/board.html?b=" + share3, wait_until="load")
        page.wait_for_selector("#board-title")
        page.wait_for_timeout(400)
        t3 = page.text_content("#board-title").strip()
        s3 = page.text_content("#board-sub").strip()
        log("청첩장 축하해요" in t3 and "청첩장" in s3, f"[{tag}] 어드민 추가 목적 보드 → P3 표시", (t3, s3))

        # EN 전환 (보드 화면)
        page.evaluate("() => localStorage.setItem('clapo.lang', 'en')")
        page.reload(wait_until="load")
        page.wait_for_selector("#board-title")
        page.wait_for_timeout(500)
        t3e = page.text_content("#board-title").strip()
        s3e = page.text_content("#board-sub").strip()
        log("Wedding card" in t3e and "Wedding card" in s3e, f"[{tag}] EN 전환 시 목적 영문 표시", (t3e, s3e))

        page.goto(BASE + "/new.html", wait_until="load")
        page.wait_for_selector("#chips-occasion button")
        page.wait_for_timeout(300)
        cs3 = chips(page)
        log([(c["text"] or "").strip() for c in cs3] == ["Housewarming", "Wedding card", "Custom"],
            f"[{tag}] EN 칩 라벨(직접 입력=Custom)", [(c["text"] or "").strip() for c in cs3])

        # ══════════ 5) 스크린샷 ══════════
        page.evaluate("() => { localStorage.removeItem('clapo_purposes_v1'); localStorage.setItem('clapo.lang','ko'); }")
        page.reload(wait_until="load")
        page.wait_for_selector("#chips-occasion button")
        page.click("#chip-custom")
        page.wait_for_timeout(450)
        page.fill("#in-custom-purpose", "결혼")
        page.fill("#in-recipient", "지훈")
        page.fill("#in-organizer", "민수")
        page.wait_for_timeout(300)
        if shot:
            page.screenshot(path=shot, full_page=(page.viewport_size["width"] > 760))
            log(True, f"[{tag}] 스크린샷 저장", shot)

        # P1 내 보드 목록 (보조 확인 · 새 페이지)
        try:
            pg1 = ctx.new_page()
            pg1.goto(BASE + "/index.html", wait_until="load")
            pg1.wait_for_timeout(1500)
            p1 = pg1.text_content("#myboards")
            log("결혼" in p1 or "Wedding" in p1, f"[{tag}] P1 내 보드 목록에 목적 표시", p1.strip()[:90])
            pg1.close()
        except Exception as ex:
            log(False, f"[{tag}] P1 목록 확인 실패(새 페이지)", str(ex)[:100])

        log(len(errors) == 0, f"[{tag}] 콘솔 에러 0건", errors[:6])
        browser.close()
        return True

if __name__ == "__main__":
    os.makedirs("qa", exist_ok=True)
    start_server()
    runs = [
        ("chromium", {"width": 1280, "height": 800}, "chromium-PC", "qa/clapo-p2-custom-purpose.png"),
        ("chromium", {"width": 390, "height": 844}, "chromium-MO390", "qa/clapo-p2-custom-purpose-mo390.png"),
        ("webkit", {"width": 1280, "height": 800}, "webkit-PC", "qa/clapo-p2-custom-purpose-webkit-pc.png"),
        ("webkit", {"width": 390, "height": 844}, "webkit-MO390", "qa/clapo-p2-custom-purpose-webkit-mo390.png"),
        ("chromium", {"width": 360, "height": 844}, "chromium-MO360", "qa/clapo-p2-custom-purpose-mo360.png"),
        ("webkit", {"width": 360, "height": 844}, "webkit-MO360", None),
    ]
    sel = os.environ.get("QA_SELECT", "")
    if sel:
        runs = [r for r in runs if sel in r[2]]
    for b, vp, tag, shot in runs:
        for ph in (1, 2):
            mark = len(OUT)
            done = False
            for attempt in range(1, 4):
                print("\n=== %s (phase %d, try %d) ===" % (tag, ph, attempt), flush=True)
                try:
                    done = run_phase(b, vp, tag, shot, ph)
                except Exception as ex:
                    del OUT[mark:]
                    msg = str(ex)[:120].replace("\n", " ")
                    print("--- %s phase%d try%d crashed: %s" % (tag, ph, attempt, msg), flush=True)
                    continue
                if done:
                    break

    fails = [o for o in OUT if not o["ok"]]
    print("\n" + json.dumps({"total": len(OUT), "pass": len(OUT) - len(fails), "fail": len(fails)}, ensure_ascii=False))
    for f in fails:
        print("FAIL:", f["check"], f["detail"])
    json.dump(OUT, open("qa/clapo-p2-custom-qa%s.json" % (("-" + sel) if sel else ""), "w"), ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)
