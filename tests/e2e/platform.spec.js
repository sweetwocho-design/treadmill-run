import { test, expect } from '@playwright/test';

/** 화면 꺼짐 방지 흉내: 요청 횟수를 세고, 브라우저가 푸는 상황을 재현할 수 있게. */
const mockWakeLock = () => {
  const sentinels = [];
  window.__wakeLockRelease = () => {
    for (const s of sentinels) if (!s.released) { s.released = true; s.listeners.forEach((f) => f()); }
  };
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: async () => {
        const s = { released: false, listeners: [], addEventListener: (_, f) => s.listeners.push(f), release: async () => {} };
        sentinels.push(s);
        return s;
      },
    },
  });
};

test('시작을 누르면 화면 꺼짐 방지를 켜고, 화면이 다시 보이면 새로 요청한다', async ({ page }) => {
  await page.addInitScript(mockWakeLock);
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 0);
  expect(await page.evaluate(() => window.__game.wakeLockRequests)).toBe(0); // 시작 전엔 안 켬

  await page.locator('#btn-start').click();
  await page.waitForFunction(() => window.__game.wakeLockActive === true);
  expect(await page.evaluate(() => window.__game.wakeLockRequests)).toBe(1);

  // 화면이 꺼졌다 켜진 상황: 브라우저가 풀고 → 다시 보임
  await page.evaluate(() => {
    window.__wakeLockRelease();
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(() => window.__game.wakeLockActive === true && window.__game.wakeLockRequests === 2);
});

test('지원하지 않는 브라우저면 한 번 안내하고 앱은 계속 동작', async ({ page }) => {
  await page.addInitScript(() => { delete Navigator.prototype.wakeLock; });
  await page.goto('/');
  await page.locator('#btn-start').click();
  await expect(page.locator('#toast')).toContainText('화면 꺼짐 방지를 지원하지 않아요');
  await expect(page.locator('#btn-start')).toHaveText('일시정지');
});

test('가로로 눕히면 안내를 띄우고 그리기를 멈추되, 달리기 시간은 계속 흐른다', async ({ page }) => {
  await page.goto('/?debug=1&speed=8');
  await page.waitForFunction(() => window.__game?.renderCount > 10);
  const before = await page.evaluate(() => window.__game.elapsedSec);

  await page.setViewportSize({ width: 915, height: 412 });
  await expect(page.locator('#overlay-rotate')).toBeVisible();
  await page.screenshot({ path: 'tests/e2e/screenshots/t10-rotate.png' });
  const frozen = await page.evaluate(() => window.__game.renderCount);
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__game.renderCount)).toBe(frozen);

  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator('#overlay-rotate')).toBeHidden();
  await page.waitForFunction((f) => window.__game.renderCount > f + 3, frozen);
  const after = await page.evaluate(() => window.__game.elapsedSec);
  expect(after - before).toBeGreaterThan(2);
});

test('PC처럼 높이가 큰 가로 화면에서는 막지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.waitForTimeout(300);
  await expect(page.locator('#overlay-rotate')).toBeHidden();
});
