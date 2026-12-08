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
