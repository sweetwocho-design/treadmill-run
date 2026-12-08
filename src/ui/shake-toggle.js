/**
 * 카메라 흔들림 켜기/끄기 버튼. 고른 값은 설정에 저장되어 다음 실행에도 유지.
 * @param {ReturnType<import('./settings-store.js').createSettingsStore>} settings
 */
export function createShakeToggle(settings) {
  const button = /** @type {HTMLButtonElement} */ (document.getElementById('btn-shake'));
  const render = ({ cameraShake }) => {
    button.setAttribute('aria-pressed', String(cameraShake));
    button.textContent = cameraShake ? '흔들림 켬' : '흔들림 끔';
  };
  button.addEventListener('click', () => settings.set({ cameraShake: !settings.get().cameraShake }));
  settings.onChange(render);
  render(settings.get());
}
