// 캐릭터 미리보기 (2026-12-11 사용자 요청: 게임에 넣기 전에 뛰는 모습을 먼저 보고 정하기).
// 게임과 같은 코드(걸음 모델 + model-avatar)로 제자리에서 뜀 → 여기서 본 모습이 게임에서도 그대로 나옴.
import * as THREE from 'three';
import { MAX_PIXEL_RATIO } from './config.js';
import { createModelAvatar } from './scene/model-avatar.js';
import { avatarModelLabel, avatarModels } from './scene/avatar-models.js';
import { createGait } from './sim/gait.js';

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

// ── 장면: 하늘·바닥(트레드밀처럼 흘러가는 줄)·빛. 30fps
const canvas = /** @type {HTMLCanvasElement} */ ($('view'));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ec9e8);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f4e, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(-3, 6, 2);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4d535c }));
scene.add(ground);
const stripes = new THREE.Group(); // 흘러가는 흰 줄 = 달리는 느낌
const stripeGeo = new THREE.PlaneGeometry(1.4, 0.06).rotateX(-Math.PI / 2);
const stripeMat = new THREE.MeshBasicMaterial({ color: 0xdfe5ea });
for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(stripeGeo, stripeMat); m.position.set(0, 0.005, -6 + i); stripes.add(m); }
scene.add(stripes);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ── 캐릭터 (게임과 같은 코드)
const avatar = createModelAvatar(scene, avatarModels[0]);
avatar.setBib({ nickname: '나' });
const gait = createGait(1.7);

// ── 카메라: 뒤·옆·앞 + 손가락으로 끌어 돌리기
let yaw = 0; // 0 = 뒤에서 (앞이 -z)
let spin = false;
const CAMS = { back: 0, side: Math.PI / 2, front: Math.PI };
const camButtons = document.querySelectorAll('#cams [data-cam]');
for (const b of camButtons) {
  b.addEventListener('click', () => {
    const k = /** @type {HTMLElement} */ (b).dataset.cam;
    spin = k === 'spin';
    if (!spin) yaw = CAMS[k];
    for (const o of camButtons) o.setAttribute('aria-pressed', String(o === b));
  });
}
let dragX = null;
canvas.addEventListener('pointerdown', (e) => { dragX = e.clientX; spin = false; });
addEventListener('pointerup', () => { dragX = null; });
addEventListener('pointermove', (e) => {
  if (dragX === null) return;
  yaw -= (e.clientX - dragX) * 0.01;
  dragX = e.clientX;
  for (const o of camButtons) o.setAttribute('aria-pressed', 'false');
});

// ── 속도
const speed = /** @type {HTMLInputElement} */ ($('speed'));
const showSpeed = () => {
  const v = Number(speed.value);
  const w = gait.state.weights;
  const kind = v === 0 ? '서기' : w.run > 0.5 ? '달리기' : w.brisk > 0.5 ? '빠른 걸음' : '걷기';
  $('speed-out').textContent = `${v}km/h`;
  $('hint').textContent = `${kind} · 화면을 좌우로 끌면 돌아가요`;
};
speed.addEventListener('input', showSpeed);

// ── 캐릭터 바꾸기
const MODELS = avatarModels;
const showModel = () => {
  const n = avatar.modelName;
  $('model-name').textContent = `${MODELS.indexOf(n) + 1}/${MODELS.length} ${avatarModelLabel(n)}`;
};
$('model-next').addEventListener('click', () => {
  const i = MODELS.indexOf(avatar.modelName);
  avatar.setModel(MODELS[(i + 1) % MODELS.length]);
  showModel();
});
showModel();

// ── 그리기 (30fps)
const FRAME_MS = 1000 / 30;
let last = 0;
renderer.setAnimationLoop((now) => {
  if (now - last < FRAME_MS - 2) return;
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  const kmh = Number(speed.value);
  gait.update(kmh, dt);
  avatar.setVisible(true);
  avatar.update(gait, 0, 0, dt, null); // 제자리 (트레드밀)
  // 바닥 줄이 뒤로 흘러감
  for (const m of stripes.children) { m.position.z += (kmh / 3.6) * dt; if (m.position.z > 6) m.position.z -= 12; }
  if (spin) yaw += dt * 0.6;
  const r = 6;
  camera.position.set(Math.sin(yaw) * r, 1.2, Math.cos(yaw) * r);
  camera.lookAt(0, 0.3, 0); // 캐릭터가 화면 위쪽에 오게 (아래는 조절판)
  renderer.render(scene, camera);
  showSpeed();
});
// 디버그·검사용
window.__preview = { scene, get model() { return avatar.modelName; }, get ready() { return avatar.ready; }, get spm() { return gait.state.spm; } };
