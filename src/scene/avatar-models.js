// 고를 수 있는 내 캐릭터 목록: BL4NK 평상복 4명(CC0, 2026-12-11 사용자 결정: 이 느낌으로) 다음에 KayKit 6명.
import { AVATAR } from '../config.js';

export const BL4NK_MODELS = ['bl4nk/male-hoodie', 'bl4nk/female-casual', 'bl4nk/male-casual', 'bl4nk/male-beach'];

/** 지금 고를 수 있는 모델 */
export const avatarModels = [...BL4NK_MODELS, ...AVATAR.models];
/** 화면에 보일 이름 @param {string} name */
export const avatarModelLabel = (name) => name.replace('bl4nk/', 'BL4NK ');
