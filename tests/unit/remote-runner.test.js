import { describe, it, expect } from 'vitest';
import { createRemoteRunner, normalizeZone } from '../../src/sim/remote-runner.js';

const DT = 1 / 30;

/** 친구가 일정한 속도로 달리며 1초마다 보내는 상황을 흉내 낸다 */
function simulate(r, { speedKmh, seconds, startM = 0, latencySec = 0 }) {
  const shown = [];
  let seq = 0;
  let nextSend = 0;
  for (let t = 0; t <= seconds + 1e-9; t += DT) {
    if (t >= nextSend + latencySec) {
      const sentAt = nextSend;
      r.receive({ seq: seq++, distanceM: startM + (speedKmh / 3.6) * sentAt, speedKmh, phase: 'running' }, t);
      nextSend += 1;
    }
    shown.push(r.update(t));
  }
  return shown;
}

describe('친구 거리 채우기', () => {
  it('값이 오지 않는 1초 사이에도 속도대로 늘어난다', () => {
    const r = createRemoteRunner();
    r.receive({ seq: 0, distanceM: 100, speedKmh: 9, phase: 'running' }, 0);
    r.update(0);
    for (let t = DT; t <= 0.9; t += DT) r.update(t);
    expect(r.update(0.9)).toBeCloseTo(100 + 2.5 * 0.9, 1);
  });

  it('일정한 속도면 화면 거리가 실제 거리와 거의 같다 (오차 < 0.3m)', () => {
    const r = createRemoteRunner();
    const shown = simulate(r, { speedKmh: 8, seconds: 20 });
    const t = 20;
    expect(Math.abs(shown[shown.length - 1] - (8 / 3.6) * t)).toBeLessThan(0.3);
  });

  it('새 값이 와도 한 프레임에 튀지 않는다 (속도만큼 + 0.5m 미만)', () => {
    const r = createRemoteRunner();
    r.receive({ seq: 0, distanceM: 0, speedKmh: 8, phase: 'running' }, 0);
    let prev = r.update(0);
    let t = 0;
    for (let i = 1; i <= 90; i++) {
      t = i * DT;
      if (i === 30) r.receive({ seq: 1, distanceM: 8, speedKmh: 8, phase: 'running' }, t); // 6m 앞서 있다고 알려 옴
      const now = r.update(t);
      expect(now - prev).toBeLessThan((8 / 3.6) * DT + 0.5);
      expect(now - prev).toBeGreaterThanOrEqual(0); // 뒤로 가지 않음
      prev = now;
    }
  });

  it('늦게 도착한 옛날 값은 버린다', () => {
    const r = createRemoteRunner();
    expect(r.receive({ seq: 5, distanceM: 50, speedKmh: 8, phase: 'running' }, 0)).toBe(true);
    expect(r.receive({ seq: 4, distanceM: 40, speedKmh: 8, phase: 'running' }, 0.1)).toBe(false);
    expect(r.receive({ seq: 5, distanceM: 40, speedKmh: 8, phase: 'running' }, 0.1)).toBe(false);
  });

  it('5초 넘게 소식이 없으면 끊김, 그동안 마지막 속도로 계속 간다', () => {
    const r = createRemoteRunner();
    r.receive({ seq: 0, distanceM: 0, speedKmh: 7.2, phase: 'running' }, 0);
    for (let t = 0; t <= 6; t += DT) r.update(t);
    expect(r.isStale(4.9)).toBe(false);
    expect(r.isStale(5.1)).toBe(true);
    expect(r.distanceM).toBeCloseTo(12, 0);
  });

  it('다시 연결되어 차이가 크면 바로 그 자리로', () => {
    const r = createRemoteRunner();
    r.receive({ seq: 0, distanceM: 0, speedKmh: 0, phase: 'paused' }, 0);
    r.update(0);
    r.receive({ seq: 1, distanceM: 300, speedKmh: 8, phase: 'running' }, 1);
    expect(r.update(1)).toBeCloseTo(300, 0);
  });

  it('일시정지면 멈추고, 코스 끝을 넘지 않는다', () => {
    const r = createRemoteRunner({ courseM: 5000 });
    r.receive({ seq: 0, distanceM: 1000, speedKmh: 10, phase: 'paused' }, 0);
    r.update(0);
    expect(r.update(3)).toBe(1000);
    r.receive({ seq: 1, distanceM: 4999, speedKmh: 20, phase: 'running' }, 3);
    for (let t = 3; t <= 6; t += DT) r.update(t);
    expect(r.distanceM).toBe(5000);
  });

  it('처음 값이 오기 전에는 데이터 없음', () => {
    const r = createRemoteRunner();
    expect(r.hasData).toBe(false);
    expect(r.update(1)).toBe(0);
    expect(r.isStale(100)).toBe(false);
  });
});

describe('친구 심박 단계 (B4)', () => {
  it('0~5 정수만 받고 나머지는 null', () => {
    expect([0, 3, 5].map(normalizeZone)).toEqual([0, 3, 5]);
    expect([6, -1, 2.5, '3', null, undefined, NaN].map(normalizeZone)).toEqual([null, null, null, null, null, null, null]);
  });
  it('받은 상태의 단계를 기억하고, 단계가 없는 메시지(옛 버전)면 null', () => {
    const r = createRemoteRunner();
    r.receive({ seq: 1, distanceM: 0, speedKmh: 8, phase: 'running', zone: 4 }, 0);
    expect(r.zone).toBe(4);
    r.receive({ seq: 2, distanceM: 2, speedKmh: 8, phase: 'running' }, 1);
    expect(r.zone).toBe(null);
  });
});
