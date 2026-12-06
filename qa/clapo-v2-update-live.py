"""CLAPO V2 보완판 라이브 검증 — https://lookbw2010-github-io.pages.dev/clapo/v2/
2026-12-07 보완: 대가성 고지 상단 배치 · B2B 금액 제거 → 푸터 문의 · 한국어 무료 약관 · 모바일 360/390.
"""
import json
import pathlib
import time
from playwright.sync_api import sync_playwright

BASE = 'https://lookbw2010-github-io.pages.dev'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
CB = '?cb=' + str(int(time.time()))
res = {'pass': [], 'fail': [], 'console': {}}


def check(name, cond, extra=''):
    (res['pass'] if cond else res['fail']).append(name if cond else name + ' :: ' + str(extra))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else ' :: ' + str(extra)))


def watch(page, tag):
    errs = []
    page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    res['console'][tag] = errs
    return errs


def overflow(page):
    return page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")


def modal_overflow(page, sel):
    return page.evaluate("(s) => { const d=document.querySelector(s); return d ? d.scrollWidth - d.clientWidth : -1; }", sel)


def new_board(page, occasion, label):
    return page.evaluate("""async ({occ, label}) => {
      const S = window.CLAPO_STORE;
      const r = await S.createBoard({occasion: occ, recipient: '지훈', organizer: '민수',
        theme: 'daylight', locale: 'ko', purposeLabel: label, purposeLabelEn: label, purposeEmoji: '🎂'});
      await S.addCard(r.board.id, {author: '소연', message: '진심으로 축하해!', audioMs: 0, submitId: 'lv1'});
      return r.board;
    }""", {'occ': occasion, 'label': label})


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        ko = b.new_context(locale='ko-KR', viewport={'width': 1440, 'height': 900})
        pg = ko.new_page()
        errs = watch(pg, 'ko')

        # V1 보존
        v1 = ko.new_page()
        v1.goto(BASE + '/clapo/' + CB, wait_until='networkidle')
        check('LIVE V1 원본 유지', v1.locator('.pricing').count() >= 1 and v1.locator('.v2-chip').count() == 0)
        v1.close()

        pg.goto(BASE + '/clapo/v2/' + CB, wait_until='networkidle')
        txt = pg.locator('body').inner_text()
        check('LIVE P1 B2B 금액 0', not any(w in txt for w in ['30만', '100만', '30~50만']), [w for w in ['30만', '100만', '30~50만'] if w in txt])
        check('LIVE P1 무료 카드 1장', pg.locator('#pricing-ko .price-card').count() == 1)
        check('LIVE P1 기업 섹션 숨김', pg.locator('#business').is_hidden())
        check('LIVE 푸터 작은 문의 링크', pg.locator('.footer-b2b').is_visible())
        check('LIVE P1 가로 넘침 0px', overflow(pg) <= 0, overflow(pg))
        pg.screenshot(path=str(OUT / 'clapo-v2-update-live-p1-pc.png'), full_page=True)

        # B2B 모달
        pg.locator('.footer-b2b').click()
        pg.wait_for_selector('#modal-b2b[data-open="true"]')
        mt = pg.locator('#b2b-body').inner_text()
        check('LIVE B2B 인원·규모 4칩', pg.locator('[data-b2b-pkg]').count() == 4)
        check('LIVE B2B 모달 금액 0', not any(w in mt for w in ['30만', '100만', '30~50만', '원~']))
        pg.locator('[data-b2b-purpose="founding"]').click()
        pg.locator('[data-b2b-pkg="l"]').click()
        pg.locator('[data-b2b-schedule="m1"]').click()
        pg.fill('#b2b-company', '라이브검수')
        pg.fill('#b2b-contact', '010-1234-5678')
        pg.fill('#b2b-email', 'live@example.com')
        pg.locator('#b2b-submit').click()
        pg.wait_for_timeout(500)
        done = pg.locator('#b2b-body').inner_text()
        inq = pg.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_inquiries')||'[]')")
        check('LIVE B2B 저장·토브로스 메일', '문의 내용을 저장했어요' in done and pg.locator('#b2b-body a[href^="mailto:support@clapo.io"]').count() == 1)
        check('LIVE B2B 규모 라벨', len(inq) == 1 and inq[0]['pkgLabel'] == '200명 이상 규모' and inq[0]['price'] == '', inq[:1])
        pg.screenshot(path=str(OUT / 'clapo-v2-update-live-b2b-pc.png'))
        pg.locator('#modal-b2b [data-close]').last.click()
        pg.wait_for_timeout(300)

        # 한국어 약관
        pg.locator('[data-legal="refund"]').click()
        pg.wait_for_selector('#modal-legal[data-open="true"]')
        check('LIVE 운영 안내 제목', pg.locator('#legal-title').inner_text() == '운영 안내')
        op = pg.locator('#legal-body').inner_text()
        check('LIVE 운영 안내 무료 기준', '전면 무료' in op and '결제창이 없고' in op and 'Paddle' not in op)
        pg.locator('#modal-legal [data-close]').last.click()
        pg.locator('[data-legal="terms"]').click()
        pg.wait_for_timeout(300)
        terms = pg.locator('#legal-body').inner_text()
        check('LIVE 약관 무료·제휴 고지', '전면 무료' in terms and '대가성' in terms and 'Paddle' not in terms)

        # P2/P7 한국어 표기
        pg.goto(BASE + '/clapo/v2/new.html' + CB, wait_until='networkidle')
        check('LIVE P2 푸터 운영 안내', '운영 안내' in pg.locator('footer').inner_text() and '환불정책' not in pg.locator('footer').inner_text())
        mg = new_board(pg, 'birthday', '생일')
        pg.goto(BASE + '/clapo/v2/manage.html?m=' + mg['secret'] + '&cb=' + str(int(time.time())), wait_until='networkidle')
        check('LIVE P7 보관 안내 유료 없음', '유료' not in pg.locator('#p7-expiry').inner_text(), pg.locator('#p7-expiry').inner_text())
        check('LIVE P7 푸터 운영 안내', '운영 안내' in pg.locator('footer').inner_text())

        # P5 고지
        pg.goto(BASE + '/clapo/v2/' + CB, wait_until='networkidle')
        board = new_board(pg, 'graduation', '합격·졸업')
        pg.goto(BASE + '/clapo/v2/board.html?b=' + board['id'] + '&admin=1', wait_until='networkidle')
        pg.locator('#btn-pack').click()
        pg.wait_for_selector('#modal-pay[data-open="true"]')
        pg.locator('#btn-free-pack').click()
        pg.wait_for_timeout(900)
        disc = pg.locator('#p5-gift .gift-disclosure')
        dt = disc.inner_text()
        check('LIVE P5 고지 존재·카드 위', disc.count() == 1 and pg.evaluate("""() => {
          const d=document.querySelector('#p5-gift .gift-disclosure').getBoundingClientRect();
          const c=document.querySelector('#p5-gift .gift-card').getBoundingClientRect();
          return d.top < c.top;
        }"""))
        check('LIVE P5 쿠팡 표준 문구', '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.' in dt)
        check('LIVE P5 고지 13px 이상', pg.evaluate("() => parseFloat(getComputedStyle(document.querySelector('#p5-gift .gift-disclosure .gd-body span')).fontSize)") >= 13)
        pg.screenshot(path=str(OUT / 'clapo-v2-update-live-p5-pc.png'))
        pg.locator('#modal-pay [data-close]').last.click()
        check('LIVE KO 콘솔 에러 0', len(errs) == 0, errs[:3])

        # 모바일 P6
        for w in (390, 360):
            m = ko.new_page()
            m.set_viewport_size({'width': w, 'height': 844})
            merr = watch(m, f'mo{w}')
            m.goto(BASE + '/clapo/v2/' + CB, wait_until='networkidle')
            check(f'LIVE MO{w} 랜딩 넘침 0', overflow(m) <= 0, overflow(m))
            mb = new_board(m, 'graduation', '합격·졸업')
            m.goto(BASE + '/clapo/v2/reveal.html?v=' + mb['id'], wait_until='networkidle')
            m.locator('#intro-start').click()
            m.wait_for_timeout(700)
            for _ in range(6):
                if m.locator('#btn-next').is_disabled():
                    break
                m.locator('#btn-next').click()
                m.wait_for_timeout(160)
            m.wait_for_timeout(600)
            check(f'LIVE MO{w} P6 고지 첫 화면 노출', m.evaluate("""() => {
              const d=document.querySelector('#p6-gift .gift-disclosure');
              if (!d) return false;
              const r=d.getBoundingClientRect(); const a=document.querySelector('.reveal-main').getBoundingClientRect();
              return r.top >= a.top && r.bottom <= a.bottom;
            }"""))
            check(f'LIVE MO{w} P6 넘침 0', overflow(m) <= 0, overflow(m))
            check(f'LIVE MO{w} 콘솔 에러 0', len(merr) == 0, merr[:3])
            if w == 390:
                m.screenshot(path=str(OUT / 'clapo-v2-update-live-p6-mo390.png'))
            m.close()

        # EN 회귀
        en = b.new_context(locale='en-US', viewport={'width': 1440, 'height': 900})
        ep = en.new_page()
        eerr = watch(ep, 'en')
        ep.goto(BASE + '/clapo/v2/' + CB, wait_until='networkidle')
        ep.evaluate("() => localStorage.setItem('clapo.lang','en')")
        ep.reload(wait_until='networkidle')
        check('LIVE EN $6.99 유지', '$6.99' in ep.locator('.pricing.v2-en-only').inner_text())
        check('LIVE EN 기업 섹션 유지', ep.locator('#business').is_visible())
        ep.goto(BASE + '/clapo/v2/new.html' + CB, wait_until='networkidle')
        check('LIVE EN P2 Refunds 유지', 'Refunds' in ep.locator('footer').inner_text(), ep.locator('footer').inner_text())
        ep.goto(BASE + '/clapo/v2/' + CB, wait_until='networkidle')
        ep.evaluate("() => localStorage.setItem('clapo.lang','en')")
        ep.reload(wait_until='networkidle')
        ep.locator('[data-legal="refund"]').click()
        ep.wait_for_selector('#modal-legal[data-open="true"]')
        check('LIVE EN Refund Policy 유지', ep.locator('#legal-title').inner_text() == 'Refund Policy')
        check('LIVE EN 콘솔 에러 0', len(eerr) == 0, eerr[:3])

        # 어드민
        ap = ko.new_page()
        aerr = watch(ap, 'admin')
        ap.goto(BASE + '/clapo/v2/admin.html' + CB, wait_until='networkidle')
        ap.fill('#adm-id', 'admin')
        ap.fill('#adm-pw', 'clapo2026')
        ap.locator('#login-submit').click()
        ap.wait_for_timeout(900)
        check('LIVE 어드민 로그인', ap.locator('#app-view').is_visible())
        ap.locator('[data-nav="affiliates"]').click()
        ap.wait_for_timeout(600)
        check('LIVE 어드민 미리보기 고지 위', ap.evaluate("""() => {
          const d=document.querySelector('#aff-preview .gift-disclosure');
          const c=document.querySelector('#aff-preview .gift-card');
          return !!d && !!c && d.getBoundingClientRect().top < c.getBoundingClientRect().top;
        }"""))
        ap.locator('[data-nav="b2b"]').click()
        ap.wait_for_timeout(600)
        check('LIVE 어드민 규모 열·금액 0', '규모' in ap.locator('#b2b-table .adm-thead').inner_text() and '30만' not in ap.locator('#b2b-rows').inner_text())
        check('LIVE 어드민 콘솔 에러 0', len(aerr) == 0, aerr[:3])
        ap.screenshot(path=str(OUT / 'clapo-v2-update-live-admin-pc.png'))

        b.close()

    (OUT / 'clapo-v2-update-live-qa.json').write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding='utf-8')
    print('\n==== LIVE PASS', len(res['pass']), '/ FAIL', len(res['fail']))
    for f in res['fail']:
        print(' -', f)


if __name__ == '__main__':
    main()
