# -*- coding: utf-8 -*-
"""CLAPO — 한국어 '리빌' → 쉬운 말(선물 공개/선물 열기) 일괄 교체 QA
Chromium · PC 1280x800 · MO 390x844 · KO 화면 P1/P2/P3/P5/P6/P7 + legal
검사: 리빌 잔존 0 · 바뀐 문구 표시 · 가로 넘침 0px · 텍스트 잘림 0 · 콘솔 에러 0
"""
import json, sys, os, re, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))          # work/lookbw-hub
SERVE_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))  # work
PORT = int(os.environ.get("PORT", "8831"))
BASE = "http://127.0.0.1:%d/lookbw-hub/clapo" % PORT
OUT = []
SHOTS = os.path.join(ROOT, "qa")


def start_server():
    handler = functools.partial(SimpleHTTPRequestHandler, directory=SERVE_ROOT)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def log(ok, name, detail=""):
    OUT.append({"ok": bool(ok), "check": name, "detail": detail})
    d = "" if detail == "" else " | " + (detail if isinstance(detail, str) else json.dumps(detail, ensure_ascii=False))
    print(("PASS " if ok else "FAIL ") + name + d, flush=True)


OVERFLOW_JS = """() => {
  const de = document.documentElement;
  const bad = [];
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (r.right > window.innerWidth + 1.5 || r.left < -1.5) {
      bad.push({ tag: el.tagName, cls: String(el.className).slice(0, 40),
                 text: (el.textContent || '').trim().slice(0, 24),
                 l: Math.round(r.left), r: Math.round(r.right) });
    }
  });
  return { sw: de.scrollWidth, iw: window.innerWidth, bad: bad.slice(0, 8), badCount: bad.length };
}"""

CLIP_JS = """(sels) => {
  const out = [];
  sels.forEach(sel => {
    document.querySelectorAll(sel).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const cs = getComputedStyle(el);
      const clippedW = el.scrollWidth > el.clientWidth + 1;
      const clippedH = el.scrollHeight > el.clientHeight + 1 && cs.overflow !== 'visible';
      const parent = el.parentElement;
      const pr = parent ? parent.getBoundingClientRect() : null;
      const outOfParent = pr ? (r.right > pr.right + 1.5 || r.left < pr.left - 1.5) : false;
      if (clippedW || clippedH || outOfParent) {
        out.push({ sel, text: (el.textContent || '').trim().slice(0, 30),
                   sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight,
                   outOfParent });
      }
    });
  });
  return out;
}"""

VISIBLE_TEXT_JS = "() => document.body.innerText"

DICT_JS = """() => {
  const D = window.CLAPO_I18N.DICT;
  const ko = Object.entries(D.ko).filter(([k, v]) => String(v).includes('리빌'));
  const en = Object.entries(D.en).filter(([k, v]) => /Reveal|reveal/.test(String(v))).length;
  return { koBad: ko, enReveal: en,
           koPublic: Object.entries(D.ko).filter(([k, v]) => /선물 공개|선물 열기/.test(String(v))).length };
}"""


def check_page_text(page, tag, label, sels=None):
    txt = page.evaluate(VISIBLE_TEXT_JS)
    bad = [ln.strip() for ln in txt.split("\n") if "리빌" in ln]
    log(not bad, f"[{tag}] {label} 화면에 '리빌' 노출 0건", bad[:5] if bad else "")
    ov = page.evaluate(OVERFLOW_JS)
    log(ov["sw"] <= ov["iw"] + 1 and ov["badCount"] == 0,
        f"[{tag}] {label} 가로 넘침 0px", {"sw": ov["sw"], "iw": ov["iw"], "bad": ov["bad"]})
    if sels:
        clip = page.evaluate(CLIP_JS, sels)
        log(not clip, f"[{tag}] {label} 바뀐 문구 잘림·부모 밖 이탈 0건", clip[:6] if clip else "")
    return txt


def shot(page, name):
    page.screenshot(path=os.path.join(SHOTS, name), full_page=False)


def run(bname, vp, tag):
    with sync_playwright() as p:
        browser = getattr(p, bname).launch()
        ctx = browser.new_context(viewport=vp, locale="ko-KR", device_scale_factor=1,
                                  is_mobile=(vp["width"] < 500), has_touch=(vp["width"] < 500))
        ctx.add_init_script("""document.addEventListener('DOMContentLoaded', function () {
          var s = document.createElement('style');
          s.textContent = 'html{scroll-behavior:auto !important}';
          document.head.appendChild(s);
        });""")
        page = ctx.new_page()
        errors = []

        def _cerr(m):
            if m.type != "error":
                return
            if "fonts.g" in m.text or "TLS support" in m.text:
                return
            errors.append(m.text)
        page.on("console", _cerr)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        # ── 0) 사전(DICT) 정적 검사 ─────────────────────────────
        page.goto(BASE + "/index.html", wait_until="load")
        page.wait_for_timeout(400)
        d = page.evaluate(DICT_JS)
        log(len(d["koBad"]) == 0, f"[{tag}] KO 사전 '리빌' 값 0건", d["koBad"][:5] if d["koBad"] else "")
        log(d["enReveal"] >= 10, f"[{tag}] EN 사전 'Reveal' 유지", d["enReveal"])
        log(d["koPublic"] >= 10, f"[{tag}] KO 사전 선물 공개/열기 문구 반영", d["koPublic"])

        # ── 1) P1 랜딩 ─────────────────────────────────────────
        txt = check_page_text(page, tag, "P1", [".float-badge span", ".mf-text", ".flow-card .tag"])
        log("선물 공개 8.4만 회" in txt, f"[{tag}] P1 플로팅 배지 '선물 공개 8.4만 회'", "")
        log("12명 참여 · 선물 공개 준비 완료" in txt, f"[{tag}] P1 목업 '선물 공개 준비 완료'", "")
        log("영상 같은 선물 공개" in txt, f"[{tag}] P1 3단계 태그 '영상 같은 선물 공개'", "")
        meta = page.evaluate("() => document.querySelector('meta[name=description]').content")
        log("리빌" not in meta and "선물" in meta, f"[{tag}] P1 meta description 교체", meta)
        # FAQ 환불 답변
        faq = page.evaluate("""() => {
          const els = [...document.querySelectorAll('[data-i18n="p1.faq.a3"]')];
          return els.map(e => e.textContent.trim());
        }""")
        log(all("리빌" not in t and "선물 공개 화면" in t for t in faq) and faq,
            f"[{tag}] P1 FAQ 환불 문구 '선물 공개 화면'", (faq[0][:40] + "…") if faq else "없음")
        # EN 전환 시 Reveal 유지
        page.click(".lang [data-lang='en']")
        page.wait_for_timeout(300)
        entxt = page.evaluate(VISIBLE_TEXT_JS)
        log("reveal" in entxt.lower() and "리빌" not in entxt, f"[{tag}] P1 EN 화면 영문 유지·한글 잔존 없음")
        page.click(".lang [data-lang='ko']")
        page.wait_for_timeout(300)
        shot(page, f"clapo-wording-P1-{tag}.png")

        # ── 2) P2 생성 ─────────────────────────────────────────
        page.goto(BASE + "/new.html", wait_until="load")
        page.wait_for_selector("#chips-occasion button")
        page.wait_for_timeout(300)
        txt = check_page_text(page, tag, "P2", [".field-label"])
        log("선물 공개 테마" in txt, f"[{tag}] P2 '선물 공개 테마' 라벨", "")
        shot(page, f"clapo-wording-P2-{tag}.png")

        # ── 3) P3 보드(데모) ───────────────────────────────────
        page.goto(BASE + "/board.html?b=demoPromo2026&admin=1", wait_until="load")
        page.wait_for_selector("#board-title", timeout=8000)
        page.wait_for_timeout(500)
        txt = check_page_text(page, tag, "P3")
        page.click("#btn-menu")
        page.wait_for_timeout(350)
        menu = page.evaluate("""() => ({ open: document.querySelector('#org-menu').getAttribute('data-open'),
            items: [...document.querySelectorAll('#org-menu .menu-pop button')].map(b => ({ m: b.dataset.menu, t: b.textContent.trim() })) })""")
        log(menu["open"] == "true" and any(i["m"] == "reveal" and "선물 열기" in i["t"] for i in menu["items"]),
            f"[{tag}] P3 주선자 메뉴 '선물 열기' 항목", menu)
        shot(page, f"clapo-wording-P3-{tag}.png")

        page.mouse.click(8, 8)   # 메뉴 밖 클릭 → 드롭다운 닫기
        page.wait_for_timeout(250)
        # ── 4) P5 결제 모달 ───────────────────────────
        page.click("#btn-pack")
        page.wait_for_selector("#modal-pay[data-open='true']", timeout=6000)
        page.wait_for_timeout(450)
        txt = check_page_text(page, tag, "P5(결제)", ["#modal-pay h2", "#modal-pay .pay-badge", "#modal-pay .pay-free"])
        log("포장" in txt and "단건 패스" in txt, f"[{tag}] P5 요금제 모달 정상 렌더")
        shot(page, f"clapo-wording-P5-pay-{tag}.png")
        # 결제 완료 상태 박스(로컬 리허설 데이터로 전환 후 확인 — 실제 결제 아님)
        page.evaluate("""() => {
          const db = JSON.parse(localStorage.getItem('clapo.boards.v1') || '{}');
          const b = db.boards['demoPromo2026'];
          b.plan = 'single'; b.status = 'packed'; b.paidAt = new Date().toISOString(); b.txnId = 'qa_rehearsal';
          localStorage.setItem('clapo.boards.v1', JSON.stringify(db));
        }""")
        page.goto(BASE + "/board.html?b=demoPromo2026&admin=1", wait_until="load")
        page.wait_for_selector("#board-title")
        page.wait_for_timeout(400)
        page.click("#btn-pack")
        page.wait_for_selector("#modal-pay[data-open='true']", timeout=6000)
        page.wait_for_timeout(400)
        txt = check_page_text(page, tag, "P5(결제완료)", ["#modal-pay .paid-box p", "#modal-pay .paid-box .btn"])
        log("선물 열기 링크를 받는 분께 전달해 주세요." in txt, f"[{tag}] P5 '선물 열기 링크를 받는 분께…' 안내")
        log("선물 열기" in txt and "선물 열기 링크 복사" in txt, f"[{tag}] P5 '선물 열기'·'선물 열기 링크 복사' 버튼")
        shot(page, f"clapo-wording-P5-paid-{tag}.png")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        # ── 5) P6 선물 공개 화면 ───────────────────────────────
        page.goto(BASE + "/reveal.html?v=demoPromo2026", wait_until="load")
        page.wait_for_timeout(1200)
        txt = check_page_text(page, tag, "P6", ["#intro-title", "#intro-cta"])
        log("선물" in txt, f"[{tag}] P6 인트로 '선물' 문구 표시")
        shot(page, f"clapo-wording-P6-{tag}.png")
        # 인쇄(PDF) 표지도 확인
        page.goto(BASE + "/reveal.html?v=demoPromo2026&print=1", wait_until="load")
        page.wait_for_timeout(900)
        check_page_text(page, tag, "P6(인쇄)")

        # ── 6) P7 관리 ─────────────────────────────────────────
        page.goto(BASE + "/manage.html?m=demoSecret2026", wait_until="load")
        page.wait_for_selector("#sum-name", timeout=8000)
        page.wait_for_timeout(500)
        txt = check_page_text(page, tag, "P7",
                              ["#to-board", "small[data-i18n='p7.links.reveal']", ".m-card h3 span",
                               "#preview-reveal", "p[data-i18n='p7.pdf.desc']", "p[data-i18n='p7.cards.desc']"])
        for want in ["선물 열기", "선물 열기 링크", "선물 공개 테마", "선물 공개 미리보기",
                     "선물 공개 화면과 같은 내용을 A4 인쇄물로 저장합니다.", "참여자·선물 공개 화면에서"]:
            log(want in txt, f"[{tag}] P7 문구 '{want}'")
        shot(page, f"clapo-wording-P7-{tag}.png")
        # 테마 변경 토스트
        page.click(".theme-switch [data-theme='gala']")
        page.wait_for_timeout(500)
        toast = page.evaluate("() => (document.querySelector('.toast, .c-toast') || {}).textContent || ''")
        log("리빌" not in toast, f"[{tag}] P7 테마 변경 안내 '리빌' 없음", toast.strip()[:50])
        shot(page, f"clapo-wording-P7-toast-{tag}.png")

        # ── 7) 약관·환불정책 ───────────────────────────────────
        page.goto(BASE + "/legal.html?d=refund", wait_until="load")
        page.wait_for_timeout(500)
        txt = check_page_text(page, tag, "legal(환불)")
        log("선물 공개 화면" in txt and "선물 열기 링크" in txt, f"[{tag}] 환불정책 '선물 공개 화면'·'선물 열기 링크' 반영")
        page.goto(BASE + "/legal.html?d=terms", wait_until="load")
        page.wait_for_timeout(500)
        txt = check_page_text(page, tag, "legal(약관)")
        log('"선물 공개 화면"이란' in txt, f"[{tag}] 약관 정의 '선물 공개 화면'")
        page.goto(BASE + "/legal.html?d=privacy", wait_until="load")
        page.wait_for_timeout(500)
        check_page_text(page, tag, "legal(개인정보)")

        log(len(errors) == 0, f"[{tag}] 콘솔 에러 0건", errors[:6])
        browser.close()


def main():
    start_server()
    targets = sys.argv[1:] or ["PC", "MO390"]
    for t in targets:
        if t == "PC":
            run("chromium", {"width": 1280, "height": 800}, "chromium-PC")
        elif t == "MO390":
            run("chromium", {"width": 390, "height": 844}, "chromium-MO390")
        elif t == "MO360":
            run("chromium", {"width": 360, "height": 844}, "chromium-MO360")
    fails = [o for o in OUT if not o["ok"]]
    print("\n=== SUMMARY: %d checks, %d failed ===" % (len(OUT), len(fails)), flush=True)
    with open(os.path.join(SHOTS, "clapo-wording-qa.json"), "w", encoding="utf-8") as f:
        json.dump(OUT, f, ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
