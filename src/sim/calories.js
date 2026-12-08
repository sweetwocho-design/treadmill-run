// 소모 칼로리: ACSM 평지 대사 공식(산소 섭취량 → kcal). 트레드밀 경사 0 기준, 참고용 추정치.
//   걷기 VO2 = 0.1 × 속도(m/분) + 3.5,  달리기 VO2 = 0.2 × 속도(m/분) + 3.5  (ml/kg/분)
//   kcal/분 = VO2 × 체중(kg) / 1000 × 5   (산소 1L ≈ 5kcal)
import { gaitWeights } from './gait.js';

const _w = { walk: 0, brisk: 0, run: 0 };

/** @param {number} speedKmh @param {number} weightKg 0이면 입력 안 함 → 0 */
export function kcalPerMin(speedKmh, weightKg) {
  if (!(speedKmh > 0) || !(weightKg > 0)) return 0;
  const mPerMin = (speedKmh * 1000) / 60;
  const run = gaitWeights(speedKmh, _w).run; // 화면 속 걸음새와 같은 구간에서 걷기 → 달리기 공식으로 섞음
  const vo2 = (0.1 + 0.1 * run) * mPerMin + 3.5;
  return (vo2 * weightKg * 5) / 1000;
}

/** 대략적인 1개 칼로리(일반적인 1인분 기준, 브랜드 아님). 작은 것부터. */
export const FOODS = [
  { emoji: '🍌', name: '바나나', unit: '개', kcal: 90 },
  { emoji: '🍙', name: '삼각김밥', unit: '개', kcal: 200 },
  { emoji: '🍗', name: '닭다리', unit: '개', kcal: 200 },
  { emoji: '🍕', name: '피자', unit: '조각', kcal: 280 },
  { emoji: '🍚', name: '공깃밥', unit: '공기', kcal: 300 },
  { emoji: '🍢', name: '떡볶이', unit: '인분', kcal: 480 },
  { emoji: '🍜', name: '라면', unit: '봉지', kcal: 500 },
];

const roundHalf = (x) => Math.round(x * 2) / 2;
const MAX_ERROR = 0.15; // 음식 개수로 바꿨을 때 실제 칼로리와 15% 넘게 차이 나면 안 고름

/**
 * 소모 칼로리를 음식 몇 개로. 1~4개로 딱 떨어지는 음식 중 하나를 무작위로(매번 다른 재미).
 * @param {number} kcal @param {() => number} random 0~1
 * @returns {{ emoji: string, name: string, unit: string, kcal: number, count: number } | null}
 */
export function foodEquivalent(kcal, random = Math.random) {
  if (!(kcal > 0)) return null;
  const error = (f) => Math.abs(Math.max(0.5, roundHalf(kcal / f.kcal)) * f.kcal - kcal) / kcal;
  const fits = FOODS.filter((f) => {
    const n = roundHalf(kcal / f.kcal);
    return n >= 1 && n <= 4 && error(f) <= MAX_ERROR;
  });
  let food;
  if (fits.length > 0) food = fits[Math.min(fits.length - 1, Math.floor(random() * fits.length))];
  else if (kcal < FOODS[0].kcal) food = FOODS[0];
  else food = FOODS.reduce((best, f) => (error(f) < error(best) ? f : best)); // 딱 맞는 게 없으면 가장 가까운 것
  return { ...food, count: Math.max(0.5, roundHalf(kcal / food.kcal)) };
}
