import { AGE_YEARS, MAX_HR_BPM, WEIGHT_KG } from '../config.js';
import { effectiveMaxHr } from '../sim/heart-zones.js';
import { avatarModelLabel, avatarModels } from '../scene/avatar-models.js';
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
  // 나이: 몸무게처럼 입력 안 함(—)에서 +를 누르면 35살부터, 10살에서 −를 누르면 다시 입력 안 함
  holdToRepeat($('btn-age-minus'), () => settings.get().ageYears > 0 && nudge('ageYears', -1));
  holdToRepeat($('btn-age-plus'), () => {
    if (settings.get().ageYears === 0) {
      settings.set({ ageYears: AGE_YEARS.firstPick });
      return false;
    }
    return nudge('ageYears', 1);
  });
  const sexButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-sex]'));
  // 이미 고른 걸 다시 누르면 고르지 않음으로 (꼭 밝히지 않아도 되게)
  for (const b of sexButtons) b.addEventListener('click', () => settings.set({ sex: settings.get().sex === b.dataset.sex ? 'none' : b.dataset.sex }));
  // 최대심박: 자동 값에서 ±를 누르면 그 값부터 직접 입력으로 바뀜
  const nudgeMaxHr = (delta) => {
    const s = settings.get();
    const before = effectiveMaxHr(s).bpm;
    settings.set({ maxHrBpm: Math.min(MAX_HR_BPM.max, Math.max(MAX_HR_BPM.min, before + delta)) });
    return settings.get().maxHrBpm !== before;
  };
  holdToRepeat($('btn-maxhr-minus'), () => nudgeMaxHr(-1));
  holdToRepeat($('btn-maxhr-plus'), () => nudgeMaxHr(1));
  // 화면 위쪽 심박: 단계만(기본) / bpm 숫자까지
  const heartShowButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-heart-show]'));
  for (const b of heartShowButtons) b.addEventListener('click', () => settings.set({ heartShow: b.dataset.heartShow }));
  $('btn-maxhr-auto').addEventListener('click', () => settings.set({ maxHrBpm: 0, learnedMaxHr: 0 })); // 배운 값도 지움
  holdToRepeat($('btn-volume-minus'), () => nudge('volume', -VOLUME_STEP));
  holdToRepeat($('btn-volume-plus'), () => nudge('volume', VOLUME_STEP));

  const toggles = { 'toggle-shake': 'cameraShake', 'toggle-sound': 'sound', 'toggle-debug': 'showDebug' };
  for (const [id, key] of Object.entries(toggles)) {
    $(id).addEventListener('click', () => settings.set({ [key]: !settings.get()[key] }));
  }

  // 내 캐릭터 모양: KayKit(시험) / 캡슐, 그리고 KayKit 6명 차례로 갈아입기
  const avatarButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-avatar]'));
  for (const b of avatarButtons) b.addEventListener('click', () => settings.set({ avatar: b.dataset.avatar }));
  $('btn-avatar-next').addEventListener('click', () => {
    const list = avatarModels;
    const i = list.indexOf(settings.get().avatarModel);
    settings.set({ avatar: 'kaykit', avatarModel: list[(i + 1) % list.length] });
  });

  const viewButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-view]'));
  for (const b of viewButtons) b.addEventListener('click', () => settings.set({ cameraView: b.dataset.view }));

  // 화면 숫자 크기: 작게(한 줄) / 크게(원래 4칸). 트레드밀과 겹치는 숫자를 덜 보이게 시험 중 (ideas §11)
  const hudButtons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#overlay-settings .seg[data-hud]'));
  for (const b of hudButtons) b.addEventListener('click', () => settings.set({ hudSize: b.dataset.hud }));

  const render = (s) => {
    for (const b of hudButtons) b.setAttribute('aria-checked', String(b.dataset.hud === s.hudSize));
    for (const b of viewButtons) b.setAttribute('aria-checked', String(b.dataset.view === s.cameraView));
    for (const b of avatarButtons) b.setAttribute('aria-checked', String(b.dataset.avatar === s.avatar));
    const local = s.avatarModel.startsWith('bl4nk/') ? ` ${avatarModelLabel(s.avatarModel)}` : ''; // 시험 모델은 이름도
    $('avatar-index').textContent = `${avatarModels.indexOf(s.avatarModel) + 1}/${avatarModels.length}${local}`;
    $('btn-avatar-next').hidden = s.avatar !== 'kaykit';
    $('height-value').textContent = String(s.heightCm);
    $('volume-value').textContent = String(s.volume);
    $('weight-value').textContent = s.weightKg > 0 ? String(s.weightKg) : '—';
    $('weight-unit').hidden = s.weightKg === 0;
    $('age-value').textContent = s.ageYears > 0 ? String(s.ageYears) : '—';
    $('age-unit').hidden = s.ageYears === 0;
    $('age-hint').hidden = s.ageYears > 0;
    for (const b of sexButtons) b.setAttribute('aria-checked', String(b.dataset.sex === s.sex));
    const maxHr = effectiveMaxHr(s);
    $('maxhr-value').textContent = String(maxHr.bpm);
    $('maxhr-hint').textContent = !maxHr.auto ? '직접 넣음' : maxHr.learned ? '달리며 배운 값' : s.ageYears > 0 ? '나이로 자동' : '35살 기준 자동';
    $('btn-maxhr-auto').hidden = maxHr.auto && !maxHr.learned;
    for (const b of heartShowButtons) b.setAttribute('aria-checked', String(b.dataset.heartShow === s.heartShow));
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
