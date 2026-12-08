#!/usr/bin/env python3
"""팝업 스토어 시안 — 검수: 가로 넘침 0 · 글자 잘림 0 · 폰트 크기 기준 · 터치 영역"""
import functools
import http.server
import json
import os
import socketserver
import threading

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
PORT = 8794
BASE = f"http://127.0.0.1:{PORT}"
URL = BASE + "/qa/popup-store-20261208/store.html"

SIZES = [(320, 568), (360, 740), (375, 667), (390, 844), (430, 844), (460, 820)]

PROBE = """() => {
  const d = document.documentElement;
  const vw = d.clientWidth;
  const bad = [];
  const tiny = [];
  const small = [];
  document.querySelectorAll('body *').forEach(el => {
    if (el.closest('.bottle')) return;
    if (el.tagName === 'svg' || el.tagName === 'path' || el.tagName === 'rect' ||
        el.tagName === 'text' || el.tagName === 'circle' || el.tagName === 'ellipse' ||
        el.tagName === 'g' || el.tagName === 'defs' || el.tagName === 'linearGradient' ||
        el.tagName === 'radialGradient' || el.tagName === 'stop') return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    // 가로 넘침(페이지 밖으로 나간 요소)
    if (r.right > vw + 0.8 || r.left < -0.8) {
      bad.push({cls: el.className || el.tagName, l: Math.round(r.left), r: Math.round(r.right)});
    }
    // 글자 잘림(스크롤 폭이 더 큰 텍스트)
    if (el.children.length === 0 && el.textContent.trim() &&
        el.scrollWidth > el.clientWidth + 1) {
      bad.push({clip: el.textContent.trim().slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth});
    }
    // 폰트 기준
    if (el.children.length === 0 && el.textContent.trim()) {
      const fs = parseFloat(cs.fontSize);
      const t = el.textContent.trim();
      if (/^(현장 샘플 교환권 받기|온라인 시향 키트 신청)$/.test(t) && fs < 18) small.push([t, fs]);
      if (t.length > 8 && fs < 12.5) tiny.push([t.slice(0, 18), fs]);
    }
    // 터치 영역(버튼·링크)
    if ((el.tagName === 'BUTTON' || el.tagName === 'A') && (r.height < 40 || r.width < 40)) {
      tiny.push(['touch ' + (el.className || el.tagName), Math.round(r.height)]);
    }
  });
  return {vw, vh: d.clientHeight, sw: d.scrollWidth,
          overflow: d.scrollWidth - vw, bad: bad.slice(0, 8), small, tiny};
}"""


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in SIZES:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(URL, wait_until="networkidle")
            pg.wait_for_timeout(250)
            r = pg.evaluate(PROBE)
            r["size"] = f"{w}x{h}"
            r["fits"] = pg.evaluate("document.documentElement.scrollHeight <= document.documentElement.clientHeight")
            out.append(r)
            print(json.dumps(r, ensure_ascii=False))
            pg.close()
        b.close()
    ok = all(x["overflow"] == 0 and not x["bad"] and not x["small"] for x in out)
    print("RESULT:", "PASS" if ok else "CHECK")


if __name__ == "__main__":
    main()
