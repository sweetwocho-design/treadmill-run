// 달리기 기록: 시간·거리 누적과 시작/일시정지. 거리 = 속도를 시간에 대해 적분.

/** @typedef {'ready' | 'running' | 'paused'} RunPhase */

export function createRunState() {
  return {
    /** @type {RunPhase} */
    phase: 'ready',
    elapsedSec: 0,
    distanceM: 0,
    start() { if (this.phase === 'ready') this.phase = 'running'; },
    pause() { if (this.phase === 'running') this.phase = 'paused'; },
    resume() { if (this.phase === 'paused') this.phase = 'running'; },
    get running() { return this.phase === 'running'; },
    /**
     * 화면이 숨겨졌다 돌아와 dt가 커도 그대로 더한다(트레드밀은 계속 돌았으므로).
     * @param {number} speedKmh @param {number} dtSec 실제 경과 시간
     */
    update(speedKmh, dtSec) {
      if (this.phase !== 'running' || dtSec <= 0) return;
      this.elapsedSec += dtSec;
      this.distanceM += (speedKmh / 3.6) * dtSec;
    },
  };
}
