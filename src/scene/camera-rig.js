import { CAMERA_BACK_M, CAMERA_HEIGHT_M, CAMERA_LOOK_AHEAD_M, CAMERA_LOOK_HEIGHT_M } from '../config.js';

/**
 * 러너 뒤 약간 위에서 따라가는 3인칭 카메라. 러너를 화면 아래쪽에 두고 위쪽은 다가오는 길을 보인다.
 * view='side'는 동작 확인용 옆 모습(?cam=side, 디버그 전용).
 * @param {import('three').PerspectiveCamera} camera
 * @param {'follow'|'side'} view
 */
export function createCameraRig(camera, view = 'follow') {
  return {
    /** @param {number} runnerX @param {number} distanceM */
    update(runnerX, distanceM) {
      const z = -distanceM;
      if (view === 'side') {
        camera.position.set(runnerX + 3.2, 0.9, z);
        camera.lookAt(runnerX, 0.8, z);
        return;
      }
      camera.position.set(runnerX, CAMERA_HEIGHT_M, z + CAMERA_BACK_M);
      camera.lookAt(runnerX, CAMERA_LOOK_HEIGHT_M, z - CAMERA_LOOK_AHEAD_M);
    },
  };
}
