// 몸 반동·상체 숙임·팔치기 (SPEC §3.2). 박자는 걸음 모델이 정하고, 여기서는 크기만 정한다.
import { MOTION, MOTION_EXAGGERATION } from '../config.js';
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
