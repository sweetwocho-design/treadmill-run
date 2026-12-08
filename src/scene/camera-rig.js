import { CAMERA_BACK_M, CAMERA_HEIGHT_M, CAMERA_LOOK_AHEAD_M, CAMERA_LOOK_HEIGHT_M } from '../config.js';

/**
 * 러너 뒤 약간 위에서 따라가는 3인칭 카메라. 러너를 화면 아래쪽에 두고 위쪽은 다가오는 길을 보인다.
 * @param {import('three').PerspectiveCamera} camera
 */
export function createCameraRig(camera) {
  return {
    /** @param {number} runnerX @param {number} distanceM */
    update(runnerX, distanceM) {
      const z = -distanceM;
      camera.position.set(runnerX, CAMERA_HEIGHT_M, z + CAMERA_BACK_M);
      camera.lookAt(runnerX, CAMERA_LOOK_HEIGHT_M, z - CAMERA_LOOK_AHEAD_M);
    },
  };
}
