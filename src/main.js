import { Timer } from 'three';
import { TARGET_FPS } from './config.js';
import { createRenderer } from './scene/renderer.js';
import { createFrameLimiter } from './sim/frame-limiter.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const { renderer, scene, camera } = createRenderer(canvas);

const limiter = createFrameLimiter(TARGET_FPS);
const timer = new Timer();
timer.connect(document); // 탭 숨김 뒤 큰 delta 방지

// 테스트·조절용 상태 노출 (?debug=1 일 때만)
const debug = new URLSearchParams(location.search).has('debug');
const state = { renderCount: 0 };
if (debug) window.__game = state;

renderer.setAnimationLoop((nowMs) => {
  if (!limiter.shouldRender(nowMs)) return; // 30fps 넘는 프레임은 건너뜀
  timer.update(nowMs);
  renderer.render(scene, camera);
  state.renderCount++;
});
