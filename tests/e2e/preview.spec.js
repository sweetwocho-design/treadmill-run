import { test, expect } from '@playwright/test';

// 캐릭터 미리보기 화면: 게임과 같은 코드로 제자리에서 뛰고, 캐릭터를 바꿀 수 있음
test('미리보기: 캐릭터가 뛰고, 바꾸기가 된다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/preview.html');
  await page.waitForFunction(() => window.__preview?.ready, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__preview.spm)).toBeGreaterThan(140); // 9km/h 달리기 박자
  await page.locator('#model-next').click();
  await expect(page.locator('#model-name')).toContainText('2/2 포니테일 러너');
  await page.waitForFunction(() => window.__preview.ready && window.__preview.model === 'meshy/ponytail');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'tests/e2e/screenshots/preview.png' });
  expect(errors).toEqual([]);
});
