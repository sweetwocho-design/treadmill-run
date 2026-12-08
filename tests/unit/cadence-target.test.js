import { describe, it, expect } from 'vitest';
import { createCadenceTarget } from '../../src/sim/cadence-target.js';
import { cadenceSpm } from '../../src/sim/gait.js';

describe('목표 케이던스', () => {
  it('처음에는 추천값(키·속도 추정)을 따른다', () => {
    const t = createCadenceTarget(null);
    expect(t.custom).toBe(null);
    expect(t.effective(8, 1.7)).toBe(163);
    expect(t.effective(10, 1.7)).toBe(170);
  });

  it('추천값은 정수로 반올림', () => {
    const t = createCadenceTarget(null);
    expect(t.recommended(9, 1.7)).toBe(Math.round(cadenceSpm(9, 1.7)));
  });

  it('+를 누르면 추천값에서 1 올린 값이 내 목표가 되고, 속도를 바꿔도 유지', () => {
    const t = createCadenceTarget(null);
    t.step(+1, 8, 1.7);
    expect(t.custom).toBe(164);
    expect(t.effective(12, 1.7)).toBe(164);
    t.step(-1, 12, 1.7);
    t.step(-1, 12, 1.7);
    expect(t.effective(8, 1.7)).toBe(162);
  });

  it('범위 100~210을 넘지 않는다', () => {
    const hi = createCadenceTarget(210);
    expect(hi.step(+1, 8, 1.7)).toBe(false);
    expect(hi.custom).toBe(210);
    const lo = createCadenceTarget(100);
    expect(lo.step(-1, 8, 1.7)).toBe(false);
    expect(lo.custom).toBe(100);
  });

  it('추천으로 되돌리면 다시 속도를 따른다', () => {
    const t = createCadenceTarget(175);
    t.reset();
    expect(t.custom).toBe(null);
    expect(t.effective(8, 1.7)).toBe(163);
  });

  it('저장된 값이 이상하면 추천값을 쓴다', () => {
    expect(createCadenceTarget(999).custom).toBe(null);
    expect(createCadenceTarget(Number.NaN).custom).toBe(null);
    expect(createCadenceTarget(170.4).custom).toBe(170);
  });

  it('값이 바뀌면 알린다 (저장용)', () => {
    const t = createCadenceTarget(null);
    const seen = [];
    t.onChange((v) => seen.push(v));
    t.step(+1, 8, 1.7);
    t.reset();
    expect(seen).toEqual([164, null]);
  });
});
