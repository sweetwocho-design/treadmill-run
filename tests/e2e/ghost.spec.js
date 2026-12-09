import { test, expect } from '@playwright/test';

/** 시점을 저장해 두고 연다 */
async function openWithView(page, view, query) {
  await page.addInitScript((v) => {
    localStorage.setItem('treadmill-run.settings', JSON.stringify({ cameraView: v }));
  }, view);
  await page.goto(`/?debug=1&speed=8&${query}`);
  await page.waitForFunction(() => window.__game?.renderCount > 60);
}

// 친구 자리는 내 차선을 비워 두지만, 화면이 넓은 폰·그룹 모드 등에서 겹칠 수 있어 같은 차선(x=1.75)에 억지로 세워 확인
for (const [view, at] of [['near', -1.5], ['follow', -2.5]]) {
  test(`${view} 시점: 바로 뒤 친구가 나를 가리면 희미하게 (friendAt=${at})`, async ({ page }) => {
    await openWithView(page, view, `friends=1&friendAt=${at}&friendX=1.75`);
    const g = await page.evaluate(() => window.__game);
    await page.screenshot({ path: `tests/e2e/screenshots/a2-ghost-${view}.png` });
    expect(g.friendsVisible).toBe(1);
    expect(g.friendsGhost).toBe(1);
  });
}

test('앞에 있는 친구는 희미하게 하지 않는다', async ({ page }) => {
  await openWithView(page, 'near', 'friends=1&friendAt=4&friendX=1.75');
  const g = await page.evaluate(() => window.__game);
  expect(g.friendsVisible).toBe(1);
  expect(g.friendsGhost).toBe(0);
});

test('바로 뒤라도 옆 차선이라 나를 가리지 않으면 그대로 그린다', async ({ page }) => {
  await openWithView(page, 'follow', 'friends=1&friendAt=-2');
  const g = await page.evaluate(() => window.__game);
  expect(g.friendsGhost).toBe(0);
});

test('내 눈 시점: 카메라에 붙은 친구는 희미하게', async ({ page }) => {
  await openWithView(page, 'eye', 'friends=1&friendAt=0.3&friendX=1.75');
  const g = await page.evaluate(() => window.__game);
  expect(g.friendsGhost).toBe(1);
});
