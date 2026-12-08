import { test, expect } from '@playwright/test';

test('렌더는 초당 30번을 넘지 않는다', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 0);
  await page.waitForTimeout(1000);

  const before = await page.evaluate(() => window.__game.renderCount);
  await page.waitForTimeout(5000);
  const after = await page.evaluate(() => window.__game.renderCount);

  const perSecond = (after - before) / 5;
  console.log(`측정 fps: ${perSecond.toFixed(1)}`);
  expect(perSecond).toBeGreaterThan(0);
  expect(after - before).toBeLessThanOrEqual(155); // 5초 × 31
});

test('디버그 없이 열면 상태를 노출하지 않는다', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game)).toBeUndefined();
});
