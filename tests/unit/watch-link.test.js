import { describe, it, expect } from 'vitest';
import { getWatchCode, formatWatchCode, createWatchLink, watchTopic } from '../../src/net/watch-link.js';

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

describe('워치 코드', () => {
  it('숫자 6자리, 한 번 정하면 그대로', () => {
    const s = memStorage();
    const a = getWatchCode(s, () => 0.5);
    expect(a).toMatch(/^\d{6}$/);
    expect(getWatchCode(s, () => 0.1)).toBe(a);
    expect(formatWatchCode('123456')).toBe('123 456');
    expect(watchTopic('123456')).toBe('watch-hr-123456');
  });
});

describe('워치 앱에서 심박 받기', () => {
  function setup() {
    let t = 0;
    let handler = null;
    const topics = [];
    const transport = { listen: async (topic, event, cb) => { topics.push([topic, event]); handler = cb; return () => { handler = null; }; } };
    const bpms = [];
    const states = [];
    const storage = memStorage();
    const link = createWatchLink({ transport, onBpm: (b) => bpms.push(b), onState: (s) => states.push(s), storage, nowSec: () => t });
    return { link, send: (p) => handler?.(p), bpms, states, topics, storage, tick: (s) => { t += s; link.update(); } };
  }

  it('듣기 시작 → 기다림, 심박이 오면 연결됨 + 한 번 받은 적 있음으로 기억', async () => {
    const x = setup();
    expect(x.link.linked).toBe(false);
    await x.link.start();
    expect(x.topics).toEqual([[`watch-hr-${x.link.code}`, 'hr']]);
    expect(x.link.state).toBe('waiting');
    x.send({ bpm: 141.6 });
    expect(x.bpms).toEqual([142]);
    expect(x.link.state).toBe('connected');
    expect(x.link.linked).toBe(true);
  });

  it('이상한 값은 버리고, 10초 넘게 안 오면 다시 기다림', async () => {
    const x = setup();
    await x.link.start();
    x.send({ bpm: 'abc' }); x.send(null);
    expect(x.bpms).toEqual([]);
    x.send({ bpm: 120 });
    x.tick(9);
    expect(x.link.state).toBe('connected');
    x.tick(2);
    expect(x.link.state).toBe('waiting');
  });

  it('두 번 시작해도 한 번만 듣는다', async () => {
    const x = setup();
    await Promise.all([x.link.start(), x.link.start()]);
    await x.link.start();
    expect(x.topics.length).toBe(1);
  });
});
