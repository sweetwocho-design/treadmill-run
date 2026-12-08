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
