// 속도 숫자판: 속도 숫자를 누르면 1~15 버튼이 열리고, 누르면 그 속도(예: 9 → 9.0)로 바로 바뀐다.
// 소수점은 지금처럼 아래 −/+로. 안 고르면 저절로 닫힌다(달리는 중에 "닫기"를 찾지 않게).
import { SPEED_PAD } from '../config.js';

/**
 * @param {{
 *   speed: { getSpeedKmh(): number, set(kmh: number): { ok: boolean } },
 *   triggers: HTMLElement[],
 *   onUserGesture?: () => void,
 * }} deps
 */
export function createSpeedPad({ speed, triggers, onUserGesture }) {
  const root = /** @type {HTMLElement} */ (document.getElementById('speed-pad'));
  const keys = /** @type {HTMLElement} */ (document.getElementById('speed-pad-keys'));
  keys.style.setProperty('--per-row', String(SPEED_PAD.perRow));
  const buttons = [];
  for (let n = 1; n <= SPEED_PAD.maxKmh; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.kmh = String(n);
    b.textContent = String(n);
    b.setAttribute('aria-label', `${n} km/h`);
    buttons.push(b);
  }
  keys.replaceChildren(...buttons);

  let closeTimer = 0;
  function close() {
    clearTimeout(closeTimer);
    root.hidden = true;
    document.body.classList.remove('speed-pad-open');
    for (const t of triggers) t.setAttribute('aria-expanded', 'false');
  }
  function open() {
    const current = Math.floor(speed.getSpeedKmh());
    for (const b of buttons) b.setAttribute('aria-pressed', String(Number(b.dataset.kmh) === current));
    root.hidden = false;
    document.body.classList.add('speed-pad-open'); // 뒤의 작은 버튼들은 잠깐 숨김(반투명 판 너머로 글씨가 겹치지 않게)
    for (const t of triggers) t.setAttribute('aria-expanded', 'true');
    clearTimeout(closeTimer);
    closeTimer = window.setTimeout(close, SPEED_PAD.closeSec * 1000);
  }

  for (const t of triggers) {
    t.setAttribute('aria-controls', 'speed-pad');
    t.setAttribute('aria-expanded', 'false');
    t.addEventListener('click', () => { onUserGesture?.(); if (root.hidden) open(); else close(); });
  }
  keys.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    speed.set(Number(b.dataset.kmh));
    close();
  });
  // 숫자판 바깥(어두운 곳)을 누르면 닫힘
  root.addEventListener('click', (e) => { if (e.target === root) close(); });

  return {
    get open() { return !root.hidden; },
    close,
  };
}
