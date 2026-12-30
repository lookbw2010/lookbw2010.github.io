# MotionLoaders 25 — AI 대기 모션 라이브러리

`AI STATE SPECIMEN / VOL. 01`(25 Ways to Show AI Thinking)의 25종 모션을 **이미지 0장·의존성 0개·순수 코드**로 구현한 단일 파일 라이브러리(`motion-loaders.js`, 62KB)와 인터랙티브 스튜디오(`index.html`)입니다. Canvas 2D 24종 + SVG 고이 필터 1종(`liquid-merge`).

| 파일 | 용도 |
|---|---|
| `motion-loaders.js` | UMD 라이브러리 (전역 `window.MotionLoaders` / CommonJS). CSS 자동 주입 |
| `motion-loaders.mjs` | 같은 코드의 ESM 빌드 (`import { mount, snippet, list } from './motion-loaders.mjs'`) |
| `index.html` | 스튜디오: 5×5 전체 보기 · 개별 커스터마이즈 · 원클릭 복사 3종 · URL 공유 |
| `README.md` | 이 문서 |

## 1분 시작

```html
<script src="motion-loaders.js"></script>
<div id="loader"></div>
<script>
  const loader = MotionLoaders.mount('#loader', 'pulse-core', { theme: 'paper', accent: '#FF6B57', size: 84 });
  loader.update({ speed: 1.4, stroke: 1.2 });   // 실시간 변경
  loader.setState('done');                      // thinking · idle · active · done
  // loader.pause(); loader.resume(); loader.destroy();
</script>
```

개별 임베드: 스튜디오에서 카드 클릭 → **개별 단독 HTML 복사** → 빈 `.html` 파일에 붙여넣으면 라이브러리 없이 혼자 동작합니다.

## 25종 목록 (01~25)

| # | id | 이름 | 카테고리 | 설명 |
|---|---|---|---|---|
| 01 | `pulse-core` | Pulse Core | 기하/궤도 | 코어 맥동 + 동심원 펄스 확산 |
| 02 | `token-stream` | Token Stream | 텍스트/UI | 토큰 캡슐 3줄이 좌→우 흐르며 색·너비 순환 |
| 03 | `matrix-scan` | Matrix Scan | 파형/스캔 | 4×4 도트 대각선 스캔 파동 |
| 04 | `orbital-pair` | Orbital Pair | 기하/궤도 | 기울어진 타원 궤도 위 두 광점 + 잔상 |
| 05 | `neural-spark` | Neural Spark | 기하/궤도 | 3계층 노드망 간선 점등 + 스파크 이동 |
| 06 | `waveform` | Waveform | 파형/스캔 | 세로 막대 9개 중앙 가중치 파형 |
| 07 | `phase-dial` | Phase Dial | 기하/궤도 | 방사형 눈금 16개 시계 방향 회전 페이드 |
| 08 | `pendulum` | Pendulum | 물리/유기 | 피벗 진자 스윙 + 잔상 꼬리 |
| 09 | `cube-wire` | Cube Wire | 기하/궤도 | 3D 투영 와이어프레임 큐브 회전 + 코어 |
| 10 | `folding-grid` | Folding Grid | 텍스트/UI | 2×2 타일 순차 3D 플립·강조색 |
| 11 | `ripple-ping` | Ripple Ping | 파형/스캔 | 중심 점 + 3중 소나 링 확산 |
| 12 | `cipher-lock` | Cipher Lock | 텍스트/UI | 글리프 스크램블 후 한 글자씩 잠금 (`text`) |
| 13 | `shimmer-bar` | Shimmer Bar | 텍스트/UI | 스켈레톤 3줄 위 시머 빛줄기 |
| 14 | `liquid-merge` | Liquid Merge | 물리/유기 | 두 원이 SVG 고이 필터로 융합·분리 |
| 15 | `radar-sweep` | Radar Sweep | 파형/스캔 | 동심원 레이더 부채꼴 빔 + 블립 |
| 16 | `step-ladder` | Step Ladder | 파형/스캔 | 가로 바 4개 순차 채움·하이라이트 |
| 17 | `prism-split` | Prism Split | 파형/스캔 | 백색 점 → 파랑·흰색·코랄 베지어 광선 3갈래 |
| 18 | `morph-poly` | Morph Poly | 물리/유기 | 둥근 다각형 윤곽 모핑·회전 + 코어 |
| 19 | `elastic-dots` | Elastic Dots | 물리/유기 | 점 3개 사인 점프 + 스쿼시&스트레치 |
| 20 | `type-cursor` | Type Cursor | 텍스트/UI | `> THINK` 타이핑·삭제 루프 + 블록 커서 (`text`) |
| 21 | `focus-frame` | Focus Frame | 텍스트/UI | L 브래킷 4개 호흡 수축·확장 + 핑 코어 |
| 22 | `lissajous` | Lissajous | 파형/스캔 | 8자 리사주 곡선 위 혜성 점 + 꼬리 |
| 23 | `hourglass` | Hourglass | 물리/유기 | 모래 흐름 후 회전 반전 |
| 24 | `orbit-ring` | Orbit Ring | 기하/궤도 | 분할 호 3개 서로 다른 속도·방향 회전 |
| 25 | `spark-burst` | Spark Burst | 물리/유기 | 4각 별 팝 회전 + 작은 점 공전 |

## 옵션

| 옵션 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| `theme` | `dark \| light \| paper` | `dark` | `paper` = 한지 크림 `#F4F0E8` 프리셋 (`#2B2620` / `#8E8271`) |
| `accent` | hex | `#FF6B57` | 강조색 (테마 기본값 덮어쓰기) |
| `primary` / `muted` | hex | 테마값 | dark `#F4F4F2`/`#5A5A60`, light `#1A1A1A`/`#5A5A60`, paper `#2B2620`/`#8E8271` |
| `bg` | CSS color | `transparent` | 배경색 (투명 가능) |
| `size` | px 32~240 | `84` | 크기 — 100×100 정규화 좌표라 선·글로우 비례 유지 |
| `speed` | 0.25~3 | `1` | 배속 |
| `stroke` | 0.6~2 | `1` | 선 굵기 배율 |
| `text` | string ≤18자 | 12:`SYNC` 20:`THINK` | 12 `cipher-lock`·20 `type-cursor` 문구 (빈 값 → 기본 문구) |
| `paused` | boolean | `false` | 일시정지 |
| `state` | `thinking \| idle \| active \| done` | `thinking` | idle 0.55×·흐림 / active 1.45× / done 0.35× + 완료 링 1회 |
| `reducedMotion` | `auto \| off` | `auto` | `auto`: `prefers-reduced-motion: reduce`면 정지 프레임 표시 |

## API

| 함수 / 메서드 | 반환 | 설명 |
|---|---|---|
| `MotionLoaders.mount(el\|selector, id, options)` | 핸들 | 마운트. 잘못된 id/대상은 예외 |
| `.update(opts)` / `.pause()` / `.resume()` / `.toggle()` | 핸들 / bool | 부분 옵션 병합·일시정지·재개 (`toggle`은 재생 중 여부) |
| `.setState(state)` / `.destroy()` | 핸들 / – | 상태 전환 (`done`은 완료 링) / DOM·루프 해제 |
| `.el` · `.getOptions()` · `.getState()` · `.isPaused()` | – | 호스트 요소·현재 옵션·상태 |
| `MotionLoaders.list()` | 25개 배열 | `{ no, id, name, ko, category, categoryKo, descKo, uses, hasText, svg }` |
| `MotionLoaders.snippet(id, options)` | HTML | 라이브러리 없이 단독 작동하는 1파일 HTML 생성 |
| `.get(id)` · `.themes` · `.accents` · `.categories` · `.states` · `.version` | – | 메타·프리셋 상수 |

## 반반플레이 적용 예시

```html
<!-- ① AI 결과 생성 중 (한지 크림 + 코랄) -->  <div id="bb-loading"></div>
<script>
  const l = MotionLoaders.mount('#bb-loading', 'cipher-lock', { theme: 'paper', text: 'SYNC', size: 96 });
  // 결과 도착 → l.setState('done');
</script>
<!-- ② 허브 카드 썸네일 (클래스 다중 마운트) --> <script>MotionLoaders.mount('.bb-card-thumb', 'spark-burst', { theme: 'paper', size: 64 });</script>
```

추천 조합: 로딩 카드 `shimmer-bar` · AI 생각 중 `type-cursor`/`morph-poly` · 검색·분석 `radar-sweep`/`neural-spark` · 완료 `spark-burst` · 시간 대기 `hourglass`. 카테고리: 기하/궤도 6 · 파형/스캔 7 · 텍스트/UI 6 · 물리/유기 6.

## 검증 요약 (Playwright Chromium)

320×568 / 375×667 / 390×844 / 414×896 / 1280×800 — 25종 전부 마운트·애니메이션, 콘솔 에러 0, 가로 스크롤 0, 전역 바(속도·크기·강조색·선굵기·일시정지) 동시 반영, 단독 HTML 25종 빈 페이지 개별 작동, URL 쿼리 복원, reduced-motion 정지 프레임 — **76/76 통과** (`qa/report.json`).
