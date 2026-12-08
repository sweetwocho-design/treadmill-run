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
  it('목표를 정하면 속도와 상관없이 그 박자로 뛴다', () => {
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

  it('목표를 지우면 다시 추정값', () => {
    const gait = createGait(1.7);
    gait.setTargetSpm(190);
    run(gait, 8, 1);
    gait.setTargetSpm(null);
    run(gait, 8, 2);
    expect(gait.state.spm).toBeCloseTo(cadenceSpm(8, 1.7), 0);
  });
});
