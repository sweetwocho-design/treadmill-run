import { test, expect } from '@playwright/test';

test('출발 전에는 추천값(8km/h → 163)이 보이고, +/−로 내 목표를 정한다', async ({ page }) => {
  await page.goto('/');
  const panel = page.locator('#cadence-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('#cadence-value')).toHaveText('163');
  await expect(page.locator('#cadence-tag')).toHaveText('추천');
  await expect(page.locator('#btn-cadence-reset')).toBeHidden();

  // 속도를 바꾸면 추천값도 따라간다
  for (let i = 0; i < 20; i++) await page.locator('#btn-plus').click();
  await expect(page.locator('#cadence-value')).toHaveText('170');

  // 누르면 내 목표가 되고, 속도를 바꿔도 유지
  for (let i = 0; i < 5; i++) await page.locator('#btn-cadence-plus').click();
  await expect(page.locator('#cadence-value')).toHaveText('175');
  await expect(page.locator('#cadence-tag')).toHaveText('내 목표');
  for (let i = 0; i < 20; i++) await page.locator('#btn-minus').click();
  await expect(page.locator('#cadence-value')).toHaveText('175');
  await page.screenshot({ path: 'tests/e2e/screenshots/t6_5-cadence-ready.png' });

  // 새로고침해도 기억
  await page.reload();
  await expect(page.locator('#cadence-value')).toHaveText('175');

  // 추천으로 되돌리기
  await page.locator('#btn-cadence-reset').click();
  await expect(page.locator('#cadence-value')).toHaveText('163');
  await expect(page.locator('#cadence-tag')).toHaveText('추천');
});

test('달리는 중에는 칸을 숨기고, 캐릭터가 목표 박자로 뛴다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('treadmill-run.targetSpm', '180'));
  await page.goto('/?debug=1');
  await page.locator('#btn-start').click();
  await expect(page.locator('#cadence-panel')).toBeHidden();
  // 출발 직후엔 느려서 자연 박자 → 8km/h에 닿으면 목표 박자 (2026-12-11 사용자 요청)
  expect(Number(await page.evaluate(() => window.__game.spm))).toBeLessThan(170);
  await page.waitForFunction(() => Math.abs(Number(window.__game.spm) - 180) < 0.5, null, { timeout: 20000 });
  await page.screenshot({ path: 'tests/e2e/screenshots/t6_5-running.png' });

  await page.locator('#btn-start').click(); // 일시정지 → 다시 보임
  await expect(page.locator('#cadence-panel')).toBeVisible();
});
