# 반반(BANBAN) V2 — 개발 착수 1장

**한 줄 요약** — 화면·플레이 13종·어드민은 정적 HTML/CSS/JS로 완성. 상용(`banban.co.kr`)은 **회사 기존 서버·DB에 그대로 얹고 저장소 어댑터·인증·도메인 주소만** 바꿉니다. 지금 붙은 Cloudflare Pages + Supabase는 기획단 화면 확인용 테스트 환경입니다.

- 프런트 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/` · 어드민 `…/v2/admin.html` · 상용 목표 `https://banban.co.kr/`
- 교체 지점·API 명세 → [`DEV_REFERENCE.md`](./DEV_REFERENCE.md) (표 3개)

## 상용 이관 4단계

**① 도메인·OG 치환**
- `v2/` 전체를 `https://banban.co.kr/` 루트에 그대로 배치 — 경로 `/apps/{slug}/` 유지
- 17개 HTML의 `canonical`·`og:url`·`og:image`에 박힌 `https://lookbw2010-github-io.pages.dev/onetap-lab/v2/`를 `https://banban.co.kr/`로 일괄 치환
- 확인: 카카오 공유 디버거에서 새 주소 1회 조회 → 카톡·문자 미리보기 썸네일

**② 어드민 인증 교체**
- `assets/banban-admin.js`의 데모 계정 3종 삭제 — `admin`/`ncl2026`(슈퍼) · `editor`/`editor2026`(운영) · `partner`/`partner2026`(뷰어)
- 사내 SSO·Cloudflare Access로 교체. `/api/admin/*`는 **서버가 role 검증**(프런트 숨김은 보조 수단)
- 확인: 데모 비밀번호로 로그인 불가 · `/api/me`가 준 role로만 화면이 열림

**③ API 연동**
- `assets/banban-supabase.js`의 `pull`·`push`·`subscribe`·`status` **4개만** 회사 API로 교체
- 키 이름 `store:v2`·`legal:v1`·`history:v1`·`counts:v2`는 그대로 유지
- 확인: 어드민에서 등록·순서·배너·약관을 바꾼 뒤 새로고침·다른 기기에서도 유지

**④ iOS·캐시 확인**
- 아이폰 사파리·카톡 인앱에서 13종 전수 — 날짜 입력 1열, `← 반반` 복귀
- PC 카드 460×820 독립 팝업, 자산 수정 시 `?v=` 값 올리기

## 절대 원칙 3줄

1. **개인정보 0바이트** — 청첩장 참석 여부·이름·연락처·계좌를 서버·DB·localStorage 어디에도 저장하지 않습니다. 하객은 `[문자로 보내기]`(`sms:` 본문 프리필)·`[카톡용 메시지 복사]`로 자기 폰에서 전달. 통계 방문자 ID는 익명 `vid`, IP 원본 저장 금지.
2. **청첩장 링크 `#c=` 유지** — 초대 내용을 서버에 두지 않아 주소가 깁니다. 없애면 개인정보 저장이 생기므로 유지. 짧은 주소가 필요하면 7일 만료 익명 캐시(`/w/{6자리}`)를 따로 두고 참석 여부·연락처는 저장 금지.
3. **iOS WebKit·PC 팝업 규격** — 청첩장 날짜·시간 입력은 480px 이하에서 세로 1열(2열이면 iOS 피커 최소 폭 때문에 카드 밖으로 넘침), 플레이·청첩장에 `← 반반` 복귀 링크, PC는 카드를 누르면 460×820 독립 팝업.

문의 pumss@pumss.co.kr · 기획단 테스트 환경 안내는 [`SETUP_GUIDE.md`](./SETUP_GUIDE.md)
