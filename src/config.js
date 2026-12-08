// 조절 값은 모두 여기서 바꾼다. 트레드밀 시험 뒤 숫자만 고쳐 다시 맞춘다. (SPEC §2.3)

// ── 성능·발열 (SPEC §3.8)
export const TARGET_FPS = 30;
export const MAX_PIXEL_RATIO = 1.5;

// ── 화면·시야 (SPEC §3.3, §3.4)
export const SKY_COLOR = 0x8ecae6;
export const VIEW_DISTANCE_M = 120; // 시야 거리. 그 너머는 안개로 사라짐
export const FOG_NEAR_M = 60;
export const CAMERA_NEAR_M = 0.1;
export const CAMERA_FOV_BASE_DEG = 55;
