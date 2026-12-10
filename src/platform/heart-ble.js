// B2 워치 심박 연결: Web Bluetooth 표준 Heart Rate 서비스(0x180D).
// 갤럭시워치 = Heart for Bluetooth 앱, 가민 = 심박 송출. 안드로이드 크롬만 됨(아이폰 사파리는 Web Bluetooth 없음).

/** @typedef {'unsupported' | 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'} HeartState */

/**
 * Heart Rate Measurement 값 읽기 (블루투스 규격): 첫 바이트 flags의 0번 비트가 0이면 심박은 1바이트, 1이면 2바이트(리틀엔디언)
 * @param {DataView} view @returns {number | null}
 */
export function parseHeartRate(view) {
  if (!view || view.byteLength < 2) return null;
  const flags = view.getUint8(0);
  if (flags & 0x01) return view.byteLength >= 3 ? view.getUint16(1, true) : null;
  return view.getUint8(1);
}

/** 이 브라우저에서 Web Bluetooth를 쓸 수 있는가 */
export function bleSupported(nav = globalThis.navigator) {
  return !!nav?.bluetooth?.requestDevice && globalThis.isSecureContext !== false;
}

const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 15000]; // 끊기면 이 간격으로 다시 연결 시도, 그 뒤엔 15초마다

/**
 * @param {{ onBpm: (bpm: number) => void, onState: (s: HeartState, deviceName?: string) => void, nav?: Navigator }} opts
 */
export function createBleHeartSource({ onBpm, onState, nav = globalThis.navigator }) {
  /** @type {any} */ let device = null;
  /** @type {any} */ let characteristic = null;
  let wanted = false; // 사용자가 "끊기"를 누르기 전까지 계속 연결 유지
  let attempt = 0;
  /** @type {ReturnType<typeof setTimeout> | null} */ let retryTimer = null;
  /** @type {HeartState} */ let state = bleSupported(nav) ? 'idle' : 'unsupported';

  const set = (s) => { state = s; onState(s, device?.name); };
  const onValue = (e) => { const bpm = parseHeartRate(e.target.value); if (bpm !== null) onBpm(bpm); };

  async function subscribe() {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService('heart_rate');
    characteristic = await service.getCharacteristic('heart_rate_measurement');
    characteristic.addEventListener('characteristicvaluechanged', onValue);
    await characteristic.startNotifications();
    attempt = 0;
    set('connected');
  }

  function scheduleRetry() {
    if (!wanted || retryTimer) return;
    set('reconnecting');
    const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
    attempt++;
    retryTimer = setTimeout(async () => {
      retryTimer = null;
      if (!wanted) return;
      try { await subscribe(); } catch { scheduleRetry(); }
    }, delay);
  }

  function onDisconnected() {
    characteristic?.removeEventListener('characteristicvaluechanged', onValue);
    characteristic = null;
    if (wanted) scheduleRetry(); else set('idle');
  }

  return {
    get state() { return state; },
    get deviceName() { return device?.name ?? ''; },
    /** 반드시 버튼 누름 안에서 부를 것(브라우저 규칙). 워치 고르는 창이 뜬다 */
    async connect() {
      if (state === 'unsupported') return;
      wanted = true;
      set('connecting');
      try {
        if (!device) {
          device = await nav.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
          device.addEventListener('gattserverdisconnected', onDisconnected);
        }
        await subscribe();
      } catch (err) {
        // 고르는 창을 그냥 닫은 경우(NotFoundError)는 조용히 처음 상태로
        wanted = false;
        if (/** @type {any} */ (err)?.name === 'NotFoundError') { device = null; set('idle'); }
        else { console.warn('심박 연결 실패', err); set('error'); }
      }
    },
    disconnect() {
      wanted = false;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      if (device?.gatt?.connected) device.gatt.disconnect(); // → onDisconnected → idle
      else set('idle');
    },
  };
}

/**
 * 디버그용 가짜 심박(?hr=150): 1초마다 그 값 근처(±2)를 보냄. 연결 버튼을 누르면 바로 "연결됨"
 * @param {number} baseBpm @param {{ onBpm: (bpm: number) => void, onState: (s: HeartState, name?: string) => void }} opts
 */
export function createFakeHeartSource(baseBpm, { onBpm, onState }) {
  /** @type {ReturnType<typeof setInterval> | null} */ let timer = null;
  /** @type {HeartState} */ let state = 'idle';
  let bpm = baseBpm;
  const set = (s) => { state = s; onState(s, '가짜 워치'); };
  return {
    get state() { return state; },
    get deviceName() { return '가짜 워치'; },
    /** 테스트에서 심박 바꾸기 */
    setBpm(v) { bpm = v; },
    async connect() {
      set('connected');
      let i = 0;
      timer = setInterval(() => onBpm(bpm + ((i++ % 5) - 2)), 1000);
    },
    disconnect() { if (timer) clearInterval(timer); timer = null; set('idle'); },
  };
}
