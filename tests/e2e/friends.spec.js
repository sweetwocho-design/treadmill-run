import { test, expect } from '@playwright/test';

/** 연속 디딤 구간마다 월드 z 변화의 최댓값(m) */
function worstStanceDrift(log) {
  let worst = 0; let seg = null; let count = 0;
  for (const [z, inStance] of log) {
    if (inStance) {
      if (!seg) { seg = { min: z, max: z }; count++; }
      seg.min = Math.min(seg.min, z); seg.max = Math.max(seg.max, z);
      worst = Math.max(worst, seg.max - seg.min);
    } else seg = null;
  }
  return { worst, count };
}

test('가짜 친구 2명: 화면에 보이고 등에 배번표가 붙어 있다 (캡처)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?debug=1&speed=8&friends=2');
  await page.waitForFunction(() => window.__game?.renderCount > 90);
  const { friendsVisible } = await page.evaluate(() => window.__game);
  expect(friendsVisible).toBe(2);
  await expect(page.locator('.friend-label')).toHaveCount(0); // 머리 위 닉네임 표는 없앰
  await page.screenshot({ path: 'tests/e2e/screenshots/a2-friends-2.png' });
  expect(errors).toEqual([]);
});

test('친구 발도 디딘 동안 땅에 고정된다 (미끄러짐 < 2cm)', async ({ page }) => {
  await page.goto('/?debug=1&speed=8&friends=2');
  await page.waitForFunction(() => window.__game?.friendFootLog?.length >= 150);
  const log = await page.evaluate(() => window.__game.friendFootLog.slice(-120));
  const { worst, count } = worstStanceDrift(log);
  console.log(`친구 디딤 ${count}번, 최대 미끄러짐 ${(worst * 100).toFixed(2)}cm`);
  expect(count).toBeGreaterThanOrEqual(2);
  expect(worst).toBeLessThan(0.02);
});

test('친구 7명 넘게 있어도 7명만 그리고, 그리기 예산 안 (draw call ≤ 30)', async ({ page }) => {
  await page.goto('/?debug=1&speed=12&friends=8');
  await page.waitForFunction(() => window.__game?.renderCount > 90);
  let maxCalls = 0; let maxTris = 0; let visible = 0;
  for (let i = 0; i < 6; i++) {
    const g = await page.evaluate(() => window.__game);
    maxCalls = Math.max(maxCalls, g.drawCalls); maxTris = Math.max(maxTris, g.triangles); visible = Math.max(visible, g.friendsVisible);
    await page.waitForTimeout(200);
  }
  console.log(`친구 ${visible}명, draw call 최대 ${maxCalls}, 삼각형 최대 ${maxTris}`);
  expect(visible).toBe(7);
  expect(maxCalls).toBeLessThanOrEqual(30);
  expect(maxTris).toBeLessThanOrEqual(30000);
  await page.screenshot({ path: 'tests/e2e/screenshots/a2-friends-7.png' });
});

// B4 친구 심박 단계: 배번표 테두리가 단계 색 (워치 없는 친구는 흰 그대로)
test('친구 심박 단계가 배번표 테두리 색으로 보인다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&speed=8&friends=2&friendAt=2.5');
  await page.waitForFunction(() => window.__game?.renderCount > 90);
  const { friendZones, friendsVisible } = await page.evaluate(() => window.__game);
  expect(friendsVisible).toBe(2);
  expect(friendZones).toEqual([3, null]); // 가짜 친구: 첫째 유산소, 둘째 워치 없음
  await page.screenshot({ path: 'tests/e2e/screenshots/b4-friend-zone.png' });
  expect(errors).toEqual([]);
});
