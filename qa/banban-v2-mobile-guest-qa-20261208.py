import functools, http.server, socketserver, threading, pathlib, json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path('/workspace/work/lookbw-hub')
OUT=ROOT/'qa'/'banban-v2-mobile-20261208'
PORT=8822
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
socketserver.TCPServer.allow_reuse_address=True
httpd=socketserver.TCPServer(('127.0.0.1',PORT),h)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{PORT}/onetap-lab/v2'
with sync_playwright() as p:
    b=p.webkit.launch()
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,locale='ko-KR')
    pg=ctx.new_page(); pg.goto(f'{BASE}/apps/wedding-invite/',wait_until='load'); pg.wait_for_timeout(500)
    # 소유자 모드에서 공유 링크 캡처
    pg.fill('#bdVenue','반반웨딩홀'); pg.click('.bd-submit'); pg.wait_for_timeout(500)
    link=pg.evaluate("""()=>new Promise(res=>{
      const orig=navigator.clipboard && navigator.clipboard.writeText;
      if(navigator.clipboard) navigator.clipboard.writeText=(t)=>{res(t);return Promise.resolve();};
      if(navigator.share) navigator.share=(o)=>{res(o.url);return Promise.resolve();};
      document.getElementById('ownerShare').click();
      setTimeout(()=>res('NONE'),1200);
    })""")
    print('shared link len', len(link) if link else link, (link or '')[:60])
    ctx.close()
    if link and '#c=' in link:
        ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,locale='ko-KR')
        pg=ctx.new_page()
        guest=link.replace('http://127.0.0.1:8822', 'http://127.0.0.1:8822') if link.startswith('http') else None
        # 로컬 서버 주소로 치환
        import re
        guest=re.sub(r'https?://[^/]+', f'http://127.0.0.1:{PORT}', link)
        pg.goto(guest,wait_until='load'); pg.wait_for_timeout(800)
        d=pg.evaluate("""()=>{
          const pill=document.querySelector('.bb-home');
          const owner=document.getElementById('ownerBar');
          const shell=document.getElementById('inviteShell');
          return {hash:location.hash.slice(0,12), shellVisible:!!shell && !shell.hidden,
            ownerHidden:owner.hidden, pills:[...document.querySelectorAll('.bb-home')].filter(e=>e.offsetWidth>0).length,
            docSW:document.documentElement.scrollWidth, vw:innerWidth,
            bidVisible:!document.getElementById('builder').hidden};
        }""")
        print(json.dumps(d,ensure_ascii=False))
        pg.screenshot(path=str(OUT/'qa-390-wed-guest.png'))
        ctx.close()
    b.close()
httpd.shutdown()
