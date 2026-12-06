# -*- coding: utf-8 -*-
"""CLAPO P2 축하 목적 직접 입력 — 라이브(Cloudflare Pages) 스모크 검증"""
import json, sys, re
from playwright.sync_api import sync_playwright

BASE = "https://lookbw2010-github-io.pages.dev/clapo"
OUT = []

def log(ok, name, detail=""):
    OUT.append({"ok": bool(ok), "check": name, "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (" | " + json.dumps(detail, ensure_ascii=False) if detail != "" else ""), flush=True)

def run(bname, vp, tag, shot=None):
    with sync_playwright() as p:
        br = getattr(p, bname).launch()
        ctx = br.new_context(viewport=vp, locale="ko-KR")
        ctx.add_init_script("document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent='html{scroll-behavior:auto !important}';document.head.appendChild(s);});")
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "fonts.g" not in m.text else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        page.goto(BASE + "/new.html", wait_until="load")
        page.wait_for_selector("#chips-occasion button", timeout=15000)
        page.wait_for_timeout(300)
        cs = page.evaluate("""() => [...document.querySelectorAll('#chips-occasion button')].map(b => ({id:b.dataset.occasion, t:b.textContent.trim()}))""")
        log(len(cs) == 10, f"[{tag}] 라이브 목적 칩 10개(9종+직접 입력)", [c["t"] for c in cs])
        ov = page.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth})")
        log(ov["sw"] <= ov["iw"] + 1, f"[{tag}] 라이브 가로 넘침 0px", ov)

        page.click("#chip-custom")
        page.wait_for_function("""() => { const w = document.querySelector('#custom-purpose');
            return w.classList.contains('open') && parseFloat(getComputedStyle(w).opacity) > 0.9; }""", timeout=5000)
        page.wait_for_timeout(200)
        st = page.evaluate("""() => ({focus: document.activeElement.id,
            x: !!document.querySelector('#in-custom-purpose').closest('.clr-wrap')})""")
        log(st["focus"] == "in-custom-purpose" and st["x"], f"[{tag}] 직접 입력 펼침·자동 포커스·X 버튼", st)

        page.fill("#in-custom-purpose", "결혼")
        page.fill("#in-recipient", "지훈")
        page.fill("#in-organizer", "민수")
        if shot:
            page.screenshot(path=shot, full_page=(vp["width"] > 760))
        page.click("#btn-create")
        page.wait_for_selector("#modal-done[data-open='true']", timeout=10000)
        share = re.search(r"[?&]b=([^&#]+)", page.text_content("#share-url")).group(1)
        page.goto(BASE + "/board.html?b=" + share, wait_until="load")
        page.wait_for_selector("#board-title", timeout=10000)
        page.wait_for_timeout(400)
        t = page.text_content("#board-title").strip()
        s = page.text_content("#board-sub").strip()
        log("결혼 축하해요" in t and "결혼" in s, f"[{tag}] 라이브 커스텀 목적 → P3 표시", (t, s))
        log(len(errors) == 0, f"[{tag}] 라이브 콘솔 에러 0건", errors[:5])
        br.close()

if __name__ == "__main__":
    for b, vp, tag, shot in [
        ("chromium", {"width": 1280, "height": 800}, "chromium-PC", None),
        ("chromium", {"width": 390, "height": 844}, "chromium-MO390", "qa/clapo-p2-custom-purpose-live.png"),
    ]:
        run(b, vp, tag, shot)
    fails = [o for o in OUT if not o["ok"]]
    print(json.dumps({"total": len(OUT), "fail": len(fails)}, ensure_ascii=False))
    json.dump(OUT, open("qa/clapo-p2-custom-live-qa.json", "w"), ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)
