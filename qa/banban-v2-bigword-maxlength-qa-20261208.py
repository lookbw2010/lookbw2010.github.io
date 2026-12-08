"""big-word 최대 입력 감당 테스트 — 편지 120자(maxlength)·받는 사람/보내는 사람 16자·숨길 문구 9자

만들기 미리보기(#mkLetter)와 받는 화면(#letter) 두 곳에서
 - 카드가 잘리지 않는지(무대 위로 넘쳐 받는 사람 줄이 사라지는지)
 - 3D 블록·버튼을 가리지 않는지, 화면 밖으로 넘치지 않는지
 - 가로 넘침이 없는지
를 PC 1440×900 / 390×844 / 375×667 / 360×640 / 320×568 에서 측정한다.
"""
import functools, http.server, socketserver, threading, pathlib, json
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub')
OUT = ROOT / 'qa'
PORT = 8863

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}/onetap-lab/v2/apps/big-word/'

TO = '김시완' + '아들' * 7          # 16자
FROM = '보원' + '아빠' * 7          # 16자
PHRASE = '생일축하해요고마워'          # 9자
BODY = ('시완아, 오늘 스무 살이 되었구나. 어릴 적 네가 처음 걸음마를 뗐을 때부터 지금까지, '
        '아빠는 네가 자라는 모습을 매일 조금씩 지켜봤란다. 가끔은 서툴고 가끔은 고집스러웠지만 '
        '그 모든 순간이 지금의 멋진 너를 만들었어.\n앞으로 펼쳐질 세상에서 네가 하고 싶은 것을 '
        '마음껏 해보길 바란다. 무엇을 하든 아빠는 언제나 네 편이야.')
BODY = BODY[:120]
assert len(BODY) == 120, len(BODY)

PROBE = """() => {
  const q = s => document.querySelector(s);
  const R = el => { if (!el) return null; const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom),
             w: Math.round(b.width), h: Math.round(b.height) }; };
  const cut = el => el ? el.scrollHeight - el.clientHeight : null;
  const card = q('#mkLetter'), L = q('#letter');
  return {
    vw: innerWidth, vh: innerHeight, docSW: document.documentElement.scrollWidth,
    mkCard: card && !card.hidden ? R(card) : null,
    mkBodyCut: cut(q('#mkLBody')), mkBodyLen: q('#mkLBody') ? q('#mkLBody').textContent.length : null,
    mkTo: q('#mkLTo') ? q('#mkLTo').textContent.slice(0, 60) : null,
    mkPhrase: q('#mkLPhrase') ? q('#mkLPhrase').textContent : null,
    mkSign: q('#mkLSign') ? q('#mkLSign').textContent.slice(0, 40) : null,
    mkStage: R(q('#mkStage')),
    inputLen: q('#bodyInput') ? q('#bodyInput').value.length : null,
    counted: q('#bodyCount') ? q('#bodyCount').textContent : null,
    rShown: L ? L.classList.contains('show') : null,
    rLetter: L && !L.hidden ? R(L) : null,
    rBodyCut: cut(q('#lBody')), rBodyLen: q('#lBody') ? q('#lBody').textContent.length : null,
    rStage: R(q('#stage')),
    rActions: R(document.querySelector('#letter .lActions'))
  };
}"""


def snap(pg, path):
    try:
        pg.screenshot(path=str(path))
        return True
    except Exception as e:
        print('   shot skip', path.name, type(e).__name__)
        return False


def run(browser, label, vw, vh, mobile, prefix, shots=True):
    ctx = browser.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1,
                              is_mobile=mobile, has_touch=mobile, locale='ko-KR')
    pg = ctx.new_page()
    errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)[:160]))
    out = {'label': label, 'vw': vw, 'vh': vh, 'consoleErrors': errs}
    try:
        pg.goto(BASE, wait_until='domcontentloaded')
        pg.wait_for_timeout(900)
        pg.click('#toMakeBtn'); pg.wait_for_timeout(800)
        pg.fill('#toInput', TO); pg.fill('#fromInput', FROM)
        pg.fill('#phraseInput', PHRASE); pg.fill('#bodyInput', BODY)
        pg.wait_for_timeout(450)
        out['input'] = {'to': pg.input_value('#toInput'), 'from': pg.input_value('#fromInput'),
                        'phrase': pg.input_value('#phraseInput'), 'bodyLen': len(pg.input_value('#bodyInput'))}
        pg.click('#previewBtn'); pg.wait_for_timeout(7000)
        out['make'] = pg.evaluate(PROBE)
        if shots:
            # 맨 위(PC는 '이렇게 도착해요' 줄까지 보이게 60px)로 맞춘 뒤 1.2초 기다려 캡처
            pg.evaluate('() => { scrollTo(0, 0); if (innerWidth > 800) scrollBy(0, 60); }')
            pg.wait_for_timeout(1200)
            snap(pg, OUT / f'{prefix}.png')
            try:
                pg.query_selector('#mkLetter').screenshot(path=str(OUT / f'{prefix}-card.png'))
            except Exception as e:
                print('   card shot skip', type(e).__name__)
        pg.fill('#bodyInput', BODY)
        pg.wait_for_timeout(300)
        pg.click('#copyBtn'); pg.wait_for_timeout(600)
        link = pg.input_value('#linkOut')
        out['linkLen'] = len(link)
        pg2 = ctx.new_page()
        pg2.on('pageerror', lambda e: errs.append('receive ' + str(e)[:160]))
        pg2.goto(link, wait_until='domcontentloaded')
        pg2.wait_for_timeout(1200)
        pg2.click('#stage')
        pg2.wait_for_timeout(7000)
        out['receive'] = pg2.evaluate(PROBE)
        if shots:
            pg2.evaluate('() => scrollTo(0, 0)')
            pg2.wait_for_timeout(1200)
            snap(pg2, OUT / f'{prefix}-receive.png')
            try:
                pg2.query_selector('#letter').screenshot(path=str(OUT / f'{prefix}-receive-card.png'))
            except Exception as e:
                print('   letter shot skip', type(e).__name__)
        pg2.close()
    except Exception as e:
        out['error'] = f'{type(e).__name__}: {e}'[:300]
    finally:
        try:
            pg.close(); ctx.close()
        except Exception:
            pass
    return out


ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
        '--disable-gpu-sandbox', '--disable-gpu-compositing', '--autoplay-policy=no-user-gesture-required']
res = {'bodyLen': len(BODY), 'body': BODY, 'to': TO, 'from': FROM, 'phrase': PHRASE, 'targets': []}
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    # 이 두 장이 최종 QA 대표 스크린샷(최대 입력 상태의 만들기 미리보기)
    res['targets'].append(run(b, 'PC 1440x900', 1440, 900, False, 'banban-v2-bigword-preview-pc-20261208'))
    res['targets'].append(run(b, 'MO 390x844', 390, 844, True, 'banban-v2-bigword-preview-mo-20261208'))
    res['targets'].append(run(b, 'MO 375x667', 375, 667, True, 'banban-v2-bigword-max-375-20261208', shots=False))
    res['targets'].append(run(b, 'MO 360x640', 360, 640, True, 'banban-v2-bigword-max-360-20261208', shots=True))
    res['targets'].append(run(b, 'MO 320x568', 320, 568, True, 'banban-v2-bigword-max-320-20261208', shots=True))
    b.close()
httpd.shutdown()
json.dump(res, open(OUT / 'banban-v2-bigword-maxlength-qa-20261208.json', 'w'), ensure_ascii=False, indent=1)

for t in res['targets']:
    m, r = t.get('make') or {}, t.get('receive') or {}
    mk, rl, rs = m.get('mkCard'), r.get('rLetter'), r.get('rStage')
    mk_fit = bool(mk) and mk['l'] >= 0 and mk['r'] <= t['vw']
    r_clip = (rl is not None and rs is not None and rl['t'] < rs['t'] - 1)
    print(f"\n### {t['label']}  err={t.get('error')}")
    print(f"  입력: body={t.get('input',{}).get('bodyLen')}자 / 카운터 {m.get('counted')!r}  to/phrase {t.get('input',{}).get('to')!r} {t.get('input',{}).get('phrase')!r}")
    print(f"  미리보기: 카드={mk} 가로안={mk_fit} 본문스크롤={m.get('mkBodyCut')} len={m.get('mkBodyLen')}")
    print(f"  받는화면: 편지={rl} 무대={rs} 위로잘림={r_clip} 본문스크롤={r.get('rBodyCut')} 버튼={r.get('rActions')} shown={r.get('rShown')}")
    print(f"  가로넘침 docSW={m.get('docSW')}  errors={t['consoleErrors'][:2]}")
