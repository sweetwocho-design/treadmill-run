import { test, expect } from '@playwright/test';

test('5km에 닿으면 멈추고 완주 화면에 기록이 나온다 (시간 60배속)', async ({ page }) => {
  // 25km/h로 5km = 12분 → 60배속이면 약 12초
  await page.goto('/?debug=1&speed=25&timescale=60');
  await expect(page.locator('#overlay-finish')).toBeVisible({ timeout: 25000 });
  await expect(page.locator('#finish-title')).toHaveText('5km 완주!');
  await expect(page.locator('#finish-distance')).toHaveText('5.00');
  await expect(page.locator('#finish-time')).toHaveText('12:00');
  await expect(page.locator('#finish-pace')).toHaveText(`2'24"`);
  await expect(page.locator('#controls')).toBeHidden();
  await page.screenshot({ path: 'tests/e2e/screenshots/t11-finish.png' });

  // 완주 뒤에는 값이 더 바뀌지 않는다
  const a = await page.evaluate(() => ({ d: window.__game.distanceM, t: window.__game.elapsedSec }));
  await page.waitForTimeout(2000);
  const b = await page.evaluate(() => ({ d: window.__game.distanceM, t: window.__game.elapsedSec }));
  expect(b).toEqual(a);
  expect(a.d).toBe(5000);
});

test('끝내기는 일시정지했을 때만 보이고, 확인하면 기록 화면으로', async ({ page }) => {
  await page.goto('/?debug=1&speed=10&timescale=30');
  await expect(page.locator('#btn-end')).toBeHidden(); // 달리는 중엔 안 보임
  await page.waitForTimeout(2000);
  await page.locator('#btn-start').click(); // 일시정지
  await expect(page.locator('#btn-end')).toBeVisible();

  page.once('dialog', (d) => d.dismiss()); // 취소하면 그대로
  await page.locator('#btn-end').click();
  await expect(page.locator('#overlay-finish')).toBeHidden();
  await expect(page.locator('#btn-start')).toHaveText('이어달리기');

  page.once('dialog', (d) => d.accept());
  await page.locator('#btn-end').click();
  await expect(page.locator('#overlay-finish')).toBeVisible();
  await expect(page.locator('#finish-title')).toHaveText('수고했어요!');
  const km = Number(await page.locator('#finish-distance').textContent());
  expect(km).toBeGreaterThan(0.1);
  await page.screenshot({ path: 'tests/e2e/screenshots/t11-ended.png' });
});

test('다시 달리기를 누르면 처음 화면으로', async ({ page }) => {
  await page.goto('/?debug=1&speed=25&timescale=60');
  await expect(page.locator('#overlay-finish')).toBeVisible({ timeout: 25000 });
  await page.goto('/'); // 디버그 자동 출발 없이 다시 열어 확인
  await page.evaluate(() => document.getElementById('btn-again').click());
  await expect(page.locator('#btn-start')).toHaveText('시작');
  await expect(page.locator('#hud-distance')).toHaveText('0.00');
});
