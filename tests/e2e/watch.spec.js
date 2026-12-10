import { test, expect } from '@playwright/test';

/** 워치 앱 흉내: 같은 브라우저의 채널로 심박을 보냄 (실제로는 워치가 Supabase REST로 보냄) */
const sendBpm = (page, code, bpm) => page.evaluate(([c, b]) => {
  const ch = new BroadcastChannel(`watch-hr-${c}`);
  ch.postMessage({ event: 'hr', payload: { bpm: b } });
  ch.close();
}, [code, bpm]);

test('W1 설정에 워치 코드가 크게 보이고, 워치 앱이 보내면 심박이 보인다 → 다음부터는 설정을 안 열어도 받는다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  expect(await page.evaluate(() => window.__game.watchState)).toBe('off'); // 처음엔 안 들음
  await page.locator('#btn-settings').click();
  const code = await page.evaluate(() => window.__game.watchCode);
  await expect(page.locator('#watch-code')).toHaveText(`${code.slice(0, 3)} ${code.slice(3)}`);
  const size = await page.locator('#watch-code').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(28);
  await page.waitForFunction(() => window.__game.watchState === 'waiting');
  for (let i = 0; i < 3; i++) { await sendBpm(page, code, 150); await page.waitForTimeout(300); }
  await expect(page.locator('#watch-status')).toContainText('150 bpm', { timeout: 3000 });
  await page.screenshot({ path: 'tests/e2e/screenshots/w1-watch-code.png' });

  // 새로고침: 한 번 받은 적이 있으니 설정을 안 열어도 바로 듣는다
  await page.reload();
  await page.waitForFunction(() => window.__game?.watchState === 'waiting');
  await sendBpm(page, code, 120);
  await page.waitForFunction(() => window.__game.watchState === 'connected' && window.__game.heartBpm === 120);
  expect(errors).toEqual([]);
});
