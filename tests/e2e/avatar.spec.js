import { test, expect } from '@playwright/test';

// C-A 시험: Kenney Mini Characters(CC0) 모델을 내 캐릭터로. 설정에서 갈아입기 / 블록 몸으로 되돌리기
test('귀여운 캐릭터 모델이 기본으로 보이고, 달리기 동작으로 움직이며 그리기 예산 안', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&speed=9&friends=7');
  await page.waitForFunction(() => window.__game?.avatarShown === 'kenney', null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  const g = await page.evaluate(() => window.__game);
  console.log(`캐릭터 ${g.avatarModel}, 친구 ${g.friendsVisible}명, draw ${g.drawCalls}, 삼각형 ${g.triangles}`);
  expect(g.drawCalls).toBeLessThanOrEqual(30);
  await page.screenshot({ path: 'tests/e2e/screenshots/ca-avatar-run.png' });
  expect(errors).toEqual([]);
});

test('설정 "캐릭터 바꾸기"로 다음 캐릭터, 새로고침해도 유지, "블록"이면 블록 몸', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.avatarShown === 'kenney', null, { timeout: 15000 });
  const first = await page.evaluate(() => window.__game.avatarModel);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#avatar-index')).toHaveText('1/13');
  await page.locator('#btn-avatar-next').click();
  await expect(page.locator('#avatar-index')).toHaveText('2/13');
  await page.waitForFunction((m) => window.__game.avatarModel !== m && window.__game.avatarShown === 'kenney', first);
  await page.reload();
  await page.waitForFunction(() => window.__game?.avatarShown === 'kenney', null, { timeout: 15000 });
  expect(await page.evaluate(() => window.__game.avatarModel)).not.toBe(first);
  await page.locator('#btn-settings').click();
  await page.locator('#overlay-settings .seg[data-avatar="block"]').click();
  await expect(page.locator('#btn-avatar-next')).toBeHidden();
  await page.waitForFunction(() => window.__game.avatarShown === 'block');
});
