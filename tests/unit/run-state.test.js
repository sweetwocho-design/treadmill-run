import { describe, it, expect } from 'vitest';
import { createRunState } from '../../src/sim/run-state.js';

function tick(run, speed, seconds, dt = 1 / 30) {
  for (let t = 0; t < seconds - 1e-9; t += dt) run.update(speed, dt);
}

describe('달리기 상태', () => {
  it('시작 전에는 시간·거리가 늘지 않는다', () => {
    const run = createRunState();
    tick(run, 8, 2);
    expect(run.elapsedSec).toBe(0);
    expect(run.distanceM).toBe(0);
  });

  it('8.0km/h로 60초 → 133.3m', () => {
    const run = createRunState();
    run.start();
    tick(run, 8, 60);
    expect(run.distanceM).toBeCloseTo(133.33, 1);
    expect(run.elapsedSec).toBeCloseTo(60, 3);
  });

  it('일시정지 중에는 시간·거리 모두 멈춘다', () => {
    const run = createRunState();
    run.start();
    tick(run, 8, 10);
    run.pause();
    const { elapsedSec, distanceM } = run;
    tick(run, 8, 5);
    expect(run.elapsedSec).toBe(elapsedSec);
    expect(run.distanceM).toBe(distanceM);
    run.resume();
    tick(run, 8, 1);
    expect(run.distanceM).toBeGreaterThan(distanceM);
  });

  it('화면이 숨겨졌다 돌아온 큰 dt도 그대로 더한다 (트레드밀은 계속 돌았으므로)', () => {
    const run = createRunState();
    run.start();
    run.update(8, 30);
    expect(run.distanceM).toBeCloseTo(66.67, 1);
    expect(run.elapsedSec).toBe(30);
  });

  it('속도 0이어도 시작했으면 시간은 흐른다', () => {
    const run = createRunState();
    run.start();
    tick(run, 0, 3);
    expect(run.elapsedSec).toBeCloseTo(3, 3);
    expect(run.distanceM).toBe(0);
  });

  it('phase는 ready → running → paused → running', () => {
    const run = createRunState();
    expect(run.phase).toBe('ready');
    run.start();
    expect(run.phase).toBe('running');
    run.pause();
    expect(run.phase).toBe('paused');
    run.resume();
    expect(run.phase).toBe('running');
  });
});

describe('5km 완주와 끝내기', () => {
  it('5000m에 닿으면 완주: 거리는 정확히 5000m, 시간은 닿은 순간에서 멈춤', () => {
    const run = createRunState();
    run.start();
    let events = 0;
    for (let i = 0; i < 2300 * 30; i++) if (run.update(8, 1 / 30) === 'finished') events++;
    expect(events).toBe(1);
    expect(run.phase).toBe('finished');
    expect(run.distanceM).toBe(5000);
    expect(run.elapsedSec).toBeCloseTo(2250, 1); // 5km ÷ 8km/h = 37분 30초
  });

  it('완주 뒤에는 시간·거리가 더 늘지 않는다', () => {
    const run = createRunState();
    run.start();
    run.update(25, 720); // 한 번에 5km
    const t = run.elapsedSec;
    run.update(25, 10);
    expect(run.distanceM).toBe(5000);
    expect(run.elapsedSec).toBe(t);
  });

  it('큰 dt로 5km를 넘겨도 넘친 만큼 시간을 빼고 멈춘다', () => {
    const run = createRunState();
    run.start();
    run.update(10, 1000); // 10km/h로 1000초 = 2777m
    run.update(10, 1000); // 여기서 5000m 통과 (총 1800초 지점)
    expect(run.elapsedSec).toBeCloseTo(1800, 3);
  });

  it('일시정지 중에 끝내면 ended, 기록은 그대로', () => {
    const run = createRunState();
    run.start();
    run.update(8, 60);
    run.pause();
    run.end();
    expect(run.phase).toBe('ended');
    expect(run.distanceM).toBeCloseTo(133.33, 1);
    run.update(8, 10);
    expect(run.elapsedSec).toBe(60);
  });

  it('달리는 중에는 끝낼 수 없다 (실수 방지: 먼저 일시정지)', () => {
    const run = createRunState();
    run.start();
    run.end();
    expect(run.phase).toBe('running');
  });

  it('평균 속도 = 거리 ÷ 시간', () => {
    const run = createRunState();
    run.start();
    run.update(10, 360);
    expect(run.averageKmh).toBeCloseTo(10, 5);
    expect(createRunState().averageKmh).toBe(0);
  });
});
