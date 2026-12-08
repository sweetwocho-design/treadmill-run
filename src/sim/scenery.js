// 반복 풍경(차선·가로수·가로등)을 실제 간격으로 세상에 고정 배치하기 위한 계산.
// 러너 주변 [뒤 behindM, 앞 aheadM]만 채우고, 칸 번호 × 간격 = 세상 위치라서 물체는 움직이지 않는다.

/** 보이는 범위를 빈틈없이 덮는 칸 수. */
export function slotCount(spacingM, behindM, aheadM) {
  return Math.ceil((behindM + aheadM) / spacingM) + 2; // 첫 칸이 최대 한 칸 뒤에서 시작하므로 +2
}

/** 지금 거리에서 가장 뒤쪽 칸의 번호. */
export function firstSlot(distanceM, spacingM, behindM) {
  return Math.floor((distanceM - behindM) / spacingM);
}

/**
 * 러너를 따라 움직이는 바닥 띠에 붙인 무늬를 세상에 고정하는 텍스처 offset.
 * 눕힌 판의 무늬 좌표 = v × (띠 길이 / 칸) + offset 이고 v = (띠z − 세상z)/띠길이 + ½ 이므로,
 * offset = −띠z / 칸 (+ 상수)이면 무늬는 세상 z에만 달려 있다. 0~1로 접어 먼 거리에서도 정밀도 유지.
 * @param {number} stripZ 띠 중심의 z @param {number} tileM 무늬 한 칸 길이(m)
 */
export function groundTextureOffset(stripZ, tileM) {
  const t = -stripZ / tileM;
  return t - Math.floor(t);
}
