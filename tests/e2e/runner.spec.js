import { test, expect } from '@playwright/test';

/** footLog에서 연속 디딤 구간마다 월드 z 변화의 최댓값(m). */
function worstStanceDrift(log) {
  let worst = 0;
  let seg = null;
  let count = 0;
  for (const [z, inStance] of log) {
    if (inStance) {
      if (!seg) { seg = { min: z, max: z }; count++; }
      seg.min = Math.min(seg.min, z);
      seg.max = Math.max(seg.max, z);
      worst = Math.max(worst, seg.max - seg.min);
    } else {
      seg = null;
    }
  }
  return { worst, count };
}

for (const speed of [4, 6, 8, 12]) {
  test(`${speed}km/h: 디딘 발이 땅에 고정된다 (미끄러짐 < 2cm)`, async ({ page }) => {
    await page.goto(`/?debug=1&speed=${speed}`);
    await page.waitForFunction(() => window.__game?.renderCount >= 150); // 출발 직후(선 자세→달리기) 제외
    const log = await page.evaluate(() => window.__game.footLog.slice(-120));
    const { worst, count } = worstStanceDrift(log);
    console.log(`${speed}km/h 디딤 ${count}번, 최대 미끄러짐 ${(worst * 100).toFixed(2)}cm`);
    expect(count).toBeGreaterThanOrEqual(2);
    expect(worst).toBeLessThan(0.02);
  });
}

test('뒤·옆 모습 캡처 (걷기 4 / 빠른 걸음 6 / 달리기 8·12)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const speed of [4, 6, 8, 12]) {
    await page.goto(`/?debug=1&speed=${speed}&cam=side`);
    await page.waitForFunction(() => window.__game?.renderCount > 40);
    await page.screenshot({ path: `tests/e2e/screenshots/t5-side-${speed}.png` });
  }
  await page.goto('/?debug=1&speed=8');
  await page.waitForFunction(() => window.__game?.renderCount > 40);
  await page.screenshot({ path: 'tests/e2e/screenshots/t5-back-8.png' });
  const { drawCalls } = await page.evaluate(() => window.__game);
  expect(drawCalls).toBeLessThanOrEqual(30);
  expect(errors).toEqual([]);
});
