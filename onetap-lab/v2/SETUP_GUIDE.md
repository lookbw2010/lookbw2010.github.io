# 반반(BANBAN) V2 — Cloudflare + Supabase 무료 연동 5분 가이드

> 대상: 따거(김보원 대표님) · 김근호 기획 차장님
> 환경: PC 브라우저 (웨일 · 크롬 · 사파리 · 엣지 모두 가능)
> 비용: **해외결제 카드 등록 0번 · 100% 무료 플랜**
> 최종 갱신: 2026-12-04

---

## 📌 목적

개발팀(서버 개발자)에 도메인 세팅과 DB 이관을 넘기기 전에,
**기획단에서 어드민 새 플레이 등록, 순서 변경, 썸네일·배너 이미지, 약관/FAQ 수정을 서로 다른 PC·휴대폰에서 실시간으로 확인**하기 위한 5분 셀프 세팅 가이드입니다.

> 상용 `banban.co.kr`은 **회사 기존 서버·DB** 기준입니다. 이 가이드는 기획단 테스트용입니다.

---

## 1단계: 슈파베이스(Supabase) 가입 및 프로젝트 생성 (2분)

1. **[https://supabase.com](https://supabase.com)** → **[Start your project]** / **[Sign in]**
2. **[Continue with GitHub]** → `@lookbw2010` 로그인 → **[Authorize supabase]**
3. **[New Project]**
   - **Name**: `banban`
   - **Database Password**: `Generate a password`로 자동 생성 (메모)
   - **Region**: **`Northeast Asia (Seoul)`** ★
   - **Plan**: `Free`
4. **[Create new project]** → 1분 대기
5. **[Project Settings] → [Data API]** 에서 **Project URL**과 **Publishable key(`sb_publishable_...`)** 복사

> 이미 만들어 둔 테스트 프로젝트가 있습니다:
> - URL `https://dptvyzqpkgaepxnfmfwn.supabase.co`
> - 키 `sb_publishable_6nmvPsRR9khDj9tp26RXzg_tP-x5_ma`
> → 새로 만들 필요 없이 **2단계(SQL)** 만 하면 됩니다.

---

## 2단계: 테이블 만들기 — SQL Editor에 1회 붙여넣기 (1분) ★필수

Supabase 좌측 메뉴 **`SQL Editor`** → **New query** → 아래를 그대로 붙여넣고 **`Run`**:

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

**`Success. No rows returned`** 가 뜨면 끝입니다.

> 저장되는 것: 플레이 목록·순서·공개 상태·배너/팝업·약관/FAQ
> 저장되지 않는 것: **하객 이름·연락처·참석 여부, 청첩장 내용** (개인정보 없음)

---

## 3단계: 클라우드플레어(Cloudflare) — 이미 되어 있으면 건너뛰기

1. **[https://dash.cloudflare.com](https://dash.cloudflare.com)** 로그인
2. **Workers & Pages → Create application → Pages → Import an existing Git repository**
3. `lookbw2010.github.io` 선택 → **Begin setup** → **Save and Deploy**
4. 배포 주소: `https://lookbw2010-github-io.pages.dev` (이미 연결됨)

---

## 4단계: 확인 (30초)

1. 프론트: `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/`
2. 어드민: `.../admin.html` → 비밀번호 `ncl2026`
3. 우측 상단 배지가 **`Supabase 실시간 연결`** 인지 확인
   - `테이블 없음` → 2단계 SQL을 다시 실행
   - `권한 오류 (401/403)` → 키 오타·RLS 정책 확인
   - `프로젝트 일시정지 (540)` → 대시보드에서 `Resume project`
   - `연결 실패 (네트워크·도메인 응답 없음)` → **대부분 프로젝트 자동 일시정지**입니다(아래 Q5). 이 상태에서도 이 기기 저장은 정상 동작합니다
   - 정확한 원인은 **[설정] → [연결 테스트]** 버튼을 누르면 `HTTP 상태 · 코드 · 응답시간 · 요청 URL`로 한 줄에 나옵니다
4. **설정 → 지금 올리기** 한 번 → 다른 휴대폰에서 프론트를 새로고침해 같은 목록인지 확인

---

## 자주 묻는 질문

### Q1. 업데이트할 때 비서 크레딧이 많이 쓰이나요?
- **0원 / 0크레딧 추가.** GitHub에 푸시하면 Cloudflare가 자동 배포합니다.

### Q2. 최종적으로 열어보는 테스트 URL은?
- 프론트 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/`
- 어드민 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/admin.html`
- 나중에 도메인을 연결하면 `https://banban.co.kr`로 바뀝니다.

### Q3. 약관·FAQ는 어디서 고치나요?
- 어드민 **`[약관·FAQ 관리]`** 탭에서 고치고 **저장** → `terms.html` · `privacy.html` · `faq.html`에 즉시 반영. 최근 10회 되돌리기 가능.

### Q5. 어드민이 `오프라인` / `권한 없음`으로 뜨면?
1. **[설정] → [연결 테스트]** 를 먼저 누르세요 — `HTTP 상태 · 코드 · 사유`가 한 줄로 나옵니다.
2. `HTTP 401 · 42501 permission denied` → **2단계 SQL을 다시 실행**하세요(`grant ... to anon` 두 줄이 들어 있습니다). 테이블은 이미 있어도 `create table if not exists`라 안전합니다.
3. `연결 실패 (네트워크·도메인 응답 없음)` → **Project URL 오타** 또는 무료 플랜 자동 일시정지입니다. 대시보드 `Connect`의 주소와 대조하고, `Paused`면 `Resume project`(2~3분, 데이터 그대로).
4. `테이블 없음` → 2단계 SQL 실행
5. 캐시가 의심되면 `Ctrl+Shift+R`(강력 새로고침) — 정적 파일에는 `?v=20261204f`가 붙어 있어 일반 새로고침으로도 새 파일을 받습니다

### Q4. 비공개 플레이를 미리 보여주려면?
- 어드민 플레이 행의 **`[새 창 미리보기]`** 또는 **`[미리보기 주소 복사]`**
  → `?preview=1` 주소로 열리고 상단에 🔒 미리보기 안내 바가 뜹니다. 일반 방문자에게는 보이지 않습니다.
