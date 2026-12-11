// C-A 시험: 무료(CC0) Kenney Mini Characters 모델을 내 러너 자리에 씌운다 (2026-12-11 사용자 결정: A 방향으로 느낌 확인).
// 걸음 계산·위치는 블록 러너가 그대로 하고, 여기서는 모델의 달리기 동작 박자를 걸음 위상에 맞춘다
// (sprint 한 바퀴 = 두 걸음 → 발소리와 같은 박자). 다리가 짧아 보폭은 조금 미끄러질 수 있음(사용자 승인).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATAR, BIB, PASS, RUNNER } from '../config.js';
import { createSingleBib } from './bib.js';

const loader = new GLTFLoader();
const CLIPS = ['idle', 'walk', 'sprint', 'emote-yes'];

/** @param {string} name 예: 'character-male-b' */
export function avatarUrl(name) {
  return `${import.meta.env.BASE_URL}models/kenney/${name}.glb`;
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
  const bibGeo = new THREE.PlaneGeometry(BIB.widthM * AVATAR.bibScale, BIB.heightM * AVATAR.bibScale);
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
  let moveBlend = 0;
  let idleSec = 0;
  let loadToken = 0;

  /** 바꾼 모델의 GPU 자원 정리 (배번표 판·재질은 다음 모델이 다시 씀) @param {THREE.Object3D} root */
  function disposeModel(root) {
    root.traverse((o) => {
      const mesh = /** @type {THREE.Mesh} */ (o);
      if (!mesh.isMesh || mesh.geometry === bibGeo) return;
      mesh.geometry.dispose();
      /** @type {THREE.Material} */ (mesh.material).dispose();
    });
  }

  /** @param {{ scene: THREE.Group, animations: THREE.AnimationClip[] }} gltf */
  function install(gltf) {
    const next = gltf.scene;
    // 크기: 키를 AVATAR.heightM으로
    const box = new THREE.Box3().setFromObject(next);
    const scale = AVATAR.heightM / (box.max.y - box.min.y);
    next.scale.setScalar(scale);
    next.rotation.y = AVATAR.facingY; // 모델 앞을 길 앞(-z)으로
    next.traverse((o) => {
      const mesh = /** @type {THREE.Mesh} */ (o);
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false; // 뼈로 움직여 경계 상자가 안 맞음
      const old = /** @type {THREE.MeshStandardMaterial} */ (mesh.material);
      mesh.material = new THREE.MeshLambertMaterial({ map: old.map }); // 폰 발열: 장면의 다른 것과 같은 가벼운 재질
      old.dispose();
    });
    // 배번표: 몸통 뼈 등쪽에 (뼈 안 단위는 모델 원래 크기라 1/scale로 되돌림)
    const torso = next.getObjectByName('torso');
    if (torso) {
      const plate = new THREE.Mesh(bibGeo, bib.material);
      plate.scale.setScalar(1 / scale);
      plate.position.set(0, AVATAR.bibY, AVATAR.bibZ);
      plate.rotation.y = Math.PI; // 모델 뒤쪽을 봄
      torso.add(plate);
    }
    const nextMixer = new THREE.AnimationMixer(next);
    /** @type {Record<string, THREE.AnimationAction>} */ const nextActions = {};
    for (const clip of gltf.animations) {
      if (!CLIPS.includes(clip.name)) continue;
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
    holder.add(model);
    ready = true;
  }

  /** 모델 불러오기 (바꿀 때도). 늦게 온 옛 요청은 버림 @param {string} modelName */
  function load(modelName) {
    const token = ++loadToken;
    loader.loadAsync(avatarUrl(modelName))
      .then((gltf) => { if (token === loadToken) install(gltf); })
      .catch((err) => console.warn('캐릭터 모델을 못 불러옴', modelName, err)); // 처음부터 실패면 블록 몸이 보임
  }
  load(name);

  /** @param {THREE.AnimationAction | undefined} a @param {number} weight @param {number} t01 동작 안 위치 0~1 */
  function drive(a, weight, t01) {
    if (!a) return;
    a.setEffectiveWeight(weight);
    a.time = (((t01 % 1) + 1) % 1) * a.getClip().duration;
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
     * @param {{ kind: 'fight' | 'clap', t: number } | null} gesture 지나칠 때 손동작 (블록 러너와 같은 상태)
     */
    update(gait, x, distanceM, dtSec, gesture) {
      holder.position.set(x, 0, -distanceM);
      if (!ready || !mixer) return;
      const s = gait.state;
      const moving = s.speedKmh > 0 ? 1 : 0;
      const k = Math.min(1, dtSec / RUNNER.stopBlendSec);
      moveBlend += Math.sign(moving - moveBlend) * Math.min(Math.abs(moving - moveBlend), k);
      idleSec += dtSec;
      const w = s.weights;
      const phase = s.phase + AVATAR.clipPhaseOffset; // sprint·walk 한 바퀴 = 걸음 주기 한 바퀴(두 걸음)
      drive(actions.idle, 1 - moveBlend, idleSec / (actions.idle?.getClip().duration ?? 1));
      drive(actions.walk, moveBlend * (w.walk + w.brisk), phase);
      drive(actions.sprint, moveBlend * w.run, phase);
      // 손동작: 팔·몸통·머리만 있는 동작이라 다리는 달리기 그대로. 무게를 크게 줘서 팔은 손동작이 이김
      let e = 0;
      if (gesture) e = Math.max(0, Math.min(1, gesture.t / 0.15, (1 - gesture.t) / 0.2));
      const emote = actions['emote-yes'];
      if (emote) drive(emote, e * 9, gesture ? (gesture.t * PASS.gestureSec) / emote.getClip().duration : 0);
      mixer.update(0);
    },
  };
}
