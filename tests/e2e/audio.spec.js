import { test, expect } from '@playwright/test';

test('시작하면 발소리가 케이던스 박자대로 예약된다 (5초 ≈ 케이던스×5/60)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('treadmill-run.targetSpm', '170'));
  await page.goto('/?debug=1');
  await page.locator('#btn-start').click();
  // 출발하면 속도가 서서히 올라가고, 박자도 자연 박자에서 목표까지 따라 올라감 → 목표에 닿은 뒤 셈
  await page.waitForFunction(() => Math.abs(Number(window.__game.spm) - 170) < 1, null, { timeout: 20000 });
  const before = await page.evaluate(() => window.__game.footsteps);
  await page.waitForTimeout(5000);
  const after = await page.evaluate(() => window.__game.footsteps);
  const expected = (170 * 5) / 60;
  console.log(`발소리 ${after - before}번 / 기대 ${expected.toFixed(1)}번`);
  expect(Math.abs(after - before - expected)).toBeLessThanOrEqual(2);

  const audioState = await page.evaluate(() => window.__game.audioState);
  console.log(`AudioContext 상태: ${audioState}`);
  expect(audioState).toBe('running'); // 시작 버튼 터치로 소리가 켜짐
  expect(errors).toEqual([]);
});

test('일시정지하면 발소리도 멈춘다', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.locator('#btn-start').click();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__game.footsteps)).toBeGreaterThan(0); // 멈추기 전엔 소리가 났어야 함
  await page.locator('#btn-start').click();
  await page.waitForTimeout(300);
  const a = await page.evaluate(() => window.__game.footsteps);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__game.footsteps)).toBe(a);
});
