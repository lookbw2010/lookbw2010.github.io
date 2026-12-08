import functools, http.server, socketserver, threading, pathlib, json, sys
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path('/workspace/work/lookbw-hub')
OUT=ROOT/'qa'/'banban-v2-mobile-20261208'
PORT=8817
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address=True
httpd=socketserver.TCPServer(('127.0.0.1',PORT),h)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{PORT}/onetap-lab/v2'
APPS=['big-number','big-word','birthday-domino','orbit-story','same-picture','spin-flip','spiral-mind','spot-difference','star-letter','tax-refund-1min','typopop','wedding-invite','zoom-letter']
res={'pass':[],'fail':[],'data':{}}
def chk(n,c,e=''):
    (res['pass'] if c else res['fail']).append(n if c else f'{n} :: {e}'); print(('PASS ' if c else 'FAIL ')+n+('' if c else f' :: {e}'))
Q=pathlib.Path('/workspace/work/lookbw-hub/qa/banban-v2-mobile-20261208/q.js').read_text()
STUB="""() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...a){
    if (String(type).indexOf('webgl') === 0) return null;
    return orig.call(this, type, ...a);
  };
}"""
def probe(b, vw, vh, app, block_js):
    ctx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=1,is_mobile=True,has_touch=True,locale='ko-KR')
    ctx.add_init_script(STUB)
    if block_js: ctx.route('**/*.js*', lambda r: r.abort())
    pg=ctx.new_page()
    try:
        pg.goto(f'{BASE}/apps/{app}/',wait_until='domcontentloaded',timeout=20000)
        pg.wait_for_timeout(1200 if not block_js else 400)
        d=pg.evaluate(Q); d['blocked']=block_js
        shot=str(OUT/f'qa-{vw}-{app}{"-nojs" if block_js else ""}.png')
        try: pg.screenshot(path=shot); d['shot']=shot
        except Exception: pass
        return d
    finally:
        try: ctx.close()
        except Exception: pass
with sync_playwright() as p:
    b=p.webkit.launch()
    for vw,vh in [(390,844),(375,667)]:
        for app in APPS:
            try:
                d=probe(b,vw,vh,app,False)
            except Exception as e:
                print(f'-- {app} {vw} 재시도(JS차단): {type(e).__name__}')
                try: d=probe(b,vw,vh,app,True)
                except Exception as e2:
                    print('XX',app,type(e2).__name__); res['fail'].append(f'{app} {vw} 로드 실패'); continue
            res['data'][f'{app}_{vw}']=d
            tag=' (JS차단·정적 레이아웃)' if d.get('blocked') else ''
            chk(f'[{vw}] {app}: 가로 넘침 없음{tag}', d['docSW']<=vw and d['bodySW']<=vw, f"doc={d['docSW']} body={d['bodySW']}")
            if d['pill'] is not None and not d.get('blocked'):
                chk(f'[{vw}] {app}: 상단 ←반반 노출·화면 안', d['pill']['display']!='none' and d['pill']['r']<=vw and d['pill']['l']>=0, d['pill'])
                chk(f'[{vw}] {app}: 상단 칸 겹침 없음', not d['overlaps'], d['overlaps'])
            for dd in d['dates']:
                chk(f'[{vw}] {app}: 날짜칸({dd["id"]}) 부모 안', not dd['over'], dd)
            if d.get('sheetHome') and not d.get('blocked'):
                chk(f'[{vw}] {app}: 시트 홈링크는 닫힌 상태에서 숨김', d['sheetHome']['display']=='none', d['sheetHome'])
    b.close()
httpd.shutdown()
json.dump(res,open(OUT/'qa_plays.json','w'),ensure_ascii=False,indent=1)
print('FAILS',len(res['fail']))
