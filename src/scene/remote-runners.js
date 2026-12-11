// 친구 러너들: 내 러너와 같은 뼈대·자세 코드를 쓰되, 부위마다 InstancedMesh 하나로 모아 그린다
// → 친구가 몇 명이든 draw call은 6개. 누구인지는 등에 붙은 배번표(닉네임+번호)로 알아본다(ideas §12).
// 내 캐릭터를 가리는 친구(내 뒤 바로, 카메라와 나 사이)는 반투명 몸통 하나로만 그린다(+1 draw call, 있을 때만).
import * as THREE from 'three';
import { BIB, FRIENDS, PASS, RUNNER } from '../config.js';
import { createGait } from '../sim/gait.js';
import { createBibAtlas } from './bib.js';
import { buildRunnerRig, createRunnerGeometries, createRunnerPose } from './runner.js';

/**
 * 화면에 그릴 친구 한 명.
 * @typedef {{ id: string, nickname: string, bib?: string | number | null, color: number,
 *             distanceM: number, speedKmh: number, stale?: boolean, zone?: number | null }} FriendView
 */

/** 말풍선을 띄울 높이 (머리 조금 위) */
export const HEAD_Y = RUNNER.hipHeightM + RUNNER.bodyMidM + RUNNER.bodyRadiusM * 2 + 0.25;

/** @param {THREE.Scene} scene */
export function createRemoteRunners(scene) {
  const max = FRIENDS.maxVisible;
  const geo = createRunnerGeometries();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff }); // 색은 사람마다(instanceColor)
  const limbMat = new THREE.MeshLambertMaterial({ color: RUNNER.limbColor });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
  const atlas = createBibAtlas();
  const make = (g, mat, per) => {
    const m = new THREE.InstancedMesh(g, mat, max * per);
    m.count = 0;
    m.frustumCulled = false; // 여러 명이 흩어져 있어 묶음 경계 계산보다 그냥 그리는 게 싸다
    scene.add(m);
    return m;
  };
  const bodies = make(geo.body, bodyMat, 1);
  const bibs = make(geo.bib, atlas.material, 1);
  const feet = make(geo.foot, limbMat, 2);
  const uppers = make(geo.upperArm, limbMat, 2);
  const fores = make(geo.forearm, limbMat, 2);
  const shadows = make(geo.shadow, shadowMat, 1);
  shadows.renderOrder = 1;
  bodies.setColorAt(0, new THREE.Color()); // instanceColor 버퍼를 미리 만듦
  const ghostMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: FRIENDS.ghostOpacity, depthWrite: false });
  const ghosts = make(geo.body, ghostMat, 1);
  ghosts.renderOrder = 2; // 불투명한 것들을 다 그린 뒤에
  ghosts.setColorAt(0, new THREE.Color());
  const bibRows = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  bibs.geometry.setAttribute('bibRow', bibRows);

  // 자세 잡기용 빈 뼈대 하나를 돌려 쓴다
  const rig = buildRunnerRig(() => new THREE.Object3D());
  const color = new THREE.Color();
  const v = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const me = { x0: 0, x1: 0, y0: 0, y1: 0, depth: 0, visible: false };
  const rect = { x0: 0, x1: 0, y0: 0, y1: 0, depth: 0 };

  /** 러너 한 명이 화면(NDC)에서 차지하는 사각형과 카메라까지 거리 */
  function screenRect(camera, x, distanceM, out) {
    const z = -distanceM;
    out.depth = camPos.set(x, 0.75, z).distanceTo(camera.position);
    v.set(x, 0.05, z).project(camera);
    const yBottom = v.y;
    const xc = v.x;
    v.set(x, RUNNER.hipHeightM + RUNNER.bodyMidM + RUNNER.bodyRadiusM * 2 + 0.1, z).project(camera);
    const yTop = v.y;
    v.set(x + RUNNER.shoulderSpreadM + RUNNER.armThickM, 0.75, z).project(camera);
    const halfW = Math.abs(v.x - xc);
    out.x0 = xc - halfW; out.x1 = xc + halfW;
    out.y0 = Math.min(yBottom, yTop); out.y1 = Math.max(yBottom, yTop);
    return out;
  }

  /** @type {Map<string, { gait: ReturnType<typeof createGait>, pose: ReturnType<typeof createRunnerPose>, slot: number,
   *   gesture: { kind: 'fight' | 'clap', t: number } | null, head: { x: number, y: number, z: number } | null }>} */
  const people = new Map();
  const usedSlots = new Set();
  /** @type {Map<string, number>} 디버그: 친구 x 위치 강제 (?friendX=, 겹침 확인용) */
  const laneOverride = new Map();
  const laneX = (id, slot) => laneOverride.get(id) ?? FRIENDS.laneX[slot % FRIENDS.laneX.length];

  function personFor(f) {
    let p = people.get(f.id);
    if (!p) {
      let slot = 0;
      while (usedSlots.has(slot)) slot++;
      usedSlots.add(slot);
      p = { gait: createGait(FRIENDS.heightM), pose: createRunnerPose(), slot, gesture: null, head: null };
      people.set(f.id, p);
    }
    return p;
  }

  function removeMissing(friends) {
    for (const [id, p] of people) {
      if (!friends.some((f) => f.id === id)) {
        usedSlots.delete(p.slot);
        people.delete(id);
      }
    }
  }

  let visibleCount = 0;
  let ghostCount = 0;
  /** 테스트용: 목록 첫 친구의 왼발 (월드 z, 디딤 여부) */
  const probe = { id: '', z: 0, inStance: false };

  return {
    get visibleCount() { return visibleCount; },
    /** 희미하게 그린 친구 수 (테스트용) */
    get ghostCount() { return ghostCount; },
    probe,
    /** 친구 x 위치 (테스트용) */
    laneOf(id) { const p = people.get(id); return p ? laneX(id, p.slot) : null; },
    /** 지나칠 때 손동작 시작 @param {string} id @param {'fight' | 'clap'} kind */
    gesture(id, kind) { const p = people.get(id); if (p) p.gesture = { kind, t: 0 }; },
    gestureOf(id) { return people.get(id)?.gesture?.kind ?? null; },
    /** 말풍선 자리: 화면에 그린 친구의 머리 위 (안 보이면 null) */
    headOf(id) { return people.get(id)?.head ?? null; },
    /** 디버그 전용: 친구 x 위치 강제 */
    setLaneOverride(id, x) { laneOverride.set(id, x); },
    /**
     * 매 프레임 (카메라 위치를 정한 뒤에 부른다).
     * @param {FriendView[]} friends @param {number} myDistanceM @param {number} dtSec
     * @param {THREE.Camera} camera @param {number} myX @param {boolean} myVisible 내 캐릭터가 보이는가(내 눈 시점이면 false)
     */
    update(friends, myDistanceM, dtSec, camera, myX, myVisible) {
      removeMissing(friends);
      camera.updateMatrixWorld();
      me.visible = myVisible;
      if (myVisible) screenRect(camera, myX, myDistanceM, me);
      // 보이는 범위 안에서 나와 가까운 순으로 최대 max명
      const shown = friends
        .filter((f) => f.distanceM - myDistanceM < FRIENDS.aheadM && myDistanceM - f.distanceM < FRIENDS.behindM)
        .sort((a, b) => Math.abs(a.distanceM - myDistanceM) - Math.abs(b.distanceM - myDistanceM))
        .slice(0, max);

      let i = 0;
      let g = 0;
      for (const f of friends) {
        const p = personFor(f);
        p.gait.update(f.speedKmh, dtSec); // 안 보여도 걸음 박자는 계속 (다시 보일 때 끊기지 않게)
        if (p.gesture) { p.gesture.t += dtSec / PASS.gestureSec; if (p.gesture.t >= 1) p.gesture = null; }
        p.head = null;
        if (!shown.includes(f)) continue;

        const x = laneX(f.id, p.slot);
        p.head = { x, y: HEAD_Y, z: -f.distanceM };
        p.pose(rig, p.gait, x, f.distanceM, dtSec, p.gesture);
        rig.group.updateMatrixWorld(true);

        // 나를 가리거나 카메라에 붙어 있으면 반투명 몸통만
        screenRect(camera, x, f.distanceM, rect);
        const blocksMe = me.visible && rect.depth < me.depth
          && rect.x0 < me.x1 && rect.x1 > me.x0 && rect.y0 < me.y1 && rect.y1 > me.y0;
        if (blocksMe || rect.depth < FRIENDS.ghostNearM) {
          ghosts.setMatrixAt(g, rig.bodyPart.matrixWorld);
          ghosts.setColorAt(g, color.setHex(f.color));
          g++;
          continue;
        }

        bodies.setMatrixAt(i, rig.bodyPart.matrixWorld);
        bodies.setColorAt(i, color.setHex(f.color));
        const row = p.slot % BIB.atlasRows;
        atlas.set(row, { nickname: f.nickname, number: f.bib, stale: f.stale, zone: f.zone });
        bibs.setMatrixAt(i, rig.bib.matrixWorld);
        bibRows.setX(i, atlas.shaderRow(row));
        feet.setMatrixAt(i * 2, rig.leftFoot.matrixWorld);
        feet.setMatrixAt(i * 2 + 1, rig.rightFoot.matrixWorld);
        uppers.setMatrixAt(i * 2, rig.leftArm.upper.matrixWorld);
        uppers.setMatrixAt(i * 2 + 1, rig.rightArm.upper.matrixWorld);
        fores.setMatrixAt(i * 2, rig.leftArm.fore.matrixWorld);
        fores.setMatrixAt(i * 2 + 1, rig.rightArm.fore.matrixWorld);
        shadows.setMatrixAt(i, rig.shadow.matrixWorld);
        if (f === friends[0]) { // 목록 첫 친구 (순서 고정)
          probe.id = f.id;
          probe.z = rig.leftFoot.matrixWorld.elements[14];
          probe.inStance = p.gait.foot('left').inStance;
        }
        i++;
      }

      visibleCount = i + g;
      ghostCount = g;
      ghosts.count = g;
      ghosts.instanceMatrix.needsUpdate = true;
      if (ghosts.instanceColor) ghosts.instanceColor.needsUpdate = true;
      for (const m of [bodies, bibs, feet, uppers, fores, shadows]) {
        const per = m === feet || m === uppers || m === fores ? 2 : 1;
        m.count = i * per;
        m.instanceMatrix.needsUpdate = true;
      }
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      bibRows.needsUpdate = true;
    },
  };
}
