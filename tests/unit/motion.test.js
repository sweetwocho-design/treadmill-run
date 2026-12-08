import { describe, it, expect } from 'vitest';
import { bodyMotion } from '../../src/sim/motion.js';
import { gaitWeights } from '../../src/sim/gait.js';

const at = (v, stepPhase = 0.5) => bodyMotion(v, gaitWeights(v), stepPhase);

describe('몸 반동·숙임·팔치기 (SPEC §3.2)', () => {
  it('달리기 출렁임: 8km/h 6cm, 15km/h 8cm', () => {
    expect(at(8).bounceAmpM).toBeCloseTo(0.06, 3);
    expect(at(15).bounceAmpM).toBeCloseTo(0.08, 3);
  });

  it('걷기 2cm, 빠른 걸음 3cm', () => {
    expect(at(4).bounceAmpM).toBeCloseTo(0.02, 3);
    expect(at(6).bounceAmpM).toBeCloseTo(0.03, 3);
  });

  it('착지 순간(걸음 위상 0)이 가장 낮고, 걸음 가운데가 가장 높다', () => {
    expect(at(10, 0).bounceM).toBeCloseTo(0, 5);
    expect(at(10, 0.5).bounceM).toBeCloseTo(at(10).bounceAmpM, 5);
    expect(at(10, 0.25).bounceM).toBeLessThan(at(10, 0.5).bounceM);
  });

  it('상체 숙임: 걷기 1°, 빠른 걸음 2°, 달리기 8km/h 4° → 15km/h 10°', () => {
    expect(at(4).leanDeg).toBeCloseTo(1, 3);
    expect(at(6).leanDeg).toBeCloseTo(2, 3);
    expect(at(8).leanDeg).toBeCloseTo(4, 3);
    expect(at(15).leanDeg).toBeCloseTo(10, 3);
  });

  it('팔치기: 걷기 ±12°, 빠른 걸음 ±30°, 달리기 8km/h ±25° → 15km/h ±45°', () => {
    expect(at(4).armSwingDeg).toBeCloseTo(12, 3);
    expect(at(6).armSwingDeg).toBeCloseTo(30, 3);
    expect(at(8).armSwingDeg).toBeCloseTo(25, 3);
    expect(at(15).armSwingDeg).toBeCloseTo(45, 3);
  });

  it('달리기 구간에서 속도가 오르면 숙임·팔치기·출렁임이 커지고 상한을 지킨다', () => {
    let prev = at(7);
    for (let v = 7.5; v <= 25; v += 0.5) {
      const cur = at(v);
      expect(cur.leanDeg).toBeGreaterThanOrEqual(prev.leanDeg);
      expect(cur.armSwingDeg).toBeGreaterThanOrEqual(prev.armSwingDeg);
      expect(cur.bounceAmpM).toBeGreaterThanOrEqual(prev.bounceAmpM);
      prev = cur;
    }
    expect(at(25).leanDeg).toBeLessThanOrEqual(14);
    expect(at(25).armSwingDeg).toBeLessThanOrEqual(55);
    expect(at(25).bounceAmpM).toBeLessThanOrEqual(0.1);
  });

  it('과장 정도 2.0이면 출렁임·숙임·팔치기가 두 배 (박자와 무관)', () => {
    const base = at(10);
    const big = bodyMotion(10, gaitWeights(10), 0.5, 2);
    expect(big.bounceAmpM).toBeCloseTo(base.bounceAmpM * 2, 5);
    expect(big.leanDeg).toBeCloseTo(base.leanDeg * 2, 5);
    expect(big.armSwingDeg).toBeCloseTo(base.armSwingDeg * 2, 5);
  });
});
