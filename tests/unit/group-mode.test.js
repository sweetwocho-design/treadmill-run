import { describe, it, expect } from 'vitest';
import { progressPercent, toGroupViews } from '../../src/sim/group-mode.js';

describe('그룹 모드', () => {
  it('진행률: 0~100 정수, 목표 넘으면 100, 이상한 값은 0', () => {
    expect(progressPercent(0)).toBe(0);
    expect(progressPercent(2500)).toBe(50);
    expect(progressPercent(4999)).toBe(99);
    expect(progressPercent(6000)).toBe(100);
    expect(progressPercent(-5)).toBe(0);
    expect(progressPercent(100, 0)).toBe(0);
    expect(progressPercent(1500, 3000)).toBe(50);
  });

  it('속도·거리가 달라도 친구는 모두 내 거리에 모이고, % 는 각자 실제 거리로', () => {
    const views = [
      { id: 'a', distanceM: 1000, speedKmh: 10 },
      { id: 'b', distanceM: 250, speedKmh: 6 },
    ];
    const out = [];
    toGroupViews(views, 600, out);
    expect(out.map((o) => o.distanceM)).toEqual([600, 600]);
    expect(out.map((o) => o.percent)).toEqual([20, 5]);
    expect(out.map((o) => o.realDistanceM)).toEqual([1000, 250]);
    expect(out[0].speedKmh).toBe(10);
    expect(views[0].distanceM).toBe(1000); // 원래 목록은 그대로
  });

  it('출력 배열·객체를 재사용하고, 사람이 줄면 길이도 줄어든다', () => {
    const out = [];
    toGroupViews([{ id: 'a', distanceM: 1 }, { id: 'b', distanceM: 2 }], 0, out);
    const first = out[0];
    toGroupViews([{ id: 'c', distanceM: 3 }], 0, out);
    expect(out.length).toBe(1);
    expect(out[0]).toBe(first);
    expect(out[0].id).toBe('c');
  });
});
