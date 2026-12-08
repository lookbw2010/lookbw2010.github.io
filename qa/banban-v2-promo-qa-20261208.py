#!/usr/bin/env python3
"""반반 V2 — 배너·팝업 다중 CRUD 검수 (PC 1440 · 모바일 390)
· 어드민: 목록/등록/수정/삭제/ON·OFF/순서/배지/모달
· 프론트: 최우선 1개 노출 · ESC·✕·오늘 그만 보기 · 잠금 잔여 0 · 가로 넘침 0
· Supabase·CDN 요청은 막아 실제 운영 데이터(store:v2)를 건드리지 않는다.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8791"
OUT = sys.argv[2] if len(sys.argv) > 2 else "work/qa-banban-promo-20261208"
os.makedirs(OUT, exist_ok=True)

ADMIN = BASE + "/onetap-lab/v2/admin.html"
PFX = {"ribbon": "bn", "popup": "pp"}
FRONT = BASE + "/onetap-lab/v2/"


def shot(pg, name, full=False):
    pg.screenshot(path=f"{OUT}/{name}.png", full_page=full)


def check(rec, key, ok, detail=""):
    rec[key] = {"ok": bool(ok), "detail": detail}


def real(errs):
    """검수용으로 막은 Supabase·CDN 요청 실패(ERR_FAILED)는 제외한 실제 JS 오류."""
    return [e for e in errs if "ERR_FAILED" not in e]


def open_admin(ctx, vp, tag, rec):
    pg = ctx.new_page()
    pg.set_viewport_size(vp)
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.goto(ADMIN, wait_until="load", timeout=40000)
    pg.wait_for_timeout(900)
    pg.fill("#gateId", "admin")
    pg.fill("#gatePw", "ncl2026")
    pg.click("#gateForm button[type=submit]")
    pg.wait_for_timeout(900)
    pg.click('.tab[data-tab="promo"]')
    pg.wait_for_timeout(700)
    return pg, errs


def add_item(pg, kind, title, link="", body="", frm="", to="", on=True, image=""):
    pre = PFX[kind]
    pg.click(f'[data-promo-add="{kind}"]')
    pg.wait_for_selector(f'#{pre}Modal:not([hidden])', timeout=5000)
    form = f'#{pre}Form'
    pg.fill(f'{form} input[name="title"]', title)
    if body:
        pg.fill(f'{form} textarea[name="body"]', body)
    if link:
        pg.fill(f'{form} input[name="link"]', link)
    if image:
        pg.fill(f'{form} input[name="image"]', image)
    if frm:
        pg.fill(f'{form} input[name="from"]', frm)
    if to:
        pg.fill(f'{form} input[name="to"]', to)
    if on:
        pg.check(f'{form} input[name="on"]')
    pg.click(f'{form} button[type="submit"]')
    pg.wait_for_timeout(450)


def rows(pg, kind):
    return pg.eval_on_selector_all(
        f'#{PFX[kind]}List .pv-item',
        """els => els.map(e => ({
            title: e.querySelector('.pv-title').innerText.trim(),
            badge: e.querySelector('.pv-badge').innerText.trim(),
            order: e.querySelector('.pv-order').innerText.trim(),
            on: e.querySelector('[data-on]').getAttribute('aria-pressed')
        }))""",
    )


def run():
    rec = {"base": BASE, "out": OUT}
    today = os.popen("date +%Y-%m-%d").read().strip()
    rec["today"] = today

    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = br.new_context(viewport={"width": 1440, "height": 900})
        ctx.route("**/*supabase.co/**", lambda r: r.abort())
        ctx.route("**cdn.jsdelivr.net/**", lambda r: r.abort())

        # ── 1) 어드민 PC ──
        pg, errs = open_admin(ctx, {"width": 1440, "height": 900}, "pc", rec)
        rec["admin_pc_gate_ok"] = pg.eval_on_selector("#admRoot", "e => !e.hidden")
        rec["empty_ribbon"] = pg.eval_on_selector("#bnEmpty", "e => !e.hidden")
        rec["empty_popup"] = pg.eval_on_selector("#ppEmpty", "e => !e.hidden")
        rec["mobile_view_btn"] = pg.eval_on_selector_all("[data-promo-add]", "e => e.length")

        add_item(pg, "ribbon", "이번 주 새 플레이 3종이 열렸어요", link="#services", frm="2026-01-01", to="2027-12-31")
        add_item(pg, "ribbon", "12월 20일 겨울 이벤트 안내", frm="2027-01-05", to="2027-01-31")
        add_item(pg, "ribbon", "지난여름 이벤트 배너", to="2026-11-01")
        add_item(pg, "ribbon", "준비 중인 배너", on=False)
        pg.wait_for_timeout(300)
        r1 = rows(pg, "ribbon")
        rec["ribbon_rows"] = r1
        check(rec, "ribbon_4_created", len(r1) == 4, str(len(r1)))
        check(rec, "badge_live", any(x["badge"] == "노출 중" for x in r1), str([x["badge"] for x in r1]))
        check(rec, "badge_scheduled", any(x["badge"] == "예약 대기" for x in r1))
        check(rec, "badge_ended", any(x["badge"] == "기간 종료" for x in r1))
        check(rec, "badge_off", any(x["badge"] == "꺼짐" for x in r1))
        rec["count_bn"] = pg.inner_text("#bnCount")
        shot(pg, "admin-PC1440-list")

        # 순서 이동 — 4번째(준비 중)를 위로
        pg.click('#bnList .pv-item:nth-child(4) [data-mv="up"]')
        pg.wait_for_timeout(350)
        r2 = rows(pg, "ribbon")
        rec["reorder_to_3"] = r2[2]["title"]
        check(rec, "reorder_ok", r2[2]["title"] == "준비 중인 배너", str([x["title"] for x in r2]))
        # 맨 위 ▲ 비활성 / 맨 아래 ▼ 비활성
        rec["up_disabled_first"] = pg.eval_on_selector('#bnList .pv-item:first-child [data-mv="up"]', "e => e.disabled")
        rec["down_disabled_last"] = pg.eval_on_selector('#bnList .pv-item:last-child [data-mv="down"]', "e => e.disabled")

        # 수정 — 첫 배너 문구 바꾸기 + 모달 스크린샷
        pg.click('#bnList .pv-item:nth-child(1) [data-edit]')
        pg.wait_for_selector("#bnModal:not([hidden])")
        pg.wait_for_timeout(350)
        shot(pg, "admin-PC1440-modal-ribbon")
        rec["edit_prefill"] = pg.input_value('#bnForm input[name="title"]')
        pg.fill('#bnForm input[name="title"]', "이번 주 새 플레이 3종이 열렸어요 (수정)")
        pg.click('#bnForm button[type="submit"]')
        pg.wait_for_timeout(400)
        r3 = rows(pg, "ribbon")
        check(rec, "edit_ok", r3[0]["title"].endswith("(수정)"), r3[0]["title"])

        # 삭제 — '지난여름 이벤트 배너' (확인창 문구 수집)
        msgs = []
        pg.once("dialog", lambda d: (msgs.append(d.message), d.accept()))
        idx = next(i for i, x in enumerate(rows(pg, "ribbon")) if x["title"] == "지난여름 이벤트 배너")
        pg.click(f'#bnList .pv-item:nth-child({idx + 1}) [data-del]')
        pg.wait_for_timeout(500)
        r4 = rows(pg, "ribbon")
        rec["delete_dialog"] = msgs[0] if msgs else ""
        check(rec, "delete_ok", len(r4) == 3 and all("지난여름" not in x["title"] for x in r4), str(len(r4)))

        # ON/OFF 토글 — '준비 중인 배너' 켜기
        idx2 = next(i for i, x in enumerate(r4) if x["title"] == "준비 중인 배너")
        pg.click(f'#bnList .pv-item:nth-child({idx2 + 1}) [data-on]')
        pg.wait_for_timeout(400)
        r5 = rows(pg, "ribbon")
        rec["toggle_badge"] = r5[idx2]["badge"]
        check(rec, "toggle_ok", r5[idx2]["on"] == "true", r5[idx2]["on"])

        # 팝업 2개 등록
        add_item(pg, "popup", "반반 오픈 기념 이벤트", link="#services",
                 body="첫 방문하신 분께 새 플레이 3종을 먼저 보여 드려요.", frm="2026-01-01", to="2027-12-31")
        add_item(pg, "popup", "새해 맞이 이벤트", frm="2027-01-01", to="2027-01-31")
        pg.wait_for_timeout(300)
        p1 = rows(pg, "popup")
        rec["popup_rows"] = p1
        check(rec, "popup_2_created", len(p1) == 2, str(len(p1)))
        rec["count_pp"] = pg.inner_text("#ppCount")
        pg.click('#ppList .pv-item:nth-child(1) [data-edit]')
        pg.wait_for_selector("#ppModal:not([hidden])")
        pg.wait_for_timeout(350)
        shot(pg, "admin-PC1440-modal-popup")
        rec["popup_edit_prefill"] = pg.input_value('#ppForm input[name="title"]')
        pg.click('#ppForm button[data-promo-close="popup"]')
        pg.wait_for_timeout(300)
        rec["popup_modal_closed"] = pg.eval_on_selector("#ppModal", "e => e.hidden")

        # 스냅샷(최근 변경 기록)에 배너·팝업이 함께 저장되는지
        snap = pg.evaluate("() => { try { return JSON.parse(localStorage.getItem('banban_v2_snapshots')||'[]'); } catch(e){ return []; } }")
        rec["snap_count"] = len(snap)
        rec["snap0"] = {
            "label": snap[0]["label"] if snap else None,
            "ribbons": len((snap[0].get("promo") or {}).get("ribbons") or []) if snap else None,
            "popups": len((snap[0].get("promo") or {}).get("popups") or []) if snap else None,
        }
        check(rec, "snapshot_promo", bool(snap) and rec["snap0"]["ribbons"] is not None)

        # 넘침·에러
        rec["admin_pc_hOver"] = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        rec["admin_pc_errors"] = real(errs)
        rec["admin_pc_blocked_reqs"] = len(errs) - len(real(errs))
        check(rec, "admin_pc_console_0", not real(errs), str(real(errs))[:200])

        # ── 1-1) 권한별 (editor 허용 / viewer 차단) ──
        def role_page(uid, pw):
            rp = ctx.new_page()
            rp.set_viewport_size({"width": 1440, "height": 900})
            rp.goto(ADMIN, wait_until="load", timeout=40000)
            rp.wait_for_timeout(700)
            rp.fill("#gateId", uid)
            rp.fill("#gatePw", pw)
            rp.click("#gateForm button[type=submit]")
            rp.wait_for_timeout(800)
            return rp
        ep = role_page("editor", "editor2026")
        ep.click('.tab[data-tab="promo"]')
        ep.wait_for_timeout(400)
        rec["editor_tab"] = ep.eval_on_selector('.tab[data-tab="promo"]', "e => ({hidden: e.hidden, selected: e.getAttribute('aria-selected')})")
        rec["editor_can_list"] = ep.eval_on_selector("#bnList", "e => !!e")
        ep.close()
        vp2 = role_page("partner", "partner2026")
        rec["viewer_tab"] = vp2.eval_on_selector('.tab[data-tab="promo"]', "e => ({hidden: e.hidden})")
        rec["viewer_after_login"] = {"tabHidden": rec["viewer_tab"]["hidden"], "panelHidden": vp2.eval_on_selector("#panel-promo", "e => e.hidden")}
        vp3 = ctx.new_page()
        vp3.goto(ADMIN + "#promo", wait_until="load", timeout=40000)
        vp3.wait_for_timeout(700)
        vp3.fill("#gateId", "partner")
        vp3.fill("#gatePw", "partner2026")
        vp3.click("#gateForm button[type=submit]")
        vp3.wait_for_timeout(800)
        rec["viewer_hash_panel"] = vp3.eval_on_selector("#panel-promo", "e => e.hidden")
        vp3.close()
        vp2.close()
        check(rec, "editor_allowed", rec["editor_tab"]["selected"] == "true", str(rec["editor_tab"]))
        check(rec, "viewer_blocked", rec["viewer_tab"]["hidden"] and rec["viewer_after_login"]["panelHidden"] and rec["viewer_hash_panel"], str(rec["viewer_after_login"]) + " hash=" + str(rec.get("viewer_hash_panel")))

        # ── 2) 어드민 모바일 390 ──
        mp = ctx.new_page()
        mp.set_viewport_size({"width": 390, "height": 844})
        merrs = []
        mp.on("console", lambda m: merrs.append(m.text) if m.type == "error" else None)
        mp.on("pageerror", lambda e: merrs.append("pageerror: " + str(e)))
        mp.goto(ADMIN, wait_until="load", timeout=40000)
        mp.wait_for_timeout(800)
        mp.fill("#gateId", "admin")
        mp.fill("#gatePw", "ncl2026")
        mp.click("#gateForm button[type=submit]")
        mp.wait_for_timeout(800)
        mp.click('.tab[data-tab="promo"]')
        mp.wait_for_timeout(600)
        shot(mp, "admin-MO390-list", full=True)
        mp.click('#ppList .pv-item:nth-child(1) [data-edit]')
        mp.wait_for_selector("#ppModal:not([hidden])")
        mp.wait_for_timeout(400)
        shot(mp, "admin-MO390-modal-popup")
        mp.click('#ppForm button[data-promo-close="popup"]')
        mp.wait_for_timeout(250)
        rec["admin_mo_hOver"] = mp.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        rec["admin_mo_errors"] = real(merrs)
        check(rec, "admin_mo_console_0", not real(merrs), str(real(merrs))[:200])

        # ── 3) 프론트 PC ──
        fp = ctx.new_page()
        fp.set_viewport_size({"width": 1440, "height": 900})
        ferrs = []
        fp.on("console", lambda m: ferrs.append(m.text) if m.type == "error" else None)
        fp.on("pageerror", lambda e: ferrs.append("pageerror: " + str(e)))
        fp.goto(FRONT, wait_until="load", timeout=40000)
        fp.wait_for_timeout(1800)
        rec["front_ribbon"] = fp.eval_on_selector("#bbRibbon", "e => ({hidden: e.hidden, text: e.innerText.replace(/\\s+/g,' ').trim()})")
        rec["front_popup"] = fp.evaluate("() => { const p = document.querySelector('#bbPromoPop'); return {hidden: p.hidden, title: (p.querySelector('#ppTitle')||{}).innerText || '', lock: document.documentElement.classList.contains('bb-scroll-lock'), today: !!p.querySelector('.pp-today')}; }")
        check(rec, "front_ribbon_top1", rec["front_ribbon"]["text"].startswith("이번 주 새 플레이"), rec["front_ribbon"]["text"])
        check(rec, "front_popup_top1", rec["front_popup"]["title"] == "반반 오픈 기념 이벤트", rec["front_popup"]["title"])
        shot(fp, "front-PC1440-popup")
        # ESC 닫기 → 잠금 0
        fp.keyboard.press("Escape")
        fp.wait_for_timeout(500)
        rec["esc_close"] = fp.evaluate("() => ({hidden: document.querySelector('#bbPromoPop').hidden, lock: document.documentElement.classList.contains('bb-scroll-lock'), bodyTop: document.body.style.top})")
        check(rec, "esc_close_ok", rec["esc_close"]["hidden"] and not rec["esc_close"]["lock"], str(rec["esc_close"]))
        shot(fp, "front-PC1440-ribbon")
        # 띠배너 ✕
        fp.click("#bbRibbon .rb-x")
        fp.wait_for_timeout(350)
        rec["ribbon_close"] = fp.evaluate("() => ({hidden: document.querySelector('#bbRibbon').hidden, h: getComputedStyle(document.documentElement).getPropertyValue('--bb-ribbon-h')})")
        check(rec, "ribbon_close_ok", rec["ribbon_close"]["hidden"], str(rec["ribbon_close"]))
        rec["front_pc_hOver"] = fp.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        rec["front_pc_errors"] = real(ferrs)
        check(rec, "front_pc_console_0", not real(ferrs), str(real(ferrs))[:200])

        # ✕(세션) — 새 탭에서 닫고 새로고침하면 다시 안 뜸
        p2 = ctx.new_page()
        p2.set_viewport_size({"width": 1440, "height": 900})
        p2.goto(FRONT, wait_until="load", timeout=40000)
        p2.wait_for_timeout(1600)
        shown2 = p2.evaluate("() => !document.querySelector('#bbPromoPop').hidden")
        p2.click("#bbPromoPop .pp-x")
        p2.wait_for_timeout(400)
        closed2 = p2.evaluate("() => ({hidden: document.querySelector('#bbPromoPop').hidden, lock: document.documentElement.classList.contains('bb-scroll-lock')})")
        p2.reload(wait_until="load")
        p2.wait_for_timeout(1500)
        after2 = p2.evaluate("() => document.querySelector('#bbPromoPop').hidden")
        check(rec, "x_session_hide", shown2 and closed2["hidden"] and not closed2["lock"] and after2, f"shown={shown2} closed={closed2} reload_hidden={after2}")

        # 오늘 그만 보기 — localStorage 키에 오늘 날짜
        p3 = ctx.new_page()
        p3.set_viewport_size({"width": 1440, "height": 900})
        p3.goto(FRONT, wait_until="load", timeout=40000)
        p3.wait_for_timeout(1600)
        p3.click("#bbPromoPop .pp-today")
        p3.wait_for_timeout(400)
        keys = p3.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('banban_popup_hide_') === 0).map(k => [k, localStorage.getItem(k)])")
        p3.reload(wait_until="load")
        p3.wait_for_timeout(1500)
        hidden3 = p3.evaluate("() => document.querySelector('#bbPromoPop').hidden")
        rec["today_keys"] = keys
        rec["today_hide"] = {"keys": keys, "reload_hidden": hidden3}
        check(rec, "today_hide_ok", bool(keys) and keys[0][1] == today and hidden3, str(keys) + f" / today={today} / hidden={hidden3}")
        # 다음 테스트를 위해 오늘 숨김 해제
        p3.evaluate("() => { Object.keys(localStorage).filter(k => k.indexOf('banban_popup_hide_') === 0).forEach(k => localStorage.removeItem(k)); }")

        # ── 4) 프론트 모바일 390 ──
        fm = ctx.new_page()
        fm.set_viewport_size({"width": 390, "height": 844})
        merr2 = []
        fm.on("console", lambda m: merr2.append(m.text) if m.type == "error" else None)
        fm.on("pageerror", lambda e: merr2.append("pageerror: " + str(e)))
        fm.goto(FRONT, wait_until="load", timeout=40000)
        fm.wait_for_timeout(1600)
        shot(fm, "front-MO390-popup")
        fm.click("#bbPromoPop .pp-x")
        fm.wait_for_timeout(500)
        rec["front_mo_after_close"] = fm.evaluate("() => ({lock: document.documentElement.classList.contains('bb-scroll-lock'), hOver: document.documentElement.scrollWidth - window.innerWidth})")
        shot(fm, "front-MO390-ribbon")
        rec["front_mo_errors"] = real(merr2)
        check(rec, "front_mo_console_0", not real(merr2), str(real(merr2))[:200])

        # ── 5) 정리(테스트 항목 전부 삭제 → 빈 목록 복원) ──
        pg.bring_to_front()
        pg.click('.tab[data-tab="promo"]')
        pg.wait_for_timeout(300)
        for _ in range(10):
            n = pg.eval_on_selector_all("#bnList .pv-item, #ppList .pv-item", "e => e.length")
            if not n:
                break
            pg.once("dialog", lambda d: d.accept())
            pg.click("#bnList .pv-item [data-del], #ppList .pv-item [data-del]")
            pg.wait_for_timeout(350)
        # ── 4-1) 제목 없이 이미지+링크만 있는 팝업 (이미지 전용 이벤트 카드) ──
        add_item(pg, "popup", "", link="#services", image="/onetap-lab/v2/assets/art/jar.jpg", on=True)
        pg.wait_for_timeout(300)
        imgrec = rows(pg, "popup")
        rec["image_only_row"] = imgrec
        ip = ctx.new_page()
        ip.set_viewport_size({"width": 1440, "height": 900})
        ierr = []
        ip.on("console", lambda m: ierr.append(m.text) if m.type == "error" else None)
        ip.on("pageerror", lambda e: ierr.append("pageerror: " + str(e)))
        ip.goto(FRONT, wait_until="load", timeout=40000)
        ip.wait_for_timeout(1600)
        rec["image_only_popup"] = ip.evaluate("() => { const p = document.querySelector('#bbPromoPop'); const im = p.querySelector('.pp-img'); return {hidden: p.hidden, img: !!im, h2: !!p.querySelector('#ppTitle'), lock: document.documentElement.classList.contains('bb-scroll-lock')}; }")
        check(rec, "image_only_popup_ok", rec["image_only_popup"]["img"] and rec["image_only_popup"]["h2"] is False, str(rec["image_only_popup"]) + " / realErr=" + str(real(ierr))[:120])
        ip.close()
        pg.bring_to_front()
        pg.click('.tab[data-tab="promo"]')
        pg.wait_for_timeout(300)
        pg.once("dialog", lambda d: d.accept())
        pg.click("#ppList .pv-item [data-del]")
        pg.wait_for_timeout(400)

        rec["after_cleanup"] = pg.evaluate("() => { const p = JSON.parse(localStorage.getItem('banban_v2_store')||'{}').promo || {}; return {ribbons: (p.ribbons||[]).length, popups: (p.popups||[]).length}; }")
        rec["after_cleanup_counts"] = {"bn": pg.inner_text("#bnCount"), "pp": pg.inner_text("#ppCount")}
        check(rec, "cleanup_ok", rec["after_cleanup"]["ribbons"] == 0 and rec["after_cleanup"]["popups"] == 0, str(rec["after_cleanup"]))

        br.close()

    rec["pass"] = all(v.get("ok") for k, v in rec.items() if isinstance(v, dict) and "ok" in v)
    with open(f"{OUT}/qa.json", "w", encoding="utf-8") as f:
        json.dump(rec, f, ensure_ascii=False, indent=2)
    print(json.dumps(rec, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    run()
