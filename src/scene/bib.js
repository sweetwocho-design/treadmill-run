// 배번표: 캔버스에 그린 그림을 캡슐 등의 곡면에 붙인다. 내 러너는 한 장, 친구들은 여러 장을 한 그림(아틀라스)에 모아 쓴다.
import * as THREE from 'three';
import { BIB, HEART, RUNNER } from '../config.js';

/** 캡슐 등을 감싸는 곡면 조각. 뒤(+z)를 향하고, 뒤에서 볼 때 u가 왼쪽→오른쪽 */
export function createBibGeometry() {
  const r = RUNNER.bodyRadiusM + 0.004; // 몸에 거의 붙게
  const theta = BIB.widthM / r;
  const g = new THREE.CylinderGeometry(r, r, BIB.heightM, 8, 1, true, -theta / 2, theta);
  g.translate(0, BIB.centerYM, 0);
  return g;
}

/** 글자가 칸에 들어가도록 글씨 크기를 줄여 가며 맞춘다 */
function fitFont(ctx, text, maxW, startPx, minPx, weight = 900) {
  let px = startPx;
  for (; px > minPx; px -= 2) {
    ctx.font = `${weight} ${px}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    if (ctx.measureText(text).width <= maxW) break;
  }
  return px;
}

/**
 * 배번표 한 장을 (x, y) 칸에 그린다.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ nickname: string, number?: string | number | null, stale?: boolean, zone?: number | null }} bib
 *   zone: 친구 심박 단계 → 배번표 테두리를 단계 색으로 (B4)
 */
export function drawBib(ctx, x, y, bib) {
  const w = BIB.texW;
  const h = BIB.texH;
  ctx.save();
  ctx.translate(x, y);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = BIB.paper;
  ctx.fillRect(0, 0, w, h);
  // 옷핀 구멍 4개 (배번표 느낌)
  ctx.fillStyle = '#c9ced8';
  for (const [px, py] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (Number.isInteger(bib.zone) && !bib.stale) {
    // 테두리 전체를 단계 색으로 (점은 멀리서 안 보이고 글자를 가림). 안쪽에 얇은 어두운 선 → 흰 종이 위 노랑도 보이게
    const t = BIB.zoneFramePx;
    ctx.fillStyle = HEART.zoneColors[/** @type {number} */ (bib.zone)];
    ctx.fillRect(0, 0, w, t); ctx.fillRect(0, h - t, w, t); ctx.fillRect(0, 0, t, h); ctx.fillRect(w - t, 0, t, h);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(t, t, w - 2 * t, h - 2 * t);
  }
  ctx.fillStyle = bib.stale ? BIB.staleInk : BIB.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const name = bib.nickname || '러너';
  const hasNumber = bib.number !== undefined && bib.number !== null && String(bib.number) !== '';
  if (hasNumber) {
    fitFont(ctx, name, w - 36, 66, 22);
    ctx.fillText(name, w / 2, h * 0.32);
    fitFont(ctx, String(bib.number), w - 36, 84, 24);
    ctx.fillText(String(bib.number), w / 2, h * 0.7);
  } else {
    fitFont(ctx, name, w - 32, 120, 24);
    ctx.fillText(name, w / 2, h * 0.52);
  }
  ctx.restore();
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false; // 작게 보일 때 흐려지지 않게 + 메모리 절약
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** 내 러너 배번표 (한 장) */
export function createSingleBib() {
  const canvas = makeCanvas(BIB.texW, BIB.texH);
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const texture = makeTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture });
  let key = '';
  return {
    material,
    /** @param {{ nickname: string, number?: string | number | null }} bib */
    set(bib) {
      const next = `${bib.nickname}|${bib.number ?? ''}`;
      if (next === key) return;
      key = next;
      drawBib(ctx, 0, 0, bib);
      texture.needsUpdate = true;
    },
  };
}

/**
 * 친구 배번표 모음: 세로로 칸을 쌓은 그림 한 장 + 칸 번호를 고르는 InstancedMesh용 재질.
 * 인스턴스마다 'bibRow' 속성으로 어느 칸을 쓸지 정한다.
 */
export function createBibAtlas() {
  const rows = BIB.atlasRows;
  const canvas = makeCanvas(BIB.texW, BIB.texH * rows);
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const texture = makeTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bibRow;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = (vMapUv.y + bibRow) / ${rows.toFixed(1)};`);
  };
  material.customProgramCacheKey = () => 'bib-atlas';
  const keys = new Array(rows).fill('');
  return {
    material,
    rows,
    /** 칸 row의 셰이더 값 (그림이 위아래 뒤집혀 올라가므로 아래부터 센다) */
    shaderRow(row) { return rows - 1 - row; },
    /** @param {number} row @param {{ nickname: string, number?: string | number | null, stale?: boolean, zone?: number | null }} bib */
    set(row, bib) {
      const next = `${bib.nickname}|${bib.number ?? ''}|${bib.stale ? 1 : 0}|${bib.zone ?? ''}`; // 단계는 5초 넘게 유지돼야 바뀌어 다시 그리는 일 적음
      if (keys[row] === next) return;
      keys[row] = next;
      drawBib(ctx, 0, row * BIB.texH, bib);
      texture.needsUpdate = true;
    },
  };
}
