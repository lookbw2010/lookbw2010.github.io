# 반반(BANBAN) V2 — 개발팀 퀵가이드

> 상용 배포(`banban.co.kr`)는 **회사 기존 서버·DB** 기준입니다. 지금 연결된 Cloudflare Pages + Supabase는 기획단이 여러 PC·휴대폰에서 화면을 확인하는 **테스트 환경**이고, 화면·기능은 상용에서도 그대로 씁니다. **저장소 어댑터(`assets/banban-supabase.js`)만** 회사 API로 바꾸면 됩니다.
> 이 문서는 **무엇을 바꾸고 무엇을 건드리지 않는지**만 정리한 착수 문서입니다. 상세 스펙(디렉터리·도메인·권한·API·JSON 스키마·모바일 규격)은 같은 폴더 [`DEV_REFERENCE.md`](./DEV_REFERENCE.md)에 있습니다.

**확인 주소(테스트)** — 프런트 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` · 어드민 `…/v2/admin.html` · 상용 목표 `https://banban.co.kr/`

## 0. 바꾸는 것 / 그대로 두는 것

| 그대로 두는 것 | 상용에서 바꾸는 것 |
|---|---|
| 화면·플레이 13종·어드민 UI 전부 | 저장소: `assets/banban-supabase.js` → 회사 API (`pull`·`push`·`subscribe`·`status` 4개) |
| `store:v2`·`legal:v1`·`counts:v2` 등 키 이름과 JSON 구조 | 인증: 클라이언트 데모 비밀번호 → 사내 SSO·Cloudflare Access + 서버 role 검증 |
| 정적 배포 구조(`/apps/{고유주소명}/`)·PC 460×820 팝업 | `canonical`·`og:url`·`og:image` 도메인 — 17개 HTML 일괄 치환 |
| 청첩장 `#c=` 링크·개인정보 무저장 동작 | 업로드 파일 보관: `banban-plays/{slug}/source.zip` (회사 스토리지) |

## 1. 구성 한눈에 보기

| 구성 | 위치 | 내용 |
|---|---|---|
| 프런트 | `index.html` + `assets/` | 플레이 목록·스페셜 쇼케이스·소개/정책 모달·상단 배너·중앙 팝업. 서버 없이 도는 정적 HTML/CSS/JS |
| 플레이 13종 | `apps/{고유주소명}/` | 단일 도메인 아래 독립 앱. 각 폴더에 `index.html`(+필요한 js/css/이미지) |
| 어드민 | `admin.html` + `assets/banban-admin.js` | 플레이 등록·수정·순서·공개, ZIP 업로드/내려받기, 스페셜, 배너·팝업, 약관/FAQ, 통계(엑셀 8시트), 관리자 계정 |
| 저장소 어댑터 | `assets/banban-supabase.js` | `window.BANBAN_SB` — 화면 코드가 쓰는 것은 `pull(key)`·`push(key,value)`·`subscribe(key,cb)`·`status()` 4개뿐 |
| 정적 페이지 | `terms.html`·`privacy.html`·`faq.html`·`setup.html` | 약관·방침·FAQ는 어드민 저장값으로 렌더. `setup.html`은 기획단 테스트 안내 |
| 문서 | `DEV_HANDOFF.md`·`DEV_REFERENCE.md`·`SETUP_GUIDE.md` | 이 퀵가이드 / 상세 기술 스펙 / 기획단 테스트 환경 가이드 |

- 빌드 도구·프레임워크·CDN 의존 없음. 전달 ZIP **101개 파일**(프런트 페이지 + 플레이 13종 + 공통 자산 + 문서 3종).
- 어드민 7탭: 플레이 관리 · 스페셜 컬렉션 · 실시간 통계 · 약관·FAQ 관리 · 배너·팝업 · 관리자 계정 · 설정
- 플레이 목록·순서·공개 여부·배너·팝업은 어드민이 `store:v2`에 저장하고 프런트가 읽어 그립니다.

## 2. 상용 이관 작업 순서 (5단계)

**① 도메인·OG 치환**
- `v2/` 전체를 `https://banban.co.kr/` 루트에 배치 — 경로 `/apps/{고유주소명}/` 유지
- **17개 HTML**의 `canonical`·`og:url`·`og:image`에 박힌 시연 도메인 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/`를 `https://banban.co.kr/`로 일괄 치환
- 확인: 카카오톡·문자 공유 미리보기에 썸네일이 뜨는지

**② 어드민 인증 교체**
- `assets/banban-admin.js`의 **데모 계정 3종 삭제** — `admin`/`ncl2026`(슈퍼) · `editor`/`editor2026`(운영) · `partner`/`partner2026`(뷰어)
- 사내 SSO·Cloudflare Access 등으로 교체하고, **모든 `/api/admin/*`에서 서버가 role 검증**(프런트 숨김은 보조 수단)
- 확인: 데모 비밀번호로 로그인 불가 · `/api/me`가 준 role로만 화면이 열림

**③ API 연동**
- `assets/banban-supabase.js`의 `pull`·`push`·`subscribe`·`status` 4개를 회사 API로 교체. 키는 `store:v2`·`legal:v1`·`history:v1`·`counts:v2`
- 업로드한 ZIP은 `banban-plays/{slug}/source.zip`으로 보관하고 `GET /api/admin/plays/{slug}/zip`으로 내려주기
- 확인: 어드민에서 등록·순서·배너·약관을 바꾼 뒤 새로고침·다른 기기에서도 유지

**④ 모바일·iOS 확인**
- 청첩장 날짜·시간 입력 480px 이하 1열, 플레이의 `← 반반` 복귀, PC 카드 460×820 독립 팝업, 초대 링크 `#c=`
- 확인: 아이폰 사파리·카톡 인앱에서 13종 전수

**⑤ 캐시·공유 정리**
- 자산을 고칠 때 `<script src>`·`<link href>`의 `?v=` 값 올리기
- 도메인 이관 뒤 카카오 공유 디버거에서 새 주소 1회 조회
- 확인: 어드민 상단이 `오프라인 · 이 기기 저장소로만 동작`으로 뜨지 않음

## 3. 절대 깨면 안 되는 원칙 3가지

| # | 원칙 | 지키는 방법 |
|---|---|---|
| 1 | **개인정보 0바이트 무저장** | 청첩장 참석 여부·이름·연락처·계좌를 서버·DB·localStorage 어디에도 저장하지 않습니다. 하객은 `[문자로 보내기]`(`sms:` 본문 프리필)·`[카톡용 메시지 복사]`로 자기 폰에서 전달. 통계 방문자 ID는 익명 `vid`, IP 원본 저장 금지 |
| 2 | **청첩장 링크는 `#c=` 유지** | 초대 내용을 서버에 두지 않아 주소가 깁니다. `#c=`를 없애면 개인정보 저장이 생기므로 유지. 짧은 주소가 필요하면 7일 만료 익명 캐시(`/w/{6자리}`)를 따로 두고 참석 여부·연락처는 저장 금지 |
| 3 | **iOS WebKit · PC 팝업 규격** | 청첩장 날짜·시간 입력은 480px 이하에서 세로 1열(2열이면 iOS 네이티브 피커 최소 폭 때문에 카드 밖으로 넘침), 플레이·청첩장에 `← 반반` 복귀 링크, PC는 카드를 누르면 460×820 독립 팝업 |

## 4. 참고

- **상세 스펙** → [`DEV_REFERENCE.md`](./DEV_REFERENCE.md): 디렉터리 구조 · 도메인/OG/캐시 · RBAC 매트릭스 · 상용 API 명세 · JSON 스키마 · 모바일/프라이버시 규격
- 기획단 테스트 환경(Cloudflare+Supabase) 안내 → [`SETUP_GUIDE.md`](./SETUP_GUIDE.md)
- 문의: pumss@pumss.co.kr
