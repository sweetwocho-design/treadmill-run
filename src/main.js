import { Timer } from 'three';
import { DEFAULT_HEIGHT_M, RUNNER_LANE_X, TARGET_FPS, TEMP_SPEED_KMH } from './config.js';
import { createCameraRig } from './scene/camera-rig.js';
import { createRenderer } from './scene/renderer.js';
import { createRoad } from './scene/road.js';
import { createRunner } from './scene/runner.js';
import { createFrameLimiter } from './sim/frame-limiter.js';
import { createGait } from './sim/gait.js';

const params = new URLSearchParams(location.search);
const debug = params.has('debug');

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const { renderer, scene, camera } = createRenderer(canvas);
const road = createRoad(scene);
const runner = createRunner(scene);
const cameraRig = createCameraRig(camera, debug && params.get('cam') === 'side' ? 'side' : 'follow');
const gait = createGait(DEFAULT_HEIGHT_M);

// 임시(T6 전): 고정 속도. 디버그에서는 ?speed=로 바꿔 볼 수 있음
const speedKmh = debug && params.has('speed') ? Number(params.get('speed')) : TEMP_SPEED_KMH;

const limiter = createFrameLimiter(TARGET_FPS);
const timer = new Timer();
timer.connect(document); // 탭 숨김 뒤 큰 delta 방지

// 테스트·조절용 상태 노출 (?debug=1 일 때만)
const state = {
  renderCount: 0, distanceM: 0, cameraZ: 0, drawCalls: 0, triangles: 0, spm: 0,
  /** @type {Array<[number, number, number]>} 왼발 [월드 z, 디딤 여부, 거리] 최근 기록 */
  footLog: [],
};
if (debug) window.__game = state;

renderer.setAnimationLoop((nowMs) => {
  if (!limiter.shouldRender(nowMs)) return; // 30fps 넘는 프레임은 건너뜀
  timer.update(nowMs);
  const dtSec = timer.getDelta();

  gait.update(speedKmh, dtSec);
  const distanceM = gait.state.distanceM;
  road.update(distanceM);
  runner.update(gait, RUNNER_LANE_X, dtSec);
  cameraRig.update(RUNNER_LANE_X, distanceM);

  renderer.render(scene, camera);
  state.renderCount++;
  state.distanceM = distanceM;
  state.cameraZ = camera.position.z;
  state.drawCalls = renderer.info.render.calls;
  state.triangles = renderer.info.render.triangles;
  state.spm = gait.state.spm;
  if (debug) {
    const inStance = gait.foot('left').inStance ? 1 : 0;
    state.footLog.push([runner.group.position.z + runner.leftFoot.position.z, inStance, distanceM]);
    if (state.footLog.length > 300) state.footLog.shift();
  }
});
