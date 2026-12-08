import { describe, it, expect, vi } from 'vitest';
import { createManualSpeedSource } from '../../src/sim/speed-source.js';

describe('수동 속도 입력', () => {
  it('+0.1을 80번 누르면 정확히 8.0 (소수 누적 오차 없음)', () => {
    const src = createManualSpeedSource(0);
    for (let i = 0; i < 80; i++) src.step(+1);
    expect(src.getSpeedKmh()).toBe(8);
  });

  it('25.0을 넘는 입력은 거부하고 이유를 알려 준다', () => {
    const src = createManualSpeedSource(24.9);
    expect(src.step(+1)).toEqual({ ok: true });
    expect(src.step(+1)).toEqual({ ok: false, reason: 'max' });
    expect(src.getSpeedKmh()).toBe(25);
  });

  it('0 아래로 내려가지 않는다', () => {
    const src = createManualSpeedSource(0.1);
    src.step(-1);
    expect(src.step(-1)).toEqual({ ok: false, reason: 'min' });
    expect(src.getSpeedKmh()).toBe(0);
  });

  it('범위 밖 값을 직접 넣으면 거부한다', () => {
    const src = createManualSpeedSource(8);
    expect(src.set(25.1).ok).toBe(false);
    expect(src.set(-1).ok).toBe(false);
    expect(src.set(Number.NaN).ok).toBe(false);
    expect(src.getSpeedKmh()).toBe(8);
    expect(src.set(10.04).ok).toBe(true);
    expect(src.getSpeedKmh()).toBe(10); // 0.1 단위로 맞춤
  });

  it('처음 값이 이상하면 기본값을 쓴다', () => {
    expect(createManualSpeedSource(99).getSpeedKmh()).toBe(8);
    expect(createManualSpeedSource(Number.NaN).getSpeedKmh()).toBe(8);
  });

  it('값이 바뀔 때만 알린다', () => {
    const src = createManualSpeedSource(8);
    const cb = vi.fn();
    const off = src.onChange(cb);
    src.step(+1);
    src.set(8.1);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenLastCalledWith(8.1);
    off();
    src.step(+1);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
