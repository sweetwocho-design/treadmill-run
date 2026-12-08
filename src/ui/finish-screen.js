import { formatDistanceKm, formatPace, formatTime } from '../sim/format.js';
import { createOverlay } from './overlays.js';

/** 완주·끝내기 화면. 기록(시간·거리·평균 페이스)을 보여 주고 "다시 달리기"로 새로 시작. */
export function createFinishScreen() {
  const overlay = createOverlay('overlay-finish');
  const set = (id, text) => { /** @type {HTMLElement} */ (document.getElementById(id)).textContent = text; };
  document.getElementById('btn-again')?.addEventListener('click', () => location.reload());

  return {
    get visible() { return overlay.visible; },
    /** @param {ReturnType<import('../sim/run-state.js').createRunState>} run */
    show(run) {
      const finished = run.phase === 'finished';
      set('finish-icon', finished ? '🏅' : '👏');
      set('finish-title', finished ? `${run.courseM / 1000}km 완주!` : '수고했어요!');
      set('finish-time', formatTime(run.elapsedSec));
      set('finish-distance', formatDistanceKm(run.distanceM));
      set('finish-pace', formatPace(run.averageKmh));
      overlay.show();
    },
  };
}
