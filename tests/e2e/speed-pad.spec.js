import { test, expect } from '@playwright/test';

test('속도 숫자를 누르면 1~15 숫자판(한 줄에 5개, 3줄)이 열리고, 누르면 그 속도로', async ({ page }) => {
  await page.goto('/?debug=1');
  await expect(page.locator('#hud-speed')).toHaveText('8.0');
  await page.locator('#btn-speed-pad').click();
  const keys = page.locator('#speed-pad-keys button');
  await expect(keys).toHaveCount(15);
  await page.waitForTimeout(300); // 열리는 움직임(0.15초)이 끝난 뒤에 자리 재기
  await expect(page.locator('#speed-pad-keys [data-kmh="8"]')).toHaveAttribute('aria-pressed', 'true'); // 지금 속도 표시
  // 3줄: 1~5 / 6~10 / 11~15 (한 번에 재서, 저절로 닫히기 전에)
  const { ys, height } = await page.evaluate(() => {
    const els = [...document.querySelectorAll('#speed-pad-keys button')];
    return { ys: els.map((e) => Math.round(e.getBoundingClientRect().top)), height: els[0].getBoundingClientRect().height };
  });
  const rows = [ys.slice(0, 5), ys.slice(5, 10), ys.slice(10, 15)];
  for (const r of rows) expect(new Set(r).size).toBe(1);
  expect(rows[1][0]).toBeGreaterThan(rows[0][0]);
  expect(rows[2][0]).toBeGreaterThan(rows[1][0]);
  expect(height).toBeGreaterThanOrEqual(56); // 달리면서 누르기 쉬운 크기
  await expect(page.locator('#btn-settings')).toBeHidden(); // 뒤의 작은 버튼은 잠깐 숨김
  await page.screenshot({ path: 'tests/e2e/screenshots/speed-pad.png' });

  // 바쁜 컴퓨터에선 캡처가 오래 걸려 저절로 닫혔을 수 있음 → 다시 열기
  if (await page.locator('#speed-pad').isHidden()) await page.locator('#btn-speed-pad').click();
  await page.locator('#speed-pad-keys [data-kmh="12"]').click();
  await expect(page.locator('#speed-pad')).toBeHidden();
  await expect(page.locator('#hud-speed')).toHaveText('12.0');
  await expect(page.locator('#btn-settings')).toBeVisible(); // 닫으면 다시 보임
  expect(await page.evaluate(() => localStorage.getItem('treadmill-run.speedKmh'))).toBe('12'); // 다음에도 기억
  await page.locator('#btn-plus').click(); // 소수점은 −/+로
  await expect(page.locator('#hud-speed')).toHaveText('12.1');

  // 바깥을 누르면 닫힘
  await page.locator('#btn-speed-pad').click();
  await expect(page.locator('#speed-pad')).toBeVisible();
  await page.mouse.click(20, 800);
  await expect(page.locator('#speed-pad')).toBeHidden();
  // 안 고르면 저절로 닫힘
  await page.locator('#btn-speed-pad').click();
  await expect(page.locator('#speed-pad')).toBeVisible();
  await expect(page.locator('#speed-pad')).toBeHidden({ timeout: 7000 });
});

test('달리는 중에 숫자판으로 바꾸면 화면 속 속도는 트레드밀처럼 서서히 따라감', async ({ page }) => {
  await page.goto('/?debug=1&speed=8');
  await page.locator('#btn-speed-pad').click();
  await page.locator('#speed-pad-keys [data-kmh="11"]').click();
  await expect(page.locator('#hud-speed')).toHaveText('11.0');
  const ramp = await page.evaluate(() => window.__game.rampKmh);
  expect(ramp).toBeLessThan(10);
  await page.waitForFunction(() => window.__game.rampKmh >= 11, null, { timeout: 8000 });
});
