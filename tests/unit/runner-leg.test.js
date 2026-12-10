// C1 블록 몸: 두 마디 다리가 걸음 모델의 발목 자리에 정확히 닿는지 (발 미끄러짐 0의 전제)
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { RUNNER } from '../../src/config.js';
import { buildRunnerRig, solveLeg } from '../../src/scene/runner.js';

/** 정강이 아래 끝(발목)의 월드 위치 */
function ankleOf(rig, leg) {
  rig.group.updateMatrixWorld(true);
  return new THREE.Vector3(0, -0.5, 0).applyMatrix4(leg.shin.matrixWorld);
}

describe('solveLeg', () => {
  const cases = [
    ['선 자세', RUNNER.hipHeightM, RUNNER.ankleM, 0.04],
    ['발이 앞 (8km/h 끝)', RUNNER.hipHeightM + 0.05, RUNNER.ankleM, -0.31],
    ['발이 뒤로 들림', RUNNER.hipHeightM + 0.05, RUNNER.ankleM + 0.16, 0.35],
    ['15km/h 끝: 다리가 모자라 늘어남', RUNNER.hipHeightM + 0.08, RUNNER.ankleM, -0.51],
  ];
  for (const [name, hipY, ankleY, ankleZ] of cases) {
    it(`${name}: 발목이 목표 자리 (1mm 안)`, () => {
      const rig = buildRunnerRig();
      solveLeg(rig.leftLeg, hipY, ankleY, ankleZ);
      const a = ankleOf(rig, rig.leftLeg);
      expect(a.y).toBeCloseTo(ankleY, 3);
      expect(a.z).toBeCloseTo(ankleZ, 3);
    });
  }

  it('무릎은 앞(-z)으로 굽는다', () => {
    const rig = buildRunnerRig();
    solveLeg(rig.leftLeg, RUNNER.hipHeightM, RUNNER.ankleM + 0.1, 0);
    rig.group.updateMatrixWorld(true);
    const knee = new THREE.Vector3().setFromMatrixPosition(rig.leftLeg.knee.matrixWorld);
    expect(knee.z).toBeLessThan(-0.05);
  });

  it('닿으면 늘이지 않고, 모자랄 때만 늘인다', () => {
    const rig = buildRunnerRig();
    expect(solveLeg(rig.leftLeg, RUNNER.hipHeightM, RUNNER.ankleM, 0)).toBe(1);
    expect(solveLeg(rig.leftLeg, RUNNER.hipHeightM, RUNNER.ankleM, -0.51)).toBeGreaterThan(1);
  });
});
