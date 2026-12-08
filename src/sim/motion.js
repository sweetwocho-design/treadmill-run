// 몸 반동·상체 숙임·팔치기 (SPEC §3.2). 박자는 걸음 모델이 정하고, 여기서는 크기만 정한다.
import {
  CAMERA_FOV_BASE_DEG, CAMERA_FOV_FULL_SPEED_KMH, CAMERA_FOV_MAX_DEG, CAMERA_SHAKE_M, MOTION, MOTION_EXAGGERATION,
} from '../config.js';
import { interpolate } from './math.js';

/** 동작별 값을 섞는다. 달리기 값은 속도 표에서 읽는다. */
function blend(spec, speedKmh, w) {
  return w.walk * spec.walk + w.brisk * spec.brisk + w.run * interpolate(spec.run, speedKmh);
}

/**
 * @param {number} speedKmh
 * @param {{ walk: number, brisk: number, run: number }} weights 동작 섞임 비율 (gaitWeights)
 * @param {number} stepPhase 한 걸음 안의 위상 0~1 (0 = 착지)
 * @param {number} exaggeration 과장 정도 (1 = 실제)
 */
export function bodyMotion(speedKmh, weights, stepPhase, exaggeration = MOTION_EXAGGERATION, out = {
  bounceAmpM: 0, bounceM: 0, leanDeg: 0, armSwingDeg: 0,
}) {
  out.bounceAmpM = blend(MOTION.bounceM, speedKmh, weights) * exaggeration;
  // 착지 때 가장 낮고 걸음 가운데(체공)에서 가장 높다
  out.bounceM = out.bounceAmpM * (0.5 - 0.5 * Math.cos(2 * Math.PI * stepPhase));
  out.leanDeg = blend(MOTION.leanDeg, speedKmh, weights) * exaggeration;
  out.armSwingDeg = blend(MOTION.armSwingDeg, speedKmh, weights) * exaggeration;
  return out;
}

/**
 * 속도에 따른 카메라 시야각(도): 정지 [0] → 20km/h 이상 [1]. 기본 55° → 63°.
 * @param {number} speedKmh @param {[number, number]} range 시점마다 다른 범위
 */
export function cameraFovDeg(speedKmh, range = [CAMERA_FOV_BASE_DEG, CAMERA_FOV_MAX_DEG]) {
  const t = Math.min(1, Math.max(0, speedKmh / CAMERA_FOV_FULL_SPEED_KMH));
  return range[0] + (range[1] - range[0]) * t;
}

/** 걸음 박자에 맞춘 카메라 상하 흔들림(m). 착지 때 가장 낮다. 끄면 0. */
export function cameraShakeM(stepPhase, enabled) {
  if (!enabled) return 0;
  return CAMERA_SHAKE_M * (0.5 - 0.5 * Math.cos(2 * Math.PI * stepPhase));
}
