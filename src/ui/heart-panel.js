// B2 설정 안의 "워치 심박" 줄: 연결/끊기 버튼과 상태(연결되면 지금 심박 숫자). 화면 위쪽 단계 표시는 B3.
const STATUS = {
  unsupported: '이 기기에선 안 돼요 (안드로이드 크롬 필요)',
  idle: '연결 안 됨 · 워치에서 Heart for Bluetooth를 먼저 켜요',
  connecting: '연결하는 중…',
  reconnecting: '끊겼어요 · 다시 연결하는 중…',
  error: '연결 못 했어요 · 워치 앱이 켜져 있는지 확인해 주세요',
};

/** @param {{ connect: () => Promise<void>, disconnect: () => void, readonly state: string }} source */
export function createHeartPanel(source) {
  const button = /** @type {HTMLButtonElement} */ (document.getElementById('btn-heart'));
  const status = /** @type {HTMLElement} */ (document.getElementById('heart-status'));
  let lastText = '';
  let bpm = /** @type {number | null} */ (null);

  button.addEventListener('click', () => {
    if (source.state === 'connected' || source.state === 'reconnecting' || source.state === 'connecting') source.disconnect();
    else source.connect();
  });

  function render(state, deviceName) {
    const on = state === 'connected' || state === 'reconnecting' || state === 'connecting';
    button.hidden = state === 'unsupported';
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? '끊기' : '연결';
    // 기기 이름은 워치가 보내는 값이라 글자로만 넣는다(innerHTML 안 씀)
    const name = deviceName || '워치';
    const key = `${state}|${bpm}|${name}`;
    if (key === lastText) return;
    lastText = key;
    if (state === 'connected' && bpm !== null) {
      const b = document.createElement('b');
      b.textContent = String(bpm);
      status.replaceChildren(b, ` bpm · ${name}`);
    } else if (state === 'connected') status.textContent = `연결됨 · ${name} · 심박 기다리는 중`;
    else status.textContent = STATUS[state] ?? '';
  }

  return {
    /** @param {string} state @param {string} [deviceName] */
    setState(state, deviceName) { if (state !== 'connected') bpm = null; render(state, deviceName); },
    /** 1초에 한 번 정도. 지금 평균 심박(없으면 null) */
    setBpm(v, state, deviceName) { if (v === bpm) return; bpm = v; render(state, deviceName); },
  };
}
