// KayKit 캐릭터(CC0) 시험: 모델을 내 러너 자리에 씌운다 (2026-12-11 사용자 결정: 무료 KayKit으로 느낌 확인).
// 걸음 계산·위치는 캡슐 러너가 그대로 하고, 여기서는 모델 동작 박자를 걸음 위상에 맞춘다
// (달리기·걷기 한 바퀴 = 두 걸음 → 발소리와 같은 박자). 보폭은 조금 미끄러질 수 있음(사용자 승인).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATAR, BIB, PASS, RUNNER } from '../config.js';
import { createSingleBib } from './bib.js';

const loader = new GLTFLoader();
const base = () => `${import.meta.env.BASE_URL}models/kaykit/`;
/** @param {string} name 예: 'Rogue' */
export const avatarUrl = (name) => `${base()}${name}.glb`;

/** 동작 파일은 한 번만 (캐릭터를 바꿔도 같은 뼈대라 그대로 씀) @type {Promise<THREE.AnimationClip[]> | null} */
let clipsPromise = null;
const loadClips = () => (clipsPromise ??= loader.loadAsync(`${base()}anims.glb`).then((g) => g.animations));

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qp = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const IDENT = new THREE.Quaternion();

/**
 * 위팔 뼈를 세계 방향 dir 쪽으로 w만큼 돌림 (뼈 축 방향과 상관없이)
 * @param {THREE.Object3D} upper @param {THREE.Object3D} lower @param {THREE.Vector3} dir @param {number} w
 */
function aimBone(upper, lower, dir, w) {
  upper.getWorldPosition(_a);
  lower.getWorldPosition(_b);
  _b.sub(_a).normalize();
  _q.setFromUnitVectors(_b, dir);
  _q.slerp(IDENT, 1 - w); // 0 = 그대로, 1 = dir 쪽
  upper.parent.getWorldQuaternion(_qp);
  upper.getWorldQuaternion(_qb);
  upper.quaternion.copy(_qp.invert().multiply(_q).multiply(_qb));
  upper.updateMatrixWorld(true);
}

/** 늘릴 뼈: [뼈 이름, 늘리는 값 키]. 뼈 자리(부모 뼈에서 떨어진 거리)를 늘려서 몸 마디가 길어짐 */
const STRETCH = [
  ['lowerlegl', 'legStretch'], ['footl', 'legStretch'], ['lowerlegr', 'legStretch'], ['footr', 'legStretch'],
  ['chest', 'spineStretch'], ['head', 'spineStretch'],
  ['lowerarml', 'armStretch'], ['wristl', 'armStretch'], ['lowerarmr', 'armStretch'], ['wristr', 'armStretch'],
];

/** 늘리기 전 뼈 자리를 기억 (동작에 위치 값이 없는 뼈는 매 프레임 이 값으로 되돌려야 곱이 쌓이지 않음) */
function saveRest(b) {
  const rest = new Map();
  for (const n of [...STRETCH.map(([x]) => x), 'hips']) if (b[n]) rest.set(b[n], b[n].position.clone());
  return rest;
}
/** @param {Map<THREE.Object3D, THREE.Vector3>} rest */
function restoreRest(rest) {
  for (const [bone, p] of rest) bone.position.copy(p);
}

/**
 * 동작이 정한 자세 위에 비율 바꾸기를 덮음 (매 프레임: 되돌림 → mixer.update → 이것)
 * @param {Record<string, THREE.Object3D | undefined>} b @param {number} hipLift 다리가 길어진 만큼 엉덩이를 올림
 */
function applyStretch(b, hipLift) {
  for (const [n, key] of STRETCH) b[n]?.position.multiplyScalar(AVATAR[key]);
  b.head?.scale.setScalar(AVATAR.headScale);
  if (b.hips) b.hips.position.y += hipLift;
}

/**
 * @param {THREE.Scene} scene
 * @param {string} initialName 처음 모델 이름
 */
export function createModelAvatar(scene, initialName) {
  const holder = new THREE.Group(); // 위치·방향 (앞 = -z)
  holder.visible = false;
  scene.add(holder);
  const bib = createSingleBib();
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(BIB.widthM * AVATAR.bibScale, BIB.heightM * AVATAR.bibScale), bib.material);
  holder.add(plate); // 등 뒤(+z)를 봄. 자리는 매 프레임 가슴 뼈를 따라감
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadow.position.y = 0.015;
  shadow.renderOrder = 1;
  holder.add(shadow);

  let name = initialName;
  let ready = false;
  /** @type {THREE.Object3D | null} */ let model = null;
  /** @type {THREE.AnimationMixer | null} */ let mixer = null;
  /** @type {Record<string, THREE.AnimationAction>} */ let actions = {};
  /** @type {Record<string, THREE.Object3D | undefined>} */ let bones = {};
  let hipLift = 0;
  /** @type {Map<THREE.Object3D, THREE.Vector3>} */ let rest = new Map();
  let moveBlend = 0;
  let idleSec = 0;
  let loadToken = 0;

  /** @param {THREE.Object3D} root */
  function disposeModel(root) {
    root.traverse((o) => {
      const mesh = /** @type {THREE.Mesh} */ (o);
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const m = /** @type {THREE.MeshLambertMaterial} */ (mesh.material);
      m.map?.dispose();
      m.dispose();
    });
  }

  /** @param {THREE.Group} next @param {THREE.AnimationClip[]} clips */
  function install(next, clips) {
    // three.js는 뼈 이름의 점을 지움 (upperarm.l → upperarml)
    const names = ['hips', 'chest', 'head', 'upperarml', 'lowerarml', 'upperarmr', 'lowerarmr', ...STRETCH.map(([n]) => n)];
    const nextBones = Object.fromEntries(names.map((n) => [n, next.getObjectByName(n)]));
    // 다리가 길어진 만큼 엉덩이를 올려 발이 땅에 닿게 (뼈 단위)
    const legLen = (nextBones.lowerlegl?.position.length() ?? 0) + (nextBones.footl?.position.length() ?? 0);
    const nextHipLift = legLen * (AVATAR.legStretch - 1);
    const nextRest = saveRest(nextBones);
    // 키: 늘린 선 자세로 재서 AVATAR.heightM에 맞춤
    applyStretch(nextBones, nextHipLift);
    next.updateMatrixWorld(true);
    const box = new THREE.Box3();
    next.traverse((o) => {
      const sk = /** @type {THREE.SkinnedMesh} */ (o);
      if (!sk.isSkinnedMesh || AVATAR.hideMesh.test(sk.name)) return;
      sk.computeBoundingBox(); // 뼈 자세를 반영한 경계 상자
      box.union(sk.boundingBox.clone().applyMatrix4(sk.matrixWorld));
    });
    const scale = AVATAR.heightM / (box.max.y - Math.min(0, box.min.y));
    restoreRest(nextRest);
    nextBones.head?.scale.setScalar(1);
    next.scale.setScalar(scale);
    next.rotation.y = AVATAR.facingY;
    /** @type {THREE.Object3D[]} */ const drop = [];
    next.traverse((o) => {
      const mesh = /** @type {THREE.Mesh} */ (o);
      if (!mesh.isMesh) return;
      if (AVATAR.hideMesh.test(mesh.name)) { drop.push(mesh); return; }
      mesh.frustumCulled = false; // 뼈로 움직여 경계 상자가 안 맞음
      const old = /** @type {THREE.MeshStandardMaterial} */ (mesh.material);
      mesh.material = new THREE.MeshLambertMaterial({ map: old.map }); // 폰 발열: 장면의 다른 것과 같은 가벼운 재질
      old.dispose();
    });
    for (const m of drop) { m.removeFromParent(); /** @type {THREE.Mesh} */ (m).geometry.dispose(); }
    const nextMixer = new THREE.AnimationMixer(next);
    /** @type {Record<string, THREE.AnimationAction>} */ const nextActions = {};
    for (const clip of clips) {
      const a = nextMixer.clipAction(clip);
      a.timeScale = 0; // 시간은 직접 정함 (걸음 위상)
      a.setEffectiveWeight(0);
      a.play();
      nextActions[clip.name] = a;
    }
    if (model) { holder.remove(model); disposeModel(model); }
    model = next;
    mixer = nextMixer;
    actions = nextActions;
    bones = nextBones;
    hipLift = nextHipLift;
    rest = nextRest;
    holder.add(model);
    ready = true;
  }

  /** 모델 불러오기 (바꿀 때도). 늦게 온 옛 요청은 버림 @param {string} modelName */
  function load(modelName) {
    const token = ++loadToken;
    Promise.all([loader.loadAsync(avatarUrl(modelName)), loadClips()])
      .then(([gltf, clips]) => { if (token === loadToken) install(gltf.scene, clips); })
      .catch((err) => console.warn('캐릭터 모델을 못 불러옴', modelName, err)); // 처음부터 실패면 캡슐이 보임
  }
  load(name);

  /** @param {THREE.AnimationAction | undefined} a @param {number} weight @param {number} t01 동작 안 위치 0~1 */
  function drive(a, weight, t01) {
    if (!a) return;
    a.setEffectiveWeight(weight);
    a.time = (((t01 % 1) + 1) % 1) * a.getClip().duration;
  }

  /** 지나칠 때 손동작: fight = 오른팔 번쩍, clap = 두 팔을 머리 위로 (뒤에서도 보이게) */
  function gestureArms(g) {
    const w = Math.min(1, g.t / 0.2, (1 - g.t) / 0.25);
    const L = [bones.upperarml, bones.lowerarml];
    const R = [bones.upperarmr, bones.lowerarmr];
    if (!L[0] || !L[1] || !R[0] || !R[1]) return;
    // 모델 왼쪽(.l)이 화면 어느 쪽인지 몰라도 되게: 팔 위치로 바깥 방향을 정함
    holder.getWorldPosition(_a);
    const out = (b) => (b.getWorldPosition(_b).x > _a.x ? 1 : -1);
    if (g.kind === 'fight') {
      const pump = Math.sin(g.t * Math.PI * 4) * 0.15;
      aimBone(R[0], R[1], _up.set(out(R[0]) * (0.6 + pump), 1, 0).normalize(), w);
    } else {
      const meet = 0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * g.t);
      const spread = 1.1 - 0.6 * meet; // 머리가 커서 손을 벌려야 뒤에서도 보임
      aimBone(L[0], L[1], _up.set(out(L[0]) * spread, 1, 0).normalize(), w);
      aimBone(R[0], R[1], _up.set(out(R[0]) * spread, 1, 0).normalize(), w);
    }
  }

  return {
    get ready() { return ready; },
    /** 지금 모델 이름 (테스트용) */
    get modelName() { return name; },
    /** 다른 캐릭터로 갈아입기 @param {string} modelName */
    setModel(modelName) { if (modelName !== name) { name = modelName; load(modelName); } },
    /** 비율(AVATAR 값)을 바꾼 뒤 다시 불러와 키·엉덩이 높이를 새로 잼 (미리보기 화면용) */
    reload() { load(name); },
    /** @param {boolean} v */
    setVisible(v) { holder.visible = v && ready; },
    /** @param {{ nickname: string, number?: string | number | null }} b */
    setBib(b) { bib.set(b); },
    /**
     * @param {ReturnType<import('../sim/gait.js').createGait>} gait
     * @param {number} x @param {number} distanceM @param {number} dtSec
     * @param {{ kind: 'fight' | 'clap', t: number } | null} gesture 지나칠 때 손동작 (캡슐 러너와 같은 상태)
     */
    update(gait, x, distanceM, dtSec, gesture) {
      holder.position.set(x, 0, -distanceM);
      if (!ready || !mixer || !model) return;
      const s = gait.state;
      const moving = s.speedKmh > 0 ? 1 : 0;
      const k = Math.min(1, dtSec / RUNNER.stopBlendSec);
      moveBlend += Math.sign(moving - moveBlend) * Math.min(Math.abs(moving - moveBlend), k);
      idleSec += dtSec;
      const w = s.weights;
      const phase = s.phase + AVATAR.clipPhaseOffset;
      for (const a of Object.values(actions)) a.setEffectiveWeight(0);
      drive(actions.idle, 1 - moveBlend, idleSec / (actions.idle?.getClip().duration ?? 1));
      drive(actions[AVATAR.walkClip], moveBlend * (w.walk + w.brisk), phase);
      drive(actions[AVATAR.runClip], moveBlend * w.run, phase);
      restoreRest(rest);
      mixer.update(0);
      applyStretch(bones, hipLift);
      holder.updateMatrixWorld(true);
      if (gesture) gestureArms(gesture);
      // 배번표: 가슴 뼈를 따라 출렁이고, 늘 뒤(+z)를 봄
      const chest = bones.chest;
      if (chest) {
        holder.worldToLocal(chest.getWorldPosition(_a));
        plate.position.set(_a.x, _a.y + AVATAR.bibUpM, _a.z + AVATAR.bibBackM);
      }
    },
  };
}
