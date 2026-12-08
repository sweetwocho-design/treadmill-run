import { test, expect } from '@playwright/test';

test('세로 폰 화면에서 캔버스가 뜨고 콘솔 에러가 없다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/');
  const canvas = page.locator('#scene');
  await expect(canvas).toBeVisible();

  const box = await canvas.boundingBox();
  expect(box.width).toBe(412);
  expect(box.height).toBeGreaterThan(800);

  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tests/e2e/screenshots/t1-smoke.png' });
  expect(errors).toEqual([]);
});
