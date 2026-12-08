import { test, expect } from '@playwright/test';

const FOOD_KCAL = { 바나나: 90, 삼각김밥: 200, 닭다리: 200, 피자: 280, 공깃밥: 300, 떡볶이: 480, 라면: 500 };

test('몸무게 70kg으로 5km 완주 → 음식으로 보여 주고, 개수 × 음식 칼로리 ≈ 계산값', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('treadmill-run.settings', JSON.stringify({ weightKg: 70 })));
  await page.goto('/?debug=1&speed=8&timescale=120');
  await expect(page.locator('#overlay-finish')).toBeVisible({ timeout: 30000 });
  const kcal = await page.evaluate(() => window.__game.kcal);
  console.log(`8km/h 70kg 5km: ${kcal.toFixed(0)}kcal`);
  expect(kcal).toBeGreaterThan(370);
  expect(kcal).toBeLessThan(420);

  const text = await page.locator('#food-text').textContent();
  console.log(`완주 화면: ${await page.locator('#food-emoji').textContent()} ${text}`);
  const m = text.match(/^(\S+) ([\d.]+|반)(\S+)만큼 태웠어요$/);
  expect(m, text).toBeTruthy();
  const count = m[2] === '반' ? 0.5 : Number(m[2]);
  expect(Math.abs(count * FOOD_KCAL[m[1]] - kcal)).toBeLessThanOrEqual(FOOD_KCAL[m[1]] * 0.25 + 1);
  await expect(page.locator('#food-emoji')).not.toBeEmpty();
  await page.screenshot({ path: 'tests/e2e/screenshots/t-food-finish.png' });
});

test('몸무게를 안 넣으면 음식 대신 넣어 보라는 안내', async ({ page }) => {
  await page.goto('/?debug=1&speed=25&timescale=60');
  await expect(page.locator('#overlay-finish')).toBeVisible({ timeout: 25000 });
  await expect(page.locator('#food-text')).toHaveText('설정에서 몸무게를 넣으면 태운 칼로리를 음식으로 보여 드려요');
  await expect(page.locator('#food-emoji')).toBeEmpty();
});

test('설정: 몸무게는 처음 — 이고, +를 누르면 60kg부터, 저장된다', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await expect(page.locator('#weight-value')).toHaveText('—');
  await page.locator('#btn-weight-plus').click();
  await expect(page.locator('#weight-value')).toHaveText('60');
  for (let i = 0; i < 12; i++) await page.locator('#btn-weight-plus').click();
  await expect(page.locator('#weight-value')).toHaveText('72');
  await expect(page.locator('#weight-unit')).toBeVisible();
  await page.screenshot({ path: 'tests/e2e/screenshots/t-weight-settings.png' });
  await page.reload();
  await page.locator('#btn-settings').click();
  await expect(page.locator('#weight-value')).toHaveText('72');
});
