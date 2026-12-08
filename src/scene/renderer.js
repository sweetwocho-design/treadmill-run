import * as THREE from 'three';
import {
  CAMERA_FOV_BASE_DEG, CAMERA_NEAR_M, FOG_NEAR_M, MAX_PIXEL_RATIO, SKY_COLOR, VIEW_DISTANCE_M,
} from '../config.js';

/**
 * 저전력 렌더러·장면·카메라를 만든다. 그림자 없음, 안티에일리어싱 없음, 픽셀 비율 상한.
 * @param {HTMLCanvasElement} canvas
 */
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR_M, VIEW_DISTANCE_M);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f4e, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-20, 40, -10);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV_BASE_DEG, 1, CAMERA_NEAR_M, VIEW_DISTANCE_M + 10);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return { renderer, scene, camera };
}
