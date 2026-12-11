// 고를 수 있는 내 캐릭터 목록: 우리가 만든 캐릭터 (Meshy). 2026-12-11 사용자 결정: BL4NK·KayKit은 삭제

/** 우리가 만든 캐릭터 (Meshy Pro) */
export const OUR_MODELS = ['meshy/headband', 'meshy/ponytail'];

/** 시험 중인 캐릭터: 파일을 올리지 않아(public/models/_trial) 이 PC 개발 서버에서 ?local=1일 때만 */
const TRIAL_MODELS = ['_trial/runner1'];
const localOn = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('local');

/** 지금 고를 수 있는 모델 */
export const avatarModels = localOn ? [...OUR_MODELS, ...TRIAL_MODELS] : [...OUR_MODELS];
const LABELS = { 'meshy/headband': '머리띠 청년', 'meshy/ponytail': '포니테일 러너', '_trial/runner1': '무료 시험판' };
/** 화면에 보일 이름 @param {string} name */
export const avatarModelLabel = (name) => LABELS[name] ?? name;
