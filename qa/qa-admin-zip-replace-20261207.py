#!/usr/bin/env python3
"""반반 V2 어드민 — 기존 플레이 ZIP 교체 QA (2026-12-07 · 11차)

로컬 onetap-lab/v2 를 http 로 띄우고 Playwright(WebKit)로 실제 화면을 조작한다.
샌드박스 WebKit 이 가끔 죽으므로(PAGE CRASH) 단계마다 새 세션을 열고,
persistent profile 로 localStorage·IndexedDB 상태를 이어 쓴다.

S1  정적 typopop [수정] 모달 — 실패 ZIP 2종 → 정상 ZIP 미리보기 → 저장 → STORE/IndexedDB 확인
S2  어드민 [ZIP] 재다운로드 무결성 + 프론트 카드가 교체본을 여는지
    (S2 는 S1 을 연장한 별도 세션에서 S1 이 남긴 상태를 그대로 검사)
S3  새로 올린 패키지 플레이 demo-star-catch — [수정] 모달 ZIP 교체
S4  [패키지·신규 등록] 에서 같은 slug 등록 → confirm → 순서·고정 유지
S5  모바일 390×844 스크린샷·넘침
S6  파트너 뷰어(viewer) 교체 차단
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
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "qa"
TMP = pathlib.Path("/workspace/.tmp/banban-qa")
PROFILE = TMP / "profile"
TMP.joinpath("tmp").mkdir(parents=True, exist_ok=True)
os.environ["TMPDIR"] = str(TMP / "tmp")
PORT = 8825
BASE = f"http://127.0.0.1:{PORT}/admin.html"
SITE = f"http://127.0.0.1:{PORT}/index.html"

MARK_T = "REPLACED-TYPOPOP-MARKER-1"
MARK_P = "REPLACED-PKG-MARKER-2"
MARK_R = "REPLACED-RESUBMIT-MARKER-3"

report = {"steps": {}, "crashes": []}


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(V2))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def make_zip(path, files, method=zipfile.ZIP_DEFLATED):
    with zipfile.ZipFile(path, "w", method) as z:
        for name, data in files.items():
            z.writestr(name, data)


def build_fixtures():
    TMP.mkdir(parents=True, exist_ok=True)
    man_t = {"slug": "typopop", "title": "타이포팝", "sub": "글자로 노는 순간",
             "description": "교체본", "category": "game", "entry": "index.html",
             "thumbnail": "thumb.svg", "version": "1.1.0"}
    html_t = ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>typopop</title></head>'
              f'<body><h1 id="mark">{MARK_T}</h1><script src="vendor/util.js"></script></body></html>')
    make_zip(TMP / "typopop-replace-v1.zip", {
        "manifest.json": json.dumps(man_t, ensure_ascii=False, indent=2),
        "index.html": html_t,
        "thumb.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24"><rect width="32" height="24" fill="#FFD166"/></svg>',
        "vendor/util.js": 'window.__typopopUtil = 1;',
    })
    man_d = {"slug": "demo-star-catch", "title": "별똥별 잡기 V2", "category": "game",
             "entry": "index.html", "thumbnail": "thumb.svg", "version": "2.0.0"}
    html_p = ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>demo v2</title></head>'
              f'<body><h1 id="mark">{MARK_P}</h1></body></html>')
    make_zip(TMP / "demo-replace-v2.zip", {
        "manifest.json": json.dumps(man_d, ensure_ascii=False, indent=2),
        "index.html": html_p,
        "thumb.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24"><circle cx="16" cy="12" r="10" fill="#7C63D8"/></svg>',
    })
    man_r = {"slug": "demo-star-catch", "title": "별똥별 잡기 V3", "category": "game",
             "entry": "index.html", "thumbnail": "thumb.svg", "version": "3.0.0"}
    html_r = ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>demo v3</title></head>'
              f'<body><h1 id="mark">{MARK_R}</h1></body></html>')
    make_zip(TMP / "demo-resubmit-v3.zip", {
        "manifest.json": json.dumps(man_r, ensure_ascii=False, indent=2),
        "index.html": html_r,
        "thumb.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24"><circle cx="16" cy="12" r="10" fill="#2E8F6E"/></svg>',
    })
    make_zip(TMP / "bad-no-manifest.zip", {"index.html": "<h1>no manifest</h1>"})
    with zipfile.ZipFile(TMP / "bad-dotdot.zip", "w") as z:
        z.writestr("manifest.json", json.dumps({"slug": "x", "title": "x"}, ensure_ascii=False))
        z.writestr("index.html", "<h1>x</h1>")
        z.writestr("../evil.js", "window.__evil=1;")


# ── 세션 헬퍼 ────────────────────────────────────────────────
def session(pw, viewport, mobile=False, downloads=True):
    kw = {"viewport": viewport, "accept_downloads": downloads}
    if mobile:
        kw.update(device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx = pw.webkit.launch_persistent_context(str(PROFILE), **kw)
    # 이 샌드박스는 TLS 가 없어 Supabase 요청이 콘솔 에러를 뿜는다 — QA 대상이 아니므로 막는다
    ctx.route("**/*.supabase.co/**", lambda r: r.abort())
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    return ctx, page


def login(page):
    page.goto(BASE, wait_until="load")
    page.wait_for_selector("#gateForm")
    page.fill("#gateId", "admin")
    page.fill("#gatePw", "ncl2026")
    page.click("#gateForm button[type=submit]")
    page.wait_for_selector("#playRows .prow", timeout=15000)
    page.wait_for_timeout(500)


IDB_JS = """async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('banban_v2_pkgs', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const get = (k) => new Promise(res => { const q = db.transaction('files','readonly').objectStore('files').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  const html = await get('typopop');
  const files = await get('files:typopop');
  const htmlP = await get('demo-star-catch');
  const filesP = await get('files:demo-star-catch');
  return {
    typopop: { hasMarker: typeof html === 'string' && html.includes('REPLACED-TYPOPOP-MARKER-1'),
               files: (files || []).map(f => f.name) },
    pkg: { hasMarker2: typeof htmlP === 'string' && htmlP.includes('REPLACED-PKG-MARKER-2'),
           hasMarker3: typeof htmlP === 'string' && htmlP.includes('REPLACED-RESUBMIT-MARKER-3'),
           files: (filesP || []).map(f => f.name) }
  };
}"""


def play_state(page, slug):
    return page.evaluate("""(slug) => {
      const st = JSON.parse(localStorage.getItem('banban_v2_store') || '{}');
      const p = (st.plays || []).find(x => x.slug === slug);
      return p ? {slug: p.slug, order: p.order, pinned: !!p.pinned, published: !!p.published,
                  pkg: p.pkg || null, url: p.url, title: p.title} : null;
    }""", slug)


def clean(errs):
    return [e for e in errs if "TLS" not in e and "supabase" not in e.lower()]


def run_step(pw, name, fn):
    """WebKit 이 죽으면 한 번만 새 세션으로 재시도."""
    for attempt in (1, 2):
        try:
            return fn(pw)
        except Exception as e:
            report["crashes"].append(f"{name} attempt {attempt}: {type(e).__name__}: {str(e)[:200]}")
            if attempt == 2:
                raise
            print(f"!! {name} crashed, retrying — {type(e).__name__}")


# ── S1: 정적 typopop ZIP 교체 ───────────────────────────────
def s1(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s1", {})
    r["typopop_before"] = play_state(page, "typopop")

    page.click("#addPlayBtn")
    page.wait_for_selector("#playModal:not([hidden])")
    r["create_zipbox_hidden"] = page.locator("#pmZipBox").is_hidden()
    page.click("#pmCancel")
    page.wait_for_timeout(250)

    page.click('[data-edit="typopop"]')
    page.wait_for_selector("#playModal:not([hidden])")
    r["edit_zipbox_visible"] = page.locator("#pmZipBox").is_visible()

    page.set_input_files("#pmZipInput", str(TMP / "bad-no-manifest.zip"))
    page.wait_for_timeout(500)
    r["bad_no_manifest"] = page.locator("#pmZipResult").inner_text()
    r["bad_is_red"] = page.evaluate("() => !!document.querySelector('#pmZipResult.bad')")
    page.set_input_files("#pmZipInput", str(TMP / "bad-dotdot.zip"))
    page.wait_for_timeout(500)
    r["bad_dotdot"] = page.locator("#pmZipResult").inner_text()

    page.set_input_files("#pmZipInput", str(TMP / "typopop-replace-v1.zip"))
    page.wait_for_timeout(900)
    prev = page.locator("#pmZipResult").inner_text()
    r["preview"] = prev
    r["preview_has_name"] = "typopop-replace-v1.zip" in prev
    r["preview_has_count"] = "4개" in prev
    r["preview_has_size"] = "KB" in prev
    r["clear_btn_visible"] = page.locator("#pmZipClear").is_visible()
    page.locator("#pmZipBox").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / "admin-zip-replace-20261207.png"))
    r["modal_overflow"] = page.evaluate(
        "() => { const c=document.querySelector('#playModal .modal-card'); return c ? c.scrollWidth - c.clientWidth : -1; }")
    r["zip_result_overflow"] = page.evaluate(
        "() => { const c=document.querySelector('#pmZipResult'); return c ? c.scrollWidth - c.clientWidth : -1; }")

    page.click("#pmSavePublish")
    page.wait_for_timeout(1600)
    r["modal_closed"] = page.locator("#playModal").is_hidden()
    after = play_state(page, "typopop")
    r["typopop_after"] = after
    r["order_kept"] = r["typopop_before"]["order"] == after["order"]
    r["pinned_kept"] = r["typopop_before"]["pinned"] == after["pinned"]
    r["pkg_set"] = after["pkg"] == "typopop" and after["url"] == "apps/typopop/"
    r["title_kept"] = r["typopop_before"]["title"] == after["title"]
    idb = page.evaluate(IDB_JS)
    r["idb_marker"] = idb["typopop"]["hasMarker"]
    r["idb_files"] = idb["typopop"]["files"]
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S2: [ZIP] 재다운로드 + 프론트 카드 ──────────────────────
def s2(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s2", {})
    loc = page.locator('#playRows .prow[data-slug="typopop"] [data-zip]')
    loc.scroll_into_view_if_needed()
    r["zip_button_enabled"] = loc.is_enabled()
    with page.expect_download(timeout=30000) as dl:
        loc.click()
    dpath = TMP / "download-typopop.zip"
    dl.value.save_as(str(dpath))
    with zipfile.ZipFile(dpath) as z:
        names = z.namelist()
        idx = z.read("index.html").decode("utf-8", "replace")
    r["download_names"] = names
    r["download_marker"] = MARK_T in idx
    r["download_ok"] = sorted(names) == sorted(["manifest.json", "index.html", "thumb.svg", "vendor/util.js"])

    # 프론트 카드가 교체본을 여는지 — 모바일 폭(≤768)에서는 openPlay 가 같은 탭으로 이동해
    # blob URL 로 열리므로 팝업 없이 내용을 그대로 읽을 수 있다.
    front = ctx.new_page()
    front.set_viewport_size({"width": 390, "height": 844})
    front.goto(SITE, wait_until="load")
    front.wait_for_selector('article.card[data-slug="typopop"]', timeout=20000)
    try:
        front.click('article.card[data-slug="typopop"] [data-play]')
        front.wait_for_timeout(2500)
        body = front.content()
        r["front_opened_url"] = front.url[:30]
        r["front_body_marker"] = MARK_T in body
        r["front_body_title"] = front.title()
    except Exception as e:
        r["front_body_marker"] = f"error: {str(e)[:160]}"
    front.close()
    ctx.close()


# ── S3: 새로 올린 패키지 플레이 ZIP 교체 ────────────────────
def s3(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s3", {})
    page.click('.tab[data-tab="pkg"]')
    page.wait_for_timeout(350)
    page.click("#demoZipBtn")
    page.wait_for_selector("#registerBox:not([hidden])")
    page.click('#regForm button[type="submit"]')
    page.wait_for_timeout(1200)
    demo_before = play_state(page, "demo-star-catch")
    r["demo_before"] = demo_before
    r["registered"] = demo_before is not None
    page.click('.tab[data-tab="plays"]')
    page.wait_for_timeout(450)
    page.click('[data-edit="demo-star-catch"]')
    page.wait_for_selector("#playModal:not([hidden])")
    page.set_input_files("#pmZipInput", str(TMP / "demo-replace-v2.zip"))
    page.wait_for_timeout(900)
    r["demo_preview"] = page.locator("#pmZipResult").inner_text()[:220]
    page.click("#pmSavePublish")
    page.wait_for_timeout(1600)
    demo_after = play_state(page, "demo-star-catch")
    r["demo_after"] = demo_after
    r["order_kept"] = demo_before["order"] == demo_after["order"]
    r["pinned_kept"] = demo_before["pinned"] == demo_after["pinned"]
    r["title_kept_from_modal"] = demo_after["title"] == demo_before["title"]   # 모달에서 안 바꿨으니 기존 제목 유지가 정상
    idb = page.evaluate(IDB_JS)
    r["marker2"] = idb["pkg"]["hasMarker2"]
    r["files"] = idb["pkg"]["files"]
    ctx.close()


# ── S4: 같은 slug 재등록 → confirm 후 교체 ──────────────────
def s4(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s4", {})
    before = play_state(page, "demo-star-catch")
    r["before"] = before
    page.click('.tab[data-tab="pkg"]')
    page.wait_for_timeout(350)
    page.set_input_files("#zipInput", str(TMP / "demo-resubmit-v3.zip"))
    page.wait_for_selector("#registerBox:not([hidden])")
    r["slug_prefilled"] = page.input_value('#regForm input[name="slug"]')
    page.fill('#regForm input[name="title"]', "별똥별 잡기 V3")
    dialogs = []

    def on_dialog(d):
        dialogs.append(d.message)
        d.accept()
    page.on("dialog", on_dialog)
    page.click('#regForm button[type="submit"]')
    page.wait_for_timeout(1800)
    page.remove_listener("dialog", on_dialog)
    r["confirm_message"] = dialogs
    resub = play_state(page, "demo-star-catch")
    r["after"] = resub
    r["order_kept"] = before["order"] == resub["order"]
    r["pinned_kept"] = before["pinned"] == resub["pinned"]
    r["title"] = resub["title"]
    r["card_count"] = page.evaluate(
        """() => (JSON.parse(localStorage.getItem('banban_v2_store') || '{}').plays || [])
                .filter(p => p.slug === 'demo-star-catch').length""")
    idb = page.evaluate(IDB_JS)
    r["marker3"] = idb["pkg"]["hasMarker3"]
    r["files"] = idb["pkg"]["files"]
    r["overflow"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    ctx.close()


# ── S5: 모바일 390×844 ─────────────────────────────────────
def s5(pw):
    ctx, page = session(pw, {"width": 390, "height": 844}, mobile=True)
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s5", {})
    page.click('[data-edit="typopop"]')
    page.wait_for_selector("#playModal:not([hidden])")
    page.set_input_files("#pmZipInput", str(TMP / "typopop-replace-v1.zip"))
    page.wait_for_timeout(1000)
    page.locator("#pmZipBox").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / "admin-zip-replace-20261207-mobile.png"))
    r["preview"] = page.locator("#pmZipResult").inner_text()[:180]
    r["page_overflow"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    r["modal_overflow"] = page.evaluate(
        "() => { const c=document.querySelector('#playModal .modal-card'); return c ? c.scrollWidth - c.clientWidth : -1; }")
    r["box_within_card"] = page.evaluate(
        """() => { const c=document.querySelector('#playModal .modal-card').getBoundingClientRect();
                   const b=document.querySelector('#pmZipBox').getBoundingClientRect();
                   return b.left >= c.left - 1 && b.right <= c.right + 1; }""")
    r["sizes"] = page.evaluate(
        """() => ['#pmZipBox label.btn', '#pmZipClear', '#pmSavePublish', '#pmSaveDraft'].map(s => {
              const e=document.querySelector(s); if (!e) return [s, null];
              const r=e.getBoundingClientRect(); return [s, Math.round(r.width), Math.round(r.height)]; })""")
    r["zip_box_visible"] = page.locator("#pmZipBox").is_visible()
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S6: 파트너 뷰어 차단 ───────────────────────────────────
def s6(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s6", {})
    page.select_option("#roleSwitch", "viewer")
    page.wait_for_timeout(900)
    r["plays_panel_hidden"] = page.locator("#panel-plays").is_hidden()
    r["edit_buttons"] = page.locator("#playRows [data-edit]").count()
    r["zip_buttons"] = page.locator("#playRows [data-zip]").count()
    page.evaluate("() => { const b = document.querySelector('[data-edit=\"typopop\"]'); if (b) b.click(); }")
    page.wait_for_timeout(400)
    r["modal_hidden_after_edit_click"] = page.locator("#playModal").is_hidden()
    page.evaluate("() => document.querySelector('#addPlayBtn').click()")
    page.wait_for_timeout(300)
    r["toast"] = page.evaluate("() => (document.querySelector('#saveMsg') || {}).textContent || ''")
    r["toast_on"] = page.evaluate("() => !!document.querySelector('#saveState.on')")
    r["create_modal_hidden"] = page.locator("#playModal").is_hidden()
    ctx.close()


# ── S7: ZIP 없이 메타만 수정 (기존 동작 보존) ───────────────
def s7(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s7", {})
    before = play_state(page, "birthday-domino")
    keys_before = page.evaluate("""async () => { const db = await new Promise(res => { const q = indexedDB.open('banban_v2_pkgs', 1); q.onsuccess = () => res(q.result); });
        return await new Promise(res => { const q = db.transaction('files','readonly').objectStore('files').getAllKeys(); q.onsuccess = () => res((q.result||[]).map(String)); }); }""")
    page.click('[data-edit="birthday-domino"]')
    page.wait_for_selector("#playModal:not([hidden])")
    page.fill('#playForm input[name="sub"]', "메타만 수정 QA")
    page.click("#pmSavePublish")
    page.wait_for_timeout(1200)
    after = play_state(page, "birthday-domino")
    keys_after = page.evaluate("""async () => { const db = await new Promise(res => { const q = indexedDB.open('banban_v2_pkgs', 1); q.onsuccess = () => res(q.result); });
        return await new Promise(res => { const q = db.transaction('files','readonly').objectStore('files').getAllKeys(); q.onsuccess = () => res((q.result||[]).map(String)); }); }""")
    r.update({"before": before, "after": after,
              "pkg_unchanged": before["pkg"] == after["pkg"],
              "order_kept": before["order"] == after["order"],
              "sub_saved": page.evaluate("() => (JSON.parse(localStorage.getItem('banban_v2_store')||'{}').plays||[]).find(p=>p.slug==='birthday-domino').sub"),
              "idb_keys_before": keys_before, "idb_keys_after": keys_after,
              "idb_unchanged": keys_before == keys_after})
    ctx.close()


def main():
    build_fixtures()
    serve()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        for name, fn in (("s1", s1), ("s2", s2), ("s3", s3), ("s4", s4), ("s5", s5), ("s6", s6), ("s7", s7)):
            print(f"== {name} ==")
            try:
                run_step(pw, name, fn)
            except Exception as e:
                report["steps"].setdefault(name, {})["fatal"] = f"{type(e).__name__}: {str(e)[:300]}"
            (OUT / "zip-replace-qa-20261207.json").write_text(
                json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
