import { describe, it, expect } from 'vitest';
import { createFrameLimiter } from '../../src/sim/frame-limiter.js';

/** 화면 주사율 hz로 seconds초 동안 프레임을 넣고, 렌더 판정 횟수를 센다. */
function countRenders(hz, seconds, fps = 30) {
  const limiter = createFrameLimiter(fps);
  const frameMs = 1000 / hz;
  let count = 0;
  for (let i = 0; i <= hz * seconds; i++) {
    if (limiter.shouldRender(i * frameMs)) count++;
  }
  return count;
}

describe('frame-limiter (30fps 제한)', () => {
  it.each([60, 90, 120, 144])('%iHz 화면에서도 초당 30±1번만 렌더한다', (hz) => {
    const perSecond = countRenders(hz, 10) / 10;
    expect(perSecond).toBeGreaterThanOrEqual(29);
    expect(perSecond).toBeLessThanOrEqual(31);
  });

  it('30Hz보다 느린 화면에서는 모든 프레임을 렌더한다', () => {
    expect(countRenders(24, 10)).toBe(241);
  });

  it('첫 프레임은 항상 렌더한다', () => {
    const limiter = createFrameLimiter(30);
    expect(limiter.shouldRender(12345)).toBe(true);
  });

  it('긴 멈춤(탭 숨김) 뒤에도 몰아서 렌더하지 않는다', () => {
    const limiter = createFrameLimiter(30);
    limiter.shouldRender(0);
    expect(limiter.shouldRender(10000)).toBe(true);
    expect(limiter.shouldRender(10000 + 1000 / 60)).toBe(false);
  });
});
