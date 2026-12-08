import { test, expect } from '@playwright/test';

test('길과 풍경이 보이고, 카메라가 실제 속도(8km/h)로 앞으로 간다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?debug=1&speed=8');
  await page.waitForFunction(() => window.__game?.renderCount > 5);

  const t0 = await page.evaluate(() => ({ z: window.__game.cameraZ, t: performance.now() }));
  await page.waitForTimeout(3000);
  const t1 = await page.evaluate(() => ({ z: window.__game.cameraZ, t: performance.now() }));

  const movedM = t0.z - t1.z; // 앞 = -z
  const expectedM = (8 / 3.6) * ((t1.t - t0.t) / 1000);
  console.log(`이동 ${movedM.toFixed(2)}m / 기대 ${expectedM.toFixed(2)}m`);
  expect(Math.abs(movedM - expectedM) / expectedM).toBeLessThan(0.1);

  const { drawCalls, triangles } = await page.evaluate(() => window.__game);
  console.log(`draw call ${drawCalls}, 삼각형 ${triangles}`);
  expect(drawCalls).toBeLessThanOrEqual(30);
  expect(triangles).toBeLessThanOrEqual(30000);

  await page.screenshot({ path: 'tests/e2e/screenshots/t3-road.png' });
  expect(errors).toEqual([]);
});

test('오래 달려도 차선 점선은 길 방향 그대로다 (회전 없음)', async ({ page }) => {
  await page.goto('/?debug=1&speed=20');
  await page.waitForFunction(() => window.__game?.renderCount > 120); // 점선이 여러 번 재배치된 뒤
  const rotated = await page.evaluate(() => window.__game.dashRotation);
  expect(rotated).toBeLessThan(1e-6);
  await page.screenshot({ path: 'tests/e2e/screenshots/t8-dashes-after-run.png' });
});
