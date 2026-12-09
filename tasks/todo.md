# 작업 목록 — 0단계

> 계획: `tasks/plan.md` · 스펙: `SPEC.md`
> 모든 작업 공통 확인: `npm run test:all` 통과 + Playwright 세로 화면 캡처 확인 + git commit

## 1단계 · 기반

- [x] **T1. 프로젝트 뼈대** (S)
  - 내용: Vite + `three@0.187.0` + Vitest + Playwright + basic-ssl 설치, `index.html`에 전체 화면 캔버스, 빈 three.js 장면(하늘색 배경).
  - 합격: `npm run dev`가 https로 뜸 / `npm test`·`npm run test:e2e` 실행됨 / E2E: 412×915에서 캔버스 표시, 콘솔 에러 0, 캡처 저장
  - 파일: `package.json`, `vite.config.js`, `playwright.config.js`, `index.html`, `src/main.js`, `.gitignore`, `tests/e2e/smoke.spec.js`
  - 의존: 없음

- [x] **T2. 렌더러 설정 + 30fps 제한** (S)
  - 내용: `renderer.js`(antialias 끔, low-power, pixelRatio ≤1.5, 안개 120m, 조명, 크기 조절), `frame-limiter.js`, `THREE.Timer` 연결, `config.js` 시작.
  - 합격: 단위: 120Hz·60Hz 입력 → 초당 렌더 30±1 / E2E: 5초간 렌더 횟수 ≤ 155
  - 파일: `src/scene/renderer.js`, `src/sim/frame-limiter.js`, `src/config.js`, `src/main.js`, `tests/unit/frame-limiter.test.js`
  - 의존: T1

### ✅ 확인 지점 1
- [x] 빌드·테스트 통과, 사용자 폰에서 https 주소로 빈 장면이 열림 (GitHub Pages, 2026-12-08 확인)

## 2단계 · 핵심 느낌 (위험 큼 → 먼저)

- [x] **T3. 길과 추적 카메라** (M)
  - 내용: 길(폭 7m)·차선 점선(3m+5m)·가로수(8m)·가로등(30m)·500m 거리 표지를 InstancedMesh로, 러너 앞 120m~뒤 20m만 재배치. 카메라: 뒤 4.0m·위 2.2m, 앞 6m 응시. 임시로 고정 8km/h로 앞으로 이동.
  - 합격: E2E 캡처에서 길·나무·가로등 보임 / 3초 후 카메라 z가 약 6.7m 이동 / draw call ≤ 30
  - 파일: `src/scene/road.js`, `src/scene/camera-rig.js`, `src/config.js`, `src/main.js`, `tests/e2e/scene.spec.js`
  - 의존: T2

- [x] **T4. 걸음 모델 (순수 로직)** (S)
  - 내용: 케이던스표 보간, 키 보정, 걸음 길이, 거리 기반 위상, 걷기/빠른 걸음/달리기 구분과 섞임 비율, 디딤 발 위치, 케이던스 0.5초 부드러운 추종.
  - 합격: 8km/h·170cm → 160~166spm, 걸음 0.78~0.86m / 디딤 중 발 월드 z 변화 < 1cm / 4.0·6.0·8.0 → 걷기·빠른 걸음·달리기, 5.25·6.75 → 섞임 0.5 / 걸음 길이 속도에 단조 증가
  - 파일: `src/sim/gait.js`, `src/config.js`, `tests/unit/gait.test.js`
  - 의존: T1

- [x] **T5. 캡슐 러너** (M)
  - 내용: 캡슐 몸통 + 블록 발 2 + 블록 팔 2 + 가짜 그림자. T4 값으로 다리·팔 움직임(3가지 동작), 디딘 발은 땅에 고정.
  - 합격: E2E 측면·후면 캡처에서 발이 번갈아 디딤 / `window.__game`으로 읽은 디딤 발 월드 z 변화 < 2cm / 매 프레임 `new` 없음
  - 파일: `src/scene/runner.js`, `src/main.js`, `src/config.js`, `tests/e2e/runner.spec.js`
  - 의존: T3, T4

- [x] **T6. 속도 입력 + 달리기 상태 + HUD** (M)
  - 내용: `SpeedSource`/`ManualSpeedSource`(0~25, 0.1 단위, 길게 누르면 초당 1.0), run-state(시간·거리 적분, 큰 dt), format, HUD 4칸(숫자 ≥40px), +/−(72px)·시작 버튼, 마지막 속도 기억. 러너·풍경 속도를 입력값에 연결.
  - 합격: 단위: 80×(+0.1)=정확히 8.0, 25 초과 거부, 8km/h 60초=133.3m, 페이스 `7'30"`·`--'--"`, 시간 형식 / E2E: + 20번 → 10.0, 25에서 + → 유지+안내 문구, 시작 3초 후 거리·시간 증가, HUD font-size ≥ 40px
  - 파일: `src/sim/speed-source.js`, `src/sim/run-state.js`, `src/sim/format.js`, `src/ui/hud.js`, `src/ui/controls.js` (+ `index.html`, `main.js`, 테스트 3개)
  - 의존: T2 (T5와 독립, T5 뒤에 연결)

- [x] **T6.5. 목표 케이던스 (페이서)** (S) — 사용자 요청으로 추가(2026-12-08)
  - 내용: 추천값(키·속도 추정)에서 출발해 +/− 1spm으로 목표 박자 설정, 저장, "추천으로" 복귀. 출발 전·일시정지 때만 표시. 걸음 모델이 목표 박자를 따름.
  - 합격: 단위: 처음 163(8km/h) / +1 → 164 고정, 속도 바꿔도 유지 / 100~210 / 목표 175에서도 디딘 발 미끄러짐 < 1cm / E2E: 칸 표시·조절·추천으로·달리는 중 숨김·새로고침 후 유지·실제 spm ≈ 목표
  - 파일: `src/sim/cadence-target.js`, `src/sim/gait.js`, `src/ui/cadence-panel.js`, `index.html`·`style.css`·`main.js`, 테스트
  - 의존: T6

### ✅ 확인 지점 2 — 사용자 폰 1차 확인
- [ ] 테스트 전부 통과
- [ ] 사용자가 트레드밀에서 짧게(2~3분): 발 박자·속도감이 "대략" 맞는지 → 필요하면 `CADENCE_TABLE` 조절
- [ ] 다음 단계 진행 승인

## 3단계 · 달리는 느낌 다듬기

- [x] **T7. 몸 반동** (S)
  - 내용: `motion.js` — 상하 출렁임(달리기 6~8cm, 걷기 2~3cm), 상체 숙임(1°/2°/4°~10°), 팔치기(±12°/±30°/±25°~45°). 러너에 적용.
  - 합격: 단위: 숙임·팔치기 속도에 단조 증가·상한 지킴 / E2E 8·15km/h 측면 캡처 비교
  - 파일: `src/sim/motion.js`, `src/scene/runner.js`, `src/config.js`, `tests/unit/motion.test.js`
  - 의존: T5, T6

- [x] **T8. FOV·카메라 흔들림·흔들림 토글** (S)
  - 내용: FOV 55°→63°(1초 부드럽게), 흔들림 ≤1.5cm(카메라는 러너 평균 높이 추적), 달리기 화면 구석 토글(≥56px), `localStorage` 저장(처음 기본 켜짐).
  - 합격: 단위: 흔들림 끄면 0, FOV 상한 / E2E: 토글로 끄기 → 새로고침 후 유지 → 다시 켜기
  - 파일: `src/scene/camera-rig.js`, `src/sim/motion.js`, `src/ui/settings-store.js`, `src/ui/controls.js`, `tests/e2e/shake.spec.js`
  - 의존: T7

- [x] **T9. 발소리** (S)
  - 내용: Web Audio 합성 "툭"(노이즈+저역 필터 40ms, 좌우 약간 다르게), 디딤 순간에 재생, 시작 버튼 터치 때 AudioContext 시작.
  - 합격: E2E: 시작 후 5초간 발소리 호출 횟수 ≈ 케이던스×5/60 (±2) / 콘솔 에러 0
  - 파일: `src/platform/audio.js`, `src/main.js`, `tests/e2e/audio.spec.js`
  - 의존: T5, T6

### ✅ 확인 지점 3
- [ ] 테스트 전부 통과, 8·10·15km/h 캡처 확인

## 4단계 · 완성

- [x] **T10. Wake Lock·세로 안내·숨김 처리** (S)
  - 내용: 시작 시 Wake Lock, 다시 보일 때 재요청, 미지원 안내 1회. 가로면 "폰을 세로로 돌려 주세요"(렌더 멈춤, 시간은 계속). 숨김 시 렌더 정지.
  - 합격: E2E: 915×412 → 안내 표시 / Wake Lock 요청 호출 확인(모의) / 단위: 숨김 후 복귀 시 거리 = 속도×경과시간
  - 파일: `src/platform/wake-lock.js`, `src/platform/orientation.js`, `src/ui/overlays.js`, `src/main.js`, `tests/e2e/platform.spec.js`
  - 의존: T6

- [x] **T11. 완주 멈춤·일시정지·끝내기** (S)
  - 내용: 5000m에서 시간·거리 정지, 러너 감속 후 정지, 완주 화면(시간·평균 페이스). 일시정지/이어달리기, 끝내기(확인 1번).
  - 합격: 단위: 5000m 완주 이벤트 1번, 이후 고정 / E2E(`?timescale`): 완주 화면 표시 후 2초간 값 불변 / 일시정지 2초간 거리 불변
  - 파일: `src/sim/run-state.js`, `src/ui/overlays.js`, `src/ui/controls.js`, `src/scene/runner.js`, `tests/e2e/finish.spec.js`
  - 의존: T6, T10(overlays)

- [x] **T12. 설정 화면** (S)
  - 내용: 키(140~210cm), 카메라 흔들림, 발소리 켜기/끄기·음량, 디버그 표시. 모두 저장.
  - 합격: E2E: 키 190 설정 → 디버그 표시의 spm이 170cm보다 낮음 / 새로고침 후 값 유지
  - 파일: `src/ui/settings.js`, `src/ui/settings-store.js`, `index.html`, `tests/e2e/settings.spec.js`
  - 의존: T8, T9

- [x] **T13. 성능 예산·PWA manifest** (S)
  - 내용: 디버그 표시에 draw call·삼각형, E2E에서 예산 검사. `manifest.webmanifest`(portrait), 아이콘.
  - 합격: draw call ≤30, 삼각형 ≤30,000, fps ≤31 / 빌드 JS gzip ≤250KB / manifest 로드 확인
  - 파일: `public/manifest.webmanifest`, `public/icons/*`, `index.html`, `tests/e2e/perf.spec.js`
  - 의존: T12

- [x] **T13.5 몸무게·칼로리를 음식으로** (S) — 사용자 추가 요청(SPEC §11-8)
  - 내용: 설정에 몸무게(선택), 완주 화면에 태운 칼로리를 음식 그림으로
  - 합격: 단위 — ACSM 공식 값, 음식 개수 오차 15% 이내 / E2E — 70kg 8km/h 5km ≈ 396kcal, 음식 문장 표시, 몸무게 없으면 안내, 저장 유지

- [x] **T14. 트레드밀 합격 시험 기록지** (XS)
  - 내용: `docs/acceptance-log.md` — SPEC §8.4 준비물·T1~T5 표·배터리·조절한 값 기록 칸. 폰 접속 방법 안내.
  - 합격: 문서 존재, SPEC §8.4와 항목 일치
  - 파일: `docs/acceptance-log.md`
  - 의존: T13

### ✅ 확인 지점 4 — 0단계 완료 판정
- [ ] SPEC §8.1 단위·§8.2 E2E·§8.3 성능 예산 전부 통과
- [ ] **사용자 트레드밀 10분 시험** (기획 14장) — 1회차 2026-12-09, 6km/h로 전부 통과(`docs/acceptance-log.md`). 8~10km/h는 아직
  - [x] T1 화면 속 발과 내 발 박자가 맞는다 (소리로 맞춤)
  - [x] T2 앞으로 달려 나가는 느낌(속도감)
  - [x] T3 10분 동안 멀미 없음
  - [x] T4 폰이 뜨거워지지 않고 화면이 꺼지지 않음
  - [x] T5 달리면서 숫자가 한눈에 읽힘 (단, 숫자 자체가 중요하지 않음 → ideas §11)
