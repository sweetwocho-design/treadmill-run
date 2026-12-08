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

// ── 길과 속도 단서 — 실제 간격 (SPEC §3.4). 앞쪽 = -z 방향, 거리 d → z = -d
export const ROAD_WIDTH_M = 7; // 2차선
export const SIDEWALK_WIDTH_M = 2.5;
export const RUNNER_LANE_X = 1.75; // 오른쪽 차선 가운데
export const SCENERY_BEHIND_M = 20;
export const SCENERY_AHEAD_M = VIEW_DISTANCE_M;
export const LANE_DASH_LENGTH_M = 3;
export const LANE_DASH_SPACING_M = 8; // 칠 3m + 빈칸 5m
export const TREE_SPACING_M = 8;
export const TREE_X_M = ROAD_WIDTH_M / 2 + 1.6;
export const LAMP_SPACING_M = 30; // 양쪽 엇갈림 (오른쪽은 반 칸 밀림)
export const LAMP_X_M = ROAD_WIDTH_M / 2 + 0.4;
export const DISTANCE_MARK_SPACING_M = 500;

// ── 카메라 (SPEC §3.3)
export const CAMERA_BACK_M = 4.0;
export const CAMERA_HEIGHT_M = 2.2;
export const CAMERA_LOOK_AHEAD_M = 6;
export const CAMERA_LOOK_HEIGHT_M = 0.6;

// ── 임시: 속도 입력(T6) 전까지 고정 속도
export const TEMP_SPEED_KMH = 8;
