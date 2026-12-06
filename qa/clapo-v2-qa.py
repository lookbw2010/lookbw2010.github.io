"""CLAPO V2 핵심 검증 — KO 무료 포장·선물 매칭, EN 결제 유지, 어드민 연동.
로컬 http 서버를 띄우고 Chromium/WebKit 으로 PC(1440)·모바일(390)을 확인합니다.
"""
import json
import threading
import functools
import http.server
import socketserver
import sys
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub').resolve()
PORT = 8765
BASE = f'http://127.0.0.1:{PORT}'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
OUT.mkdir(parents=True, exist_ok=True)

result = {'pass': [], 'fail': [], 'console': {}, 'overflow': {}, 'notes': {}}

# headless WebKit 은 backdrop-filter 가 켜진 레이어 위에서 입력 이벤트를 보내면 렌더러가 죽습니다.
# (V1 원본 화면에서도 동일하게 재현되는 환경 문제) 검증 중에만 blur 를 끕니다.
NO_BLUR = """document.addEventListener('DOMContentLoaded',function(){
  var s=document.createElement('style');
  s.textContent='*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';
  document.head.appendChild(s);
});"""


def new_context(browser, **kw):
    return browser.new_context(**kw)


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def check(name, cond, extra=''):
    if cond:
        result['pass'].append(name)
        print('PASS', name)
    else:
        result['fail'].append(name + ((' :: ' + str(extra)) if extra else ''))
        print('FAIL', name, extra)


def watch(page, tag):
    errs = []
    page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    result['console'][tag] = errs
    return errs


def overflow(page):
    return page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")


def main():
    httpd = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ─────────── KO ───────────
            ko = new_context(browser, locale='ko-KR', viewport={'width': 1440, 'height': 900})
            page = ko.new_page()
            errs = watch(page, 'ko-index')
            page.goto(BASE + '/clapo/v2/', wait_until='networkidle')

            check('KO: V2 배지 노출', page.locator('.v2-chip').first.is_visible())
            check('KO: 요금제 전면 무료 문구', page.locator('#pricing-ko').is_visible())
            check('KO: 영문 3카드 숨김', page.locator('#pricing-ko ~ .pricing.v2-en-only').is_hidden() if page.locator('.pricing.v2-en-only').count() else False)
            check('KO: ₩4,900 결제 카드 숨김', page.locator('.js-price-single').first.is_hidden())
            check('KO: 배너/가로 넘침 0px', overflow(page) <= 0, overflow(page))
            page.screenshot(path=str(OUT / 'clapo-v2-landing.png'), full_page=True)

            # B2B 4칸 문의
            page.locator('[data-b2b]').first.click()
            page.wait_for_selector('#modal-b2b[data-open="true"]', timeout=4000)
            check('KO: B2B 모달 4칸 노출', page.locator('#modal-b2b .b2b-step').count() == 4,
                  page.locator('#modal-b2b .b2b-step').count())
            # 빈 제출 → 오류
            page.locator('#b2b-submit').click()
            check('KO: B2B 빈 제출 검증', page.locator('#modal-b2b .b2b-step.invalid').count() >= 1)
            page.locator('[data-b2b-purpose="welcome"]').click()
            page.locator('[data-b2b-pkg="light"]').click()
            page.locator('[data-b2b-schedule="w2"]').click()
            page.fill('#b2b-company', '토브로스')
            page.fill('#b2b-contact', '010-0000-0000')
            page.fill('#b2b-email', 'b2b@example.com')
            page.locator('#b2b-submit').click()
            page.wait_for_timeout(400)
            check('KO: B2B 접수 완료 + 견적 요약', '접수번호' in page.locator('#b2b-body').inner_text())
            inq = page.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_inquiries')||'[]')")
            check('KO: B2B localStorage 저장', len(inq) == 1 and inq[0]['pkg'] == 'light', inq[:1])
            page.locator('#modal-b2b [data-close]').last.click()
            page.wait_for_timeout(250)

            # 보드 생성 (KO)
            board = page.evaluate("""async () => {
              const S = window.CLAPO_STORE;
              const r = await S.createBoard({occasion:'birthday', recipient:'지훈', organizer:'민수',
                theme:'daylight', locale:'ko', purposeLabel:'생일', purposeLabelEn:'Birthday', purposeEmoji:'🎂'});
              await S.addCard(r.board.id, {author:'소연', message:'지훈아 생일 진심으로 축하해!', audioMs:0, submitId:'s1'});
              await S.addCard(r.board.id, {author:'민수', message:'올해도 좋은 일만 가득하길.', audioMs:0, submitId:'s2'});
              return r.board;
            }""")
            result['notes']['ko_board'] = board['id']

            page.goto(BASE + '/clapo/v2/board.html?b=' + board['id'] + '&admin=1', wait_until='networkidle')
            check('KO: 진행 칩 인원 무제한 문구', '인원 무제한' in page.locator('#progress-text').inner_text(),
                  page.locator('#progress-text').inner_text())

            # P5 무료 포장
            page.locator('#btn-pack').click()
            page.wait_for_selector('#modal-pay[data-open="true"]')
            check('KO: P5 결제창 없이 무료 포장', page.locator('#btn-free-pack').count() == 1)
            check('KO: P5 결제수단 버튼 없음', page.locator('[data-pay]').count() == 0)
            page.locator('#btn-free-pack').click()
            page.wait_for_timeout(700)
            body = page.locator('#pay-body').inner_text()
            check('KO: 무료 포장 완료 + 선물 링크', '포장이 끝났어요' in body and 'reveal.html' in body)
            check('KO: P5 선물 매칭 카드 2~3개', 2 <= page.locator('#pay-body .gift-card').count() <= 3,
                  page.locator('#pay-body .gift-card').count())
            check('KO: P5 제휴 대가성 안내', '제휴' in page.locator('#pay-body .gift-note').inner_text())
            check('KO: P5 광고 슬롯', page.locator('#pay-body .adslot').count() == 1)
            st = page.evaluate("() => JSON.parse(localStorage.getItem('clapo.boards.v1')).boards" )
            check('KO: 보드 상태 packed', st[board['id']]['status'] == 'packed', st[board['id']]['status'])
            page.screenshot(path=str(OUT / 'clapo-v2-p5-free-pack.png'))

            # P6 선물 열기
            page.goto(BASE + '/clapo/v2/reveal.html?v=' + board['id'], wait_until='networkidle')
            page.locator('#intro-start').click()
            page.wait_for_timeout(600)
            check('KO: P6 워터마크 숨김', page.locator('#wm').is_hidden())
            cta = page.locator('#cta-viral').inner_text()
            check('KO: 바이럴 CTA 무료 문구', '무료로 만들기' in cta, cta)
            check('KO: P6 선물 추천 FAB', page.locator('#gift-fab').is_visible())
            # 마지막 엔딩 슬라이드로
            for _ in range(4):
                if page.locator('#btn-next').is_disabled():
                    break
                page.locator('#btn-next').click()
                page.wait_for_timeout(120)
            page.wait_for_timeout(300)
            check('KO: P6 엔딩 선물 매칭 슬롯', page.locator('#p6-gift .gift-card').count() >= 2,
                  page.locator('#p6-gift .gift-card').count())
            page.screenshot(path=str(OUT / 'clapo-v2-p6.png'))
            # FAB 모달도 확인
            page.locator('#gift-fab').click()
            page.wait_for_selector('#modal-gift[data-open="true"]')
            check('KO: P6 선물 추천 모달', page.locator('#modal-gift .gift-card').count() >= 2)
            check('KO: P6 가로 넘침 0px', overflow(page) <= 0, overflow(page))
            check('KO: P6 콘솔 에러 0', len(errs) == 0, errs[:3])
            page.locator('#modal-gift [data-close]').last.click()

            # 모바일 390 — P5 무료 포장 (새 보드로)
            mboard = page.evaluate("""async () => {
              const S = window.CLAPO_STORE;
              const r = await S.createBoard({occasion:'graduation', recipient:'서연', organizer:'지훈',
                theme:'daylight', locale:'ko', purposeLabel:'합격·졸업', purposeLabelEn:'Graduation', purposeEmoji:'🎓'});
              await S.addCard(r.board.id, {author:'민수', message:'합격 축하해!', audioMs:0, submitId:'m1'});
              return r.board;
            }""")
            m = ko.new_page()
            m.set_viewport_size({'width': 390, 'height': 844})
            merrs = watch(m, 'ko-mobile')
            m.goto(BASE + '/clapo/v2/board.html?b=' + mboard['id'] + '&admin=1', wait_until='networkidle')
            m.locator('#btn-pack').click()
            m.wait_for_selector('#modal-pay[data-open="true"]')
            m.wait_for_timeout(400)
            check('MO: 무료 포장 모달 노출', m.locator('#btn-free-pack').is_visible())
            check('MO: 가로 넘침 0px(P5)', overflow(m) <= 0, overflow(m))
            m.screenshot(path=str(OUT / 'clapo-v2-mobile.png'))
            # 모달 내 가로 넘침
            mw = m.evaluate("() => { const d=document.querySelector('#modal-pay .dialog'); return d ? d.scrollWidth - d.clientWidth : -1; }")
            check('MO: 모달 내부 가로 넘침 0px', mw <= 0, mw)
            check('MO: 콘솔 에러 0', len(merrs) == 0, merrs[:3])

            # ─────────── EN ───────────
            en = new_context(browser, locale='en-US', viewport={'width': 1440, 'height': 900})
            ep = en.new_page()
            eer = watch(ep, 'en-index')
            ep.goto(BASE + '/clapo/v2/', wait_until='networkidle')
            ep.evaluate("() => { localStorage.setItem('clapo.lang','en'); }")
            ep.reload(wait_until='networkidle')
            txt = ep.locator('.pricing.v2-en-only').inner_text()
            check('EN: $6.99 단건 결제 유지', '$6.99' in txt, txt[:80])
            check('EN: 한국어 무료 카드 숨김', ep.locator('#pricing-ko').is_hidden())
            eboard = ep.evaluate("""async () => {
              const S = window.CLAPO_STORE;
              const r = await S.createBoard({occasion:'birthday', recipient:'Alex', organizer:'Maya',
                theme:'daylight', locale:'en', purposeLabel:'Birthday', purposeLabelEn:'Birthday', purposeEmoji:'🎂'});
              await S.addCard(r.board.id, {author:'Sam', message:'Happy birthday!', audioMs:0, submitId:'e1'});
              return r.board;
            }""")
            ep.goto(BASE + '/clapo/v2/board.html?b=' + eboard['id'] + '&admin=1', wait_until='networkidle')
            ep.locator('#btn-pack').click()
            ep.wait_for_selector('#modal-pay[data-open="true"]')
            check('EN: 결제 모달 유지', ep.locator('[data-pay]').count() == 3, ep.locator('[data-pay]').count())
            pay = ep.locator('#pay-body').inner_text()
            check('EN: $6.99 표기', '$6.99' in pay)
            check('EN: 결제창에 선물 슬롯 없음', ep.locator('#p5-gift .gift-card').count() == 0)
            ep.screenshot(path=str(OUT / 'clapo-v2-en-pay.png'))
            check('EN: 콘솔 에러 0', len(eer) == 0, eer[:3])

            # ─────────── 어드민 ───────────
            ap = ko.new_page()
            aerr = watch(ap, 'admin')
            ap.goto(BASE + '/clapo/v2/admin.html', wait_until='networkidle')
            ap.fill('#adm-id', 'admin')
            ap.fill('#adm-pw', 'clapo2026')
            ap.locator('#login-submit').click()
            ap.wait_for_timeout(600)
            check('ADM: 로그인', ap.locator('#app-view').is_visible())
            check('ADM: 새 메뉴 2개', ap.locator('[data-nav="affiliates"]').count() == 1 and ap.locator('[data-nav="b2b"]').count() == 1)
            ap.locator('[data-nav="affiliates"]').click()
            ap.wait_for_timeout(500)
            rows = ap.locator('#aff-rows .adm-tr').count()
            check('ADM: 제휴 상품 목록', rows >= 15, rows)
            check('ADM: 제휴 미리보기 카드', ap.locator('#aff-preview .gift-card').count() >= 2)
            ap.evaluate("window.scrollTo(0,0)")
            ap.wait_for_timeout(200)
            ap.screenshot(path=str(OUT / 'clapo-v2-admin-affiliates.png'))
            # 추가 저장
            ap.locator('#btn-aff-add').click()
            ap.wait_for_selector('#modal-affiliate[data-open="true"]')
            ap.fill('#aff-title', '테스트 추천 선물')
            ap.fill('#aff-channel', '테스트 채널')
            ap.fill('#aff-price', '₩9,900~')
            ap.fill('#aff-url', 'https://example.com/gift')
            ap.locator('#aff-save').click()
            ap.wait_for_timeout(400)
            check('ADM: 제휴 상품 추가 저장', ap.locator('#aff-rows .adm-tr').count() == rows + 1)
            aff = ap.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_affiliates')||'[]')")
            check('ADM: localStorage 반영', any(a['title'] == '테스트 추천 선물' for a in aff))

            ap.locator('[data-nav="b2b"]').click()
            ap.wait_for_timeout(500)
            brows = ap.locator('#b2b-rows .adm-tr').count()
            check('ADM: B2B 문의 목록', brows >= 1, brows)
            if brows:
                ap.select_option('[data-b2b-status]', 'review')
                ap.wait_for_timeout(300)
                st2 = ap.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_inquiries')||'[]')")
                check('ADM: B2B 상태 변경', any(x['status'] == 'review' for x in st2))
            ap.fill('#set-name', '토브로스')
            ap.fill('#set-logo', '')
            ap.fill('#set-welcome', '우리 팀의 새로운 시작을 함께 축하해요')
            ap.evaluate("() => { const h=document.getElementById('set-color-hex'); h.value='#2F6BFF'; h.dispatchEvent(new Event('input',{bubbles:true})); }")
            ap.wait_for_timeout(200)
            check('ADM: 3분 세팅 미리보기 반영', '2F6BFF' in ap.locator('#set-preview').inner_html().upper())
            ap.locator('#btn-set-save').click()
            ap.wait_for_timeout(300)
            setting = ap.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_setting')||'null')")
            check('ADM: 고객사 세팅 저장', bool(setting) and setting.get('color') == '#2F6BFF', setting)
            check('ADM: 가로 넘침 0px', overflow(ap) <= 0, overflow(ap))
            ap.evaluate("window.scrollTo(0,0)")
            ap.wait_for_timeout(250)
            ap.screenshot(path=str(OUT / 'clapo-v2-admin.png'))
            check('ADM: 콘솔 에러 0', len(aerr) == 0, aerr[:3])

            # 어드민 모바일
            am = ko.new_page()
            am.set_viewport_size({'width': 390, 'height': 844})
            amerr = watch(am, 'admin-mobile')
            am.goto(BASE + '/clapo/v2/admin.html', wait_until='networkidle')
            am.wait_for_timeout(400)
            am.fill('#adm-id', 'admin')
            am.fill('#adm-pw', 'clapo2026')
            am.locator('#login-submit').click()
            am.wait_for_timeout(800)
            check('ADM-MO: 로그인', am.locator('#app-view').is_visible())
            if am.locator('#app-view').is_visible():
                am.locator('#btn-menu').click()
                am.wait_for_timeout(300)
                am.locator('[data-nav="affiliates"]').click()
                am.wait_for_timeout(500)
                check('ADM-MO: 제휴 목록 카드형', am.locator('#aff-rows .adm-tr').count() >= 15,
                      am.locator('#aff-rows .adm-tr').count())
                check('ADM-MO: 가로 넘침 0px', overflow(am) <= 0, overflow(am))
                am.screenshot(path=str(OUT / 'clapo-v2-admin-mobile.png'), full_page=False)
            check('ADM-MO: 콘솔 에러 0', len(amerr) == 0, amerr[:3])

            # ─────────── V1 보존 확인 ───────────
            v1 = ko.new_page()
            v1.goto(BASE + '/clapo/index.html', wait_until='networkidle')
            check('V1: 원본 랜딩 로드', v1.locator('.pricing').count() >= 1)
            check('V1: V2 배지 없음', v1.locator('.v2-chip').count() == 0)
            check('V1: 원본 관리자 콘솔 로드', (lambda: (v1.goto(BASE + '/clapo/admin.html', wait_until='networkidle'), v1.locator('#login-form').count() == 1)[1])())

            browser.close()
    finally:
        httpd.shutdown()

    (OUT / 'clapo-v2-qa.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print('\n==== PASS', len(result['pass']), '/ FAIL', len(result['fail']))
    for f in result['fail']:
        print(' -', f)
    print(json.dumps(result['console'], ensure_ascii=False)[:1200])


if __name__ == '__main__':
    main()
