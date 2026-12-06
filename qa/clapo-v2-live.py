"""CLAPO V2 라이브 배포 검증 — https://lookbw2010-github-io.pages.dev/clapo/v2/
KO 무료 포장·선물 슬롯·B2B 제출, EN 결제 모달, 어드민 신규 메뉴, V1 보존을 확인합니다.
"""
import json
import pathlib
from playwright.sync_api import sync_playwright

BASE = 'https://lookbw2010-github-io.pages.dev'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
res = {'pass': [], 'fail': [], 'console': {}}


def check(name, cond, extra=''):
    (res['pass'] if cond else res['fail']).append(name if cond else name + ' :: ' + str(extra))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else ' :: ' + str(extra)))


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()

        ko = b.new_context(locale='ko-KR', viewport={'width': 1440, 'height': 900})
        pg = ko.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        res['console']['ko'] = errs

        # V1 보존
        v1 = ko.new_page()
        v1.goto(BASE + '/clapo/', wait_until='networkidle')
        check('LIVE V1 랜딩 200·원본', v1.locator('.pricing').count() == 1 and v1.locator('.v2-chip').count() == 0)

        # KO 랜딩
        pg.goto(BASE + '/clapo/v2/', wait_until='networkidle')
        check('LIVE KO 요금제 전면 무료', pg.locator('#pricing-ko').is_visible())
        check('LIVE KO V2 배지', pg.locator('.v2-chip').first.is_visible())
        check('LIVE KO ₩4,900 숨김', pg.locator('.js-price-single').first.is_hidden())

        # B2B 제출
        pg.locator('#pricing-ko [data-b2b]').click()
        pg.wait_for_selector('#modal-b2b[data-open="true"]')
        pg.locator('[data-b2b-purpose="founding"]').click()
        pg.locator('[data-b2b-pkg="full"]').click()
        pg.locator('[data-b2b-schedule="m1"]').click()
        pg.fill('#b2b-company', '라이브테스트')
        pg.fill('#b2b-contact', '010-1234-5678')
        pg.fill('#b2b-email', 'live@example.com')
        pg.locator('#b2b-submit').click()
        pg.wait_for_timeout(500)
        check('LIVE B2B 접수·견적 요약', '접수번호' in pg.locator('#b2b-body').inner_text())
        check('LIVE B2B 저장', len(pg.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_inquiries')||'[]')")) == 1)
        pg.locator('#modal-b2b [data-close]').last.click()
        pg.wait_for_timeout(200)

        # 보드 생성 → 무료 포장 → P6
        board = pg.evaluate("""async () => {
          const S = window.CLAPO_STORE;
          const r = await S.createBoard({occasion:'birthday', recipient:'지훈', organizer:'민수',
            theme:'daylight', locale:'ko', purposeLabel:'생일', purposeLabelEn:'Birthday', purposeEmoji:'🎂'});
          await S.addCard(r.board.id, {author:'소연', message:'생일 축하해요!', audioMs:0, submitId:'l1'});
          return r.board;
        }""")
        pg.goto(BASE + '/clapo/v2/board.html?b=' + board['id'] + '&admin=1', wait_until='networkidle')
        check('LIVE 무제한 진행 칩', '인원 무제한' in pg.locator('#progress-text').inner_text())
        pg.locator('#btn-pack').click()
        pg.wait_for_selector('#modal-pay[data-open="true"]')
        check('LIVE 결제수단 없음', pg.locator('[data-pay]').count() == 0)
        pg.locator('#btn-free-pack').click()
        pg.wait_for_timeout(900)
        check('LIVE 무료 포장 완료', '포장이 끝났어요' in pg.locator('#pay-body').inner_text())
        check('LIVE P5 선물 카드', pg.locator('#pay-body .gift-card').count() >= 2, pg.locator('#pay-body .gift-card').count())

        pg.goto(BASE + '/clapo/v2/reveal.html?v=' + board['id'], wait_until='networkidle')
        pg.locator('#intro-start').click()
        pg.wait_for_timeout(700)
        check('LIVE P6 워터마크 없음', pg.locator('#wm').is_hidden())
        check('LIVE P6 바이럴 CTA', '무료로 만들기' in pg.locator('#cta-viral').inner_text())
        for _ in range(4):
            if pg.locator('#btn-next').is_disabled():
                break
            pg.locator('#btn-next').click()
            pg.wait_for_timeout(150)
        pg.wait_for_timeout(500)
        check('LIVE P6 엔딩 선물 슬롯', pg.locator('#p6-gift .gift-card').count() >= 2, pg.locator('#p6-gift .gift-card').count())
        pg.screenshot(path=str(OUT / 'clapo-v2-live-p6.png'))
        check('LIVE KO 콘솔 에러 0', len(errs) == 0, errs[:3])

        # EN
        en = b.new_context(locale='en-US', viewport={'width': 1440, 'height': 900})
        ep = en.new_page()
        eerr = []
        ep.on('pageerror', lambda e: eerr.append(str(e)))
        res['console']['en'] = eerr
        ep.goto(BASE + '/clapo/v2/', wait_until='networkidle')
        ep.evaluate("() => localStorage.setItem('clapo.lang','en')")
        ep.reload(wait_until='networkidle')
        check('LIVE EN $6.99 유지', '$6.99' in ep.locator('.pricing.v2-en-only').inner_text())
        check('LIVE EN 무료카드 숨김', ep.locator('#pricing-ko').is_hidden())
        eb = ep.evaluate("""async () => {
          const S = window.CLAPO_STORE;
          const r = await S.createBoard({occasion:'birthday', recipient:'Alex', organizer:'Maya', theme:'daylight', locale:'en'});
          await S.addCard(r.board.id, {author:'Sam', message:'Happy birthday!', audioMs:0, submitId:'e1'});
          return r.board;
        }""")
        ep.goto(BASE + '/clapo/v2/board.html?b=' + eb['id'] + '&admin=1', wait_until='networkidle')
        ep.locator('#btn-pack').click()
        ep.wait_for_selector('#modal-pay[data-open="true"]')
        check('LIVE EN 결제 모달 3수단', ep.locator('[data-pay]').count() == 3)
        check('LIVE EN 결제창 $6.99', '$6.99' in ep.locator('#pay-body').inner_text())
        check('LIVE EN 콘솔 에러 0', len(eerr) == 0, eerr[:3])

        # 어드민
        ap = ko.new_page()
        aerr = []
        ap.on('pageerror', lambda e: aerr.append(str(e)))
        res['console']['admin'] = aerr
        ap.goto(BASE + '/clapo/v2/admin.html', wait_until='networkidle')
        ap.fill('#adm-id', 'admin')
        ap.fill('#adm-pw', 'clapo2026')
        ap.locator('#login-submit').click()
        ap.wait_for_timeout(800)
        check('LIVE 어드민 로그인', ap.locator('#app-view').is_visible())
        ap.locator('[data-nav="affiliates"]').click()
        ap.wait_for_timeout(600)
        check('LIVE 어드민 제휴 목록', ap.locator('#aff-rows .adm-tr').count() >= 15)
        ap.locator('[data-nav="b2b"]').click()
        ap.wait_for_timeout(600)
        check('LIVE 어드민 B2B 문의 1건', ap.locator('#b2b-rows .adm-tr').count() >= 1, ap.locator('#b2b-rows .adm-tr').count())
        ap.evaluate("window.scrollTo(0,0)")
        ap.wait_for_timeout(200)
        ap.screenshot(path=str(OUT / 'clapo-v2-live-admin.png'))
        check('LIVE 어드민 콘솔 에러 0', len(aerr) == 0, aerr[:3])

        b.close()

    (OUT / 'clapo-v2-live-qa.json').write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding='utf-8')
    print('\n==== LIVE PASS', len(res['pass']), '/ FAIL', len(res['fail']))
    for f in res['fail']:
        print(' -', f)


if __name__ == '__main__':
    main()
