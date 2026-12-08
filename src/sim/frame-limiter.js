/** 화면 주사율 흔들림을 받아 주는 여유(ms). 33.3ms에 살짝 못 미친 프레임도 렌더한다. */
const TOLERANCE_MS = 1;

/**
 * 렌더 횟수를 초당 fps번으로 제한한다. 60·90·120Hz 화면에서 프레임을 건너뛰어 발열·배터리를 줄인다.
 * @param {number} fps 목표 초당 렌더 횟수
 * @returns {{ shouldRender(nowMs: number): boolean }}
 */
export function createFrameLimiter(fps) {
  const intervalMs = 1000 / fps;
  /** @type {number | null} */
  let lastMs = null;

  return {
    shouldRender(nowMs) {
      if (lastMs === null) {
        lastMs = nowMs;
        return true;
      }
      const elapsedMs = nowMs - lastMs;
      if (elapsedMs < intervalMs - TOLERANCE_MS) return false;
      // 넘친 시간을 이어 받아 박자를 일정하게 유지. 한 칸 넘게 밀렸으면(탭 숨김 등) 지금부터 새로 센다.
      const overMs = elapsedMs - intervalMs;
      lastMs = overMs > 0 && overMs < intervalMs ? nowMs - overMs : nowMs;
      return true;
    },
  };
}
