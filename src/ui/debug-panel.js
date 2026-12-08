const GAIT_NAMES = ['걷기', '빠른 걸음', '달리기'];

/** 화면 위 작은 디버그 숫자. 켜져 있을 때만 0.5초마다 고친다(DOM 쓰기 줄임). */
export function createDebugPanel() {
  const el = /** @type {HTMLElement} */ (document.getElementById('debug-panel'));
  let frames = 0;
  let windowStart = -1;
  let fps = 0;
  return {
    /**
     * @param {boolean} visible
     * @param {number} nowMs
     * @param {() => Record<string, string | number>} read 보여 줄 값 (켜졌을 때만 부름)
     */
    update(visible, nowMs, read) {
      if (el.hidden === visible) el.hidden = !visible;
      if (!visible) { windowStart = -1; return; }
      frames++;
      if (windowStart < 0) windowStart = nowMs;
      const span = nowMs - windowStart;
      if (span < 500) return;
      fps = (frames * 1000) / span;
      frames = 0;
      windowStart = nowMs;
      const lines = Object.entries({ fps: fps.toFixed(1), ...read() }).map(([k, v]) => `${k} ${v}`);
      el.textContent = lines.join('\n');
    },
    /** @param {{ walk: number, brisk: number, run: number }} w */
    gaitName(w) {
      const list = [w.walk, w.brisk, w.run];
      return GAIT_NAMES[list.indexOf(Math.max(...list))];
    },
  };
}
