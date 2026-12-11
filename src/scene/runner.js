import * as THREE from 'three';
import { ELBOW_BEND_DEG, RUNNER, PASS } from '../config.js';
import { bodyMotion } from '../sim/motion.js';
import { createBibGeometry, createSingleBib } from './bib.js';

const DEG = Math.PI / 180;

function mix(w, values) {
  return w.walk * values.walk + w.brisk * values.brisk + w.run * values.run;
}

/** 러너 부위 모양. 내 러너와 친구 러너(InstancedMesh)가 같은 모양을 쓴다. */
export function createRunnerGeometries() {
  const t = RUNNER.armThickM;
  const body = new THREE.CapsuleGeometry(RUNNER.bodyRadiusM, RUNNER.bodyMidM, 4, 10);
  body.translate(0, RUNNER.bodyMidM / 2 + RUNNER.bodyRadiusM, 0);
  const foot = new THREE.BoxGeometry(...RUNNER.footSize);
  foot.translate(0, RUNNER.footSize[1] / 2, 0);
  const upperArm = new THREE.BoxGeometry(t, RUNNER.upperArmM, t);
  upperArm.translate(0, -RUNNER.upperArmM / 2, 0);
  const forearm = new THREE.BoxGeometry(t, RUNNER.forearmM, t);
  forearm.translate(0, -RUNNER.forearmM / 2, 0);
  const shadow = new THREE.CircleGeometry(0.42, 16);
  shadow.rotateX(-Math.PI / 2);
  return { body, foot, upperArm, forearm, shadow, bib: createBibGeometry() };
}

/**
 * 러너 뼈대(관절 그룹). 부위 자리에 make(kind)가 돌려준 것을 붙인다:
 * 내 러너는 진짜 Mesh, 친구 러너는 빈 Object3D(위치만 읽어 InstancedMesh에 옮김).
 * @param {(kind: 'body'|'bib'|'foot'|'upperArm'|'forearm'|'shadow') => THREE.Object3D} make
 */
export function buildRunnerRig(make) {
  const group = new THREE.Group();
  const body = new THREE.Group(); // 몸통·팔이 함께 기울도록
  body.position.y = RUNNER.hipHeightM;
  const bodyPart = make('body');
  body.add(bodyPart);
  const bib = make('bib'); // 등에 붙은 배번표: 몸과 함께 출렁이고 숙여짐
  body.add(bib);
  group.add(body);

  const leftFoot = make('foot');
  const rightFoot = make('foot');
  leftFoot.position.x = -RUNNER.footSpreadM;
  rightFoot.position.x = RUNNER.footSpreadM;
  group.add(leftFoot, rightFoot);

  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * RUNNER.shoulderSpreadM, RUNNER.shoulderHeightM - RUNNER.hipHeightM, 0);
    const upper = make('upperArm');
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -RUNNER.upperArmM;
    const fore = make('forearm');
    elbow.add(fore);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow, upper, fore };
  };
  const leftArm = arm(-1);
  const rightArm = arm(1);

  const shadow = make('shadow');
  shadow.position.y = 0.015;
  group.add(shadow);

  return { group, body, bodyPart, bib, leftFoot, rightFoot, leftArm, rightArm, shadow };
}

/**
 * 손동작(지나칠 때 응원)을 달리기 팔 동작 위에 덮어씌운다.
 * fight = 오른팔을 위로 번쩍 들고 두 번 흔듦, clap = 두 팔을 머리 위로 올려 손뼉 세 번 (뒤에서 보는 시점에서도 보이게).
 * @param {ReturnType<typeof buildRunnerRig>} rig @param {{ kind: 'fight' | 'clap', t: number } | null} g t: 0→1 진행
 */
function applyGesture(rig, g) {
  if (!g) return;
  // 처음 0.2 동안 올리고, 마지막 0.25 동안 내림
  const w = Math.min(1, g.t / 0.2, (1 - g.t) / 0.25);
  const lerp = (a, b) => a + (b - a) * w;
  const L = rig.leftArm;
  const R = rig.rightArm;
  if (g.kind === 'fight') {
    const pump = Math.sin(g.t * Math.PI * 4) * 0.22;
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, 2.75 + pump);
    R.shoulder.rotation.z = lerp(0, 0.2);
    R.elbow.rotation.x = lerp(R.elbow.rotation.x, 1.2);
  } else {
    const meet = 0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * g.t); // 1일 때 손이 만남
    const inward = 0.62 * (0.45 + 0.55 * meet);
    L.shoulder.rotation.x = lerp(L.shoulder.rotation.x, 2.95);
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, 2.95);
    L.shoulder.rotation.z = lerp(0, inward);
    R.shoulder.rotation.z = lerp(0, -inward);
    L.elbow.rotation.x = lerp(L.elbow.rotation.x, 0.1);
    R.elbow.rotation.x = lerp(R.elbow.rotation.x, 0.1);
  }
}

/**
 * 걸음 모델 값으로 뼈대 자세를 잡는다. 러너마다 하나씩(멈춤 섞기 상태를 가짐).
 * 걸음 모델(gait)의 발 위치를 그대로 그려서 디딘 발이 땅에 고정된다. 앞쪽 = -z.
 */
export function createRunnerPose() {
  let moveBlend = 0; // 0 = 선 자세, 1 = 걸음 동작
  const motion = { bounceAmpM: 0, bounceM: 0, leanDeg: 0, armSwingDeg: 0 };
  /**
   * @param {ReturnType<typeof buildRunnerRig>} rig
   * @param {ReturnType<import('../sim/gait.js').createGait>} gait
   * @param {number} x 차선 위치 @param {number} distanceM 몸 위치 @param {number} dtSec
   * @param {{ kind: 'fight' | 'clap', t: number } | null} [gesture] 지나칠 때 손동작
   */
  return function pose(rig, gait, x, distanceM, dtSec, gesture = null) {
    const s = gait.state;
    const moving = s.speedKmh > 0 ? 1 : 0;
    const k = Math.min(1, dtSec / RUNNER.stopBlendSec);
    moveBlend += Math.sign(moving - moveBlend) * Math.min(Math.abs(moving - moveBlend), k);

    rig.group.position.set(x, 0, -distanceM);

    const l = gait.foot('left');
    rig.leftFoot.position.z = -l.forwardM * moveBlend;
    rig.leftFoot.position.y = l.liftM * moveBlend;
    const r = gait.foot('right');
    rig.rightFoot.position.z = -r.forwardM * moveBlend;
    rig.rightFoot.position.y = r.liftM * moveBlend;

    // 몸 반동·앞숙임 (착지 때 가장 낮음). 발은 그대로 → 박자·디딤은 걸음 모델이 정함
    bodyMotion(s.speedKmh, s.weights, (s.cycles * 2) % 1, undefined, motion);
    rig.body.position.y = RUNNER.hipHeightM + motion.bounceM * moveBlend;
    rig.body.rotation.x = -motion.leanDeg * DEG * moveBlend; // -x 회전 = 앞(-z)으로 숙임

    // 팔은 반대쪽 발과 같은 박자: 왼발이 앞일 때 왼팔은 뒤
    const swing = Math.cos(2 * Math.PI * s.phase) * motion.armSwingDeg * DEG * moveBlend;
    rig.leftArm.shoulder.rotation.x = -swing; // +x 회전 = 팔이 앞으로 (앞 = -z)
    rig.rightArm.shoulder.rotation.x = swing;
    const bend = mix(s.weights, ELBOW_BEND_DEG) * DEG * moveBlend;
    rig.leftArm.elbow.rotation.x = bend;
    rig.rightArm.elbow.rotation.x = bend;
    rig.leftArm.shoulder.rotation.z = 0;
    rig.rightArm.shoulder.rotation.z = 0;
    applyGesture(rig, gesture);
  };
}

/** 내 러너: 캡슐 몸통 + 떠 있는 블록 발 2 + 블록 팔 2 + 가짜 그림자. */
export function createRunner(scene) {
  const geo = createRunnerGeometries();
  const bodyMat = new THREE.MeshLambertMaterial({ color: RUNNER.bodyColor });
  const limbMat = new THREE.MeshLambertMaterial({ color: RUNNER.limbColor });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
  const bib = createSingleBib();
  const rig = buildRunnerRig((kind) => {
    if (kind === 'body') return new THREE.Mesh(geo.body, bodyMat);
    if (kind === 'bib') return new THREE.Mesh(geo.bib, bib.material);
    if (kind === 'shadow') {
      const m = new THREE.Mesh(geo.shadow, shadowMat);
      m.renderOrder = 1;
      return m;
    }
    return new THREE.Mesh(geo[kind], limbMat);
  });
  scene.add(rig.group);
  const pose = createRunnerPose();
  /** @type {{ kind: 'fight' | 'clap', t: number } | null} */
  let gesture = null;

  return {
    group: rig.group,
    body: rig.body,
    leftFoot: rig.leftFoot,
    rightFoot: rig.rightFoot,
    /** 내 배번표 글자 @param {{ nickname: string, number?: string | number | null }} b */
    setBib(b) { bib.set(b); },
    /** @param {ReturnType<import('../sim/gait.js').createGait>} gait @param {number} x @param {number} distanceM @param {number} dtSec */
    update(gait, x, distanceM, dtSec) {
      if (gesture) { gesture.t += dtSec / PASS.gestureSec; if (gesture.t >= 1) gesture = null; }
      pose(rig, gait, x, distanceM, dtSec, gesture);
    },
    /** 지나칠 때 손동작 시작 @param {'fight' | 'clap'} kind */
    gesture(kind) { gesture = { kind, t: 0 }; },
    get gestureKind() { return gesture?.kind ?? null; },
    /** 지금 손동작 상태 (씌운 캐릭터가 같이 따라 하게) */
    get gestureState() { return gesture; },
    /** 캡슐 모양만 숨김 (다른 캐릭터를 씌울 때. 위치·걸음 계산은 계속) @param {boolean} v */
    setHidden(v) { for (const c of rig.group.children) c.visible = !v; for (const c of rig.body.children) c.visible = !v; },
  };
}
