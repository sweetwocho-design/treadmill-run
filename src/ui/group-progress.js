// A6 그룹 모드 진행률 표: 화면 왼쪽에 "나 32% / 친구 30%"를 작게. 글자는 0.5초마다만 고친다(발열·DOM 부담 줄이기).
import { progressPercent } from '../sim/group-mode.js';

/** @param {HTMLOListElement} el */
export function createGroupProgress(el) {
  let nextSec = 0;
  let text = '';
  return {
    get text() { return text; },
    /** @param {boolean} on @param {number} myDistanceM @param {Array<{ nickname: string, percent?: number }>} views @param {number} nowSec */
    update(on, myDistanceM, views, nowSec) {
      el.hidden = !on;
      if (!on || nowSec < nextSec) return;
      nextSec = nowSec + 0.5;
      const rows = [{ name: '나', pct: progressPercent(myDistanceM), me: true }, ...views.map((v) => ({ name: v.nickname, pct: v.percent ?? 0, me: false }))];
      const next = rows.map((r) => `${r.name} ${r.pct}%`).join(' / ');
      if (next === text) return;
      text = next;
      el.replaceChildren(...rows.map((r) => {
        const li = document.createElement('li');
        if (r.me) li.className = 'me';
        const n = document.createElement('span'); n.textContent = r.name;
        const p = document.createElement('span'); p.textContent = `${r.pct}%`;
        li.append(n, p);
        return li;
      }));
    },
  };
}
