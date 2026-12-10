// B3 화면 위쪽 심박 단계 표시: 색 점 + 단계 이름을 작게 (트레드밀에 없는 정보만, ideas §11).
// 워치를 한 번도 안 이었으면 아예 안 보이고, 받다가 10초 넘게 끊기면 "심박 끊김".
import { HEART } from '../config.js';

/**
 * 무엇을 보일지 (순수 로직)
 * @param {number | null} zone 0~5, 최근 10초 심박이 없으면 null
 * @param {boolean} everReceived 이번에 심박을 한 번이라도 받았는지
 * @returns {{ hidden: true } | { hidden: false, text: string, color: string, lost: boolean }}
 */
export function badgeState(zone, everReceived) {
  if (zone === null || zone === undefined) {
    return everReceived ? { hidden: false, text: '심박 끊김', color: HEART.zoneColors[0], lost: true } : { hidden: true };
  }
  const z = Math.max(0, Math.min(5, Math.round(zone)));
  return { hidden: false, text: HEART.zoneNames[z], color: HEART.zoneColors[z], lost: false };
}

/** @param {HTMLElement} el */
export function createHeartBadge(el) {
  const dot = /** @type {HTMLElement} */ (el.querySelector('.zone-dot'));
  const name = /** @type {HTMLElement} */ (el.querySelector('.zone-name'));
  let everReceived = false;
  let last = '';
  return {
    get text() { return el.hidden ? '' : name.textContent; },
    /** 1초에 한 번 정도 @param {number | null} zone */
    update(zone) {
      if (zone !== null && zone !== undefined) everReceived = true;
      const s = badgeState(zone, everReceived);
      const key = s.hidden ? 'hidden' : `${s.text}|${s.color}`;
      if (key === last) return; // 바뀔 때만 DOM을 건드림
      last = key;
      el.hidden = s.hidden;
      if (s.hidden) return;
      name.textContent = s.text;
      dot.style.background = s.color;
      el.classList.toggle('lost', s.lost);
    },
  };
}
