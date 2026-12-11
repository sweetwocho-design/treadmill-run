import { test, expect } from '@playwright/test';

// KayKit 캐릭터 시험(CC0): 내 캐릭터를 KayKit 모델로. 설정에서 갈아입기 / 캡슐로 되돌리기
test('KayKit 캐릭터가 기본으로 보이고, 친구 7명과 달려도 그리기 예산 안', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&speed=9&friends=7');
  await page.waitForFunction(() => window.__game?.avatarShown === 'kaykit', null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  const g = await page.evaluate(() => window.__game);
  console.log(`캐릭터 ${g.avatarModel}, 친구 ${g.friendsVisible}명, draw ${g.drawCalls}, 삼각형 ${g.triangles}`);
  expect(g.drawCalls).toBeLessThanOrEqual(30);
  await page.screenshot({ path: 'tests/e2e/screenshots/kaykit-run.png' });
  expect(errors).toEqual([]);
});

test('설정 "캐릭터 바꾸기"로 다음 캐릭터, 새로고침해도 유지, "캡슐"이면 캡슐', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.avatarShown === 'kaykit', null, { timeout: 15000 });
  await page.locator('#btn-settings').click();
  await expect(page.locator('#avatar-index')).toHaveText('1/10');
  await page.locator('#btn-avatar-next').click();
  await expect(page.locator('#avatar-index')).toHaveText('2/10');
  await page.waitForFunction(() => window.__game.avatarModel === 'bl4nk/female-casual' && window.__game.avatarShown === 'kaykit');
  await page.reload();
  await page.waitForFunction(() => window.__game?.avatarShown === 'kaykit', null, { timeout: 15000 });
  expect(await page.evaluate(() => window.__game.avatarModel)).toBe('bl4nk/female-casual');
  await page.locator('#btn-settings').click();
  await page.locator('#overlay-settings .seg[data-avatar="capsule"]').click();
  await expect(page.locator('#btn-avatar-next')).toBeHidden();
  await page.waitForFunction(() => window.__game.avatarShown === 'capsule');
});
