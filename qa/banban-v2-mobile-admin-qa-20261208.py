import functools, http.server, socketserver, threading, pathlib, json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path('/workspace/work/lookbw-hub')
OUT=ROOT/'qa'/'banban-v2-mobile-20261208'
PORT=8815
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address=True
httpd=socketserver.TCPServer(('127.0.0.1',PORT),h)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{PORT}/onetap-lab/v2'
Q="""(sel)=>{
  const m=document.querySelector(sel); const card=m.querySelector('.modal-card'); const cr=card.getBoundingClientRect();
  const R=e=>{const b=e.getBoundingClientRect();return {l:+b.left.toFixed(1),r:+b.right.toFixed(1),w:+b.width.toFixed(1)}};
  return [...m.querySelectorAll('input,select,textarea,button')].map(e=>({t:e.type||e.tagName.toLowerCase(),n:e.name||e.id||'', ...R(e),
    over:+(R(e).r-cr.right).toFixed(1)})).filter(x=>x.over>-0.5);
}"""
with sync_playwright() as p:
    b=p.webkit.launch()
    for vw in [390,360]:
        ctx=b.new_context(viewport={'width':vw,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,locale='ko-KR')
        pg=ctx.new_page(); pg.goto(f'{BASE}/admin.html',wait_until='load'); pg.wait_for_timeout(700)
        pg.fill('#gateId','admin'); pg.fill('#gatePw','ncl2026'); pg.click('.gate-btn'); pg.wait_for_timeout(1200)
        pg.evaluate("""()=>{const t=[...document.querySelectorAll('.tab')].find(x=>/배너|팝업|이벤트/.test(x.textContent)); if(t) t.click();}""")
        pg.wait_for_timeout(800)
        for btn,sel,tag in [('[data-promo-add="ribbon"]','#bnModal','ribbon'),('[data-promo-add="popup"]','#ppModal','popup')]:
            pg.evaluate(f"()=>{{const b=document.querySelector('{btn}'); if(b) b.click();}}"); pg.wait_for_timeout(600)
            print(vw,tag,'넘친 컨트롤:', json.dumps(pg.evaluate(Q, sel),ensure_ascii=False))
            # 날짜칸까지 스크롤해 캡처
            pg.evaluate("""(sel)=>{const m=document.querySelector(sel); const d=m.querySelector('input[type=date]'); if(d) d.scrollIntoView({block:'center'});}""", sel)
            pg.wait_for_timeout(400)
            pg.screenshot(path=str(OUT/f'qa-{vw}-admin-{tag}-date.png'))
            pg.evaluate(f"()=>{{const c=document.querySelector('{sel} [data-promo-close]'); if(c) c.click();}}"); pg.wait_for_timeout(300)
        ctx.close()
    b.close()
httpd.shutdown()
