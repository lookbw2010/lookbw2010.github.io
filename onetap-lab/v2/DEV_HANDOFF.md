# 반반(BANBAN) V2 — 개발팀 1페이지 퀵가이드

> **목표**: 현재 정적 프로토타입(`localStorage`)을 **`banban.co.kr` + Cloudflare Pages + R2 + Supabase** 실서버에 연결  
> **참고**: 상세 QA·로드맵·기획 세부사항은 [`DEV_REFERENCE.md`](./DEV_REFERENCE.md) 참고

---

## 1. 폴더 구조 (그대로 배포 가능)

```text
onetap-lab/v2/
├─ index.html              # 프론트 메인 (플레이 목록 · 스페셜 쇼케이스 · 배너/팝업 슬롯)
├─ admin.html              # 어드민 (로그인 · 플레이 등록/순서/삭제 · 통계 · 배너 · 권한관리)
├─ assets/
│  ├─ banban-data.js       # 기본 데이터 스키마 확인용 (17종 + promo 기본값)
│  ├─ banban-app-core.js   # 프론트/어드민 핵심 로직 (여기 fetch만 연결하면 전환 끝)
│  └─ banban-app.js        # 개별 플레이 공통 푸터/광고 제어 (?mode=pumss 시 광고 자동 숨김)
└─ apps/{slug}/            # 13개 플레이 (각 폴더 = banban.co.kr/apps/{slug}/ 독립 경로)
```

---

## 2. 교체할 API 엔드포인트 (딱 7개)

현재 `banban-app-core.js`가 `localStorage`에서 읽고 쓰는 부분을 아래 API로만 교체하면 됩니다.

| 기능 | Method & Path | 설명 |
|---|---|---|
| 플레이 목록 조회 | `GET /api/plays` | 프론트/어드민 초기 로드 (`order` 오름차순) |
| 플레이 등록·수정 | `PUT /api/plays` | 제목, 슬러그, 설명, 실행 URL, 공개/고정 여부 저장 |
| 노출 순서 일괄 저장 | `PUT /api/plays/order` | 어드민 `▲/▼` 순서 변경 반영 |
| ZIP 업로드 → URL 생성 | `POST /api/admin/upload` | ZIP 압축 해제 후 R2 업로드 → `/apps/{slug}/` 경로 반환 |
| 배너·팝업 설정 | `GET/PUT /api/promo` | `store.promo` (기본 OFF, CDN 캐시 60s) |
| 이벤트 통계 적재 | `POST /api/track` | 클릭·실행·공유 이벤트 적재 (어드민 대시보드 집계) |
| 관리자 계정·권한 | `GET/POST/DELETE /api/admin/users` | RBAC 3역할(`super` · `editor` · `viewer`) |

---

## 3. DB 핵심 테이블 (Supabase 기준 3개)

```sql
-- 1) 플레이 & B2B 스페셜
create table plays (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,          -- 예: dblife-tax (미입력 시 랜덤 생성)
  title text not null,
  description text,
  category text not null,             -- game | letter | util | special
  url text not null,                  -- 실행 경로 (/apps/{slug}/ 또는 외부 URL)
  is_public boolean default true,
  is_pinned boolean default false,    -- special + public + pinned = 상단 쇼케이스
  sort_order int default 0,
  updated_at timestamptz default now()
);

-- 2) 배너·팝업 슬롯
create table promo_config (
  id int primary key default 1,
  banner_on boolean default false,
  banner_text text,
  popup_on boolean default false,
  popup_data jsonb
);

-- 3) 통계 이벤트
create table play_events (
  id bigint generated always as identity primary key,
  play_slug text not null,
  event_type text not null,           -- view | open | share
  ref_code text,                      -- ?ref=영업인ID (성과 집계용)
  created_at timestamptz default now()
);
```

---

## 4. 보안·인증 필수 교체 3가지 (중요)

1. **어드민 로그인**: 현재 `admin.html`의 데모 비밀번호(`ncl2026` 등)는 **프로토타입용 클라이언트 검사**입니다. 운영 전환 시 **Cloudflare Access(Zero Trust)** 또는 **Supabase Auth + 서버 role 검증**으로 반드시 교체하세요.
2. **개인정보 무저장(Zero-Data)**: 모바일 청첩장 등은 URL 해시(`#c=`)로만 동작하며 서버 DB에 고객 개인정보·사진을 저장하지 않습니다.
3. **B2B 화이트라벨**: `?mode=pumss` 또는 `apps/{b2b-slug}/` 진입 시 메인 네비게이션·광고가 자동 숨김 처리됩니다.

---

## 5. 개발 작업 순서 (5단계)

1. **호스팅 연결**: Cloudflare Pages에 `onetap-lab/v2/` 연결 + 도메인 `banban.co.kr` 바인딩
2. **인증 교체**: `admin.html`에 Cloudflare Access 또는 Supabase Auth 적용 (데모 비번 제거)
3. **API 연결**: `banban-app-core.js`의 `localStorage` → 위 7개 API(`fetch`)로 교체
4. **ZIP 파이프라인**: `POST /api/admin/upload` → Cloudflare R2 버킷에 압축 해제 배포 + `/apps/{slug}/` 라우팅
5. **GA4 / AdSense / Search Console** 등록 및 `?ref=영업인ID` 리포트 연결

- **문의**: 반반 기획/운영 (`pumss@pumss.co.kr`)
