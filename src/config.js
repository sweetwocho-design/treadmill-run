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
// 바닥 무늬: 지나가는 무늬가 속도감을 만든다. 칸 길이가 짧을수록 촘촘(빠르게 느껴짐)
export const GROUND = {
  asphaltTileM: 4, // 아스팔트 결 한 칸(길이 방향)
  sidewalkTileM: 1, // 보도블록 0.5m × 2
  grassTileM: 4, // 잔디 깎은 줄 2m + 2m
  anisotropy: 1, // 끔. 2만 돼도 CPU 렌더에서 프레임·터치가 느려짐(클릭 43→199ms). 속도감은 가까운 바닥이 만들므로 먼 바닥 선명도보다 발열·배터리 우선
};

// ── 카메라 (SPEC §3.3)
export const CAMERA_BACK_M = 4.0;
export const CAMERA_HEIGHT_M = 2.2;
export const CAMERA_LOOK_AHEAD_M = 6;
export const CAMERA_LOOK_HEIGHT_M = 0.6;
export const CAMERA_FOV_MAX_DEG = 63; // 이 속도 이상에서 시야가 가장 넓음
export const CAMERA_FOV_FULL_SPEED_KMH = 20;
export const CAMERA_FOV_SMOOTH_SEC = 1; // 시야 변화는 이 시간에 걸쳐 부드럽게
export const CAMERA_SHAKE_M = 0.015; // 걸음 박자에 맞춘 상하 흔들림 최대 폭 (멀미 방지로 아주 약하게)

// 시점 모드 (레이싱 게임처럼 골라 쓰기). 눈이 낮고 시야가 넓을수록 바닥이 빨리 흘러 속도감이 커진다.
//   backM: 러너 뒤 거리(음수면 러너 머리 위치), heightM: 카메라 높이, fov: [정지, 20km/h 이상]
//   eye 시점의 높이는 설정의 키 × eyeHeightRatio (실제 내 눈높이)
export const CAMERA_VIEWS = {
  follow: { label: '기본', backM: CAMERA_BACK_M, heightM: CAMERA_HEIGHT_M, lookAheadM: CAMERA_LOOK_AHEAD_M, lookHeightM: CAMERA_LOOK_HEIGHT_M, fov: [CAMERA_FOV_BASE_DEG, CAMERA_FOV_MAX_DEG], showRunner: true },
  near: { label: '가까이', backM: 2.6, heightM: 1.45, lookAheadM: 8, lookHeightM: 0.9, fov: [62, 72], showRunner: true },
  eye: { label: '내 눈', backM: 0, heightM: 0, eyeHeightRatio: 0.93, lookAheadM: 12, lookHeightM: -0.25, fov: [68, 80], showRunner: false },
};
export const CAMERA_VIEW_ORDER = ['follow', 'near', 'eye'];

// ── 걸음 모델 (SPEC §3.1) — 트레드밀 시험(T1) 후 여기 숫자만 조절
export const REF_HEIGHT_M = 1.70; // 케이던스표 기준 키
export const DEFAULT_HEIGHT_M = 1.70;
export const HEIGHT_CM = { min: 140, max: 210, default: 170 }; // 설정 화면에서 고르는 키
export const WEIGHT_KG = { min: 30, max: 200, firstPick: 60 }; // 칼로리용(선택). 0 = 입력 안 함
export const AGE_YEARS = { min: 10, max: 90, firstPick: 35 }; // 최대심박 공식용(선택). 0 = 입력 안 함 → 35살 기준
export const MAX_HR_BPM = { min: 120, max: 230 }; // 최대심박 직접 입력. 0 = 자동(나이·성별 공식)
/** [속도 km/h, 케이던스 spm] — 키 170cm 기준, 사이는 선형 보간. 걸음 길이가 속도에 단조 증가하도록 맞춤 */
export const CADENCE_TABLE = [
  [3, 100], [5, 118], [6.5, 138], // 걷기 → 빠른 걸음
  [7, 148], [8, 163], [10, 170], [12, 176], [15, 185], [20, 195], [25, 200], // 달리기
];
export const GAIT_WALK_TO_BRISK_KMH = [5.0, 5.5]; // 이 사이에서 걷기 → 빠른 걸음 섞어 전환
export const GAIT_BRISK_TO_RUN_KMH = [6.5, 7.0]; // 이 사이에서 빠른 걸음 → 달리기
/** 한 발이 땅에 닿아 있는 비율(한 주기 중). 0.5 넘으면 두 발이 동시에 닿는 순간이 있음(걷기).
 *  C1 다듬기(2026-12-11): 짧은 블록 다리로 닿도록 실제보다 짧게 → 통통 튀는 느낌. 발소리 박자·발 고정은 그대로 */
export const STANCE_RATIO = { walk: 0.45, brisk: 0.36, run: 0.22 };
export const FOOT_LIFT_M = { walk: 0.06, brisk: 0.08, run: 0.13 };
export const CADENCE_SMOOTH_SEC = 0.5; // 속도가 바뀌면 이 시간에 걸쳐 박자가 따라감

// C1 블록 몸 (2.6등신, 키 약 1.38m — 메이플스토리2·동물의숲 *느낌*): 둥근 큰 머리 + 머리카락 덩어리 + 작은 몸통 + 짧고 굵은 다리 + 긴 팔과 손.
// 발 위치는 걸음 모델(실제 보폭) 그대로 → 다리가 모자라면 다리 블록이 그만큼 늘어난다(발 미끄러짐 0).
export const RUNNER = {
  hipHeightM: 0.46, // 엉덩이 관절 높이(선 자세, 무릎 살짝 굽음) = 몸통 그룹 원점
  torsoSize: [0.38, 0.36, 0.26], // 폭·높이·두께 (엉덩이에서 위로)
  torsoRoundM: 0.05,
  neckM: 0,
  headSize: [0.56, 0.52, 0.5], // 폭·높이·두께
  headRoundM: 0.15, // 머리 모서리 둥글기
  // 머리카락: 머리보다 조금 크게 덮는 덩어리 (머리 아래 끝 기준). 정수리 덮개 + 뒷머리. 모양 고르기는 C3
  hairCap: { size: [0.6, 0.32, 0.56], y: 0.25, z: 0.015, round: 0.15 }, // y: 아래 끝 높이 → 앞에선 이마 위로 앞머리
  hairBack: { size: [0.6, 0.42, 0.16], y: 0.1, z: 0.2, round: 0.07 },
  footSize: [0.16, 0.1, 0.26], // 폭·높이·길이
  footSpreadM: 0.1, // 몸 가운데에서 좌우로 (다리도 같은 자리)
  ankleM: 0.07, // 발바닥 → 발목 높이
  ankleBackM: 0.04, // 발목은 발 가운데보다 조금 뒤(+z)
  thighM: 0.2,
  shinM: 0.2,
  legThickM: 0.16,
  shoulderHeightM: 0.31, // 몸통 그룹 안 높이 (엉덩이 위)
  shoulderSpreadM: 0.25,
  upperArmM: 0.21,
  forearmM: 0.17,
  armThickM: 0.12,
  handSize: 0.13, // 손 (정육면체, 아래팔 끝)
  bodyColor: 0xff8a3d, // 내 윗옷 (친구는 사람마다 색)
  skinColor: 0xffd2a8,
  hairColor: 0x8a5a3c, // 기본 머리카락 (C3에서 고르기)
  pantsColor: 0x2f3e5c,
  shoeColor: 0xf4f6fa,
  stopBlendSec: 0.3, // 멈추면 이 시간 안에 선 자세로
};
// C-A 시험: Kenney Mini Characters(CC0) 모델 (public/models/kenney). 블록 몸은 설정에서 고를 수 있게 남김
export const AVATAR = {
  model: 'character-male-e', // 처음 캐릭터 (설정 "캐릭터 바꾸기"로 아래 목록을 차례로)
  models: ['character-male-e', 'character-female-f', 'character-male-a', 'character-female-a', 'character-male-c', 'character-female-e',
    'character-male-f', 'character-female-b', 'character-male-d', 'character-female-c', 'character-male-g', 'character-female-d', 'character-male-b'],
  heightM: 1.3,
  facingY: Math.PI, // 모델 앞(+z)을 길 앞(-z)으로
  clipPhaseOffset: 0, // 동작 박자를 발 디딤에 맞추는 위상 보정 (0~1)
  bibScale: 0.6, // 배번표 크기 (블록 몸 대비)
  bibY: 0.065, // 몸통 뼈 안 높이 (모델 원래 단위, 머리에 안 가리게)
  bibZ: -0.17, // 몸통 뼈 안 뒤쪽 (모델 원래 단위, 뒤 = -z)
};
/** 머리 꼭대기 높이 (선 자세, 머리카락 포함) */
export const RUNNER_TOP_M = RUNNER.hipHeightM + RUNNER.torsoSize[1] + RUNNER.neckM
  + Math.max(RUNNER.headSize[1], RUNNER.hairCap.y + RUNNER.hairCap.size[1]);
/** 팔꿈치 굽힘(도) — 동작별. 블록 몸은 덜 굽혀 뒤에서도 팔이 길게 보이게 */
export const ELBOW_BEND_DEG = { walk: 10, brisk: 45, run: 40 };

// ── 몸 반동 (SPEC §3.2). 걷기·빠른 걸음은 고정값, 달리기는 [속도 km/h, 값] 표(사이 보간, 끝은 고정)
export const MOTION = {
  bounceM: { walk: 0.02, brisk: 0.03, run: [[8, 0.06], [15, 0.08]] }, // 상하 출렁임
  leanDeg: { walk: 1, brisk: 2, run: [[8, 4], [15, 10], [25, 12]] }, // 상체 앞숙임
  armSwingDeg: { walk: 12, brisk: 30, run: [[8, 25], [15, 45], [25, 50]] }, // 팔치기 앞뒤 최대
};
/** 과장 정도: 1.0 = 실제, 1.5 = 크게. 출렁임·숙임·팔치기에만 적용 (발 박자·풍경 속도는 항상 실제) */
export const MOTION_EXAGGERATION = 1.0;

// ── 속도 입력 (SPEC §3.5)
export const SPEED_MIN_KMH = 0;
export const SPEED_MAX_KMH = 25; // 사람이 낼 수 없는 속도는 거부
export const SPEED_DEFAULT_KMH = 8;
export const SPEED_HOLD_DELAY_MS = 500; // 이만큼 누르고 있으면 연속 변경
export const SPEED_HOLD_REPEAT_MS = 100; // 0.1km/h씩 → 초당 1.0km/h

// ── 목표 케이던스 (SPEC §3.1.1)
export const CADENCE_TARGET_MIN_SPM = 100;
export const CADENCE_TARGET_MAX_SPM = 210;

// ── 발소리 (SPEC §3.7) — Web Audio 합성, 파일 없음
export const FOOTSTEP = {
  volume: 0.6, // 0~1 (설정 화면은 T12)
  lookaheadSec: 0.12, // 다음 디딤이 이 시간 안이면 오디오 시계로 미리 예약 (30fps 흔들림 없이 정확한 박자)
  lengthSec: 0.05,
  lowpassHz: { left: 950, right: 820 }, // 좌우 소리 살짝 다르게
  thumpHz: 85, // 바닥 울림
};

// ── 코스 (0단계: 평평한 직선 5km)
export const COURSE_LENGTH_M = 5000;

// ── 같이 달리기 (1단계 A, 기획 8장)
export const NET = {
  sendIntervalSec: 1, // 달리는 중 내 상태를 보내는 간격
  staleSec: 5, // 이만큼 소식이 없으면 "연결 끊김" 표시 (친구는 마지막 속도로 계속 달리는 것처럼 보임)
  correctionPerSec: 1, // 보이는 거리와 예상 거리의 차이를 1초에 이 비율만큼 메움
  maxCorrectionMps: 1.5, // 메우는 속도 상한 (친구가 갑자기 빨라져 보이지 않게)
  snapM: 15, // 차이가 이보다 크면(다시 연결 등) 바로 그 자리로
  presenceHeartbeatSec: 2, // 가짜 연결: 살아 있다는 신호 간격
  presenceTimeoutSec: 6, // 가짜 연결: 이만큼 신호가 없으면 방에서 나간 것으로
};
export const FRIENDS = {
  maxVisible: 7, // 화면에 그리는 친구 수 상한 (발열). 많으면 나와 가까운 순
  behindM: 20, // 이보다 뒤에 있으면 안 그림
  aheadM: 120, // 이보다 앞이면 안 그림 (시야 거리)
  laneX: [0.55, 2.95, -0.65, -1.85, -3.0, -0.05, -1.25], // 친구 자리(차선 안 x). 내 자리(RUNNER_LANE_X 1.75)는 비워 둠 → 같은 거리여도 몸이 겹치지 않음
  colors: [0x4cc9f0, 0x80ed99, 0xf72585, 0xffd166, 0x9b5de5, 0x06d6a0, 0xef476f, 0x118ab2],
  heightM: 1.70, // 친구 키를 아직 모를 때
  // 내 앞을 가리는 친구는 희미하게: 화면에서 내 캐릭터와 겹치고 카메라에 더 가까우면 / 카메라에 너무 붙으면
  ghostOpacity: 0.28,
  ghostNearM: 1.2, // 카메라에서 이보다 가까운 친구는 (내 눈 시점 등) 희미하게
};
// 배번표: 몸통 등에 붙임 (ideas §12). 번호 자리에 닉네임(+숫자). 색 꾸미기는 나중(보상·꾸미기 단계)
export const BIB = {
  widthM: 0.3,
  heightM: 0.22,
  centerYM: 0.2, // 몸통 그룹 안 높이 (엉덩이 = 0, 몸통 등 가운데)
  texW: 256, // 배번표 한 장 그림 크기(px)
  texH: 188,
  atlasRows: 16, // 친구 배번표를 한 장에 모아 그리는 칸 수 (InstancedMesh 하나로 그리려고)
  paper: '#ffffff',
  ink: '#1d2433',
  staleInk: '#9aa3b2', // 연결 끊긴 친구
  zoneFramePx: 16, // 친구 심박 단계 색 테두리 두께(px, 한 장 256×188 기준) (B4)
};
export const ROOM = {
  countdownSec: 5, // 방장이 출발을 누르면 이만큼 뒤에 모두 같이 출발
  nicknameMax: 8, // 닉네임 글자 수 (배번표에 크게 들어가게)
  bibMaxDigits: 4, // 배번표 번호 자리수. 비우면 자동으로 1~9999
};
// 트레드밀 가속: 실제 벨트처럼 출발·이어달리기 때 0에서 설정 속도까지 서서히 (화면이 내 몸보다 앞서가지 않게)
export const TREADMILL = {
  accelKmhPerSec: 1.0, // 1초에 이만큼 빨라짐 (8km/h까지 약 8초). 트레드밀 시험 뒤 조절
};
// 시계 맞추기: 기기마다 시계가 달라 같은 "출발 시각"도 실제론 어긋난다 → 방에 들어갈 때 신호를 주고받아 차이를 잰다
export const CLOCK_SYNC = {
  samples: 5, // 사람마다 이만큼 주고받아 가장 빨리 돌아온 것(지연이 가장 적은 것)을 쓴다
};
// 응원 버튼 (기획 8장): 누르면 같은 방 친구 화면에 표시 + 박수 소리
export const CHEER = {
  // 실시간 방송 반응처럼 마음껏 눌러도 됨. 대신 서버로는 잠깐 모았다가 한 번에 ("❤️ 5번")
  batchSec: 0.4,
  maxPerBatch: 10, // 한 번에 보내는 최대 개수 (이상한 값이 와도 이만큼만 띄움)
  burstGapMs: 110, // 묶여 온 응원을 이 간격으로 하나씩 띄움
  showSec: 1.6, // 빠르게 떠올랐다 사라지는 시간
  pickerCloseSec: 4, // 마지막으로 누르고 이만큼 안 누르면 칸이 닫힘
  maxFloats: 8, // 한꺼번에 떠 있는 개수 상한 (여럿이 연타해도 길·내 캐릭터를 덮지 않게)
  // 5가지 = 한 줄에 크게 들어가고 바로 고를 수 있는 수, 감정이 겹치지 않게 (사용자 결정 2026-12-09). 첫 번째가 기본
  kinds: [
    { id: 'heart', emoji: '❤️', label: '좋아요' },
    { id: 'smile', emoji: '😄', label: '웃음' },
    { id: 'party', emoji: '🎉', label: '축하' },
    { id: 'hundred', emoji: '💯', label: '최고' },
    { id: 'clap', emoji: '👏', label: '박수' },
  ],
};
// 속도 숫자판: 속도 숫자를 누르면 트레드밀 숫자 버튼처럼 정수 속도를 한 번에 (사용자 요청 2026-12-09: 1~15, 한 줄에 5개씩 3줄)
export const SPEED_PAD = {
  maxKmh: 15,
  perRow: 5,
  closeSec: 5, // 안 고르면 저절로 닫힘
};
// 지나칠 때 자동 응원 (사용자 결정 2026-12-09): 앞지른 사람은 파이팅, 추월당한 사람은 박수.
// 이미 주고받는 위치로 각자 계산 → 서버 메시지 0개
export const PASS = {
  bandM: 1, // 이만큼 확실히 앞서야 "지나갔다"로 침 (나란히 엎치락뒤치락할 때 계속 터지지 않게)
  cooldownSec: 30, // 같은 사람과는 이 시간에 한 번만 (페이스가 비슷한 사람)
  minGapSec: 2, // 누구와든 반응 사이 최소 간격 (사람이 많을 때)
  jumpM: 10, // 한 번에 이만큼 넘게 바뀌면(늦게 들어와 위치를 맞춤 등) 지나간 걸로 안 침
  gestureSec: 1.6, // 손동작·말풍선 시간
};
// 심박 5단계 (기획서 7장, 갤럭시 명칭). 최대심박 대비 % 경계
export const HEART = {
  zoneStartPct: [50, 60, 70, 80, 90], // 1~5단계가 시작하는 % (50% 미만 = 0단계 "준비")
  zoneNames: ['준비', '저강도', '체중 조절', '유산소', '무산소', '최대'],
  zoneColors: ['#9aa4b2', '#7cc6ff', '#4fd18b', '#ffd23f', '#ff8a3d', '#ff4d5e'], // 0~5단계 점 색 (회색→파랑→초록→노랑→주황→빨강)
  avgSec: 10, // 이 시간 평균으로 단계를 정함 (손목 심박 들쭉날쭉)
  holdSec: 5, // 새 단계가 이만큼 유지돼야 바꿈 (깜빡임 방지)
  lostSec: 20, // 마지막 심박 뒤 이만큼 안 오면 "심박 끊김". 그 전엔 마지막 단계·숫자 유지 (워치가 5~10초씩 자주 빔, 2026-12-11 사용자 관찰)
  validBpm: [30, 240], // 이 밖의 값은 센서 오류로 보고 버림
  defaultAge: 35, // 나이를 안 넣었을 때
  learnHoldSec: 30, // B5 최대심박 자동 학습: 이만큼 내내 유지된 심박만 인정 (순간 튀는 값 무시)
};
// 전용 워치 앱 (W1)
export const WATCH = {
  staleSec: 10, // 이만큼 심박이 안 오면 "워치에서 시작을 눌러요"로 돌아감
};
