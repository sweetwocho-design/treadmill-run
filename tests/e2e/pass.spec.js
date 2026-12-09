import { test, expect } from '@playwright/test';

test('친구가 뒤에서 나를 앞지르면: 친구는 파이팅, 나는 박수 (말풍선·손동작)', async ({ page }) => {
  test.setTimeout(45000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // 같이 출발: 나 8km/h, 친구 4km/h → 내가 먼저 앞서 나감 (출발 때 벌어지는 건 지나친 게 아님)
  await page.goto('/?debug=1&speed=8&friends=1&friendAt=0&friendKmh=4');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => window.__game.passCount)).toBe(0);
  // 내가 1km/h로 늦추면 친구가 뒤에서 따라와 앞지름
  await page.locator('#btn-speed-pad').click();
  await page.locator('#speed-pad-keys [data-kmh="1"]').click();
  await page.waitForFunction(() => window.__game.passCount === 1, null, { timeout: 25000 });
  const g = await page.evaluate(() => window.__game);
  expect(g.lastPassKind).toBe('passedMe');
  expect(g.myGesture).toBe('clap');
  expect(g.friendGesture).toBe('fight');
  await expect(page.locator('.pass-bubble[data-key="me"]')).toHaveText('👏');
  await expect(page.locator('.pass-bubble[data-key="debug-0"]')).toHaveText('💪 파이팅!');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'tests/e2e/screenshots/pass-passed-me.png' });
  // 잠시 뒤 사라지고, 계속 멀어지면 더 안 터짐
  await expect(page.locator('.pass-bubble')).toHaveCount(0, { timeout: 3000 });
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__game.passCount)).toBe(1);
  expect(errors).toEqual([]);
});

test('내가 앞의 친구를 앞지르면: 나는 파이팅(팔을 번쩍), 친구는 박수', async ({ page }) => {
  await page.goto('/?debug=1&speed=8&friends=1&friendAt=4&friendSpeed=-5');
  await page.waitForFunction(() => window.__game.passCount === 1, null, { timeout: 15000 });
  const g = await page.evaluate(() => window.__game);
  expect(g.lastPassKind).toBe('iPassed');
  expect(g.myGesture).toBe('fight');
  expect(g.friendGesture).toBe('clap');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'tests/e2e/screenshots/pass-i-passed.png' });
});

test('나란히 같은 속도로 달리면 아무 일도 없음', async ({ page }) => {
  await page.goto('/?debug=1&speed=8&friends=1&friendAt=0.5');
  await page.waitForTimeout(4000);
  expect(await page.evaluate(() => window.__game.passCount)).toBe(0);
});
