// 고를 수 있는 내 캐릭터 목록. BL4NK 평상복은 시험용: 라이선스 확인 전이라 모델 파일을 올리지 않고
// (public/models/_local, gitignore) 이 PC 개발 서버에서 주소에 ?local=1을 붙였을 때만 목록에 나옴 (2026-12-11 사용자 결정).
import { AVATAR } from '../config.js';

export const LOCAL_AVATAR_MODELS = ['bl4nk/male-hoodie', 'bl4nk/female-casual', 'bl4nk/male-casual', 'bl4nk/male-beach'];

const localOn = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('local');

/** 지금 고를 수 있는 모델 (시험 모델이 켜지면 앞에) */
export const avatarModels = localOn ? [...LOCAL_AVATAR_MODELS, ...AVATAR.models] : AVATAR.models;
/** 화면에 보일 이름 @param {string} name */
export const avatarModelLabel = (name) => name.replace('bl4nk/', 'BL4NK ');
