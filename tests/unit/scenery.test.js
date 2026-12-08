import { describe, it, expect } from 'vitest';
import { slotCount, firstSlot } from '../../src/sim/scenery.js';

describe('scenery (실제 간격 배치)', () => {
  it('보이는 범위(뒤 20m~앞 120m)를 덮는 개수를 구한다', () => {
    expect(slotCount(8, 20, 120)).toBe(20); // ceil(140/8)=18 + 양 끝 여유 2
    expect(slotCount(30, 20, 120)).toBe(7);
  });

  it('첫 칸은 러너 뒤 20m 지점 바로 앞 간격 위치다', () => {
    expect(firstSlot(0, 8, 20)).toBe(-3); // -24m
    expect(firstSlot(100, 8, 20)).toBe(10); // 80m
    expect(firstSlot(4999.9, 30, 20)).toBe(165);
  });

  it('물체는 세상에 고정된다: 칸 번호가 같으면 위치가 같다', () => {
    const a = firstSlot(100.0, 8, 20);
    const b = firstSlot(103.9, 8, 20);
    expect(a).toBe(b);
  });

  it('보이는 범위 전체가 덮인다', () => {
    for (const d of [0, 7.3, 123.4, 4999]) {
      const k = firstSlot(d, 8, 20);
      const n = slotCount(8, 20, 120);
      expect(k * 8).toBeLessThanOrEqual(d - 20 + 8);
      expect((k + n - 1) * 8).toBeGreaterThanOrEqual(d + 120);
    }
  });
});
