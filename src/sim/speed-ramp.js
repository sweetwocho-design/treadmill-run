// 화면 속 실제 속도: 트레드밀 벨트처럼 설정 속도까지 서서히 따라간다. 멈추면 0.
import { TREADMILL } from '../config.js';

export function createSpeedRamp(accelKmhPerSec = TREADMILL.accelKmhPerSec) {
  let current = 0;
  return {
    get kmh() { return current; },
    /** 가속 없이 바로 (디버그 바로 출발용) */
    jumpTo(kmh) { current = kmh; },
    /**
     * @param {number} targetKmh 입력한 속도 @param {number} dtSec @param {boolean} running 달리는 중인가
     * @returns {number} 지금 화면 속 속도
     */
    update(targetKmh, dtSec, running) {
      if (!running) { current = 0; return 0; }
      const step = accelKmhPerSec * Math.max(0, dtSec);
      current += Math.max(-step, Math.min(step, targetKmh - current));
      return current;
    },
  };
}
