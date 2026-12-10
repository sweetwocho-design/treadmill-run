import { test, expect } from '@playwright/test';

async function cameraYRange(page) {
  const ys = [];
  for (let i = 0; i < 30; i++) {
    ys.push(await page.evaluate(() => window.__game.cameraY));
    await page.waitForTimeout(33);
  }
  return Math.max(...ys) - Math.min(...ys);
}

test('출발 전 시야 55°, 20km/h로 달리면 1초 넘어 63° 가까이 넓어진다', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 10);
  expect(await page.evaluate(() => window.__game.fov)).toBeCloseTo(55, 0);

  await page.goto('/?debug=1&speed=20');
  await page.waitForFunction(() => window.__game?.renderCount > 60);
  const fov = await page.evaluate(() => window.__game.fov);
  expect(fov).toBeGreaterThan(62);
  expect(fov).toBeLessThanOrEqual(63.01);
  await page.screenshot({ path: 'tests/e2e/screenshots/t8-fov-20.png' });
});

test('흔들림 켜면 카메라가 약하게(≤1.5cm) 흔들리고, 끄면 0', async ({ page }) => {
  await page.goto('/?debug=1&speed=10');
  await page.waitForFunction(() => window.__game?.renderCount > 30);
  const on = await cameraYRange(page);
  expect(on).toBeGreaterThan(0.005);
  expect(on).toBeLessThanOrEqual(0.0151);

  // 달리는 중엔 설정 버튼이 숨겨지므로, 설정에 '끔'을 저장하고 다시 연다
  await page.evaluate(() => localStorage.setItem('treadmill-run.settings', JSON.stringify({ cameraShake: false })));
  await page.reload();
  await page.waitForFunction(() => window.__game?.renderCount > 30);
  expect(await cameraYRange(page)).toBe(0);
});

test('흔들림 끔은 새로고침 후에도 유지되고 다시 켤 수 있다', async ({ page }) => {
  await page.goto('/');
  const btn = page.locator('#toggle-shake');
  await page.locator('#btn-settings').click();
  await expect(btn).toHaveText('켬');
  await btn.click();
  await expect(btn).toHaveText('끔');
  await page.reload();
  await page.locator('#btn-settings').click();
  await expect(btn).toHaveText('끔');
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await btn.click();
  await expect(btn).toHaveText('켬');
  await page.screenshot({ path: 'tests/e2e/screenshots/t8-toggle.png' });
});
