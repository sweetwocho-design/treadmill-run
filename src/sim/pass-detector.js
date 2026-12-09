// 친구를 앞지르거나 친구가 나를 앞지른 순간을 찾는다. 각자 폰에서 이미 받은 위치로만 계산 (서버 메시지 없음).
import { PASS } from '../config.js';

/**
 * @typedef {{ id: string, kind: 'iPassed' | 'passedMe' }} PassEvent
 * @param {typeof PASS} [opts]
 */
export function createPassDetector(opts = PASS) {
  /** @type {Map<string, { side: -1 | 0 | 1, gap: number, lastEventSec: number }>} side: 1 = 친구가 앞, -1 = 친구가 뒤 */
  const state = new Map();
  let lastAnySec = -Infinity;
  return {
    reset() { state.clear(); lastAnySec = -Infinity; },
    /**
     * @param {{ id: string, distanceM: number, speedKmh: number, stale?: boolean }[]} friends
     * @param {number} myDistanceM @param {number} nowSec
     * @param {boolean} active 나도 달리는 중이고 실제 거리 모드인가 (아니면 자리만 기억)
     * @returns {PassEvent[]}
     */
    update(friends, myDistanceM, nowSec, active) {
      const events = [];
      for (const f of friends) {
        const gap = f.distanceM - myDistanceM;
        const side = gap > opts.bandM ? 1 : gap < -opts.bandM ? -1 : 0;
        const s = state.get(f.id);
        if (!s) { state.set(f.id, { side, gap, lastEventSec: -Infinity }); continue; }
        const jumped = Math.abs(gap - s.gap) > opts.jumpM;
        s.gap = gap;
        if (side === 0) continue; // 나란히: 이전 앞뒤를 그대로 기억
        const crossed = s.side !== 0 && side !== s.side;
        if (crossed && !jumped && active && !f.stale && f.speedKmh > 0
          && nowSec - s.lastEventSec >= opts.cooldownSec && nowSec - lastAnySec >= opts.minGapSec) {
          events.push({ id: f.id, kind: side < 0 ? 'iPassed' : 'passedMe' });
          s.lastEventSec = nowSec;
          lastAnySec = nowSec;
        }
        s.side = side;
      }
      for (const id of state.keys()) if (!friends.some((f) => f.id === id)) state.delete(id);
      return events;
    },
  };
}
