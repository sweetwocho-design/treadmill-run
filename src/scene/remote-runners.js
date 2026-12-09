// 친구 러너들: 내 러너와 같은 뼈대·자세 코드를 쓰되, 부위마다 InstancedMesh 하나로 모아 그린다
// → 친구가 몇 명이든 draw call은 5개. 닉네임은 3D 글자 대신 HTML로 띄운다(큰 글씨·선명, draw call 0).
import * as THREE from 'three';
import { FRIENDS, RUNNER } from '../config.js';
import { createGait } from '../sim/gait.js';
import { buildRunnerRig, createRunnerGeometries, createRunnerPose } from './runner.js';

/**
 * 화면에 그릴 친구 한 명.
 * @typedef {{ id: string, nickname: string, color: number, distanceM: number, speedKmh: number, stale?: boolean }} FriendView
 */

/**
 * @param {THREE.Scene} scene @param {THREE.Camera} camera
 * @param {HTMLElement} labelLayer 닉네임을 띄울 상자
 */
export function createRemoteRunners(scene, camera, labelLayer) {
  const max = FRIENDS.maxVisible;
  const geo = createRunnerGeometries();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff }); // 색은 사람마다(instanceColor)
  const limbMat = new THREE.MeshLambertMaterial({ color: RUNNER.limbColor });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
  const make = (g, mat, per) => {
    const m = new THREE.InstancedMesh(g, mat, max * per);
    m.count = 0;
    m.frustumCulled = false; // 여러 명이 흩어져 있어 묶음 경계 계산보다 그냥 그리는 게 싸다
    scene.add(m);
    return m;
  };
  const bodies = make(geo.body, bodyMat, 1);
  const feet = make(geo.foot, limbMat, 2);
  const uppers = make(geo.upperArm, limbMat, 2);
  const fores = make(geo.forearm, limbMat, 2);
  const shadows = make(geo.shadow, shadowMat, 1);
  shadows.renderOrder = 1;
  bodies.setColorAt(0, new THREE.Color()); // instanceColor 버퍼를 미리 만듦

  // 자세 잡기용 빈 뼈대 하나를 돌려 쓴다
  const rig = buildRunnerRig(() => new THREE.Object3D());
  const color = new THREE.Color();
  const v = new THREE.Vector3();

  /** @type {Map<string, { gait: ReturnType<typeof createGait>, pose: ReturnType<typeof createRunnerPose>, slot: number, label: HTMLElement }>} */
  const people = new Map();
  const usedSlots = new Set();

  function personFor(f) {
    let p = people.get(f.id);
    if (!p) {
      let slot = 0;
      while (usedSlots.has(slot)) slot++;
      usedSlots.add(slot);
      const label = document.createElement('div');
      label.className = 'friend-label';
      labelLayer.appendChild(label);
      p = { gait: createGait(FRIENDS.heightM), pose: createRunnerPose(), slot, label };
      people.set(f.id, p);
    }
    const text = f.stale ? `${f.nickname} (연결 끊김)` : f.nickname;
    if (p.label.textContent !== text) p.label.textContent = text;
    return p;
  }

  function removeMissing(friends) {
    for (const [id, p] of people) {
      if (!friends.some((f) => f.id === id)) {
        p.label.remove();
        usedSlots.delete(p.slot);
        people.delete(id);
      }
    }
  }

  let visibleCount = 0;
  /** 테스트용: 목록 첫 친구의 왼발 (월드 z, 디딤 여부) */
  const probe = { id: '', z: 0, inStance: false };

  return {
    get visibleCount() { return visibleCount; },
    probe,
    /** 친구 x 위치 (테스트용) */
    laneOf(id) { const p = people.get(id); return p ? FRIENDS.laneX[p.slot % FRIENDS.laneX.length] : null; },
    /**
     * 매 프레임. @param {FriendView[]} friends @param {number} myDistanceM @param {number} dtSec
     * @param {number} viewW @param {number} viewH 화면 크기(px, 닉네임 위치 계산)
     */
    update(friends, myDistanceM, dtSec, viewW, viewH) {
      removeMissing(friends);
      // 보이는 범위 안에서 나와 가까운 순으로 최대 max명
      const shown = friends
        .filter((f) => f.distanceM - myDistanceM < FRIENDS.aheadM && myDistanceM - f.distanceM < FRIENDS.behindM)
        .sort((a, b) => Math.abs(a.distanceM - myDistanceM) - Math.abs(b.distanceM - myDistanceM))
        .slice(0, max);
      const shownIds = new Set(shown.map((f) => f.id));

      let i = 0;
      for (const f of friends) {
        const p = personFor(f);
        p.gait.update(f.speedKmh, dtSec); // 안 보여도 걸음 박자는 계속 (다시 보일 때 끊기지 않게)
        if (!shownIds.has(f.id)) { p.label.hidden = true; continue; }

        const x = FRIENDS.laneX[p.slot % FRIENDS.laneX.length];
        p.pose(rig, p.gait, x, f.distanceM, dtSec);
        rig.group.updateMatrixWorld(true);
        bodies.setMatrixAt(i, rig.bodyPart.matrixWorld);
        bodies.setColorAt(i, color.setHex(f.color));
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

        // 닉네임: 머리 위 지점을 화면 좌표로
        v.set(x, RUNNER.hipHeightM + RUNNER.bodyMidM + RUNNER.bodyRadiusM * 2 + 0.25, -f.distanceM).project(camera);
        if (v.z > 1 || v.z < -1) {
          p.label.hidden = true;
        } else {
          p.label.hidden = false;
          p.label.style.transform = `translate(${((v.x + 1) / 2) * viewW}px, ${((1 - v.y) / 2) * viewH}px) translate(-50%, -100%)`;
        }
        i++;
      }

      visibleCount = i;
      for (const m of [bodies, feet, uppers, fores, shadows]) {
        const per = m === bodies || m === shadows ? 1 : 2;
        m.count = i * per;
        m.instanceMatrix.needsUpdate = true;
      }
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    },
  };
}
