# CLAPO (클라포) — P1~P7 1차 풀 기능 프론트엔드

하나의 링크로 축하 메시지·사진·10초 음성을 모아, 영상 같은 리빌로 선물하는 웹 서비스의 1차 구현입니다.
정적 호스팅(Cloudflare Pages / GitHub Pages)에서 그대로 동작하며, 추후 `clapo.io` 독립 저장소로 폴더째 분리할 수 있는 자기완결형 구조입니다.

## 화면 지도

| 화면 | 파일 | 접근 |
|---|---|---|
| P1 메인 랜딩 | `index.html` | `/clapo/` |
| P2 보드 생성 | `new.html` | `/clapo/new.html` |
| P3 참여자 보드 | `board.html?b={share_token}` | 참여 링크 |
| P4 카드 작성 | P3 위 모달 | `#btn-add` / `#tile-add` |
| P5 포장·결제 | P3 위 모달 | 주선자 `#btn-pack` |
| P6 받는 사람 리빌 | `reveal.html?v={share_token}` | 리빌 링크 (인쇄: `&print=1`) |
| P7 주선자 관리 | `manage.html?m={secret_token}` | 관리자 시크릿 링크 |
| 법적 문서 | `legal.html?d=terms\|privacy\|refund` | 푸터 · P1 모달 |

데모 보드(샘플 4장, 즉시 체험): `/clapo/board.html?b=demoPromo2026` · 관리 `/clapo/manage.html?m=demoSecret2026`

## 구조

```
clapo/
  index.html new.html board.html reveal.html manage.html legal.html
  assets/
    clapo.css        디자인 시스템(확정 시안: 샴페인 피치·블러쉬·아이스 블루, 코랄 #FF5A36)
    clapo-i18n.js    KO/EN 사전 + 실시간 전환(data-i18n) + 통화 표기
    clapo-store.js   백엔드 추상화: localStorage/IndexedDB 리허설 DB ↔ Supabase 서버 모드
    clapo-common.js  토스트·모달·확인창·복사/공유·오류 화면
    clapo-legal.js   이용약관·개인정보처리방침·환불정책(KO/EN)
    demo/            데모 사진·음성·BGM (시안 목업에서 크롭)
```

## 저장 방식 (리허설 모드)

- 보드·카드 메타데이터: `localStorage` (`clapo.boards.v1`)
- 사진·음성: **IndexedDB Blob** (`clapo.media.v1`), 카드에는 `idb:<id>` 참조만 저장
  - localStorage 5MB 한도와 큰 data URL 렌더링 문제를 피합니다.
  - IndexedDB를 쓸 수 없는 환경(일부 사생활 보호 모드)에서는 220KB 이하 파일만 data URL로 폴백합니다.
- 결제: P5의 **테스트 결제**(카카오페이/네이버페이/카드 버튼)는 결제 리허설로, 즉시 `plan=single|team`, `status=packed` 로 전환하고 P6로 이동합니다. 실제 서비스에서는 Paddle Checkout → 웹훅만 상태를 바꿉니다.

## 서버 모드 전환 (Supabase + Paddle)

`assets/clapo-store.js` 상단 `CONFIG`만 채우면 동일한 API로 서버 모드가 됩니다.

```js
CONFIG.mode = 'supabase';
CONFIG.supabase = { url: 'https://xxxx.supabase.co', anonKey: '<anon key>' }; // service_role 금지
CONFIG.paddle = { clientToken: '...', priceIdSingle: 'pri_...', priceIdTeam: 'pri_...' };
```

필요한 서버 계약(RPC): `create_board`, `get_board`, `get_board_for_organizer`, `create_card`,
`set_card_hidden`, `delete_card`, `set_board_theme`, `delete_board`, `sign_media_upload`, `mark_revealed`, `publish_free`.
`plan`·`paid_at` 은 **Paddle 웹훅(Edge Function `/paddle-webhook`)** 만 갱신합니다. 스키마는 `solo-board-service/spec.md` 2-5절 참고.

## 보안·프라이버시

- 전 화면 `noindex, nofollow` (공유 미리보기만 허용)
- 회원가입·연락처·카드정보 수집 없음, 표시 이름만 저장
- 관리자 권한은 추측 불가 토큰(현재 22~26자)으로만 부여
- 보관: 무료 90일 / 유료 1년, 보드 삭제 시 카드·사진·음성 즉시 파기

## QA

- `qa/clapo-qa-report.md` — 검증 결과 요약
- `qa/clapo-qa-chromium.json`, `qa/clapo-qa-webkit-smoke.json` — 원시 결과
- `qa/clapo-app-*.png` — PC/모바일 화면 캡처
