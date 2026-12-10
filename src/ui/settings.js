import { WEIGHT_KG } from '../config.js';
import { holdToRepeat } from './controls.js';
import { createOverlay } from './overlays.js';

const VOLUME_STEP = 10;

/**
 * 설정 화면: 키, 카메라 흔들림, 발소리 켜기/끄기·음량, 디버그 표시. 바꾸는 즉시 저장.
 * 여는 버튼은 출발 전·일시정지 때만 보인다(달리는 중엔 만질 일 없게).
 * @param {ReturnType<import('./settings-store.js').createSettingsStore>} settings
 */
export function createSettingsScreen(settings) {
  const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const overlay = createOverlay('overlay-settings');
  const openButton = /** @type {HTMLButtonElement} */ ($('btn-settings'));

  openButton.addEventListener('click', () => overlay.show());
  $('btn-settings-close').addEventListener('click', () => overlay.hide());

  /** 값을 바꾸고, 실제로 바뀌었으면 true (끝에 닿으면 길게 누르기 반복 멈춤) */
  const nudge = (key, delta) => {
    const before = settings.get()[key];
    settings.set({ [key]: before + delta });
    return settings.get()[key] !== before;
  };
  holdToRepeat($('btn-height-minus'), () => nudge('heightCm', -1));
  holdToRepeat($('btn-height-plus'), () => nudge('heightCm', 1));
  // 몸무게: 입력 안 함(—)에서 +를 누르면 60kg부터, 30kg에서 −를 누르면 다시 입력 안 함
  holdToRepeat($('btn-weight-minus'), () => settings.get().weightKg > 0 && nudge('weightKg', -1));
  holdToRepeat($('btn-weight-plus'), () => {
    if (settings.get().weightKg === 0) {
      settings.set({ weightKg: WEIGHT_KG.firstPick });
      return false; // 첫 누름은 60에서 멈춤(길게 눌러도 휙 지나가지 않게)
    }
    return nudge('weightKg', 1);
  });
  holdToRepeat($('btn-volume-minus'), () => nudge('volume', -VOLUME_STEP));
  holdToRepeat($('btn-volume-plus'), () => nudge('volume', VOLUME_STEP));

  const toggles = { 'toggle-shake': 'cameraShake', 'toggle-sound': 'sound', 'toggle-debug': 'showDebug' };
  for (const [id, key] of Object.entries(toggles)) {
    $(id).addEventListener('click', () => settings.set({ [key]: !settings.get()[key] }));
  }

  const viewButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-view]'));
  for (const b of viewButtons) b.addEventListener('click', () => settings.set({ cameraView: b.dataset.view }));

  // 화면 숫자 크기: 작게(한 줄) / 크게(원래 4칸). 트레드밀과 겹치는 숫자를 덜 보이게 시험 중 (ideas §11)
  const hudButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-hud]'));
  for (const b of hudButtons) b.addEventListener('click', () => settings.set({ hudSize: b.dataset.hud }));

  const render = (s) => {
    for (const b of hudButtons) b.setAttribute('aria-checked', String(b.dataset.hud === s.hudSize));
    for (const b of viewButtons) b.setAttribute('aria-checked', String(b.dataset.view === s.cameraView));
    $('height-value').textContent = String(s.heightCm);
    $('volume-value').textContent = String(s.volume);
    $('weight-value').textContent = s.weightKg > 0 ? String(s.weightKg) : '—';
    $('weight-unit').hidden = s.weightKg === 0;
    for (const [id, key] of Object.entries(toggles)) {
      $(id).setAttribute('aria-pressed', String(s[key]));
      $(id).textContent = s[key] ? '켬' : '끔';
    }
  };
  settings.onChange(render);
  render(settings.get());

  return {
    get visible() { return overlay.visible; },
    /** @param {import('../sim/run-state.js').RunPhase} phase */
    update(phase) {
      const canOpen = phase === 'ready' || phase === 'paused';
      if (openButton.hidden === canOpen) openButton.hidden = !canOpen;
      if (!canOpen && overlay.visible) overlay.hide();
    },
  };
}
