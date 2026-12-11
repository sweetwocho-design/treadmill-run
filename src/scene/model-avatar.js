// 우리 캐릭터 모델을 내 러너 자리에 씌운다 (2026-12-11 사용자 결정: Meshy로 만든 우리 캐릭터만 남김, BL4NK·KayKit 삭제).
// 걸음 계산·위치는 캡슐 러너가 그대로 하고, 여기서는 모델 동작 박자를 걸음 위상에 맞춘다
// (달리기·걷기 한 바퀴 = 두 걸음 → 발소리와 같은 박자). 보폭은 조금 미끄러질 수 있음(사용자 승인).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATAR, BIB, PASS, RUNNER } from '../config.js';
import { createSingleBib } from './bib.js';

const loader = new GLTFLoader();

/**
 * 캐릭터마다 다른 것: 파일 자리, 동작 이름, 뼈 이름, 키, 배번표 자리. 동작은 모델 파일 안에 있음.
 */
const MESHY = {
  // Meshy Pro로 만든 우리 캐릭터 (2026-12-11 사용자 결제, 상업 이용 가능 라이선스). public/models/meshy.
  // Mixamo 뼈 이름(three.js가 ':'를 지움), 서 있기는 걷기 평균 자세 (tools/rig/meshyopt.mjs)
  dir: 'models/', idle: 'Idle', walk: 'Walking', run: () => 'Running',
  heightM: () => 1.6, bib: () => [-0.12, 0.12],
  // 지나칠 때 파이팅: Meshy '손 흔들며 달리기'에서 손 흔드는 구간(초)의 오른팔만 씀 (다리는 박자 맞춘 달리기 그대로)
  wave: { clip: 'Hello_Run', from: 0.75, to: 2.0, bones: /^mixamorigRight(Shoulder|Arm|ForeArm|Hand)/ },
  bones: { chest: 'mixamorigSpine2', back: 'mixamorigSpine1', upperarml: 'mixamorigLeftArm', lowerarml: 'mixamorigLeftForeArm', upperarmr: 'mixamorigRightArm', lowerarmr: 'mixamorigRightForeArm' },
};
const KITS = {
  meshy: MESHY,
  // 포니테일 러너: 뼈대는 같고 걷기만 여자 걷기
  meshyPonytail: { ...MESHY, walk: 'Walking_Woman', bib: () => [-0.06, 0.12] },
  // 무료로 만든 시험판 (이 PC의 ?local=1에서만): TRELLIS → Blender에서 Quaternius UAL 뼈대·조깅 동작(CC0)
  mine: {
    ...MESHY, idle: 'idle', walk: 'walk', run: () => 'jog', bib: () => [-0.12, 0.26], wave: null,
    bones: { chest: 'spine_03', upperarml: 'upperarm_l', lowerarml: 'lowerarm_l', upperarmr: 'upperarm_r', lowerarmr: 'lowerarm_r' },
  },
};
/** @param {string} name */
const kitOf = (name) => (name === 'meshy/ponytail' ? KITS.meshyPonytail : name.startsWith('_trial/') ? KITS.mine : KITS.meshy);
/** @param {string} name 예: 'meshy/headband' */
export const avatarUrl = (name) => `${import.meta.env.BASE_URL}${kitOf(name).dir}${name}.glb`;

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
  /** 손 흔들기 동작의 오른팔 뼈와 그 회전 값 읽개 @type {{ bone: THREE.Object3D, interp: THREE.Interpolant }[]} */ let waveTracks = [];
  const chestRest = new THREE.Quaternion(); // 선 자세의 가슴 방향 (배번표 기울기 기준)
  let kit = kitOf(initialName);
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

  /** @param {THREE.Group} next @param {THREE.AnimationClip[]} clips @param {typeof MESHY} nextKit */
  function install(next, clips, nextKit) {
    // 손동작·배번표용 뼈는 키트 이름표로 찾음 (three.js는 뼈 이름의 ':'·'.'를 지움)
    /** @type {Record<string, THREE.Object3D | undefined>} */ const nextBones = {};
    for (const [key, boneName] of Object.entries(nextKit.bones)) nextBones[key] = next.getObjectByName(boneName);
    next.updateMatrixWorld(true);
    const box = new THREE.Box3();
    next.traverse((o) => {
      const sk = /** @type {THREE.SkinnedMesh} */ (o);
      if (!sk.isSkinnedMesh) return;
      sk.computeBoundingBox(); // 뼈 자세를 반영한 경계 상자
      box.union(sk.boundingBox.clone().applyMatrix4(sk.matrixWorld));
    });
    const scale = nextKit.heightM() / (box.max.y - Math.min(0, box.min.y));
    next.scale.setScalar(scale);
    next.rotation.y = AVATAR.facingY;
    next.traverse((o) => {
      const mesh = /** @type {THREE.Mesh} */ (o);
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false; // 뼈로 움직여 경계 상자가 안 맞음
      const old = /** @type {THREE.MeshStandardMaterial} */ (mesh.material);
      // 폰 발열: 장면의 다른 것과 같은 가벼운 재질
      mesh.material = new THREE.MeshLambertMaterial({ map: old.map, color: old.color, vertexColors: old.vertexColors });
      old.dispose();
    });
    const nextMixer = new THREE.AnimationMixer(next);
    /** @type {Record<string, THREE.AnimationAction>} */ const nextActions = {};
    const wanted = new Set([nextKit.idle, nextKit.walk, nextKit.run()]); // 쓰는 동작만 (나머지는 계산 낭비)
    for (const clip of clips) {
      if (!wanted.has(clip.name)) continue;
      const a = nextMixer.clipAction(clip);
      a.timeScale = 0; // 시간은 직접 정함 (걸음 위상)
      a.setEffectiveWeight(0);
      a.play();
      nextActions[clip.name] = a;
    }
    /** @type {typeof waveTracks} */ const nextWave = [];
    const waveClip = nextKit.wave && clips.find((c) => c.name === nextKit.wave.clip);
    for (const t of waveClip?.tracks ?? []) {
      const [node, prop] = t.name.split('.');
      const bone = next.getObjectByName(node);
      if (prop === 'quaternion' && bone && nextKit.wave.bones.test(node)) nextWave.push({ bone, interp: t.createInterpolant() });
    }
    if (model) { holder.remove(model); disposeModel(model); }
    model = next;
    mixer = nextMixer;
    actions = nextActions;
    bones = nextBones;
    waveTracks = nextWave;
    kit = nextKit;
    holder.add(model);
    holder.updateMatrixWorld(true);
    const backBone = bones.back ?? bones.chest;
    if (backBone) chestRest.copy(holderQuat(backBone)); // 아직 동작 전 = 선 자세
    ready = true;
  }

  /** 모델 불러오기 (바꿀 때도). 늦게 온 옛 요청은 버림 @param {string} modelName */
  function load(modelName) {
    const token = ++loadToken;
    const nextKit = kitOf(modelName);
    loader.loadAsync(avatarUrl(modelName))
      .then((gltf) => { if (token === loadToken) install(gltf.scene, gltf.animations, nextKit); })
      .catch((err) => console.warn('캐릭터 모델을 못 불러옴', modelName, err)); // 처음부터 실패면 캡슐이 보임
  }
  load(name);

  /** @param {THREE.AnimationAction | undefined} a @param {number} weight @param {number} t01 동작 안 위치 0~1 */
  function drive(a, weight, t01) {
    if (!a) return;
    a.setEffectiveWeight(weight);
    a.time = (((t01 % 1) + 1) % 1) * a.getClip().duration;
  }

  /** 뼈 방향을 holder 기준으로 @param {THREE.Object3D} bone */
  function holderQuat(bone) {
    holder.getWorldQuaternion(_qp).invert();
    return _qp.multiply(bone.getWorldQuaternion(_qb));
  }

  /** 지나칠 때 손동작: fight = 손 흔들기(동작이 있으면) 또는 오른팔 번쩍, clap = 두 팔을 머리 위로 (뒤에서도 보이게) */
  function gestureArms(g) {
    const w = Math.min(1, g.t / 0.2, (1 - g.t) / 0.25);
    const L = [bones.upperarml, bones.lowerarml];
    const R = [bones.upperarmr, bones.lowerarmr];
    if (!L[0] || !L[1] || !R[0] || !R[1]) return;
    // 모델 왼쪽(.l)이 화면 어느 쪽인지 몰라도 되게: 팔 위치로 바깥 방향을 정함
    holder.getWorldPosition(_a);
    const out = (b) => (b.getWorldPosition(_b).x > _a.x ? 1 : -1);
    if (g.kind === 'fight' && waveTracks.length) {
      const { from, to } = kit.wave;
      const t = from + g.t * (to - from);
      for (const { bone, interp } of waveTracks) bone.quaternion.slerp(_q.fromArray(interp.evaluate(t)), w);
      holder.updateMatrixWorld(true);
    } else if (g.kind === 'fight') {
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
      const idle = actions[kit.idle];
      drive(idle, 1 - moveBlend, idleSec / (idle?.getClip().duration ?? 1));
      drive(actions[kit.walk], moveBlend * (w.walk + w.brisk), phase);
      drive(actions[kit.run()], moveBlend * w.run, phase);
      mixer.update(0);
      holder.updateMatrixWorld(true);
      if (gesture) gestureArms(gesture);
      // 배번표: 가슴 뼈를 따라 출렁이고, 등이 기울거나 돌면 같이 기울어 옷에 붙어 있게 (2026-12-11 사용자 요청)
      const chest = bones.chest;
      if (chest) {
        holder.worldToLocal(chest.getWorldPosition(_a));
        // 기울기는 배번표가 붙는 등 가운데 뼈로 (가슴 뼈는 팔 흔들 때 더 비틀려 등에서 떠 보임)
        const tilt = holderQuat(bones.back ?? chest).multiply(_q.copy(chestRest).invert()); // 선 자세에서 얼마나 돌았나
        const [up, back] = kit.bib();
        plate.quaternion.copy(tilt);
        plate.position.copy(_a).add(_b.set(0, up, back).applyQuaternion(tilt));
      }
    },
  };
}
