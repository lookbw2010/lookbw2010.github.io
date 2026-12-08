import functools, http.server, socketserver, threading, pathlib, json, sys
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path('/workspace/work/lookbw-hub')
OUT=ROOT/'qa'/'banban-v2-mobile-20261208'
PORT=8810
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address=True
httpd=socketserver.TCPServer(('127.0.0.1',PORT),h)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{PORT}/onetap-lab/v2'
res={'pass':[],'fail':[],'data':{}}
def chk(name,cond,extra=''):
    (res['pass'] if cond else res['fail']).append(name if cond else f'{name} :: {extra}')
    print(('PASS ' if cond else 'FAIL ')+name+('' if cond else f' :: {extra}'))

WED_M="""()=>{
  const r={};
  const inp=document.getElementById('bdDate'), tin=document.getElementById('bdTime');
  const card=inp.closest('.bd-card');
  const cr=card.getBoundingClientRect();
  const R=e=>{const b=e.getBoundingClientRect();return {l:+b.left.toFixed(1),r:+b.right.toFixed(1),t:+b.top.toFixed(1),b:+b.bottom.toFixed(1),w:+b.width.toFixed(1)}};
  r.date=R(inp); r.time=R(tin); r.card=R(card);
  r.dateCS=(()=>{const c=getComputedStyle(inp);return {minW:c.minWidth,maxW:c.maxWidth,box:c.boxSizing,w:c.width,app:c.appearance}})();
  r.dateSelScroll=(()=>{const row=inp.closest('.bd-row');const c=getComputedStyle(row);return {cols:c.gridTemplateColumns,sw:row.scrollWidth,cw:row.clientWidth}})();
  r.dateScroll={sw:inp.scrollWidth,cw:inp.clientWidth};
  r.timeScroll={sw:tin.scrollWidth,cw:tin.clientWidth};
  r.doc={sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bsw:document.body.scrollWidth};
  // 카드 오른쪽을 넘는 요소 전수
  const over=[];
  document.querySelectorAll('#builder *').forEach(e=>{const b=e.getBoundingClientRect(); if(b.width>0&&b.right>cr.right+0.5) over.push((e.id||e.className||e.tagName)+' r='+b.right.toFixed(1));});
  r.overflow=[...new Set(over)].slice(0,8);
  const home=document.querySelector('.bd-top .bb-home');
  r.home=home?{...R(home),display:getComputedStyle(home).display,text:home.textContent.trim()}:null;
  return r;
}"""
def run(pg, port_label):
    pass

with sync_playwright() as p:
    b=p.webkit.launch()
    for vw,vh in [(390,844),(375,667)]:
        ctx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True,locale='ko-KR')
        pg=ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(f'{BASE}/apps/wedding-invite/',wait_until='load'); pg.wait_for_timeout(700)
        m=pg.evaluate(WED_M)
        res['data'][f'wed_{vw}']=m
        chk(f'[{vw}] 날짜·시간 1열(모바일) — 칸 폭 일치', m['dateSelScroll']['cols'].count('px')==1, m['dateSelScroll']['cols'])
        chk(f'[{vw}] 날짜 입력칸이 카드 안', m['date']['r']<=m['card']['r']-1 and m['date']['l']>=m['card']['l'], f"{m['date']} card={m['card']}")
        chk(f'[{vw}] 시간 입력칸이 카드 안', m['time']['r']<=m['card']['r']-1, f"{m['time']}")
        chk(f'[{vw}] 날짜칸 내부 넘침 없음', m['dateScroll']['sw']<=m['dateScroll']['cw']+1, m['dateScroll'])
        chk(f'[{vw}] 시간칸 내부 넘침 없음', m['timeScroll']['sw']<=m['timeScroll']['cw']+1, m['timeScroll'])
        chk(f'[{vw}] 페이지 가로 스크롤 없음', m['doc']['sw']<=m['doc']['cw'], m['doc'])
        chk(f'[{vw}] 만들기 화면에 ←반반 링크', m['home'] is not None and m['home']['display']!='none' and m['home']['r']<=vw, m['home'])
        chk(f'[{vw}] 카드 밖으로 나간 요소 없음', len(m['overflow'])==0, m['overflow'])
        pg.locator('#bdDate').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT/f'qa-{vw}-wed-builder-date.png'))
        # iOS 고유 폭 에뮬레이션: 네이티브 컨트롤이 200px 최소폭을 요구한다고 가정
        em=pg.evaluate("""()=>{
          const d=document.getElementById('bdDate'), t=document.getElementById('bdTime');
          d.style.minWidth='200px'; t.style.minWidth='200px';
          const card=d.closest('.bd-card').getBoundingClientRect();
          const dr=d.getBoundingClientRect(), tr=t.getBoundingClientRect();
          const out={dr:{l:+dr.left.toFixed(1),r:+dr.right.toFixed(1)},tr:{l:+tr.left.toFixed(1),r:+tr.right.toFixed(1)},card:{l:+card.left.toFixed(1),r:+card.right.toFixed(1)},docSW:document.documentElement.scrollWidth};
          d.style.minWidth=''; t.style.minWidth='';
          return out;
        }""")
        res['data'][f'wed_emul_{vw}']=em
        chk(f'[{vw}] (iOS 200px 고유폭 에뮬레이션) 날짜칸 카드 안', em['dr']['r']<=em['card']['r'], em)
        chk(f'[{vw}] (에뮬레이션) 시간칸 카드 안', em['tr']['r']<=em['card']['r'], em)
        chk(f'[{vw}] (에뮬레이션) 가로 스크롤 없음', em['docSW']<=vw, em)
        chk(f'[{vw}] 콘솔 에러 없음', len(errs)==0, errs[:2])
        ctx.close()
    b.close()
httpd.shutdown()
json.dump(res,open(OUT/'qa1.json','w'),ensure_ascii=False,indent=1)
print('FAILS',len(res['fail']))
