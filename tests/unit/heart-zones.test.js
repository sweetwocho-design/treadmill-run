import { describe, it, expect } from 'vitest';
import { maxHrFromAge, zoneOf, createHeartZoneTracker, effectiveMaxHr, createMaxHrLearner } from '../../src/sim/heart-zones.js';

describe('최대심박 공식', () => {
  it('남성·기본 208 − 0.7×나이, 여성 206 − 0.88×나이', () => {
    expect(maxHrFromAge(40)).toBe(180);
    expect(maxHrFromAge(40, 'male')).toBe(180);
    expect(maxHrFromAge(40, 'female')).toBe(171); // 206 − 35.2
    expect(maxHrFromAge(undefined)).toBe(184); // 기본 나이 35
    expect(maxHrFromAge(-3)).toBe(184);
  });
});

describe('심박 → 단계', () => {
  it('최대 200 기준 경계: 50/60/70/80/90%', () => {
    expect(zoneOf(99, 200)).toBe(0);
    expect(zoneOf(100, 200)).toBe(1);
    expect(zoneOf(119, 200)).toBe(1);
    expect(zoneOf(120, 200)).toBe(2);
    expect(zoneOf(140, 200)).toBe(3);
    expect(zoneOf(160, 200)).toBe(4);
    expect(zoneOf(180, 200)).toBe(5);
    expect(zoneOf(230, 200)).toBe(5);
    expect(zoneOf(0, 200)).toBe(0);
  });
});

/** 1초마다 bpm을 넣고 update, 단계 기록을 돌려준다 */
function feed(t, bpms, start = 0) {
  const zones = [];
  bpms.forEach((b, i) => { t.push(b, start + i); zones.push(t.update(start + i)); });
  return zones;
}

describe('단계 추적 (10초 평균, 5초 유지해야 바뀜)', () => {
  it('처음 값은 바로 단계가 정해진다', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    t.push(145, 0);
    expect(t.update(0)).toBe(3);
    expect(t.avgBpm).toBe(145);
  });

  it('잠깐(2초) 튀는 값으로는 단계가 안 바뀐다', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    feed(t, Array(10).fill(130)); // 65% → 2단계
    expect(t.zone).toBe(2);
    const zones = feed(t, [165, 165, 130, 130, 130, 130, 130, 130, 130, 130, 130, 130], 10);
    expect(zones.every((z) => z === 2)).toBe(true);
  });

  it('높아진 심박이 계속되면 평균이 올라 단계가 바뀌고, 바뀐 뒤 5초 유지돼야 반영', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    feed(t, Array(10).fill(130)); // 2단계
    const zones = feed(t, Array(20).fill(150), 10); // 3단계로
    expect(zones.at(-1)).toBe(3);
    const firstChange = zones.indexOf(3);
    // 평균이 140을 넘는 순간부터 5초 뒤에야 바뀜 → 너무 빨리(5초 안) 바뀌지 않음
    expect(firstChange).toBeGreaterThanOrEqual(5 + 5);
  });

  it('경계에서 왔다 갔다 해도 깜빡이지 않는다', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    feed(t, Array(10).fill(140));
    const before = t.zone;
    const wobble = Array.from({ length: 30 }, (_, i) => (i % 2 ? 136 : 144));
    const zones = feed(t, wobble, 10);
    const changes = zones.filter((z, i) => i > 0 && z !== zones[i - 1]).length;
    expect(changes).toBeLessThanOrEqual(1);
    expect([before, 2, 3]).toContain(zones.at(-1));
  });

  it('이상한 값(센서 오류)은 버리고, 마지막 심박 뒤 20초 동안 아무 값도 없으면 null', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    t.push(0, 0); t.push(300, 0); t.push(NaN, 0);
    expect(t.update(0)).toBe(null);
    t.push(120, 1);
    expect(t.update(1)).toBe(2);
    expect(t.update(20)).toBe(2); // 19초 빔: 아직 마지막 값
    expect(t.update(21.5)).toBe(null);
    expect(t.avgBpm).toBe(null);
    expect(t.holding).toBe(false);
  });

  it('5~15초 잠깐 끊기면 마지막 단계·평균을 그대로 보이고, 다시 오면 이어진다', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    for (let s = 0; s <= 10; s++) { t.push(150, s); t.update(s); }
    expect(t.zone).toBe(3);
    expect(t.update(13)).toBe(3); // 3초 빔: 평균 구간에 값 남음
    expect(t.holding).toBe(false);
    expect(t.update(25)).toBe(3); // 15초 빔: 평균 구간은 비었지만 유지
    expect(t.avgBpm).toBe(150);
    expect(t.holding).toBe(true);
    t.push(152, 26);
    expect(t.update(26)).toBe(3);
    expect(t.holding).toBe(false);
    expect(t.avgBpm).toBe(152);
  });

  it('최대심박을 바꾸면 단계가 바로 다시 계산된다', () => {
    const t = createHeartZoneTracker({ maxHr: 200 });
    feed(t, Array(5).fill(150));
    expect(t.zone).toBe(3); // 75%
    t.setMaxHr(170); // 88%
    expect(t.zone).toBe(4);
    expect(t.maxHr).toBe(170);
  });
});

describe('실제로 쓸 최대심박 (B3-2)', () => {
  it('나이를 안 넣으면 35살 공식(184), 자동', () => {
    expect(effectiveMaxHr({ ageYears: 0, sex: 'none', maxHrBpm: 0 })).toEqual({ bpm: 184, auto: true, learned: false });
  });
  it('나이·성별을 넣으면 그 공식', () => {
    expect(effectiveMaxHr({ ageYears: 50, sex: 'male', maxHrBpm: 0 })).toEqual({ bpm: 173, auto: true, learned: false });
    expect(effectiveMaxHr({ ageYears: 50, sex: 'female', maxHrBpm: 0 })).toEqual({ bpm: 162, auto: true, learned: false });
  });
  it('직접 넣은 최대심박이 있으면 그것이 우선', () => {
    expect(effectiveMaxHr({ ageYears: 50, sex: 'female', maxHrBpm: 190 })).toEqual({ bpm: 190, auto: false, learned: false });
  });
});

describe('최대심박 자동 학습 (B5)', () => {
  it('달리며 배운 값이 공식보다 높으면 그것, 낮으면 공식', () => {
    expect(effectiveMaxHr({ ageYears: 35, sex: 'male', maxHrBpm: 0, learnedMaxHr: 192 })).toEqual({ bpm: 192, auto: true, learned: true });
    expect(effectiveMaxHr({ ageYears: 35, sex: 'male', maxHrBpm: 0, learnedMaxHr: 170 })).toEqual({ bpm: 184, auto: true, learned: false });
  });
  it('직접 넣은 값은 배운 값보다 우선', () => {
    expect(effectiveMaxHr({ maxHrBpm: 180, learnedMaxHr: 195 })).toEqual({ bpm: 180, auto: false, learned: false });
  });
  it('30초 내내 유지된 값(구간 최저)만 돌려준다', () => {
    const l = createMaxHrLearner({ holdSec: 30 });
    let out = null;
    for (let t = 0; t < 30; t++) out = l.update(190, t, true);
    expect(out).toBe(null); // 아직 30초가 안 참
    expect(l.update(190, 30, true)).toBe(190);
  });
  it('순간 튀는 값은 인정하지 않는다', () => {
    const l = createMaxHrLearner({ holdSec: 30 });
    let out = null;
    for (let t = 0; t <= 40; t++) out = l.update(t === 35 ? 210 : 180, t, true);
    expect(out).toBe(180);
  });
  it('멈추거나 심박이 끊기면 처음부터 다시 잰다', () => {
    const l = createMaxHrLearner({ holdSec: 30 });
    for (let t = 0; t < 20; t++) l.update(190, t, true);
    expect(l.update(190, 20, false)).toBe(null);
    let out = null;
    for (let t = 21; t < 50; t++) out = l.update(190, t, true);
    expect(out).toBe(null); // 다시 29초뿐
    expect(l.update(null, 50, true)).toBe(null);
  });
});
