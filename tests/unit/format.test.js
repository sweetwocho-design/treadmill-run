import { describe, it, expect } from 'vitest';
import { formatDistanceKm, formatPace, formatSpeed, formatTime } from '../../src/sim/format.js';

describe('숫자 표시 형식', () => {
  it('페이스', () => {
    expect(formatPace(8)).toBe(`7'30"`);
    expect(formatPace(10)).toBe(`6'00"`);
    expect(formatPace(12.5)).toBe(`4'48"`);
    expect(formatPace(0)).toBe(`--'--"`);
    expect(formatPace(3)).toBe(`20'00"`);
  });

  it('페이스 반올림이 60초가 되면 분으로 올린다', () => {
    expect(formatPace(3600 / 419.6)).toBe(`7'00"`);
  });

  it('시간', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65.9)).toBe('01:05');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatTime(3600)).toBe('1:00:00');
    expect(formatTime(3725)).toBe('1:02:05');
    expect(formatTime(719.9999999)).toBe('12:00'); // 소수 계산 오차로 1초 깎이지 않게
  });

  it('거리 (km, 소수 2자리, 내림)', () => {
    expect(formatDistanceKm(0)).toBe('0.00');
    expect(formatDistanceKm(2356)).toBe('2.35');
    expect(formatDistanceKm(4999.9)).toBe('4.99');
    expect(formatDistanceKm(5000)).toBe('5.00');
  });

  it('속도 (소수 1자리)', () => {
    expect(formatSpeed(8)).toBe('8.0');
    expect(formatSpeed(12.3)).toBe('12.3');
  });
});
