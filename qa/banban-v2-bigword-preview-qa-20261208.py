"""반반 V2 · big-word 만들기 미리보기 편지 카드 QA

1) Chromium 1440×900 (PC) — 만들기 화면에서 입력 → [👆 미리 눌러보기] → 정렬 완료 → 편지 카드 표시 확인
2) Chromium 390×844 (모바일 에뮬레이션, 터치) — 같은 흐름
3) WebKit 390×844 — 이 샌드박스의 WebKit은 WebGL 셰이더 컴파일에서 죽으므로
   getContext('webgl')를 null로 막아 3D 불가 경로(미리보기 카드 직접 노출)로 카드 레이아웃만 검증
추가: 링크 복사 → 받는 사람 화면에서 편지 카드가 무대 안에서 잘리지 않는지 측정
실행: python3 qa/banban-v2-bigword-preview-qa-20261208.py [--before]
"""
import functools, http.server, socketserver, threading, pathlib, json, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub')
OUT = ROOT / 'qa'
PORT = 8841
TAG = 'before' if '--before' in sys.argv else 'after'
SUF = '-before' if TAG == 'before' else ''

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}/onetap-lab/v2/apps/big-word/'

TO = '김시완' + '아들' * 7          # 16자(최대)
FROM = '보원' + '아빠' * 7          # 16자(최대)
PHRASE = '생일축하해요고마워'          # 9자
# 편지 본문 최대치 120자(줄바꿈 포함) — 2026-12-08 사용자 지시로 200 → 120 조정
BODY = ('시완아, 오늘 스무 살이 되었구나. 어릴 적 네가 처음 걸음마를 뗐을 때부터 지금까지, '
        '아빠는 네가 자라는 모습을 매일 조금씩 지켜봤란다. 가끔은 서툴고 가끔은 고집스러웠지만 '
        '그 모든 순간이 지금의 멋진 너를 만들었어.\n앞으로 펼쳐질 세상에서 네가 하고 싶은 것을 '
        '마음껏 해보길 바란다. 무엇을 하든 아빠는 언제나 네 편이야.')
BODY = BODY[:120]
assert len(BODY) == 120, len(BODY)

# WebKit 대체 경로: 이 샌드박스의 WebKit은 WebGL 컨텍스트를 만들면 GPU 프로세스가 죽어
# 페이지가 크래시한다. 그래서 three.min.js만 얇은 대역으로 바꿔 '3D를 열 수 없는 브라우저'
# 경로(앱에 이미 있는 noGL 폴백)로 편지 카드 DOM/CSS 레이아웃을 WebKit에서 실제로 검증한다.
THREE_SHIM = """window.THREE = {
  CanvasTexture: function (c) { this.image = c; this.needsUpdate = false; },
  WebGLRenderer: function () { throw new Error('WEBGL_UNSUPPORTED'); },
  Scene: function () {}, PerspectiveCamera: function () {},
  Color: function () { this.r = 0; this.g = 0; this.b = 0; },
  Vector3: function (x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; },
  SRGBColorSpace: 'srgb', NoToneMapping: 0
};"""

PROBE = """() => {
  const q = s => document.querySelector(s);
  const R = el => { if (!el) return null; const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom),
             w: Math.round(b.width), h: Math.round(b.height) }; };
  const vis = el => { if (!el) return false; const cs = getComputedStyle(el); const b = el.getBoundingClientRect();
    return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0 && +cs.opacity > 0.05; };
  const card = q('#mkLetter');
  const body = q('#mkLBody');
  return {
    vw: innerWidth, vh: innerHeight,
    docSW: document.documentElement.scrollWidth, bodySW: document.body.scrollWidth,
    cardVis: vis(card), card: R(card),
    to: q('#mkLTo') ? q('#mkLTo').textContent : null,
    phrase: q('#mkLPhrase') ? q('#mkLPhrase').textContent : null,
    bodyLen: body ? body.textContent.length : null,
    bodyHidden: body ? body.hidden : null,
    bodyBox: R(body),
    bodySH: body ? { sh: body.scrollHeight, ch: body.clientHeight, sw: body.scrollWidth, cw: body.clientWidth } : null,
    sign: q('#mkLSign') ? q('#mkLSign').textContent : null,
    signHidden: q('#mkLSign') ? q('#mkLSign').hidden : null,
    letterVisOnReceive: null,
    note: q('#mkNote') ? q('#mkNote').textContent : null,
    btn: q('#previewBtn') ? q('#previewBtn').textContent : null,
    stage: R(q('#mkStage')),
    hOverflow: Math.max(0, document.documentElement.scrollWidth - innerWidth)
  };
}"""

RECEIVE_PROBE = """() => {
  const q = s => document.querySelector(s);
  const R = el => { if (!el) return null; const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom),
             w: Math.round(b.width), h: Math.round(b.height) }; };
  const L = q('#letter'), S = q('#stage');
  return { shown: !!(L && !L.hidden && L.classList.contains('show')), letter: R(L), stage: R(S),
           scrollH: document.querySelector('.view:not([hidden])') ? document.querySelector('.view:not([hidden])').scrollHeight : null,
           to: q('#lTo') ? q('#lTo').textContent : null,
           phrase: q('#lPhrase') ? q('#lPhrase').textContent : null,
           bodyLen: q('#lBody') ? q('#lBody').textContent.length : null,
           sign: q('#lSign') ? q('#lSign').textContent : null,
           docSW: document.documentElement.scrollWidth, vw: innerWidth };
}"""


def shot(pg, path, full=False):
    try:
        pg.screenshot(path=str(path), full_page=full)
    except Exception as e:
        print('  shot fail', path.name, e)


def make_flow(browser, name, vw, vh, mobile, stub=False, no_three=False):
    ctx = browser.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1,
                              is_mobile=mobile, has_touch=mobile, locale='ko-KR')
    if stub:
        ctx.route('**/vendor/three.min.js*',
                  lambda r: r.fulfill(status=200, content_type='application/javascript', body=THREE_SHIM))
    pg = ctx.new_page()
    errors, pageerrors = [], []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: pageerrors.append(str(e)[:200]))
    pg.on('crash', lambda: pageerrors.append('PAGE CRASH'))
    out = {'name': name, 'vw': vw, 'stub': stub, 'no_three': no_three, 'consoleErrors': errors, 'pageErrors': pageerrors}
    try:
        pg.goto(BASE, wait_until='domcontentloaded')
        pg.wait_for_timeout(1000)
        pg.click('#toMakeBtn')
        pg.wait_for_timeout(900)
        pg.fill('#toInput', TO); pg.fill('#fromInput', FROM)
        pg.fill('#phraseInput', PHRASE); pg.fill('#bodyInput', BODY)
        pg.wait_for_timeout(450)
        out['before'] = pg.evaluate(PROBE)
        pg.click('#previewBtn')
        # 낙하 0.66s + 정렬(블록수*0.045 + 0.78) + 카드 전환 여유
        pg.wait_for_timeout(7000)
        # 계측(evaluate)으로 레이아웃을 한 번 확정하고, 첫 캡처로 페인트를 강제한 뒤 본 캡처를 찍는다
        # (소프트웨어 웹지엘에서 캔버스가 빈 채로 찍히는 경우가 있어 이 순서가 필요).
        out['after'] = pg.evaluate(PROBE)
        # 캡처 규칙: 맨 위로 올린 뒤(0) 1.2초 기다려 웹지엘 캔버스가 다시 그려진 상태로 찍는다.
        # (스크롤 위치·직후 캡처에 따라 소프트웨어 웹지엘 캔버스가 빈 채로 찍히는 현상 회피)
        pg.evaluate('() => scrollTo(0, 0)')
        pg.wait_for_timeout(1200)
        out['scrollAtShot'] = pg.evaluate('() => scrollY')
        shot(pg, OUT / f'banban-v2-bigword-preview-{"pc" if vw > 800 else "mo"}-20261208{SUF}.png')
        out['viewportShot'] = True
        try:
            el = pg.query_selector('#mkStage'); el.screenshot(path=str(OUT / f'banban-v2-bigword-preview-{"pc" if vw > 800 else "mo"}-stage-20261208{SUF}.png'))
            el2 = pg.query_selector('#mkLetter')
            if el2 and not out['after']['cardVis']:
                pass
            elif el2:
                el2.screenshot(path=str(OUT / f'banban-v2-bigword-preview-{"pc" if vw > 800 else "mo"}-card-20261208{SUF}.png'))
        except Exception as e:
            print('  el shot fail', e)
        # ↻ 다시 보기 → 카드 닫힘
        pg.click('#previewBtn')
        pg.wait_for_timeout(1600)
        out['afterReset'] = pg.evaluate(PROBE)
        # 다시 열고, 그 다음 입력을 고치면 닫히는지
        pg.click('#previewBtn')
        pg.wait_for_timeout(7000)
        pg.fill('#bodyInput', BODY + ' 사랑한다.')
        pg.wait_for_timeout(900)
        out['afterEdit'] = pg.evaluate(PROBE)
        # 링크 복사 → 받는 사람 화면 확인
        pg.fill('#bodyInput', BODY)
        pg.wait_for_timeout(500)
        pg.click('#copyBtn')
        pg.wait_for_timeout(700)
        link = pg.input_value('#linkOut')
        out['link'] = link
        pg2 = ctx.new_page()
        pg2.on('pageerror', lambda e: pageerrors.append('receive: ' + str(e)[:200]))
        pg2.goto(link, wait_until='domcontentloaded')
        pg2.wait_for_timeout(1200)
        pg2.click('#stage')
        pg2.wait_for_timeout(7000)
        out['receive'] = pg2.evaluate(RECEIVE_PROBE)
        pg2.evaluate('() => scrollTo(0, 0)')
        pg2.wait_for_timeout(1200)
        shot(pg2, OUT / f'banban-v2-bigword-receive-{"pc" if vw > 800 else "mo"}-20261208{SUF}.png')
        pg2.close()
    except Exception as e:
        out['error'] = f'{type(e).__name__}: {e}'[:300]
    finally:
        try:
            pg.close(); ctx.close()
        except Exception:
            pass
    return out


res = {'tag': TAG, 'targets': []}
CH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
           '--disable-gpu-sandbox', '--disable-gpu-compositing', '--autoplay-policy=no-user-gesture-required']
with sync_playwright() as p:
    ch = p.chromium.launch(args=CH_ARGS)
    res['targets'].append(make_flow(ch, 'PC-Chromium', 1440, 900, False))
    res['targets'].append(make_flow(ch, 'MO-Chromium', 390, 844, True))
    ch.close()
    wk = p.webkit.launch()
    res['targets'].append(make_flow(wk, 'MO-WebKit-noGL', 390, 844, True, stub=True))
    wk.close()
httpd.shutdown()

json.dump(res, open(OUT / f'banban-v2-bigword-preview-qa-20261208{SUF}.json', 'w'), ensure_ascii=False, indent=1)
for t in res['targets']:
    a = t.get('after') or {}
    print(f"\n### {t['name']} {t['vw']}x ({'WebGL 차단(3D 불가 경로)' if t.get('stub') else 'WebGL 사용'}) err={t.get('error')}")
    print(f"  카드 보임={a.get('cardVis')} 카드={a.get('card')} 무대={a.get('stage')}")
    print(f"  to={a.get('to')!r} phrase={a.get('phrase')!r} bodyLen={a.get('bodyLen')} sign={a.get('sign')!r}")
    print(f"  note={a.get('note')!r} btn={a.get('btn')!r} 가로넘침={a.get('hOverflow')} docSW={a.get('docSW')}")
    print(f"  리셋후 카드보임={(t.get('afterReset') or {}).get('cardVis')} / 수정후 카드보임={(t.get('afterEdit') or {}).get('cardVis')}")
    r = t.get('receive') or {}
    print(f"  받는화면 편지 shown={r.get('shown')} letter={r.get('letter')} stage={r.get('stage')} bodyLen={r.get('bodyLen')}")
    print(f"  콘솔에러={len(t['consoleErrors'])} 페이지에러={len(t['pageErrors'])} {t['consoleErrors'][:2]} {t['pageErrors'][:2]}")
