import { foodEquivalent } from '../sim/calories.js';
import { formatDistanceKm, formatPace, formatTime } from '../sim/format.js';
import { createOverlay } from './overlays.js';

/** 완주·끝내기 화면. 기록(시간·거리·평균 페이스)을 보여 주고 "다시 달리기"로 새로 시작. */
export function createFinishScreen() {
  const overlay = createOverlay('overlay-finish');
  const set = (id, text) => { /** @type {HTMLElement} */ (document.getElementById(id)).textContent = text; };
  document.getElementById('btn-again')?.addEventListener('click', () => location.reload());

  /** 칼로리를 숫자 대신 음식 그림으로. 반 개는 흐리게. */
  function showFood(kcal, hasWeight) {
    const emojiEl = /** @type {HTMLElement} */ (document.getElementById('food-emoji'));
    const textEl = /** @type {HTMLElement} */ (document.getElementById('food-text'));
    emojiEl.replaceChildren();
    textEl.classList.remove('hint');
    const food = hasWeight ? foodEquivalent(kcal) : null;
    if (!food) {
      textEl.textContent = hasWeight ? '' : '설정에서 몸무게를 넣으면 태운 칼로리를 음식으로 보여 드려요';
      textEl.classList.toggle('hint', !hasWeight);
      return;
    }
    const whole = Math.floor(food.count);
    const shown = Math.min(whole, 8); // 너무 많으면 8개까지만 그림
    for (let i = 0; i < shown; i++) emojiEl.append(food.emoji);
    if (food.count > whole && shown === whole) {
      const half = document.createElement('span');
      half.className = 'half';
      half.textContent = food.emoji;
      emojiEl.append(half);
    }
    const countText = food.count === 0.5 ? '반' : String(food.count);
    textEl.textContent = `${food.name} ${countText}${food.unit}만큼 태웠어요`;
    textEl.dataset.kcal = String(Math.round(kcal));
  }

  return {
    get visible() { return overlay.visible; },
    /**
     * @param {ReturnType<import('../sim/run-state.js').createRunState>} run
     * @param {number} kcal 소모 칼로리 (몸무게를 안 넣었으면 0)
     * @param {boolean} hasWeight
     */
    show(run, kcal = 0, hasWeight = false) {
      const finished = run.phase === 'finished';
      set('finish-icon', finished ? '🏅' : '👏');
      set('finish-title', finished ? `${run.courseM / 1000}km 완주!` : '수고했어요!');
      set('finish-time', formatTime(run.elapsedSec));
      set('finish-distance', formatDistanceKm(run.distanceM));
      set('finish-pace', formatPace(run.averageKmh));
      showFood(kcal, hasWeight);
      overlay.show();
    },
  };
}
