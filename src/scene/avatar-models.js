// 고를 수 있는 내 캐릭터 목록: 우리 캐릭터(Meshy, 2026-12-11 사용자 결정: 첫 캐릭터로 배포) 다음에 BL4NK 평상복 4명(CC0, 2026-12-11 사용자 결정: 이 느낌으로) 다음에 KayKit 6명.
import { AVATAR } from '../config.js';

/** 우리가 만든 캐릭터 (Meshy Pro) */
export const OUR_MODELS = ['meshy/headband', 'meshy/ponytail'];
export const BL4NK_MODELS = ['bl4nk/male-hoodie', 'bl4nk/female-casual', 'bl4nk/male-casual', 'bl4nk/male-beach'];

/** 시험 중인 우리 캐릭터: 파일을 올리지 않아(public/models/_trial) 이 PC 개발 서버에서 ?local=1일 때만 */
const TRIAL_MODELS = ['_trial/runner1'];
const localOn = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('local');

/** 지금 고를 수 있는 모델 */
export const avatarModels = localOn ? [...OUR_MODELS, ...TRIAL_MODELS, ...BL4NK_MODELS, ...AVATAR.models] : [...OUR_MODELS, ...BL4NK_MODELS, ...AVATAR.models];
/** 화면에 보일 이름 @param {string} name */
export const avatarModelLabel = (name) => name.replace('meshy/headband', '머리띠 청년').replace('meshy/ponytail', '포니테일 러너').replace('bl4nk/', 'BL4NK ').replace('_trial/', '우리 캐릭터 ');
