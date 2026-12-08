// 속도 입력 분리 (기획 6장): 지금은 수동 입력만. 나중에 블루투스 속도도 같은 계약을 따른다.
import { SPEED_DEFAULT_KMH, SPEED_MAX_KMH, SPEED_MIN_KMH } from '../config.js';

/**
 * @typedef {{ ok: true } | { ok: false, reason: 'max' | 'min' | 'invalid' }} SpeedResult
 * @typedef {{
 *   getSpeedKmh(): number,
 *   onChange(cb: (kmh: number) => void): () => void,
 * }} SpeedSource
 */

const MIN_TENTHS = Math.round(SPEED_MIN_KMH * 10);
const MAX_TENTHS = Math.round(SPEED_MAX_KMH * 10);

/**
 * 0.1km/h 단위 수동 입력. 소수 누적 오차를 막으려고 내부는 0.1 단위 정수로 센다.
 * @param {number} initialKmh 마지막에 쓰던 값 (이상하면 기본값)
 * @returns {SpeedSource & { step(dir: 1 | -1): SpeedResult, set(kmh: number): SpeedResult }}
 */
export function createManualSpeedSource(initialKmh) {
  const initTenths = Math.round(initialKmh * 10);
  let tenths = Number.isFinite(initTenths) && initTenths >= MIN_TENTHS && initTenths <= MAX_TENTHS
    ? initTenths
    : Math.round(SPEED_DEFAULT_KMH * 10);
  const listeners = new Set();

  function apply(next) {
    if (next === tenths) return;
    tenths = next;
    for (const cb of listeners) cb(tenths / 10);
  }

  return {
    getSpeedKmh: () => tenths / 10,
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    step(dir) {
      const next = tenths + dir;
      if (next > MAX_TENTHS) return { ok: false, reason: 'max' };
      if (next < MIN_TENTHS) return { ok: false, reason: 'min' };
      apply(next);
      return { ok: true };
    },
    set(kmh) {
      const next = Math.round(kmh * 10);
      if (!Number.isFinite(next)) return { ok: false, reason: 'invalid' };
      if (next > MAX_TENTHS) return { ok: false, reason: 'max' };
      if (next < MIN_TENTHS) return { ok: false, reason: 'min' };
      apply(next);
      return { ok: true };
    },
  };
}
