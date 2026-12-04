# 반반(BANBAN) V2 — 개발팀 1페이지 퀵가이드

> **상용 배포(`banban.co.kr`)는 Cloudflare·Supabase가 아니라 회사 기존 서버·DB 기준입니다.**
> 지금 연결된 Cloudflare Pages + Supabase는 **기획단이 서로 다른 PC·휴대폰에서 실시간으로 확인하기 위한 테스트 환경**입니다.
> 화면·기능은 상용에서도 그대로 쓰고, **저장소 주소(`assets/banban-supabase.js`)만 회사 API로 바꾸면** 됩니다.

최종 갱신: 2026-12-04 (7차 수정 반영) · 상세 내역은 [`DEV_REFERENCE.md`](./DEV_REFERENCE.md)

---

## 0. 이번(12/04) 반영 요약

### 7차 (12/04 오후 · 어드민이 계속 `오프라인`으로 뜨던 문제)

| # | 제보 | 원인 | 반영 |
|---|---|---|---|
| 1 | "PC 엣지 어드민 상단이 여전히 `● 오프라인 · 이 기기 저장소로만 동작`" | **정적 스크립트에 버전 파라미터가 없어** 브라우저가 예전 `banban-supabase.js`를 캐시로 물고 있을 수 있음 | `admin.html`·`index.html`·`faq/privacy/terms/setup.html`·13개 플레이의 `<script src>`·`<link href>` **전부에 `?v=20261204d`** 부여. 앞으로 자산을 고칠 때는 이 값을 올리면 됩니다 |
| 2 | (같은 제보) 원인을 화면에서 바로 알 수 없음 | `fetchJson`의 `.catch`가 **모든 실패를 `오프라인 · 이 기기 저장소로만 동작`으로 뭉갬** | 실패 사유를 문구에 표시 — `연결 실패 (네트워크·도메인 응답 없음) · 이 기기 저장소로만 동작`. 8초 타임아웃(`AbortController`) 추가, `401/403 권한 오류`, `404/PGRST205 테이블 없음`, **`540 프로젝트 일시정지`** 를 따로 구분 |
| 3 | (같은 제보) "원인 확인이 안 된다" | — | 어드민 **설정 → Supabase 실시간 연동 → `[연결 테스트]`** 버튼 신설. `HTTP 상태 · 코드 · 사유 · 응답시간 · 실제 요청 URL`을 한 줄로 표시(`BANBAN_SB.diagnose()`) |
| 4 | (같은 제보) CORS preflight 점검 | `pull()`이 `cache:'no-store'`를 쓰고 있었음 — 실측해 보니 브라우저가 `Cache-Control`/`Pragma` 요청 헤더를 붙이지만 Supabase CORS는 그대로 허용함 | **`cache:'no-store'` 유지**(GET 캐시 우회, 200/401 정상). 대신 URL에 임의 파라미터(`_=timestamp`)를 붙이는 방식은 **PostgREST가 `400 PGRST100`으로 거절**하므로 사요하지 않습니다. 헤더는 `apikey` 하나만 유지(`Authorization` 없음) |
| 5 | "모바일은 왜 순서 바꾼 게 적용이 안 되냐" | **프런트 `index.html`이 `banban-supabase.js`를 아예 로드하지 않아** `window.BANBAN_SB`가 없었음 → 앱 코어의 `if (SB)` 블록이 통째로 건너뛰어져 프런트는 영원히 localStorage만 사용 | `index.html`에 `banban-supabase.js` 로드 추가(→ 이제 프런트도 `store:v2`·`legal:v1`을 클라우드에서 받아옴) |
| 6 | (진단 결과) 오프라인의 **실제 원인 ①** | 코드에 박혀 있던 Project URL의 철자가 틀렸습니다 — `dptvyzqpkgae**p x m**fmfwn`(m) → 실제 `dptvyzqpkgae**p x n**fmfwn`(n). 호스트가 아예 없어(NXDOMAIN) 매 요청이 실패했습니다 | 주소를 전부 정정(`banban-supabase.js`·`DEV_HANDOFF.md`·`SETUP_GUIDE.md`). 정정 후 DNS 정상(`172.64.149.246`), REST 응답 확인됨 |
| 7 | (진단 결과) 오프라인의 **실제 원인 ②** | 주소를 고쳐도 `HTTP 401 · code 42501 permission denied for table banban_kv` — 테이블은 있지만 `anon` 역할 테이블 권한이 없습니다(아래 SQL의 `grant ... to anon` 두 줄 누락) | 본문 §2 SQL에 `grant usage on schema public to anon;`·`grant select, insert, update, delete on public.banban_kv to anon;` 추가(어드민 `[테이블 생성 SQL 복사]`에도 반영). **SQL Editor에서 한 번 다시 Run해야 동기화됩니다** |

### 6차 (12/04 · 아이폰에서 아래로 스크롤하면 카드가 갑자기 커지며 버벅이던 문제)

| # | 제보 | 원인 | 반영 |
|---|---|---|---|
| 1 | "아이폰(카톡 인앱·사파리)에서 TypoPop을 내리면 크리스마스 카드가 갑자기 커지면서 화면이 버벅거린다" | 카드 폭을 `calc((100dvh - 358px) * .8)`로 잡고 있었습니다. `100dvh`는 **주소창·툴바가 접히는 순간 값이 커지는** 단위라, 스크롤할 때마다 카드가 244.8px → 312px(+27%)로 커지고 아래 버튼이 84px 밀렸습니다 | 카드·무대 크기의 기준을 **한 번 재서 고정한 앱 높이 `--app-h`**(`assets/app-height.js`)로 교체. 스크롤해도 카드 244.8×306px 그대로, 버튼 위치·문서 높이 불변 |
| 2 | "다른 플레이도 같은 현상 없는지 전부 확인해서 자연스럽게 스크롤되도록" | 같은 원인이 6개 더 있었습니다 — 컨테이너 `min-height:100dvh`(big-word·big-number·orbit-story·same-picture·tax-refund·spot-difference) + **`@media (max-height:700~740px)` 압축 스타일**이 툴바 접힘에 함께 뒤집혀 글자 크기까지 바뀌던 문제 | 문서 스크롤 페이지 **7곳**을 `--app-h` 기준으로 통일하고, 세로 압축 규칙을 `html.h-lt700` 같은 **고정 클래스**로 바꿔 스크롤 중에 뒤집히지 않게 했습니다. 전체화면 고정 5종은 스크롤이 없어 `100dvh` 유지(의도된 사양) |
| 3 | "PC·모바일 전수 QA" | — | 메인 + 13개 플레이 × 아이폰(390×664) · PC(1280×800): **주소창 접힘 시뮬레이션(높이 +84px)에서 크기가 변하는 카드·무대 0개**, 실제 스크롤 중 크기 변화 0개, 가로 넘침 0, 콘솔 에러 0 |
| 4 | (덤) 크리스마스 씬 점검 | — | 카드 안에서 상단 캡션·별이 잘리지 않음(`getBBox` 14개 모션 전수 확인, christmas bbox y=24.6~478 / viewBox 500). 씬 1프레임 갱신 비용 0.008ms로 리페인트 부담 없음. 아래 안내문을 읽으러 스크롤해 **무대가 화면 밖으로 나가면 애니메이션을 멈춰** 스크롤이 끊기지 않게 했습니다(돌아오면 시간 축 그대로 이어서 재생) |

**개발팀이 지켜야 할 규칙 (한 줄)** — 문서가 스크롤되는 페이지에서는 **`dvh`·`vh`로 카드·무대·컨테이너 높이를 잡지 말고 `height:var(--app-h, 100vh)`**, 화면 높이에 따른 분기는 `@media (max-height:…)` 대신 `html.h-lt700 / h-lt720 / h-lt740 / h-ge900` 클래스를 씁니다. 상세는 `DEV_REFERENCE.md` **4.5**.

### 5차 (12/03 오후 · 미리보기 → 바로 공유가 끊기던 흐름)

| # | 요청 | 반영 |
|---|---|---|
| 1 | "겉과 속에서 미리보기 한 다음에 공유가 되어야하는 거 아니야?" — 시트의 `[미리보기]`를 누르면 시트가 닫히며 `[비밀 링크 복사]`도 같이 사라져 다시 `[직접 쓰기]`를 열어야 했음 | `apps/spin-flip` — 미리보기로 들어가면 하단 액션 바가 **[뒤집기] [✏️ 다시 수정] [🔗 비밀 링크 복사]** 로 바뀝니다(390px에서도 한 줄). 90° 돌려 확인하고 그대로 복사 → `[다시 수정]`으로 시트 재진입(입력값 유지). 시트에서 바로 공유한 뒤에도 같은 바가 남습니다 |
| 2 | "별빛 편지도 똑같은 오류" (같은 구조) | `apps/star-letter` — 미리보기 후 잠긴 화면 하단에 **[✏️ 다시 수정] [🔗 비밀 링크 복사]**, 돌려서 편지를 연 뒤에는 편지 아래 같은 두 버튼(이때 `다시 돌리기`·`나만의 편지 만들기`는 숨김) |
| 3 | "나머지 플레이에도 같은 패턴이 있는지 전수 확인" | `zoom-letter`(만든 뒤 하단 바가 계속 `만든 편지 공유하기`) · `birthday-domino`(하단 CTA `만든 도미노 공유하기` 유지) · `orbit-story`(`이 궤적 링크 복사` 상시) · `wedding-invite`(미리보기 뒤 `수정`·`링크 공유` 둘 다 있음) · `typopop`·`big-word`(공유 버튼 상시) — **같은 패턴 없음** |
| 4 | (덤) 모바일에서 안내 토스트가 하단 버튼을 가림 | 미리보기 모드에서만 토스트를 액션 바 위로 올림(`body[data-preview="1"]` · `body.pv-on`) |

### 4차 (오후 · PC 카톡 공유 링크에서 `나도 만들기` 누르면 최상단이 아니라 아래쪽)

| # | 요청 | 반영 |
|---|---|---|
| 1 | "PC카톡으로 공유하고 거기서 `나도 만들기` 버튼 클릭했을 때 최상단으로 이동하지 않고 아래쪽에 위치" (회사 직원 동일 증상) | **원인** — ① `typopop/styles.css` 의 `body{overflow-x:hidden}` 이 `body` 를 별도 스크롤 컨테이너로 만들어(overflow-y가 auto로 계산) 휠이 window에 닿지 않았고, ② 받는 사람 화면이 `body` 를 `overflow:hidden` 으로 잠갔다가 `banban-app.js` 가 다시 `overflow-y:auto` 로 되살려 `body{overflow:hidden auto}` 가 남았습니다. 그 상태에서 문서 스크롤바로 내려 둔 위치가 `closeShare()` 뒤에도 남아 제작 화면이 아래쪽에서 열렸습니다. **수정** — `overflow-x:clip` 전환, 받는 사람 화면 잠금을 `html`(루트)로 이동, `closeShare()` 에 `resetScroll()`(즉시·rAF 2회·120ms 보정) 추가, 받는 사람 화면 자체 스크롤화 |
| 2 | "전체 13개 플레이 CSS/HTML 에서 `body{overflow-x:hidden}` 를 전부 찾아 `overflow-x:clip` 으로 정리" | 문서 스크롤 플레이 **2곳**(`typopop`·`big-word`) 전환. 전체화면 고정 5종의 `body{overflow:hidden}` 은 **의도된 사양**이라 유지(내부 시트가 각자 스크롤). 규칙은 `DEV_REFERENCE.md` **4.3** |
| 3 | "PC Chromium 에서 `mouse.wheel` 로 위아래 스크롤이 100% 동작하는지 확인" + "모든 플레이 확실하게 검수" | **1280×800 · 1280×600** 으로 메인 + 13개 플레이 + 약관/개인정보/FAQ 전수: 진입 `scrollY=0`, 세 지점에서 휠 내림·올림 `scrollY=0` 복귀, `overflow-x:hidden` 잔존 0, 콘솔 에러 0. 받는 사람 → 제작 전환 **8개 경로 실제 클릭** 확인(모두 `scrollY=0` · 휠 정상) |
| 4 | (같은 원인 · 덤) 받는 사람 화면이 작은 창에서 잘림 | `#shareview` 를 자체 스크롤 영역으로 바꿔 카드가 넘칠 때 이 안에서 스크롤(1280×600에서 내용 631px > 600px 확인) |

### 3차 (오후 · 모달 닫힘 후 화면 잠김 제보)

| # | 요청 | 반영 |
|---|---|---|
| 1 | "PC 화면이 움직이지 않아. 반반은 어떤 곳 > 팝업: 제휴 문의 > 창닫음. 그 후에 화면이 움직이지 않아" | **원인** — 모달을 겹쳐 열 때마다 스크롤 잠금 횟수를 +1 했는데 닫을 때는 한 번만 -1 해서 숫자가 남았고, `html.bb-scroll-lock`·`body{position:fixed}`가 그대로 남았음. **수정** — 잠금을 '열린 것 id 목록' 방식으로 교체(`assets/banban-app-core.js`). 열린 것이 하나도 없을 때만 풀리므로 닫는 순서와 무관하게 남지 않습니다 |
| 2 | 같은 제보 — ESC로 닫을 때 | 문의 팝업의 ESC가 아래 모달까지 같이 닫히고 잠금이 남았음 → `stopPropagation()` 으로 가장 위에 뜬 팝업만 닫도록 수정 |
| 3 | 전체 모달·팝업 전수 점검 | 프론트 모달 8종 · 중첩(2단·3단) · 문의 팝업 3경로 · 모바일 메뉴 · 해시 모달 · 배너 팝업 · 어드민 모달 3종 · 13개 플레이 `? 플레이 방법` 시트 · 약관/방침/FAQ 문의 팝업 — **PC 1280×800 · 모바일 390×844에서 306항목 전수 통과**(닫은 뒤 잠금 잔여 0·스크롤 동작·배경 클릭·콘솔 에러 0건). 상세는 `DEV_REFERENCE.md` **4.2** |
| 4 | 덤으로 발견해 같이 고친 것 | ① 배너 팝업: 다시 렌더될 때마다 잠금이 쌓이고 ESC 리스너가 중복 등록되던 문제 ② `pageshow`(첫 로드에도 발생)가 배너 팝업·해시 모달의 잠금을 지워 배경이 스크롤되던 문제 ③ 잠금 해제 직후 스크롤 위치가 몇십 px 어긋나던 문제 ④ 어드민 모달 3종: 열려 있는 동안 배경 스크롤 잠금(`html.adm-lock`) |

### 2차 (오후 · 시연 전 긴급 수정 5건)

| # | 요청 | 반영 |
|---|---|---|
| 1 | Supabase가 계속 `오프라인 · 이 기기 저장소만 동작` | `assets/banban-supabase.js` 의 `Authorization: Bearer <publishable key>` 헤더 **삭제** → `apikey` 헤더로만 요청 (sb_publishable 키는 JWT가 아님) |
| 2 | 카카오톡 공유 미리보기 이미지가 빈 네모 | 13개 플레이 + 메인의 `og:image`·`og:url`·`canonical` 을 **현재 라이브 도메인(`https://lookbw2010-github-io.pages.dev/onetap-lab/v2/`)** 기준으로 교체, `og:image:width/height/alt`·`twitter:image` 추가. 이미지 파일 존재 확인 |
| 3 | PC에서 `pumss@pumss.co.kr` 클릭 시 윈도우 메일 앱 선택창 | `mailto:` 대신 **문의 팝업**(`assets/banban-contact.js`) — 주소 원클릭 복사 + 제목·내용 입력 + `[내용 복사하기]` / `[메일 앱으로 열기]`(누를 때만 메일 앱). **서버·DB·localStorage 저장 0바이트** |
| 4 | 어드민 수정 모달 `[기본 그림]` 이 비어 있음 | 썸네일이 없으면 그 자리에 **이 플레이의 카드 일러스트(코드 그림 또는 `assets/art` 이미지)** 를 그대로 미리보기(`admin.html` + `banban-admin.js`, 미리보기 박스 132×100) |
| 5 | 일부 플레이에 `플레이 방법` 이 없음 | 전체 화면 고정(`overflow:hidden`)이라 푸터가 화면 밖인 **5개 플레이**(도미노·별빛·겉과 속·무한 줌인·고민 블랙홀)에 오른쪽 **`? 플레이 방법` 탭** → 하단 `#bbFoot`(플레이 방법·자주 묻는 질문·반반 홈) 전체 화면 시트. 나머지 **7개는 아래로 스크롤하면 같은 푸터**가 그대로 보인다(본문을 가리지 않도록 탭 없음). 청첩장(`wedding-invite`)은 요청대로 제외 → **12개 전부 열람 확인** |

### 1차 (오전)

| # | 요청 | 반영 |
|---|---|---|
| 1 | Edge에서 개별 플레이 팝업의 약관 클릭 시 또 팝업 | 팝업 안에서는 **부모 메인 창을 이동+포커스 후 팝업 닫기**, 부모 접근 불가 시 **일반 새 탭** |
| 2 | 스페셜 라이선스·샘플 문구에서 LIFE·구단·이지은 제거 | 브랜드·기업 / 가상의 샘플로 일반화 (푸터·약관·모달·카드 alt) |
| 3 | 오픈 전 미리보기(주소 형태) | `?preview=1` · `?preview={고유주소명}` · 실행주소 `?preview=1` + 상단 🔒 안내 바 |
| 4 | 배너 이미지 등록 + 사이즈 가이드 | 띠배너·팝업 **파일 업로드/URL**, 입력칸 아래 **권장 사이즈·용량 안내** |
| 5 | 플레이 수정 롤백 + 저장 버튼 정리 | **최근 10개 자동 백업**, `[복구/롤백]`, `[임시저장(비공개)]` / `[저장 후 공개]` 분리 |
| 6 | 어려운 용어·수정·정렬·페이징 | `슬러그` → **고유 주소명(영문)** + 주소 미리보기, **기존 플레이 [수정] 모달**, 새 플레이 **맨 앞(1번)**, **12개 + [더보기]** |
| 7 | 약관·개인정보·FAQ 어드민 편집 | **`[약관·FAQ 관리]` 탭** → `terms.html` · `privacy.html` · `faq.html` · 메인 모달에 즉시 반영, 최근 10회 되돌리기 |
| 8 | 청첩장 정리 | 하단 반반 푸터·광고 **제거**, RSVP **완전 무저장**(문자/카톡 복사), 초대는 `#c=`만 사용 |
| 9 | iOS 사파리 스크롤 멈춤 | 모달 본문 `flex + min-height:0` 스크롤 수정, iOS 안전 스크롤 잠금, 잘린 화면 세로 스크롤 허용 |
| + | Supabase 실시간 연동 | 플레이·배너·약관/FAQ만 동기화, 테이블/오프라인 시 **localStorage 폴백** |

---

## 1. 지금 열어 볼 주소

| 화면 | 테스트 주소 |
|---|---|
| 프론트 | `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` |
| 어드민 | `.../onetap-lab/v2/admin.html` |
| 약관 · 개인정보 · FAQ | `.../onetap-lab/v2/terms.html` · `privacy.html` · `faq.html` |
| 청첩장 | `.../onetap-lab/v2/apps/wedding-invite/` |
| 상용 목표 | `https://banban.co.kr/` · `/apps/{고유주소명}/` · `/w/{코드}` |

- 어드민 데모 비밀번호(프로토타입 클라이언트 검사): `ncl2026`(슈퍼) · `editor2026`(운영) · `partner2026`(뷰어)
- Zip 업로드·패키지 미리보기는 이 브라우저의 IndexedDB에 보관됩니다.

---

## 2. Supabase — 기획단 실시간 테스트용 (1회만)

**Project URL**: `https://dptvyzqpkgaepxnfmfwn.supabase.co`
**Publishable key**: `sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma` (`assets/banban-supabase.js`에 내장)

Supabase 대시보드 → **SQL Editor** → 아래를 **한 번만** 붙여넣고 Run:

```sql
-- 반반(BANBAN) V2 — 기획단 실시간 테스트용 최소 테이블
create table if not exists public.banban_kv (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.banban_kv enable row level security;
-- ★ 필수: 401 permission denied (42501)가 날 때 이 두 줄이 빠진 것입니다
grant usage on schema public to anon;
grant select, insert, update, delete on public.banban_kv to anon;

drop policy if exists banban_kv_read on public.banban_kv;
create policy banban_kv_read on public.banban_kv for select using (true);

drop policy if exists banban_kv_insert on public.banban_kv;
create policy banban_kv_insert on public.banban_kv for insert with check (true);

drop policy if exists banban_kv_update on public.banban_kv;
create policy banban_kv_update on public.banban_kv for update using (true) with check (true);

drop policy if exists banban_kv_delete on public.banban_kv;
create policy banban_kv_delete on public.banban_kv for delete using (true);

-- (선택) 다른 PC·휴대폰에 즉시 반영되는 실시간 구독
do $$ begin
  alter publication supabase_realtime add table public.banban_kv;
exception when duplicate_object then null; end $$;
```

> ⚠️ `sb_publishable_...` 키는 **JWT가 아닙니다.** 반드시 `apikey` 헤더로만 보내세요.
> `Authorization: Bearer <publishable key>` 를 함께 보내면 Supabase가 요청을 거부해 화면이 `오프라인 · 이 기기 저장소만 동작` 으로 떨어집니다. (12/03 수정)

> ⚠️ 이 정책은 **내부 테스트용**입니다. publishable 키는 공개되는 키라 누구나 읽고 쓸 수 있습니다.
> 상용 전환 시에는 회사 서버에서 **service_role/서버 세션으로만 쓰기**를 허용하세요.

### 저장 키 (개인정보 없음)

| key | 내용 |
|---|---|
| `store:v2` | 플레이 목록·순서·공개 상태·썸네일·배너/팝업 설정 |
| `legal:v1` | 이용약관·개인정보처리방침·FAQ 본문 + 저장 기록(10회) |
| `history:v1` | 플레이·배너 변경 스냅샷(최근 10개) |

- 저장하지 않는 것: **하객 이름·연락처·참석 여부, 청첩장 내용, 통계 원본** (청첩장은 `#c=`만, 통계는 각 기기 localStorage만)
- 상태 확인: 어드민 우측 상단 배지 또는 **설정 → Supabase 실시간 연동 → `[연결 테스트]`**
  - `Supabase 실시간 연결` = 정상
  - `테이블 없음 · SQL 1회 실행 필요` = 위 SQL 미실행
  - `권한 오류 · 키/정책 확인 필요 (401/403)` = 키 오타 또는 RLS 정책 누락
  - `프로젝트 일시정지 · 대시보드에서 Resume 필요 (540)` = 유료 전환/수동 일시정지
  - `연결 실패 (네트워크·도메인 응답 없음)` = 도메인이 DNS에 없거나 네트워크 차단 — **무료 플랜 자동 일시정지 시 주소 자체가 사라집니다**(대시보드 Resume)
  - 어느 경우든 localStorage로 계속 동작(데이터 유실 없음)

---

## 3. 오픈 전 미리보기 (기획단·영업 공유)

| 목적 | 주소 |
|---|---|
| 프론트에서 비공개 포함 전체 보기 | `index.html?preview=1` |
| 프론트에서 특정 플레이만 보기 | `index.html?preview={고유주소명}` |
| 플레이 화면 자체를 비공개로 열기 | `apps/{고유주소명}/?preview=1` |

- 미리보기로 열면 상단에 **🔒 비공개 미리보기 모드** 바가 뜨고, **통계에 집계되지 않습니다.**
- 어드민 각 플레이 행: `[새 창 미리보기]` `[미리보기 주소 복사]` — 주소를 받은 사람만 열 수 있는 링크입니다.
- 일반 방문자에게는 비공개 플레이가 목록에 나오지 않습니다.

---

## 4. 어드민 구조

| 탭 | 하는 일 |
|---|---|
| 플레이 관리 | 공개/고정, ▲▼·번호로 순서, **수정 모달**, **미리보기**, **주소 복사**, **복구/롤백**, **삭제**, 12개 + **더보기**, **최근 변경 기록 10개** |
| 패키지·신규 등록 | ZIP 업로드(manifest·index.html) / 외부 URL 수동 등록 → **맨 앞(1번)** 등록 |
| 스페셜 컬렉션 | 라이선스 상태·만료일·파트너 (수정 모달에서 편집) |
| 실시간 통계 | PV·UV·클릭·열림·공유, 7일 차트, 순위, 유입 경로 |
| 약관·FAQ 관리 | 본문 HTML 편집 → `terms.html`·`privacy.html`·`faq.html` + 메인 모달, 저장 기록 되돌리기 |
| 배너·팝업 | 문구 + **이미지 파일/URL**, 권장 사이즈 안내(1200×120 / 800×1000·800×800, 500KB), 기간·링크 |
| 관리자 계정 · 설정 | RBAC(프로토타입), JSON 백업/복원, **Supabase 상태·SQL 복사·지금 올리기/가져오기** |

- 저장 버튼: **`[임시저장(비공개)]`** = 공개하지 않고 저장 / **`[저장 후 공개]`** = 즉시 공개.
- `플레이 추가·수정·삭제·공개 전환·순서 변경`마다 직전 상태를 **최근 10개**까지 자동 보관합니다.
- `[복구/롤백]`은 그 플레이만, **최근 변경 기록**의 `[이 버전으로 롤백]`은 전체(플레이+배너)를 되돌립니다.
- 제목·설명·고유 주소명·실행 주소·카테고리·썸네일은 **`[수정]` 모달**에서 모두 바꿀 수 있습니다.
- **[수정] 모달의 썸네일 미리보기**: 썸네일을 넣으면 그 이미지가, 비워 두면 **그 플레이의 카드 기본 그림**(코드 일러스트 또는 `assets/art` 이미지)이 132×100 박스에 그대로 보입니다. 목록 카드와 같은 그림인지 바로 확인할 수 있습니다.

---

## 5. 모바일 청첩장 — 개인정보 Zero-Data

- **RSVP**: `성함 · 측 · 참석/불참 · 인원 · 식사 · 주차 · 한마디` 입력 → **`[문자로 보내기]`**(`sms:` 본문 프리필) 또는 **`[카톡용 메시지 복사]`**.
  - 서버·DB·Supabase에 **0바이트 저장**. 하객 기기 브라우저에도 저장하지 않습니다.
  - 별도 알림톡 가입·연동 **없음**. 신랑·신부는 문자/카톡으로 받습니다.
- **초대 데이터**: 신랑·신부·일시·장소·계좌는 계속 **URL 해시(`#c=`)** 에만 담습니다(서버 저장 없음).
  - 주소가 긴 이유: 내용을 서버에 두지 않기 때문입니다.
  - 상용에서 짧은 주소가 필요하면 **7일 후 자동 만료되는 익명 캐시**(`banban.co.kr/w/6자리`)를 두는 선택지가 있습니다. 이 경우에도 참석 여부·연락처는 저장하지 않습니다.
- 하객 화면에서 반반 브랜드 푸터·광고·FAQ를 제거했습니다(순수 청첩장 화면).

---

## 6. 상용(회사 서버·DB) 전환 체크리스트

### 6-0. `banban.co.kr` 도메인 이관 시 반드시 함께 바꿀 4가지
1. **`og:image` · `og:url` · `canonical` 도메인 치환** — 지금은 시연용으로 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` 가 박혀 있습니다. 이관 시 아래 17개 파일에서 이 도메인만 `https://banban.co.kr/` 로 일괄 치환하세요. (치환하지 않으면 카카오톡·문자 공유 미리보기가 빈 네모로 나옵니다)
   - `index.html` · `terms.html` · `privacy.html` · `faq.html`
   - `apps/{big-number, same-picture, spot-difference, birthday-domino, zoom-letter, big-word, star-letter, orbit-story, typopop, spin-flip, spiral-mind, tax-refund-1min, wedding-invite}/index.html`
   - `og:image` 대상 파일은 모두 `assets/thumbs/*.jpg`(1260×784) · `assets/art/*.jpg` 에 실재합니다. 새 썸네일로 바꿀 때는 **1200×630 이상 · 500KB 이하**를 권장합니다.
2. **`sitemap.xml` · `robots.txt`** — 두 파일은 아직 `banban.co.kr` 기준으로 적혀 있습니다. 상용 도메인에 올릴 때 그대로 쓰면 되고, 시연 도메인에서 검색 노출을 원하면 같은 방식으로 치환하세요.
3. **공유 스크립트의 주소 계산** — `banban-app-core.js` · `banban-app.js` 는 자기 파일 경로로 사이트 루트를 계산하므로 **도메인이 바뀌어도 수정 불필요**합니다. 도메인을 코드로 고정하고 싶으면 두 스크립트보다 먼저 `window.BANBAN_SITE_ORIGIN = 'https://banban.co.kr';` 한 줄만 넣으세요.
4. **카카오 공유 캐시 초기화** — 도메인 이관 후 카카오디벨로퍼스 `도구 → 공유 디버거`에서 새 주소의 `og:image` 를 한 번 조회하면 미리보기 캐시가 갱신됩니다. (네이버·페이스북도 각각 캐시 갱신 도구가 있습니다)

### 6-1. 서버·인증·저장

1. **저장 어댑터 교체**: `assets/banban-supabase.js`의 `PROJECT_URL`/REST 호출 → 회사 API(`/api/plays`, `/api/promo`, `/api/legal`)로. 화면 코드는 그대로.
2. **인증**: `admin.html`의 데모 비밀번호 제거 → Cloudflare Access(Zero Trust) 또는 Supabase Auth/사내 SSO + **서버 role 검증**.
3. **업로드**: ZIP·배너 이미지 → 회사 스토리지(R2/S3) 업로드, URL만 저장.
4. **통계**: `localStorage` 이벤트 → `POST /api/track` 적재, `?ref=영업인ID` 리포트 연결.
5. **짧은 주소**: `/w/{코드}` 라우팅(익명·7일 만료 캐시) — 선택.
6. **GA4·AdSense·Search Console**: `banban.co.kr` 등록, `ads.txt`, 동의 문구는 `privacy.html`(어드민 편집)에서.
7. **개인정보**: RSVP·청첩장은 계속 무저장 유지. 리드 수집을 넣을 경우에만 목적·보유기간·파기 절차를 방침에 추가.

---

## 7. 앞으로 수정은 어디서? (운영 정책)

- **자주 바뀌는 것** — 플레이 등록/순서/공개, 배너·팝업, 이용약관·개인정보처리방침·FAQ → **어드민에서 바로** (개발팀 배포 불필요)
- **새 기능·디자인·새 플레이 화면** → 복근이 작업 후 GitHub 푸시 → Cloudflare 자동 배포, 개발팀은 상용 서버 반영
- 배포: `main` 브랜치 푸시 = GitHub Pages + Cloudflare Pages 테스트 자동 반영

## 8. 기획단 확인 순서 (처음 보는 기준)

1. **프론트** `.../v2/` → 카드 12개 + 맨 아래 **[더보기 (1개)]** → 13개로 늘어나는지
2. **어드민** `.../v2/admin.html` → `ncl2026` → 우측 상단 **`Supabase 실시간 연결`** 확인
3. 플레이 관리 → 아무 플레이 **`[수정]`** → 제목 바꾸고 **`[임시저장(비공개)]`** → 목록에서 **비공개** 표시 → **`[새 창 미리보기]`** (상단 🔒 배너) → **`[복구/롤백]`**에서 직전으로 되돌리기
4. **`+ 새 플레이`** → 제목·고유 주소명(`spin-60`)·실행 주소 입력 → 주소 미리보기 확인 → **`[저장 후 공개]`** → 목록 **맨 앞 1번**인지
5. **배너·팝업** → 이미지 파일 선택 → 미리보기·권장 사이즈 확인 → 띠배너 **노출 ON** → 프론트 새로고침해 상단 배너 확인
6. **약관·FAQ 관리** → FAQ 문구 수정 → **저장** → `faq.html` 새로고침 반영 확인
7. **청첩장** `.../apps/wedding-invite/` → 만들기 → 완성 → **참석 여부** 입력 → **`[문자로 보내기]` / `[카톡용 메시지 복사]`** (저장되는 개인정보 없음)

## 9. QA (2026-12-03)

- Playwright PC 1280×800 · 모바일 390×844: 프론트·13개 플레이·약관/방침/FAQ·어드민 전 탭 **콘솔 에러 0건**(샌드박스 외부망 미해석 제외)
- 확인: 12개+더보기, 임시저장/공개, 수정/롤백, 미리보기 `?preview`, 배너 이미지 업로드, 약관 저장→페이지 반영, 청첩장 무저장 RSVP, 팝업→부모 창 이동
- **2차 QA(오후)**:
  - Supabase 요청 헤더를 가로채 확인 — `apikey` 만 나가고 `Authorization` 없음 · 200 응답 시 배지 `Supabase 실시간 연결` / 401 `권한 오류` / 404 `테이블 없음` 문구 정상
  - 카톡 미리보기: 13개 플레이 + 메인의 `og:image` URL이 모두 `assets/thumbs/*.jpg`(1260×784) 실파일을 가리킴
  - 문의 팝업: PC·모바일에서 열림/주소 복사/내용 복사/ESC 닫기/포커스 복귀, `mailto:` 자동 변환, 서버 요청 0건
  - 어드민 `[수정]` 모달 `[기본 그림]`: 코드 일러스트(큰 수·TypoPop)와 이미지(도미노) 모두 미리보기 렌더 확인
  - `플레이 방법`: 청첩장 제외 **12개 플레이 전부** PC·모바일에서 열람 확인 — 전체 화면형 5개는 `? 플레이 방법` 탭으로 시트 열림(첫 화면에 `1 플레이 방법` 노출), 일반형 7개는 하단 스크롤로 같은 푸터 도달

- **3차 QA(오후)** — 모달·팝업·드로어 전수(PC 1280×800 · 모바일 390×844, 306항목 전부 통과)
  - 대상: 프론트 모달 8종(소개·가이드·FAQ·약관·방침·제휴·스페셜·문의) · 중첩 2단·3단 · 문의 팝업 3경로(우측 버튼·모달 내·푸터) · 모바일 메뉴 · `#terms` 해시 모달 · 배너 팝업(자동 노출/닫기/배경 클릭) · 어드민 `[수정]`·`[+ 새 플레이]`·`[롤백]`·`[관리자 계정]` 모달 · 13개 플레이 `? 플레이 방법` 시트 · `terms/privacy/faq` 문의 팝업
  - 각 항목마다 확인: 닫은 직후 `html.bb-scroll-lock`/`body{position:fixed}`/`bbc-lock` 잔여 0 · 실제 휠 스크롤로 `scrollY` 이동 · 배경 버튼 클릭 동작 · 콘솔 에러 0건
  - 제보 경로 재현 → 수정 후 같은 경로에서 잠금 없음·스크롤 정상 확인

- **문의**: 반반 기획/운영 (`pumss@pumss.co.kr`)
