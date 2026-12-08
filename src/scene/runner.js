import * as THREE from 'three';
import { ELBOW_BEND_DEG, RUNNER } from '../config.js';
import { bodyMotion } from '../sim/motion.js';

const DEG = Math.PI / 180;

function mix(w, values) {
  return w.walk * values.walk + w.brisk * values.brisk + w.run * values.run;
}

/** 어깨에 매달린 팔 (위팔 + 아래팔, 팔꿈치 관절). */
function createArm(material, side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * RUNNER.shoulderSpreadM, RUNNER.shoulderHeightM, 0);
  const t = RUNNER.armThickM;

  const upperGeo = new THREE.BoxGeometry(t, RUNNER.upperArmM, t);
  upperGeo.translate(0, -RUNNER.upperArmM / 2, 0);
  shoulder.add(new THREE.Mesh(upperGeo, material));

  const elbow = new THREE.Group();
  elbow.position.y = -RUNNER.upperArmM;
  const foreGeo = new THREE.BoxGeometry(t, RUNNER.forearmM, t);
  foreGeo.translate(0, -RUNNER.forearmM / 2, 0);
  elbow.add(new THREE.Mesh(foreGeo, material));
  shoulder.add(elbow);

  return { shoulder, elbow };
}

/**
 * 캡슐 몸통 + 떠 있는 블록 발 2 + 블록 팔 2 + 가짜 그림자.
 * 걸음 모델(gait)의 발 위치를 그대로 그려서 디딘 발이 땅에 고정된다. 앞쪽 = -z.
 */
export function createRunner(scene) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: RUNNER.bodyColor });
  const limbMat = new THREE.MeshLambertMaterial({ color: RUNNER.limbColor });

  const bodyGeo = new THREE.CapsuleGeometry(RUNNER.bodyRadiusM, RUNNER.bodyMidM, 4, 10);
  bodyGeo.translate(0, RUNNER.bodyMidM / 2 + RUNNER.bodyRadiusM, 0);
  const body = new THREE.Group(); // 몸통·팔이 함께 기울도록 (T7 숙임용)
  body.position.y = RUNNER.hipHeightM;
  body.add(new THREE.Mesh(bodyGeo, bodyMat));
  group.add(body);

  const footGeo = new THREE.BoxGeometry(...RUNNER.footSize);
  footGeo.translate(0, RUNNER.footSize[1] / 2, 0);
  const leftFoot = new THREE.Mesh(footGeo, limbMat);
  const rightFoot = new THREE.Mesh(footGeo, limbMat);
  leftFoot.position.x = -RUNNER.footSpreadM;
  rightFoot.position.x = RUNNER.footSpreadM;
  group.add(leftFoot, rightFoot);

  const leftArm = createArm(limbMat, -1);
  const rightArm = createArm(limbMat, 1);
  leftArm.shoulder.position.y -= RUNNER.hipHeightM; // body 그룹 안 좌표로
  rightArm.shoulder.position.y -= RUNNER.hipHeightM;
  body.add(leftArm.shoulder, rightArm.shoulder);

  const shadowGeo = new THREE.CircleGeometry(0.42, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadow.position.y = 0.015;
  shadow.renderOrder = 1;
  group.add(shadow);

  scene.add(group);
  let moveBlend = 0; // 0 = 선 자세, 1 = 걸음 동작
  const motion = { bounceAmpM: 0, bounceM: 0, leanDeg: 0, armSwingDeg: 0 };

  return {
    group,
    body,
    leftFoot,
    rightFoot,
    /**
     * @param {ReturnType<import('../sim/gait.js').createGait>} gait
     * @param {number} x 차선 위치
     * @param {number} distanceM 기록상 달린 거리 (몸 위치)
     * @param {number} dtSec
     */
    update(gait, x, distanceM, dtSec) {
      const s = gait.state;
      const moving = s.speedKmh > 0 ? 1 : 0;
      const k = Math.min(1, dtSec / RUNNER.stopBlendSec);
      moveBlend += Math.sign(moving - moveBlend) * Math.min(Math.abs(moving - moveBlend), k);

      group.position.set(x, 0, -distanceM);

      const l = gait.foot('left');
      leftFoot.position.z = -l.forwardM * moveBlend;
      leftFoot.position.y = l.liftM * moveBlend;
      const r = gait.foot('right');
      rightFoot.position.z = -r.forwardM * moveBlend;
      rightFoot.position.y = r.liftM * moveBlend;

      // 몸 반동·앞숙임 (착지 때 가장 낮음). 발은 그대로 → 박자·디딤은 걸음 모델이 정함
      bodyMotion(s.speedKmh, s.weights, (s.cycles * 2) % 1, undefined, motion);
      body.position.y = RUNNER.hipHeightM + motion.bounceM * moveBlend;
      body.rotation.x = -motion.leanDeg * DEG * moveBlend; // -x 회전 = 앞(-z)으로 숙임

      // 팔은 반대쪽 발과 같은 박자: 왼발이 앞일 때 왼팔은 뒤
      const swing = Math.cos(2 * Math.PI * s.phase) * motion.armSwingDeg * DEG * moveBlend;
      leftArm.shoulder.rotation.x = -swing; // +x 회전 = 팔이 앞으로 (앞 = -z)
      rightArm.shoulder.rotation.x = swing;
      const bend = mix(s.weights, ELBOW_BEND_DEG) * DEG * moveBlend;
      leftArm.elbow.rotation.x = bend;
      rightArm.elbow.rotation.x = bend;
    },
  };
}
