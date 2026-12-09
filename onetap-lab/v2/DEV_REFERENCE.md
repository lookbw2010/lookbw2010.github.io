# 반반(BANBAN) V2 — 개발팀 기술 스펙

> 대상: 사내 개발팀 · 목적: `banban.co.kr` 실서버 이관
> 전제: 프런트·어드민은 서버 없는 정적 HTML/CSS/JS로 완성되어 있습니다. 상용에서는 **회사 기존 서버·DB**에 얹고, 화면·기능은 그대로 두고 **저장소 어댑터·인증·도메인 주소만** 바꿉니다.
> 착수 순서(5단계)는 [`DEV_HANDOFF.md`](./DEV_HANDOFF.md).

## 1. 디렉터리 구조

```
onetap-lab/v2/                    ← 이 폴더가 도메인 루트(banban.co.kr/)
├─ index.html          프런트: 플레이 목록·스페셜 쇼케이스·소개/정책 모달·배너·팝업
├─ admin.html          어드민: 로그인 게이트 + 7탭
├─ terms.html · privacy.html · faq.html · setup.html
├─ sitemap.xml · robots.txt
├─ assets/
│  ├─ banban-supabase.js   저장소 어댑터 — 상용에서는 이 파일만 교체
│  ├─ banban-app-core.js   프런트 렌더·추적·공유·배너/팝업·해시 모달
│  ├─ banban-admin.js      어드민 전체 동작(인증·플레이·ZIP·통계·약관·배너)
│  ├─ banban-data.js       기본 플레이 17종(공개 13 + 스페셜 4 비공개)·카테고리·promo 기본값
│  ├─ banban-app.js/.css   플레이 13종 공통: 푸터·'플레이 방법' 시트·공유·광고 숨김
│  ├─ app-height.js        --app-h(고정 뷰포트 높이) — 스크롤 중 카드 크기 변화 방지
│  ├─ banban-art.css       카드 기본 일러스트(.art-*) — 어드민 기본 그림 미리보기와 공용
│  ├─ banban-contact.js    문의 팝업(주소·내용 복사, 메일 앱은 선택 시에만) — 저장 0
│  ├─ banban-legal-page.js · banban-legal-defaults.js   약관/방침/FAQ 렌더러·기본 본문
│  ├─ banban-xlsx.js       의존성 0 엑셀 생성기(통계 8시트)
│  ├─ banban-app-files.js  apps/ 파일 목록(빌드 산출물, [ZIP] 버튼용)
│  ├─ art/ · thumbs/       카드 아트 · OG 썸네일(1200×630 이상 권장)
├─ apps/               13개 플레이 — 각 폴더가 독립 앱
│  big-number · big-word · birthday-domino · orbit-story · same-picture ·
│  spin-flip · spiral-mind · spot-difference · star-letter · tax-refund-1min ·
│  typopop · wedding-invite · zoom-letter
└─ scripts/gen-app-files.py   apps/ 파일 목록 재생성(파일 추가·삭제 시 필수)
```

### 1.1 정적 플레이 / 패키지 플레이

| 구분 | 무엇 | 상용에서 |
|---|---|---|
| 정적 플레이 13종 | 리포지터리의 `apps/{slug}/` 폴더. 파일을 그대로 서빙 | 그대로 배치. `[ZIP]`은 `banban-app-files.js` 목록으로 서버에서 묶어 내려줌 |
| 패키지 플레이 | 어드민 `[+ 새 플레이]`에서 ZIP으로 등록 | `banban-plays/{slug}/` 전체를 서빙(하위 `vendor/…` 포함). 순서·통계는 `slug` 기준 |

- **ZIP 검증 규칙(신규 등록·기존 교체 공통)**: `manifest.json` + `index.html` 필수 · `../`·절대경로 차단 · 공통 최상위 폴더 1단계만 벗기고 하위 경로 유지 · 20MB 이하.
- **중복 slug 처리**: [확인] 기존 카드의 순서·고정·제목·설명은 두고 파일만 교체 / [취소] 저장하지 않고 "주소명을 바꾸면 새 플레이로 등록" 안내.
- **프로토타입 한계 1가지**: 패키지 플레이는 `index.html` 문자열만 blob으로 열어 하위 파일 요청에 응답하지 않습니다. 상용에서 폴더 전체를 서빙하면 해결되므로 별도 작업 없음.

### 1.2 각 플레이 폴더에 공통으로 들어간 것

- 고유 `<title>`·`description`·`canonical`·OG/Twitter 태그, 하단 `플레이 방법` + 푸터(방침·약관)
- `?mode=pumss`·`?ref=`·`utm_source=pumss` 유입이면 광고 슬롯 자동 숨김
- `반반 홈` 링크, `이 플레이 공유` 버튼, 문의 팝업(`banban-contact.js`) — 서버·기기 저장 없음
- 전체 화면형 5종(도미노·겉과 속·고민 블랙홀·별빛·무한 줌인)은 오른쪽 `? 플레이 방법` 탭 → 하단 안내 시트. 일반형 7종은 스크롤로 같은 푸터. 청첩장은 반반 푸터 없음

## 2. 도메인 · OG · 캐시

공유·캘린더 링크는 `location.href`가 아니라 **스크립트 위치로 계산한 사이트 루트**를 씁니다(도메인이 바뀌어도 코드 수정 없음).

```js
var SELF = document.currentScript;                     // …/assets/banban-app.js
var base = new URL('../', SELF.src);                   // 사이트 루트
var origin = window.BANBAN_SITE_ORIGIN || base.origin; // 도메인
var ROOT = origin + base.pathname;                     // https://banban.co.kr/
```

도메인을 코드로 고정하려면 두 스크립트보다 먼저 `window.BANBAN_SITE_ORIGIN = 'https://banban.co.kr';` 한 줄.

| 항목 | 지금 값 | 상용 |
|---|---|---|
| 공유 링크 | 스크립트 경로 기준 자동 계산 | 그대로(수정 불필요) |
| `canonical`·`og:url`·`og:image` | 시연 도메인 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` | `https://banban.co.kr/`로 일괄 치환 |
| `sitemap.xml`·`robots.txt` | 이미 `banban.co.kr` 기준 | 그대로 |

**치환 대상 17개 HTML** — `index.html` · `terms.html` · `privacy.html` · `faq.html` + `apps/{big-number, big-word, birthday-domino, orbit-story, same-picture, spin-flip, spiral-mind, spot-difference, star-letter, tax-refund-1min, typopop, wedding-invite, zoom-letter}/index.html`
치환 뒤 **카카오디벨로퍼스 `도구 → 공유 디버거`** 에서 새 주소를 1회 조회해 미리보기 캐시를 갱신합니다(네이버·페이스북도 각각 캐시 갱신 도구 있음).

**캐시 버스팅** — 모든 `<script src>`·`<link href>` 뒤에 `?v=` 값이 붙어 있습니다(현재 `20261204f`~`20261209e` 혼재). 자산을 고치면 그 참조의 값을 올리세요. `_headers`에서 `/assets/*`에 `immutable`을 걸면 값이 같을 때 브라우저가 옛 파일을 계속 씁니다 — 어드민이 `오프라인`으로 뜨던 원인이 이것이었습니다.

## 3. 어드민 인증 · 권한(RBAC)

프로토타입은 **클라이언트 검사**입니다. `assets/banban-admin.js`의 역할 정의에서 **데모 계정 3종을 삭제**하고 서버 인증으로 교체해야 합니다.

```js
// assets/banban-admin.js — 삭제 대상 (ids 두 번째 값은 이메일 로그인용)
super_admin: { ids: ['admin', 'ops@banban.co.kr'],      pw: 'ncl2026',     tabs: ['plays','special','stats','legal','promo','admins','settings'] }
editor:      { ids: ['editor', 'editor@banban.co.kr'],  pw: 'editor2026',  tabs: ['plays','special','stats','legal','promo'] }
viewer:      { ids: ['partner', 'partner@banban.co.kr'], pw: 'partner2026', tabs: ['stats'] }
```

| 역할 | 진입 탭 | 제한 |
|---|---|---|
| `super_admin` | 플레이 · 스페셜 · 통계 · 약관/FAQ · 배너·팝업 · 관리자 계정 · 설정 | 없음 |
| `editor` | 플레이 · 스페셜 · 통계 · 약관/FAQ · 배너·팝업 · 관리자 계정(잠금) | 설정 탭 숨김, **스페셜 상단 고정 불가**, 계정 관리 잠금 |
| `viewer` | 실시간 통계 | 편집·업로드·토글 전부 숨김, 본인 `?ref=` 성과만 |

| 기능 | super_admin | editor | viewer |
|---|---|---|---|
| 플레이 메타 수정 · 공개 ON/OFF · 순서 | ✅ | ✅ | ✕ |
| 상단 고정 — 일반 | ✅ | ✅ | ✕ |
| 상단 고정 — **스페셜** | ✅ | ✕ | ✕ |
| ZIP 등록 · 교체 · 내려받기 | ✅ | ✅ | ✕ |
| 통계 조회 · 엑셀(.xlsx) 다운로드 | ✅ | ✅ | ✅ |
| 통계 초기화 | ✅ | ✅ | ✕ |
| 배너·팝업 등록·수정·삭제·노출 | ✅ | ✅ | ✕ |
| 관리자 계정 초대·정지·삭제 | ✅ | ✕ | ✕ |
| 데이터 내보내기 / 초기화 | ✅ / ✅ | 가져오기만 / ✕ | ✕ |

**서버 인증(권장)** — Cloudflare Access(사내 메일 OTP·SSO) 또는 Supabase Auth. 어느 쪽이든 **`/api/admin/*`는 서버가 role을 검증**하고, 프런트는 `/api/me`가 준 role로 UI만 보조적으로 숨깁니다.

```js
// Worker 예: Access JWT 검증 → KV의 역할 조회
const { payload } = await jwtVerify(req.headers.get('Cf-Access-Jwt-Assertion'), JWKS, { audience: AUD });
const role = await KV.get(`role:${payload.email}`) || 'viewer';   // 기본 최소 권한
```

- 클라이언트 코드에 비밀번호·서비스 키 하드코딩 금지, 요청 본문의 role 파라미터 무시
- 세션 15분~8h, 역할 변경·퇴사 시 즉시 revoke / 로그인 실패 5회·10분 잠금, `/api/admin/*` 분당 60회
- 감사 로그 `{actor, role, action, target, before, after, ts}` 최소 1년 보관
- 관리자 초대는 `pending` → 첫 로그인에서 `active`

## 4. 상용 API 명세

Base `https://banban.co.kr/api` · 어드민 인증은 Access JWT 또는 `Authorization: Bearer <token>`

| 메서드 · 경로 | 권한 | 하는 일 |
|---|---|---|
| `GET /api/plays` | 공개 | 공개 플레이 목록(`?all=1`은 어드민). `cat==='special'` 중 `published && pinned`만 상단 쇼케이스 |
| `PUT /api/plays` | editor+ | `slug` 기준 upsert(부분 수정). **스페셜 `pinned` 변경은 super만(403)** |
| `PUT /api/plays/order` | editor+ | `{order:[slug…]}` 배열 순서대로 `order=index+1` 일괄 저장, 실패 시 전체 롤백 |
| `POST /api/admin/plays` | editor+ | 신규 등록 (`multipart`: `file`(zip), `slug`, `title`, `description`, `category`, `published`) |
| `PATCH /api/admin/plays/{slug}` | editor+ | 제목·설명·카테고리·실행 URL·공개 여부 등 메타 수정 |
| `POST /api/admin/upload` | editor+ | 배너·팝업 이미지 업로드 → R2/S3 URL만 저장 |
| `GET /api/admin/plays/{slug}/zip` | editor+ | 원본 ZIP 스트리밍(`{slug}.zip`). 원본 없으면 `404 {code:"NO_SOURCE"}` — 빈 ZIP 금지 |
| `POST /api/admin/plays/{slug}/zip` | editor+ | 실행 파일 교체(`file`). 이전 버전 `prev/{ts}.zip` 1개 보관, `order`·`pinned`·통계 유지, 감사 로그 |
| `GET /api/promo` | 공개 | `{ribbons:[], popups:[]}` — 프런트가 기간·순서 규칙으로 1개 선택 |
| `POST /api/promo/ribbons` · `/popups` | editor+ | 등록 → `{id}`. `order`는 서버가 맨 뒤로 채번 |
| `PATCH /api/promo/ribbons/{id}` · `/popups/{id}` | editor+ | 부분 수정(노출·기간·순서). `on:true`로 켤 때 제목 또는 이미지 검증 |
| `DELETE /api/promo/ribbons/{id}` · `/popups/{id}` | editor+ | 삭제 + 감사 로그 |
| `PUT /api/promo/order` | editor+ | `{kind, ids:[…]}` ▲▼ 결과 일괄 저장(항목별 `order` 1..n 정규화) |
| `POST /api/track` | 공개 | 이벤트 배치. `vid`는 1년 만료 익명 ID, IP 원본 저장 금지, 봇 필터·분당 60건 |
| `GET /api/legal` · `PUT /api/legal` | 공개 / editor+ | 약관·방침·FAQ 본문 조회·저장(저장 기록 10회) |
| `GET /api/admin/stats` | viewer+ | `?from&to&group&ref=` — viewer는 본인 `ref`로 서버가 강제 |
| `GET · POST · PATCH · DELETE /api/admin/users` | super | 관리자 목록·초대·역할/상태 변경·권한 회수(감사 로그 필수) |

`PUT /api/plays/order` 응답은 `{ok:true, count:N}`, 실패 시 부분 반영 없이 롤백. `GET /api/plays`는 `Cache-Control: public, max-age=60, stale-while-revalidate=300`.

### 4.1 저장 JSON 스키마

```jsonc
// store:v2 — 프런트·어드민이 함께 읽는 단일 문서
{ "version": 3, "brand": "반반 BANBAN", "updatedAt": 1765000000000,
  "plays": [ { "slug": "big-number", "title": "큰 수를 찾아라", "sub": "1분 두뇌 게임",
      "cat": "game",                       // categories[].key
      "desc": "카드/메타 설명", "tags": [["두뇌","t-peach"]], "cap": "카드 캡션",
      "thumb": "assets/thumbs/big-number.jpg",
      "url": "apps/big-number/",           // 실행 주소(필수) — 외부 https:// 도 가능
      "published": true, "pinned": false, "order": 1,
      "showCount": false,                  // 스페셜 카드 '반했어요' 숫자 노출(스페셜만)
      "license": { "partner": "…", "status": "proposal", "expires": "2027-06-30" } } ],
  "categories": [ { "key": "game", "label": "게임" }, { "key": "letter", "label": "편지·치유" },
                  { "key": "life", "label": "생활·유틸" }, { "key": "special", "label": "스페셜" } ],
  "promo": { "version": 2, "ribbons": [], "popups": [] },
  "counters": { "on": true } }             // '반했어요' 숫자 노출 스위치(기본 ON)
```

```jsonc
// promo 항목 — ribbons / popups 공통 (배너만 bg·color 추가)
{ "id": "rb_lq3k8x2a", "on": false, "title": "…", "body": "…",
  "image": "https://…", "link": "https://…", "target": "_self",
  "from": "2026-12-08", "to": "2026-12-31", "order": 1, "updatedAt": 1765000000000 }
// 노출: on && (title 또는 image) && 오늘 ∈ [from,to] → order가 가장 작은 1개
// 닫기: ✕·배경·ESC는 그 세션, [오늘 그만 보기]는 그날 하루(localStorage banban_popup_hide_{id})
```

```jsonc
// legal:v1
{ "version": 1, "updatedAt": 1765000000000,
  "docs": { "terms": {"text":"…","html":"…","updatedAt":…}, "privacy": {…}, "faq": {…} },
  "history": [ /* 최근 10개 저장본 */ ] }

// counts:v2 — '반했어요' 누적
{ "v": 2, "by": { "typopop": 12, "big-number": 4 }, "total": 16 }

// history:v1 — 플레이·배너 스냅샷(최근 10개)
{ "items": [ … ], "updatedAt": 1765000000000 }
```

- 카테고리 키 `b2b`는 구버전 값입니다. 로드 시 `special`로 자동 마이그레이션되므로 새 데이터에 쓰지 마세요.
- `special` 카테고리는 삭제 불가(이름만 수정). 사용 중인 카테고리를 지우면 그 플레이를 첫 카테고리로 옮깁니다.
- 통계 이벤트: `{t:"view|play_click|app_view|share|filter|special_click", ts, vid, src:"google|naver|kakao|pumss|ref:담당자ID|direct", slug, path, ref}`

### 4.2 어댑터 교체 포인트

`assets/banban-supabase.js`가 `window.BANBAN_SB`를 노출합니다. 화면 코드가 쓰는 것은 아래 4개뿐입니다.

| 멤버 | 지금(프로토타입) | 상용 |
|---|---|---|
| `pull(key)` | `banban_kv`에서 `{key, value, updated_at}` 한 행 GET | 같은 모양으로 `GET /api/store/{key}` |
| `push(key, value)` | upsert | `PUT /api/store/{key}` |
| `subscribe(key, cb)` | 12초 폴링 + Realtime 구독 | SSE·WebSocket 또는 폴링 유지 |
| `status()` | `{mode, note}` — `mode`는 `cloud` 또는 `local` | 서버 연결 상태 |
| 키 | `store:v2` · `legal:v1` · `history:v1` · `counts:v2` | 키 이름 그대로 유지(마이그레이션 불필요) |

- 호출 지점: `banban-app-core.js`(프런트 로드·구독), `banban-admin.js`(저장·백업·연결 테스트).
- 연결 실패 시 localStorage 폴백은 유지하세요(오프라인에서도 화면이 뜨는 근거). 어댑터만 바꾸면 화면 코드는 손대지 않습니다.
- 어댑터는 Supabase REST에 `apikey` 헤더 하나만 보냅니다(`sb_publishable_…` 키는 JWT가 아니라 `Authorization: Bearer`를 붙이면 401). 상용 API도 같은 방식으로 토큰을 분리하세요.

## 5. 모바일 · 프라이버시 구현 규격

### 5.1 청첩장 링크 `#c=` — 서버 저장 없음

`https://banban.co.kr/apps/wedding-invite/#c={base64url(JSON)}`

| 키 | 의미 | 키 | 의미 |
|---|---|---|---|
| `g` / `b` | 신랑 / 신부 이름 | `d` / `t` | 예식 날짜 `YYYY-MM-DD` / 시간 `HH:MM` |
| `v` / `h` | 예식장 / 홀 | `a` | 주소 |
| `m` | 모시는 글 | `r` / `ac` | RSVP · 계좌 안내 노출 0/1 |
| `gb`·`gn` / `bb`·`bn` | 신랑측 / 신부측 은행·계좌 | `ps` | 일러스트 프리셋 `garden`·`sunset`·`night` |

- 업로드 사진은 URL에 담지 않습니다(canvas로 최대 1100px·JPEG 0.82 축소 후 localStorage에만). 링크를 받은 사람에게는 선택한 일러스트가 보입니다.
- 짧은 주소가 필요하면 **7일 후 자동 만료되는 익명 캐시**(`/w/{6자리}`)를 별도 선택지로 두고, 참석 여부·연락처는 저장하지 않습니다.

### 5.2 RSVP Zero-Data

입력(성함·측·참석/불참·인원·식사·주차·한마디) → **`[문자로 보내기]`**(`sms:` 본문 프리필) 또는 **`[카톡용 메시지 복사]`** 로 하객 폰에서만 전달합니다. 서버·DB·localStorage 저장 **0바이트**, 알림톡 가입·연동 없음. 방명록도 하객 기기 localStorage에만 저장됩니다.

### 5.3 iOS WebKit — 날짜·시간은 1열

- 공통: `input[type=date|time|datetime-local|month]{ min-width:0; max-width:100%; box-sizing:border-box }` (`assets/banban-app.css`)
- 480px 이하: `.bd-row.bd-row-date{ grid-template-columns:1fr }` — 세로 1열(390px에서 칸 폭 326px). PC(1440)는 2열(177.5px) 유지
- 새 입력칸을 2열 그리드에 넣지 마세요. 어드민 폼(`.grid2 > *`)도 같은 이유로 `min-width:0`, 900px 이하 1열

### 5.4 `← 반반` 복귀 동선

- 플레이 상단 헤더 왼쪽 `.bb-home`(typopop·birthday-domino·star-letter·spin-flip), 기존 5종은 `← 반반 홈으로`, 고민 블랙홀은 `☰` 메뉴의 `반반 홈으로`
- 하단 `플레이 방법` 시트 좌상단 고정 링크(공통, 시트를 열었을 때만)
- 청첩장: 만들기 화면 상단 pill · 완성 화면 하단 컨트롤. **하객 `#c=` 화면에는 표시하지 않음**(순수 청첩장 화면 유지)

### 5.5 스페셜 카드 '반했어요' 토글

- 어드민 플레이 모달 `#fShowCount` 체크박스(카테고리 `special`일 때만 노출, 기본 미체크) → `play.showCount`
- 프런트: `countersOn() && p.showCount === true && n > 0`일 때만 카드에 `♥ N번 반했어요`. 히어로 누적은 일반(비스페셜) 플레이만 합산
- 어드민 `counters.on`을 끄면 상단·카드 두 곳 모두 숨김(집계는 계속 쌓임)

### 5.6 PC 팝업 · 공유

- PC 카드 클릭 → **460×820**(화면 높이에 따라 560~820) 독립 팝업. 차단되면 토스트 + 바로 열기 링크
- 팝업 안 `반반 홈`·약관·방침·FAQ는 **부모 창을 이동·포커스한 뒤 팝업 닫기**(Edge에서 또 팝업이 생기지 않게). 부모 접근 불가면 일반 새 탭
- 공유: PC는 클립보드 복사, 모바일은 `navigator.share`(취소 시 복사 폴백). **PC에서 OS 공유 창을 띄우지 않습니다**

### 5.7 플레이 코드를 고칠 때 (공통)

- 문서 스크롤 페이지의 높이는 `height:var(--app-h, 100vh)`. `dvh`·`vh`로 카드·무대를 잡으면 iOS 툴바가 접힐 때 크기가 변합니다. 화면 높이 분기는 `@media (max-height)` 대신 `html.h-lt700`·`h-lt720`·`h-lt740`·`h-ge900`
- `body{overflow-x:hidden}` 금지 → `overflow-x:clip`. 페이지 잠금은 `html`에만(=`body`에 `overflow:hidden`을 걸면 휠이 죽음)
- 모달 잠금은 "열린 id 목록" 방식(`BANBAN_SCROLL.lock/unlock`). 열 때 +1·닫을 때 -1 카운터 금지
- 화면 전환 뒤 `scrollY=0` 보정(rAF 1회 더)
