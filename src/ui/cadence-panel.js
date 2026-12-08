import { holdToRepeat } from './controls.js';

/**
 * 목표 케이던스 칸. 출발 전·일시정지 때만 보이고 달리는 중에는 숨긴다(터치 최소화).
 * @param {ReturnType<import('../sim/cadence-target.js').createCadenceTarget>} target
 * @param {() => { speedKmh: number, heightM: number }} context 추천값 계산에 쓰는 현재 속도·키
 */
export function createCadencePanel(target, context) {
  const panel = /** @type {HTMLElement} */ (document.getElementById('cadence-panel'));
  const value = /** @type {HTMLElement} */ (document.getElementById('cadence-value'));
  const tag = /** @type {HTMLElement} */ (document.getElementById('cadence-tag'));
  const reset = /** @type {HTMLButtonElement} */ (document.getElementById('btn-cadence-reset'));

  const step = (dir) => {
    const { speedKmh, heightM } = context();
    return target.step(dir, speedKmh, heightM);
  };
  holdToRepeat(/** @type {HTMLElement} */ (document.getElementById('btn-cadence-plus')), () => step(+1));
  holdToRepeat(/** @type {HTMLElement} */ (document.getElementById('btn-cadence-minus')), () => step(-1));
  reset.addEventListener('click', () => target.reset());

  let lastKey = '';
  return {
    /** @param {import('../sim/run-state.js').RunPhase} phase */
    update(phase) {
      const { speedKmh, heightM } = context();
      const visible = phase === 'ready' || phase === 'paused';
      const spm = target.effective(speedKmh, heightM);
      const custom = target.custom !== null;
      const key = `${visible}|${spm}|${custom}`;
      if (key === lastKey) return; // 바뀔 때만 DOM 갱신
      lastKey = key;
      panel.hidden = !visible;
      value.textContent = String(spm);
      tag.textContent = custom ? '내 목표' : '추천';
      tag.dataset.custom = String(custom);
      reset.hidden = !custom;
    },
  };
}
