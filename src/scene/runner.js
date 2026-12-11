// C1 블록 몸 러너: 둥근 큰 머리 + 머리카락 + 몸통 + 팔·다리 두 마디 + 손·발 (2.6등신, 메이플스토리2·동물의숲 느낌만).
// 뼈대(빈 Object3D)로 자세를 잡고, 그림은 부위 종류마다 InstancedMesh 하나로 그린다(내 러너도 친구와 같은 방식)
// → 사람 수와 상관없이 몸통·머리·머리카락·팔다리·배번표·그림자 6 draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ELBOW_BEND_DEG, RUNNER, PASS } from '../config.js';
import { bodyMotion } from '../sim/motion.js';
import { createBibGeometry, createSingleBib } from './bib.js';

const DEG = Math.PI / 180;
const HEAD_BASE_Y = RUNNER.torsoSize[1] + RUNNER.neckM; // 몸통 그룹 안 머리 아래 끝

function mix(w, values) {
  return w.walk * values.walk + w.brisk * values.brisk + w.run * values.run;
}

/** 모서리가 둥근 상자, 아래 끝이 y = 0 */
function roundBox([w, h, d], r, segments = 2) {
  const g = new RoundedBoxGeometry(w, h, d, segments, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
  g.translate(0, h / 2, 0);
  return g;
}

/** 러너 부위 모양. 팔·다리·발·손은 크기 1 상자 하나를 늘려 쓴다(한 InstancedMesh에 모으려고). */
export function createRunnerGeometries() {
  const torso = roundBox(RUNNER.torsoSize, RUNNER.torsoRoundM, 1);
  const head = roundBox(RUNNER.headSize, RUNNER.headRoundM, 3);
  // 머리카락 = 정수리 덮개 + 뒷머리 (머리보다 조금 커서 뒤·옆에서도 머리와 구분됨)
  const part = (h) => {
    const g = roundBox(h.size, h.round, 2);
    g.translate(0, h.y, h.z);
    return g;
  };
  const hair = mergeGeometries([part(RUNNER.hairCap), part(RUNNER.hairBack)]);
  const limb = new THREE.BoxGeometry(1, 1, 1);
  const shadow = new THREE.CircleGeometry(0.42, 16);
  shadow.rotateX(-Math.PI / 2);
  // 희미하게 그릴 친구용: 몸통 + 머리 + 머리카락을 한 덩어리로 (draw call 하나)
  const onTorso = (g) => { const c = g.clone(); c.translate(0, HEAD_BASE_Y, 0); return c; };
  const ghost = mergeGeometries([torso.clone(), onTorso(head), onTorso(hair)]);
  return { torso, head, hair, limb, shadow, ghost, bib: createBibGeometry() };
}

/** 팔·다리·발 조각 (limb 상자 인스턴스). color: 어느 색을 칠할지 */
const LIMB_PARTS = /** @type {const} */ ([
  ['leftArm', 'upper', 'shirt'], ['rightArm', 'upper', 'shirt'],
  ['leftArm', 'fore', 'skin'], ['rightArm', 'fore', 'skin'],
  ['leftLeg', 'thigh', 'pants'], ['rightLeg', 'thigh', 'pants'],
  ['leftLeg', 'shin', 'skin'], ['rightLeg', 'shin', 'skin'],
  ['leftFoot', 'mesh', 'shoe'], ['rightFoot', 'mesh', 'shoe'],
  ['leftArm', 'hand', 'skin'], ['rightArm', 'hand', 'skin'],
]);
export const LIMBS_PER_RUNNER = LIMB_PARTS.length;

/** 크기 1 상자를 (w, len, t)로 늘려 관절 아래로 매단다 */
function hangingLimb(w, len, t) {
  const o = new THREE.Object3D();
  o.scale.set(w, len, t);
  o.position.y = -len / 2;
  return o;
}

/**
 * 러너 뼈대(관절 그룹, 모두 빈 Object3D). 자세를 잡은 뒤 matrixWorld를 읽어 InstancedMesh에 옮긴다.
 */
export function buildRunnerRig() {
  const group = new THREE.Group();
  const body = new THREE.Group(); // 몸통·머리·팔이 함께 출렁이고 숙여지도록. 원점 = 엉덩이
  body.position.y = RUNNER.hipHeightM;
  const torso = new THREE.Object3D();
  const head = new THREE.Object3D();
  head.position.y = HEAD_BASE_Y;
  const bib = new THREE.Object3D(); // 등에 붙은 배번표
  body.add(torso, head, bib);
  group.add(body);

  const foot = (side) => {
    const pivot = new THREE.Group(); // 원점 = 발바닥 가운데
    pivot.position.x = side * RUNNER.footSpreadM;
    const mesh = new THREE.Object3D();
    mesh.scale.set(...RUNNER.footSize);
    mesh.position.y = RUNNER.footSize[1] / 2;
    pivot.add(mesh);
    group.add(pivot);
    return { pivot, mesh };
  };
  const lf = foot(-1);
  const rf = foot(1);

  // 다리: 엉덩이(그룹 기준, 몸 출렁임만 따름) → 무릎 → 발목. 매 프레임 발 위치에 맞춰 각도를 푼다
  const leg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * RUNNER.footSpreadM, RUNNER.hipHeightM, 0);
    const t = RUNNER.legThickM;
    const thigh = hangingLimb(t, RUNNER.thighM, t);
    const knee = new THREE.Group();
    knee.position.y = -RUNNER.thighM;
    const shin = hangingLimb(t, RUNNER.shinM, t);
    knee.add(shin);
    hip.add(thigh, knee);
    group.add(hip);
    return { hip, knee, thigh, shin };
  };

  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * RUNNER.shoulderSpreadM, RUNNER.shoulderHeightM, 0);
    const t = RUNNER.armThickM;
    const upper = hangingLimb(t, RUNNER.upperArmM, t);
    const elbow = new THREE.Group();
    elbow.position.y = -RUNNER.upperArmM;
    const fore = hangingLimb(t, RUNNER.forearmM, t);
    const hs = RUNNER.handSize;
    const hand = new THREE.Object3D();
    hand.scale.set(hs, hs, hs);
    hand.position.y = -RUNNER.forearmM - hs / 2 + 0.02;
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    body.add(shoulder);
    return { shoulder, elbow, upper, fore, hand };
  };

  const shadow = new THREE.Object3D();
  shadow.position.y = 0.015;
  group.add(shadow);

  return {
    group, body, torso, head, bib, shadow,
    leftFoot: lf.pivot, rightFoot: rf.pivot,
    leftArm: arm(-1), rightArm: arm(1),
    leftLeg: leg(-1), rightLeg: leg(1),
    // LIMB_PARTS가 'mesh'로 찾는 자리
    feet: { leftFoot: { mesh: lf.mesh }, rightFoot: { mesh: rf.mesh } },
  };
}

/**
 * 두 마디 다리를 엉덩이 → 발목 사이에 놓는다. 무릎은 앞(-z)으로 굽고,
 * 다리 길이가 모자라면(실제 보폭 > 짧은 블록 다리) 두 마디를 같은 비율로 늘린다 → 발은 걸음 모델 자리 그대로.
 * @param {{ hip: THREE.Group, knee: THREE.Group, thigh: THREE.Object3D, shin: THREE.Object3D }} leg
 * @param {number} hipY @param {number} ankleY @param {number} ankleZ (그룹 기준, 엉덩이 z = 0)
 */
export function solveLeg(leg, hipY, ankleY, ankleZ) {
  const L1 = RUNNER.thighM;
  const L2 = RUNNER.shinM;
  leg.hip.position.y = hipY;
  const dy = ankleY - hipY; // 음수 (아래)
  const dz = ankleZ;
  const d = Math.max(1e-4, Math.hypot(dy, dz));
  // 다리 방향: 아래(-y)에서 +x 회전 θ만큼 → (0, -cosθ, -sinθ). 앞 = -z
  const line = Math.atan2(-dz, -dy);
  let stretch = 1;
  let hipBend = 0;
  let kneeBend = 0;
  if (d >= L1 + L2) {
    stretch = d / (L1 + L2);
  } else {
    hipBend = Math.acos(Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const ankleBend = Math.acos(Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d)));
    kneeBend = hipBend + ankleBend;
  }
  leg.hip.rotation.x = line + hipBend; // 허벅지는 앞으로 더
  leg.knee.rotation.x = -kneeBend; // 정강이는 뒤로 접힘
  const l1 = L1 * stretch;
  const l2 = L2 * stretch;
  leg.thigh.scale.y = l1;
  leg.thigh.position.y = -l1 / 2;
  leg.knee.position.y = -l1;
  leg.shin.scale.y = l2;
  leg.shin.position.y = -l2 / 2;
  return stretch;
}

/**
 * 손동작(지나칠 때 응원)을 달리기 팔 동작 위에 덮어씌운다.
 * fight = 오른팔을 위로 번쩍 들고 두 번 흔듦, clap = 두 팔을 머리 위 V자로 올려 세 번 모았다 벌림 (큰 머리에 안 묻히게, 뒤에서도 보이게).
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
    R.shoulder.rotation.z = lerp(0, 0.4);
    R.elbow.rotation.x = lerp(R.elbow.rotation.x, 0.9);
  } else {
    const meet = 0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * g.t); // 1일 때 손이 가장 가까움
    const out = 0.62 - 0.3 * meet; // +z 회전 = 오른손이 바깥(+x)으로
    L.shoulder.rotation.x = lerp(L.shoulder.rotation.x, 2.9);
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, 2.9);
    L.shoulder.rotation.z = lerp(0, -out);
    R.shoulder.rotation.z = lerp(0, out);
    L.elbow.rotation.x = lerp(L.elbow.rotation.x, 0.5 * meet);
    R.elbow.rotation.x = lerp(R.elbow.rotation.x, 0.5 * meet);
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
    const hipY = RUNNER.hipHeightM + motion.bounceM * moveBlend;
    rig.body.position.y = hipY;
    rig.body.rotation.x = -motion.leanDeg * DEG * moveBlend; // -x 회전 = 앞(-z)으로 숙임

    // 다리: 엉덩이에서 발목까지
    for (const [legPart, footPivot] of [[rig.leftLeg, rig.leftFoot], [rig.rightLeg, rig.rightFoot]]) {
      solveLeg(legPart, hipY, footPivot.position.y + RUNNER.ankleM, footPivot.position.z + RUNNER.ankleBackM);
    }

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

/**
 * 러너 여러 명을 부위 종류마다 InstancedMesh 하나로 그리는 묶음.
 * @param {THREE.Object3D} parent @param {number} max 최대 사람 수
 * @param {THREE.Material} bibMaterial
 */
export function createRunnerBatch(parent, max, bibMaterial) {
  const geo = createRunnerGeometries();
  const lambert = () => new THREE.MeshLambertMaterial({ color: 0xffffff }); // 색은 인스턴스마다
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
  const make = (g, mat, per) => {
    const m = new THREE.InstancedMesh(g, mat, max * per);
    m.count = 0;
    m.frustumCulled = false; // 여러 명이 흩어져 있어 묶음 경계 계산보다 그냥 그리는 게 싸다
    parent.add(m);
    return m;
  };
  const torsos = make(geo.torso, lambert(), 1);
  const heads = make(geo.head, lambert(), 1);
  const hairs = make(geo.hair, lambert(), 1);
  const limbs = make(geo.limb, lambert(), LIMBS_PER_RUNNER);
  const bibs = make(geo.bib, bibMaterial, 1);
  const shadows = make(geo.shadow, shadowMat, 1);
  shadows.renderOrder = 1;
  for (const m of [torsos, heads, hairs, limbs]) m.setColorAt(0, new THREE.Color()); // instanceColor 버퍼를 미리 만듦
  const color = new THREE.Color();
  const colors = { shirt: 0, skin: RUNNER.skinColor, pants: RUNNER.pantsColor, shoe: RUNNER.shoeColor };

  return {
    bibs,
    /**
     * i번째 자리에 자세 잡힌 뼈대를 옮긴다 (rig.group.updateMatrixWorld(true) 뒤에)
     * @param {number} i @param {ReturnType<typeof buildRunnerRig>} rig @param {number} shirtColor
     */
    write(i, rig, shirtColor) {
      colors.shirt = shirtColor;
      torsos.setMatrixAt(i, rig.torso.matrixWorld);
      torsos.setColorAt(i, color.setHex(shirtColor));
      heads.setMatrixAt(i, rig.head.matrixWorld);
      heads.setColorAt(i, color.setHex(RUNNER.skinColor));
      hairs.setMatrixAt(i, rig.head.matrixWorld);
      hairs.setColorAt(i, color.setHex(RUNNER.hairColor));
      bibs.setMatrixAt(i, rig.bib.matrixWorld);
      shadows.setMatrixAt(i, rig.shadow.matrixWorld);
      for (let p = 0; p < LIMB_PARTS.length; p++) {
        const [owner, part, paint] = LIMB_PARTS[p];
        const holder = owner === 'leftFoot' || owner === 'rightFoot' ? rig.feet[owner] : rig[owner];
        const j = i * LIMBS_PER_RUNNER + p;
        limbs.setMatrixAt(j, holder[part].matrixWorld);
        limbs.setColorAt(j, color.setHex(colors[paint]));
      }
    },
    /** 이번 프레임에 그릴 사람 수 */
    finish(count) {
      for (const m of [torsos, heads, hairs, bibs, shadows]) { m.count = count; m.instanceMatrix.needsUpdate = true; }
      limbs.count = count * LIMBS_PER_RUNNER;
      limbs.instanceMatrix.needsUpdate = true;
      for (const m of [torsos, heads, hairs, limbs]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    },
    geo,
  };
}

/** 내 러너: 블록 몸 하나 (친구와 같은 묶음 그리기, 6 draw call). */
export function createRunner(scene) {
  const bib = createSingleBib();
  const view = new THREE.Group(); // 내 눈 시점에선 이 묶음을 숨김
  scene.add(view);
  const batch = createRunnerBatch(view, 1, bib.material);
  const rig = buildRunnerRig();
  scene.add(rig.group); // 위치 계산용 빈 뼈대 (보이는 것 없음)
  const pose = createRunnerPose();
  /** @type {{ kind: 'fight' | 'clap', t: number } | null} */
  let gesture = null;
  let hidden = false; // 다른 캐릭터 모델을 씌울 때 (위치·걸음 계산은 계속)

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
      view.visible = rig.group.visible && !hidden;
      if (!view.visible) return;
      rig.group.updateMatrixWorld(true);
      batch.write(0, rig, RUNNER.bodyColor);
      batch.finish(1);
    },
    /** 지나칠 때 손동작 시작 @param {'fight' | 'clap'} kind */
    gesture(kind) { gesture = { kind, t: 0 }; },
    get gestureKind() { return gesture?.kind ?? null; },
    /** 지금 손동작 상태 (모델 캐릭터가 같이 따라 하게) */
    get gestureState() { return gesture; },
    /** @param {boolean} v 블록 몸을 숨길지 */
    setHidden(v) { hidden = v; },
  };
}
