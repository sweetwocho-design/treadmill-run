import { test, expect } from '@playwright/test';

/** 몸 높이 출렁임 폭(m)과 평균 앞숙임(도). */
async function measure(page, speed) {
  await page.goto(`/?debug=1&speed=${speed}`);
  await page.waitForFunction(() => window.__game?.renderCount >= 120);
  const log = await page.evaluate(() => window.__game.footLog.slice(-60));
  const ys = log.map((r) => r[3]);
  const lean = log.reduce((sum, r) => sum - r[4], 0) / log.length / (Math.PI / 180);
  return { bounce: Math.max(...ys) - Math.min(...ys), lean };
}

test('빠를수록 출렁임이 커지고 상체를 더 숙인다 (8 vs 15km/h)', async ({ page }) => {
  const slow = await measure(page, 8);
  const fast = await measure(page, 15);
  console.log(`8km/h 출렁임 ${(slow.bounce * 100).toFixed(1)}cm 숙임 ${slow.lean.toFixed(1)}° / 15km/h ${(fast.bounce * 100).toFixed(1)}cm ${fast.lean.toFixed(1)}°`);
  expect(slow.bounce).toBeGreaterThan(0.045);
  expect(slow.bounce).toBeLessThan(0.065);
  expect(fast.bounce).toBeGreaterThan(slow.bounce);
  expect(slow.lean).toBeCloseTo(4, 0);
  expect(fast.lean).toBeCloseTo(10, 0);
});

test('옆 모습 캡처 (8 / 15km/h)', async ({ page }) => {
  for (const speed of [8, 15]) {
    await page.goto(`/?debug=1&speed=${speed}&cam=side`);
    await page.waitForFunction(() => window.__game?.renderCount > 50);
    await page.screenshot({ path: `tests/e2e/screenshots/t7-side-${speed}.png` });
  }
});
