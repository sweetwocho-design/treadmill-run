// 내 러너 겉모습 고르기: 블록 몸(걸음·위치 계산 담당, 늘 돌아감) 위에 캐릭터 모델을 씌우거나, 블록 몸 그대로.
// 모델이 아직 안 왔거나 못 불러오면 블록 몸이 보인다.
import { AVATAR } from '../config.js';
import { createModelAvatar } from './model-avatar.js';
import { createRunner } from './runner.js';

/** @typedef {'kenney' | 'block'} AvatarStyle */

/** @param {import('three').Scene} scene @param {AvatarStyle} style @param {string} [modelName] */
export function createAvatarRunner(scene, style, modelName = AVATAR.model) {
  const block = createRunner(scene);
  const model = createModelAvatar(scene, modelName);
  let current = style;

  return {
    group: block.group,
    body: block.body,
    leftFoot: block.leftFoot,
    rightFoot: block.rightFoot,
    /** @param {{ nickname: string, number?: string | number | null }} b */
    setBib(b) { block.setBib(b); model.setBib(b); },
    /** @param {AvatarStyle} s */
    setStyle(s) { current = s; },
    /** 다른 캐릭터 모델로 @param {string} name */
    setModel(name) { model.setModel(name); },
    get modelName() { return model.modelName; },
    /** 지금 화면에 보이는 겉모습 (테스트용) */
    get shownStyle() { return current === 'kenney' && model.ready ? 'kenney' : 'block'; },
    /** @param {ReturnType<import('../sim/gait.js').createGait>} gait @param {number} x @param {number} distanceM @param {number} dtSec */
    update(gait, x, distanceM, dtSec) {
      const useModel = current === 'kenney' && model.ready;
      block.setHidden(useModel);
      block.update(gait, x, distanceM, dtSec);
      model.setVisible(useModel && block.group.visible);
      if (useModel) model.update(gait, x, distanceM, dtSec, block.gestureState);
    },
    /** @param {'fight' | 'clap'} kind */
    gesture(kind) { block.gesture(kind); },
    get gestureKind() { return block.gestureKind; },
  };
}
