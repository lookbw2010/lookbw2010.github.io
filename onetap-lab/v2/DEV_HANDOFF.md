# 반반(BANBAN) V2 — 개발팀 전달 문서

> 대상: 사내 개발팀 · 목적: `banban.co.kr` 도메인 + Cloudflare Pages + KV/Supabase 위에 그대로 얹기
> 현재 상태: **프론트·어드민 실동작 프로토타입** (정적 HTML/CSS/JS, 서버 없음, localStorage + BroadcastChannel 동기화)
> 작성일: 2026-12-02

---

## 1. 지금 무엇이 동작하나

| 영역 | 프로토타입 구현 | 운영 전환 시 |
|---|---|---|
| 플레이 목록 | `localStorage['banban_v2_store']` | `GET /api/plays` (KV 또는 Supabase) |
| 공개/고정/카테고리/제목 수정 | 어드민에서 자동 저장 + `BroadcastChannel`로 열린 프론트 즉시 반영 | `PUT /api/plays` + 선택적 WebSocket/SSE |
| 새 플레이 등록 | ZIP 업로드(브라우저 내장 파서) → IndexedDB 보관 / 수동 URL 등록 | `POST /api/admin/upload` → R2/S3 저장 |
| 통계 | `localStorage['banban_v2_stats']`에 이벤트 적재, 어드민 대시보드 집계 | `POST /api/track` → KV/ClickHouse/Supabase |
| B2B 라이선스 | 어드민에서 상태·만료일 관리 | 동일 필드를 DB로 이전 |

**한계(화면에도 표기됨)**: 저장과 실시간 반영은 *같은 브라우저*에서만 동작합니다. 다중 기기·영구 보관은 아래 API/DB 연결 후 동작합니다.

---

## 2. 디렉터리 구조

```
onetap-lab/v2/
├─ index.html                 # 프론트(플레이 목록·소개·제휴·정책 모달)
├─ admin.html                 # 어드민(플레이·패키지·B2B·통계·설정)
├─ sitemap.xml                # 13개 플레이 + 루트
├─ robots.txt                 # admin·assets 제외
├─ DEV_HANDOFF.md             # 이 문서
├─ assets/
│  ├─ banban-site.css         # 프론트 기본 디자인 시스템(크림/잉크/코랄)
│  ├─ banban-v2.css           # 쇼케이스·공유·토스트 추가 스타일
│  ├─ banban-data.js          # 기본 플레이 17종(공개 13 + B2B 4 비공개)
│  ├─ banban-app-core.js      # 프론트 렌더링·추적·팝업·실시간 동기화
│  ├─ banban-app.css          # 13개 플레이 공통 안내 푸터·광고 슬롯
│  ├─ banban-app.js           # 공통 푸터 시트·광고 숨김·플레이 열림 기록
│  ├─ art/                    # 카드·B2B 시안 이미지
│  └─ thumbs/                 # OG 이미지용 썸네일
└─ apps/
   ├─ big-number/             # 13개 플레이 복사본 (각 폴더 = 단일 도메인 경로)
   ├─ same-picture/
   ├─ spot-difference/
   ├─ birthday-domino/
   ├─ zoom-letter/
   ├─ big-word/
   ├─ star-letter/
   ├─ orbit-story/
   ├─ typopop/
   ├─ spin-flip/
   ├─ spiral-mind/
   ├─ tax-refund-1min/
   └─ wedding-invite/
```

### 2.1 각 플레이 폴더에 주입된 것
- 고유 `<title>` · `<meta name="description">` · canonical · OG/Twitter 태그
- 하단 `플레이 방법(300~500자) + 활용 팁 + 미니 FAQ + 푸터(개인정보처리방침·이용약관)`
- `?mode=pumss` 또는 `?ref=`/`utm_source=pumss`일 때 **광고 슬롯 자동 숨김** (`assets/banban-app.js`)
- 반반 홈(`../../index.html`)으로 돌아가는 링크, 공유 버튼
- 전체 화면형 앱(도미노·무한 줌인·별빛·겉과 속·고민 블랙홀)은 오른쪽 `BANBAN` 탭 → 안내 시트로 열림

---

## 3. 데이터 모델

```jsonc
// Play
{
  "slug": "big-number",              // URL: /apps/{slug}/ (고유)
  "title": "큰 수를 찾아라",
  "sub": "1분 두뇌 게임",
  "cat": "game",                     // game | letter | life | b2b
  "desc": "카드/메타 설명",
  "tags": [["두뇌","t-peach"], ["숫자","t-butter"]],
  "cap": "카드 비주얼 캡션",
  "url": "apps/big-number/",         // 외부 URL도 가능
  "pkg": "demo-star-catch",          // (선택) 업로드 패키지 키
  "thumb": "data:image/svg+xml;...", // (선택) 업로드 썸네일
  "art": "<img ...> 또는 <span class=art ...>",
  "tint": "#FDF3E7", "accent": "#CF6544", "cta1": "#FF8A5C", "cta2": "#F0526B",
  "published": true,                  // 공개 ON/OFF
  "pinned": false,                    // 상단 고정(Pin)
  "order": 1,
  "license": {                        // b2b 전용
    "partner": "인피니스",
    "status": "proposal",             // proposal | contracted | licensed | expired
    "expires": "2027-06-30"
  }
}
```

```jsonc
// Event (통계)
{ "t":"view|play_click|app_view|share|filter|b2b_click",
  "ts": 1764660000000,
  "vid": "v_ab12cd34...",   // localStorage 방문자 ID (UV)
  "src": "google|naver|kakao|pumss|ref:영업인ID|direct",
  "slug": "big-number",
  "path": "/",
  "ref": "https://..." }
```

### 저장 키
| 키 | 위치 | 내용 |
|---|---|---|
| `banban_v2_store` | localStorage | `{version, brand, updatedAt, plays[]}` |
| `banban_v2_stats` | localStorage | `{v, createdAt, events[]}` (최근 3,000건) |
| `banban_v2_vid` | localStorage | 익명 방문자 ID |
| `banban_v2_pkgs` | IndexedDB | 업로드 패키지 `index.html` 문자열 |
| `banban_v2_sync` | BroadcastChannel | `{type:'store'|'stats'}` 변경 알림 |

---

## 4. API 명세 (권장)

Base: `https://banban.co.kr/api` · 인증: 어드민은 `Authorization: Bearer <ADMIN_TOKEN>` (Cloudflare Access 권장)

### 4.1 `GET /api/plays`
공개 플레이 목록. `?all=1`은 어드민 토큰 필요.

```json
{
  "ok": true,
  "updatedAt": "2026-12-02T06:00:00Z",
  "plays": [ { "slug":"big-number", "title":"큰 수를 찾아라", "published":true, "pinned":false, "order":1 } ]
}
```
- 캐시: `Cache-Control: public, max-age=60, stale-while-revalidate=300`
- 응답에는 `b2b` 중 `published && pinned`만 프론트 쇼케이스로 노출

### 4.2 `PUT /api/plays` (관리자)
단건/부분 수정. `slug` 기준 upsert.

```json
{ "slug":"life-edition", "published":true, "pinned":true,
  "title":"LIFE 탄생일 에디션", "cat":"b2b",
  "license": { "status":"contracted", "expires":"2027-06-30" } }
```
응답: `{ "ok": true, "play": { ... } }`
- 저장 후 KV `plays:index` 무효화 + (선택) `wss://banban.co.kr/live`로 `{"type":"store"}` 브로드캐스트

### 4.3 `POST /api/admin/upload` (관리자)
`multipart/form-data` — `file`(zip), `slug`, `title`, `description`, `category`, `published`

처리 순서:
1. ZIP 검증(≤20MB, `manifest.json` + `index.html` 필수, 경로 traversal 차단 `../`)
2. 압축 해제 → `R2` 버킷 `banban-plays/{slug}/` 업로드
3. `manifest.json` 파싱 → `plays` 레코드 생성(`url = /apps/{slug}/`)
4. 썸네일은 `1200×800` 이하로 리사이즈 후 `thumbs/{slug}.jpg`

응답:
```json
{ "ok": true, "slug": "demo-star-catch", "files": 3, "bytes": 18432,
  "entry": "/apps/demo-star-catch/", "thumb": "/assets/thumbs/demo-star-catch.jpg" }
```
실패: `400` manifest 누락 · `413` 용량 초과 · `422` 실행 파일 포함

### 4.4 `POST /api/track` (공개)
프론트·앱에서 이벤트 전송. 204 응답, 1~5초 배치 전송 권장.

```json
{ "e":[ { "t":"view", "slug":null, "ts":1764660000000, "vid":"v_ab12", "src":"naver" },
        { "t":"play_click", "slug":"big-number", "ts":1764660001300, "vid":"v_ab12" } ] }
```
- `vid`는 1년 만료 익명 쿠키/로컬 ID. IP는 저장하지 않거나 일 단위 해시
- 봇 필터: `User-Agent` + 분당 60건 rate limit
- 저장: Cloudflare KV `stats:{YYYY-MM-DD}` (일 단위 JSON) 또는 Supabase `events` 테이블

### 4.5 `GET /api/admin/stats`
`?from=2026-11-26&to=2026-12-02&group=day|slug|src` → PV/UV/클릭/공유/유입 비율

### 4.6 영업인(ref) 어트리뷰션
- 영업인별 링크: `https://banban.co.kr/?ref=영업인ID`
- 플레이 링크: `https://banban.co.kr/apps/big-number/?ref=영업인ID`
- `ref`는 `src = "ref:영업인ID"`로 집계 → 어드민 통계의 **유입 경로**에 그대로 표시
- `?mode=pumss`는 품스 개인품 임베드용: 광고 슬롯 자동 숨김 + `src=pumss`

---

## 5. Cloudflare Pages 배포

1. 현재 GitHub Pages 저장소 → Cloudflare Pages 프로젝트 연결
2. Build command: 없음 / Output directory: `onetap-lab/v2`
3. 커스텀 도메인: `banban.co.kr`, `www.banban.co.kr` → 301로 apex 통합
4. 환경변수
   - `ADMIN_TOKEN` (Cloudflare Access 또는 Worker secret)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (서버 전용)
   - `ADSENSE_CLIENT`, `GA4_ID`
5. `_headers` 예시
```
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/apps/*
  Cache-Control: public, max-age=3600
```
6. KV 바인딩: `BANBAN_KV` (plays, stats, ref)
7. R2 바인딩: `BANBAN_R2` (업로드 패키지)

### Supabase 스키마(권장)
```sql
create table plays (
  slug text primary key,
  title text not null,
  sub text,
  cat text not null check (cat in ('game','letter','life','b2b')),
  description text,
  url text,
  published boolean default false,
  pinned boolean default false,
  sort_order int default 50,
  license jsonb,
  updated_at timestamptz default now()
);
create table events (
  id bigserial primary key,
  type text not null,
  slug text,
  vid text,
  src text,
  path text,
  ts timestamptz default now()
);
create index events_ts on events(ts);
alter table plays enable row level security;
create policy "public read published" on plays for select using (published = true);
```
- 쓰기는 `service_role` 키를 가진 Worker에서만 수행 (RLS 우회)
- 영업인별 성과는 `events.src = 'ref:'||영업인ID`로 조회

---

## 6. 광고·분석·검색 등록 체크리스트

### 애드센스 (Google AdSense)
- [ ] `banban.co.kr` 도메인 소유 확인 및 사이트 승인 신청
- [ ] 승인 후 `ads.txt` 배포: `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`
- [ ] `assets/banban-app.js`의 `#bbAd` 영역에 광고 단위 삽입 (13개 앱 공통)
- [ ] 정책: 개인정보처리방침에 **쿠키·제3자 광고 고지** 포함(이미 반영)
- [ ] `?mode=pumss`·`?ref=` 유입은 광고 숨김 유지(품스 임베드·영업 링크에서 광고 노출 금지)
- [ ] 광고 과다 배치 금지: 앱당 1슬롯, 콘텐츠 아래

### GA4
- [ ] 속성 생성 → `G-XXXXXXXXXX`
- [ ] 모든 페이지 `<head>`에 gtag 스니펫 (또는 GTM)
- [ ] 권장 이벤트: `play_open`(slug), `share`(slug, how), `b2b_inquiry`, `ref_visit`(ref_id)
- [ ] `?ref=` 값을 GA4 사용자 속성 `referrer_partner`로 전달 → 영업인 성과 리포트
- [ ] 개인정보처리방침 GA4 조항 유지

### Google Search Console
- [ ] 도메인 속성 등록 → DNS TXT 또는 HTML 파일 인증
- [ ] `sitemap.xml` 제출
- [ ] 색인 생성 요청: `/`, 13개 `/apps/*/`
- [ ] Core Web Vitals: LCP 이미지 `loading="lazy"` 하단만, 폰트 `font-display:swap`

### 네이버 서치어드바이저
- [ ] 사이트 등록 + 소유 확인(HTML 태그)
- [ ] `robots.txt`·`sitemap.xml` 제출
- [ ] 웹페이지 수집 요청
- [ ] 블로그/카페 유입은 `utm_source=naver`로 구분

### 기타
- [ ] OG 이미지 1200×630으로 `assets/thumbs/*` 교체 (현재 원본 비율)
- [ ] 카카오톡 공유 캐시 초기화(`https://developers.kakao.com/tool/clear/og`)
- [ ] `admin.html`은 `noindex` + Cloudflare Access로 보호

---

## 7. 보안·개인정보

- 업로드 ZIP: `../` 경로 차단, 실행 파일(`.exe/.sh/.php`) 거부, HTML은 `sandbox` iframe 미리보기 권장
- 어드민: IP 제한 또는 Cloudflare Access(Google Workspace SSO)
- 통계: IP 원본 저장 금지, `vid`는 익명 난수, 90일 후 집계값만 보관
- 편지·연말정산 응답은 **서버로 전송하지 않음** (URL 파라미터/로컬 처리) — 현 구조 유지
- CSP 예시
```
default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline';
script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://www.googletagmanager.com;
frame-ancestors 'self' https://pumss.co.kr https://*.pumss.co.kr;
```

---

## 8. QA 체크리스트 (배포 전)

- [ ] 1440px / 390px에서 `index.html`·`admin.html`·13개 앱 콘솔 에러 0
- [ ] 깨진 이미지·링크 0 (`/apps/*` 상대경로 확인)
- [ ] 개인정보·가족·생일 샘플 문구 0건 (이름·생년월일·계정 핸들 패턴을 스크립트로 전수 검사)
- [ ] 어드민에서 B2B 1종 `공개 ON + 상단 고정` → 프론트 최상단 쇼케이스 즉시 반영
- [ ] PC 카드 클릭 → 460×820 팝업, 차단 시 토스트 + 바로 열기
- [ ] `?mode=pumss` / `?ref=영업인ID` → 광고 슬롯 숨김
- [ ] ZIP 업로드: 데모 ZIP 생성 → 등록 → 프론트 카드 → 미리보기 열림
- [ ] 통계: 진입·클릭·공유·유입이 어드민에 5초 내 반영
- [ ] `sitemap.xml`·`robots.txt` 200 응답

---

## 9. 마이그레이션 순서 (프로토타입 → 운영)

1. Cloudflare Pages에 현 상태 그대로 배포 (도메인 연결, HTTPS)
2. Worker + KV로 `/api/plays` 읽기 전용부터 연결 → 프론트의 `loadStore()`를 fetch로 교체
3. 어드민 저장을 `PUT /api/plays`로 교체 (localStorage는 오프라인 캐시로 유지)
4. `/api/track` 연결 → localStorage 이벤트를 배치 전송으로 교체
5. R2 + `/api/admin/upload` 연결 → IndexedDB 미리보기를 실제 URL로 교체
6. AdSense·GA4·Search Console·네이버 등록
7. `?ref=영업인ID` 링크 발급 및 통계 대시보드에 영업인별 성과 추가

---

## 10. 문의

- 서비스·기획: 반반 BANBAN · pumss@pumss.co.kr
- B2B·품스 연동: 품스(PUMSS) 제휴 창구
