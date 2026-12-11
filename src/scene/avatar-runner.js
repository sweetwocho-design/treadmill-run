// 내 러너 겉모습 고르기: 캡슐(걸음·위치 계산 담당, 늘 돌아감) 위에 KayKit 캐릭터를 씌우거나, 캡슐 그대로.
// 모델이 아직 안 왔거나 못 불러오면 캡슐이 보인다.
import { AVATAR } from '../config.js';
import { createModelAvatar } from './model-avatar.js';
import { createRunner } from './runner.js';

/** @typedef {'kaykit' | 'capsule'} AvatarStyle */

/** @param {import('three').Scene} scene @param {AvatarStyle} style @param {string} [modelName] */
export function createAvatarRunner(scene, style, modelName = AVATAR.model) {
  const capsule = createRunner(scene);
  const model = createModelAvatar(scene, modelName);
  let current = style;

  return {
    group: capsule.group,
    body: capsule.body,
    leftFoot: capsule.leftFoot,
    rightFoot: capsule.rightFoot,
    /** @param {{ nickname: string, number?: string | number | null }} b */
    setBib(b) { capsule.setBib(b); model.setBib(b); },
    /** @param {AvatarStyle} s */
    setStyle(s) { current = s; },
    /** 다른 캐릭터로 @param {string} name */
    setModel(name) { model.setModel(name); },
    get modelName() { return model.modelName; },
    /** 지금 화면에 보이는 겉모습 (테스트용) */
    get shownStyle() { return current === 'kaykit' && model.ready ? 'kaykit' : 'capsule'; },
    /** @param {ReturnType<import('../sim/gait.js').createGait>} gait @param {number} x @param {number} distanceM @param {number} dtSec */
    update(gait, x, distanceM, dtSec) {
      const useModel = current === 'kaykit' && model.ready;
      capsule.setHidden(useModel);
      capsule.update(gait, x, distanceM, dtSec);
      model.setVisible(useModel && capsule.group.visible);
      if (useModel) model.update(gait, x, distanceM, dtSec, capsule.gestureState);
    },
    /** @param {'fight' | 'clap'} kind */
    gesture(kind) { capsule.gesture(kind); },
    get gestureKind() { return capsule.gestureKind; },
  };
}
