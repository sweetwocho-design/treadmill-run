// 친구 러너 위치: 1초마다 오는 값 사이를 "마지막 거리 + 속도 × 지난 시간"으로 채우고,
// 새 값이 와도 순간이동 없이 조금씩 맞춘다. 시간은 모두 내 기기 기준 초(nowSec).
import { COURSE_LENGTH_M, NET } from '../config.js';

/**
 * 친구가 보내는 상태 한 건.
 * @typedef {{ seq: number, distanceM: number, speedKmh: number, phase: 'ready' | 'running' | 'paused' | 'finished' | 'ended', zone?: number | null }} RemoteState
 * zone: 심박 단계 0~5 (B4, 워치가 없거나 안 보이기로 했으면 null)
 */

/** 받은 심박 단계 정리: 0~5 정수만, 나머지는 null @param {unknown} v */
export function normalizeZone(v) {
  return Number.isInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= 5 ? /** @type {number} */ (v) : null;
}

/** @param {{ courseM?: number }} [opts] */
export function createRemoteRunner({ courseM = COURSE_LENGTH_M } = {}) {
  let lastSeq = -Infinity;
  let receivedAt = 0; // 마지막 값을 받은 내 시각
  let reportedM = 0; // 그때 친구가 알려 준 거리
  let speedMps = 0; // 친구가 알려 준 속도 (달리는 중일 때만, 아니면 0)
  let shownM = 0; // 화면에 보이는 거리
  let hasData = false;
  let lastUpdateAt = 0;

  /** 지금 친구가 있을 것으로 예상되는 거리 */
  function expectedM(nowSec) {
    return Math.min(courseM, reportedM + speedMps * Math.max(0, nowSec - receivedAt));
  }

  return {
    /** @type {RemoteState['phase']} */
    phase: 'ready',
    speedKmh: 0,
    /** @type {number | null} 심박 단계 (B4) */
    zone: null,
    get distanceM() { return shownM; },
    get hasData() { return hasData; },
    /** 마지막 소식이 staleSec보다 오래됐는가 (연결 끊김 표시용) */
    isStale(nowSec) { return hasData && nowSec - receivedAt > NET.staleSec; },

    /**
     * @param {RemoteState} s @param {number} nowSec
     * @returns {boolean} 받아들였으면 true (늦게 도착한 옛날 값은 버림)
     */
    receive(s, nowSec) {
      if (!(s.seq > lastSeq)) return false;
      if (!Number.isFinite(s.distanceM) || !Number.isFinite(s.speedKmh)) return false;
      lastSeq = s.seq;
      receivedAt = nowSec;
      reportedM = Math.min(courseM, Math.max(0, s.distanceM));
      this.phase = s.phase;
      this.zone = normalizeZone(s.zone);
      this.speedKmh = s.phase === 'running' ? Math.max(0, s.speedKmh) : 0;
      speedMps = this.speedKmh / 3.6;
      if (!hasData) {
        hasData = true;
        shownM = reportedM;
        lastUpdateAt = nowSec;
      }
      return true;
    },

    /** 매 프레임. @param {number} nowSec @returns {number} 보이는 거리 */
    update(nowSec) {
      if (!hasData) return shownM;
      const dt = Math.max(0, nowSec - lastUpdateAt);
      lastUpdateAt = nowSec;
      shownM += speedMps * dt; // 알려 준 속도로 앞으로
      const err = expectedM(nowSec) - shownM;
      if (Math.abs(err) > NET.snapM) {
        shownM = expectedM(nowSec);
      } else {
        const maxStep = NET.maxCorrectionMps * dt;
        const step = err * Math.min(1, NET.correctionPerSec * dt);
        shownM += Math.max(-maxStep, Math.min(maxStep, step));
      }
      shownM = Math.min(courseM, Math.max(0, shownM));
      return shownM;
    },
  };
}
