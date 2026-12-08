import { CAMERA_FOV_BASE_DEG, CAMERA_FOV_SMOOTH_SEC, CAMERA_VIEWS } from '../config.js';
import { cameraFovDeg, cameraShakeM } from '../sim/motion.js';

/**
 * 러너를 따라가는 카메라. 시점(follow 기본 / near 가까이 / eye 내 눈)은 설정에서 고른다.
 * - 시야(FOV)는 속도에 따라 1초에 걸쳐 부드럽게 넓어진다(시점마다 범위가 다름).
 * - 러너의 출렁임은 따라가지 않는다(멀미 방지). 흔들림은 켰을 때만 아주 약하게 따로 더한다.
 * debugSide=true면 동작 확인용 옆 모습(?cam=side, 디버그 전용).
 * @param {import('three').PerspectiveCamera} camera
 * @param {boolean} debugSide
 */
export function createCameraRig(camera, debugSide = false) {
  const fovTau = CAMERA_FOV_SMOOTH_SEC / 3; // 1초 뒤 목표의 95%
  let fov = CAMERA_FOV_BASE_DEG;
  let view = CAMERA_VIEWS.follow;

  return {
    get fov() { return fov; },
    /** @param {keyof typeof CAMERA_VIEWS} name */
    setView(name) {
      const next = CAMERA_VIEWS[name] ?? CAMERA_VIEWS.follow;
      if (next !== view) fov = cameraFovDeg(0, next.fov); // 시점을 바꾸면 시야는 새 범위에서 시작
      view = next;
    },
    get showRunner() { return debugSide || view.showRunner; },
    /**
     * @param {{ runnerX: number, distanceM: number, speedKmh: number, stepPhase: number,
     *           shake: boolean, dtSec: number, userHeightM: number }} s
     */
    update({ runnerX, distanceM, speedKmh, stepPhase, shake, dtSec, userHeightM }) {
      const z = -distanceM;
      if (debugSide) {
        camera.position.set(runnerX + 3.2, 0.9, z);
        camera.lookAt(runnerX, 0.8, z);
        return;
      }
      const targetFov = cameraFovDeg(speedKmh, view.fov);
      fov += (targetFov - fov) * (1 - Math.exp(-dtSec / fovTau));
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      const shakeY = cameraShakeM(stepPhase, shake);
      const height = view.eyeHeightRatio ? userHeightM * view.eyeHeightRatio : view.heightM;
      const lookY = view.eyeHeightRatio ? height + view.lookHeightM : view.lookHeightM;
      camera.position.set(runnerX, height + shakeY, z + view.backM);
      camera.lookAt(runnerX, lookY + shakeY, z - view.lookAheadM);
    },
  };
}
