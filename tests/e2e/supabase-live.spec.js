import { test, expect } from '@playwright/test';

// 실제 Supabase 서버로 두 사용자가 같이 달리는지 확인. 서버를 쓰므로 평소엔 건너뛰고,
// SUPABASE_E2E=1 일 때만 돈다:  SUPABASE_E2E=1 npx playwright test tests/e2e/supabase-live.spec.js
// 배포된 사이트로 확인: LIVE_URL=https://sweetwocho-design.github.io/treadmill-run/ 를 함께 준다
test.skip(!process.env.SUPABASE_E2E, '실제 서버 확인은 SUPABASE_E2E=1 일 때만');

async function enter(page, nickname, bib) {
  await page.goto(`${process.env.LIVE_URL ?? '/'}?debug=1&net=supabase`);
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  expect(await page.evaluate(() => window.__game.net)).toBe('supabase');
  await page.locator('#btn-together').click();
  await page.locator('#input-nickname').fill(nickname);
  await page.locator('#input-bib').fill(bib);
}

test('실제 서버: 서로 다른 두 기기가 같은 방에서 같이 출발하고 서로 보인다', async ({ browser }) => {
  test.setTimeout(60000);
  // 다른 브라우저 사용자(저장소가 따로) = 다른 기기
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  const logs = [];
  for (const [n, p] of [['A', a], ['B', b]]) {
    p.on('pageerror', (e) => logs.push(`${n} pageerror ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${n} ${m.type()} ${m.text()}`); });
  }

  await enter(a, '서버방장', '1');
  await a.locator('#btn-room-create').click();
  await expect(a.locator('#room-panel')).toBeVisible({ timeout: 15000 });
  const code = (await a.locator('#room-code').textContent())?.trim();

  await enter(b, '서버친구', '2');
  await b.locator('#input-room-code').fill(code);
  await b.locator('#btn-room-join').click();

  await expect(a.locator('.member')).toHaveCount(2, { timeout: 15000 });
  await expect(b.locator('.member')).toHaveCount(2, { timeout: 15000 });
  const ids = await Promise.all([a, b].map((p) => p.evaluate(() => window.__game.roomMembers)));
  expect(ids).toEqual([2, 2]);

  await a.locator('#btn-room-start').click();
  await expect(b.locator('#countdown')).toBeVisible({ timeout: 5000 });
  await a.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 10000 });
  await b.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 10000 });
  const [ta, tb] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__game.runStartedAtMs)));
  console.log(`출발 시각 차이 ${Math.abs(ta - tb)}ms`);
  expect(Math.abs(ta - tb)).toBeLessThan(500);

  await a.waitForTimeout(4000);
  const [ga, gb] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__game)));
  console.log(`A ${ga.distanceM.toFixed(1)}m 친구 ${ga.friendsVisible}명 / B ${gb.distanceM.toFixed(1)}m 친구 ${gb.friendsVisible}명`);
  expect(ga.friendsVisible).toBe(1);
  expect(gb.friendsVisible).toBe(1);
  await b.screenshot({ path: 'tests/e2e/screenshots/a4-live.png' });
  await a.locator('#btn-cheer').click();
  await a.locator('#cheer-picker [data-kind="party"]').click();
  await expect(b.locator('#cheer-floats .cheer-float').first()).toContainText('🎉', { timeout: 5000 });
  console.log(logs.join('\n') || '콘솔 오류 없음');

  // 나가면 상대 목록에서 빠짐
  await b.locator('#btn-start').click(); // 일시정지
  await ctxB.close();
  await expect.poll(() => a.evaluate(() => window.__game.roomMembers), { timeout: 20000 }).toBe(1);
  await ctxA.close();
});
