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

import { groundTextureOffset } from '../../src/sim/scenery.js';

describe('바닥 무늬를 세상에 고정 (띠는 러너를 따라가도 무늬는 제자리)', () => {
  /** 띠 중심 z, 띠 길이 L, 무늬 한 칸 tile일 때 세상 위치 z의 무늬 좌표(0~1 반복) */
  const patternAt = (worldZ, stripZ, L, tile) => {
    const v = (stripZ - worldZ) / L + 0.5; // 눕힌 판의 v는 앞(-z)으로 갈수록 커짐
    const t = v * (L / tile) + groundTextureOffset(stripZ, tile);
    return ((t % 1) + 1) % 1;
  };

  it('띠가 어디로 옮겨 가도 같은 세상 위치의 무늬는 같다', () => {
    const L = 150;
    const tile = 4;
    for (const worldZ of [-3.3, -10, -1234.5]) {
      const a = patternAt(worldZ, -20, L, tile);
      for (const stripZ of [-21.7, -100.25, -3000.9]) {
        expect(patternAt(worldZ, stripZ, L, tile)).toBeCloseTo(a, 6);
      }
    }
  });

  it('아주 멀리 가도(42km) 값이 0~1이라 정밀도가 무너지지 않는다', () => {
    const o = groundTextureOffset(-42195.37, 0.5);
    expect(o).toBeGreaterThanOrEqual(0);
    expect(o).toBeLessThan(1);
  });
});
