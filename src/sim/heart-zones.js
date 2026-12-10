// B1 심박 단계 계산 (순수 로직, 블루투스·화면과 무관). 기획서 7장.
import { HEART } from '../config.js';

/**
 * 최대심박 공식: 남성·기본 208 − 0.7 × 나이, 여성 206 − 0.88 × 나이 (정수로 반올림)
 * @param {number} [age] @param {'male' | 'female' | string} [sex]
 */
export function maxHrFromAge(age = HEART.defaultAge, sex) {
  const a = Number.isFinite(age) && age > 0 ? age : HEART.defaultAge;
  return Math.round(sex === 'female' ? 206 - 0.88 * a : 208 - 0.7 * a);
}

/**
 * 설정값 → 실제로 쓸 최대심박. 직접 넣은 값(> 0)이 있으면 그것, 없으면 나이·성별 공식(나이 0 = 35살)
 * @param {{ ageYears?: number, sex?: string, maxHrBpm?: number }} s
 * @returns {{ bpm: number, auto: boolean }}
 */
export function effectiveMaxHr(s) {
  if (s.maxHrBpm && s.maxHrBpm > 0) return { bpm: s.maxHrBpm, auto: false };
  return { bpm: maxHrFromAge(s.ageYears && s.ageYears > 0 ? s.ageYears : HEART.defaultAge, s.sex), auto: true };
}

/** 심박 → 단계(0~5). 0 = 50% 미만(준비) @param {number} bpm @param {number} maxHr */
export function zoneOf(bpm, maxHr) {
  if (!(bpm > 0) || !(maxHr > 0)) return 0;
  const pct = (bpm / maxHr) * 100;
  let zone = 0;
  for (let i = 0; i < HEART.zoneStartPct.length; i++) if (pct >= HEART.zoneStartPct[i]) zone = i + 1;
  return zone;
}

/**
 * 들어오는 심박을 10초 평균 → 단계로. 새 단계는 5초 넘게 유지돼야 바뀐다.
 * 최근 10초에 값이 하나도 없으면 avgBpm·zone = null (끊김 처리는 연결 쪽에서).
 * @param {{ maxHr: number, avgSec?: number, holdSec?: number }} opts
 */
export function createHeartZoneTracker({ maxHr, avgSec = HEART.avgSec, holdSec = HEART.holdSec }) {
  /** @type {Array<[number, number]>} [초, bpm] */
  const samples = [];
  let max = maxHr;
  /** @type {number | null} */ let zone = null;
  /** @type {number | null} */ let avgBpm = null;
  /** @type {number | null} */ let candidate = null;
  let candidateSince = 0;

  return {
    get zone() { return zone; },
    get avgBpm() { return avgBpm; },
    get maxHr() { return max; },
    /** 설정에서 나이·최대심박이 바뀌면. 단계는 바로 다시 계산(사용자가 고른 값이니 기다리지 않음) */
    setMaxHr(v) {
      if (!(v > 0)) return;
      max = v;
      if (avgBpm !== null) { zone = zoneOf(avgBpm, max); candidate = null; }
    },
    /** @param {number} bpm @param {number} tSec */
    push(bpm, tSec) {
      if (!Number.isFinite(bpm) || bpm < HEART.validBpm[0] || bpm > HEART.validBpm[1]) return;
      samples.push([tSec, bpm]);
    },
    /** 매 프레임(또는 1초마다) @param {number} tSec */
    update(tSec) {
      while (samples.length && samples[0][0] < tSec - avgSec) samples.shift();
      if (!samples.length) { avgBpm = null; zone = null; candidate = null; return zone; }
      let sum = 0;
      for (const s of samples) sum += s[1];
      avgBpm = Math.round(sum / samples.length);
      const z = zoneOf(avgBpm, max);
      if (zone === null) { zone = z; candidate = null; return zone; } // 처음 값은 바로
      if (z === zone) { candidate = null; return zone; }
      if (z !== candidate) { candidate = z; candidateSince = tSec; }
      else if (tSec - candidateSince >= holdSec) { zone = z; candidate = null; }
      return zone;
    },
  };
}
