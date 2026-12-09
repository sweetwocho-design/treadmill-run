import { describe, it, expect } from 'vitest';
import { createPassDetector } from '../../src/sim/pass-detector.js';

const opts = { bandM: 1, cooldownSec: 30, minGapSec: 2, jumpM: 10, gestureSec: 1.6 };
const f = (id, distanceM, extra = {}) => ({ id, distanceM, speedKmh: 8, ...extra });

describe('지나칠 때 찾기', () => {
  it('친구가 뒤에서 나를 앞지르면 passedMe, 내가 앞지르면 iPassed', () => {
    const d = createPassDetector(opts);
    expect(d.update([f('a', 97)], 100, 0, true)).toEqual([]); // 처음 본 자리는 기억만
    expect(d.update([f('a', 100.5)], 100, 1, true)).toEqual([]); // 나란히
    expect(d.update([f('a', 101.5)], 100, 2, true)).toEqual([{ id: 'a', kind: 'passedMe' }]);
    expect(d.update([f('a', 150)], 152, 40, true)).toEqual([{ id: 'a', kind: 'iPassed' }]);
  });
  it('같이 출발(모두 0m)에서 벌어지는 건 지나간 게 아님', () => {
    const d = createPassDetector(opts);
    d.update([f('a', 0)], 0, 0, true);
    expect(d.update([f('a', 3)], 0, 5, true)).toEqual([]);
  });
  it('페이스가 비슷해 1m 안에서 엎치락뒤치락하면 안 터지고, 같은 사람은 30초에 한 번만', () => {
    const d = createPassDetector(opts);
    d.update([f('a', 98)], 100, 0, true);
    for (const [gap, t] of [[0.8, 1], [-0.5, 2], [0.9, 3]]) expect(d.update([f('a', 100 + gap)], 100, t, true)).toEqual([]);
    expect(d.update([f('a', 101.2)], 100, 4, true)).toHaveLength(1);
    expect(d.update([f('a', 98.8)], 100, 10, true)).toEqual([]); // 6초 뒤 다시 뒤로: 30초 안이라 조용히
    expect(d.update([f('a', 101.2)], 100, 20, true)).toEqual([]);
    expect(d.update([f('a', 98.8)], 100, 35, true)).toHaveLength(1); // 30초 지나면 다시
  });
  it('여러 명이 한꺼번에 지나가도 2초에 한 번만', () => {
    const d = createPassDetector(opts);
    d.update([f('a', 98), f('b', 98)], 100, 0, true);
    expect(d.update([f('a', 102), f('b', 102)], 100, 1, true)).toHaveLength(1);
  });
  it('연결이 끊긴 친구, 멈춘 친구, 위치가 확 바뀐 경우, 내가 안 달리는 중이면 안 터짐', () => {
    const d = createPassDetector(opts);
    d.update([f('a', 98), f('b', 98), f('c', 98), f('e', 98)], 100, 0, true);
    const ev = d.update([f('a', 102, { stale: true }), f('b', 102, { speedKmh: 0 }), f('c', 125), f('e', 102)], 100, 1, false);
    expect(ev).toEqual([]);
  });
});
