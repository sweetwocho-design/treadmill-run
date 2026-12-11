import { test, expect } from '@playwright/test';

// 캐릭터 미리보기 화면: 게임과 같은 코드로 제자리에서 뛰고, 캐릭터·비율을 바꿀 수 있음
test('미리보기: 캐릭터가 뛰고, 바꾸기·비율 조절이 된다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/preview.html');
  await page.waitForFunction(() => window.__preview?.ready, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__preview.spm)).toBeGreaterThan(140); // 9km/h 달리기 박자
  await page.locator('#model-next').click();
  await expect(page.locator('#model-name')).toContainText('2/10 BL4NK female-casual');
  await expect(page.locator('details summary')).toBeHidden(); // 비율 늘리기는 KayKit만
  for (let i = 0; i < 3; i++) await page.locator('#model-next').click();
  await expect(page.locator('#model-name')).toContainText('5/10 Rogue');
  await page.locator('details summary').click();
  await page.locator('#legStretch').fill('2');
  await page.locator('#legStretch').dispatchEvent('change');
  await expect(page.locator('#values')).toContainText('다리 2 ');
  await page.waitForFunction(() => window.__preview.ready);
  await page.screenshot({ path: 'tests/e2e/screenshots/preview.png' });
  expect(errors).toEqual([]);
});
