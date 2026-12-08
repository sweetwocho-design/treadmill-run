import {
  CAMERA_BACK_M, CAMERA_FOV_BASE_DEG, CAMERA_FOV_SMOOTH_SEC, CAMERA_HEIGHT_M, CAMERA_LOOK_AHEAD_M,
  CAMERA_LOOK_HEIGHT_M,
} from '../config.js';
import { cameraFovDeg, cameraShakeM } from '../sim/motion.js';

/**
 * 러너 뒤 약간 위에서 따라가는 3인칭 카메라. 러너를 화면 아래쪽에 두고 위쪽은 다가오는 길을 보인다.
 * - 시야(FOV)는 속도에 따라 1초에 걸쳐 부드럽게 넓어진다.
 * - 러너의 출렁임은 따라가지 않는다(멀미 방지). 흔들림은 켰을 때만 아주 약하게 따로 더한다.
 * view='side'는 동작 확인용 옆 모습(?cam=side, 디버그 전용).
 * @param {import('three').PerspectiveCamera} camera
 * @param {'follow'|'side'} view
 */
export function createCameraRig(camera, view = 'follow') {
  const fovTau = CAMERA_FOV_SMOOTH_SEC / 3; // 1초 뒤 목표의 95%
  let fov = CAMERA_FOV_BASE_DEG;

  return {
    get fov() { return fov; },
    /**
     * @param {{ runnerX: number, distanceM: number, speedKmh: number, stepPhase: number,
     *           shake: boolean, dtSec: number }} s
     */
    update({ runnerX, distanceM, speedKmh, stepPhase, shake, dtSec }) {
      const z = -distanceM;
      if (view === 'side') {
        camera.position.set(runnerX + 3.2, 0.9, z);
        camera.lookAt(runnerX, 0.8, z);
        return;
      }
      const targetFov = cameraFovDeg(speedKmh);
      fov += (targetFov - fov) * (1 - Math.exp(-dtSec / fovTau));
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      const shakeY = cameraShakeM(stepPhase, shake);
      camera.position.set(runnerX, CAMERA_HEIGHT_M + shakeY, z + CAMERA_BACK_M);
      camera.lookAt(runnerX, CAMERA_LOOK_HEIGHT_M + shakeY, z - CAMERA_LOOK_AHEAD_M);
    },
  };
}
