# CLAPO 글로벌 운영자 어드민 — 구현·QA 리포트

- 작성: 2026-12-06 (KST)
- 대상: `clapo/admin.html` · `clapo/assets/clapo-admin.js` · `clapo/assets/clapo-admin.css` · `clapo/assets/clapo-xlsx.js`
- 라이브: https://lookbw2010-github-io.pages.dev/clapo/admin.html (Cloudflare Pages clean URL로 `/clapo/admin` 200)
- 커밋: `a202f88` (1차) → 후속 커밋(그리드 표·QA 리포트)

## 1. 화면 구성 (정통 SaaS 어드민)

- **좌측 고정 사이드바**(288px) + **우측 메인**(상단 헤더 · KPI · 표/차트)
- 사이드바 메뉴 7개
  1. 대시보드 (KPI·최근 결제·전환 퍼널·최근 운영 로그)
  2. 결제·매출 관리
  3. 전체 보드·신고
  4. **축하 목적 관리** (`Occasion Manager`)
  5. CS·환불 문의
  6. 통계·내보내기
  7. 운영·감사 로그
- 모바일(≤960px): 햄버거 → **슬라이드 드로어**(ESC·바깥 탭 닫힘), ≤760px: 표 → 카드형
- 디자인: `clapo.css` 변수·글래스 카드·코랄 `#FF5A36`·세리프 타이틀 유지. 데이터 밀도가 높은 화면이라 사이드바는 불투명 화이트(가독성·스크롤 성능), 카드는 파스텔 글래스.

## 2. 로그인 게이트

- 아이디 + 비밀번호 + `[확인]` (Enter 제출 지원)
- 데모 계정: `admin` / `clapo2026` (관리자), `cs` / `cs2026` (CS 담당) — 화면의 데모 버튼으로 자동 입력
- 빈 값·오류 메시지 구분: `아이디를 입력해 주세요` / `비밀번호를 입력해 주세요` / `아이디 또는 비밀번호가 올바르지 않습니다`
- 세션은 `sessionStorage(clapo.admin.session)` — 새로고침 유지, 로그아웃 시 제거
- 로그인 성공·실패 모두 감사 로그에 기록(실패는 `unknown` 계정 + 시도 아이디)

## 3. 데이터 (로컬 리허설)

- 상단 고지: **로컬 리허설 모드 · Supabase/Paddle 연결 시 실시간 반영**
- 실제 보드: `localStorage['clapo.boards.v1']` (P1~P7 리허설 DB) 읽어 병합. 결제 완료 보드는 `paidAt`·`txnId`로 결제 내역에 합류
- 데모 데이터(결정론적 시드): 보드 46건(최근 14일), 결제 10건(실패 2·환불 1 포함), CS 9건, 차단 3건, 감사 로그 14건
- 운영 상태 저장: `localStorage['clapo.admin.v1']` — `payStatus`(환불 전환), `boardBlocks`, `tickets`, `audit`(최대 500건)
- 축하 목적: `localStorage['clapo_purposes_v1']` = `[{id, emoji, ko, en, active, order}]` (new.html 공유 키)

## 4. 축하 목적 관리

- 기본 9종: 🚀 승진/Promotion · 🌿 퇴사/Farewell · 🎂 생일/Birthday · 💐 감사/Thank You · 👋 신입 환영/Welcome · 💍 결혼/Wedding · 👶 출산/New Baby · 🎓 합격·졸업/Graduation · 🥂 기념일/Anniversary
- 추가(이모지·한국어명·영문명, 3개 입력 모두 X 버튼) / 수정 / 활성·비활성 토글 / 순서 위·아래 / 삭제(기본 9종은 삭제 잠금)
- 모든 변경 즉시 감사 로그 기록 + 엑셀 `목적관리` 시트 반영
- 보드 목록 제목은 `CLAPO.purposeOf()` 우선 사용 → 커스텀 목적(`purposeLabel`, `purposeLabelEn`)이 그대로 노출됨(예: `Noah · 결혼`, EN에서는 `Wedding`)

## 5. 결제·보드·CS·감사 로그

- **결제·매출**: `txn_...` Paddle 형태 주문번호, 결제일시, 플랜(단건 ₩4,900/$6.99 · 팀 ₩29,000/$24), 통화·금액, 수단(카카오페이·네이버페이·카드·Paddle), 상태(완료/환불완료/실패), 영수증 모달, 환불 모의 전환
- **보드·신고**: 보드ID·제목(목적 라벨)·주선자·참여자 수·플랜·상태(공개/차단)·생성일, 검색·플랜/상태 필터, 바로가기, 비공개 차단/해제
- **CS·환불**: `support@clapo.io` 모의 티켓 9건(환불·링크 분실·언어·기타), 상태 전환, 상세 모달에서 처리 메모(저장 시 로그)
- **운영·감사 로그**: 로그인 성공/실패·로그아웃·환불·보드 차단/해제·CS 상태/메모·엑셀 다운로드·영수증 열람·목적 추가/수정/토글/순서/삭제·데이터 초기화까지 시각·계정·대상·변경내용으로 즉시 적재, 검색/계정/행위 필터
- 목록은 20/25건 단위 "더 보기" 페이지네이션(46건 보드 등 대량 목록 대응)

## 6. 엑셀(.xlsx) — 순수 JS, 의존성 0

`clapo-xlsx.js`(ZIP Store + CRC32 + inlineStr). **7시트**:

| 시트 | 내용 |
|---|---|
| 요약 | 핵심 지표, 플랜별·통화별 요약, 최근 7일 추이 |
| 결제내역 | 주문번호·결제일시·플랜·통화·금액·수단·상태·보드ID·데이터출처 |
| 보드현황 | 보드ID·제목(목적 라벨)·주선자·참여자·플랜·상태·차단·생성일·언어 |
| CS문의 | 티켓ID·접수·유형·제목·상태·관련주문·메모 |
| 통계추이 | 14일 생성/선물공개/유료전환/매출 KRW·USD/KO·EN |
| 운영로그 | 시각·계정·권한·행위·대상·변경내용 |
| 목적관리 | 순서·이모지·한국어명·영문명·키·사용·기본 |

검증(openpyxl 3.1.5): 7시트 확인, `결제내역` 10행, `보드현황` 46행, `목적관리` 9행, 이모지·한글 정상.

## 7. QA 결과

### Chromium (Playwright 1.65 / Chromium 159)
| 뷰포트 | 검사 수 | 실패 |
|---|---|---|
| PC 1280×800 | 236 (3회 반복 동일) | 0 |
| 모바일 390×844 | 236 | 0 |
| 모바일 360×800 | 236 | 0 |
| **라이브 URL**(PC·390·360) | 236 | 0 |

검사 항목: 로그인 전/후·잘못된 ID/PW·빈 값, X 버튼(로그인·5개 검색창·CS 메모·목적 3개 입력) 노출/초기화/포커스 유지/패딩 56px·히트 40px·겹침 없음, 7개 메뉴 전환, 검색·필터 복귀, 환불→감사로그, 차단/해제→로그, CS 완료/메모→로그, 목적 추가/수정/토글/순서/삭제→로그·저장, xlsx 다운로드→로그, 14일 차트, EN 전환, 로그아웃, 가로 넘침 0px, 요소 겹침 0, 터치 40px, 콘솔/페이지 에러 0.

### WebKit (Playwright WebKit 2388)
이 실행 환경의 WebKit 렌더러가 **긴 데스크톱 세션에서 간헐 종료**(`TargetClosedError`)됩니다. 화면별로 짧은 세션을 새로 열어 구간 검증한 결과:

| 구간 | 결과 |
|---|---|
| CS·환불(데스크톱) | 통과 6/6 |
| 통계·엑셀(데스크톱) | 통과 5/5 (xlsx 다운로드 포함) |
| 모바일 390 셸(드로어·ESC·터치 40px) | 통과 5/5 |
| 모바일 390 결제(검색·X·환불→로그) | 통과 6/6 |
| 모바일 390 보드(검색·차단/해제→로그) | 통과 6/6 |
| 모바일 360 통계 | 통과 5/5 |
| 모바일 360 CS | 통과 6/6 |
| 데스크톱 로그인·결제·보드·목적·감사로그 | 세션 중 렌더러 종료로 미완료 |

- 같은 페이지·같은 코드가 어떤 구간에서는 6/6 통과, 다른 시점에는 6/6 종료로 **비결정적**이었고, 동일 환경의 기존 CLAPO 화면(index/board/manage)은 WebKit에서 항상 정상이었습니다.
- 원인 축소를 위해 표를 `<table>` → **CSS Grid 행**으로 교체(모바일 카드와 동일 페인트 경로)하고, 고정 사이드바의 `backdrop-filter`를 제거했습니다. 이 개선으로 모바일 WebKit 구간이 안정화되었습니다.
- **권고**: 실제 iPhone Safari에서 라이브 URL 1회 확인(로그인 → 각 메뉴 → 엑셀 다운로드). 이 샌드박스의 WebKit은 데스크톱 대형 화면에서 자체 불안정하여 완전 자동 검증이 불가했습니다.

## 8. 스크린샷

- `qa/clapo-admin-pc.png` (데스크톱 대시보드)
- `qa/clapo-admin-pc-payments.png` · `-boards.png` · `-purposes.png` · `-stats.png` · `-audit.png`
- `qa/clapo-admin-mobile.png` (390 대시보드) · `-mobile-drawer.png` · `-mobile-payments.png` · `-mobile-purposes.png`
- `qa/clapo-admin-login-pc.png`
- `qa/clapo-admin-webkit-m390-shell-dash.png` (WebKit 모바일 렌더)

## 9. QA 스크립트

- `qa/clapo-admin-qa.py` — 전 구간(엔진·뷰포트·재시도 옵션)
- `qa/clapo-admin-webkit-seg.py` — WebKit 구간별 검증
- `qa/clapo-admin-shots2.py` — 스크린샷
- 결과 원시: `qa/clapo-admin-qa.json`, `qa/clapo-admin-webkit-segments.json`
