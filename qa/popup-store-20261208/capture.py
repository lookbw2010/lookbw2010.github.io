#!/usr/bin/env python3
"""반반 온라인 팝업 스토어 시안 — PC(1440×900) · 모바일(390×844) 캡처

· 배경: 실제 반반 V2 라이브 페이지(로컬 서버 서빙본) · 외부 요청은 전부 차단해
  Supabase counts/store 등 운영 데이터를 건드리지 않는다.
· PC: 반반 V2 화면 위에 460×820 독립 팝업창(브라우저 창 크롬 포함) 형태로 시안을 올린다.
· 모바일: 390×844 풀스크린 시안 화면.
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))          # = work/lookbw-hub
OUT = os.path.dirname(HERE)                                  # png는 qa/ 바로 아래
PORT = 8793
BASE = f"http://127.0.0.1:{PORT}"
STORE = BASE + "/qa/popup-store-20261208/store.html"

ONLY = sys.argv[1:] or ["pc", "mo"]


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


SPECIAL_CARD = r"""
<article class="card card-special" data-cat="special" data-slug="tamburins-popup" style="--acc:#B0864F;--acc-soft:#F3E6CE;--acc-line:#E3D2B2">
  <div class="visual" style="background:#151110">
    <div style="position:absolute;inset:0;background:
        radial-gradient(90% 70% at 78% 18%, rgba(206,158,88,.55) 0%, rgba(120,80,34,.18) 46%, rgba(21,17,16,0) 72%),
        linear-gradient(180deg,#1D1712 0%,#151110 62%)"></div>
    <svg viewBox="0 0 140 240" fill="none" preserveAspectRatio="xMidYMid meet" style="position:absolute;right:16%;bottom:9%;width:32%;height:auto" aria-hidden="true">
      <defs>
        <linearGradient id="cgl" x1="0" y1="90" x2="0" y2="230" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#E7B96F" stop-opacity=".32"/>
          <stop offset="1" stop-color="#8A5A22" stop-opacity=".10"/>
        </linearGradient>
      </defs>
      <path d="M28 96c0-13 9-19 22-21h40c13 2 22 8 22 21v104c0 12-8 20-20 20H48c-12 0-20-8-20-20z" fill="url(#cgl)"/>
      <g stroke="#E3C48F" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">
        <path d="M53 9h34v27H53z"/>
        <path d="M53 29h34" stroke-opacity=".55"/>
        <path d="M58 36v15M82 36v15"/>
        <path d="M58 51h24"/>
        <path d="M28 96c0-13 9-19 22-21h40c13 2 22 8 22 21v104c0 12-8 20-20 20H48c-12 0-20-8-20-20z"/>
        <path d="M44 118h52v60H44z" stroke-opacity=".7"/>
        <path d="M52 132h36M56 142h28M52 152h36" stroke-opacity=".45"/>
      </g>
      <text x="70" y="170" text-anchor="middle" font-family="Georgia,serif" font-size="6.4" letter-spacing="1.9" fill="#E3C48F" fill-opacity=".85">CHAMO</text>
      <text x="70" y="204" text-anchor="middle" font-family="Georgia,serif" font-size="5" letter-spacing="1.5" fill="#E3C48F" fill-opacity=".45">TAMBURINS</text>
    </svg>
    <div style="position:absolute;left:22px;top:22px;font-family:Georgia,'Noto Serif CJK KR',serif;font-size:15px;letter-spacing:.3em;color:#F2E6CE">TAMBURINS</div>
    <div style="position:absolute;left:22px;top:46px;font-size:10.5px;letter-spacing:.2em;color:rgba(242,230,206,.6)">SEONGSU POP-UP</div>
    <span class="cap" style="background:rgba(20,16,12,.62);border-color:rgba(242,230,206,.22);color:#F6EDDA">성수 온라인 팝업 · 14일 한정</span>
  </div>
  <div class="card-body">
    <span class="m-badge special" style="background:#FBF3E3;border:1px solid #EAD6B2;color:#8A6A2A">✦ SPECIAL</span>
    <h3>탬버린즈 성수 온라인 팝업</h3>
    <p>세 가지 질문으로 찾는 나의 겨울 향. 성수 쇼룸에서 현장 샘플 교환권으로 이어집니다.</p>
    <div class="tags"><span class="tag" style="background:#FBF3E3;border:1px solid #EAD6B2;color:#8A6A2A">향 찾기</span><span class="tag" style="background:#FBF3E3;border:1px solid #EAD6B2;color:#8A6A2A">샘플 교환권</span></div>
    <div class="card-foot"></div>
    <button type="button" class="m-cta">팝업 열기 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
  </div>
</article>
"""

OVERLAY_CSS = """
#bbMockScrim{position:fixed;inset:0;background:rgba(24,16,8,.12);z-index:99990;pointer-events:none}
#bbMockWin{position:fixed;left:50%;top:23px;transform:translateX(-50%);width:462px;height:854px;
  background:#0D0A07;border-radius:13px;overflow:hidden;z-index:99999;
  box-shadow:0 60px 120px -20px rgba(24,14,4,.55), 0 0 0 1px rgba(255,255,255,.12), 0 2px 6px rgba(0,0,0,.35)}
#bbMockWin .mw-chrome{position:relative;height:34px;display:flex;align-items:center;justify-content:center;
  background:#E9E4DB;border-bottom:1px solid #CEC6B8}
#bbMockWin .mw-dots{position:absolute;left:13px;display:flex;gap:6px}
#bbMockWin .mw-dots i{width:9px;height:9px;border-radius:50%;background:#C9C1B3;display:block}
#bbMockWin .mw-title{font:500 11.5px/1 Pretendard,-apple-system,"Noto Sans CJK KR",sans-serif;
  color:#5E584F;letter-spacing:-.01em}
#bbMockWin .mw-body{width:460px;height:820px;overflow:hidden;background:#16120E}
#bbMockWin iframe{width:460px;height:820px;border:0;display:block}
"""


def block_external(page):
    page.route("**/*", lambda route: route.abort()
    if not (route.request.url.startswith(BASE) or route.request.url.startswith("data:"))
    else route.continue_())


def build_pc(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    block_external(pg)
    pg.goto(BASE + "/onetap-lab/v2/index.html", wait_until="load", timeout=45000)
    pg.wait_for_selector("#grid .card", timeout=15000)
    pg.wait_for_timeout(700)

    # 스페셜 카드 삽입(런타임 주입 — 운영 파일은 건드리지 않는다)
    pg.evaluate(
        """(html) => {
            const grid = document.getElementById('grid');
            const tpl = document.createElement('template');
            tpl.innerHTML = html.trim();
            grid.insertBefore(tpl.content.firstElementChild, grid.firstElementChild);
            document.documentElement.style.scrollBehavior = 'auto';
            window.scrollTo(0, 553);
        }""",
        SPECIAL_CARD,
    )
    pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(OUT, "_dev-backdrop-pc.png"))

    pg.evaluate(
        """(css) => {
            const st = document.createElement('style');
            st.textContent = css;
            document.head.appendChild(st);
            const scrim = document.createElement('div');
            scrim.id = 'bbMockScrim';
            const win = document.createElement('div');
            win.id = 'bbMockWin';
            win.innerHTML = '<div class="mw-chrome"><span class="mw-dots"><i></i><i></i><i></i></span>'
              + '<span class="mw-title">TAMBURINS × 성수 온라인 팝업 — 반반</span></div>'
              + '<div class="mw-body"><iframe src="__URL__" scrolling="no"></iframe></div>';
            document.body.appendChild(scrim);
            document.body.appendChild(win);
            return new Promise(res => {
              const f = win.querySelector('iframe');
              f.addEventListener('load', () => setTimeout(res, 900));
              setTimeout(res, 3500);
            });
        }""".replace("__URL__", STORE),
        OVERLAY_CSS,
    )
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(OUT, "banban-popup-store-pc-20261208.png"))
    metrics = pg.evaluate(
        """() => {
            const g = document.getElementById('grid');
            const w = document.getElementById('bbMockWin').getBoundingClientRect();
            const f = document.querySelector('#bbMockWin iframe');
            const fd = f.contentDocument;
            return {grid_cards: g.children.length,
                    win: [Math.round(w.left), Math.round(w.top), Math.round(w.width), Math.round(w.height)],
                    iframe_scroll: [fd.documentElement.scrollWidth, fd.documentElement.clientWidth,
                                    fd.documentElement.scrollHeight, fd.documentElement.clientHeight],
                    page_overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth};
        }"""
    )
    print("PC", json.dumps(metrics, ensure_ascii=False), "errs:", errs[:4])
    ctx.close()


def build_mo(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, user_agent=
                              "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
                              "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    block_external(pg)
    pg.goto(STORE, wait_until="networkidle", timeout=30000)
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(OUT, "banban-popup-store-mo-20261208.png"))
    m = pg.evaluate(
        """() => {
            const d = document.documentElement;
            const pick = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect();
              return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
            const fonts = {};
            ['.choice b','.btn.pri','.btn.sec','.qsec h2','.hero h1','.peek-card .nt','.cta .fine'].forEach(s => {
              const e = document.querySelector(s); fonts[s] = parseFloat(getComputedStyle(e).fontSize);
            });
            const overflow = [...document.querySelectorAll('*')].filter(e => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && (r.right > d.clientWidth + 1 || r.left < -1);
            }).map(e => e.className && e.className.baseVal !== undefined ? 'svg' : (e.className || e.tagName)).slice(0,6);
            return {scroll: [d.scrollWidth, d.clientWidth, d.scrollHeight, d.clientHeight],
                    cta: pick('.cta'), peek: pick('.peek-card'), hero: pick('.hero'),
                    fonts, overflow};
        }"""
    )
    print("MO", json.dumps(m, ensure_ascii=False), "errs:", errs[:4])
    ctx.close()


if __name__ == "__main__":
    serve()
    with sync_playwright() as p:
        b = p.chromium.launch()
        if "pc" in ONLY:
            build_pc(b)
        if "mo" in ONLY:
            build_mo(b)
        b.close()
