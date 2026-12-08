"""라이브 반영 확인 + 최종 스크린샷 2장 (PC 1440 · 모바일 390) 2026-12-08
- https://lookbw2010.github.io/onetap-lab/v2/ 에서 직접 캡처(캐시 방지 쿼리)
- 캡처 범위: #b2b 밴드 위쪽 ~ #pumss 본문 아래 (두 문단이 한 장에)
"""
import json
import pathlib

from playwright.sync_api import sync_playwright

URL = 'https://lookbw2010.github.io/onetap-lab/v2/?v=20261208sent'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
res = {}

CLIP = """(mode) => {
  const band = document.querySelector('#b2b').getBoundingClientRect();
  const card = document.querySelector('#pumss .pumss-card').getBoundingClientRect();
  const desc = document.querySelector('#pumss .desc').getBoundingClientRect();
  const y = window.scrollY, x = window.scrollX;
  const bottom = mode === 'mobile' ? desc.bottom + 26 : card.bottom + 24;
  const top = Math.max(0, band.top + y - 18);
  return { x: Math.max(0, x), y: top, width: Math.min(document.documentElement.clientWidth, 1440), height: bottom + y - top };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, tag, mode in [(1440, 1000, 'PC1440', 'pc'), (390, 844, 'MO390', 'mobile')]:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 500 else 1)
        errs = []
        page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        page.goto(URL, wait_until='networkidle', timeout=60000)
        page.wait_for_timeout(2000)
        served = page.evaluate("document.documentElement.innerHTML.includes('sent-br')")
        clip = page.evaluate(CLIP, mode)
        print(tag, 'live has sent-br:', served, 'clip:', clip, 'errors:', errs[:3])
        assert served, 'live page does not contain the fix'
        path = OUT / f'banban-v2-sentbr-{tag}-20261208.png'
        page.screenshot(path=str(path), clip=clip, full_page=True)
        res[tag] = {'url': URL, 'clip': clip, 'file': str(path), 'errors': errs}
        print('  saved', path, path.stat().st_size)
        page.close()
    b.close()

(OUT / 'banban-v2-sentbr-live-shots-20261208.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
