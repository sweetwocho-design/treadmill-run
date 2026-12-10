import { test, expect } from '@playwright/test';

// A6 그룹 모드: 방장이 "그룹"으로 방을 만들면 들어온 사람도 그룹 모드, 속도가 달라도 나란히 + 진행률 %
test('그룹 방: 들어온 사람에게도 그룹이라고 보이고, 같이 출발하면 진행률 표가 뜬다', async ({ context }) => {
  test.setTimeout(60000);
  const errors = [];
  const a = await context.newPage();
  const b = await context.newPage();
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message));
  for (const [p, name] of [[a, '달림이'], [b, '새벽러너']]) {
    await p.goto('/?debug=1');
    await p.waitForFunction(() => window.__game?.renderCount > 5);
    await p.locator('#btn-together').click();
    await p.locator('#input-nickname').fill(name);
  }
  await a.locator('#room-mode [data-mode="group"]').click();
  await expect(a.locator('#room-mode [data-mode="group"]')).toHaveAttribute('aria-checked', 'true');
  await a.screenshot({ path: 'tests/e2e/screenshots/a6-mode-choice.png' });
  await a.locator('#btn-room-create').click();
  const code = (await a.locator('#room-code').textContent())?.trim();
  await b.locator('#input-room-code').fill(code);
  await b.locator('#btn-room-join').click();
  await expect(a.locator('.member')).toHaveCount(2);
  await expect(b.locator('#room-mode-text')).toContainText('그룹');
  await expect(a.locator('#room-mode-text')).toContainText('그룹');
  // B는 더 빠르게
  await b.locator('#btn-plus').click(); await b.locator('#btn-plus').click();
  await a.locator('#btn-room-start').click();
  for (const p of [a, b]) await p.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 10000 });
  await a.waitForFunction(() => window.__game.groupMode && /새벽러너 \d+%/.test(window.__game.groupProgress));
  await expect(a.locator('#group-progress')).toBeVisible();
  await expect(a.locator('#group-progress')).toContainText('나');
  await a.screenshot({ path: 'tests/e2e/screenshots/a6-group-running.png' });
  expect(errors).toEqual([]);
});

test('그룹 모드(가짜 친구): 속도가 달라도 친구가 내 거리에 나란히, 지나칠 때 응원 없음', async ({ page }) => {
  await page.goto('/?debug=1&speed=8&friends=3&group=1&friendKmh=14');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  if ((await page.evaluate(() => window.__game.phase)) !== 'running') await page.locator('#btn-start').click();
  await page.waitForFunction(() => window.__game.phase === 'running' && window.__game.distanceM > 8, null, { timeout: 15000 });
  await page.waitForTimeout(3000); // 친구(14km/h)가 나(8km/h)보다 훨씬 빠르지만 지나치지 않아야 함
  const g = await page.evaluate(() => window.__game);
  expect(g.groupMode).toBe(true);
  expect(g.passCount).toBe(0);
  expect(g.phase).toBe('running');
  expect(g.groupProgress).toMatch(/^나 \d+% \/ 달림이 \d+%/);
  await expect(page.locator('#group-progress li')).toHaveCount(4);
  await page.screenshot({ path: 'tests/e2e/screenshots/a6-group-fake.png' });
});
