# CLAPO V2 (클라포) — 한국어판 전면 무료 · 선물 제휴 매칭 · B2B

V1(`/clapo/`)을 **한 글자도 고치지 않고** 그대로 보존한 채, 같은 화면(P1~P7)과 어드민을 `v2/` 폴더로 복사해
한국 시장용 수익 구조를 실제로 동작하게 구현한 버전입니다. 정적 호스팅에서 그대로 돌아가고, 저장은 이 브라우저
(`localStorage`/`IndexedDB`)만 씁니다.

## 라이브

| 화면 | 주소 |
|---|---|
| V2 메인 랜딩 | `/clapo/v2/` |
| V2 보드 생성 | `/clapo/v2/new.html` |
| V2 참여 보드 | `/clapo/v2/board.html?b={share}` |
| V2 선물 열기(P6) | `/clapo/v2/reveal.html?v={share}` |
| V2 주선자 관리(P7) | `/clapo/v2/manage.html?m={secret}` |
| V2 어드민 | `/clapo/v2/admin.html` (admin / clapo2026, cs / cs2026) |
| V1 원본 | `/clapo/` · `/clapo/admin.html` |

## V1 → V2 에서 달라진 점

### ① 한국어판 전면 무료 (`board.locale === 'ko'`)
- 인원 10명 제한·₩4,900·₩29,000 결제 UI를 **한국어판에서 전부 제거**. 보드 생성·참여·포장·선물 열기·기념 PDF·워터마크 제거까지 무료.
- P2에서 고른 `locale`이 `ko`인 보드는 `clapo-store.js`의 `isBlocked()`가 인원 제한을 보지 않습니다(카드 100장 상한만 유지).
- P5는 결제 단계 없이 `markPackedFree()` → `status: 'packed'` 로 즉시 포장되고 선물 링크가 발급됩니다(`packedBy: 'free_ko'`).
- P6 하단 워터마크 대신 **`나도 CLAPO 무료로 만들기`** 바이럴 CTA를 표시하고, BGM·기념 PDF도 무료로 열립니다.
- **영문판(`locale: 'en'`)은 V1 그대로**: 무료 10명 → 포장 시 단건 `$6.99` / 팀 `월 $24` 결제 모달(Paddle 리허설) 유지.

### ② 보드 목적별 선물 제휴 매칭 슬롯 (P5 · P6)
- P5(포장 직후)와 P6(선물 열기 마지막 엔딩 화면) 하단에 **`🎁 마음과 함께 가벼운 선물 보내기`** 추천 카드 2~3개와
  하단 배너 광고 지면, 대가성 안내 1줄을 자동 노출합니다.
- 목적(`board.occasion`)에 맞춰 기본 샘플이 매칭됩니다 — 생일→카카오+모닥소, 합격·졸업→카카오+쿠팡,
  결혼·기념일→모닥소+카카오, 퇴사·승진·감사→쿠팡+모닥소, 나머지·직접 입력→공통(`all`)로 채움.
- P6에는 우하단 `🎁 선물 추천` 버튼(데스크톱)으로 같은 목록을 모달에서도 봅니다. 모바일은 엔딩 화면의 가로 스크롤 한 줄.
- 저장 키: `localStorage['clapo_v2_affiliates'] = [{id, title, channel, price, url, purpose, active, order}]`
  → 어드민에서 저장하면 P5/P6에 즉시 반영(같은 오리진).

### ③ 기업·단체 B2B 4칸 문의 (운영: **토브로스**)
- 랜딩(요금 안내·하단)·기업 섹션에 **`🏢 기업·단체 맞춤 이벤트 문의`** 버튼.
- 객관식 4칸 폼: ① 목적(신입 환영/창립기념/퇴사 송별/기타) ② 패키지(라이트 30~50만 원 / 풀 100만 원~)
  ③ 희망 일정(+ 선택 날짜) ④ 회사명·담당자 연락처·이메일. 모든 입력창에 X(지우기) 버튼.
- 제출하면 `localStorage['clapo_v2_b2b_inquiries']`에 저장하고 **자동 견적 요약**(접수번호·패키지·범위·회신 기한)을 보여줍니다.
- 화면·문구의 운영 주체 표기는 `토브로스` 하나만 사용합니다.

### ④ 어드민 연동 (`/clapo/v2/admin.html`)
- 좌측 사이드바에 **`🎁 선물·제휴 매칭`**·**`🏢 B2B 문의·세팅`** 메뉴 추가(기존 7메뉴 + 2).
- 선물·제휴 매칭: 목적별 상품(상품명·채널·가격·링크·대상 목적·노출 ON/OFF) 추가/수정/삭제, 기본값 복원, 생일 보드 기준 실시간 미리보기.
- B2B 문의·세팅: 접수 목록(검색 대신 상태 필터)·상태 변경(신규/검토중/견적발송/완료)·삭제,
  고객사 3분 세팅(고객사명·로고 URL·브랜드 컬러·환영 문구) → 보드 미리보기 → `clapo_v2_b2b_setting` 저장 + 문의에 함께 보관.
- 어드민 감사 로그에 `AFF_ADD/AFF_UPDATE/AFF_TOGGLE/AFF_DELETE/AFF_RESET/B2B_STATUS/B2B_SETTING/B2B_DELETE`가 기록됩니다.

### 그 밖에
- 상단 브랜드 옆에 `V2`(한국어판은 `한국 무료판`) 배지 표시.
- 언어 전환 시 한국어판 무료 블록/영문판 결제 블록이 서로 숨겨집니다(`.v2-ko-only` / `.v2-en-only`).
- V1에 있던 관리자 콘솔 버그 1건 수정: 저장된 상태를 다시 열 때 `state`가 비어 대시보드가 깨지던 문제(`loadState()`에서 `state = parsed`).

## 파일

```
clapo/v2/
  index.html new.html board.html reveal.html manage.html legal.html admin.html
  assets/
    clapo.css clapo-admin.css      V1 스타일(복사)
    clapo-v2.css                   V2 추가 스타일(배지·선물 슬롯·광고 지면·B2B 폼·어드민 프리뷰)
    clapo-i18n.js clapo-store.js   V1 + V2 수정(무료 포장·한국어판 인원 무제한·`v2.cta`)
    clapo-common.js clapo-legal.js clapo-xlsx.js
    clapo-v2.js                    V2 모듈(제휴 매칭·B2B 문의·배지·언어판 토글)
    clapo-admin.js                 V1 + V2 패널(선물·제휴 / B2B·세팅)
    demo/                          데모 사진·음성·BGM
```

## 주의 (실서비스 전)

- 제휴 링크는 **샘플**입니다(카카오 선물하기·쿠팡·네이버쇼핑 검색). 실제 파트너 링크로 어드민에서 교체해야 수익이 잡힙니다.
- 하단 광고 지면은 지면 판매 전까지 안내문만 표시하는 자리입니다.
- 저장은 브라우저 단위라 다른 기기와 공유되지 않습니다(서버 모드는 `clapo-store.js`의 Supabase 설정으로 전환).
- 결제·환불 약관(`legal.html`)은 영문판 기준 문구를 그대로 두었습니다. 한국어판 전면 무료에 맞춘 약관 정리는 별도 작업입니다.

## 검증 (2026-12-06)

`qa/clapo-v2-qa.py` (Chromium, PC 1440 · 모바일 390) — **53항목 전부 통과, 콘솔 에러 0, 가로 넘침 0px**
- V1 `/clapo/`·`/clapo/admin.html` 정상 로드, V2 배지 없음(V1 무변경 확인)
- KO: 무료 포장 → P5/P6 선물 슬롯·광고 지면, B2B 4칸 제출·저장, 워터마크 없음, 바이럴 CTA
- EN: `$6.99` 결제 모달 유지, 선물 슬롯 미노출
- 어드민: 제휴 목록/추가/토글, B2B 목록·상태 변경, 3분 세팅 미리보기·저장, 모바일 카드형 목록

스크린샷: `qa/clapo-v2-p6.png`, `qa/clapo-v2-mobile.png`, `qa/clapo-v2-admin.png`,
`qa/clapo-v2-admin-affiliates.png`, `qa/clapo-v2-admin-mobile.png`, `qa/clapo-v2-landing.png`, `qa/clapo-v2-p5-free-pack.png`, `qa/clapo-v2-en-pay.png`
