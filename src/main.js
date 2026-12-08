import { Timer } from 'three';
import { RUNNER_LANE_X, TARGET_FPS, TEMP_SPEED_KMH } from './config.js';
import { createCameraRig } from './scene/camera-rig.js';
import { createRenderer } from './scene/renderer.js';
import { createRoad } from './scene/road.js';
import { createFrameLimiter } from './sim/frame-limiter.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const { renderer, scene, camera } = createRenderer(canvas);
const road = createRoad(scene);
const cameraRig = createCameraRig(camera);

const limiter = createFrameLimiter(TARGET_FPS);
const timer = new Timer();
timer.connect(document); // 탭 숨김 뒤 큰 delta 방지

// 테스트·조절용 상태 노출 (?debug=1 일 때만)
const debug = new URLSearchParams(location.search).has('debug');
const state = { renderCount: 0, distanceM: 0, cameraZ: 0, drawCalls: 0, triangles: 0 };
if (debug) window.__game = state;

renderer.setAnimationLoop((nowMs) => {
  if (!limiter.shouldRender(nowMs)) return; // 30fps 넘는 프레임은 건너뜀
  timer.update(nowMs);
  const dtSec = timer.getDelta();

  state.distanceM += (TEMP_SPEED_KMH / 3.6) * dtSec;
  road.update(state.distanceM);
  cameraRig.update(RUNNER_LANE_X, state.distanceM);

  renderer.render(scene, camera);
  state.renderCount++;
  state.cameraZ = camera.position.z;
  state.drawCalls = renderer.info.render.calls;
  state.triangles = renderer.info.render.triangles;
});
