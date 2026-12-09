# 작업 목록 — 1단계 A. 같이 달리기 (초안)

> 계획: `tasks/plan-stage1.md`
> 모든 작업 공통: `npm run test:all` 통과 + Playwright 세로 화면 캡처 확인 + git commit

## 계정 없이 먼저 (FakeTransport)

- [x] **A1. 통신 경계와 친구 움직임 계산** (S)
  - 내용: `Transport` 약속(방 들어가기·나가기, 내 상태 보내기, 친구 상태 받기, 누가 있는지), 탭끼리 통하는 `FakeTransport`, 친구 거리를 1초 사이 매끄럽게 채우는 순수 로직.
  - 합격: 단위 — 1초 사이 거리가 속도대로 늘어남 / 새 값이 와도 한 번에 0.5m 넘게 튀지 않음 / 옛날 값 무시 / 5초 무소식이면 끊김 표시
  - 파일: `src/net/transport.js`, `src/net/fake-transport.js`, `src/sim/remote-runner.js`, `tests/unit/remote-runner.test.js`

- [x] **A2. 친구 캡슐 그리기** (S)
  - 내용: 내 캡슐을 재사용해 색만 다른 친구 러너, 머리 위 닉네임(큰 글씨), 최대 7명.
  - 합격: E2E — 가짜 친구 2명을 넣으면 화면에 보이고 걸음이 친구 속도대로 움직임 / 친구 발도 미끄러지지 않음(< 2cm) / 친구 7명일 때 draw call·삼각형 예산 통과
  - 파일: `src/scene/remote-runners.js`, `src/scene/runner.js`, `tests/e2e/friends.spec.js`

- [x] **A2.5 배번표** (S) — 사용자 아이디어(ideas §12, 2026-12-09)
  - 내용: 머리 위 닉네임 대신 캡슐 등에 흰 배번표(닉네임 + 고른 번호). 친구 배번표는 한 그림(아틀라스)에 모아 InstancedMesh 하나로.
  - 합격: E2E — 친구 7명 draw call ≤ 30(26) / 발 미끄러짐 < 2cm / 캡처에서 가까운 친구 배번표 글자가 읽힘
  - 색·무늬 꾸미기는 나중(보상·꾸미기 단계)

- [ ] **A3. 입장과 방 화면** (M)
  - 내용: 닉네임·배번표 번호 입력(저장, 번호는 안 고르면 자동) → "방 만들기"(헷갈리는 글자를 뺀 4자리 코드) 또는 "코드 입력" → 대기실(들어온 사람 목록) → 방장이 출발 → 5초 카운트다운 동시 시작. "혼자 달리기"도 그대로 남김.
  - 합격: E2E — 탭 2개가 같은 코드로 들어가 서로 목록에 보임 / 출발 후 두 탭의 시작 시각 차이 < 0.5초 / 서로의 캡슐이 보이고 거리가 맞음 / 큰 글씨·큰 버튼
  - 파일: `src/ui/lobby.js`, `src/net/room.js`, `index.html`, `style.css`, `tests/e2e/room.spec.js`

## 계정이 필요한 것 (Supabase)

- [ ] **A4. Supabase 연결** (M)
  - 내용: `@supabase/supabase-js` 설치, 익명 로그인, `SupabaseTransport`(Presence = 입장 목록, Broadcast = 1초 위치), 끊기면 재접속, 키는 `.env.local` + GitHub Actions 변수.
  - 합격: JS gzip 250KB 이하 / **폰 + PC 크롬으로 같은 방에서 같이 출발해 서로 보임(사용자 확인)**
  - 파일: `src/net/supabase-transport.js`, `src/net/supabase-client.js`, `.github/workflows/deploy.yml`, `.env.example`

### ✅ 확인 지점 A-1 — 폰 + PC로 같이 달리기

## 같이 달리는 느낌 더하기

- [ ] **A5. 응원 버튼** (S)
  - 내용: 누르면 상대 화면에 "○○님이 응원해요!" + 짧은 소리(음악 위에 겹쳐도 들리게). 연타 제한.
  - 합격: E2E — 탭 1에서 누르면 탭 2에 표시 / 2초 안에 여러 번 눌러도 1번만

- [ ] **A6. 그룹 모드** (S)
  - 내용: 방 만들 때 "실제 거리 / 그룹" 선택. 그룹은 모두 같은 위치에 모여 달리고 각자 목표(5km) 대비 %만 표시.
  - 합격: E2E — 그룹 모드에서 속도가 달라도 캡슐이 나란히, % 표시가 각자 거리에 맞음

- [ ] **A7. 화면 정보 정리** (S) — 시작 전 사용자와 결정 (ideas §11)
  - 내용: 트레드밀과 겹치는 숫자를 숨길지·작게 할지, 친구 정보("8.0km/h") 표시 방식.

### ✅ 확인 지점 A-2 — 폰 + PC로 응원·그룹 모드 확인
