// W1 설정 안의 "워치 앱 심박" 줄: 워치에 넣을 코드(크게)와 상태(받으면 지금 심박)
import { formatWatchCode } from '../net/watch-link.js';

/** @param {string} code */
export function createWatchPanel(code) {
  const status = /** @type {HTMLElement} */ (document.getElementById('watch-status'));
  /** @type {HTMLElement} */ (document.getElementById('watch-code')).textContent = formatWatchCode(code);
  let last = '';
  return {
    /** @param {'off' | 'waiting' | 'connected'} state @param {number | null} bpm */
    render(state, bpm) {
      const key = `${state}|${bpm}`;
      if (key === last) return;
      last = key;
      if (state === 'connected' && bpm !== null) {
        const b = document.createElement('b');
        b.textContent = String(bpm);
        status.replaceChildren(b, ' bpm · 워치 앱에서 받는 중');
      } else if (state === 'connected') status.textContent = '워치 앱 연결됨 · 심박 기다리는 중';
      else status.textContent = '워치 앱에 이 코드를 넣고 시작';
    },
  };
}
