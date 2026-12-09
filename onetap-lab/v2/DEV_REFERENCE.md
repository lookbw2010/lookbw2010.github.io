# 반반(BANBAN) V2 — 개발팀 전달 문서

> 대상: 사내 개발팀 · 목적: `banban.co.kr` 도메인 + Cloudflare Pages + KV/Supabase 위에 그대로 얹기
> 현재 상태: **프론트·어드민 실동작 프로토타입** (정적 HTML/CSS/JS, 서버 없음, localStorage + BroadcastChannel 동기화)
> 최종 갱신: 2026-12-08

---

## 1. 지금 무엇이 동작하나

| 영역 | 프로토타입 구현 | 운영 전환 시 |
|---|---|---|
| 플레이 목록 | `localStorage['banban_v2_store']` + **Supabase `banban_kv('store:v2')`** (실패 시 로컬 폴백) | `GET /api/plays` (회사 DB) |
| 공개/고정/카테고리/제목 수정 | 어드민에서 자동 저장 + `BroadcastChannel`로 열린 프론트 즉시 반영 | `PUT /api/plays` + 선택적 WebSocket/SSE |
| **노출 순서 조정** | 어드민 행의 `▲/▼` 또는 순서 번호 입력 → 즉시 저장·반영 | `PUT /api/plays/order` (배열 순서 일괄 저장) |
| **스페셜(SPECIAL) 컬렉션** | 카테고리 `special`, 골드 **2px 테두리**(#C9A154) + 크림 배경, 썸네일 아래 `✦ SPECIAL` 배지(일반 카드와 윗선 동일). 어드민 '반했어요' 카운터 표시를 켠 플레이만 같은 줄에 `♥ N번 반했어요` 노출 | 동일 필드(`showCount`) |
| 새 플레이 등록 | **[+ 새 플레이] 모달**(제목·슬러그·설명·카테고리·카드색·**실행 URL 필수**) · 행마다 URL 수정·삭제 · ZIP 업로드 | `POST /api/admin/upload` → R2/S3 저장 |
| 통계 | `localStorage['banban_v2_stats']`에 이벤트 적재, 어드민 대시보드 집계 | `POST /api/track` → KV/ClickHouse/Supabase |
| **어드민 로그인·권한(RBAC)** | **아이디 + 비밀번호** → 역할 매칭, `sessionStorage` 유지, 역할별 탭/버튼 제어 | Cloudflare Access(Zero Trust) 또는 Supabase Auth + 서버 role 검증 |
| **관리자 계정 관리** | `localStorage['banban_v2_admins']` 목록 · 초대 모달 · 정지/삭제 | `GET/POST/PATCH/DELETE /api/admin/users` |
| **배너·팝업 다중 목록** | `store.promo.ribbons[]`·`popups[]` (기본 빈 목록) — 여러 개 등록, 기간·순서·노출 ON/OFF, 이미지 파일/URL | `GET /api/promo` → `{ribbons:[], popups:[]}` (CDN 캐시 60s) |
| **약관·개인정보·FAQ** | 어드민 `[약관·FAQ 관리]` → `banban_kv('legal:v1')` + localStorage → `terms.html`·`privacy.html`·`faq.html`·모달 | `GET/PUT /api/legal` |
| **변경 스냅샷·롤백** | `banban_v2_snapshots` + `banban_kv('history:v1')` 최근 10개 | `GET /api/history` |
| **비공개 미리보기** | `?preview=1` / `?preview={slug}` / 실행주소 `?preview=1` + 상단 안내 바 (통계 제외) | 동일 |
| **모바일 청첩장 빌더** | 브라우저 안에서 제작 → `#c=` 링크로 공유 (서버 0) | 그대로 유지 (서버 저장 불필요) |
| **문의** | `assets/banban-contact.js` 팝업(주소·내용 복사 / 메일 앱은 선택 시에만) — 서버 0바이트 | `POST /api/contact` 를 둘 경우 목적·보유기간을 방침에 추가 |
| **플레이 방법 안내** | 청첩장 제외 12개 모두 열람 — 전체 화면형 5개는 오른쪽 `? 플레이 방법` 탭→`#bbFoot` 시트, 일반형 7개는 하단 스크롤 | 동일 |

**한계(화면에도 표기됨)**: 같은 브라우저에서는 즉시, 다른 기기에서는 Supabase(12초 폴링 + 실시간 구독)로 반영됩니다. Supabase 테이블이 없거나 오프라인이면 이 기기 저장소로만 동작합니다. **Supabase 요청은 `apikey` 헤더로만 보냅니다** — `sb_publishable_...` 키는 JWT가 아니므로 `Authorization: Bearer` 를 붙이면 연결이 거부됩니다. 어드민 비밀번호 게이트도 프로토타입 수준(클라이언트 검사)이므로 **운영에서는 반드시 서버 인증으로 교체**해야 합니다(6장).

---

## 2. 디렉터리 구조

```
onetap-lab/v2/
├─ index.html                 # 프론트(플레이 목록·스페셜 쇼케이스·소개·정책 모달·배너/팝업 슬롯)
├─ admin.html                 # 어드민(로그인 게이트 · 플레이[+새 플레이 모달] · 스페셜 · 통계 · 배너·팝업 · 관리자 계정 · 설정)
├─ sitemap.xml                # 13개 플레이 + 루트
├─ robots.txt                 # admin·assets 제외
├─ DEV_HANDOFF.md             # 이 문서
├─ assets/
│  ├─ banban-site.css         # 프론트 기본 디자인 시스템(크림/잉크/코랄)
│  ├─ banban-v2.css           # 쇼케이스·공유·토스트·스페셜 골드·배너/팝업 추가 스타일
│  ├─ banban-data.js          # 기본 플레이 17종(공개 13 + 스페셜 4 비공개) + promo 슬롯 기본값
│  ├─ banban-app-core.js      # 프론트 렌더링·추적·팝업·공유·배너/팝업·실시간 동기화
│  ├─ banban-contact.js       # 문의 팝업(주소 복사·내용 복사·메일 앱 열기) — 서버 저장 0바이트
│  ├─ banban-app.css          # 13개 플레이 공통 안내 푸터·플레이 방법 탭/시트·광고 슬롯·공통 토스트
│  ├─ banban-app.js           # 공통 푸터 시트·‘? 플레이 방법’ 탭·광고 숨김·공유·팝업 링크 분기·플레이 열림 기록
│  ├─ banban-art.css          # 카드 기본 일러스트(.art-*) — 어드민 기본 그림 미리보기와 공용
│  ├─ banban-admin.js         # 어드민 전체 동작(로그인·플레이·ZIP 등록/교체·스페셜·통계·약관·배너·설정)
│  ├─ banban-xlsx.js          # 의존성 0개 엑셀(.xlsx) 생성기 — OOXML + Store-ZIP + CRC32 (통계 8시트 보고서)
│  ├─ banban-supabase.js      # Supabase KV 어댑터(apikey 헤더만 사용) + localStorage 폴백
│  ├─ banban-legal-page.js    # 약관/개인정보/FAQ 페이지 렌더러(문의 팝업 연결 포함)
│  ├─ art/                    # 카드·스페셜 시안 이미지
│  └─ thumbs/                 # OG 이미지용 썸네일
└─ apps/
   ├─ big-number/ … wedding-invite/   # 13개 플레이 (각 폴더 = 단일 도메인 경로)
```

### 2.1 각 플레이 폴더에 주입된 것
- 고유 `<title>` · `<meta name="description">` · canonical · OG/Twitter 태그 · 파비콘
- 하단 `플레이 방법(300~500자) + 활용 팁 + 미니 FAQ + 푸터(개인정보처리방침·이용약관)`
- `?mode=pumss` 또는 `?ref=`/`utm_source=pumss`일 때 **광고 슬롯 자동 숨김** (`assets/banban-app.js`)
- 반반 홈(`../../index.html`) 링크, `이 플레이 공유` 버튼
- **플레이 방법 입구**: 전체 화면형 앱(푸터가 화면 밖)은 오른쪽 `? 플레이 방법` 탭 → 하단 `#bbFoot`(플레이 방법·자주 묻는 질문·반반 홈) 안내 시트. 일반 앱은 하단 스크롤로 같은 푸터. 청첩장은 반반 푸터를 넣지 않음
  - 탭 노출 판단: `data-bb-sheet="1"` 이거나, 푸터가 `display:none` 이거나, 문서가 스크롤되지 않아 푸터에 닿지 않을 때만 표시(`banban-app.js` `needTab()`)
- 하단 푸터의 `문의하기` 와 `mailto:` 링크는 **문의 팝업**(`assets/banban-contact.js`)으로 대체 — 주소 복사 + 제목·내용 작성 + `[내용 복사하기]` / `[메일 앱으로 열기]`, 서버·기기 저장 없음

---

## 3. 도메인을 붙이면 주소가 자동으로 바뀌는 원리

공유·캘린더·지도 링크는 **`location.href`가 아니라 스크립트 위치로 계산한 사이트 루트**를 기준으로 만듭니다.

```js
// assets/banban-app-core.js · assets/banban-app.js 공통
var SELF = document.currentScript;                       // …/assets/banban-app.js
var base = new URL('../', SELF.src);                     // …/  ← 사이트 루트
var origin = window.BANBAN_SITE_ORIGIN || base.origin;   // 도메인 (기본: 지금 접속한 origin)
var ROOT = origin + base.pathname;                       // 예: https://banban.co.kr/
function siteUrl(rel){ return new URL(rel, ROOT).href; }
```

| 배포 위치 | 계산되는 루트 | 공유되는 주소 |
|---|---|---|
| 지금 (정적 호스팅) | `https://<host>/onetap-lab/v2/` | `…/onetap-lab/v2/apps/big-number/` |
| 도메인 연결 후 | `https://banban.co.kr/` | `https://banban.co.kr/apps/big-number/` |

- **코드 수정 없이 자동 반영**됩니다. 저장소 경로가 `/onetap-lab/v2/`든 `/`든 스크립트가 자기 위치를 읽어 루트를 구하기 때문입니다.
- 도메인을 코드로 고정하고 싶으면 `banban-app.js`보다 먼저 한 줄:
  `window.BANBAN_SITE_ORIGIN = 'https://banban.co.kr';`
- 예외: `<link rel="canonical">`, `og:url`, `og:image`, `sitemap.xml`은 크롤러가 읽는 **절대 주소**입니다. 2026-12-03 기준으로는 시연용 라이브 도메인 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` 가 박혀 있고(카톡 미리보기 확인용), `sitemap.xml`·`robots.txt`만 `https://banban.co.kr/` 기준입니다. **상용 이관 시 17개 HTML(index·terms·privacy·faq + 13개 플레이)의 canonical/og:url/og:image 도메인을 `https://banban.co.kr/` 로 일괄 치환**해야 카톡·문자 미리보기가 깨지지 않습니다(DEV_HANDOFF 6-0).

---

## 4. 공유 동작 사양 (PC / 모바일)

| 환경 | 동작 | 안내 문구 |
|---|---|---|
| **PC·데스크톱** | `navigator.clipboard.writeText()` 원클릭 복사 (실패 시 `execCommand` 폴백) | “링크가 복사되었습니다! 친구나 단톡방에 공유해보세요.” |
| **모바일(iOS/Android)** | `navigator.share()` OS 공유 시트 → 취소하면 복사로 폴백 | 시트 취소 시 위와 동일 |
| 카드(목록) | 작은 `링크 복사` 버튼 하나만. 모바일 카드에서는 숨김 | — |
| 플레이 내부 | 결과·완료 화면의 `공유` 버튼이 주 동선 | 앱별 문구 |

- 판별: `BANBAN.mobile` = UA(iPhone/iPad/Android) 또는 `matchMedia('(pointer: coarse)')`.
- **PC에서 OS 공유 창을 띄우지 않습니다.** 각 앱의 `navigator.share` 호출은 `BANBAN.mobile` 조건으로 감쌌습니다.
- 공유 URL은 3장의 `siteUrl()` 기준이며, `p.cat === 'special'` 카드는 상세 페이지가 없으므로 사이트 루트를 공유합니다.

### 4.1 PC 독립 팝업창(460×820) 안에서의 링크 분기
`assets/banban-app.js`가 팝업(`window.opener` 존재 또는 `window.name`이 `banban_*`)을 감지해 푸터 링크를 가로챕니다.

| 링크 | 팝업 안에서의 동작 |
|---|---|
| 반반 홈 · 다른 플레이(`#services`) | **부모 메인 창(`window.opener`)을 그 주소로 이동 + 포커스** 후 팝업 닫기 |
| 개인정보처리방침 · 이용약관 · FAQ (`terms.html`·`privacy.html`·`faq.html`) | 위와 동일하게 **부모 메인 창에서 연다** (Edge에서 또 팝업이 생기지 않음) |
| 부모 창 접근 불가(차단·이름만 남은 창) | `window.open` 대신 **`<a target="_blank">` 클릭 → 일반 새 탭** |

팝업이 아니면(휴대폰·직접 연 탭) 아무것도 가로채지 않습니다. Edge는 팝업 안의 `window.open(..., '_blank')`을 다시 팝업으로 띄우기 때문에, 이 분기는 `window.open`을 쓰지 않는 방식으로 바뀌었습니다.

### 4.2 모달·팝업 스크롤 잠금 규칙 (2026-12-03 수정 — 화면 잠김 버그 대응)

모달을 띄우는 동안 배경이 스크롤되지 않도록 `html.bb-scroll-lock` + `body{position:fixed}` 로 잠급니다(iOS 사파리에서 `body{overflow:hidden}` 만으로는 스크롤이 멈추지 않는 경우가 있어 고정 방식을 씁니다).

| 항목 | 사양 |
|---|---|
| 잠금 판단 | **"지금 무엇이 열려 있는지"를 id로 기억**합니다(`modal`·`contact`·`promo`). 같은 id는 몇 번 잠가도 한 번으로 치고, **열린 것이 하나도 없을 때만** 풉니다 |
| 공개 API | `window.BANBAN_SCROLL.lock(id)` / `.unlock(id)` / `.release()` / `.sync()` / `.isLocked()` — `assets/banban-app-core.js` |
| 문의 팝업 | `assets/banban-contact.js` 가 같은 장치를 `'contact'` 로 사용. 공용 장치가 없는 페이지(플레이·약관)에서는 `body.bbc-lock` 클래스로 대체 |
| ESC | 가장 위에 뜬 것만 닫습니다. 문의 팝업은 `stopPropagation()` 으로 아래 모달·시트의 ESC 처리를 막습니다 |
| 스크롤 복귀 | 잠글 때 `scrollY` 를 기억했다가, 풀 때 `rAF` 로 한 번 더 맞춥니다(스타일 반영 전 `scrollTo` 는 몇십 px 어긋남) |
| bfcache | `pageshow` 는 **첫 로드에도 발생**하므로 `e.persisted` 일 때만 잔여 잠금을 풉니다 |
| 어드민 | `admin.html` 은 `.modal-back` 의 `hidden` 속성을 `MutationObserver` 로 감시해 잠금/해제(`html.adm-lock`). 닫힘 경로(취소·배경·ESC·저장 후 자동 닫힘)와 무관하게 남지 않습니다 |

> **하지 말 것** — 열 때 `+1`, 닫을 때 `-1` 하는 카운터 방식. 모달 위에 모달을 겹쳐 열면 세는 횟수가 어긋나 잠금이 남고, 그 상태에서 창을 닫으면 PC 화면 전체가 움직이지 않습니다(2026-12-03 제보된 증상).

### 4.3 body 스크롤 규칙 — `overflow-x: clip` (2026-12-03 4차 수정 · PC 카톡 "나도 만들기" 증상)

**증상** — PC 카톡으로 받은 TypoPop 링크(`?m=...`)를 열고 `나도 만들어 보기`를 누르면 제작 화면이 최상단이 아니라 아래쪽에서 열리고, 마우스 휠로 위로 올라오지 않으며 오른쪽 스크롤바를 끌어야만 움직였습니다. (사용자·회사 직원 동일 재현)

**원인 (2가지가 겹침)**

| # | 원인 | 결과 |
|---|---|---|
| 1 | `apps/typopop/styles.css` 의 `body{overflow-x:hidden}` | 한 축이 `visible` 이 아니면 다른 축이 **`auto` 로 계산**되어 `body` 가 별도 스크롤 컨테이너가 됩니다. Chromium·Edge에서 휠 이벤트가 `window` 에 닿지 않아 문서가 휠로 움직이지 않고, 오른쪽 스크롤바(문서 스크롤러)로만 움직였습니다 |
| 2 | `openShare()` 의 `document.body.style.overflow='hidden'` + `banban-app.js` 의 `allowVerticalScrollIfClipped()` 가 `body.style.overflowY='auto'` 로 되살림 | `body` 가 `overflow: hidden auto`(=스크롤 컨테이너)로 남은 채 문서 높이는 1,600px 이상 → 받는 사람 화면이 떠 있는 동안 스크롤바로 문서를 내릴 수 있었고, `closeShare()` 는 스크롤 위치를 되돌리지 않아 제작 화면이 아래쪽에서 열렸습니다 |

**수정**

| 파일 | 수정 |
|---|---|
| `apps/typopop/styles.css` · `apps/big-word/styles.css` | `body{overflow-x:hidden}` → **`overflow-x:clip`** (`@supports not (overflow:clip)` 폴백은 기존 `banban-site.css` 와 동일하게 `body{overflow-x:hidden}`) |
| `apps/typopop/styles.css` | `#shareview` 를 **자체 스크롤 영역**(`overflow-y:auto`·`overscroll-behavior:contain`, `.sv-inner{min-height:100%;margin:auto}`)으로. 화면이 작아 카드가 넘칠 때 잘리지 않고 이 안에서 스크롤됩니다 |
| `apps/typopop/app.js` | 받는 사람 화면 잠금을 `body` 인라인 스타일 → **`html.tp-share-open`**(루트 잠금)으로 교체. `closeShare()` 에 **`resetScroll()`** 추가 — `window.scrollTo(0,0)` + `documentElement.scrollTop=0` + `body.scrollTop=0` 을 즉시·`rAF` 2회·120ms 뒤 다시 맞추고, 남은 `body` 인라인 overflow 를 풉니다 |
| `assets/banban-app.js` | `allowVerticalScrollIfClipped()` — `body` 가 화면 높이에 맞춰진 전체화면 앱일 때만 `body{overflow-y:auto}` 를 주고, **문서 스크롤 페이지에서는 `body` 잠금을 풀어 문서 스크롤로 돌려줍니다**(죽은 휠 상태 방지) |

**규칙 (개발팀이 지켜야 할 것)**

- `body` 에 **`overflow-x:hidden` 을 쓰지 않습니다.** 가로 넘침을 잘라야 할 때는 `overflow-x:clip`.
- 오버레이(모달·시트·받는 사람 화면)를 띄우며 페이지를 잠글 때는 **`html`(루트)에만** 잠금을 겁니다. `body` 에 `overflow:hidden` 을 걸면 body 가 스크롤 컨테이너가 되어 휠이 죽습니다.
- 화면 전환(받는 사람 → 만들기) 뒤에는 **항상 `scrollY = 0`** 으로 맞춥니다(`rAF` 로 한 번 더 보정).
- 전체화면 고정 플레이 5종(`birthday-domino`·`spin-flip`·`spiral-mind`·`star-letter`·`zoom-letter`)은 `body{overflow:hidden}` + `height:100dvh` 가 **의도된 사양**입니다(내부 시트가 각자 스크롤). 문서 스크롤 페이지에만 위 규칙을 적용하세요.

**검수 (Chromium 159 · Playwright · 2026-12-03)**

- 메인 + 13개 플레이 + 약관·개인정보·FAQ를 **1280×800 · 1280×600** 두 창 크기로 전수 검사: 진입 `scrollY=0`, 본문 중앙·오른쪽 여백·하단 세 지점에서 `wheel(0,600)` → `wheel(0,-4000)` 로 `scrollY=0` 복귀, `body`/`html` 에 `overflow-x:hidden` 잔존 0건, 콘솔 에러 0건.
- 받는 사람 화면 → 제작 화면 전환 8개 경로를 실제 클릭으로 확인: TypoPop `나도 만들어 보기`(문서를 900px 내린 상태 포함)·글자 블록 탑 `나도 글자 블록 탑 만들기`·별빛 편지 `나만의 편지 만들기`·겉과 속 `나도 만들기`·무한 줌인 편지 `나도 편지 보내기`·도미노 데이 `나도 도미노 보내기`·고민 블랙홀 `나도 각인하기` — 전환 직후 **`scrollY=0`·`body.scrollTop=0`·휠 정상**.

### 4.4 미리보기 → 바로 공유 흐름 (겉과 속 · 별빛 편지 · 2026-12-03 5차 수정)

**증상** — `직접 쓰기` 시트 안에 `[미리보기]`와 `[비밀 링크 복사]`가 나란히 있는데, `[미리보기]`를 누르면 시트가 닫히면서 공유 버튼도 같이 사라져 다시 시트를 열어야 링크를 보낼 수 있었습니다. (미리보기를 본 뒤 바로 보낼 수 있어야 함)

| 앱 | 미리보기 진입 후 하단 | 비고 |
|---|---|---|
| `apps/spin-flip` (겉과 속) | **`[뒤집기] [✏️ 다시 수정] [🔗 비밀 링크 복사]`** — `#dockActions.preview` 로 `[나도 만들기]` 자리에 공유 버튼 | `#editBtn` → 시트 재진입(입력값 유지) · 390px·360px까지 한 줄(좁으면 `뒤집기`만 위 줄) |
| `apps/star-letter` (별빛 편지) | 잠긴 화면: 상단 독에 **`[다시 수정] [비밀 링크 복사]`**(`#dockPreview`) · 편지를 열면 편지 아래 같은 두 버튼(이때 `다시 돌리기`·`나만의 편지 만들기`는 숨김) | `#againBtn`·`#makeBtn` ↔ `.pv-edit`·`.pv-share` 교체 |

- 시트의 `[비밀 링크 복사]`와 하단 `[비밀 링크 복사]`는 **같은 `doShare()`** 를 씁니다(링크 규칙·토스트 동일).
- 시트에서 바로 공유한 뒤에도 미리보기 상태를 유지해 `[다시 수정]`·`[비밀 링크 복사]`가 남습니다.
- 미리보기 모드에서만 안내 토스트를 액션 바 위로 올립니다(`body[data-preview="1"] .toast` · `body.pv-on .toast`).
- 같은 패턴 전수 확인: `zoom-letter`(만든 뒤 하단 바가 계속 `만든 편지 공유하기`)·`birthday-domino`(하단 CTA `만든 도미노 공유하기` 유지)·`orbit-story`(`이 궤적 링크 복사` 상시)·`wedding-invite`(미리보기 뒤 `수정`·`링크 공유` 둘 다)·`typopop`·`big-word` — **공유 수단이 사라지는 곳 없음(수정 불필요)**.
- 검수: `직접 쓰기 → 미리보기 → 90° 확인 → 비밀 링크 복사` 와 `공유 링크 → 나도 만들기` 를 Playwright로 실제 클릭 — PC 1280×800 · 모바일 390×844에서 버튼 노출·클립보드 링크(`?s=…&f=…&b=…`, `?s=…&m=…`)·`다시 수정` 재진입·콘솔 에러 0건 확인.

### 4.5 뷰포트 높이 규칙 — 스크롤할 때 카드가 커지던 문제 (2026-12-04 6차 수정)

**증상** — 아이폰 사파리·카카오톡 인앱에서 TypoPop을 아래로 스크롤하면 크리스마스 카드가 갑자기 커지고 그 아래 칩·버튼이 밀려 화면이 버벅였습니다. (390×664 → 390×748: 카드 **244.8×306 → 312×390px**, 칩 줄 **+84px**, 문서 높이 2,071 → 2,155px)

**원인** — `apps/typopop/styles.css` 의 `.stage{width:min(100%, calc((100dvh - 358px) * .8))}`.
`dvh`(dynamic viewport height)는 브라우저 툴바가 펼쳐졌을 때를 기준으로 하는데, **스크롤로 툴바가 접히면 값이 실시간으로 커집니다.** 카드 크기가 그 값을 따라가니 스크롤 프레임마다 리레이아웃이 일어납니다.
같은 뿌리의 문제가 6곳 더 있었습니다 — ① 컨테이너 `min-height:100dvh`(`big-word`·`big-number`·`orbit-story`·`same-picture`·`tax-refund-1min`·`spot-difference`) 때문에 그 안의 `flex:1` 무대·히어로가 함께 늘어남 ② **`@media (max-height:700~740px)` 압축 스타일**이 툴바 접힘에 같이 뒤집혀 글자 크기·여백이 바뀜(예: `big-number` 제목 36 → 40.9px).

**수정** — `assets/app-height.js` (새 파일)

```js
// 처음 한 번 잰 높이를 --app-h 로 고정. 가로 폭이 바뀔 때(기기 회전)만 다시 잰다.
document.documentElement.style.setProperty('--app-h', Math.round(innerHeight) + 'px');
// 화면 높이 분기는 클래스로: h-lt700 / h-lt720 / h-lt740 / h-ge900
```

| 파일 | 수정 |
|---|---|
| `assets/app-height.js` | **신규**. `--app-h` 고정 + `html.h-lt700`·`h-lt720`·`h-lt740`·`h-ge900` 클래스. `<head>`에서 CSS보다 먼저 로드(첫 페인트부터 고정값 적용) |
| `apps/typopop` | `.stage` 카드 폭 `calc((var(--app-h, 100vh) - 358px) * .8)` · `#studio` `min-height:var(--app-h, 100vh)` · 받는 사람 화면 `.sv-stage` `calc(var(--app-h,100vh) * .72)` · 세로 긴 기기 규칙 `@media (min-height:900px)` → `html.h-ge900` · `app.js`에 **무대가 화면 밖이면 애니메이션 정지**(IntersectionObserver, 다시 보이면 시간 축 그대로 재생) |
| `apps/big-word` · `orbit-story` · `big-number` · `same-picture` · `tax-refund-1min` | 컨테이너 `min-height` → `var(--app-h, 100vh)` (100vh·100dvh·100svh 3중 선언 제거) |
| `apps/spot-difference` | `.app{height:var(--app-h, 100vh)}`, 인트로 시트 `max-height:calc(var(--app-h,100vh) * .88)` |
| `apps/big-number`(`h-lt700`) · `same-picture`(`h-lt740`·`h-lt700`) · `tax-refund-1min`(`h-lt700`) · `orbit-story`(`h-lt720`) | `@media (max-height:…)` 블록 → `html.h-lt700 .bng-hero{…}` 처럼 **고정 클래스 선택자**로 변환(규칙 내용은 동일) |
| 수정 없음 | `index.html`(메인)·`wedding-invite`(vh만 사용·안정) · 전체화면 고정 5종(`birthday-domino`·`spin-flip`·`spiral-mind`·`star-letter`·`zoom-letter`) — 스크롤이 없어 툴바가 접히지 않으므로 `height:100dvh` 유지 |

**규칙 (개발팀이 지켜야 할 것)**

- **문서가 스크롤되는 페이지**에서 카드·무대·컨테이너 높이는 `dvh`가 아니라 **`height:var(--app-h, 100vh)`**. `--app-h`가 없으면(JS 미실행) `100vh`(큰 뷰포트, 고정값)로 떨어져도 스크롤 중에는 변하지 않습니다.
- 화면 높이에 따라 스타일을 바꿔야 하면 **`@media (max-height:…)` 금지** → `html.h-lt700` 처럼 고정값 클래스를 쓰세요. 클래스는 `app-height.js`가 첫 로드·기기 회전 때만 갱신합니다.
- **전체화면 고정(스크롤 없음)** 앱은 지금처럼 `100dvh`를 쓰세요. 그쪽은 툴바에 맞춰 화면을 꽉 채우는 게 맞습니다(내부 시트  `max-height:dvh`도 그대로).
- 스크롤 중 카드 크기·글자 크기가 바뀌는 변경은 넣지 않습니다(살아 움직이는 느낌이 아니라 버벅임으로 보입니다).
- 참고: `--app-h`·`h-lt*` 클래스는 **가로 폭이나 기기 회전 때만** 다시 잼니다. 그래서 PC에서 **세로 높이만** 창을 줄여도 압축 스타일은 다시 계산되지 않습니다(새로고침하면 적용). 모바일 툴바 접힘(±100px)에 레이아웃이 튀지 않게 하려는 의도적 타협입니다. PC 쪽 세로 대응이 꼭 필요하면 `app-height.js`의 `pin()`에서 "높이 차가 180px을 넘을 때도 다시 재기" 조건을 추가하세요.

**검수 (Chromium 159 · Playwright · 2026-12-04)**

- 메인 + 13개 플레이 × **아이폰(390×664, 사파리 툴바 펼침과 동일)** · **PC(1280×800)**: 주소창 접힘 시뮬레이션(뷰포트 높이 +84px)에서 크기가 변하는 카드·무대 **0개**(전체화면 고정 5종의 풀스크린 캔버스 제외) · 실제 스크롤(위→아래) 중 크기 변화 **0개** · 가로 넘침 0 · 콘솔 에러 **0건**.
- TypoPop 전후: 문서 높이 2,071 → 2,071px · 카드 244.8×306px 상수 · 칩 줄 y=456px 상수(수정 전 456 → 540). 받는 사람 화면 390×488px 정상, 공유 → 닫기 `scrollY=0`.
- 무대 밖 스크롤 시 애니메이션 정지 / 복귀 시 재생 확인. 크리스마스 씬 카드 안 클리핑 없음(`getBBox` 14개 모션 전수), 씬 1프레임 갱신 0.008ms.

---

## 5. 데이터 모델

```jsonc
// Play
{
  "slug": "big-number",              // URL: /apps/{slug}/ (고유)
  "title": "큰 수를 찾아라",
  "sub": "1분 두뇌 게임",
  "cat": "game",                     // STORE.categories[].key (기본: game | letter | life | special)
  "desc": "카드/메타 설명",
  "tags": [["두뇌","t-peach"], ["숫자","t-butter"]],
  "cap": "카드 비주얼 캡션",
  "url": "apps/big-number/",         // 실행 주소(필수) — 외부 https:// 도 가능. 없으면 카드가 열리지 않는다
  "pkg": "demo-star-catch",          // (선택) 업로드 패키지 키
  "thumb": "data:image/svg+xml;...", // (선택) 업로드 썸네일
  "art": "<img ...> 또는 <span class=art ...>",
  "tint": "#FDF3E7", "accent": "#CF6544", "cta1": "#FF8A5C", "cta2": "#F0526B",
  "published": true,                  // 공개 ON/OFF
  "pinned": false,                    // 상단 고정(Pin) — special은 공개+고정이면 쇼케이스
  "order": 1,                         // 노출 순서(1부터). 어드민에서 재배열 시 1..N 재부여
  "license": {                        // special 전용
    "partner": "인피니스",
    "status": "proposal",             // proposal | contracted | licensed | expired
    "expires": "2027-06-30"
  }
}
```

> **카테고리 키 변경**: 구버전 `b2b` → **`special`**. 프론트(`banban-app-core.js`)와 어드민이 로드 시 `cat === 'b2b'`를 자동으로 `special`로 마이그레이션하므로 기존 localStorage 데이터도 그대로 동작합니다.

```jsonc
// Event (통계)
{ "t":"view|play_click|app_view|share|filter|special_click",
  "ts": 1764660000000,
  "vid": "v_ab12cd34...",   // localStorage 방문자 ID (UV)
  "src": "google|naver|kakao|pumss|ref:담당자ID|direct",
  "slug": "big-number",
  "path": "/",
  "ref": "https://..." }
```

```jsonc
// Admin (프로토타입: localStorage['banban_v2_admins'])
{ "name":"콘텐츠 기획", "email":"editor@banban.co.kr",
  "role":"editor",                    // super_admin | editor | viewer
  "status":"active" }                 // active | paused | pending(초대 대기)
```

### 통계 엑셀(.xlsx) 내보내기 — 2026-12-06 신설

- 진입점: `admin.html` 통계 탭 `[📥 엑셀 다운로드]`(`#statsExcel`) → `banban-admin.js`의 `downloadStatsExcel()`
- 파일 생성: `assets/banban-xlsx.js` (`window.BANBAN_XLSX.build(sheets)` / `.download(name, sheets)`)
  — 셀은 `string | number | {v, s}`(s=스타일), 시트는 `{ name, cols:[열너비], rows:[[셀…]], freeze }`. 헤더 고정·열너비·굵은머리글만 쓰고 수식은 없다.
- `BANBAN_XLSX`가 만드는 OOXML 부품: `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`·`app.xml`, `xl/workbook.xml`(+rels), `xl/styles.xml`, `xl/worksheets/sheetN.xml`. ZIP은 압축 없는 Store + CRC32, 문자열은 `inlineStr`(UTF-8)이라 한글이 그대로 보존된다.
- 시트 8장과 데이터 출처:

| 시트 | 출처 |
|---|---|
| `요약` | 이벤트 집계 + `STORE.plays` 수 + Supabase `counts:v2` 합계 |
| `일자별 추이` | `view` 이벤트를 날짜별 버킷(기록된 날짜 ∪ 최근 7일) |
| `시간대별 분포` | 모든 이벤트의 `new Date(ts).getHours()` 별 버킷 24행 |
| `플레이별 성과` | `STORE.plays` 전체(0건 포함) + 기록에만 있는 슬러그 `play_click/app_view/share/special_click` |
| `일자별_플레이` | 위 둘의 교차 격자 — 분모 0인 날/플레이도 0행으로 채운다(피벗용) |
| `카테고리·필터` | 플레이의 `cat`(없는 카테고리·미등록 슬러그는 `기타`) + `filter` 이벤트의 `slug`별 건수 |
| `유입 경로` | `view` 이벤트의 `src`(`ref:담당자ID` 표기 분리) 건수·UV |
| `원본 이벤트 로그` | 최근 500건, `t`→한글 라벨(`EV_LABEL`), `how·path·ref`는 메타 열로 합침 |

- 상용(회사 서버) 이관 시: `/api/track` 적재분을 같은 모양으로 조회해 `buildStatsSheets()`에 넣으면 화면·파일 모두 그대로다. 개인정보는 담지 않으며 방문자ID는 익명 난수(`v_…`)뿐이다.

```jsonc
// 배너·팝업 다중 목록 (9장 참고)
"promo": {
  "version": 2,
  "ribbons": [],   // { id, on, title, body, image, link, target, from, to, order, updatedAt, bg, color }
  "popups": []     // { id, on, title, body, image, link, target, from, to, order, updatedAt }
}
```

### 5.1 카테고리(`STORE.categories`) — 2026-12-04 신설

메인 상단 필터 탭과 카드 배지에 쓰이는 카테고리를 **어드민에서 직접 추가·이름 수정·순서 변경·삭제**할 수 있습니다.

```jsonc
// store.categories  (순서 = 필터 탭 순서)
[
  { "key": "game",    "label": "게임"      },   // key: 영문 소문자·숫자·-  (URL·data-cat 에 쓰임, 변경 불가)
  { "key": "letter",  "label": "편지·치유" },   // label: 화면에 보이는 이름 (자유롭게 수정 가능)
  { "key": "life",    "label": "생활·유틸" },
  { "key": "special", "label": "스페셜"    }    // 컬렉션 전용 — 삭제 불가(이름만 수정)
]
```

| 규칙 | 내용 |
|---|---|
| 저장 위치 | `store:v2`(Supabase) 와 `localStorage['banban_v2_store'].categories` — PC·모바일 실시간 동기화 |
| 기본값 보충 | 저장본에 `categories` 가 없으면 기본 4종을 한 번 깔아 준다(기존 데이터 마이그레이션). `special` 은 항상 존재하도록 보증 |
| 삭제 시 | 그 카테고리의 플레이를 **첫 번째 카테고리**(special 제외)로 옮긴 뒤 카테고리를 제거. 옮길 곳이 없으면 삭제 거부 |
| `special` | 스페셜 컬렉션 전용 — 어드민에서 삭제 버튼 자체를 숨기고, 이름 수정만 허용 |
| 프론트 반영 | `banban-app-core.js` 가 `STORE.categories` 로 필터 알약과 카드 배지(`catLabel()`)를 그린다. 선택된 필터가 삭제되면 자동으로 `전체` 로 복귀 |
| 상용 이관 | 서버 API 가 `store` 객체를 그대로 저장·반환하면 추가 작업 없음. `categories` 필드만 있으면 된다 |

### 5.2 플레이별 ZIP 내려받기 — 2026-12-07 신설

어드민 한 곳에서 플레이 원본을 `.zip`으로 다시 받는 기능입니다. 기획자·외주에게 특정 플레이 하나만 떼어 줄 때, 새로 등록한 패키지의 원본을 잃지 않게 할 때 씁니다.

| 구분 | 동작 |
|---|---|
| 진입점 | `admin.html` **플레이 관리** 각 행의 `[ZIP]`, **플레이 관리 맨 아래 접이식 「패키지 보관함 · 데모 ZIP」** 각 항목의 `[ZIP]` — 둘 다 `data-zip="{slug}"` 하나로 처리(`banban-admin.js`의 `downloadPlayZip()`) |
| 정적 플레이 | `assets/banban-app-files.js`의 파일 목록(`window.BANBAN_APP_FILES = { slug: ["index.html", "vendor/…"] }`)대로 `apps/{slug}/` 파일을 `fetch` → `makeZip()`(Store + CRC32, 외부 라이브러리 0) |
| 목록 생성 | `python3 onetap-lab/v2/scripts/gen-app-files.py` — `apps/*/`를 훑어 13종·46파일을 다시 만든다. **플레이 폴더에 파일을 추가·삭제하면 반드시 재실행 후 커밋** |
| 메타 보충 | 원본에 `manifest.json`이 없으면 플레이 정보(제목·설명·카테고리·슬러그·`entry:index.html`)로 최소 manifest를, `thumb.svg`가 없으면 제목·컬러로 만든 카드 썸네일을 함께 넣는다 → 그대로 다시 업로드 가능 |
| 패키지 플레이 | 등록할 때 받은 **파일 전체**(`manifest.json` 포함, 하위 경로 유지)를 IndexedDB `banban_v2_pkgs` → `files` 스토어의 **`files:{slug}`** 키에 보관하고, `[ZIP]`은 그 묶음을 그대로 다시 만든다. 이 키가 없는 예전 등록분은 저장된 `index.html` + 새로 만든 manifest로 대체 |
| 재업로드 호환 | `parseZip()`이 예전에 `e.name.replace(/^.*\//,'')`로 폴더를 지워 `vendor/three.module.js`가 `three.module.js`로 풀리던 문제를 수정(2026-12-07). **공통 최상위 폴더가 하나뿐이면 그 한 단계만** 벗기고 나머지 경로는 유지하며, `../`가 들어간 경로는 거부한다 |
| 권한 | `super_admin`·`editor`만 버튼 노출·실행. `viewer`는 플레이 관리 탭 자체가 없어 행 버튼도 보이지 않는다 |
| 원본이 없는 플레이 | `apps/{slug}/`도 없고 패키지도 아닌 **B2B 제안 시안 4종**(life-edition·mancity·arsenal·tottenham)은 버튼을 비활성으로 두고 툴팁에 이유를 표시한다. 빈 ZIP·가짜 앱을 만들지 않는다 |
| 크기 | ZIP은 Store(무압축)라 원본 용량과 거의 같다(가장 큰 도미노 1.4MB). 20MB 제한은 업로드 쪽 기준 |

**상용(회사 서버) 권장:** 업로드 때 받은 ZIP 원본을 `banban-plays/{slug}/source.zip`으로 보관하고, `GET /api/admin/plays/{slug}/zip`(editor 이상, 감사 로그)으로 스트리밍하세요. 화면의 `[ZIP]` 버튼은 그 API를 호출하기만 하면 됩니다. 브라우저에서 파일 목록을 읽을 수는 없으므로 정적 플레이 목록은 위 스크립트처럼 **빌드 산출물로 생성**하는 방식을 유지하세요.

### 5.3 `[+ 새 플레이]` 모달의 ZIP — 신규 자동 채움 · 기존 교체 — 2026-12-08 통합 (이전 5.3 "기존 플레이 ZIP 교체", 12-07)

등록 입구를 **`[플레이 관리] → [+ 새 플레이]` 모달 하나**로 합쳤습니다(2026-12-08). 예전 상단 탭 `[패키지·신규 등록]`(`data-tab="pkg"`, `panel-pkg`, `#regForm`, `#manualForm`)은 **삭제**했고, `admin.html#pkg` 로 들어오면 `showTab()`의 `normalizeTab()`이 `plays` 로 바꿔 줍니다(`hashchange` 도 같음).

| 구분 | 동작 |
|---|---|
| 진입점 | 플레이 관리 `[+ 새 플레이]` = **신규**, 행 `[수정]` = **메타 수정 + (선택) ZIP 교체**. 모달 맨 위 `#pmZipBox` 는 **두 경우 모두 항상 노출** |
| 신규 — ZIP 자동 채움 | `parsePkgZip()` 결과로 `fillFromPkg()` 가 `manifest.title` → 제목, `manifest.slug`(소문자·허용문자 정리, 비면 `play-xxxxx`) → 고유 주소명, `manifest.sub` → 부제, `manifest.description` → 설명, `manifest.category`(없거나 목록에 없으면 첫 카테고리) → 카테고리, 썸네일(`manifest.thumbnail` 또는 첫 이미지) → `EDIT_THUMB`(미리보기·저장), 실행 주소 `apps/{slug}/`. 결과 박스에 파일 목록·압축 해제 용량·manifest 값 표시 |
| 신규 — 중복 slug | 저장 시 `confirm` — **[확인]** 기존 카드의 `order·pinned·title·desc` 는 유지하고 **파일·썸네일·공개 상태만 교체**(`p.pkg = slug`, `p.url = 'apps/{slug}/'`) **[취소]** 아무 것도 저장하지 않고 "주소명을 바꾸면 새 플레이로 등록됩니다" 안내. ZIP 없이 중복 slug면 등록 거부 + 같은 안내 |
| 수정 — ZIP 교체 | 파일을 고르지 않으면 메타 정보(제목·설명·카테고리·URL·공개 여부·순서)만 수정. ZIP을 고르면 `[저장]` 때 `index.html`·원본 파일만 덮어쓰기 |
| 저장 시점 | **`[임시저장(비공개)]` / `[저장 후 공개]` 를 눌렀을 때만** IndexedDB·STORE 기록. ZIP을 고른 시점에는 파싱·미리보기만 한다(자동 공개 없음) |
| 검증 | 두 경로 모두 `parsePkgZip()` 하나를 쓴다 — `../`·절대경로 차단, 공통 최상위 폴더 1단계만 제거, 하위 경로 유지, `manifest.json`+`index.html` 필수, 20MB 이하 |
| 저장 | `idbPut(slug, html)` = 프론트가 여는 `index.html` 문자열, `idbPut('files:'+slug, files)` = `[ZIP]` 재다운로드용 원본 전체. `p.pkg = slug`, `p.url = 'apps/'+slug+'/'`로 바꿔 프론트가 패키지 경로로 열게 한다. **slug를 바꿔 저장하면 예전 `{slug}`·`files:{slug}` 키를 지운다**(백업 없이) |
| 유지 | `order`·`pinned`·통계 이벤트(`banban_v2_stats`는 slug 기준이라 자동 유지), 중복 slug 교체 시 **제목·설명은 기존 값 그대로**(바꾸려면 행 `[수정]`). 모달 스냅샷(`banban_v2_snapshots`)은 카드 정보만 되돌리는 용도이고 IndexedDB 파일은 되돌리지 않는다 |
| 보관함 | 플레이 관리 맨 아래 `<details id="pkgToolsBox">` — 데모 ZIP 내려받기(`#demoZipDownload`), 데모 ZIP으로 모달 열기(`#demoZipBtn` → `openCreate()`+`loadZipIntoModal()`), 업로드된 패키지 목록(`#pkgList`: `[ZIP]`·`[삭제]`) |
| 권한 | `super_admin`·`editor`만. `viewer`는 플레이 관리 탭 자체가 없고, `openCreate()`·`submitPlay()`·ZIP 선택 모두 토스트로 거부 |
| 한계 | 이 프로토타입은 패키지 실행 시 **`index.html` 문자열만** blob으로 연다. 하위 파일(`vendor/…`)은 `[ZIP]`·재업로드용으로만 보관되며 상대 경로 요청에 응답하지 않는다 — 상용 서버는 `banban-plays/{slug}/` 전체를 서빙하면 해결 |

### 저장 키
| 키 | 위치 | 내용 |
|---|---|---|
| `banban_v2_store` | localStorage | `{version, brand, updatedAt, plays[], categories[], promo{}}` |
| `banban_v2_stats` | localStorage | `{v, createdAt, events[]}` (최근 3,000건) |
| `banban_v2_vid` | localStorage | 익명 방문자 ID |
| `banban_v2_pkgs` | IndexedDB | 업로드 패키지 — `files` 스토어에 `{slug}` = `index.html` 문자열(front 미리보기용), `files:{slug}` = **원본 파일 배열** `[{name, data:Uint8Array}]`(어드민 `[ZIP]`·ZIP 교체용) |
| `banban_v2_admins` | localStorage | 관리자 계정 목록(프로토타입) |
| `banban_admin_session` | sessionStorage | `{role, at}` — 탭/창을 닫으면 사라짐 |
| `banban_wedding_cfg_v1` | localStorage | 청첩장 빌더 값(사진 dataURL 포함) — **하객에게 전송되지 않음** |
| `banban_v2_snapshots` | localStorage | 플레이·배너 변경 스냅샷 최근 10개 |
| `banban_legal_v1` | localStorage | 약관·개인정보·FAQ 본문 + 저장 기록 |
| `banban_v2_sync` | BroadcastChannel | `{type:'store'|'stats'|'legal'}` 변경 알림 |
| `banban_kv` | Supabase | `store:v2` · `legal:v1` · `history:v1` (개인정보 없음) |

---

## 6. 어드민 인증 · 권한(RBAC)

### 6.1 프로토타입 동작 (지금 화면에서 확인 가능)

- `admin.html`에 들어가면 어드민 UI는 **숨김 상태**로 시작하고 로그인 게이트만 표시됩니다.
- **아이디 + 비밀번호**를 입력하고 **[확인]** → 역할 매칭 → `sessionStorage['banban_admin_session']`에 `{role}` 저장 → 어드민 표시.
- 한 칸이라도 비면 `"아이디를 입력해 주세요."` / `"비밀번호를 입력해 주세요."` 안내 후 그 칸으로 포커스가 돌아갑니다.
- 둘 다 입력했는데 맞지 않으면 카드가 **흔들림(shake)** + 빨간 문구 + 경고 토스트, 맞으면 역할 배지가 붙습니다.
- 로그아웃하면 입력칸을 비우고 아이디 칸으로 포커스가 돌아갑니다.
- 우상단 **역할 배지 · 권한 전환 드롭다운(슈퍼 세션 전용) · 로그아웃** 버튼.

| 역할 | 데모 아이디 (이메일도 허용) | 테스트 비밀번호 | 진입 가능 탭 | 제한 |
|---|---|---|---|---|
| `super_admin` 슈퍼 관리자 | `admin` · `ops@banban.co.kr` | `ncl2026` | 플레이(+ZIP 등록) · 스페셜 · 통계 · 배너·팝업 · 관리자 계정 · 설정 | 없음 |
| `editor` 운영 관리자 | `editor` · `editor@banban.co.kr` | `editor2026` | 플레이(+ZIP 등록) · 스페셜 · 통계 · 배너·팝업 · 관리자 계정(🔒) | 계정 관리 잠금, 설정 탭 숨김, **스페셜 상단 고정 불가** |
| `viewer` 파트너 뷰어 | `partner` · `partner@banban.co.kr` | `partner2026` | 실시간 통계 | 편집 폼·순서 버튼·업로드·토글 숨김, 통계만 읽기 |

> 아이디는 대소문자 구분 없이 비교합니다(`Admin` → `admin`). 같은 아이디라도 비밀번호가 다르면 진입되지 않습니다.

> ⚠️ 이 비밀번호는 **배포용 데모 값**입니다. 운영 빌드에서는 반드시 제거하고 서버 인증으로 교체하세요(6.3). `admin.html`은 `noindex`이며 `robots.txt`에서도 제외됩니다.

### 6.2 권한 매트릭스

| 기능 | super_admin | editor | viewer |
|---|---|---|---|
| 플레이 제목·설명·카테고리 수정 | ✅ | ✅ | ✕ |
| 공개 ON/OFF | ✅ | ✅ | ✕ |
| 노출 순서(▲▼·번호) | ✅ | ✅ | ✕ |
| 상단 고정(Pin) — 일반 | ✅ | ✅ | ✕ |
| **상단 고정 — 스페셜** | ✅ | ✕ | ✕ |
| ZIP 플레이 등록·교체 (`[+ 새 플레이]`·`[수정]`) | ✅ | ✅ | ✕ |
| 통계 조회 | ✅ | ✅ | ✅ (본인 `?ref=` 성과) |
| 통계 엑셀(.xlsx) 다운로드 | ✅ | ✅ | ✅ (8시트 보고서) |
| 통계 초기화 | ✅ | ✅ | ✕ |
| 배너·팝업 노출 ON/OFF | ✅ | ✅ | ✕ |
| 관리자 계정 초대·정지·삭제 | ✅ | 🔒 잠금 | ✕ |
| 데이터 내보내기/초기화 | ✅ | 가져오기만 | ✕ |

### 6.3 실서버 구현 방식 (권장)

#### A안 — Cloudflare Access (Zero Trust, 사내 메일 기반)
1. Zero Trust → **Access → Applications → Add an application (Self-hosted)**
2. Application domain: `banban.co.kr/admin` (또는 `/admin.html`)
3. Policy: `Emails ending in @ncl.co.kr` 허용 + 필요 시 `@pumss.co.kr` · **OTP(One-time PIN) 또는 Google Workspace SSO**
4. Session duration 8h, `Require` 정책에 MFA
5. Worker에서 **JWT 검증** 후 역할 부여:

```js
// Worker (예시)
import { jwtVerify, createRemoteJWKSet } from 'jose';
const JWKS = createRemoteJWKSet(new URL(`https://${TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`));
async function whoami(req) {
  const token = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  const { payload } = await jwtVerify(token, JWKS, { audience: AUD_TAG });
  const email = payload.email;                       // 인증된 사내 메일
  const role = await KV.get(`role:${email}`);        // KV/D1의 역할 테이블
  return { email, role: role || 'viewer' };          // 기본 최소 권한
}
```
6. 모든 `/api/admin/*`는 `whoami()` → `role` 검사 후 처리. 프론트는 `/api/me`로 받은 role로 UI만 보조적으로 숨깁니다.

#### B안 — Supabase Auth (User Metadata의 `role`)
```sql
-- 계정: Supabase Auth (사내 메일 초대)
-- 역할: auth.users.raw_user_meta_data->>'role'  (super_admin | editor | viewer)
create or replace function auth_role() returns text language sql stable as $$
  select coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'viewer')
$$;

alter table plays enable row level security;
create policy plays_public_read on plays for select using (published = true);
create policy plays_editor_write on plays for all
  using (auth_role() in ('super_admin','editor'))
  with check (auth_role() in ('super_admin','editor'));
create policy plays_super_only on plays for delete using (auth_role() = 'super_admin');

-- 관리자 목록은 슈퍼만
create policy admins_super_read on admin_users for select using (auth_role() = 'super_admin');
```
```js
// 클라이언트
const { data:{ session } } = await supabase.auth.getSession();
const role = session?.user?.user_metadata?.role || 'viewer';
applyRoleUI(role);                    // 화면 제어(보조)
// 모든 쓰기는 RLS가 최종 판단 — 클라이언트 role을 신뢰하지 않는다
```

### 6.4 백엔드 토큰 인증 체크리스트
- [ ] **모든** `/api/admin/*` 엔드포인트에서 토큰/JWT 검증 (프론트 숨김은 보조 수단일 뿐)
- [ ] 클라이언트 코드에 비밀번호·서비스 키 **하드코딩 금지** (현 `ncl2026`은 데모 전용, 운영 빌드에서 삭제)
- [ ] 역할은 서버가 내려주는 값만 신뢰 (`/api/me` → `{email, role}`), 요청 본문의 role 파라미터 무시
- [ ] 엔드포인트별 역할 매트릭스(6.2) 코드로 강제 + 테스트 케이스
- [ ] Access JWT: `aud`·`exp`·`iss` 검증, `Cf-Access-Jwt-Assertion` 없으면 401
- [ ] 세션: 짧은 만료(15분~8h) + 역할 변경·퇴사 시 즉시 revoke (KV `role:` 키 삭제)
- [ ] CSRF: 쿠키 세션이면 `SameSite=Strict` + `Origin` 검증, 또는 `Authorization: Bearer`만 사용
- [ ] Rate limit: `/api/admin/*` 분당 60회, 로그인 실패 5회/10분 → 지연·잠금
- [ ] 감사 로그: `{actor_email, role, action, target, before, after, ts}` 최소 1년 보관
- [ ] 관리자 초대는 이메일 인증 전 `pending` 상태로만 저장, 첫 로그인 시 `active`
- [ ] 2인 승인(선택): 스페셜 라이선스 계약·계정 삭제는 super 2인 승인
- [ ] 백업: `plays`·`promo`·`admin_users` 일 1회 스냅샷 (R2)

---

## 7. API 명세 (권장)

Base: `https://banban.co.kr/api` · 어드민 인증: Cloudflare Access JWT 또는 `Authorization: Bearer <token>`

### 7.1 `GET /api/plays`
공개 플레이 목록. `?all=1`은 어드민 토큰 필요.

```json
{ "ok": true, "updatedAt": "2026-12-02T06:00:00Z",
  "plays": [ { "slug":"big-number", "title":"큰 수를 찾아라", "cat":"game",
               "published":true, "pinned":false, "order":1 } ] }
```
- 캐시: `Cache-Control: public, max-age=60, stale-while-revalidate=300`
- `cat === 'special'` 중 `published && pinned`만 프론트 상단 쇼케이스로 노출

### 7.2 `PUT /api/plays` (editor 이상)
단건/부분 수정. `slug` 기준 upsert.

```json
{ "slug":"life-edition", "published":true, "pinned":true,
  "title":"LIFE 탄생일 에디션", "cat":"special",
  "license": { "status":"contracted", "expires":"2027-06-30" } }
```
- `pinned`를 `special`에 대해 바꾸는 요청은 **super_admin만** 허용 (아니면 403)
- 저장 후 KV `plays:index` 무효화 + (선택) `wss://banban.co.kr/live`로 `{"type":"store"}` 브로드캐스트

### 7.3 `PUT /api/plays/order` (editor 이상)
어드민 ▲▼·번호 입력이 호출. 배열 순서 그대로 `order = index + 1` 일괄 저장(트랜잭션).

```json
{ "order": ["typopop","same-picture","big-number","spot-difference"] }
```
응답 `{ "ok": true, "count": 17 }` · 실패 시 전체 롤백(부분 반영 금지)

### 7.4 `POST /api/admin/upload` (editor 이상)
`multipart/form-data` — `file`(zip), `slug`, `title`, `description`, `category`, `published`

처리: ① ZIP 검증(≤20MB, `manifest.json` + `index.html` 필수, `../` 차단) → ② R2 `banban-plays/{slug}/` 업로드 → ③ 레코드 생성 → ④ 썸네일 1200×800 리사이즈

### 7.5 `POST /api/track` (공개)
```json
{ "e":[ { "t":"view", "slug":null, "ts":1764660000000, "vid":"v_ab12", "src":"naver" } ] }
```
- `vid`는 1년 만료 익명 ID, IP 원본 저장 금지
- 봇 필터 + 분당 60건 제한

### 7.6 `GET /api/admin/stats` (viewer 이상)
`?from=2026-11-26&to=2026-12-02&group=day|slug|src&ref=담당자ID`
- viewer는 **본인 `ref`로 한정** 강제(서버에서 `ref`를 세션 값으로 덮어씀)

### 7.7 관리자 계정 (super_admin 전용)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/admin/users` | 목록(이름·이메일·역할·상태) |
| POST | `/api/admin/users` | `{name,email,role}` → `pending` 초대 메일 |
| PATCH | `/api/admin/users/:id` | `{role}` 또는 `{status:'active'|'paused'}` |
| DELETE | `/api/admin/users/:id` | 권한 회수(감사 로그 필수) |

### 7.8 배너·팝업 (다중 목록)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/promo` | `{ ribbons:[], popups:[] }` — 전체를 내려주면 프론트가 기간·순서 규칙으로 1개를 고른다(서버에서 오늘 노출분만 걸러 내려도 동일) |
| POST | `/api/promo/ribbons` · `/api/promo/popups` | editor 이상. `{on,title,body,image,link,target,from,to}` → `{id}`. `order` 는 서버가 맨 뒤로 채번 |
| PATCH | `/api/promo/ribbons/{id}` · `/api/promo/popups/{id}` | editor 이상. 부분 수정(노출·기간·순서 포함). `on:true` 로 바꿀 때 `title`(배너는 문구) 또는 `image` 필수 검증 |
| DELETE | `/api/promo/ribbons/{id}` · `/api/promo/popups/{id}` | editor 이상. 삭제 + 감사 로그 `{adminId, kind, id, at, ip}` |
| PUT | `/api/promo/order` | editor 이상. `{kind:'ribbons'|'popups', ids:[...]}` — ▲▼ 이동 결과를 한 번에 저장(항목별 `order` 를 1..n 으로 정규화) |

### 7.9-1 `GET /api/admin/plays/{slug}/zip` (editor 이상) — 2026-12-07 권장

| 항목 | 내용 |
|---|---|
| 응답 | `application/zip` — `{slug}.zip` (`Content-Disposition: attachment`) |
| 내용 | 업로드 때 보관한 원본 ZIP(정적 플레이면 `manifest.json`·`thumb.svg` 보충) |
| 정적 플레이 | 빌드 시 만든 파일 목록(`assets/banban-app-files.js`와 같은 형식)으로 서버에서 묶거나, 배포 산출물을 그대로 zip |
| 권한·감사 | editor 이상, `{adminId, slug, at, ip}` 감사 로그 1건 |
| 제한 | 없는 slug·원본 없음은 `404 {code:"NO_SOURCE"}` — 빈 ZIP을 내려주지 않는다 |

### 7.9-2 `POST /api/admin/plays/{slug}/zip` (editor 이상) — 2026-12-07 권장

기존 플레이의 실행 파일을 **새 ZIP으로 교체**하는 API입니다. 어드민 `[수정]` 모달의 ZIP 교체·다른 slug 확인 후 덮어쓰기가 상용에서 호출할 엔드포인트입니다.

| 항목 | 내용 |
|---|---|
| 요청 | `multipart/form-data` — `file`(zip, ≤20MB). 검증은 7.4와 같다(`manifest.json`+`index.html` 필수, `../`·절대경로 차단). `order`·`pinned`·`published`는 **본문으로 받지 않는다**(화면의 메타 수정은 기존 `PATCH /api/admin/plays/{slug}`) |
| 처리 | `banban-plays/{slug}/` 이전 버전을 `banban-plays/{slug}/prev/{ts}.zip`으로 1개 보관 → 새 ZIP 전개·업로드 → `source.zip` 덮어쓰기 → `updatedAt` 갱신 → 감사 로그 `{adminId, slug, bytes, at, ip}` |
| 유지 | `order`·`pinned`·통계 집계(`slug` 기준)·발급된 링크. slug를 바꾸는 기능은 두지 않는다 |
| 응답 | `{ok:true, slug, files:N, bytes, prev:'prev/{ts}.zip'}` · 검증 실패 `400`, 없는 slug `404` |
| 권한 | editor 이상. `viewer`는 `403` |

### 7.9 담당자(ref) 어트리뷰션
- 담당자 링크: `https://banban.co.kr/?ref=담당자ID`
- 플레이 링크: `https://banban.co.kr/apps/big-number/?ref=담당자ID`
- `ref` → `src = "ref:담당자ID"` 집계 → 어드민 유입 경로에 표시
- `?mode=pumss`는 품스 개인품 임베드용: 광고 슬롯 자동 숨김 + `src=pumss`

---

## 8. 모바일 청첩장 빌더 (`apps/wedding-invite/`)

서버 없이 100% 브라우저에서 제작·열람합니다. 입력값은 **전부 가상 기본값**이며 실제 인물 정보가 없습니다.

### 8.1 흐름
1. 진입 → **만들기 화면**: 두 사람 이름 / 예식 일시·장소 / 초대의 글 / 대표 사진(일러스트 3종 또는 업로드) / RSVP·계좌 토글
2. `내 청첩장 완성하기` → 감성 모바일 청첩장 뷰로 즉시 전환(카운트다운·인사말·예식정보·갤러리·RSVP·계좌·방명록·큰 글씨·당일 퀵패스)
3. 완성 뷰 하단 고정 바: **청첩장 링크 공유** / **수정하기**(만들기 화면으로 복귀, 값 유지)
4. 링크를 받은 사람은 **받은 사람 모드**(수정 바 없음)로 같은 청첩장을 봅니다.

### 8.1-1. 입력칸 레이아웃 · 반반 복귀 링크 (2026-12-08)
- **날짜·시간(2열) 금지 규칙**: iOS Safari/WKWebView의 `input[type="date"]`·`input[type="time"]`은 네이티브 컨트롤 고유 최소 폭이 커서 2열 그리드 안에서 카드 밖으로 밀려납니다(사용자 지적: "모바일에서 시간 부분 깨져").
  - 적용: `.bd-row > *`·`.bd-field`에 `min-width:0`, 입력칸에 `width:100%;max-width:100%;box-sizing:border-box`
  - 480px 이하는 **`.bd-row.bd-row-date{grid-template-columns:1fr}` 1열**(390px에서 칸 폭 326px). PC(1440)은 2열(177.5px) 유지
  - 공통: `assets/banban-app.css`의 `input[type=date|time|datetime-local|month]{min-width:0;max-width:100%;box-sizing:border-box}`
- **반반으로 돌아가기**: 만들기 화면 상단 `.bd-top > .bb-home`, 완성 화면 하단 `.ownerbar > a.bb-home`. **하객 모드(`#c=`)에서는 `ownerbar` 자체가 숨겨지므로 반반 링크도 노출되지 않습니다.**
- 검수(Playwright WebKit): 390×844·375×667·360·320에서 날짜·시간 칸이 카드 안(`rect.right <= card.right`)·내부 넘침(`scrollWidth <= clientWidth`) 0, 네이티브 고유폭 200px 에뮬레이션에서도 카드 안.

### 8.2 링크 페이로드 (`#c=`)
```
https://banban.co.kr/apps/wedding-invite/#c=eyJnIjoi…   ← base64url(JSON)
```
| 키 | 의미 | 키 | 의미 |
|---|---|---|---|
| `g` | 신랑 이름 | `b` | 신부 이름 |
| `d` | 예식 날짜 `YYYY-MM-DD` | `t` | 시간 `HH:MM` |
| `v` | 예식장 | `h` | 홀 |
| `a` | 주소 | `m` | 모시는 글 |
| `r` | RSVP 노출 0/1 | `ac` | 계좌 안내 노출 0/1 |
| `gb`/`gn` | 신랑측 은행/계좌 | `bb`/`bn` | 신부측 은행/계좌 |
| `ps` | 일러스트 프리셋(`garden`/`sunset`/`night`) | | |

- 업로드 사진은 **URL에 담지 않습니다**(용량·개인정보). 사진은 `FileReader` → `canvas`로 최대 1100px·JPEG 0.82 축소 후 `localStorage['banban_wedding_cfg_v1']`에만 저장되고, 링크를 받은 사람에게는 선택한 일러스트가 보입니다.
- 운영 확장 시: 사진은 R2/S3 업로드 후 `image_url`만 페이로드에 넣고, 계좌번호는 서버 저장 + 조회 토큰 방식 권장.

### 8.3 프라이버시 — RSVP **Zero-Data** (2026-12-03 확정)
- **참석 여부는 서버·DB·Supabase·브라우저 어디에도 저장하지 않습니다.** 입력 후 `[문자로 보내기]`(`sms:` 본문 프리필) 또는 `[카톡용 메시지 복사]`로 하객의 폰에서만 전달됩니다.
- 별도 알림톡 가입·연동 없음. 신랑·신부는 문자/카톡으로 받습니다.
- 청첩장 내용(이름·일시·장소·계좌)은 계속 `#c=` URL에만 담습니다. 서버에 저장하지 않아 주소가 길어집니다.
  - 상용에서 짧은 주소가 필요하면 **7일 후 자동 만료되는 익명 캐시**(`banban.co.kr/w/{6자리}`)를 별도 선택지로 둡니다(참석 여부·연락처는 저장하지 않음).
- 하객 화면에서 반반 브랜드 푸터·광고·FAQ를 제거했습니다(순수 청첩장 화면).
- 방명록은 하객 기기 `localStorage`에만 저장됩니다(서버 전송 없음). 상용에서 서버 방명록을 쓰려면 별도 동의·보유기간이 필요합니다.

---

## 9. 배너 · 팝업 다중 목록 스키마 (Banner & Promo, 2026-12-08 개편)

상단 띠배너와 중앙 팝업을 **각각 여러 개 등록**해 두고, 그중 **오늘 조건을 만족하는 1개**만 프론트에 노출합니다.
기본값은 **빈 배열**이라 아무것도 등록하지 않으면 프론트에 아무것도 뜨지 않습니다.

### 9.1 데이터 구조 (`store:v2` 안의 `promo`)

```jsonc
"promo": {
  "version": 2,
  "ribbons": [                       // 상단 띠배너 목록 (order 가 작을수록 먼저)
    {
      "id": "rb_lq3k8x2a",           // 항목 고유 ID — 팝업 숨김 키·감사 로그에 쓰인다(변경 금지)
      "on": true,                    // 노출 스위치
      "title": "이번 주 새 플레이 3종이 열렸어요",   // 관리용 제목 = 화면에 보이는 문구
      "body": "",                    // 배너에서는 미사용(팝업 본문용 칸)
      "image": "https://cdn.banban.co.kr/banner/2026-week49.jpg", // 선택
      "link": "https://banban.co.kr/apps/",                     // 선택
      "target": "_self",             // _self | _blank
      "from": "2026-12-08",          // 선택 · 비우면 제한 없음
      "to": "2026-12-31",            // 선택 · 비우면 제한 없음
      "order": 1,                    // 노출 우선순위(작을수록 먼저)
      "updatedAt": 1765000000000,
      "bg": "#17161B",               // ribbon 전용 스타일
      "color": "#FFF7EC"
    }
  ],
  "popups": [                        // 중앙 팝업 목록 (같은 필드 + body 사용, bg·color 없음)
    {
      "id": "pp_lq3k9ab1",
      "on": true,
      "title": "반반 오픈 기념 이벤트",
      "body": "첫 방문하신 분께 새 플레이 3종을 먼저 보여 드려요.",
      "image": "",
      "link": "https://banban.co.kr/event",
      "target": "_blank",
      "from": "",
      "to": "",
      "order": 1,
      "updatedAt": 1765000000000
    }
  ]
}
```

| 필드 | 형식 | 설명 |
|---|---|---|
| `id` | string | 항목 고유 ID(`rb_`·`pp_` + 난수). 팝업 숨김 키와 감사 로그가 이 값을 쓴다 |
| `on` | boolean | 노출 스위치. **기본 `false`** — 켜야 프론트에 나온다 |
| `title` | string | 관리용 제목이면서 화면에 보이는 문구(배너) / 팝업 제목 |
| `body` | string | 팝업 본문(줄바꿈 `\n` 허용). 배너에서는 비워 둔다 |
| `image` | string | 이미지 URL 또는 업로드 dataURL |
| `link` · `target` | string | 클릭 이동 주소와 창(`_self`·`_blank`) |
| `from` · `to` | `YYYY-MM-DD` | 노출 기간. 비우면 제한 없음(`from ≤ 오늘 ≤ to`) |
| `order` | number | 노출 우선순위. 작을수록 먼저, 같으면 먼저 등록한 항목 |
| `updatedAt` | epoch ms | 마지막 수정 시각 |

### 9.2 프론트 노출 규칙 (`assets/banban-app-core.js`)

| 종류 | 조건 | 노출 |
|---|---|---|
| 상단 띠배너 | `on === true` · (`title` 또는 `image` 있음) · 기간 안 · 이 세션에서 ✕를 누르지 않음 | 조건을 만족하는 **가장 order 가 작은 1개** |
| 중앙 팝업 | `on === true` · (`title` 또는 `image` 있음) · 기간 안 · `오늘 그만 보기`를 누르지 않음 · 이 세션에서 ✕를 누르지 않음 | 조건을 만족하는 **가장 order 가 작은 1개** |

- 닫기 동작
  - 띠배너 ✕ → `sessionStorage['banban_ribbon_off_{id}']='1'` (그 세션 동안 그 배너만 숨김)
  - 팝업 ✕ · 배경 클릭 · ESC → `sessionStorage['banban_popup_off_{id}']='1'`
  - 팝업 **[오늘 그만 보기]** → `localStorage['banban_popup_hide_{id}'] = 'YYYY-MM-DD'` (그날 하루 숨김, 다음 날 자동 해제)
  - 한 번 닫으면 같은 방문에서 다음 팝업을 이어서 띄우지 않는다.
- 모달 잠금은 기존 규칙 그대로 `setLock('promo', …)`(열린 것 id 목록 방식) — 닫으면 잔여 잠금 0, ESC는 최상단 팝업만 닫는다.
- 렌더 위치: `index.html`의 `#bbRibbon`(본문 최상단)·`#bbPromoPop`(모달 컨테이너). 둘 다 `hidden` 기본.
- 띠배너가 뜨면 `--bb-ribbon-h`에 높이를 넣어 우측 상단 문의 버튼이 가리지 않게 내려간다.

### 9.3 어드민 `[배너·팝업]` (`admin.html` · `assets/banban-admin.js`)

| 기능 | 내용 |
|---|---|
| 목록 | **① 상단 띠배너**와 **② 중앙 팝업**을 카드 목록으로 분리. 썸네일·상태 배지·순서·기간·링크 표시 |
| 등록 | `[+ 배너 등록]` / `[+ 팝업 등록]` → 모달(문구/제목·본문·이미지 파일 업로드·URL·링크·열기·기간·노출 ON) → `[저장]` |
| 수정 | 행의 `[수정]` → 같은 모달에 기존 값 채움(이미지 dataURL은 파일 칸이 아니라 미리보기로) |
| 삭제 | 행의 `[삭제]` → 확인창 → 삭제. 직전 상태는 스냅샷에 남아 **최근 변경 기록**에서 되돌릴 수 있다 |
| 노출 | 행의 `노출 ON/OFF` 토글. 문구·이미지가 없으면 켜지 않고 모달을 연다 |
| 순서 | `▲`/`▼` — 순서 값을 1..n 으로 정리한 뒤 이웃과 맞바꾼다(맨 위 ▲·맨 아래 ▼ 비활성) |
| 상태 배지 | **노출 중**(on+기간 안) / **예약 대기**(on+시작일 전) / **기간 종료**(on+종료일 후) / **꺼짐**(on=false) |
| 권한 | `super_admin`·`editor` 모두 허용, `viewer`는 탭 자체가 보이지 않고(해시로 열어도 패널 숨김) 저장 시 차단 |
| 롤백 | 스냅샷(`history:v1`)에 `promo` 전체가 함께 저장돼 `[이 버전으로 롤백]`으로 배너·팝업 목록도 되돌아간다 |

### 9.4 예전 저장본 마이그레이션

- 2026-12-08 이전 저장본은 `promo.ribbon`·`promo.popup` **단일 객체**였습니다.
- `banban-data.js`의 `BANBAN_PROMO.normalize()`가 단일 객체를 **배열 1번 항목**으로 옮기고(`text` → `title`, `id` 자동 발급) `version: 2`로 맞춥니다. 프론트·어드민 모두 저장본을 읽을 때 이 함수를 거치므로, 켜 두었던 배너·팝업이 사라지지 않습니다.
- 이미 배열이면 항목 필드만 보정하고 **배열·항목 참조를 그대로 유지**합니다(수정·삭제가 엉뚱한 사본에 적용되지 않도록).
- 새로 만드는 기본값은 `{ version: 2, ribbons: [], popups: [] }` — 빈 목록입니다.

### 9.5 화보·이벤트 슬롯으로 확장할 때

`ribbons`·`popups`와 같은 모양의 배열을 하나 더 두고 `type`별 렌더러를 붙이면 됩니다(현재 미구현, 데이터만 호환).

```jsonc
"slots": [
  { "id": "slot_open_event", "type": "feature", "on": false, "title": "…", "body": "…",
    "image": "…", "link": "…", "target": "_blank", "from": "2026-12-01", "to": "2026-12-31",
    "order": 1, "audience": "all" }
]
```

## 10. Cloudflare Pages 배포

1. GitHub Pages 저장소 → Cloudflare Pages 프로젝트 연결
2. Build command: 없음 / Output directory: `onetap-lab/v2`
3. 커스텀 도메인: `banban.co.kr`, `www.banban.co.kr` → 301로 apex 통합
4. 환경변수
   - `ADMIN_TOKEN` / Cloudflare Access `AUD_TAG`·`TEAM`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (서버 전용, 절대 클라이언트 노출 금지)
   - `ADSENSE_CLIENT`, `GA4_ID`
5. `_headers`
```
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
/admin.html
  X-Robots-Tag: noindex, nofollow
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/apps/*
  Cache-Control: public, max-age=3600
```
6. KV 바인딩: `BANBAN_KV` (plays, stats, ref, role, promo) · R2: `BANBAN_R2` (업로드 패키지·청첩장 사진)
7. **정적 자산 버전** — 모든 HTML의 `<script src>`·`<link href>`에 `?v=20261204f`가 붙어 있습니다. 자산을 고치면 이 값을 올려 주세요(`/assets/*`에 `immutable`을 걸 때는 같을 값이면 브라우저가 옛 파일을 계속 사용)

### Supabase 스키마 (기획단 테스트 = `banban_kv` 1개)

```sql
create table if not exists public.banban_kv (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.banban_kv enable row level security;
-- ★ 필수: grant가 없으면 PostgREST가 `401 / 42501 permission denied`로 거절합니다(RLS 정책과 별개)
grant usage on schema public to anon;
grant select, insert, update, delete on public.banban_kv to anon;
-- 내부 테스트용: anon 읽기/쓰기 허용 (상용에서는 서버 role로만 쓰기)
create policy banban_kv_read   on public.banban_kv for select using (true);
create policy banban_kv_insert on public.banban_kv for insert with check (true);
create policy banban_kv_update on public.banban_kv for update using (true) with check (true);
create policy banban_kv_delete on public.banban_kv for delete using (true);
do $$ begin
  alter publication supabase_realtime add table public.banban_kv;
exception when duplicate_object then null; end $$;
```

- 키: `store:v2`(플레이·배너), `legal:v1`(약관/FAQ), `history:v1`(스냅샷)
- 상용(회사 DB)에서는 `plays`, `promo_slots`, `legal_docs` 테이블로 나누고 **쓰기는 서버에서만** 허용합니다.
- 담당자 성과는 `events.src = 'ref:'||담당자ID`로 조회 (통계는 상용에서 `/api/track`).

---

## 11. 광고·분석·검색 등록 체크리스트

### 애드센스
- [ ] `banban.co.kr` 소유 확인 및 사이트 승인
- [ ] `ads.txt` 배포
- [ ] `#bbAd` 영역에 광고 단위 삽입(13개 앱 공통, 앱당 1슬롯)
- [ ] 개인정보처리방침에 쿠키·제3자 광고 고지(반영됨)
- [ ] `?mode=pumss`·`?ref=` 유입은 광고 숨김 유지

### GA4
- [ ] 속성 생성 → `G-XXXXXXXXXX`
- [ ] 권장 이벤트: `play_open`(slug), `share`(slug, how), `special_click`, `banner_click`, `ref_visit`(ref_id)
- [ ] `?ref=` → 사용자 속성 `referrer_partner` 전달

### Search Console · 네이버 서치어드바이저
- [ ] 도메인 속성/사이트 등록, `sitemap.xml`·`robots.txt` 제출
- [ ] 색인 요청: `/`, 13개 `/apps/*/`
- [ ] OG 이미지 1200×630 이상으로 교체, 카카오 공유 캐시 초기화(공유 디버거)
- [ ] canonical·`og:url`·`og:image` 도메인을 `https://banban.co.kr/` 로 일괄 치환 (DEV_HANDOFF 6-0)

---

## 12. 보안·개인정보

- 업로드 ZIP: `../` 차단, 실행 파일 거부, HTML은 `sandbox` iframe 미리보기
- 어드민: Cloudflare Access(사내 메일 OTP/SSO) + 서버 role 검증(6.3·6.4)
- 통계: IP 원본 저장 금지, `vid`는 익명 난수, 90일 후 집계값만 보관
- 편지·연말정산·청첩장 입력은 **서버로 전송하지 않음**(URL 파라미터/로컬 처리) — 현 구조 유지
- 데모 비밀번호·시드 관리자 계정은 운영 배포 시 제거
- CSP 예시
```
default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline';
script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://www.googletagmanager.com;
frame-ancestors 'self' https://pumss.co.kr https://*.pumss.co.kr;
```

---

## 13. QA 체크리스트 (배포 전)

### 화면·링크
- [ ] 1440 / 390에서 `index.html`·`admin.html`·13개 앱: 콘솔 에러 0
- [ ] 깨진 이미지 0(`naturalWidth > 0`), 404 응답 0, 빈 링크(`href=""`) 0
- [ ] 모바일: 헤더 우측 여백(햄버거) ≥20px, 카테고리 알약 좌우 여백 20px, 카드 테두리 `1px #E8E3DA`
- [ ] `20+` 문구 0건
- [ ] 개인정보·가족·생일 패턴 grep 0건 (사내 QA 스크립트 `qa_privacy.py`의 패턴 목록 사용 — 실명·생년월일·가족 이름·개인 핸들)

### 공유·팝업
- [ ] PC 카드 클릭 → 460×820 팝업, 차단 시 토스트
- [ ] 팝업 안 푸터 `반반 홈` → 메인 창 복귀 + 팝업 닫힘
- [ ] 팝업 안 `개인정보처리방침` → 새 탭
- [ ] PC 카드 `링크 복사` → 클립보드에 절대 URL, 토스트 문구
- [ ] 모바일 공유 → OS 공유 시트

### 어드민
- [ ] 플레이 행 `[ZIP]` → 내려받은 `.zip`을 Python `zipfile`로 열어 파일 수·`index.html`·`manifest.json`·하위 폴더(`vendor/…`) 확인 → 같은 ZIP을 어드민에 재업로드해 경로 유지 확인
- [ ] `[+ 새 플레이]`에서 테스트 ZIP을 올려 **제목·slug·부제·설명·카테고리·썸네일·실행 주소 7칸 자동 채움** 확인
- [ ] `[임시저장(비공개)]` → 목록에 **비공개**, 프론트 목록엔 없음, `index.html?preview={slug}` 로만 보임 → 행 `삭제`로 원복
- [ ] 같은 slug ZIP을 `[+ 새 플레이]`에서 한 번 더 → `confirm` **취소** = 저장 안 됨 / **확인** = 카드 1개 유지·순서·고정·제목 유지
- [ ] 플레이 관리 맨 아래 **패키지 보관함**의 `[ZIP]` → 등록 때와 같은 파일 수인지
- [ ] `+ 새 플레이` → 모달에서 제목·슬러그·설명·카테고리·카드색·**실행 URL** 입력 → 등록 → 행에 URL 표시
- [ ] 실행 URL 없이 제출하면 등록이 막히고 안내 문구 표시
- [ ] 등록한 카드를 프론트에서 클릭 → **입력한 URL이 그대로 팝업**으로 열림
- [ ] 행에서 URL 수정 → 프론트 카드 클릭 시 바뀐 URL로 열림
- [ ] 행 `삭제` → 확인 후 목록·프론트에서 제거
- [ ] 로그인 게이트: 오답 → 흔들림+경고, 정답 → 역할 진입
- [ ] 세 역할에서 탭·버튼 노출/잠금이 6.2와 일치
- [ ] 순서 ▲/▼·번호 입력 → 프론트 즉시 반영
- [ ] 스페셜 공개+고정 → 프론트 상단 골드 쇼케이스
- [ ] 관리자 초대/정지/삭제 → 목록·localStorage 반영, 새로고침 후 유지
- [ ] 배너·팝업 빈 목록 → 프론트에 아무것도 없음 / 등록+ON → 띠·팝업 노출(여러 개면 순서 1개) / ✕·ESC 닫으면 잠금 0, `오늘 그만 보기`는 그날 하루 숨김
- [ ] 로그아웃 → 게이트로 복귀

### 청첩장
- [ ] 폼 입력 → `완성하기` → 완성 뷰 전환(이름·일시·장소·인사말·사진 반영)
- [ ] 링크 복사 → 새 탭에서 받은 사람 모드로 동일 내용
- [ ] 수정하기 → 만들기 화면 복귀(값 유지)
- [ ] RSVP·계좌 토글 OFF 시 해당 섹션 숨김
- [ ] 가상 인물·연락처만 존재

---

## 14. 마이그레이션 순서 (프로토타입 → 운영)

1. Cloudflare Pages 배포(도메인 연결, HTTPS)
2. Worker + KV로 `GET /api/plays` 읽기 전용 연결 → 프론트 `loadStore()`를 fetch로 교체
3. 어드민 저장을 `PUT /api/plays`·`PUT /api/plays/order`로 교체(localStorage는 오프라인 캐시)
4. Cloudflare Access 적용 + `/api/me` 역할 연동 → **데모 비밀번호 제거**
5. `/api/track` 연결 → localStorage 이벤트를 배치 전송으로 교체
6. R2 + `/api/admin/upload` 연결
7. `/api/promo` 연결 → 슬롯 배열(v2) 렌더러 추가
8. AdSense·GA4·Search Console·네이버 등록
9. `?ref=담당자ID` 링크 발급 + 담당자별 성과 대시보드

---

## 15. [로드맵] 반반 톡(BANBAN TALK) 다채널 공유 & 보안 아키텍처

> 상태: 시안 및 아키텍처 설계 완료 (모션 영상: `idea-gallery/assets/banban-talk-flow.mp4`)  
> 연동 시점: `banban.co.kr` 실서버(Supabase Realtime / Cloudflare Workers) 구축 시 2단계 기능 탑재

### 15.1 공유 채널별 제어 구조
1. **1:1 비공개 모드 (문자 SMS · 카톡 1:1 · 인스타 DM)**
   - 방장 1명 + 손님 1명 전용 입장 (제3자 진입 시 "이미 연결된 방입니다" 안내 및 감상 전용 락).
2. **1:N 개별 서랍 모드 (인스타 스토리 · 페이스북 피드)**
   - 단일 링크로 다수가 유입되어도, 방장 화면에는 "친구 A", "친구 B" 개별 탭으로 분리되어 1:1 대화 유지 (인스타 '무엇이든 물어보세요' 형식 취합).
3. **공개 단체 파티룸 모드**
   - 모임·동아리용 다자간 동시 입장 및 공용 모션 발사.

### 15.2 법적 리스크 0% 보안 장치
- **파일·사진·동영상 업로드 원천 차단 (0%)**: 입력창에 파일 첨부 기능 배제. 음란물·불법 복제·악성코드 유포지 악용 위험 원천 제거.
- **외부 URL 차단 (피싱 방지)**: 미승인 외부 링크 전송 차단.
- **화이트리스트 링크 생태계**: `banban.co.kr/*`, `pumss.co.kr/*`, `vmpictures.com/*` 등 어드민 승인 도메인만 풍성한 대화형 카드로 렌더링.
- **'+' 서랍 [반반 플레이 같이하기]**: 반반 내부 13개 플레이(도미노, 고민블랙홀, 1분 수어 등)를 1초 만에 대화방에 공유해 내부 순환 플라이휠 형성.
- **비속어·유해어 필터링**: 실시간 마스킹(`***`) 및 전송 거부.
- **`[🚨 신고 및 즉시 나가기]`**: 신고 누적 시 방 즉시 폭파 및 세션 차단.
- **서버 무저장 (Zero-Data)**: 24시간 후 대화 자동 삭제(휘발성 비밀방), 개인정보보호법상 보관 리스크 배제.

---

## 16. [기획단 테스트용] Cloudflare + Supabase 무료 연동 5분 가이드

> 전체 단계별 상세 화면 안내 및 복사 양식: [`SETUP_GUIDE.md`](./SETUP_GUIDE.md) · [`setup.html`](./setup.html)

1. **Supabase 가입 (2분)**: GitHub 계정 로그인 → `banban` 프로젝트 생성 (`Northeast Asia (Seoul)`) → `Project URL` 및 `anon public` 키 확보
2. **Cloudflare 가입 & Pages 연동 (3분)**: `lookbw2010@gmail.com` 가입 → `Workers & Pages` → `Connect to Git` → `lookbw2010.github.io` 연결 → `Save and Deploy`
3. **카드 등록 0번**: 두 서비스 모두 무료 티어로 진행, 추가 크레딧 소모 0.
4. **테스트 URL**: 배포 완료 시 `https://[프로젝트명].pages.dev/onetap-lab/v2/`에서 실시간 DB 및 ZIP 업로드 테스트 진행.

### 16.1 어드민 엔진-데이터 분리 (투트랙 관리) 로드맵
- **단일 이벤트·미니게임 (도미노·고민블랙홀 등)**: 기존대로 `[+ 새 플레이]`에서 **ZIP 업로드 / 슬러그 지정 URL**로 1회 등록.
- **수시 업데이트형 플레이 (1분 수어·빅넘버월드 등)**: 엔진(Three.js 3D 손 모델 + MediaPipe 채점기)은 1회만 등록하고, 추가되는 단어·관절 각도 JSON·퀴즈 팩은 어드민 `[콘텐츠 데이터 관리]` 탭 → Supabase DB 테이블 행 추가로 ZIP 재업로드 없이 즉시 반영.
- **1분 수어 모션 아키텍처**: `idea-gallery/assets/sign-language-flow.mp4` (카메라 없이 3D 감상 → 버튼 탭 시에만 카메라 ON → 21관절 채점 → 94% 인증 카드 공유, 초기 5~10개 대표 동작 후 무제한 확장).

---

## 17. 문의

- 서비스·기획: 반반 BANBAN · pumss@pumss.co.kr
- 스페셜·품스 연동: 품스(PUMSS) 제휴 창구

### 17.1 문의 팝업 (`assets/banban-contact.js`)
- `mailto:` 링크를 누르면 OS 기본 메일 앱을 찾느라 앱 선택창이 뜨는 문제 때문에 만들었습니다. 이제 화면 어디서든 문의는 **팝업**으로 열립니다.
- 구성: `pumss@pumss.co.kr` 표시 + `[주소 복사]` → `제목`·`내용` 입력 → `[내용 복사하기]` / `[메일 앱으로 열기]`.
- **개인정보 0바이트**: 입력값을 서버·DB·localStorage 어디에도 저장/전송하지 않습니다. 메일 앱은 사용자가 `[메일 앱으로 열기]`를 누를 때만 열립니다(`mailto:` 프리필).
- 붙이기: 페이지에 `<script src="…/assets/banban-contact.js"></script>` 한 줄 + 버튼에 `data-bb-contact data-subject="[반반] OO 문의"`. 기존 `mailto:pumss@pumss.co.kr` 링크·어드민이 저장한 약관 본문 안의 mailto 링크도 자동으로 팝업으로 바뀝니다.
- 스타일은 파일 안에서 `<style>`로 주입되므로 별도 CSS 불러오기가 필요 없습니다.
