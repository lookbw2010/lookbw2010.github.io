#!/usr/bin/env python3
"""반반 V2 어드민 — 플레이별 [ZIP] 내려받기 QA (2026-12-07)

로컬 onetap-lab/v2 를 http 로 띄우고 Playwright 로 실제 클릭·다운로드·무결성을 검증한다.
- PC 1440×900 / 모바일 390×844 : 콘솔 에러 0 · 가로 넘침 0 · 버튼 겹침/줄바꿈 0
- typopop · birthday-domino  [ZIP] → Python zipfile 로 파일 수·HTML 무결성
- 데모 패키지(demo-star-catch) 등록 → [ZIP] → 무결성
- 내려받은 birthday-domino.zip 재업로드 → vendor/ 경로 보존 확인
"""
import functools
import http.server
import json
import pathlib
import socketserver
import threading
import zipfile

from playwright.sync_api import sync_playwright

V2 = pathlib.Path(__file__).resolve().parents[1] / "onetap-lab" / "v2"
OUT = pathlib.Path(__file__).resolve().parents[1] / "qa"
PORT = 8817
BASE = f"http://127.0.0.1:{PORT}/admin.html"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(V2))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def login(page, user="admin", pw="ncl2026"):
    page.goto(BASE, wait_until="load")
    page.wait_for_selector("#gateForm")
    page.fill("#gateId", user)
    page.fill("#gatePw", pw)
    page.click("#gateForm button[type=submit]")
    page.wait_for_selector("#playRows .prow", timeout=15000)
    # 12개 + 더보기 → 전체 17개 행을 펼쳐 놓고 잰다
    for _ in range(3):
        if page.locator("#playMore").is_visible():
            page.click("#playMore")
            page.wait_for_timeout(200)
        else:
            break
    page.wait_for_timeout(600)


def shot(page, path):
    try:
        page.screenshot(path=str(path))
        return True
    except Exception as e:
        return f"failed: {e}"


def save_report(report):
    (OUT / "zipqa-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


def zip_info(path):
    with zipfile.ZipFile(path) as z:
        bad = z.testzip()
        names = z.namelist()
        return {
            "names": names,
            "bad": bad,
            "manifest": json.loads(z.read("manifest.json").decode("utf-8")),
            "html": z.read("index.html").decode("utf-8", "replace"),
        }


def main():
    serve()
    OUT.mkdir(exist_ok=True)
    report = {"pc": {}, "mobile": {}, "zips": {}}
    with sync_playwright() as p:
        browser = p.webkit.launch()

        # ── PC ──
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        login(page)
        page.wait_for_timeout(800)
        report["pc"]["rows"] = page.locator("#playRows .prow").count()
        report["pc"]["zip_buttons"] = page.locator("#playRows .prow [data-zip]").count()
        report["pc"]["zip_enabled"] = page.locator("#playRows .prow [data-zip]:not([disabled])").count()
        report["pc"]["zip_disabled_titles"] = page.eval_on_selector_all(
            "#playRows .prow [data-zip][disabled]",
            "els => els.map(e => (e.closest('.prow').dataset.slug + ': ' + e.title))",
        )
        report["pc"]["overflow"] = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        # 버튼 겹침·넘침
        report["pc"]["btn_overlap"] = page.evaluate(
            """() => {
              let bad = [];
              document.querySelectorAll('#playRows .prow .acts').forEach(acts => {
                const bs = [...acts.querySelectorAll('button')].map(b => b.getBoundingClientRect());
                for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
                  const a = bs[i], c = bs[j];
                  if (a.width && c.width && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) bad.push(acts.closest('.prow').dataset.slug);
                }
              });
              return bad;
            }"""
        )

        # 실제 ZIP 클릭 — 기존 정적 플레이 2종
        for slug, expected in (("typopop", 8), ("birthday-domino", 4)):
            page.locator(f'[data-zip="{slug}"]').first.scroll_into_view_if_needed()
            with page.expect_download(timeout=30000) as dl:
                page.locator(f'[data-zip="{slug}"]').first.click()
            d = dl.value
            path = OUT / f"qa-admin-zip-{slug}-20261207.zip"
            d.save_as(str(path))
            info = zip_info(path)
            files = [n for n in info["names"] if n not in ("manifest.json", "thumb.svg")]
            report["zips"][slug] = {
                "suggested": d.suggested_filename,
                "path": str(path),
                "files": len(info["names"]),
                "app_files": files,
                "expected_app_files": expected,
                "manifest": info["manifest"],
                "html_ok": ("<html" in info["html"].lower() and "</html>" in info["html"].lower()),
                "thumb": "thumb.svg" in info["names"],
                "bad": info["bad"],
            }
            page.wait_for_timeout(400)

        report["pc"]["shot"] = shot(page, OUT / "admin-play-zip-20261207.png")

        report["pc"]["console_errors"] = errors
        save_report(report)
        ctx.close()

        # ── 패키지 등록 → [ZIP] (별도 세션: WebKit 메모리 보호) ──
        pc = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        page = pc.new_page()
        login(page)
        page.click('.tab[data-tab="pkg"]')
        page.wait_for_selector("#panel-pkg", state="visible")
        page.click("#demoZipBtn")
        page.wait_for_selector("#registerBox:not([hidden])", timeout=15000)
        page.click('#regForm button[type="submit"]')
        page.wait_for_timeout(1200)
        page.click('.tab[data-tab="pkg"]')
        page.wait_for_selector('#panel-pkg', state="visible")
        page.wait_for_selector('#pkgList [data-zip="demo-star-catch"]', timeout=10000)
        with page.expect_download(timeout=30000) as dl:
            page.click('#pkgList [data-zip="demo-star-catch"]')
        d = dl.value
        path = OUT / "qa-admin-zip-demo-star-catch-20261207.zip"
        d.save_as(str(path))
        info = zip_info(path)
        report["zips"]["demo-star-catch"] = {
            "suggested": d.suggested_filename,
            "path": str(path),
            "files": len(info["names"]),
            "names": info["names"],
            "manifest": info["manifest"],
            "html_ok": ("<html" in info["html"].lower() and "별똥별" in info["html"]),
            "bad": info["bad"],
        }

        # 재업로드 호환(경로 보존) — birthday-domino.zip 을 ZIP 업로드 칸에 넣기
        page.set_input_files("#zipInput", str(OUT / "qa-admin-zip-birthday-domino-20261207.zip"))
        page.wait_for_selector("#zipResult:not([hidden])", timeout=15000)
        page.wait_for_timeout(500)
        txt = page.inner_text("#zipResult")
        report["reupload"] = {
            "result": txt,
            "vendor_kept": "vendor/three.module.js" in txt,
            "slug": page.input_value('#regForm input[name="slug"]'),
        }
        page.click("#regCancel")

        report["pkg_shot"] = shot(page, OUT / "admin-play-zip-20261207-pkg.png")
        save_report(report)
        pc.close()

        # ── 모바일 ──
        m = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True, is_mobile=True, has_touch=True)
        mp = m.new_page()
        merr = []
        mp.on("console", lambda x: merr.append(x.text) if x.type == "error" else None)
        mp.on("pageerror", lambda e: merr.append(str(e)))
        login(mp)
        mp.wait_for_timeout(700)
        report["mobile"]["overflow"] = mp.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        report["mobile"]["btn_overlap"] = mp.evaluate(
            """() => {
              let bad = [];
              document.querySelectorAll('#playRows .prow .acts').forEach(acts => {
                const bs = [...acts.querySelectorAll('button')].map(b => b.getBoundingClientRect());
                for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
                  const a = bs[i], c = bs[j];
                  if (a.width && c.width && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) bad.push(acts.closest('.prow').dataset.slug);
                }
              });
              return bad;
            }"""
        )
        report["mobile"]["btn_clipped"] = mp.evaluate(
            """() => [...document.querySelectorAll('#playRows .prow .acts button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim())"""
        )
        # 모바일에서도 실제 다운로드 1회
        mp.locator('[data-zip="typopop"]').first.scroll_into_view_if_needed()
        with mp.expect_download(timeout=30000) as dl:
            mp.locator('[data-zip="typopop"]').first.click()
        d = dl.value
        d.save_as(str(OUT / "qa-admin-zip-typopop-mobile-20261207.zip"))
        report["mobile"]["download"] = d.suggested_filename
        mp.wait_for_timeout(400)
        report["mobile"]["shot"] = shot(mp, OUT / "admin-play-zip-20261207-mobile.png")
        report["mobile"]["console_errors"] = merr
        m.close()

        # ── editor 권한 ──
        e = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        ep = e.new_page()
        login(ep, "editor", "editor2026")
        report["editor"] = {
            "zip_buttons": ep.locator("#playRows .prow [data-zip]").count(),
            "enabled": ep.locator("#playRows .prow [data-zip]:not([disabled])").count(),
            "role": ep.inner_text("#roleChipText"),
        }
        save_report(report)
        e.close()
        browser.close()

    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
