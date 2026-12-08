#!/usr/bin/env python3
"""반반 V2 — 품스·안내 문구 전수 통일 검수.
대상 문구에 보험사·GA·영업인·설계사 같은 특정 업종/직군 표현이 남아 있는지,
새 문구가 PC 1440·모바일 390에서 제대로 보이는지(넘침·콘솔에러) 확인한다.
"""
import json
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8791"
TAG = sys.argv[2] if len(sys.argv) > 2 else "local"
OUT = sys.argv[3] if len(sys.argv) > 3 else "work/qa-banban-copy-20261208"

BANNED = ["보험사", "GA", "영업인", "설계사", "?ref=영업인ID", "?ref=설계사ID"]

CHECK_TEXT = """() => {
  const q = (s) => document.querySelector(s);
  const txt = (el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
  const step3 = [...document.querySelectorAll('#pumss .step')].find(e => e.querySelector('h3') && e.querySelector('h3').innerText.includes('품스'));
  return {
    pumssStep3: txt(step3),
    pumssDesc: txt(q('#pumss .desc')),
    aboutPumss: txt(q('#t-about .kv') ? null : null),
    bodyText: document.body.innerText,
    docW: document.documentElement.scrollWidth,
    winW: window.innerWidth,
    hOver: document.documentElement.scrollWidth - window.innerWidth
  };
}"""


def run():
    result = {"base": BASE, "tag": TAG, "runs": []}
    with sync_playwright() as p:
        br = p.chromium.launch()
        for label, vp in [("PC1440", {"width": 1440, "height": 900}), ("MO390", {"width": 390, "height": 844})]:
            ctx = br.new_context(viewport=vp, device_scale_factor=1)
            pg = ctx.new_page()
            errs = []
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
            pg.goto(BASE + "/onetap-lab/v2/", wait_until="load", timeout=40000)
            pg.wait_for_timeout(2500)
            base = pg.evaluate(CHECK_TEXT)
            rec = {"label": label, "base_hOver": base["hOver"], "errors": errs[:]}

            # 1) #pumss 섹션
            pg.eval_on_selector("#pumss", "el => el.scrollIntoView({block:'start'})")
            pg.wait_for_timeout(700)
            box = pg.eval_on_selector("#pumss .pumss-card", "el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}")
            pg.screenshot(path=f"{OUT}/{TAG}-{label}-pumss.png", clip={"x": max(0, box["x"] - 8), "y": max(0, box["y"] - 8), "width": min(vp["width"] - max(0, box["x"] - 8), box["w"] + 16), "height": min(vp["height"] - max(0, box["y"] - 8), box["h"] + 16)}, full_page=False)
            rec["pumss_step3"] = base["pumssStep3"]
            rec["pumss_desc"] = base["pumssDesc"]
            rec["pumss_hOver"] = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")

            # 2) 제휴·품스 안내 모달
            pg.evaluate("() => window.scrollTo(0,0)")
            pg.wait_for_timeout(400)
            pg.click('button[data-open="pumss"]')
            pg.wait_for_timeout(900)
            modal = pg.evaluate("""() => {
              const m = document.querySelector('#modal');
              const body = document.querySelector('#modalBody') || document;
              return {open: m ? !m.hidden : null, text: (body.innerText||'').replace(/\\s+/g,' ').trim(),
                      hOver: document.documentElement.scrollWidth - window.innerWidth};
            }""")
            rec["modal_pumss_open"] = modal["open"]
            rec["modal_pumss_text"] = modal["text"][:1200]
            rec["modal_pumss_hOver"] = modal["hOver"]
            pg.screenshot(path=f"{OUT}/{TAG}-{label}-modal-pumss.png", full_page=False)
            # 닫기
            try:
                pg.click('#modalX')
                pg.wait_for_timeout(500)
            except Exception as e:
                rec["close_err"] = str(e)[:150]

            # 3) 소개 모달(누구와 만드나)
            clicked = False
            for h in pg.query_selector_all('button[data-open="about"]'):
                if h.is_visible():
                    h.click(); clicked = True; break
            rec["about_clicked"] = clicked
            pg.wait_for_timeout(800)
            about = pg.evaluate("""() => {
              const t = document.querySelector('#modalBody');
              const ps = [...t.querySelectorAll('p')].map(p=>p.innerText.replace(/\\s+/g,' ').trim());
              return {ps, hOver: document.documentElement.scrollWidth - window.innerWidth};
            }""")
            rec["about_paras"] = about["ps"]
            rec["about_hOver"] = about["hOver"]
            pg.screenshot(path=f"{OUT}/{TAG}-{label}-modal-about.png", full_page=False)
            try:
                pg.click('#modalX')
                pg.wait_for_timeout(400)
            except Exception:
                pass

            # 4) 어드민 통계 '유입 경로' 라벨(스크립트에 남은 표현) — 파일 검사는 별도
            rec["errors_after"] = errs[:]
            result["runs"].append(rec)
            ctx.close()

        # 5) 어드민 페이지 콘솔에러
        ctx = br.new_context(viewport={"width": 1440, "height": 900})
        pg = ctx.new_page()
        aerrs = []
        pg.on("console", lambda m: aerrs.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: aerrs.append("pageerror: " + str(e)))
        pg.goto(BASE + "/onetap-lab/v2/admin.html", wait_until="load", timeout=40000)
        pg.wait_for_timeout(2500)
        result["admin_errors"] = aerrs[:]
        ctx.close()
        br.close()

    # 금지 표현 검사
    hits = []
    for r in result["runs"]:
        blob = " ".join(str(v) for v in [r.get("pumss_step3"), r.get("pumss_desc"), r.get("modal_pumss_text")] + r.get("about_paras", []))
        for b in BANNED:
            if b in blob:
                hits.append({"label": r["label"], "term": b})
    result["banned_hits"] = hits
    open(f"{OUT}/{TAG}-qa.json", "w", encoding="utf-8").write(json.dumps(result, ensure_ascii=False, indent=1))
    print(json.dumps({"banned_hits": hits,
                      "hOver": [(r["label"], r["base_hOver"], r.get("pumss_hOver"), r.get("modal_pumss_hOver"), r.get("about_hOver")) for r in result["runs"]],
                      "errors": [(r["label"], r["errors_after"][:3]) for r in result["runs"]],
                      "admin_errors": result["admin_errors"][:3]}, ensure_ascii=False, indent=1))


run()
