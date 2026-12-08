import { SPEED_HOLD_DELAY_MS, SPEED_HOLD_REPEAT_MS, SPEED_MAX_KMH } from '../config.js';

const PHASE_LABEL = { ready: '시작', running: '일시정지', paused: '이어달리기', finished: '완주', ended: '끝' };

/** 짧은 안내 문구 (1.5초). */
export function createToast() {
  const el = /** @type {HTMLElement} */ (document.getElementById('toast'));
  let timer = 0;
  return (message, ms = 1500) => {
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(timer);
    timer = window.setTimeout(() => el.classList.remove('show'), ms);
  };
}

/**
 * 누르면 한 번, 0.5초 넘게 누르고 있으면 계속 반복.
 * @param {HTMLElement} button @param {() => boolean} action false를 돌려주면 반복을 멈춤
 */
export function holdToRepeat(button, action) {
  let delayTimer = 0;
  let repeatTimer = 0;
  const stop = () => {
    clearTimeout(delayTimer);
    clearInterval(repeatTimer);
  };
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture?.(e.pointerId);
    stop();
    if (!action()) return;
    delayTimer = window.setTimeout(() => {
      repeatTimer = window.setInterval(() => { if (!action()) stop(); }, SPEED_HOLD_REPEAT_MS);
    }, SPEED_HOLD_DELAY_MS);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, stop);
  button.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 누를 때 메뉴 방지
}

/**
 * @param {{
 *   speed: ReturnType<import('../sim/speed-source.js').createManualSpeedSource>,
 *   run: ReturnType<import('../sim/run-state.js').createRunState>,
 *   toast: (message: string) => void,
 *   onStart?: () => void,
 *   onEnd?: () => void,
 * }} deps
 */
export function createControls({ speed, run, toast, onStart, onEnd }) {
  const minus = /** @type {HTMLButtonElement} */ (document.getElementById('btn-minus'));
  const plus = /** @type {HTMLButtonElement} */ (document.getElementById('btn-plus'));
  const start = /** @type {HTMLButtonElement} */ (document.getElementById('btn-start'));
  const end = /** @type {HTMLButtonElement} */ (document.getElementById('btn-end'));
  const bar = /** @type {HTMLElement} */ (document.getElementById('controls'));

  holdToRepeat(plus, () => {
    const r = speed.step(+1);
    if (!r.ok && r.reason === 'max') toast(`${SPEED_MAX_KMH}km/h 이상은 입력할 수 없어요`);
    return r.ok;
  });
  holdToRepeat(minus, () => speed.step(-1).ok);

  function refresh() {
    start.textContent = PHASE_LABEL[run.phase];
    start.dataset.phase = run.phase;
    end.hidden = run.phase !== 'paused';
    bar.hidden = run.done;
  }

  end.addEventListener('click', () => {
    if (!window.confirm('달리기를 끝낼까요?')) return; // 확인 1번
    run.end();
    refresh();
    onEnd?.();
  });

  start.addEventListener('click', () => {
    if (run.phase === 'ready') {
      run.start();
      onStart?.();
    } else if (run.phase === 'running') run.pause();
    else {
      run.resume();
      onStart?.(); // 화면을 끄고 돌아오면 오디오가 멈춰 있을 수 있어 다시 깨움
    }
    refresh();
  });

  refresh();
  return { refresh };
}
