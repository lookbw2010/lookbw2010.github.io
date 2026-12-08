#!/usr/bin/env python3
"""반반 V2 어드민 — [+ 새 플레이] 등록 경로 2종 추가 검수 (2026-12-08)

S8-1  ZIP 없이 수동 입력(제목·slug·부제·설명·URL) → [저장 후 공개] → 프론트 카드 1개 → 삭제 원복
S8-2  ZIP 업로드 자동 채움 → [저장 후 공개] → 프론트 카드 1개 → 삭제 원복

실행(로컬 Chromium libs):
  LD_LIBRARY_PATH=/workspace/tmp/lo/optlib/usr/lib/x86_64-linux-gnu:/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu \
  python3 qa/qa-admin-newplay-unify-create-paths-20261208.py
"""
import functools
import http.server
import json
import os
import pathlib
import socketserver
import threading
import zipfile

from playwright.sync_api import sync_playwright

V2 = pathlib.Path(__file__).resolve().parents[1] / "onetap-lab" / "v2"
TMP = pathlib.Path("/workspace/.tmp/qa-create-paths")
TMP.joinpath("tmp").mkdir(parents=True, exist_ok=True)
os.environ["TMPDIR"] = str(TMP / "tmp")
PORT = 8871
BASE = f"http://127.0.0.1:{PORT}/admin.html"
SITE = f"http://127.0.0.1:{PORT}/index.html"


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(V2))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    with zipfile.ZipFile(TMP / "pub.zip", "w") as z:
        z.writestr("manifest.json", json.dumps({
            "slug": "qa-pub-play", "title": "QA 공개 등록", "sub": "공개",
            "description": "ZIP 신규 공개 저장 테스트", "category": "game",
            "thumbnail": "t.svg"}, ensure_ascii=False))
        z.writestr("index.html", "<h1>QA-PUB-MARK</h1>")
        z.writestr("t.svg", '<svg xmlns="http://www.w3.org/2000/svg"/>')

    r = {}
    with sync_playwright() as pw:
        ctx = pw.chromium.launch_persistent_context(str(TMP / "profile"),
                                                    viewport={"width": 1440, "height": 900})
        ctx.route("**/*.supabase.co/**", lambda k: k.abort())
        p = ctx.pages[0]
        errs = []
        p.on("pageerror", lambda e: errs.append(str(e)[:150]))
        p.goto(BASE, wait_until="load")
        p.fill("#gateId", "admin")
        p.fill("#gatePw", "ncl2026")
        p.click("#gateForm button[type=submit]")
        p.wait_for_selector("#playRows .prow", timeout=15000)

        # S8-1 수동 URL 등록
        p.click("#addPlayBtn")
        p.wait_for_selector("#playModal:not([hidden])")
        r["zip_box_visible_no_zip_flow"] = p.locator("#pmZipBox").is_visible()
        p.fill('#playForm input[name="title"]', "QA 수동 등록")
        p.fill('#playForm input[name="slug"]', "qa-manual-url")
        p.fill('#playForm input[name="sub"]', "주소 직접 입력")
        p.fill('#playForm textarea[name="desc"]', "ZIP 없이 주소만으로 등록되는지 보는 테스트.")
        p.fill('#playForm input[name="url"]', "https://example.com/qa/")
        p.click("#pmSavePublish")
        p.wait_for_timeout(1400)
        r["manual_created"] = p.evaluate(
            """() => { const s = JSON.parse(localStorage.getItem('banban_v2_store') || '{}');
                 const x = (s.plays || []).find(p => p.slug === 'qa-manual-url');
                 return x ? {slug: x.slug, published: x.published, url: x.url, order: x.order,
                             pkg: x.pkg || null, sub: x.sub} : null; }""")
        front = ctx.new_page()
        front.goto(SITE, wait_until="load")
        front.wait_for_timeout(1600)
        r["front_card"] = front.locator('[data-slug="qa-manual-url"]').count()
        front.close()
        p.on("dialog", lambda d: d.accept())
        p.click('#playRows [data-delplay="qa-manual-url"]')
        p.wait_for_timeout(800)
        r["deleted"] = p.evaluate(
            "() => !(JSON.parse(localStorage.getItem('banban_v2_store') || '{}').plays || [])"
            ".some(p => p.slug === 'qa-manual-url')")

        # S8-2 ZIP 신규 + 저장 후 공개
        p.click("#addPlayBtn")
        p.wait_for_selector("#playModal:not([hidden])")
        p.set_input_files("#pmZipInput", str(TMP / "pub.zip"))
        p.wait_for_timeout(1000)
        p.click("#pmSavePublish")
        p.wait_for_timeout(1400)
        r["zip_publish"] = p.evaluate(
            """() => { const s = JSON.parse(localStorage.getItem('banban_v2_store') || '{}');
                 const x = (s.plays || []).find(p => p.slug === 'qa-pub-play');
                 return x ? {slug: x.slug, published: x.published, url: x.url, pkg: x.pkg, order: x.order} : null; }""")
        f2 = ctx.new_page()
        f2.goto(SITE, wait_until="load")
        f2.wait_for_timeout(1600)
        r["front_card2"] = f2.locator('[data-slug="qa-pub-play"]').count()
        f2.close()
        p.click('#playRows [data-delplay="qa-pub-play"]')
        p.wait_for_timeout(800)
        r["deleted2"] = p.evaluate(
            "() => !(JSON.parse(localStorage.getItem('banban_v2_store') || '{}').plays || [])"
            ".some(p => p.slug === 'qa-pub-play')")
        r["page_overflow"] = p.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        r["errors"] = errs
        ctx.close()
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
