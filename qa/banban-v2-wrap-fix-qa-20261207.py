"""반반 V2 PC 두 섹션 줄바꿈·오른쪽 여백 수정 QA (2026-12-07)
원인: 제목 강제 <br> · 본문 max-width:780px → 카드 오른쪽 빈 여백
검증: PC 1440/1280 · 모바일 390 — 제목 줄 수, 본문 오른쪽 여백(px), 가로 넘침, 콘솔 에러
"""
import functools
import http.server
import json
import pathlib
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub').resolve()
PORT = 8772
BASE = f'http://127.0.0.1:{PORT}'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')

res = {'pass': [], 'fail': [], 'console': {}, 'overflow': {}, 'metrics': {}}


def check(name, cond, extra=''):
    (res['pass'] if cond else res['fail']).append(name if cond else f'{name} :: {extra}')
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f' :: {extra}'))


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


MEASURE = """() => {
  const lines = (el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const tops = new Set(Array.from(r.getClientRects()).map(x => Math.round(x.top)));
    return tops.size;
  };
  const band = document.querySelector('#b2b');
  const card = document.querySelector('#pumss .pumss-card');
  const bp = band.querySelector('p:not(.eyebrow)');
  const dp = card.querySelector('.desc');
  const inner = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {left: r.left + parseFloat(cs.paddingLeft), right: r.right - parseFloat(cs.paddingRight)};
  };
  const bi = inner(band), ci = inner(card);
  return {
    vw: window.innerWidth,
    docOverflow: document.documentElement.scrollWidth - window.innerWidth,
    bandH2Lines: lines(band.querySelector('h2')),
    bandH2Width: Math.round(band.querySelector('h2').getBoundingClientRect().width),
    bandH2TextWidth: (() => { const r = document.createRange(); r.selectNodeContents(band.querySelector('h2')); const rs = Array.from(r.getClientRects()).filter(x => x.width > 0); return Math.round(Math.max(...rs.map(x => x.right)) - Math.min(...rs.map(x => x.left))); })(),
    bandInnerWidth: Math.round(bi.right - bi.left),
    bandPGap: Math.round(bi.right - bp.getBoundingClientRect().right),
    bandPWidth: Math.round(bp.getBoundingClientRect().width),
    bandPLines: lines(bp),
    bandPFontSize: getComputedStyle(bp).fontSize,
    pumssH2Lines: lines(card.querySelector('h2')),
    pumssH2TextWidth: (() => { const r = document.createRange(); r.selectNodeContents(card.querySelector('h2')); const rs = Array.from(r.getClientRects()).filter(x => x.width > 0); return Math.round(Math.max(...rs.map(x => x.right)) - Math.min(...rs.map(x => x.left))); })(),
    pumssInnerWidth: Math.round(ci.right - ci.left),
    pumssDescGap: Math.round(ci.right - dp.getBoundingClientRect().right),
    pumssDescWidth: Math.round(dp.getBoundingClientRect().width),
    pumssDescLines: lines(dp),
    pumssDescFontSize: getComputedStyle(dp).fontSize,
    flowWidth: Math.round(card.querySelector('.flow')?.getBoundingClientRect().width || 0),
    flowCols: getComputedStyle(card.querySelector('.flow')).gridTemplateColumns.split(' ').length,
    wordBreak: getComputedStyle(dp).wordBreak,
  };
}"""


def main():
    httpd = serve()
    with sync_playwright() as p:
        b = p.webkit.launch()
        shots = []
        for w, h, tag in [(1920, 1080, 'pc1920'), (1440, 1000, 'pc1440'), (1280, 900, 'pc1280'), (1024, 900, 'pc1024'), (390, 844, 'mo390'), (360, 800, 'mo360')]:
            page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 500 else 1)
            errs = []
            page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            # 로컬 WebKit 빌드는 TLS 자체가 없어 Supabase 요청이 네트워크 오류로 잡힌다.
            # 페이지 자체의 JS 오류만 보기 위해 Supabase 응답을 스텁으로 대체한다.
            page.route('**/dptvyzqpkgaepxnfmfwn.supabase.co/**',
                       lambda route: route.fulfill(status=200, content_type='application/json', body='[]'))
            page.goto(BASE + '/onetap-lab/v2/', wait_until='networkidle')
            page.wait_for_timeout(1500)
            m = page.evaluate(MEASURE)
            res['metrics'][tag] = m
            res['console'][tag] = errs
            res['overflow'][tag] = m['docOverflow']
            print(tag, json.dumps(m, ensure_ascii=False))
            check(f'{tag} 콘솔 에러 0', len(errs) == 0, errs)
            check(f'{tag} 가로 넘침 0px', m['docOverflow'] == 0, m['docOverflow'])
            if w >= 1024:
                check(f'{tag} 밴드 제목 3줄 이내', m['bandH2Lines'] <= 3, m['bandH2Lines'])
                check(f'{tag} 품스 제목 3줄 이내', m['pumssH2Lines'] <= 3, m['pumssH2Lines'])
                check(f'{tag} 밴드 제목이 열 폭 안', m['bandH2TextWidth'] <= m['bandH2Width'], (m['bandH2TextWidth'], m['bandH2Width']))
                check(f'{tag} 밴드 본문 오른쪽 여백 ≤ 40px', m['bandPGap'] <= 40, m['bandPGap'])
                check(f'{tag} 품스 본문 오른쪽 여백 ≤ 40px', m['pumssDescGap'] <= 40, m['pumssDescGap'])
            else:
                check(f'{tag} 밴드 제목 줄 수 유지(≤3)', m['bandH2Lines'] <= 3, m['bandH2Lines'])
                check(f'{tag} 품스 제목 줄 수 유지(≤3)', m['pumssH2Lines'] <= 3, m['pumssH2Lines'])
                check(f'{tag} 밴드 제목이 카드 폭 안', m['bandH2TextWidth'] <= m['bandH2Width'], (m['bandH2TextWidth'], m['bandH2Width']))
            # 섹션 스크린샷
            band = page.query_selector('#b2b')
            band.scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            if tag == 'pc1440':
                band.screenshot(path=str(OUT / 'pc-wrap-fix-1-20261207.png'))
                card = page.query_selector('#pumss .pumss-card')
                card.scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                card.screenshot(path=str(OUT / 'pc-wrap-fix-2-20261207.png'))
                # 둘을 한 장에 담은 전체 뷰도 보관
                band.scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                page.screenshot(path=str(OUT / 'pc-wrap-fix-full-20261207.png'), full_page=False)
            if tag == 'mo390':
                band.scroll_into_view_if_needed()
                page.wait_for_timeout(400)
                page.screenshot(path=str(OUT / 'mobile-wrap-fix-20261207.png'))
            shots.append(tag)
            page.close()
        b.close()
    httpd.shutdown()
    (OUT / 'banban-v2-wrap-fix-qa-20261207.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print('\nFAIL:', len(res['fail']), 'PASS:', len(res['pass']))


if __name__ == '__main__':
    main()
