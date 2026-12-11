// 걸음 모델: 속도·키 → 케이던스·걸음 길이, 그리고 거리로 진행하는 걸음 위상과 발 위치.
// 발 미끄러짐 없음: 위상이 이동 거리로 진행하고, 디딤 중 발의 앞뒤 위치가 몸 이동과 정확히 반대로 움직인다.
import {
  CADENCE_TARGET_RAMP_KMH,
  CADENCE_SMOOTH_SEC, CADENCE_TABLE, FOOT_LIFT_M, GAIT_BRISK_TO_RUN_KMH, GAIT_WALK_TO_BRISK_KMH,
  REF_HEIGHT_M, STANCE_RATIO,
} from '../config.js';
import { interpolate } from './math.js';

/** a~b 사이에서 0→1. */
function ramp(x, [a, b]) {
  return Math.min(1, Math.max(0, (x - a) / (b - a)));
}

/** 속도(km/h)와 키(m)로 케이던스(걸음/분)를 구한다. */
export function cadenceSpm(speedKmh, heightM = REF_HEIGHT_M) {
  if (speedKmh <= 0) return 0;
  return interpolate(CADENCE_TABLE, speedKmh) * Math.sqrt(REF_HEIGHT_M / heightM);
}

/** 한 걸음 길이(m). 이동 거리 = 걸음 수 × 걸음 길이. */
export function stepLengthM(speedKmh, heightM = REF_HEIGHT_M) {
  const spm = cadenceSpm(speedKmh, heightM);
  return spm === 0 ? 0 : speedKmh / 3.6 / (spm / 60);
}

/** 걷기·빠른 걸음·달리기 섞임 비율(합 1). 경계 0.5km/h 폭에서 부드럽게 전환. */
export function gaitWeights(speedKmh, out = { walk: 0, brisk: 0, run: 0 }) {
  const toBrisk = ramp(speedKmh, GAIT_WALK_TO_BRISK_KMH);
  const toRun = ramp(speedKmh, GAIT_BRISK_TO_RUN_KMH);
  out.run = toRun;
  out.brisk = toBrisk * (1 - toRun);
  out.walk = (1 - toBrisk) * (1 - toRun);
  return out;
}

function mix(weights, values) {
  return weights.walk * values.walk + weights.brisk * values.brisk + weights.run * values.run;
}

/**
 * 러너 한 명의 걸음 상태. 매 프레임 update(속도, dt) 후 foot('left'|'right')로 발 위치를 읽는다.
 * @param {number} heightM
 */
export function createGait(heightM = REF_HEIGHT_M) {
  const smoothTau = CADENCE_SMOOTH_SEC / 4; // 0.5초 뒤 목표의 98%
  const state = {
    distanceM: 0, // 몸이 이동한 거리
    phase: 0, // 걸음 주기(왼발 디딤 시작 = 0, 오른발 = 0.5), 0~1
    cycles: 0, // 누적 주기 (정수부 = 지난 주기 수)
    spm: 0, // 부드럽게 따라가는 현재 케이던스
    stepLengthM: 0,
    stanceRatio: STANCE_RATIO.run,
    liftM: FOOT_LIFT_M.run,
    weights: { walk: 0, brisk: 0, run: 0 },
    strikeCount: 0, // 발 디딤 누적 횟수 (발소리용)
    lastStrikeSide: /** @type {'left'|'right'} */ ('right'),
    speedKmh: 0,
  };
  /** @type {number | null} 목표 케이던스(페이서). null이면 키·속도 추정값 */
  let targetSpm = null;
  const left = { forwardM: 0, liftM: 0, inStance: true };
  const right = { forwardM: 0, liftM: 0, inStance: true };

  function footAt(localPhase, out) {
    const strideM = state.stepLengthM * 2;
    const d = state.stanceRatio;
    if (localPhase < d) {
      // 디딤: 몸이 strideM 나갈 때 발은 몸 기준 strideM 뒤로 → 땅 위 위치 고정
      out.forwardM = (d / 2 - localPhase) * strideM;
      out.liftM = 0;
      out.inStance = true;
    } else {
      // 흔들기: 뒤에서 앞으로 부드럽게, 들어 올렸다 내림
      const s = (localPhase - d) / (1 - d);
      out.forwardM = (-d / 2 + d * (1 - Math.cos(Math.PI * s)) / 2) * strideM;
      out.liftM = Math.sin(Math.PI * s) * state.liftM;
      out.inStance = false;
    }
    return out;
  }

  return {
    state,
    /** @param {number} m */
    setHeight(m) { heightM = m; },
    /** @param {number | null} spm 목표 케이던스. null이면 추정값을 따름 */
    setTargetSpm(spm) { targetSpm = spm; },
    /** @param {number} speedKmh @param {number} dtSec */
    update(speedKmh, dtSec) {
      state.speedKmh = speedKmh;
      if (speedKmh <= 0 || dtSec <= 0) {
        state.spm = 0;
        return;
      }
      const natural = cadenceSpm(speedKmh, heightM);
      // 목표가 있어도 걷는 속도에선 자연 박자 → 달리기로 넘어가며 목표까지 서서히
      const [rampFrom, rampTo] = CADENCE_TARGET_RAMP_KMH;
      const k = Math.min(1, Math.max(0, (speedKmh - rampFrom) / (rampTo - rampFrom)));
      const target = targetSpm === null ? natural : natural + (targetSpm - natural) * k;
      state.spm = state.spm === 0 ? target : state.spm + (target - state.spm) * (1 - Math.exp(-dtSec / smoothTau));
      state.stepLengthM = speedKmh / 3.6 / (state.spm / 60);

      gaitWeights(speedKmh, state.weights);
      state.stanceRatio = mix(state.weights, STANCE_RATIO);
      state.liftM = mix(state.weights, FOOT_LIFT_M);

      const movedM = (speedKmh / 3.6) * dtSec;
      const stepsBefore = Math.floor(state.cycles * 2);
      state.distanceM += movedM;
      state.cycles += movedM / (state.stepLengthM * 2); // 위상은 거리로만 진행
      state.phase = state.cycles % 1;
      const steps = Math.floor(state.cycles * 2);
      if (steps > stepsBefore) {
        state.strikeCount += steps - stepsBefore;
        state.lastStrikeSide = steps % 2 === 0 ? 'left' : 'right';
      }
    },
    /**
     * 발 위치(몸 기준): forwardM 앞(+)/뒤(-), liftM 높이, inStance 땅에 닿아 있는지. 반환 객체는 재사용된다.
     * @param {'left'|'right'} side
     */
    foot(side) {
      return side === 'left' ? footAt(state.phase, left) : footAt((state.phase + 0.5) % 1, right);
    },
  };
}

/**
 * 다음 발 디딤까지 남은 시간(발소리를 정확한 시각에 예약하려고). 멈춰 있으면 null.
 * @param {ReturnType<typeof createGait>['state']} state
 * @returns {{ stepIndex: number, side: 'left' | 'right', etaSec: number } | null}
 */
export function nextStrike(state) {
  if (!(state.speedKmh > 0) || !(state.stepLengthM > 0)) return null;
  const stepIndex = Math.floor(state.cycles * 2) + 1;
  const remainingM = (stepIndex / 2 - state.cycles) * 2 * state.stepLengthM;
  return {
    stepIndex,
    side: stepIndex % 2 === 0 ? 'left' : 'right',
    etaSec: remainingM / (state.speedKmh / 3.6),
  };
}
