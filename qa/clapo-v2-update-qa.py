"""CLAPO V2 보완 4종 검증 (2026-12-07)
1) 제휴 대가성 고지를 추천 영역 제목 바로 아래로 — 쿠팡 파트너스 표준 문구 포함
2) P1 B2B 금액 제거 + 푸터 작은 '기업·단체 맞춤 문의' → 인원/규모 선택 모달 → 토브로스 메일
3) 한국어판 약관·개인정보·운영 안내를 전면 무료 기준으로 정비 (영문 유료 정책 유지)
4) 입력창 X 버튼 · 360/390px 가로 넘침 0 · 콘솔 에러 0 · 링크 정상
로컬 http 서버(8766)에서 Chromium 으로 PC 1440 / 모바일 390·360 을 확인합니다.
"""
import json
import re
import threading
import functools
import http.server
import socketserver
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/workspace/work/lookbw-hub').resolve()
PORT = 8766
BASE = f'http://127.0.0.1:{PORT}'
OUT = pathlib.Path('/workspace/work/lookbw-hub/qa')
OUT.mkdir(parents=True, exist_ok=True)

res = {'pass': [], 'fail': [], 'console': {}, 'overflow': {}, 'notes': {}}


def check(name, cond, extra=''):
    (res['pass'] if cond else res['fail']).append(name if cond else name + ' :: ' + str(extra))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else ' :: ' + str(extra)))


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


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


def visible_text_has(page, words):
    txt = page.locator('body').inner_text()
    return [w for w in words if w in txt]


def new_board(page, occasion, locale='ko', label='생일'):
    return page.evaluate("""async ({occ, loc, label}) => {
      const S = window.CLAPO_STORE;
      const r = await S.createBoard({occasion: occ, recipient: '지훈', organizer: '민수',
        theme: 'daylight', locale: loc, purposeLabel: label, purposeLabelEn: label, purposeEmoji: '🎂'});
      await S.addCard(r.board.id, {author: '소연', message: '진심으로 축하해!', audioMs: 0, submitId: 'q1'});
      await S.addCard(r.board.id, {author: '민수', message: '좋은 일만 가득하길.', audioMs: 0, submitId: 'q2'});
      return r.board;
    }""", {'occ': occasion, 'loc': locale, 'label': label})


def main():
    httpd = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ko = browser.new_context(locale='ko-KR', viewport={'width': 1440, 'height': 900})
            page = ko.new_page()
            errs = watch(page, 'ko-landing')
            page.goto(BASE + '/clapo/v2/', wait_until='networkidle')

            # ── 2) P1 B2B 금액 제거 ──
            body_txt = page.locator('body').inner_text()
            leaked = [w for w in ['30만', '100만', '30~50만', '라이트 30', '풀 100'] if w in body_txt]
            check('P1: B2B 금액 문구 0', not leaked, leaked)
            check('P1: KO 푸터 작은 기업·단체 링크 노출', page.locator('.footer-b2b').is_visible())
            fs = page.evaluate("() => parseFloat(getComputedStyle(document.querySelector('.footer-b2b')).fontSize)")
            check('P1: 푸터 링크 작은 크기(<=14px)', fs <= 14, fs)
            check('P1: 큰 B2B 버튼 제거', page.locator('main [data-b2b].btn').count() == 0,
                  page.locator('main [data-b2b].btn').count())
            check('P1: KO 가격 카드 1장(무료만)', page.locator('#pricing-ko .price-card').count() == 1,
                  page.locator('#pricing-ko .price-card').count())
            check('P1: KO 기업 섹션 숨김', page.locator('#business').is_hidden())
            check('P1: PC 가로 넘침 0px', overflow(page) <= 0, overflow(page))
            page.screenshot(path=str(OUT / 'clapo-v2-update-landing-pc.png'), full_page=True)

            # ── 2) B2B 모달: 인원/규모 선택 ──
            page.locator('.footer-b2b').click()
            page.wait_for_selector('#modal-b2b[data-open="true"]')
            modal_txt = page.locator('#b2b-body').inner_text()
            check('B2B: 인원·규모 질문', '인원·규모' in modal_txt, modal_txt[:120])
            check('B2B: 규모 칩 4개', page.locator('[data-b2b-pkg]').count() == 4,
                  page.locator('[data-b2b-pkg]').count())
            check('B2B: 모달에 금액 없음', not any(w in modal_txt for w in ['30만', '100만', '30~50만', '원~']), modal_txt[:200])
            page.locator('[data-b2b-purpose="welcome"]').click()
            page.locator('[data-b2b-pkg="m"]').click()
            page.locator('[data-b2b-schedule="m1"]').click()
            page.screenshot(path=str(OUT / 'clapo-v2-update-b2b-form-pc.png'))
            check('B2B: 상담 요약(금액 없음)', '상담 요약' in page.locator('#b2b-quote-live').inner_text())
            # 입력창 X 버튼
            page.fill('#b2b-company', '테스트회사')
            page.locator('#b2b-company').press('End')
            page.wait_for_timeout(200)
            clr = page.locator('#b2b-company').locator('xpath=..').locator('.clr-btn')
            check('B2B: 입력창 X 버튼 노출', clr.is_visible())
            clr.click()
            page.wait_for_timeout(200)
            check('B2B: X 버튼으로 입력 지움', page.input_value('#b2b-company') == '')
            page.fill('#b2b-company', '테스트회사')
            page.fill('#b2b-contact', '010-1234-5678')
            page.fill('#b2b-email', 'b2b@example.com')
            page.locator('#b2b-submit').click()
            page.wait_for_timeout(400)
            done = page.locator('#b2b-body').inner_text()
            check('B2B: 저장 완료 안내', '문의 내용을 저장했어요' in done, done[:120])
            check('B2B: 토브로스 메일 버튼', page.locator('#b2b-body a[href^="mailto:support@clapo.io"]').count() == 1 and '토브로스' in done)
            inq = page.evaluate("() => JSON.parse(localStorage.getItem('clapo_v2_b2b_inquiries')||'[]')")
            check('B2B: 규모 라벨 저장', len(inq) == 1 and inq[0]['pkg'] == 'm' and inq[0]['pkgLabel'] == '50~200명 규모', inq[:1])
            check('B2B: 금액 필드 비움', inq[0]['price'] == '', inq[0].get('price'))
            page.screenshot(path=str(OUT / 'clapo-v2-update-b2b-modal-pc.png'))
            page.locator('#modal-b2b [data-close]').last.click()
            page.wait_for_timeout(300)

            # ── 3) 한국어 약관: 전면 무료 기준 ──
            page.locator('[data-legal="terms"]').click()
            page.wait_for_selector('#modal-legal[data-open="true"]')
            terms = page.locator('#legal-body').inner_text()
            check('약관: 전면 무료 명시', '전면 무료' in terms)
            check('약관: 유료/결제 모순 없음', not any(w in terms for w in ['유료 서비스는 단건', 'Paddle', '청약철회', '결제가 완료되면']), terms[:200])
            check('약관: 제휴 대가성 조항', '대가성' in terms and '수수료' in terms)
            page.locator('#modal-legal [data-close]').last.click()
            page.wait_for_timeout(250)
            page.locator('[data-legal="refund"]').click()
            page.wait_for_selector('#modal-legal[data-open="true"]')
            check('푸터: 운영 안내 제목', page.locator('#legal-title').inner_text() == '운영 안내',
                  page.locator('#legal-title').inner_text())
            op = page.locator('#legal-body').inner_text()
            check('운영 안내: 결제·환불 없음', '결제창이 없고' in op and '환불 절차도 없습니다' in op)
            check('운영 안내: B2B 규모·견적', '인원·규모' in op and '견적' in op)
            page.locator('#modal-legal [data-close]').last.click()
            page.wait_for_timeout(250)

            # legal.html 페이지
            page.goto(BASE + '/clapo/v2/legal.html?d=refund', wait_until='networkidle')
            check('법정 페이지: 운영 안내 렌더', page.locator('#doc-title').inner_text() == '운영 안내',
                  page.locator('#doc-title').inner_text())
            check('법정 페이지: 탭 운영 안내', '운영 안내' in page.locator('.legal-tabs').inner_text())
            check('법정 페이지: 가로 넘침 0px', overflow(page) <= 0, overflow(page))
            page.screenshot(path=str(OUT / 'clapo-v2-update-legal-ko-pc.png'), full_page=True)

            # P2/P7 한국어 '환불·유료' 표기 정리
            page.goto(BASE + '/clapo/v2/new.html', wait_until='networkidle')
            check('P2: 푸터 운영 안내', '운영 안내' in page.locator('footer').inner_text() and '환불정책' not in page.locator('footer').inner_text(), page.locator('footer').inner_text())
            mg_board = new_board(page, 'birthday', '생일')
            page.goto(BASE + '/clapo/v2/manage.html?m=' + mg_board['secret'], wait_until='networkidle')
            check('P7: 보관 안내 유료 문구 없음', '유료' not in page.locator('#p7-expiry').inner_text(), page.locator('#p7-expiry').inner_text())
            check('P7: 푸터 운영 안내', '운영 안내' in page.locator('footer').inner_text(), page.locator('footer').inner_text())

            # ── 1) P5 대가성 고지 위치 (합격·졸업 → 쿠팡 포함) ──
            page.goto(BASE + '/clapo/v2/', wait_until='networkidle')
            board = new_board(page, 'graduation', 'ko', '합격·졸업')
            res['notes']['board'] = board['id']
            page.goto(BASE + '/clapo/v2/board.html?b=' + board['id'] + '&admin=1', wait_until='networkidle')
            page.locator('#btn-pack').click()
            page.wait_for_selector('#modal-pay[data-open="true"]')
            page.locator('#btn-free-pack').click()
            page.wait_for_timeout(800)
            slot = page.locator('#p5-gift')
            check('P5: 선물 슬롯 노출', slot.locator('.gift-card').count() >= 2)
            check('P5: 대가성 고지 존재', slot.locator('.gift-disclosure').count() == 1)
            check('P5: 고지가 카드보다 위', page.evaluate("""() => {
              const d=document.querySelector('#p5-gift .gift-disclosure').getBoundingClientRect();
              const c=document.querySelector('#p5-gift .gift-card').getBoundingClientRect();
              return d.top < c.top;
            }"""))
            check('P5: 제목 바로 아래(헤드-고지 간격<16px)', page.evaluate("""() => {
              const d=document.querySelector('#p5-gift .gift-disclosure').getBoundingClientRect();
              const t=document.querySelector('#p5-gift .gs-head').getBoundingClientRect();
              return d.top - t.bottom;
            }""") < 16)
            disc = slot.locator('.gift-disclosure').inner_text()
            check('P5: 쿠팡 파트너스 표준 문구', '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.' in disc, disc)
            check('P5: 공통 대가성 문구', '제휴(어필리에이트) 링크' in disc and '일정액의 수수료를 제공받습니다' in disc)
            dfs = page.evaluate("() => parseFloat(getComputedStyle(document.querySelector('#p5-gift .gift-disclosure .gd-body span')).fontSize)")
            check('P5: 고지 글자 13px 이상', dfs >= 13, dfs)
            check('P5: 모달 내부 가로 넘침 0px', modal_overflow(page, '#modal-pay .dialog') <= 0, modal_overflow(page, '#modal-pay .dialog'))
            page.screenshot(path=str(OUT / 'clapo-v2-update-p5-gift-pc.png'))
            # 고지가 모달 첫 화면(스크롤 0)에서 제목과 함께 보이는지
            vis = page.evaluate("""() => {
              const d=document.querySelector('#modal-pay');
              const r=document.querySelector('#p5-gift .gift-disclosure').getBoundingClientRect();
              return {top:r.top, bottom:r.bottom, h:window.innerHeight, scroll:d.querySelector('.dialog').scrollTop};
            }""")
            check('P5: 스크롤 없이 고지 노출', vis['top'] >= 0 and vis['bottom'] <= vis['h'] + 2, vis)
            page.locator('#modal-pay [data-close]').last.click()

            # ── P6 엔딩 슬롯 고지 ──
            page.goto(BASE + '/clapo/v2/reveal.html?v=' + board['id'], wait_until='networkidle')
            page.locator('#intro-start').click()
            page.wait_for_timeout(700)
            for _ in range(6):
                if page.locator('#btn-next').is_disabled():
                    break
                page.locator('#btn-next').click()
                page.wait_for_timeout(180)
            page.wait_for_timeout(600)
            end = page.locator('#p6-gift')
            check('P6: 엔딩 선물 카드', end.locator('.gift-card').count() >= 2, end.locator('.gift-card').count())
            check('P6: 대가성 고지 존재', end.locator('.gift-disclosure').count() == 1)
            check('P6: 고지가 카드보다 위', page.evaluate("""() => {
              const d=document.querySelector('#p6-gift .gift-disclosure').getBoundingClientRect();
              const c=document.querySelector('#p6-gift .gift-card').getBoundingClientRect();
              return d.top < c.top;
            }"""))
            check('P6: 가로 넘침 0px', overflow(page) <= 0, overflow(page))
            page.screenshot(path=str(OUT / 'clapo-v2-update-p6-gift-pc.png'), full_page=False)
            check('P6: 콘솔 에러 0', len(errs) == 0, errs[:3])

            # ── 모바일 390 / 360 ──
            for w in (390, 360):
                m = ko.new_page()
                m.set_viewport_size({'width': w, 'height': 844})
                merrs = watch(m, f'ko-mo{w}')
                m.goto(BASE + '/clapo/v2/', wait_until='networkidle')
                check(f'MO{w}: 랜딩 가로 넘침 0px', overflow(m) <= 0, overflow(m))
                check(f'MO{w}: 푸터 기업 링크 노출', m.locator('.footer-b2b').is_visible())
                check(f'MO{w}: 푸터 링크 줄바꿈 없음', m.evaluate("() => {const e=document.querySelector('.footer-b2b'); return e.getBoundingClientRect().width <= e.parentElement.getBoundingClientRect().width + 1}"))
                check(f'MO{w}: B2B 금액 없음', not visible_text_has(m, ['30만', '100만', '30~50만']))
                if w == 390:
                    m.screenshot(path=str(OUT / 'clapo-v2-update-landing-mo390.png'), full_page=True)
                # B2B 모달
                m.locator('.footer-b2b').click()
                m.wait_for_selector('#modal-b2b[data-open="true"]')
                check(f'MO{w}: B2B 모달 넘침 0px', modal_overflow(m, '#modal-b2b .dialog') <= 0, modal_overflow(m, '#modal-b2b .dialog'))
                check(f'MO{w}: B2B 칩 100% 폭', m.evaluate("() => {const b=document.querySelector('[data-b2b-pkg]'); return b.getBoundingClientRect().right <= window.innerWidth}"))
                m.locator('#modal-b2b [data-close]').last.click()
                m.wait_for_timeout(250)
                # P5 고지
                mb = new_board(m, 'graduation', 'ko', '합격·졸업')
                m.goto(BASE + '/clapo/v2/board.html?b=' + mb['id'] + '&admin=1', wait_until='networkidle')
                m.locator('#btn-pack').click()
                m.wait_for_selector('#modal-pay[data-open="true"]')
                m.locator('#btn-free-pack').click()
                m.wait_for_timeout(800)
                check(f'MO{w}: P5 고지 존재', m.locator('#p5-gift .gift-disclosure').count() == 1)
                if w == 390:
                    m.screenshot(path=str(OUT / 'clapo-v2-update-p5-gift-mo390.png'))
                check(f'MO{w}: P5 모달 넘침 0px', modal_overflow(m, '#modal-pay .dialog') <= 0, modal_overflow(m, '#modal-pay .dialog'))
                # P6 엔딩
                m.goto(BASE + '/clapo/v2/reveal.html?v=' + mb['id'], wait_until='networkidle')
                m.locator('#intro-start').click()
                m.wait_for_timeout(700)
                for _ in range(6):
                    if m.locator('#btn-next').is_disabled():
                        break
                    m.locator('#btn-next').click()
                    m.wait_for_timeout(160)
                m.wait_for_timeout(500)
                check(f'MO{w}: P6 고지 존재', m.locator('#p6-gift .gift-disclosure').count() == 1)
                check(f'MO{w}: P6 고지 첫 화면 전체 노출', m.evaluate("""() => {
                  const d=document.querySelector('#p6-gift .gift-disclosure').getBoundingClientRect();
                  const a=document.querySelector('.reveal-main').getBoundingClientRect();
                  return d.top >= a.top && d.bottom <= a.bottom;
                }"""))
                check(f'MO{w}: P6 가로 넘침 0px', overflow(m) <= 0, overflow(m))
                if w == 390:
                    m.screenshot(path=str(OUT / 'clapo-v2-update-p6-gift-mo390.png'))
                check(f'MO{w}: 콘솔 에러 0', len(merrs) == 0, merrs[:3])
                m.close()

            # ── 링크 정상 동작 (P1 내부 링크) ──
            page.goto(BASE + '/clapo/v2/', wait_until='networkidle')
            hrefs = page.evaluate("""() => Array.from(document.querySelectorAll('a[href]'))
              .map(a => a.getAttribute('href')).filter(h => h && !h.startsWith('#') && !h.startsWith('mailto:') && !h.startsWith('http'))""")
            hrefs = sorted(set(hrefs))
            bad = []
            for h in hrefs:
                r = page.request.get(BASE + '/clapo/v2/' + h)
                if r.status >= 400:
                    bad.append((h, r.status))
            check('P1: 내부 링크 전부 200', not bad, bad)
            res['notes']['links'] = hrefs

            # ── EN 회귀 ──
            en = browser.new_context(locale='en-US', viewport={'width': 1440, 'height': 900})
            ep = en.new_page()
            eerr = watch(ep, 'en')
            ep.goto(BASE + '/clapo/v2/', wait_until='networkidle')
            ep.evaluate("() => localStorage.setItem('clapo.lang','en')")
            ep.reload(wait_until='networkidle')
            check('EN: $6.99 유지', '$6.99' in ep.locator('.pricing.v2-en-only').inner_text())
            check('EN: 기업 섹션·기업용 메뉴 유지', ep.locator('#business').is_visible() and ep.locator('.nav-links a[href="#business"]').is_visible())
            check('EN: 푸터 기업 링크 숨김', ep.locator('.footer-b2b').is_hidden())
            ep.goto(BASE + '/clapo/v2/new.html', wait_until='networkidle')
            check('EN: P2 푸터 Refunds 유지', 'Refunds' in ep.locator('footer').inner_text(), ep.locator('footer').inner_text())
            ep.goto(BASE + '/clapo/v2/', wait_until='networkidle')
            ep.locator('[data-legal="refund"]').click()
            ep.wait_for_selector('#modal-legal[data-open="true"]')
            check('EN: 환불정책 유지', ep.locator('#legal-title').inner_text() == 'Refund Policy', ep.locator('#legal-title').inner_text())
            check('EN: Paddle 문구 유지', 'Paddle' in ep.locator('#legal-body').inner_text())
            ep.locator('#modal-legal [data-close]').last.click()
            check('EN: 콘솔 에러 0', len(eerr) == 0, eerr[:3])

            # ── 어드민 (고지 미리보기·B2B 규모) ──
            ap = ko.new_page()
            aerr = watch(ap, 'admin')
            ap.goto(BASE + '/clapo/v2/admin.html', wait_until='networkidle')
            ap.fill('#adm-id', 'admin')
            ap.fill('#adm-pw', 'clapo2026')
            ap.locator('#login-submit').click()
            ap.wait_for_timeout(700)
            check('ADM: 로그인', ap.locator('#app-view').is_visible())
            ap.locator('[data-nav="affiliates"]').click()
            ap.wait_for_timeout(500)
            check('ADM: 미리보기 고지 카드 위', ap.evaluate("""() => {
              const d=document.querySelector('#aff-preview .gift-disclosure');
              const c=document.querySelector('#aff-preview .gift-card');
              return !!d && !!c && d.getBoundingClientRect().top < c.getBoundingClientRect().top;
            }"""))
            ap.locator('[data-nav="b2b"]').click()
            ap.wait_for_timeout(500)
            check('ADM: B2B 규모 열 표기', '규모' in ap.locator('#b2b-table .adm-thead').inner_text(),
                  ap.locator('#b2b-table .adm-thead').inner_text())
            check('ADM: B2B 목록 금액 미노출', '30만' not in ap.locator('#b2b-rows').inner_text() and '100만' not in ap.locator('#b2b-rows').inner_text())
            check('ADM: 가로 넘침 0px', overflow(ap) <= 0, overflow(ap))
            ap.evaluate("window.scrollTo(0,0)")
            ap.screenshot(path=str(OUT / 'clapo-v2-update-admin-pc.png'))
            check('ADM: 콘솔 에러 0', len(aerr) == 0, aerr[:3])

            # ── V1 보존 ──
            v1 = ko.new_page()
            verrs = watch(v1, 'v1')
            v1.goto(BASE + '/clapo/index.html', wait_until='networkidle')
            check('V1: 원본 로드·V2 배지 없음', v1.locator('.pricing').count() >= 1 and v1.locator('.v2-chip').count() == 0)
            check('V1: 원본 푸터 환불정책', '환불정책' in v1.locator('footer').inner_text())
            check('V1: 콘솔 에러 0', len(verrs) == 0, verrs[:3])

            browser.close()
    finally:
        httpd.shutdown()

    (OUT / 'clapo-v2-update-qa.json').write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding='utf-8')
    print('\n==== PASS', len(res['pass']), '/ FAIL', len(res['fail']))
    for f in res['fail']:
        print(' -', f)


if __name__ == '__main__':
    main()
