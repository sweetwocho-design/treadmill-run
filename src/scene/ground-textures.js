// 바닥 무늬(아스팔트 결·보도블록·잔디 깎은 줄). 파일 없이 캔버스로 한 번만 그린다.
// 가까운 바닥에 지나가는 무늬가 있어야 느린 속도에서도 "앞으로 나아가는" 느낌이 난다(SPEC T2 속도감).
import * as THREE from 'three';
import { GROUND } from '../config.js';

/** 같은 그림이 나오도록 고정 씨앗 난수 */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = GROUND.anisotropy; // 비스듬히 보이는 바닥이 뭉개지지 않게 (기기 한도에서 잘림)
  return tex;
}

const shade = (hex, k) => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
};

/** 아스팔트: 잔 알갱이 + 군데군데 메운 자국. 한 칸 = 길 폭 × GROUND.asphaltTileM */
export function asphaltTexture(base) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const rnd = seeded(7);
    ctx.fillStyle = shade(base, 1);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { // 메운 자국(조금 어두운 얼룩)
      ctx.fillStyle = shade(base, 0.86);
      ctx.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 30, 4 + rnd() * 10);
    }
    for (let i = 0; i < 1400; i++) { // 알갱이
      ctx.fillStyle = shade(base, rnd() < 0.5 ? 0.78 : 1.25);
      ctx.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1);
    }
  });
}

/** 보도블록: 0.5m 정사각 블록 2×2, 이음줄 + 블록마다 약간 다른 색. 한 칸 = 1m × 1m */
export function sidewalkTexture(base) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const rnd = seeded(11);
    const n = 2;
    const size = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = shade(base, 0.92 + rnd() * 0.12);
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
    ctx.fillStyle = shade(base, 0.62); // 이음줄
    for (let i = 0; i <= n; i++) {
      ctx.fillRect(i * size - 2, 0, 4, h);
      ctx.fillRect(0, i * size - 2, w, 4);
    }
  });
}

/** 잔디: 깎은 줄무늬(밝은 줄·어두운 줄 각 2m) + 풀 결. 한 칸 = 4m × 4m */
export function grassTexture(base) {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const rnd = seeded(23);
    ctx.fillStyle = shade(base, 1.06);
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = shade(base, 0.9);
    ctx.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = shade(base, 0.8 + rnd() * 0.35);
      ctx.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 2);
    }
  });
}
