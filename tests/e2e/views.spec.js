import { test, expect } from '@playwright/test';

test('설정에서 시점을 고르면 카메라가 바뀌고, 새로고침해도 유지된다', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  const followY = await page.evaluate(() => window.__game.cameraY);
  expect(followY).toBeCloseTo(2.2, 1);

  await page.locator('#btn-settings').click();
  await expect(page.locator('.seg[data-view="follow"]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('.seg[data-view="near"]').click();
  await expect(page.locator('.seg[data-view="near"]')).toHaveAttribute('aria-checked', 'true');
  await page.screenshot({ path: 'tests/e2e/screenshots/b-views-settings.png' });
  await page.locator('#btn-settings-close').click();
  await page.waitForFunction(() => window.__game.cameraView === 'near');
  await page.waitForFunction(() => Math.abs(window.__game.cameraY - 1.45) < 0.05);
  expect(await page.evaluate(() => window.__game.runnerVisible)).toBe(true);

  await page.locator('#btn-settings').click();
  await page.locator('.seg[data-view="eye"]').click();
  await page.locator('#btn-settings-close').click();
  await page.waitForFunction(() => window.__game.cameraView === 'eye');
  // 키 170cm × 0.93 = 약 1.58m 눈높이, 캐릭터는 숨김
  await page.waitForFunction(() => Math.abs(window.__game.cameraY - 1.581) < 0.05);
  expect(await page.evaluate(() => window.__game.runnerVisible)).toBe(false);

  await page.reload();
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  expect(await page.evaluate(() => window.__game.cameraView)).toBe('eye');
});

for (const view of ['follow', 'near', 'eye']) {
  test(`시점 ${view}: 9km/h로 달릴 때 화면 캡처, 30fps·그리기 예산 유지`, async ({ page }) => {
    await page.addInitScript((v) => localStorage.setItem('treadmill-run.settings', JSON.stringify({ cameraView: v })), view);
    await page.goto('/?debug=1&speed=9');
    await page.waitForFunction(() => window.__game?.renderCount > 60);
    const { drawCalls, triangles, fov } = await page.evaluate(() => window.__game);
    console.log(`${view}: draw ${drawCalls}, 삼각형 ${triangles}, 시야 ${fov.toFixed(1)}°`);
    expect(drawCalls).toBeLessThanOrEqual(30);
    expect(triangles).toBeLessThanOrEqual(30000);
    await page.screenshot({ path: `tests/e2e/screenshots/b-view-${view}-9.png` });
  });
}
