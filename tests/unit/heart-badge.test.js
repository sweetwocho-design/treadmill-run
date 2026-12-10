import { describe, it, expect } from 'vitest';
import { badgeState } from '../../src/ui/heart-badge.js';
import { HEART } from '../../src/config.js';

describe('심박 단계 표시 (B3)', () => {
  it('워치를 한 번도 안 이었으면 안 보인다', () => {
    expect(badgeState(null, false)).toEqual({ hidden: true });
  });
  it('단계마다 이름과 색', () => {
    for (let z = 0; z <= 5; z++) {
      expect(badgeState(z, true)).toEqual({ hidden: false, text: HEART.zoneNames[z], color: HEART.zoneColors[z], lost: false, bpm: '' });
    }
    expect(badgeState(3, true).text).toBe('유산소');
  });
  it('받다가 끊기면 "심박 끊김"', () => {
    const s = badgeState(null, true);
    expect(s.hidden).toBe(false);
    if (!s.hidden) { expect(s.text).toBe('심박 끊김'); expect(s.lost).toBe(true); }
  });
  it('색은 단계 수만큼 있다', () => {
    expect(HEART.zoneColors).toHaveLength(HEART.zoneNames.length);
  });
  it('숫자까지 고르면 bpm도, 단계만이면 숫자 없음 (B3-3)', () => {
    const on = badgeState(4, true, 152, true);
    const off = badgeState(4, true, 152, false);
    if (!on.hidden && !off.hidden) { expect(on.bpm).toBe('152'); expect(off.bpm).toBe(''); }
    const lost = badgeState(null, true, null, true);
    if (!lost.hidden) expect(lost.bpm).toBe('');
  });
});
