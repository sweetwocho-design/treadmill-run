// 달리기 기록: 시간·거리 누적, 시작/일시정지/끝내기, 5km 완주. 거리 = 속도를 시간에 대해 적분.
import { COURSE_LENGTH_M } from '../config.js';

/** @typedef {'ready' | 'running' | 'paused' | 'finished' | 'ended'} RunPhase */

export function createRunState(courseM = COURSE_LENGTH_M) {
  return {
    /** @type {RunPhase} */
    phase: 'ready',
    elapsedSec: 0,
    distanceM: 0,
    courseM,
    start() { if (this.phase === 'ready') this.phase = 'running'; },
    pause() { if (this.phase === 'running') this.phase = 'paused'; },
    resume() { if (this.phase === 'paused') this.phase = 'running'; },
    /** 일시정지 중에만 끝낼 수 있다(달리는 중 실수로 눌러 끝나지 않게). */
    end() { if (this.phase === 'paused') this.phase = 'ended'; },
    get running() { return this.phase === 'running'; },
    get done() { return this.phase === 'finished' || this.phase === 'ended'; },
    get averageKmh() { return this.elapsedSec > 0 ? (this.distanceM / this.elapsedSec) * 3.6 : 0; },
    /**
     * 화면이 숨겨졌다 돌아와 dt가 커도 그대로 더한다(트레드밀은 계속 돌았으므로).
     * 코스 끝에 닿으면 넘친 만큼 시간을 빼고 멈추며, 그 프레임에만 'finished'를 돌려준다.
     * @param {number} speedKmh @param {number} dtSec 실제 경과 시간
     * @returns {'finished' | undefined}
     */
    update(speedKmh, dtSec) {
      if (this.phase !== 'running' || dtSec <= 0) return undefined;
      const mps = speedKmh / 3.6;
      const leftM = this.courseM - this.distanceM;
      if (mps > 0 && mps * dtSec >= leftM) {
        this.elapsedSec += leftM / mps;
        this.distanceM = this.courseM;
        this.phase = 'finished';
        return 'finished';
      }
      this.elapsedSec += dtSec;
      this.distanceM += mps * dtSec;
      return undefined;
    },
  };
}
