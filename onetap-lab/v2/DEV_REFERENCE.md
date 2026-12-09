# 반반(BANBAN) V2 — 실서버 이관 스펙

프런트·어드민은 정적 HTML/CSS/JS로 완성. 상용은 **회사 기존 서버·DB** 위에 그대로 얹고 아래 세 곳만 바꿉니다. 착수 순서는 [`DEV_HANDOFF.md`](./DEV_HANDOFF.md).

## 1. 교체 포인트

| # | 지금(프로토타입) | 상용에서 | 위치 |
|---|---|---|---|
| 1 | 시연 도메인 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` | `https://banban.co.kr/` — 17개 HTML의 `canonical`·`og:url`·`og:image` 일괄 치환 후 카카오 공유 디버거 1회 조회 | 각 `index.html`의 `<head>` |
| 2 | 클라이언트 데모 계정 3종 `admin`/`ncl2026`(슈퍼) · `editor`/`editor2026`(운영) · `partner`/`partner2026`(뷰어) | 삭제하고 사내 SSO·Cloudflare Access로 교체. `/api/admin/*`는 서버가 role 검증(프런트 숨김은 보조) | `assets/banban-admin.js` 역할 정의 |
| 3 | Supabase REST + `banban_kv` 한 테이블 | `pull(key)`·`push(key,value)`·`subscribe(key,cb)`·`status()` **4개 함수만** 회사 API로 교체. 키 `store:v2`·`legal:v1`·`history:v1`·`counts:v2` 유지 | `assets/banban-supabase.js` |

- 화면 코드가 쓰는 것은 이 4개뿐입니다(`banban-app-core.js` 로드·구독, `banban-admin.js` 저장·백업). 연결 실패 시 localStorage 폴백은 유지 — 오프라인에서도 화면이 뜨는 근거입니다.
- 파일은 서버가 그대로 서빙(`/apps/{slug}/`), 어드민이 올린 패키지는 `banban-plays/{slug}/` 전체를 서빙. ZIP 검증: `manifest.json`+`index.html` 필수 · `../`·절대경로 차단 · 최상위 폴더 1단계만 제거 · 20MB 이하.

## 2. API 엔드포인트 (Base `https://banban.co.kr/api`)

| 메서드 · 경로 | 권한 | 한 줄 설명 |
|---|---|---|
| `GET /api/plays` | 공개 | 공개 플레이 목록(`?all=1` 어드민). 스페셜은 `published && pinned`만 상단 노출 |
| `GET /api/store/{key}` · `PUT /api/store/{key}` | 공개 / editor+ | 키 단위 문서 조회·저장 — 어댑터 `pull`·`push`가 부르는 곳(`store:v2`·`legal:v1`·`history:v1`·`counts:v2`) |
| `PUT /api/plays` | editor+ | `slug` 기준 upsert(부분 수정). 스페셜 `pinned` 변경은 super만 |
| `PUT /api/plays/order` | editor+ | `{order:[slug…]}` 배열 순서대로 일괄 저장, 실패 시 전체 롤백 |
| `POST /api/admin/upload` | editor+ | 배너·팝업 이미지 업로드 → R2/S3 URL만 저장 |
| `GET /api/admin/plays/{slug}/zip` | editor+ | 원본 ZIP 스트리밍. 원본 없으면 `404 {code:"NO_SOURCE"}` |
| `POST /api/admin/plays/{slug}/zip` | editor+ | 실행 파일 교체. 이전 버전 `prev/{ts}.zip` 1개 보관, `order`·`pinned`·통계 유지 |
| `GET /api/promo` | 공개 | `{ribbons:[], popups:[]}` — 프런트가 기간·순서 규칙으로 1개 선택 |
| `POST /api/promo/ribbons` · `/popups` | editor+ | 등록 → `{id}`. 순서는 서버가 맨 뒤로 채번 |
| `PATCH /api/promo/ribbons/{id}` · `/popups/{id}` | editor+ | 부분 수정(노출·기간·순서) |
| `DELETE /api/promo/ribbons/{id}` · `/popups/{id}` | editor+ | 삭제 + 감사 로그 |
| `PUT /api/promo/order` | editor+ | `{kind, ids:[…]}` ▲▼ 결과 일괄 저장(항목별 `order` 1..n 정규화) |
| `POST /api/track` | 공개 | 이벤트 배치. `vid`는 1년 만료 익명 ID, IP 원본 저장 금지, 봇 필터·분당 60건 |
| `GET /api/legal` · `PUT /api/legal` | 공개 / editor+ | 약관·방침·FAQ 본문 조회·저장(저장 기록 10회) |
| `GET /api/admin/stats` | viewer+ | `?from&to&group&ref=` — viewer는 본인 `ref`로 서버가 강제 |
| `GET`·`POST`·`PATCH`·`DELETE /api/admin/users` | super | 관리자 목록·초대·역할·상태 변경·권한 회수(감사 로그 필수) |

- `GET /api/plays`는 `Cache-Control: public, max-age=60, stale-while-revalidate=300`.
- RBAC: `editor`는 설정 탭·스페셜 상단 고정·계정 관리 불가, `viewer`는 통계 조회만. 클라이언트에 비밀번호·서비스 키 하드코딩 금지, 요청 본문의 role 파라미터 무시, 감사 로그 `{actor, role, action, target, before, after, ts}` 최소 1년.

## 3. 유지 규칙 3줄

| 규칙 | 지킬 것 |
|---|---|
| **개인정보 무저장** | 청첩장·RSVP·방명록은 서버·DB·localStorage **0바이트**. 하객은 `sms:` 본문 프리필·카톡 복사로 자기 폰에서 전달. 초대 내용은 `#c={base64url(JSON)}`에만 담고, 통계는 익명 `vid`, IP 원본 저장 금지 |
| **iOS WebKit** | 청첩장 날짜·시간 입력은 480px 이하 1열(2열이면 네이티브 피커 최소 폭 때문에 카드 밖으로 넘침). 플레이에 `← 반반` 복귀 링크, 페이지 잠금은 `html`에만(`body`에 `overflow:hidden` 금지) |
| **PC 팝업·캐시** | PC 카드 클릭 → 460×820 독립 팝업(차단 시 토스트+링크). 자산을 고치면 `<script src>`·`<link href>`의 `?v=` 값을 올림(`/assets/*` immutable이라 값이 같으면 옛 파일) |
