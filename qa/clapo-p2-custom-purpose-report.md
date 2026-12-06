# CLAPO P2 — 축하 목적 9종 + ✏️ 직접 입력 + 어드민 연동 QA 리포트

- 작성: 2026-12-06
- 대상: `clapo/new.html`, `clapo/assets/clapo-store.js`, `clapo/assets/clapo-i18n.js`, `clapo/assets/clapo-common.js`, `clapo/assets/clapo.css`, `clapo/board.html`, `clapo/reveal.html`, `clapo/manage.html`
- QA 스크립트: `qa/clapo_p2_custom_qa.py` (Python Playwright · Chromium + WebKit · 1280×800 / 390×844 / 360×844)
- 결과 JSON: `qa/clapo-p2-custom-qa-chromium.json`, `qa/clapo-p2-custom-qa-webkit-PC.json`, `qa/clapo-p2-custom-qa-webkit-MO390.json`, `qa/clapo-p2-custom-qa-webkit-MO360.json`
- 대표 스크린샷: `qa/clapo-p2-custom-purpose.png` (PC 전체 화면, 직접 입력 펼침 + `결혼` 입력)

## 1. 구현 내용

### 1-1. 축하 목적 9종 + 직접 입력
- 기본 9종(`clapo_purposes_v1` 폴백): 🚀 승진 / 🌿 퇴사 / 🎂 생일 / 💐 감사 / 👋 신입 환영 / 💍 결혼 / 👶 출산 / 🎓 합격·졸업 / 🥂 기념일
- 목적 칩 맨 끝에 `✏️ 직접 입력`(EN `✏️ Custom`) 추가, 선택 시 `#in-custom-purpose` 입력창이 부드럽게 펼쳐지고 자동 포커스
- 입력창 최대 20자, placeholder KO `예: 결혼, 출산, 합격, 기념일` / EN `e.g. Wedding, Graduation`
- 기존 `C.attachClearButtons()` X 버튼 자동 적용 → 값이 있을 때만 노출, 클릭 시 값 삭제 + 포커스 유지 + `input`/`change` 이벤트 발생
- 빈 값으로 `보드 만들기` → `축하할 일을 입력해 주세요.` 안내 후 입력창 포커스, 보드 생성 안 됨

### 1-2. 어드민 연동 (`clapo_purposes_v1`)
- `CLAPO_STORE.listPurposes()`가 `localStorage.clapo_purposes_v1`의 `[{ id, emoji, ko, en, active, order }]`를 읽어 `active`가 꺼지지 않은 항목만 `order` 순으로 반환, 키가 없거나 깨졌으면 기본 9종 폴백
- 어드민 목록의 라벨·이모지가 그대로 칩에 표시되고, 어드민이 추가한 새 목적(예: `집들이`, `청첩장`)도 보드 생성에 사용 가능
- 어드민 패널의 기본 9종 id(`promotion·farewell·birthday·thanks·welcome·wedding·baby·graduation·anniversary`)와 그대로 호환되며, 예전 id `newbaby` 보드도 `occ.newbaby` 별칭으로 같이 표시됩니다

### 1-3. 보드 데이터 저장 · P3/P6/P7 표시
- 보드에 `occasion`(키 또는 `custom`) + `purposeLabel` / `purposeLabelEn` / `purposeEmoji` 저장
- `CLAPO.purposeOf(board)`가 언어에 맞는 라벨·헤드라인·이모지를 해석 → `board.html`(P3), `reveal.html`(P6), `manage.html`(P7), P1 [내 보드] 목록에 동일하게 반영
- 직접 입력 예: `결혼` → P3 `지훈님, 결혼 축하해요 ✏️` / 부제 `결혼`, P6 표지 `지훈, 결혼 축하해요`, P7 `지훈 · 결혼`

### 1-4. 사용자 iPhone 스크린샷에서 발견된 문제 수정
- **테마 선택 카드**: 스와치(`.th-dot`)·카드 미리보기(`.th-card`)가 `position:absolute` + `th-viz` 높이 미적용(inline span)으로 제목·설명 위에 겹치던 문제 → `.th-viz`를 flex 행(높이 104px / 모바일 92px)으로 바꿔 스와치–텍스트 겹침 0%로 수정
- **모바일 푸터**: `padding-bottom`을 `calc(44px + env(safe-area-inset-bottom))`(모바일 `calc(38px + env(safe-area-inset-bottom))`)로 확보해 iOS Safari 하단 툴바에 약관 링크가 걸리지 않게 조정
- **모바일 칩 배치(추가 지시)**: 390·360px에서 9종+직접 입력이 5~7줄로 흩어지던 것을 4열 격자(이모지 위·라벨 아래, 18px 유지)로 바꿔 **3줄**로 정리

## 2. QA 결과

### Chromium — 전 항목 통과
| 뷰포트 | 검사 수 | 결과 |
|---|---|---|
| PC 1280×800 | 83 | 전부 PASS |
| 모바일 390×844 | 83 | 전부 PASS |
| 모바일 360×844 | 83 | 전부 PASS |

주요 실측값
- 기본 칩 10개(9종 + 직접 입력), 순서·이모지·라벨 KO/EN 일치
- 직접 입력 선택 → 패널 펼침(opacity 1 / 높이 149px) + 자동 포커스 + X 버튼 생성·빈 값 숨김
- X 클릭 → 값 삭제·X 숨김·포커스 유지, 받는 분/주선자 X 버튼과 독립 동작
- 빈 값 제출 → `축하할 일을 입력해 주세요.` 표시, 보드 생성 0건
- 커스텀 `결혼` 보드 → P3·P6·P7·P1에 표시 확인
- 어드민 목록(비활성 1건 제외 · order 정렬) 반영, EN 전환 시 `Housewarming / Wedding card / Custom`
- 가로 넘침 0px(모든 화면), 칩 겹침 0건, 콘솔 에러 0건
- 칩 줄 수: PC 2줄 / 모바일 390·360 **3줄**
- 테마 스와치–텍스트 겹침 0% (2장 × 3요소, PC 104px·모바일 92px 밴드)
- 푸터 padding-bottom 44px / 모바일 38px + safe-area, 약관 3개 링크 가림 없음

### WebKit
| 뷰포트 | 결과 |
|---|---|
| 모바일 390×844 | 83/83 PASS |
| 모바일 360×844 | 82/82 PASS |
| PC 1280×800 | 37/37 PASS (P2→P3→P6→P7 커스텀 목적 흐름) |

- 이 샌드박스의 WebKit 빌드는 `fontconfig`/GPU가 없는 환경이라 `board.html` 렌더 중 WebContent가 간헐적으로 죽습니다(같은 흐름을 단독 실행하면 정상 통과). WebKit PC의 "어드민 목록 + EN 칩" 단계는 이 크래시로 반복 중단되어, 같은 항목을 Chromium PC와 WebKit 모바일 390/360에서 확인했습니다.
- WebKit 검증 시 장식 효과(backdrop-filter·animation·transition)만 QA 중 비활성화했습니다. 레이아웃·텍스트·기능 검사는 동일합니다.

## 3. 라이브(Cloudflare Pages) 반영 확인

- 배포: 커밋 `1093465` → `https://lookbw2010-github-io.pages.dev/clapo/`(GitHub Pages 미러 `https://lookbw2010.github.io/clapo/`도 동일)
- `clapo/new.html`은 Cloudflare의 pretty URL 정책으로 `/clapo/new`로 308 리디렉트되어 정상 서빙됩니다.
- 라이브 스모크(qa/clapo_p2_custom_live_qa.py · Chromium PC 1280×800 / 모바일 390×844): 칩 10개·가로 넘침 0px·직접 입력 펼침+자동 포커스+X 버튼·`결혼` 보드 생성 후 P3 `지훈님, 결혼 축하해요 ✏️`·콘솔 에러 0건 — **10/10 PASS**
- 라이브 스크린샷: qa/clapo-p2-custom-purpose-live.png · 결과: qa/clapo-p2-custom-live-qa.json
- WebKit은 이 샌드박스 빌드에 TLS 지원이 없어 https 라이브 접속이 불가합니다(로컬 검증으로 대체).

## 4. 재현 방법

```bash
cd work/lookbw-hub
python3 qa/clapo_p2_custom_qa.py                        # Chromium + WebKit 전부
QA_SELECT=chromium python3 qa/clapo_p2_custom_qa.py     # 특정 묶음만
```
- 스크립트가 8822 포트에 정적 서버를 직접 띄웁니다(별도 서버 불필요).
- 이 샌드박스에서 Chromium은 `/workspace/.qa-deps/libs`의 시스템 라이브러리를 `LD_LIBRARY_PATH`로 연결해야 실행됩니다.
