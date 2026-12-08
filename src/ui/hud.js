import { formatDistanceKm, formatPace, formatSpeed, formatTime } from '../sim/format.js';

/** 글자가 바뀔 때만 DOM을 건드린다(매 프레임 레이아웃 계산 방지). */
function field(id) {
  const el = /** @type {HTMLElement} */ (document.getElementById(id));
  let last = '';
  return (text) => {
    if (text !== last) {
      el.textContent = text;
      last = text;
    }
  };
}

export function createHud() {
  const distance = field('hud-distance');
  const time = field('hud-time');
  const pace = field('hud-pace');
  const speed = field('hud-speed');

  return {
    /** @param {{ distanceM: number, elapsedSec: number, speedKmh: number }} v */
    update(v) {
      distance(formatDistanceKm(v.distanceM));
      time(formatTime(v.elapsedSec));
      pace(formatPace(v.speedKmh));
      speed(formatSpeed(v.speedKmh));
    },
  };
}
