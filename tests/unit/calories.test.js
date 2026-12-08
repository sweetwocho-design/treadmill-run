import { describe, it, expect } from 'vitest';
import { kcalPerMin, foodEquivalent, FOODS } from '../../src/sim/calories.js';

describe('소모 칼로리 (ACSM 평지 공식)', () => {
  it('달리기 8km/h, 70kg ≈ 분당 10.6kcal (5km ≈ 396kcal)', () => {
    expect(kcalPerMin(8, 70)).toBeCloseTo(10.56, 1);
    expect(kcalPerMin(8, 70) * 37.5).toBeCloseTo(396, -1);
  });

  it('걷기 5km/h, 70kg ≈ 분당 4.1kcal', () => {
    expect(kcalPerMin(5, 70)).toBeCloseTo(4.14, 1);
  });

  it('걷기→달리기 사이는 부드럽게 이어지고, 빠를수록·무거울수록 많이 쓴다', () => {
    let prev = 0;
    for (let v = 3; v <= 15; v += 0.1) {
      const k = kcalPerMin(v, 70);
      expect(k).toBeGreaterThan(prev);
      prev = k;
    }
    expect(kcalPerMin(8, 90)).toBeGreaterThan(kcalPerMin(8, 60));
  });

  it('몸무게를 안 넣었거나(0) 멈춰 있으면 0', () => {
    expect(kcalPerMin(8, 0)).toBe(0);
    expect(kcalPerMin(0, 70)).toBe(0);
  });
});

describe('칼로리를 음식으로', () => {
  it('고른 음식 개수 × 음식 칼로리 ≈ 소모 칼로리 (0.5개 단위)', () => {
    for (const kcal of [120, 250, 396, 700, 1500]) {
      for (let seed = 0; seed < 1; seed += 0.1) {
        const f = foodEquivalent(kcal, () => seed);
        expect(f.count % 0.5).toBe(0);
        expect(Math.abs(f.count * f.kcal - kcal)).toBeLessThanOrEqual(f.kcal * 0.25 + 1e-9);
      }
    }
  });

  it('보기 좋게 1~4개가 되는 음식을 고른다 (가능하면)', () => {
    for (let seed = 0; seed < 1; seed += 0.05) {
      const f = foodEquivalent(396, () => seed);
      expect(f.count).toBeGreaterThanOrEqual(1);
      expect(f.count).toBeLessThanOrEqual(4);
    }
  });

  it('오차가 15% 안쪽인 음식만 고른다 (396kcal에 라면 1봉지=500은 안 됨)', () => {
    for (const kcal of [180, 250, 396, 520, 640, 900, 1200]) {
      for (let seed = 0; seed < 1; seed += 0.05) {
        const f = foodEquivalent(kcal, () => seed);
        expect(Math.abs(f.count * f.kcal - kcal) / kcal, `${kcal} → ${f.name} ${f.count}`).toBeLessThanOrEqual(0.15);
      }
    }
  });

  it('아주 적으면 가장 작은 음식 반 개, 0이면 없음', () => {
    expect(foodEquivalent(30, () => 0)).toMatchObject({ name: FOODS[0].name, count: 0.5 });
    expect(foodEquivalent(0, () => 0)).toBe(null);
  });
});
