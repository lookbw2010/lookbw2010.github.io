#!/usr/bin/env python3
"""반반 V2 어드민 — [패키지·신규 등록] 탭 제거 · [+ 새 플레이] 모달 일원화 QA (2026-12-08)

로컬 onetap-lab/v2 를 http 로 띄우고 Playwright(Chromium)로 실제 화면을 조작한다.
persistent profile 로 localStorage·IndexedDB 상태를 단계 사이에 이어 쓴다.

S1  탭 바에서 '패키지·신규 등록' 사라짐 / #pkg 해시 → plays 폴백
S2  [+ 새 플레이] 모달 ZIP 박스 기본 노출 → ZIP 업로드 자동 채움 → [임시저장(비공개)]
    → 목록 비공개 / 프론트 미노출 / 미리보기 노출 → 삭제 원복
S3  [수정] 모달 ZIP 교체 (순서·고정·제목 유지, IndexedDB 마커)
S4  같은 slug ZIP 등록 → 확인창 '취소' 안내 / '확인' 시 카드 1개 유지·순서 유지·파일 교체
S5  접이식 보관함(데모 ZIP 다운로드·보관함 목록·데모로 새 플레이 열기)
S6  모바일 390×844 — 탭·모달 ZIP 박스·넘침·스크린샷
S7  파트너 뷰어(viewer) — 탭 1개, 등록 차단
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

ROOT = pathlib.Path(__file__).resolve().parents[1]
V2 = ROOT / "onetap-lab" / "v2"
OUT = ROOT / "qa"
TMP = pathlib.Path("/workspace/.tmp/banban-unify-qa")
PROFILE = TMP / "profile"
TMP.joinpath("tmp").mkdir(parents=True, exist_ok=True)
os.environ["TMPDIR"] = str(TMP / "tmp")
PORT = 8831
BASE = f"http://127.0.0.1:{PORT}/admin.html"
SITE = f"http://127.0.0.1:{PORT}/index.html"

SLUG_NEW = "qa-new-play"
MARK_NEW = "QA-NEW-PLAY-MARKER-1"
MARK_REP = "QA-TYPOPOP-REPLACE-MARKER-2"
MARK_DUP = "QA-DUP-SLUG-MARKER-3"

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


def page_html(title, marker):
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{title}</title></head><body style="font:800 28px/1.4 sans-serif;padding:40px">'
            f'<h1 id="mark">{marker}</h1></body></html>')


THUMB = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">'
         '<rect width="320" height="240" fill="#EFF7F2"/><circle cx="160" cy="110" r="52" fill="#54B98F"/>'
         '<text x="160" y="205" text-anchor="middle" font-size="22" fill="#1F7E60">QA</text></svg>')


def build_fixtures():
    TMP.mkdir(parents=True, exist_ok=True)
    man = {"slug": SLUG_NEW, "title": "QA 자동 채움 플레이", "sub": "ZIP 자동 채움",
           "description": "ZIP manifest 에서 제목·부제·설명·카테고리·썸네일이 그대로 채워지는지 보는 테스트 패키지.",
           "category": "game", "entry": "index.html", "thumbnail": "thumb.svg", "version": "1.0.0"}
    make_zip(TMP / "qa-new-play.zip", {
        "manifest.json": json.dumps(man, ensure_ascii=False, indent=2),
        "index.html": page_html("QA 자동 채움", MARK_NEW),
        "thumb.svg": THUMB,
    })
    man2 = {"slug": "typopop", "title": "타이포팝 QA 교체", "category": "game",
            "entry": "index.html", "thumbnail": "thumb.svg", "version": "9.9.9"}
    make_zip(TMP / "qa-typopop-replace.zip", {
        "manifest.json": json.dumps(man2, ensure_ascii=False, indent=2),
        "index.html": page_html("typopop QA", MARK_REP),
        "thumb.svg": THUMB,
    })
    man3 = {"slug": "typopop", "title": "타이포팝 중복 slug", "category": "event" if False else "game",
            "entry": "index.html", "thumbnail": "thumb.svg", "version": "9.9.10"}
    make_zip(TMP / "qa-dup-slug.zip", {
        "manifest.json": json.dumps(man3, ensure_ascii=False, indent=2),
        "index.html": page_html("dup", MARK_DUP),
        "thumb.svg": THUMB,
    })
    make_zip(TMP / "qa-bad-no-manifest.zip", {"index.html": "<h1>no manifest</h1>"})


# ── 세션 헬퍼 ────────────────────────────────────────────────
def session(pw, viewport, mobile=False):
    kw = {"viewport": viewport, "accept_downloads": True}
    if mobile:
        kw.update(device_scale_factor=2, is_mobile=True, has_touch=True)
    # 이 샌드박스 WebKit 은 어드민 모달에서 렌더러가 죽는다(이전 버전도 동일 — 환경 문제, 2026-12-08 확인).
    # 로컬에 받아 둔 chromium libs 로 실행한다: LD_LIBRARY_PATH=/workspace/tmp/lo/optlib/usr/lib/x86_64-linux-gnu:/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu
    ctx = pw.chromium.launch_persistent_context(str(PROFILE), **kw)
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
    page.wait_for_timeout(400)


def play_state(page, slug):
    return page.evaluate("""(slug) => {
      const st = JSON.parse(localStorage.getItem('banban_v2_store') || '{}');
      const p = (st.plays || []).find(x => x.slug === slug);
      return p ? {slug: p.slug, order: p.order, pinned: !!p.pinned, published: !!p.published,
                  pkg: p.pkg || null, url: p.url, title: p.title, sub: p.sub || ''} : null;
    }""", slug)


def idb_marker(page, slug):
    return page.evaluate("""async (slug) => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('banban_v2_pkgs', 1);
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const get = (k) => new Promise(res => { const q = db.transaction('files','readonly').objectStore('files').get(k);
        q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
      const html = await get(slug);
      const files = await get('files:' + slug);
      return { html: typeof html === 'string' ? html : '', files: (files || []).map(f => f.name) };
    }""", slug)


def clean(errs):
    return [e for e in errs if "TLS" not in e and "supabase" not in e.lower()]


def run_step(pw, name, fn):
    for attempt in (1, 2):
        try:
            return fn(pw)
        except Exception as e:
            report["crashes"].append(f"{name} attempt {attempt}: {type(e).__name__}: {str(e)[:200]}")
            if attempt == 2:
                raise
            print(f"!! {name} crashed, retrying — {type(e).__name__}")


FLUSH = """() => { const b = document.querySelector('#saveState, #saveMsg');
      return ((document.querySelector('#saveMsg')||{}).textContent||''); }"""


# ── S1: 탭 정리 · #pkg 폴백 ─────────────────────────────────
def s1(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s1", {})
    tabs = page.evaluate("""() => Array.from(document.querySelectorAll('.tabs .tab'))
        .map(t => ({key: t.dataset.tab, label: t.textContent.trim(), hidden: !!t.hidden}))""")
    r["tabs"] = tabs
    r["tab_keys"] = [t["key"] for t in tabs]
    r["pkg_tab_removed"] = "pkg" not in [t["key"] for t in tabs]
    r["pkg_text_removed"] = "패키지·신규 등록" not in page.inner_text(".tabs")
    r["panel_pkg_removed"] = page.locator("#panel-pkg").count() == 0
    r["tabs_overflow"] = page.evaluate(
        """() => { const n = document.querySelector('.tabs'); return n ? n.scrollWidth - n.clientWidth : -1; }""")
    r["tab_sizes"] = page.evaluate("""() => Array.from(document.querySelectorAll('.tabs .tab'))
        .map(t => { const b = t.getBoundingClientRect(); return [t.dataset.tab, Math.round(b.width), Math.round(b.height)]; })""")

    # #pkg 로 들어와도 plays 로 폴백 (1) 새로고침 진입 (2) 같은 문서 안 해시 변경
    page.evaluate("() => { location.hash = 'pkg'; }")
    page.reload(wait_until="load")
    page.wait_for_timeout(1200)
    r["hash_after_pkg"] = page.evaluate("() => location.hash")
    r["plays_panel_visible_on_pkg"] = page.locator("#panel-plays").is_visible()
    r["selected_tab_on_pkg"] = page.evaluate(
        "() => (document.querySelector('.tab[aria-selected=\"true\"]') || {}).dataset ? document.querySelector('.tab[aria-selected=\"true\"]').dataset.tab : null")
    # 같은 문서 안에서 해시만 바뀌는 경우(인앱 링크)도 plays 유지
    page.evaluate("() => { location.hash = 'plays'; }")
    page.wait_for_timeout(200)
    page.evaluate("() => { location.hash = 'pkg'; }")
    page.wait_for_timeout(700)
    r["hash_after_pkg_hashchange"] = page.evaluate("() => location.hash")
    r["plays_visible_after_hashchange"] = page.locator("#panel-plays").is_visible()
    r["console_errors"] = clean(errs)
    page.locator(".tabs").screenshot(path=str(OUT / "banban-v2-admin-tabs-pc-20261208.png"))
    ctx.close()


# ── S2: 새 플레이 ZIP 자동 채움 → 임시저장 ─────────────────
def s2(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s2", {})

    page.click("#addPlayBtn")
    page.wait_for_selector("#playModal:not([hidden])")
    page.wait_for_timeout(300)
    r["zip_box_visible_on_create"] = page.locator("#pmZipBox").is_visible()
    r["zip_box_rect"] = page.evaluate("""() => { const b = document.querySelector('#pmZipBox').getBoundingClientRect();
        return {top: Math.round(b.top), left: Math.round(b.left), h: Math.round(b.height)}; }""")
    r["save_buttons"] = page.evaluate("""() => [document.querySelector('#pmSaveDraft').textContent.trim(),
        document.querySelector('#pmSavePublish').textContent.trim()]""")
    page.screenshot(path=str(OUT / "banban-v2-admin-newplay-empty-pc-20261208.png"))

    page.set_input_files("#pmZipInput", str(TMP / "qa-bad-no-manifest.zip"))
    page.wait_for_timeout(700)
    r["bad_zip_msg"] = page.locator("#pmZipResult").inner_text()[:200]
    r["bad_zip_red"] = page.evaluate("() => !!document.querySelector('#pmZipResult.bad')")

    page.set_input_files("#pmZipInput", str(TMP / "qa-new-play.zip"))
    page.wait_for_timeout(1100)
    r["zip_preview"] = page.locator("#pmZipResult").inner_text()
    r["clear_visible"] = page.locator("#pmZipClear").is_visible()
    filled = page.evaluate("""() => { const f = document.querySelector('#playForm').elements;
        const t = document.querySelector('#playThumbPrev');
        return {title: f.title.value, slug: f.slug.value, sub: f.sub.value, desc: f.desc.value,
                cat: f.cat.value, url: f.url.value,
                slugPrev: document.querySelector('#slugPrev').textContent,
                thumbKind: t.getAttribute('data-kind'),
                thumbImg: !!t.querySelector('img')}; }""")
    r["autofill"] = filled
    r["autofill_ok"] = (filled["title"] == "QA 자동 채움 플레이" and filled["slug"] == SLUG_NEW
                        and filled["sub"] == "ZIP 자동 채움" and filled["cat"] == "game"
                        and filled["url"] == f"apps/{SLUG_NEW}/" and filled["thumbImg"])
    r["modal_overflow"] = page.evaluate(
        "() => { const c=document.querySelector('#playModal .modal-card'); return c ? c.scrollWidth - c.clientWidth : -1; }")
    r["page_overflow"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    page.evaluate("() => { const c = document.querySelector('#playModal .modal-card'); if (c) c.scrollTop = 0; }")
    page.wait_for_timeout(250)
    page.screenshot(path=str(OUT / "banban-v2-admin-newplay-autofill-pc-20261208.png"))

    page.click("#pmSaveDraft")
    page.wait_for_timeout(1400)
    r["modal_closed"] = page.locator("#playModal").is_hidden()
    st = play_state(page, SLUG_NEW)
    r["state_after_draft"] = st
    r["draft_private"] = bool(st) and st["published"] is False
    r["draft_is_first"] = bool(st) and st["order"] == 1
    r["draft_pkg"] = bool(st) and st["pkg"] == SLUG_NEW and st["url"] == f"apps/{SLUG_NEW}/"
    row = page.locator(f'#playRows .prow[data-slug="{SLUG_NEW}"]')
    r["row_visible"] = row.count() == 1
    r["row_badge"] = row.locator(".mini-badge").first.inner_text() if row.count() else ""
    r["row_first"] = page.evaluate(
        "() => (document.querySelector('#playRows .prow') || {}).dataset ? document.querySelector('#playRows .prow').dataset.slug : null")
    idb = idb_marker(page, SLUG_NEW)
    r["idb_marker"] = MARK_NEW in idb["html"]
    r["idb_files"] = idb["files"]
    page.locator(f'#playRows .prow[data-slug="{SLUG_NEW}"]').scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / "banban-v2-admin-newplay-saved-pc-20261208.png"))

    # 프론트: 일반 방문자에게 안 보이고, 미리보기에서는 보인다
    front = ctx.new_page()
    front.goto(SITE, wait_until="load")
    front.wait_for_timeout(1800)
    r["front_public_card"] = front.locator(f'article[data-slug="{SLUG_NEW}"]').count()
    pv = ctx.new_page()
    pv.goto(SITE + "?preview=" + SLUG_NEW, wait_until="load")
    pv.wait_for_timeout(1800)
    r["front_preview_card"] = pv.locator(f'[data-slug="{SLUG_NEW}"]').count()
    r["front_preview_bar"] = pv.locator(".bb-preview-bar").count()
    pv.close()
    front.close()

    # 원복: 삭제
    page.on("dialog", lambda d: d.accept())
    page.click(f'#playRows [data-delplay="{SLUG_NEW}"]')
    page.wait_for_timeout(900)
    r["deleted"] = play_state(page, SLUG_NEW) is None
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S3: [수정] 모달 ZIP 교체 ────────────────────────────────
def s3(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s3", {})
    before = play_state(page, "typopop")
    r["before"] = before
    page.click('[data-edit="typopop"]')
    page.wait_for_selector("#playModal:not([hidden])")
    r["edit_zip_box_visible"] = page.locator("#pmZipBox").is_visible()
    r["edit_zip_title"] = page.locator("#pmZipTitle").inner_text()
    page.set_input_files("#pmZipInput", str(TMP / "qa-typopop-replace.zip"))
    page.wait_for_timeout(1100)
    r["edit_zip_msg"] = page.locator("#pmZipResult").inner_text()[:260]
    page.click("#pmSavePublish")
    page.wait_for_timeout(1500)
    after = play_state(page, "typopop")
    r["after"] = after
    r["order_kept"] = before["order"] == after["order"]
    r["pinned_kept"] = before["pinned"] == after["pinned"]
    r["title_kept"] = before["title"] == after["title"]
    r["pkg_set"] = after["pkg"] == "typopop"
    idb = idb_marker(page, "typopop")
    r["idb_marker"] = MARK_REP in idb["html"]
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S4: 같은 slug ZIP → 확인창 분기 ─────────────────────────
def s4(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s4", {})
    before = play_state(page, "typopop")
    r["before"] = before

    page.click("#addPlayBtn")
    page.wait_for_selector("#playModal:not([hidden])")
    page.set_input_files("#pmZipInput", str(TMP / "qa-dup-slug.zip"))
    page.wait_for_timeout(1100)
    r["dup_warning"] = page.locator("#pmZipResult").inner_text()[:400]
    r["dup_warning_shown"] = "이미" in r["dup_warning"]
    r["slug_filled"] = page.input_value('#playForm input[name="slug"]')

    # (1) 확인창에서 '취소' → 등록되지 않고 안내 문구
    dialogs = []

    def on_dialog(d):
        dialogs.append(d.message)
        d.dismiss()
    page.on("dialog", on_dialog)
    page.click("#pmSavePublish")
    page.wait_for_timeout(900)
    r["dismiss_dialogs"] = dialogs
    r["dismiss_err"] = page.locator("#pmErr").inner_text()
    r["modal_still_open"] = page.locator("#playModal").is_visible()
    r["count_after_dismiss"] = page.evaluate(
        """() => (JSON.parse(localStorage.getItem('banban_v2_store')||'{}').plays||[]).filter(p=>p.slug==='typopop').length""")

    # (2) 확인창에서 '확인' → 파일만 교체
    dialogs2 = []

    def on_dialog2(d):
        dialogs2.append(d.message)
        d.accept()
    page.remove_listener("dialog", on_dialog)
    page.on("dialog", on_dialog2)
    page.click("#pmSavePublish")
    page.wait_for_timeout(1600)
    r["accept_dialogs"] = dialogs2
    page.remove_listener("dialog", on_dialog2)
    r["modal_closed"] = page.locator("#playModal").is_hidden()
    after = play_state(page, "typopop")
    r["after"] = after
    r["order_kept"] = before["order"] == after["order"]
    r["pinned_kept"] = before["pinned"] == after["pinned"]
    r["title_kept"] = before["title"] == after["title"]
    r["card_count"] = page.evaluate(
        """() => (JSON.parse(localStorage.getItem('banban_v2_store')||'{}').plays||[]).filter(p=>p.slug==='typopop').length""")
    idb = idb_marker(page, "typopop")
    r["idb_marker_dup"] = MARK_DUP in idb["html"]
    r["page_overflow"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    ctx.close()


# ── S5: 접이식 보관함 ───────────────────────────────────────
def s5(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s5", {})
    box = page.locator("#pkgToolsBox")
    box.scroll_into_view_if_needed()
    r["details_exists"] = box.count() == 1
    r["closed_by_default"] = page.evaluate("() => !document.querySelector('#pkgToolsBox').open")
    r["summary_text"] = page.locator("#pkgToolsBox > summary").inner_text()
    page.click("#pkgToolsBox > summary")
    page.wait_for_timeout(500)
    r["opened"] = page.evaluate("() => document.querySelector('#pkgToolsBox').open")
    r["pkg_rows"] = page.locator("#pkgList .pkg-item").count()
    r["pkg_titles"] = page.evaluate("""() => Array.from(document.querySelectorAll('#pkgList .pkg-item .nm')).map(e=>e.textContent)""")
    r["pkg_empty_hidden"] = page.locator("#pkgEmpty").is_hidden()
    with page.expect_download(timeout=30000) as dl:
        page.click("#demoZipDownload")
    dpath = TMP / "demo-download.zip"
    dl.value.save_as(str(dpath))
    with zipfile.ZipFile(dpath) as z:
        r["demo_zip_names"] = z.namelist()
        r["demo_zip_manifest"] = json.loads(z.read("manifest.json").decode("utf-8"))
    page.locator("#pkgToolsBox").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / "banban-v2-admin-pkgtools-pc-20261208.png"))

    # 데모 ZIP으로 새 플레이 모달 열기
    page.click("#demoZipBtn")
    page.wait_for_selector("#playModal:not([hidden])")
    page.wait_for_timeout(1200)
    r["demo_modal_slug"] = page.input_value('#playForm input[name="slug"]')
    r["demo_modal_title"] = page.input_value('#playForm input[name="title"]')
    r["demo_modal_msg"] = page.locator("#pmZipResult").inner_text()[:200]
    page.click("#pmCancel")
    page.wait_for_timeout(300)
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S6: 모바일 390×844 ─────────────────────────────────────
def s6(pw):
    ctx, page = session(pw, {"width": 390, "height": 844}, mobile=True)
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    login(page)
    r = report["steps"].setdefault("s6", {})
    r["pkg_tab_removed"] = "패키지·신규 등록" not in page.inner_text(".tabs")
    r["tabs_overflow"] = page.evaluate(
        """() => { const n = document.querySelector('.tabs'); return n ? n.scrollWidth - n.clientWidth : -1; }""")
    r["page_overflow"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    page.screenshot(path=str(OUT / "banban-v2-admin-plays-mobile-20261208.png"))

    page.click("#addPlayBtn")
    page.wait_for_selector("#playModal:not([hidden])")
    page.wait_for_timeout(400)
    r["zip_box_visible"] = page.locator("#pmZipBox").is_visible()
    r["zip_box_in_view"] = page.evaluate("""() => { const b = document.querySelector('#pmZipBox').getBoundingClientRect();
        return {top: Math.round(b.top), bottom: Math.round(b.bottom), vh: window.innerHeight}; }""")
    page.set_input_files("#pmZipInput", str(TMP / "qa-new-play.zip"))
    page.wait_for_timeout(1200)
    r["autofill_title"] = page.input_value('#playForm input[name="title"]')
    r["modal_overflow"] = page.evaluate(
        "() => { const c=document.querySelector('#playModal .modal-card'); return c ? c.scrollWidth - c.clientWidth : -1; }")
    r["page_overflow_modal"] = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    r["box_within_card"] = page.evaluate(
        """() => { const c = document.querySelector('#playModal .modal-card').getBoundingClientRect();
                   const b = document.querySelector('#pmZipBox').getBoundingClientRect();
                   return b.left >= c.left - 1 && b.right <= c.right + 1; }""")
    r["sizes"] = page.evaluate("""() => ['#pmZipBox label.btn', '#pmZipClear', '#pmSaveDraft', '#pmSavePublish']
        .map(s => { const e = document.querySelector(s); if (!e) return [s, null];
          const b = e.getBoundingClientRect(); return [s, Math.round(b.width), Math.round(b.height)]; })""")
    page.evaluate("() => { const c = document.querySelector('#playModal .modal-card'); if (c) c.scrollTop = 0; }")
    page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / "banban-v2-admin-newplay-autofill-mobile-20261208.png"))
    page.click("#pmCancel")
    page.wait_for_timeout(300)
    page.locator("#saveState, .adm-foot").first.scroll_into_view_if_needed()
    r["console_errors"] = clean(errs)
    ctx.close()


# ── S7: 파트너 뷰어 ────────────────────────────────────────
def s7(pw):
    ctx, page = session(pw, {"width": 1440, "height": 900})
    login(page)
    r = report["steps"].setdefault("s7", {})
    page.select_option("#roleSwitch", "viewer")
    page.wait_for_timeout(900)
    r["visible_tabs"] = page.evaluate("""() => Array.from(document.querySelectorAll('.tabs .tab'))
        .filter(t => !t.hidden).map(t => t.dataset.tab)""")
    r["pkg_tab_absent"] = "pkg" not in r["visible_tabs"]
    page.evaluate("() => document.querySelector('#addPlayBtn') && document.querySelector('#addPlayBtn').click()")
    page.wait_for_timeout(500)
    r["modal_hidden"] = page.locator("#playModal").is_hidden()
    r["toast"] = page.evaluate("() => ((document.querySelector('#saveMsg')||{}).textContent||'').trim()")
    page.goto(BASE + "#pkg", wait_until="load")
    page.wait_for_timeout(1200)
    r["hash_after_pkg"] = page.evaluate("() => location.hash")
    r["panel"] = page.evaluate("""() => Array.from(document.querySelectorAll('.panel'))
        .filter(p => !p.hidden).map(p => p.id)""")
    ctx.close()


def main():
    build_fixtures()
    serve()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        for name, fn in (("s1", s1), ("s2", s2), ("s3", s3), ("s4", s4),
                         ("s5", s5), ("s6", s6), ("s7", s7)):
            print(f"== {name} ==")
            try:
                run_step(pw, name, fn)
            except Exception as e:
                report["steps"].setdefault(name, {})["fatal"] = f"{type(e).__name__}: {str(e)[:300]}"
            (OUT / "banban-v2-admin-unify-qa-20261208.json").write_text(
                json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
