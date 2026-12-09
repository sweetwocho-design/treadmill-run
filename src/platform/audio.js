// 발소리 합성 (Web Audio). 소리 파일 없이 노이즈 + 저음 "툭".
// 박자가 흔들리지 않도록, 다음 디딤 시각을 미리 계산해 오디오 시계로 예약한다.
import { FOOTSTEP } from '../config.js';

export function createFootsteps() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let master = null;
  /** @type {AudioBuffer | null} */
  let noise = null;
  let lastScheduledStep = -1;
  let scheduledCount = 0;
  let volume = FOOTSTEP.volume; // 0~1, 0이면 소리 끔

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    // 짧은 노이즈 한 번만 만들어 재사용
    const len = Math.ceil(ctx.sampleRate * FOOTSTEP.lengthSec);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }

  /** @param {'left'|'right'} side @param {number} when 오디오 시계 기준 시각 */
  function play(side, when) {
    if (!ctx || !master || !noise) return;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = FOOTSTEP.lowpassHz[side];
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(1, when + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, when + FOOTSTEP.lengthSec);
    src.connect(filter).connect(env).connect(master);
    src.start(when);
    src.stop(when + FOOTSTEP.lengthSec + 0.01);

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(FOOTSTEP.thumpHz, when);
    osc.frequency.exponentialRampToValueAtTime(FOOTSTEP.thumpHz * 0.6, when + 0.06);
    const thump = ctx.createGain();
    thump.gain.setValueAtTime(0.0001, when);
    thump.gain.exponentialRampToValueAtTime(0.5, when + 0.004);
    thump.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    osc.connect(thump).connect(master);
    osc.start(when);
    osc.stop(when + 0.08);
  }

  /** 박수 한 번: 짧고 높은 노이즈 (응원 받았을 때) */
  function clap(when) {
    if (!ctx || !master || !noise) return;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.9;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(0.7, when + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(filter).connect(env).connect(master);
    src.start(when);
    src.stop(when + 0.06);
  }

  /** 가벼운 "띵" 한 번 (박수 말고 다른 응원) */
  function ping(when, hz) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, when);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(0.18, when + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.35);
    osc.connect(env).connect(master);
    osc.start(when);
    osc.stop(when + 0.4);
  }

  let cheerCount = 0;

  return {
    get scheduledCount() { return scheduledCount; },
    /** 응원 소리를 낸 횟수 (테스트용) */
    get cheerCount() { return cheerCount; },
    /** 응원 받았을 때 작게 (묶음마다 한 번): 박수는 "짝짝", 나머지는 "띵-똥" (발소리 음량을 따름, 소리 끄면 안 남) */
    cheer(kind = 'clap') {
      cheerCount++;
      if (volume <= 0 || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.02;
      if (kind === 'clap') { clap(t); clap(t + 0.15); return; }
      ping(t, 1175); ping(t + 0.12, 1568);
    },
    get state() { return ctx ? ctx.state : 'none'; },
    get volume() { return volume; },
    /** @param {number} v 0~1. 0이면 소리를 만들지 않는다(배터리). */
    setVolume(v) {
      volume = Math.min(1, Math.max(0, v));
      if (master) master.gain.value = volume;
    },
    /** 브라우저 자동재생 정책: 사용자가 버튼을 누를 때 불러야 소리가 난다. */
    unlock() {
      if (!ctx) build();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    /**
     * 매 프레임 호출. 다음 디딤이 곧이면 정확한 시각에 예약한다.
     * @param {{ stepIndex: number, side: 'left'|'right', etaSec: number } | null} next
     */
    update(next) {
      if (!next || next.etaSec > FOOTSTEP.lookaheadSec || next.stepIndex === lastScheduledStep) return;
      lastScheduledStep = next.stepIndex;
      scheduledCount++;
      if (volume > 0 && ctx && ctx.state === 'running') play(next.side, ctx.currentTime + Math.max(0, next.etaSec));
    },
  };
}
