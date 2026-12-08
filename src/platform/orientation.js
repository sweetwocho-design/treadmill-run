// 폰을 가로로 눕혔는지. PC 브라우저(가로지만 높이가 큼)는 막지 않도록 낮은 가로 화면만 본다.
const LANDSCAPE_PHONE = '(orientation: landscape) and (max-height: 520px)';

/** @param {(landscape: boolean) => void} onChange */
export function watchOrientation(onChange) {
  const mq = window.matchMedia(LANDSCAPE_PHONE);
  const notify = () => onChange(mq.matches);
  mq.addEventListener('change', notify);
  notify();
  return { get landscape() { return mq.matches; } };
}
