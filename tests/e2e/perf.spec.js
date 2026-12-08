import { test, expect } from '@playwright/test';

// SPEC §8.3 성능 예산: 가장 많이 그리는 순간(달리는 중)에 draw call ≤ 30, 삼각형 ≤ 30,000
test('달리는 중 그리기 예산: draw call ≤ 30, 삼각형 ≤ 30,000', async ({ page }) => {
  await page.goto('/?debug=1&speed=12');
  await page.waitForFunction(() => window.__game?.renderCount > 60);
  let maxCalls = 0;
  let maxTris = 0;
  for (let i = 0; i < 10; i++) {
    const { drawCalls, triangles } = await page.evaluate(() => window.__game);
    maxCalls = Math.max(maxCalls, drawCalls);
    maxTris = Math.max(maxTris, triangles);
    await page.waitForTimeout(200);
  }
  console.log(`draw call 최대 ${maxCalls}, 삼각형 최대 ${maxTris}`);
  expect(maxCalls).toBeGreaterThan(0);
  expect(maxCalls).toBeLessThanOrEqual(30);
  expect(maxTris).toBeLessThanOrEqual(30000);
});

test('홈 화면 추가용 manifest: 세로 고정, 아이콘이 실제로 열린다', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new URL(href, page.url()).href;
  const res = await request.get(manifestUrl);
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest.orientation).toBe('portrait');
  expect(manifest.short_name).toBeTruthy();
  for (const size of ['192x192', '512x512']) {
    const icon = manifest.icons.find((i) => i.sizes === size);
    expect(icon, `${size} 아이콘`).toBeTruthy();
    const img = await request.get(new URL(icon.src, manifestUrl).href);
    expect(img.ok(), icon.src).toBe(true);
    expect(img.headers()['content-type']).toContain('image/png');
  }
  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(new URL(touch, page.url()).href)).ok()).toBe(true);
});
