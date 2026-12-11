import { describe, it, expect } from 'vitest';
import { cadenceSpm, createGait, gaitWeights, stepLengthM } from '../../src/sim/gait.js';

const DT = 1 / 30;

describe('케이던스·걸음 길이', () => {
  it('8km/h·170cm → 160~166spm, 걸음 0.78~0.86m', () => {
    expect(cadenceSpm(8, 1.7)).toBeGreaterThanOrEqual(160);
    expect(cadenceSpm(8, 1.7)).toBeLessThanOrEqual(166);
    expect(stepLengthM(8, 1.7)).toBeGreaterThanOrEqual(0.78);
    expect(stepLengthM(8, 1.7)).toBeLessThanOrEqual(0.86);
  });

  it('속도가 오르면 걸음 길이가 커진다 (0.1km/h마다, 1~25km/h)', () => {
    let prev = 0;
    for (let v = 1; v <= 25.0001; v += 0.1) {
      const len = stepLengthM(v, 1.7);
      expect(len).toBeGreaterThan(prev);
      prev = len;
    }
  });

  it('키가 크면 박자가 느려진다', () => {
    expect(cadenceSpm(10, 1.9)).toBeLessThan(cadenceSpm(10, 1.7));
    expect(cadenceSpm(10, 1.5)).toBeGreaterThan(cadenceSpm(10, 1.7));
  });

  it('속도 0이면 케이던스·걸음 길이 0', () => {
    expect(cadenceSpm(0, 1.7)).toBe(0);
    expect(stepLengthM(0, 1.7)).toBe(0);
  });
});

describe('동작 구분 (걷기 / 빠른 걸음 / 달리기)', () => {
  it.each([
    [4.0, { walk: 1, brisk: 0, run: 0 }],
    [6.0, { walk: 0, brisk: 1, run: 0 }],
    [8.0, { walk: 0, brisk: 0, run: 1 }],
    [5.25, { walk: 0.5, brisk: 0.5, run: 0 }],
    [6.75, { walk: 0, brisk: 0.5, run: 0.5 }],
  ])('%skm/h', (v, expected) => {
    const w = gaitWeights(v);
    expect(w.walk).toBeCloseTo(expected.walk);
    expect(w.brisk).toBeCloseTo(expected.brisk);
    expect(w.run).toBeCloseTo(expected.run);
  });
});

/** speed로 seconds초 달리며 매 프레임 콜백. */
function run(gait, speedKmh, seconds, each = () => {}) {
  for (let i = 0; i < seconds * 30; i++) {
    gait.update(speedKmh, DT);
    each(gait);
  }
}

describe('발 미끄러짐 없음', () => {
  it.each([4, 6, 8, 12, 18])('%skm/h: 디딤 중 디딘 발의 월드 위치 변화 < 1cm', (v) => {
    const gait = createGait(1.7);
    run(gait, v, 2); // 케이던스 안정화
    let segment = null;
    let worst = 0;
    let stances = 0;
    run(gait, v, 5, (g) => {
      const f = g.foot('left');
      const worldM = g.state.distanceM + f.forwardM;
      if (f.inStance) {
        if (!segment) { segment = { min: worldM, max: worldM }; stances++; }
        segment.min = Math.min(segment.min, worldM);
        segment.max = Math.max(segment.max, worldM);
        worst = Math.max(worst, segment.max - segment.min);
      } else {
        segment = null;
      }
    });
    expect(stances).toBeGreaterThan(3);
    expect(worst).toBeLessThan(0.01);
  });

  it('위상은 이동 거리로만 진행한다: 같은 거리 = 같은 걸음 수', () => {
    const a = createGait(1.7);
    const b = createGait(1.7);
    run(a, 8, 2);
    run(b, 8, 2);
    a.update(8, 0.1);
    for (let i = 0; i < 10; i++) b.update(8, 0.01);
    expect(a.state.phase).toBeCloseTo(b.state.phase, 5);
  });

  it('속도 0이면 멈춘다', () => {
    const gait = createGait(1.7);
    run(gait, 8, 1);
    const { phase, distanceM } = gait.state;
    run(gait, 0, 1);
    expect(gait.state.phase).toBe(phase);
    expect(gait.state.distanceM).toBe(distanceM);
  });

  it('왼발·오른발이 번갈아 디딘다 (디딤 횟수 ≈ 케이던스)', () => {
    const gait = createGait(1.7);
    run(gait, 8, 2);
    const start = gait.state.strikeCount;
    run(gait, 8, 6);
    const perMin = ((gait.state.strikeCount - start) / 6) * 60;
    expect(Math.abs(perMin - cadenceSpm(8, 1.7))).toBeLessThan(12);
  });
});

describe('케이던스 부드러운 추종', () => {
  it('속도를 바꾸면 0.5초 안에 새 케이던스의 95%까지 따라간다 (뚝 끊기지 않음)', () => {
    const gait = createGait(1.7);
    run(gait, 8, 2);
    const from = gait.state.spm;
    gait.update(12, DT);
    expect(gait.state.spm).toBeLessThan(from + (cadenceSpm(12, 1.7) - from) * 0.5); // 한 프레임에 확 안 바뀜
    run(gait, 12, 0.5 - DT);
    const target = cadenceSpm(12, 1.7);
    expect(Math.abs(gait.state.spm - target)).toBeLessThan(Math.abs(target - from) * 0.05);
  });
});

describe('목표 케이던스 모드', () => {
  it('목표를 정하면 달리는 속도(8km/h~)에서는 속도와 상관없이 그 박자로 뛴다', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(175);
    run(gait, 8, 2);
    expect(gait.state.spm).toBeCloseTo(175, 1);
    run(gait, 12, 2);
    expect(gait.state.spm).toBeCloseTo(175, 1);
    expect(gait.state.stepLengthM).toBeCloseTo(12 / 3.6 / (175 / 60), 3);
  });

  it('목표 175에서도 디딘 발이 미끄러지지 않는다', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(175);
    run(gait, 8, 2);
    let seg = null;
    let worst = 0;
    run(gait, 8, 4, (g) => {
      const f = g.foot('left');
      const w = g.state.distanceM + f.forwardM;
      if (f.inStance) {
        seg ??= { min: w, max: w };
        seg.min = Math.min(seg.min, w);
        seg.max = Math.max(seg.max, w);
        worst = Math.max(worst, seg.max - seg.min);
      } else seg = null;
    });
    expect(worst).toBeLessThan(0.01);
  });

  it('천천히 출발하면 자연 박자에서 시작해, 속도가 오르며 목표까지 올라간다 (2026-12-11 사용자 요청)', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(175);
    run(gait, 4, 2); // 걷기: 목표가 아니라 몸에 맞는 박자
    expect(gait.state.spm).toBeCloseTo(cadenceSpm(4, 1.7), 0);
    run(gait, 7.25, 2); // 중간: 자연 박자와 목표 사이
    const mid = gait.state.spm;
    expect(mid).toBeGreaterThan(cadenceSpm(7.25, 1.7));
    expect(mid).toBeLessThan(175);
    run(gait, 8, 2); // 이 속도부터 목표
    expect(gait.state.spm).toBeCloseTo(175, 1);
  });

  it('목표를 지우면 다시 추정값', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(190);
    run(gait, 8, 1);
    gait.setTargetSpm(null);
    run(gait, 8, 2);
    expect(gait.state.spm).toBeCloseTo(cadenceSpm(8, 1.7), 0);
  });
});

import { nextStrike } from '../../src/sim/gait.js';

describe('다음 발 디딤 예측 (발소리 예약용)', () => {
  it('멈춰 있으면 없음', () => {
    const gait = createGait(1.7);
    expect(nextStrike(gait.state)).toBe(null);
  });

  it('남은 시간은 시간이 지나면 줄고, 디딤을 지나면 다음 걸음으로 넘어간다', () => {
    const gait = createGait(1.7);
    run(gait, 8, 1);
    const a = nextStrike(gait.state);
    gait.update(8, 0.01);
    const b = nextStrike(gait.state);
    if (b.stepIndex === a.stepIndex) expect(b.etaSec).toBeCloseTo(a.etaSec - 0.01, 4);
    else expect(b.stepIndex).toBe(a.stepIndex + 1);
  });

  it('디딤 간격 = 60 / 케이던스 (예측한 시각이 박자와 맞음)', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(170);
    run(gait, 8, 2);
    const times = new Map();
    let t = 0;
    for (let i = 0; i < 600; i++) {
      const n = nextStrike(gait.state);
      if (!times.has(n.stepIndex)) times.set(n.stepIndex, t + n.etaSec);
      gait.update(8, 1 / 120);
      t += 1 / 120;
    }
    const list = [...times.values()];
    for (let i = 1; i < list.length; i++) expect(list[i] - list[i - 1]).toBeCloseTo(60 / 170, 3);
  });

  it('왼발·오른발이 번갈아 나온다', () => {
    const gait = createGait(1.7);
    run(gait, 8, 1);
    const n = nextStrike(gait.state);
    expect(n.side).toBe(n.stepIndex % 2 === 0 ? 'left' : 'right');
  });
});
