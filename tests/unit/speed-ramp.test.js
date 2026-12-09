import { describe, it, expect } from 'vitest';
import { createSpeedRamp } from '../../src/sim/speed-ramp.js';

describe('트레드밀 가속', () => {
  it('출발하면 0에서 1초에 1km/h씩 올라 설정 속도에서 멈춘다', () => {
    const r = createSpeedRamp(1);
    expect(r.update(8, 1, true)).toBeCloseTo(1);
    for (let i = 0; i < 6; i++) r.update(8, 1, true);
    expect(r.kmh).toBeCloseTo(7);
    expect(r.update(8, 1, true)).toBeCloseTo(8);
    expect(r.update(8, 5, true)).toBe(8);
  });
  it('속도를 낮추면 서서히 내려가고, 멈추면 바로 0', () => {
    const r = createSpeedRamp(1);
    r.jumpTo(10);
    expect(r.update(8, 0.5, true)).toBeCloseTo(9.5);
    expect(r.update(8, 1, false)).toBe(0);
  });
  it('작은 조절(0.1km/h)은 거의 바로 따라간다', () => {
    const r = createSpeedRamp(1);
    r.jumpTo(8);
    expect(r.update(8.1, 1 / 30, true)).toBeCloseTo(8.0333, 3);
    expect(r.update(8.1, 1 / 30, true)).toBeCloseTo(8.0667, 3);
    expect(r.update(8.1, 1 / 30, true)).toBeCloseTo(8.1, 5);
  });
});
