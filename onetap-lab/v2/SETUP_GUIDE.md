# 반반(BANBAN) V2 — Cloudflare + Supabase 무료 연동 5분 가이드

> 대상: 따거(김보원 대표님) & 김근호 기획 차장님  
> 환경: PC 브라우저 (웨일 · 크롬 · 사파리 · 엣지 모두 가능)  
> 비용: **해외결제 카드 등록 0번 · 100% 완전 무료 플랜**  
> 최종 갱신: 2026-12-02

---

## 📌 목적

개발팀(서버 개발자)에 도메인 세팅과 DB 이관을 넘기기 전에,  
**기획단(따거 + 김근호 차장님)에서 어드민 새 플레이 등록, 노출 순서 변경, ZIP 압축파일 업로드 및 실제 구동을 서로 다른 PC/폰에서 실시간으로 테스트**하기 위한 5분 셀프 세팅 가이드입니다.

---

## 1단계: 슈파베이스(Supabase) 가입 및 프로젝트 생성 (2분)

1. 브라우저에서 **[https://supabase.com](https://supabase.com)** 접속
2. 우측 상단 **[Start your project]** 또는 **[Sign in]** 클릭
3. **[Continue with GitHub]** 클릭 (깃허브 계정 `@lookbw2010`으로 1초 로그인)
4. 깃허브 권한 승인 창에서 초록색 **[Authorize supabase]** 클릭
5. 첫 대시보드 화면에서 **[New Project]** (초록색 버튼) 클릭
6. 프로젝트 정보 입력 (4가지만 확인):
   - **Name**: `banban` (소문자 입력)
   - **Database Password**: 사용할 비밀번호 입력 (나중에 쓸 수 있으니 메모)
   - **Region**: 드롭다운 클릭해서 **`Northeast Asia (Seoul)`** 선택 ★(필수: 서울 리전)
   - **Pricing Plan**: `Free` (기본값)
7. 맨 아래 **[Create new project]** 클릭 → 약 1분간 프로젝트 생성 진행
8. 세팅 완료 후 좌측 맨 아래 톱니바퀴 **[Project Settings]** 클릭 → 좌측 메뉴에서 **[Data API]** (또는 **[API]**) 클릭
9. 화면에 나타난 **2가지 값**을 복사해 둡니다:
   - **Project URL** (예: `https://abcdefghijklmn.supabase.co`)
   - **Project API keys** 항목의 **`anon` / `public`** 키 (긴 영문/숫자 문자열)

---

## 2단계: 클라우드플레어(Cloudflare) 가입 및 깃허브 연결 (3분)

1. 새 탭에서 **[https://dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)** 접속
2. **이메일**: `lookbw2010@gmail.com` 입력 / **비밀번호**: 설정 후 **[회원가입]** 클릭
3. 가입 즉시 Gmail 메일함 확인 → Cloudflare 인증 메일의 **[이메일 확인 링크]** 클릭
4. 클라우드플레어 대시보드 화면으로 이동
5. 좌측 메뉴에서 **[Workers & Pages]** 클릭
6. 화면 중앙의 파란색 **[Create application]** (애플리케이션 생성) 클릭
7. 위쪽 탭에서 **[Pages]** 탭 클릭 → 아래쪽 **[Connect to Git]** (Git에 연결) 클릭
8. **[GitHub 연결]** 버튼 클릭 → 깃허브 계정 `@lookbw2010` 선택
9. 저장소 선택 창에서 `Only select repositories` 선택 후 **`lookbw2010.github.io`** 선택 → 맨 아래 **[Install & Authorize]** 클릭
10. 화면 목록에서 `lookbw2010.github.io` 선택하고 **[Begin setup]** 클릭
11. 빌드 설정 화면(기본값 그대로 둠)에서 맨 아래 파란색 **[Save and Deploy]** (저장 및 배포) 클릭
12. 1~2분 후 **"Success! Your site is live"** 메시지와 함께 배포된 무료 주소가 뜹니다:
    - 예: `https://lookbw2010-github-io.pages.dev`

---

## 3단계: 비서(복근이)에게 전달할 3가지 (채팅창에 붙여넣기)

위 1·2단계를 마치신 뒤, 아래 3가지만 채팅창으로 알려주시면 됩니다!

```text
1. Supabase Project URL: https://xxxxxxxx.supabase.co
2. Supabase anon public 키: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
3. Cloudflare Pages 배포 주소: https://lookbw2010-github-io.pages.dev
```

전달해 주시면 제가 즉시:
1. 어드민 ↔ Supabase 실시간 동기화 코드 반영
2. Cloudflare Pages Function(서버리스) 무료 ZIP 구동 함수 세팅
3. 깃허브 푸시 → 클라우드플레어 자동 배포 완료

---

## 💡 자주 묻는 질문 (FAQ)

### Q1. 업데이트할 때 비서 크레딧이 많이 쓰이나요?
- **전혀 쓰이지 않습니다 (0원 / 0크레딧 추가).**
- 비서는 지금처럼 깃허브(`lookbw2010.github.io`)에 코드 1번 푸시만 합니다.
- 푸시되는 즉시 클라우드플레어가 자기네 무료 서버로 1초 만에 긁어가서 자동 배포하므로 비서 크레딧은 지금과 100% 동일합니다.

### Q2. 최종적으로 열어보는 테스트 URL은 어디인가요?
- 테스트는 **클라우드플레어 주소**로 봅니다:
  - 프론트: `https://[프로젝트명].pages.dev/onetap-lab/v2/`
  - 어드민: `https://[프로젝트명].pages.dev/onetap-lab/v2/admin.html`
- 깃허브는 백업/코드 창고로만 쓰이고, 실시간 DB와 ZIP 구동은 위 주소에서 확인합니다.
- 나중에 회사 정식 도메인을 연결하면 `https://banban.co.kr`로 바뀝니다.
