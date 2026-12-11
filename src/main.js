import { Timer } from 'three';
import { AVATAR, FRIENDS, RUNNER_LANE_X, TARGET_FPS } from './config.js';
import { createCameraRig } from './scene/camera-rig.js';
import { createRenderer } from './scene/renderer.js';
import { createRoad } from './scene/road.js';
import { createAvatarRunner } from './scene/avatar-runner.js';
import { avatarModels } from './scene/avatar-models.js';
import { createRemoteRunners, HEAD_Y } from './scene/remote-runners.js';
import { createPassDetector } from './sim/pass-detector.js';
import { createPassBubbles } from './ui/pass-bubbles.js';
import { createGroupProgress } from './ui/group-progress.js';
import { toGroupViews } from './sim/group-mode.js';
import { createHeartZoneTracker, createMaxHrLearner, effectiveMaxHr } from './sim/heart-zones.js';
import { createBleHeartSource, createFakeHeartSource } from './platform/heart-ble.js';
import { createHeartPanel } from './ui/heart-panel.js';
import { createHeartBadge } from './ui/heart-badge.js';
import { createWatchLink } from './net/watch-link.js';
import { createWatchPanel } from './ui/watch-panel.js';
import { createFrameLimiter } from './sim/frame-limiter.js';
import { createCadenceTarget } from './sim/cadence-target.js';
import { kcalPerMin } from './sim/calories.js';
import { createGait, nextStrike } from './sim/gait.js';
import { createDebugFriendFeed, createFriends } from './sim/friends.js';
import { createFootsteps } from './platform/audio.js';
import { watchOrientation } from './platform/orientation.js';
import { createWakeLock } from './platform/wake-lock.js';
import { createRunState } from './sim/run-state.js';
import { createManualSpeedSource } from './sim/speed-source.js';
import { createSpeedRamp } from './sim/speed-ramp.js';
import { createSpeedPad } from './ui/speed-pad.js';
import { createCadencePanel } from './ui/cadence-panel.js';
import { createControls, createToast } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createFinishScreen } from './ui/finish-screen.js';
import { createOverlay } from './ui/overlays.js';
import { createDebugPanel } from './ui/debug-panel.js';
import { createSettingsScreen } from './ui/settings.js';
import { createSettingsStore } from './ui/settings-store.js';
import { createLobby } from './ui/lobby.js';
import { createFakeTransport } from './net/fake-transport.js';
import { createSupabaseTransport } from './net/supabase-transport.js';
import { createProfileStore } from './net/profile.js';
import { createRoomSession } from './net/room.js';

const SPEED_STORAGE_KEY = 'treadmill-run.speedKmh';
const CADENCE_STORAGE_KEY = 'treadmill-run.targetSpm';
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
const debugGroup = debug && params.has('group'); // ?group=1 가짜 친구로 그룹 모드 확인

// ── 3D
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const { renderer, scene, camera } = createRenderer(canvas);
const road = createRoad(scene);
// 내 캐릭터 겉모습: 설정(사람 모델 / 캡슐). 디버그: ?avatar=capsule|kaykit('kaykit' = 사람 모델, 저장값 이름 유지), ?avatarModel=meshy/ponytail
const avatarParam = debug ? params.get('avatar') : null;
const avatarStyle = (s) => (avatarParam === 'capsule' || avatarParam === 'kaykit' ? avatarParam : s.avatar);
const avatarModelParam = debug ? params.get('avatarModel') : null;
const forcedModel = avatarModelParam && avatarModels.includes(avatarModelParam) ? avatarModelParam : null;
const runner = createAvatarRunner(scene, 'kaykit', forcedModel ?? undefined);
// 내 배번표: 같이 달리기에서 닉네임·번호를 정하기 전에는 "나"
const profiles = createProfileStore();
const showMyBib = (p) => runner.setBib(p ? { nickname: p.nickname, number: p.bib } : { nickname: '나' });
showMyBib(profiles.get());
const cameraRig = createCameraRig(camera, debug && params.get('cam') === 'side');
const remoteRunners = createRemoteRunners(scene);
const passDetector = createPassDetector();
const passBubbles = createPassBubbles(/** @type {HTMLElement} */ (document.getElementById('pass-bubbles')));
let passCount = 0;
const groupProgress = createGroupProgress(/** @type {HTMLOListElement} */ (document.getElementById('group-progress')));
/** @type {any[]} */
const groupViews = [];
let lastPassKind = '';
const friends = createFriends();
// 디버그: ?friends=N 가짜 친구 (같이 달리기 화면 확인·테스트용)
const debugFriendFeed = debug && params.has('friends')
  ? createDebugFriendFeed(friends, Math.min(8, Number(params.get('friends')) || 0), FRIENDS.colors,
    params.has('friendAt') ? Number(params.get('friendAt')) : undefined,
    params.has('friendSpeed') ? Number(params.get('friendSpeed')) : undefined,
    params.has('friendKmh') ? Number(params.get('friendKmh')) : undefined)
  : null;
if (debugFriendFeed && params.has('friendX')) remoteRunners.setLaneOverride('debug-0', Number(params.get('friendX')));

// ── 설정
const settings = createSettingsStore();
const heightM = () => settings.get().heightCm / 100;

// ── 달리기 상태
const gait = createGait(heightM());
const run = createRunState();
const speed = createManualSpeedSource(Number(localStorage.getItem(SPEED_STORAGE_KEY) ?? Number.NaN));
speed.onChange((kmh) => localStorage.setItem(SPEED_STORAGE_KEY, String(kmh)));
const savedSpm = localStorage.getItem(CADENCE_STORAGE_KEY);
const cadenceTarget = createCadenceTarget(savedSpm === null ? null : Number(savedSpm));
const ramp = createSpeedRamp(); // 화면 속 실제 속도: 출발·이어달리기 때 트레드밀처럼 서서히
cadenceTarget.onChange((spm) => {
  if (spm === null) localStorage.removeItem(CADENCE_STORAGE_KEY);
  else localStorage.setItem(CADENCE_STORAGE_KEY, String(spm));
});

// ── 워치 심박 (B2): 연결은 설정 안 버튼으로. 단계 화면 표시는 B3, 친구에게 보이기는 B4
const heartZones = createHeartZoneTracker({ maxHr: effectiveMaxHr(settings.get()).bpm });
settings.onChange((s) => heartZones.setMaxHr(effectiveMaxHr(s).bpm)); // 나이·성별·최대심박을 바꾸면 단계 바로 다시 계산
// B5 최대심박 자동 학습: 달리는 중 30초 내내 유지된 심박이 지금 최대심박보다 높으면 올림 (?learnSec= 디버그용 짧게)
const maxHrLearner = createMaxHrLearner(debug && params.has('learnSec') ? { holdSec: Number(params.get('learnSec')) } : {});
/** @type {ReturnType<typeof createHeartPanel>} */
let heartPanel;
const heartEvents = {
  onBpm: (bpm) => heartZones.push(bpm, performance.now() / 1000),
  onState: (s, name) => heartPanel?.setState(s, name),
};
const fakeHr = debug && params.has('hr') ? Number(params.get('hr')) : NaN;
const heartSource = Number.isFinite(fakeHr) ? createFakeHeartSource(fakeHr, heartEvents) : createBleHeartSource(heartEvents);
heartPanel = createHeartPanel(heartSource);
heartPanel.setState(heartSource.state);
const heartBadge = createHeartBadge(/** @type {HTMLElement} */ (document.getElementById('heart-badge')));
let heartNextUiSec = 0;

// ── 화면 UI
const hud = createHud();
const toast = createToast();
const footsteps = createFootsteps();
/** 설정을 실제 동작에 반영 (처음 1번 + 바뀔 때마다) */
const applySettings = (s) => {
  gait.setHeight(s.heightCm / 100);
  cameraRig.setView(s.cameraView);
  runner.group.visible = cameraRig.showRunner; // 내 눈 시점에선 캐릭터를 숨김
  runner.setStyle(avatarStyle(s));
  runner.setModel(forcedModel ?? s.avatarModel);
  footsteps.setVolume(s.sound ? s.volume / 100 : 0);
  document.body.classList.toggle('hud-compact', s.hudSize === 'compact'); // 큰 4칸은 지우지 않고 모양만 바꿈
};
settings.onChange(applySettings);
applySettings(settings.get());
const settingsScreen = createSettingsScreen(settings);
const debugPanel = createDebugPanel();
const wakeLock = createWakeLock({ onUnsupported: (msg) => toast(msg, 4000) });
const controls = createControls({
  speed,
  run,
  toast,
  onStart: () => {
    if (!runStartedAtMs) runStartedAtMs = Date.now();
    footsteps.unlock();
    wakeLock.keepOn();
  },
  onEnd: () => finishRun(),
});
const finishScreen = createFinishScreen();

// ── 같이 달리기: 배포(빌드)판은 Supabase, 개발·테스트는 같은 브라우저 탭끼리 통하는 가짜 연결.
//    ?net=supabase / ?net=fake 로 바꿔 볼 수 있다. 키는 공개용(publishable)만 쓴다 (.env)
let runStartedAtMs = 0; // 출발한 시각 (기기끼리 비교용, 디버그)
const supabaseConfig = { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY };
const netParam = params.get('net');
const useSupabase = Boolean(supabaseConfig.url && supabaseConfig.key) && (netParam ? netParam === 'supabase' : import.meta.env.PROD);
const transport = useSupabase ? createSupabaseTransport(supabaseConfig) : createFakeTransport();
// W1 전용 워치 앱: 처음엔 설정을 열었을 때만 듣고, 한 번 받은 뒤로는 켜자마자 듣는다
const watchLink = createWatchLink({
  transport,
  onBpm: (bpm) => heartZones.push(bpm, performance.now() / 1000),
  onState: () => {},
});
const watchPanel = createWatchPanel(watchLink.code);
const room = createRoomSession({
  transport,
  friends,
  getMyState: () => ({ distanceM: run.distanceM, speedKmh: ramp.kmh, phase: run.phase, zone: heartZones.zone }),
  onCheer: (from, kind, count) => {
    lobby.showCheer(kind, count);
    footsteps.cheer(kind);
  },
  onGo: (lateSec) => {
    run.start();
    // 뒤에 깔린 탭·꺼진 화면은 그리기가 멈춰 출발을 늦게 안다 → 놓친 시간만큼(가속 포함) 이미 달린 것으로 (최대 30분)
    const STEP = 0.1;
    for (let t = Math.min(lateSec, 1800); t > 1e-6; t -= STEP) {
      const dt = Math.min(STEP, t);
      run.update(ramp.update(speed.getSpeedKmh(), dt, true), dt);
    }
    footsteps.unlock();
    wakeLock.keepOn();
    controls.refresh();
    runStartedAtMs = Date.now() - lateSec * 1000;
  },
});
createSpeedPad({
  speed,
  triggers: [document.getElementById('btn-speed-pad'), document.getElementById('btn-room-speed')].filter(Boolean),
  onUserGesture: () => footsteps.unlock(),
});
const lobby = createLobby({ profiles, session: room, onProfile: showMyBib, onUserGesture: () => footsteps.unlock() });
window.addEventListener('pagehide', () => { if (room.joined) room.leave(); });
/** 완주했거나 끝냈을 때: 기록 화면 + 화면 꺼짐 방지 해제 */
let burnedKcal = 0; // 소모 칼로리(몸무게를 넣었을 때만 쌓임)
function finishRun() {
  controls.refresh();
  finishScreen.show(run, burnedKcal, settings.get().weightKg > 0);
  wakeLock.release();
}
const rotateOverlay = createOverlay('overlay-rotate');
const orientation = watchOrientation((landscape) => (landscape ? rotateOverlay.show() : rotateOverlay.hide()));
const cadencePanel = createCadencePanel(cadenceTarget, () => ({ speedKmh: speed.getSpeedKmh(), heightM: heightM() }));

// 디버그: ?timescale=N 시간 배속 (완주 테스트용)
const timescale = debug && params.has('timescale') ? Number(params.get('timescale')) : 1;

// 디버그: ?speed=로 속도를 정하고 바로 출발 (테스트·조절용)
if (debug && params.has('speed')) {
  speed.set(Number(params.get('speed')));
  run.start();
  ramp.jumpTo(speed.getSpeedKmh()); // 테스트는 가속 없이 바로 그 속도로
  controls.refresh();
}

/** 디버그 표시 값 (켜져 있을 때 0.5초마다만 불림. 매 프레임 새 함수를 만들지 않게 밖에 둠) */
const readDebugValues = () => ({
  spm: gait.state.spm.toFixed(0),
  보폭: `${gait.state.stepLengthM.toFixed(2)}m`,
  걸음새: debugPanel.gaitName(gait.state.weights),
  키: `${settings.get().heightCm}cm`,
  draw: renderer.info.render.calls,
  삼각형: renderer.info.render.triangles,
});

const limiter = createFrameLimiter(TARGET_FPS);
const timer = new Timer(); // 동작용 시간: 탭 숨김 뒤 큰 delta 방지
timer.connect(document);
let lastNowMs = -1; // 기록용 시간: 숨겨져 있던 시간도 그대로 셈

// 테스트·조절용 상태 노출 (?debug=1 일 때만)
const state = {
  renderCount: 0, dashRotation: 0, distanceM: 0, elapsedSec: 0, speedKmh: 0, phase: 'ready',
  cameraZ: 0, drawCalls: 0, triangles: 0, spm: 0,
  /** @type {Array<number[]>} [왼발 월드 z, 디딤 여부, 거리, 몸 높이, 몸 기울기] 최근 기록 */
  footLog: [],
};
if (debug) window.__game = state;
if (debug) window.__gesture = (kind) => runner.gesture(kind); // 테스트용: 손동작 바로 보기

/** 1초마다: 유지된 심박이 지금 최대심박(자동일 때만)보다 높으면 배운 값으로 저장 → 단계가 바로 다시 계산됨 */
function learnMaxHr(nowSec) {
  const sustained = maxHrLearner.update(heartZones.holding ? null : heartZones.avgBpm, nowSec, run.running);
  const current = effectiveMaxHr(settings.get());
  if (sustained !== null && current.auto && sustained > current.bpm) settings.set({ learnedMaxHr: sustained });
}

renderer.setAnimationLoop((nowMs) => {
  if (!limiter.shouldRender(nowMs)) return; // 30fps 넘는 프레임은 건너뜀
  timer.update(nowMs);
  const animDtSec = timer.getDelta() * timescale;
  const realDtSec = lastNowMs < 0 ? 0 : ((nowMs - lastNowMs) / 1000) * timescale;
  lastNowMs = nowMs;

  const setKmh = speed.getSpeedKmh(); // 입력한 속도 (화면 숫자)
  const speedKmh = ramp.update(setKmh, realDtSec, run.running); // 지금 실제 속도 (가속 중이면 더 느림)
  const elapsedBefore = run.elapsedSec;
  const event = run.update(speedKmh, realDtSec);
  // 실제로 기록된 시간만큼만(완주 순간 잘린 시간 반영) 칼로리를 더함
  burnedKcal += (kcalPerMin(speedKmh, settings.get().weightKg) * (run.elapsedSec - elapsedBefore)) / 60;
  if (event === 'finished') finishRun();
  const countdownSec = room.update(); // 같이 출발 시각 확인·내 상태 보내기 (가로 화면이어도 계속)
  heartZones.update(nowMs / 1000);
  if (!watchLink.listening && (watchLink.linked || settingsScreen.visible)) watchLink.start();
  watchLink.update();
  if (nowMs / 1000 >= heartNextUiSec) { heartNextUiSec = nowMs / 1000 + 1; heartPanel.setBpm(heartSource.state === 'connected' ? heartZones.avgBpm : null, heartSource.state, heartSource.deviceName); watchPanel.render(watchLink.state, watchLink.state === 'connected' ? heartZones.avgBpm : null); heartBadge.update(heartZones.zone, heartZones.avgBpm, settings.get().heartShow === 'bpm'); learnMaxHr(nowMs / 1000); }
  if (orientation.landscape) return; // 가로로 눕히면 그리지 않음(발열 절약). 기록 시간은 계속
  gait.setTargetSpm(cadenceTarget.custom);
  gait.update(run.running ? speedKmh : 0, animDtSec);
  footsteps.update(nextStrike(gait.state));

  const distanceM = run.distanceM;
  road.update(distanceM);
  runner.update(gait, RUNNER_LANE_X, distanceM, animDtSec);
  const nowSec = nowMs / 1000;
  debugFriendFeed?.update(nowSec, setKmh, realDtSec, run.running);
  cameraRig.update({
    runnerX: RUNNER_LANE_X,
    distanceM,
    speedKmh: run.running ? speedKmh : 0,
    stepPhase: (gait.state.cycles * 2) % 1,
    shake: run.running && settings.get().cameraShake,
    dtSec: animDtSec,
    userHeightM: heightM(),
  });
  const realViews = friends.update(nowSec);
  // A6 그룹 모드: 속도가 달라도 모두 내 자리에 나란히, 각자 목표 대비 %만 (지나칠 일이 없으니 자동 응원도 꺼짐)
  const groupMode = debugGroup || (room.joined && room.mode === 'group');
  const friendViews = groupMode ? toGroupViews(realViews, distanceM, groupViews) : realViews;
  groupProgress.update(groupMode, distanceM, friendViews, nowSec);
  remoteRunners.update(friendViews, distanceM, animDtSec, camera, RUNNER_LANE_X, runner.group.visible);
  // 지나칠 때 자동 응원: 앞지른 사람은 파이팅, 추월당한 사람은 박수 (각자 계산, 서버 메시지 없음)
  for (const e of passDetector.update(friendViews, distanceM, nowSec, run.running && !groupMode)) {
    const iPassed = e.kind === 'iPassed';
    runner.gesture(iPassed ? 'fight' : 'clap');
    remoteRunners.gesture(e.id, iPassed ? 'clap' : 'fight');
    passBubbles.show('me', iPassed ? '💪 파이팅!' : '👏');
    passBubbles.show(e.id, iPassed ? '👏' : '💪 파이팅!');
    footsteps.cheer('clap');
    passCount++;
    lastPassKind = e.kind;
  }
  passBubbles.update(camera, (key) => (key === 'me'
    ? (runner.group.visible ? { x: RUNNER_LANE_X, y: HEAD_Y, z: -distanceM } : null)
    : remoteRunners.headOf(key)));
  hud.update({ distanceM, elapsedSec: run.elapsedSec, speedKmh: setKmh });
  lobby.update(run.phase, countdownSec, setKmh);
  cadencePanel.update(run.phase);
  settingsScreen.update(run.phase);
  debugPanel.update(settings.get().showDebug, nowMs, readDebugValues);

  renderer.render(scene, camera);

  state.renderCount++;
  if (debug) {
    Object.assign(state, {
      distanceM, elapsedSec: run.elapsedSec, speedKmh, phase: run.phase, spm: gait.state.spm,
      kcal: burnedKcal, footsteps: footsteps.scheduledCount, audioState: footsteps.state, audioVolume: footsteps.volume,
      wakeLockRequests: wakeLock.requestCount, wakeLockActive: wakeLock.active,
      cameraZ: camera.position.z, cameraY: camera.position.y, fov: camera.fov, runnerVisible: runner.group.visible, avatarShown: runner.shownStyle, avatarModel: runner.modelName,
      cameraView: settings.get().cameraView,
      dashRotation: state.renderCount % 30 === 0 ? road.dashRotation() : state.dashRotation,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      friendsVisible: remoteRunners.visibleCount,
      friendsGhost: remoteRunners.ghostCount,
      roomCode: room.code, roomMembers: room.members.length, cheers: footsteps.cheerCount, passCount, lastPassKind, heartState: heartSource.state, watchState: watchLink.state, watchCode: watchLink.code, heartBpm: heartZones.avgBpm, heartZone: heartZones.zone, maxHr: heartZones.maxHr, heartBadge: heartBadge.text, groupMode, groupProgress: groupProgress.text, myGesture: runner.gestureKind, friendGesture: remoteRunners.gestureOf('debug-0'), friendZones: friendViews.map((v) => v.zone ?? null), passBubbles: passBubbles.count, cheerFloats: lobby.cheerFloatCount, rampKmh: ramp.kmh, runStartedAtMs, net: useSupabase ? 'supabase' : 'fake',
    });
    const inStance = gait.foot('left').inStance ? 1 : 0;
    state.footLog.push([runner.group.position.z + runner.leftFoot.position.z, inStance, distanceM, runner.body.position.y, runner.body.rotation.x]);
    if (state.footLog.length > 300) state.footLog.shift();
    if (remoteRunners.visibleCount > 0) {
      const p = remoteRunners.probe;
      (state.friendFootLog ??= []).push([p.z, p.inStance ? 1 : 0]);
      if (state.friendFootLog.length > 300) state.friendFootLog.shift();
    }
  }
});
