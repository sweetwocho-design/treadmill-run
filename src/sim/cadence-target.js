// 목표 케이던스(페이서): 추천값(키·속도 추정)에서 출발해 +/−로 내 목표를 정한다.
// custom === null 이면 추천값을 따라가고(속도에 따라 변함), 숫자면 그 박자로 고정.
import { CADENCE_TARGET_MAX_SPM, CADENCE_TARGET_MIN_SPM } from '../config.js';
import { cadenceSpm } from './gait.js';

const valid = (v) => Number.isFinite(v) && v >= CADENCE_TARGET_MIN_SPM && v <= CADENCE_TARGET_MAX_SPM;

/** @param {number | null} saved 저장된 목표 (없거나 이상하면 추천값 사용) */
export function createCadenceTarget(saved) {
  const rounded = saved === null ? Number.NaN : Math.round(saved);
  /** @type {number | null} */
  let custom = valid(rounded) ? rounded : null;
  const listeners = new Set();
  const emit = () => { for (const cb of listeners) cb(custom); };

  return {
    get custom() { return custom; },
    /** 추천값(정수 spm) */
    recommended: (speedKmh, heightM) => Math.round(cadenceSpm(speedKmh, heightM)),
    /** 지금 적용할 목표: 내 목표가 있으면 그것, 없으면 추천값 */
    effective(speedKmh, heightM) {
      return custom ?? this.recommended(speedKmh, heightM);
    },
    /** 1spm 올리기/내리기. 처음 누르면 추천값에서 출발. 범위 밖이면 false. */
    step(dir, speedKmh, heightM) {
      const from = custom ?? this.recommended(speedKmh, heightM);
      const next = Math.min(CADENCE_TARGET_MAX_SPM, Math.max(CADENCE_TARGET_MIN_SPM, from + dir));
      if (next === custom) return false;
      custom = next;
      emit();
      return true;
    },
    /** 추천값으로 되돌리기 */
    reset() {
      if (custom === null) return;
      custom = null;
      emit();
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
