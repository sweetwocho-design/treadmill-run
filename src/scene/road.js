import * as THREE from 'three';
import {
  DISTANCE_MARK_SPACING_M, GROUND, LAMP_SPACING_M, LAMP_X_M, LANE_DASH_LENGTH_M, LANE_DASH_SPACING_M,
  ROAD_WIDTH_M, SCENERY_AHEAD_M, SCENERY_BEHIND_M, SIDEWALK_WIDTH_M, TREE_SPACING_M, TREE_X_M,
} from '../config.js';
import { firstSlot, groundTextureOffset, slotCount } from '../sim/scenery.js';
import { asphaltTexture, grassTexture, sidewalkTexture } from './ground-textures.js';

const STRIP_LENGTH_M = SCENERY_BEHIND_M + SCENERY_AHEAD_M + 20;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _yAxis = new THREE.Vector3(0, 1, 0);

/**
 * 바닥에 눕힌 긴 띠(땅·길·인도·실선). 러너를 따라 z만 옮긴다.
 * 무늬(texture)가 있으면 칸 크기대로 반복하고, update 때 offset으로 무늬를 세상에 고정한다.
 * @param {{ texture?: THREE.Texture, tileWidthM?: number, tileM?: number }} [pattern]
 */
function strip(width, color, x, y, pattern = {}) {
  const geo = new THREE.PlaneGeometry(width, STRIP_LENGTH_M);
  geo.rotateX(-Math.PI / 2);
  const { texture, tileWidthM = width, tileM = 1 } = pattern;
  if (texture) texture.repeat.set(width / tileWidthM, STRIP_LENGTH_M / tileM);
  const mat = new THREE.MeshLambertMaterial(texture ? { map: texture } : { color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, 0);
  mesh.userData.tileM = texture ? tileM : 0;
  return mesh;
}

/**
 * 같은 간격으로 반복되는 물체 묶음. 칸 번호가 바뀔 때만 행렬을 다시 쓴다.
 * @param {THREE.BufferGeometry} geo
 * @param {THREE.Material} mat
 * @param {number} spacingM
 * @param {Array<{x: number, offsetM: number}>} rows 한 칸에 놓을 물체들(좌우 등)
 */
function repeated(geo, mat, spacingM, rows, jitter = null) {
  const perRow = slotCount(spacingM, SCENERY_BEHIND_M, SCENERY_AHEAD_M);
  const mesh = new THREE.InstancedMesh(geo, mat, perRow * rows.length);
  mesh.frustumCulled = false; // 늘 카메라 앞에 있으므로 경계 구 재계산 생략
  let lastFirst = NaN;

  return {
    mesh,
    update(distanceM) {
      const first = firstSlot(distanceM, spacingM, SCENERY_BEHIND_M);
      if (first === lastFirst) return;
      lastFirst = first;
      let i = 0;
      for (const row of rows) {
        for (let k = 0; k < perRow; k++) {
          const slot = first + k;
          const d = slot * spacingM + row.offsetM;
          _p.set(row.x, 0, -d);
          _q.identity(); // 공유 회전·크기 초기화: 다른 묶음(나무)의 무작위 회전이 남지 않게
          _s.set(1, 1, 1);
          if (jitter) jitter(slot, row, _p, _q, _s);
          _m.compose(_p, _q, _s);
          mesh.setMatrixAt(i++, _m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 칸 번호로 정해지는 0~1 난수(같은 나무는 늘 같은 모양). */
function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

/** 거리 표지 글씨("1.5km")를 그린 바닥 판. 한 번에 하나만 보이므로 1장을 재사용. */
function distanceMark() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(3, 1.5);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.position.y = 0.02;
  mesh.renderOrder = 1;
  let lastMark = NaN;

  return {
    mesh,
    update(distanceM) {
      const mark = Math.ceil((distanceM + 1) / DISTANCE_MARK_SPACING_M) * DISTANCE_MARK_SPACING_M;
      if (mark === lastMark) return;
      lastMark = mark;
      ctx.clearRect(0, 0, 256, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 84px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${(mark / 1000).toFixed(1)}km`, 128, 64);
      tex.needsUpdate = true;
      mesh.position.set(-ROAD_WIDTH_M / 4, 0.02, -mark); // 왼쪽 차선 바닥
    },
  };
}

/** 평평한 직선 길과 반복 풍경을 만든다. */
export function createRoad(scene) {
  const group = new THREE.Group();
  const sideX = ROAD_WIDTH_M / 2 + SIDEWALK_WIDTH_M / 2;
  const strips = [
    strip(220, 0x8cc56b, 0, -0.02, { texture: grassTexture(0x8cc56b), tileWidthM: GROUND.grassTileM, tileM: GROUND.grassTileM }),
    strip(ROAD_WIDTH_M, 0x55595e, 0, 0, { texture: asphaltTexture(0x55595e), tileM: GROUND.asphaltTileM }),
    // 인도 두 쪽은 무늬를 같이 써도 됨(offset이 같으므로)
    ...(() => {
      const tex = sidewalkTexture(0xd8cfc0);
      const p = { texture: tex, tileWidthM: GROUND.sidewalkTileM, tileM: GROUND.sidewalkTileM };
      return [strip(SIDEWALK_WIDTH_M, 0xd8cfc0, -sideX, 0.005, p), strip(SIDEWALK_WIDTH_M, 0xd8cfc0, sideX, 0.005, p)];
    })(),
    strip(0.15, 0xffffff, -ROAD_WIDTH_M / 2 + 0.2, 0.01), // 가장자리 실선
    strip(0.15, 0xffffff, ROAD_WIDTH_M / 2 - 0.2, 0.01),
  ];
  group.add(...strips);

  // 차선 점선 (가운데, 3m 칠 + 5m 빈칸)
  const dashGeo = new THREE.PlaneGeometry(0.15, LANE_DASH_LENGTH_M);
  dashGeo.rotateX(-Math.PI / 2);
  dashGeo.translate(0, 0.01, -LANE_DASH_LENGTH_M / 2);
  const dashes = repeated(dashGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), LANE_DASH_SPACING_M, [{ x: 0, offsetM: 0 }]);

  // 가로수: 줄기 + 각진 잎 (나무마다 크기·회전 조금씩 다르게)
  const treeRows = [{ x: -TREE_X_M, offsetM: 0 }, { x: TREE_X_M, offsetM: TREE_SPACING_M / 2 }];
  const treeJitter = (slot, row, p, q, s) => {
    const r = hash(slot * 2 + (row.x > 0 ? 1 : 0));
    q.setFromAxisAngle(_yAxis, r * Math.PI * 2);
    s.setScalar(0.85 + r * 0.35);
  };
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 2.0, 5);
  trunkGeo.translate(0, 1.0, 0);
  const trunks = repeated(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x8b5a3c }), TREE_SPACING_M, treeRows, treeJitter);
  const crownGeo = new THREE.IcosahedronGeometry(1.3, 0);
  crownGeo.translate(0, 2.8, 0);
  const crowns = repeated(crownGeo, new THREE.MeshLambertMaterial({ color: 0x4f9d4a, flatShading: true }), TREE_SPACING_M, treeRows, treeJitter);

  // 가로등: 기둥 + 길 쪽으로 뻗은 머리 (양쪽 엇갈림)
  const lampRows = [{ x: -LAMP_X_M, offsetM: 0 }, { x: LAMP_X_M, offsetM: LAMP_SPACING_M / 2 }];
  const lampFace = (slot, row, p, q, s) => {
    q.setFromAxisAngle(_yAxis, row.x > 0 ? Math.PI : 0);
    s.setScalar(1);
  };
  const poleGeo = new THREE.BoxGeometry(0.14, 5.5, 0.14);
  poleGeo.translate(0, 2.75, 0);
  const poles = repeated(poleGeo, new THREE.MeshLambertMaterial({ color: 0x6d7378 }), LAMP_SPACING_M, lampRows, lampFace);
  const headGeo = new THREE.BoxGeometry(1.2, 0.18, 0.35);
  headGeo.translate(0.5, 5.5, 0);
  const heads = repeated(headGeo, new THREE.MeshLambertMaterial({ color: 0xf2f0e6 }), LAMP_SPACING_M, lampRows, lampFace);

  const mark = distanceMark();
  const parts = [dashes, trunks, crowns, poles, heads, mark];
  group.add(...parts.map((p) => p.mesh));
  scene.add(group);

  return {
    /** 디버그: 점선 묶음에서 회전이 가장 큰 인스턴스의 회전량(사원수 xyz 크기) */
    dashRotation() {
      let worst = 0;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const v = new THREE.Vector3();
      for (let i = 0; i < dashes.mesh.count; i++) {
        dashes.mesh.getMatrixAt(i, m);
        m.decompose(v, q, v);
        worst = Math.max(worst, Math.hypot(q.x, q.y, q.z));
      }
      return worst;
    },
    /** @param {number} distanceM 러너가 달린 거리 */
    update(distanceM) {
      for (const s of strips) {
        s.position.z = -distanceM - (SCENERY_AHEAD_M - SCENERY_BEHIND_M) / 2;
        if (s.userData.tileM) s.material.map.offset.y = groundTextureOffset(s.position.z, s.userData.tileM);
      }
      for (const p of parts) p.update(distanceM);
    },
  };
}
