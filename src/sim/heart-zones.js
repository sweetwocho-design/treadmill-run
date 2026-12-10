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
 * @param {{ ageYears?: number, sex?: string, maxHrBpm?: number, learnedMaxHr?: number }} s
 * @returns {{ bpm: number, auto: boolean, learned: boolean }}
 */
export function effectiveMaxHr(s) {
  if (s.maxHrBpm && s.maxHrBpm > 0) return { bpm: s.maxHrBpm, auto: false, learned: false };
  const formula = maxHrFromAge(s.ageYears && s.ageYears > 0 ? s.ageYears : HEART.defaultAge, s.sex);
  // B5 달리며 배운 값이 공식보다 높으면 그것 (공식은 사람마다 ±10 넘게 틀릴 수 있음)
  if (s.learnedMaxHr && s.learnedMaxHr > formula) return { bpm: s.learnedMaxHr, auto: true, learned: true };
  return { bpm: formula, auto: true, learned: false };
}

/**
 * B5 최대심박 자동 학습: 달리는 동안 1초마다 10초 평균 심박을 넣으면,
 * 최근 holdSec 내내 유지된 심박(그 구간의 최저값)을 돌려준다. 구간이 다 안 찼거나 멈췄으면 null.
 * 이 값이 지금 최대심박보다 높으면 최대심박을 올린다(내리지는 않음).
 * @param {{ holdSec?: number }} [opts]
 */
export function createMaxHrLearner({ holdSec = HEART.learnHoldSec } = {}) {
  /** @type {Array<[number, number]>} [초, 10초 평균 bpm] */
  const hist = [];
  return {
    /** @param {number | null} avgBpm @param {number} tSec @param {boolean} active 달리는 중이고 심박이 들어올 때만 */
    update(avgBpm, tSec, active) {
      if (!active || avgBpm === null || !(avgBpm > 0)) { hist.length = 0; return null; } // 끊기거나 멈추면 처음부터
      hist.push([tSec, avgBpm]);
      while (hist.length > 1 && hist[1][0] <= tSec - holdSec) hist.shift();
      if (tSec - hist[0][0] < holdSec) return null;
      let min = Infinity;
      for (const h of hist) min = Math.min(min, h[1]);
      return min;
    },
  };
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
 * 최근 10초에 값이 없어도 마지막 심박 뒤 lostSec(20초)까지는 마지막 단계·평균을 그대로 둔다(holding = true).
 * 그 뒤에야 avgBpm·zone = null (화면 "심박 끊김").
 * @param {{ maxHr: number, avgSec?: number, holdSec?: number, lostSec?: number }} opts
 */
export function createHeartZoneTracker({ maxHr, avgSec = HEART.avgSec, holdSec = HEART.holdSec, lostSec = HEART.lostSec }) {
  /** @type {Array<[number, number]>} [초, bpm] */
  const samples = [];
  let max = maxHr;
  /** @type {number | null} */ let zone = null;
  /** @type {number | null} */ let avgBpm = null;
  /** @type {number | null} */ let candidate = null;
  let candidateSince = 0;
  let lastSampleSec = -Infinity;
  let holding = false;

  return {
    get zone() { return zone; },
    get avgBpm() { return avgBpm; },
    get maxHr() { return max; },
    /** 새 심박이 잠깐 끊겨 마지막 값을 붙들고 있는 중 (자동 학습 등에는 쓰지 말 것) */
    get holding() { return holding; },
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
      lastSampleSec = tSec;
    },
    /** 매 프레임(또는 1초마다) @param {number} tSec */
    update(tSec) {
      while (samples.length && samples[0][0] < tSec - avgSec) samples.shift();
      if (!samples.length) {
        candidate = null;
        if (avgBpm !== null && tSec - lastSampleSec < lostSec) { holding = true; return zone; } // 잠깐 빈 것: 마지막 값 유지
        holding = false; avgBpm = null; zone = null; return zone;
      }
      holding = false;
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
