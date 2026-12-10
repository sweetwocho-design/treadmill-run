import { describe, it, expect, vi } from 'vitest';
import { parseHeartRate, bleSupported, createBleHeartSource } from '../../src/platform/heart-ble.js';

const view = (bytes) => new DataView(new Uint8Array(bytes).buffer);

describe('심박 값 읽기 (Heart Rate Measurement)', () => {
  it('1바이트 형식(flags 0번 비트 0)', () => {
    expect(parseHeartRate(view([0x00, 142]))).toBe(142);
    expect(parseHeartRate(view([0x16, 75, 0x10, 0x03]))).toBe(75); // 다른 비트(접촉·RR)는 무시
  });
  it('2바이트 형식(flags 0번 비트 1, 리틀엔디언)', () => {
    expect(parseHeartRate(view([0x01, 0x2c, 0x01]))).toBe(300);
    expect(parseHeartRate(view([0x01, 150, 0]))).toBe(150);
  });
  it('짧거나 없는 값은 null', () => {
    expect(parseHeartRate(view([0x00]))).toBe(null);
    expect(parseHeartRate(view([0x01, 5]))).toBe(null);
    expect(parseHeartRate(null)).toBe(null);
  });
});

/** 가짜 블루투스 기기 */
function fakeNav({ failConnect = 0 } = {}) {
  const listeners = {};
  const charListeners = [];
  let fails = failConnect;
  const characteristic = {
    addEventListener: (_, f) => charListeners.push(f),
    removeEventListener: () => {},
    startNotifications: async () => {},
  };
  const device = {
    name: 'Galaxy Watch',
    addEventListener: (ev, f) => { listeners[ev] = f; },
    gatt: {
      connected: false,
      async connect() {
        if (fails > 0) { fails--; throw new Error('연결 실패'); }
        device.gatt.connected = true;
        return { getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }) };
      },
      disconnect() { device.gatt.connected = false; listeners.gattserverdisconnected?.(); },
    },
  };
  return {
    nav: { bluetooth: { requestDevice: vi.fn(async () => device) } },
    device,
    send: (bpm) => charListeners.forEach((f) => f({ target: { value: view([0, bpm]) } })),
    dropLink: () => { device.gatt.connected = false; listeners.gattserverdisconnected?.(); },
  };
}

describe('워치 연결', () => {
  it('블루투스가 없는 브라우저(아이폰 사파리 등)는 unsupported', () => {
    expect(bleSupported({})).toBe(false);
    const states = [];
    const s = createBleHeartSource({ onBpm: () => {}, onState: (x) => states.push(x), nav: /** @type {any} */ ({}) });
    expect(s.state).toBe('unsupported');
  });

  it('연결하면 심박이 들어오고, 끊기면 다시 연결을 시도해 이어서 받는다', async () => {
    vi.useFakeTimers();
    const f = fakeNav();
    const bpms = [];
    const states = [];
    const s = createBleHeartSource({ onBpm: (b) => bpms.push(b), onState: (x) => states.push(x), nav: /** @type {any} */ (f.nav) });
    await s.connect();
    expect(s.state).toBe('connected');
    expect(s.deviceName).toBe('Galaxy Watch');
    f.send(130);
    expect(bpms).toEqual([130]);
    f.dropLink();
    expect(s.state).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(1100);
    expect(s.state).toBe('connected');
    expect(f.nav.bluetooth.requestDevice).toHaveBeenCalledTimes(1); // 다시 고르는 창 없이
    f.send(131);
    expect(bpms.at(-1)).toBe(131);
    vi.useRealTimers();
  });

  it('다시 연결이 몇 번 실패해도 계속 시도한다', async () => {
    vi.useFakeTimers();
    const f = fakeNav();
    const s = createBleHeartSource({ onBpm: () => {}, onState: () => {}, nav: /** @type {any} */ (f.nav) });
    await s.connect();
    f.device.gatt.connect = (() => { const orig = f.device.gatt.connect; let n = 2; return async () => { if (n-- > 0) throw new Error('x'); return orig(); }; })();
    f.dropLink();
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000 + 100);
    expect(s.state).toBe('connected');
    vi.useRealTimers();
  });

  it('"끊기"를 누르면 다시 연결하지 않는다', async () => {
    vi.useFakeTimers();
    const f = fakeNav();
    const s = createBleHeartSource({ onBpm: () => {}, onState: () => {}, nav: /** @type {any} */ (f.nav) });
    await s.connect();
    s.disconnect();
    expect(s.state).toBe('idle');
    await vi.advanceTimersByTimeAsync(20000);
    expect(s.state).toBe('idle');
    vi.useRealTimers();
  });

  it('고르는 창을 그냥 닫으면 조용히 처음 상태로', async () => {
    const f = fakeNav();
    f.nav.bluetooth.requestDevice = vi.fn(async () => { const e = new Error('cancel'); e.name = 'NotFoundError'; throw e; });
    const s = createBleHeartSource({ onBpm: () => {}, onState: () => {}, nav: /** @type {any} */ (f.nav) });
    await s.connect();
    expect(s.state).toBe('idle');
  });
});
