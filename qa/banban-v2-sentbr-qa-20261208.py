"""반반 V2 — B2B 밴드·품스 본문 '문장별 줄바꿈'(2026-12-08) QA
검증: PC 1440/1280/1024 · 모바일 390 (Chromium + WebKit)
 - 문단을 글자 단위 rect 로 쪼개 '렌더 줄'을 세고, 각 줄의 첫 글자 x 가 본문 왼쪽(0~4px)인지
 - 사용자 원문 문장 3개가 각각 별도 줄에서 시작하는지(문장 첫 글자가 그 줄의 첫 글자인지)
 - 가로 넘침 0, 콘솔 에러 0, 본문 18px(PC)·16.5px(모바일), 오른쪽 여백 없음, 고아 줄(마지막 줄 1~2자) 없음
"""
import functools
import http.server
import json
import pathlib
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub').resolve()
PORT = 8782
BASE = f'http://127.0.0.1:{PORT}'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
res = {'pass': [], 'fail': [], 'metrics': {}, 'console': {}}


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
  const analyse = (el) => {
    const r0 = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const chars = [];               // {ch, x, top} 글자 단위
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      for (let i = 0; i < n.nodeValue.length; i++) {
        const rg = document.createRange();
        rg.setStart(n, i); rg.setEnd(n, i + 1);
        const rr = rg.getBoundingClientRect();
        if (rr.width === 0 && rr.height === 0) continue;   // br 주변 빈 글자
        chars.push({ ch: n.nodeValue[i], x: rr.left - r0.left, top: rr.top - r0.top, w: rr.width });
      }
    }
    // 렌더 줄 그룹화(같은 top)
    const rows = [];
    for (const c of chars) {
      const t = Math.round(c.top);
      let row = rows.find(r => Math.abs(r.top - t) <= 3);
      if (!row) { row = { top: t, items: [] }; rows.push(row); }
      row.items.push(c);
    }
    rows.sort((a, b) => a.top - b.top);
    const lines = rows.map(row => {
      const first = row.items[0];
      return {
        top: row.top,
        firstX: Math.round(first.x),
        firstCh: first.ch,
        chars: row.items.length,
        text: row.items.map(c => c.ch).join('').trim(),
        lastX: Math.round(row.items[row.items.length - 1].x + row.items[row.items.length - 1].w - r0.left),
      };
    });
    return {
      font: cs.fontSize, width: Math.round(r0.width), lines,
      text: el.textContent.replace(/\\s+/g, ' ').trim(),
      rightGap: Math.round((r0.right - parseFloat(cs.paddingRight)) - r0.right),
    };
  };
  const band = document.querySelector('#b2b');
  const card = document.querySelector('#pumss .pumss-card');
  const bp = band.querySelector('p:not(.eyebrow)');
  const dp = card.querySelector('.desc');
  const bi = band.getBoundingClientRect(), ci = card.getBoundingClientRect();
  const contentRight = (box, el) => Math.round(box.right - parseFloat(getComputedStyle(box === bi ? band : card).paddingRight));
  const lineCount = (sel) => { const r = document.createRange(); r.selectNodeContents(sel); return new Set(Array.from(r.getClientRects()).filter(x => x.width > 2).map(x => Math.round(x.top))).size };
  return {
    vw: window.innerWidth,
    docOverflow: document.documentElement.scrollWidth - window.innerWidth,
    b2b: analyse(bp), pumss: analyse(dp),
    bandRightGap: Math.round((bi.right - parseFloat(getComputedStyle(band).paddingRight)) - bp.getBoundingClientRect().right),
    pumssRightGap: Math.round((ci.right - parseFloat(getComputedStyle(card).paddingRight)) - dp.getBoundingClientRect().right),
    h2bandLines: lineCount(band.querySelector('h2')),
    h2pumssLines: lineCount(card.querySelector('h2')),
  };
}
"""

USER_B2B = ('반반의 플레이는 화면과 엔진은 그대로 두고 브랜드만 얹는 방식으로 제작됩니다. '
            '기업·브랜드·단체·프랜차이즈·1인 사업자·소상공인 누구든 로고와 컬러, 문구만 바꿔 우리 캠페인으로 다시 태어납니다. '
            '쿠폰·알림톡·신청 폼·통계까지 붙인 캠페인형도 가능합니다.')
USER_PUMSS = ('반반은 설치 없이 가볍게 즐기는 인터랙티브 놀이터입니다. '
              '여기에 품스(PUMSS)와 개인품을 연동하면 플레이 하나가 가장 자연스러운 고객 접점이 됩니다. '
              '기업·브랜드·프랜차이즈·단체·소상공인 누구나 로고와 캠페인만 얹어 바로 활용할 수 있습니다.')


def run(engine_name, engine, w, h, tag, shots=None):
    b = engine.launch()
    page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 500 else 1)
    errs = []
    page.on('console', lambda m: errs.append(m.type + ': ' + m.text)
            if m.type == 'error' and 'TLS support is not available' not in m.text else None)
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    page.route('**/dptvyzqpkgaepxnfmfwn.supabase.co/**',
               lambda route: route.fulfill(status=200, content_type='application/json', body='[]'))
    page.goto(BASE + '/onetap-lab/v2/', wait_until='networkidle')
    page.wait_for_timeout(1200)
    m = page.evaluate(MEASURE)
    key = f'{engine_name}-{tag}'
    res['metrics'][key] = m
    res['console'][key] = errs
    print(f"{key}: vw={m['vw']} overflow={m['docOverflow']} b2bLines={len(m['b2b']['lines'])} pumssLines={len(m['pumss']['lines'])} bandGap={m['bandRightGap']} pumssGap={m['pumssRightGap']} h2={m['h2bandLines']}/{m['h2pumssLines']}")
    for label, d, expect_text in (('밴드', m['b2b'], USER_B2B), ('품스', m['pumss'], USER_PUMSS)):
        print(f"   {label} [{d['font']}] " + ' | '.join(f"x={l['firstX']}({l['chars']}자) '{l['text'][:34]}'" for l in d['lines']))
        check(f'{key} {label} 본문 = 사용자 원문', d['text'] == expect_text, d['text'][:70])
        # 문장 첫 글자 3개(반반/기업/쿠폰, 반반/여기에/기업)가 모두 줄의 첫 글자이고 x≈0
        cues = ['반반의', '기업·', '쿠폰·'] if label == '밴드' else ['반반은', '여기에', '기업·']
        starts = [l['firstX'] for l in d['lines']]
        hits = []
        for c in cues:
            hit = [l for l in d['lines'] if l['text'].startswith(c)]
            hits.append(bool(hit))
        check(f'{key} {label} 문장 3개가 각각 새 줄의 첫 머리', all(hits), hits)
        check(f'{key} {label} 줄머리 들여쓰기 0~4px', all(s <= 4 for s in starts), starts)
        # 고아 줄: 마지막 줄이 너무 짧으면(전체 폭 12% 미만) 지적
        last = d['lines'][-1]
        check(f'{key} {label} 고아 줄 없음(마지막 줄 12% 이상)',
              last['lastX'] > d['width'] * 0.12 or len(d['lines']) <= 3, (last['lastX'], d['width']))
    check(f'{key} 콘솔 에러 0', len(errs) == 0, errs)
    check(f'{key} 가로 넘침 0px', m['docOverflow'] == 0, m['docOverflow'])
    check(f'{key} 밴드 본문 오른쪽 여백 ≤ 40px', m['bandRightGap'] <= 40, m['bandRightGap'])
    check(f'{key} 품스 본문 오른쪽 여백 ≤ 40px', m['pumssRightGap'] <= 40, m['pumssRightGap'])
    if w >= 1024:
        check(f'{key} 본문 18px', m['b2b']['font'] == '18px' and m['pumss']['font'] == '18px', (m['b2b']['font'], m['pumss']['font']))
        check(f'{key} 제목 한 줄', m['h2bandLines'] == 1 and m['h2pumssLines'] == 1, (m['h2bandLines'], m['h2pumssLines']))
    else:
        check(f'{key} 본문 16.5px', m['b2b']['font'] == '16.5px' and m['pumss']['font'] == '16.5px', (m['b2b']['font'], m['pumss']['font']))

    if shots:
        for sel, name in shots:
            el = page.query_selector(sel)
            el.scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            el.screenshot(path=str(OUT / name))
            print('   shot', name)
    page.close()
    b.close()


def main():
    httpd = serve()
    with sync_playwright() as p:
        run('chromium', p.chromium, 1440, 1000, 'pc1440', [
            ('#b2b', 'banban-v2-sentbr-band-PC1440-20261208.png'),
            ('#pumss .pumss-card', 'banban-v2-sentbr-pumss-PC1440-20261208.png'),
        ])
        run('chromium', p.chromium, 390, 844, 'mo390', [
            ('#b2b', 'banban-v2-sentbr-band-MO390-20261208.png'),
            ('#pumss .pumss-card', 'banban-v2-sentbr-pumss-MO390-20261208.png'),
        ])
        run('chromium', p.chromium, 1280, 900, 'pc1280')
        run('chromium', p.chromium, 1024, 900, 'pc1024')
        run('webkit', p.webkit, 1440, 1000, 'pc1440')
        run('webkit', p.webkit, 390, 844, 'mo390')
    httpd.shutdown()
    (OUT / 'banban-v2-sentbr-qa-20261208.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print('\nFAIL:', len(res['fail']), 'PASS:', len(res['pass']))
    for f in res['fail']:
        print(' -', f)


if __name__ == '__main__':
    main()
