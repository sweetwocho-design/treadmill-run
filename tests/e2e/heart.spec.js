import { test, expect } from '@playwright/test';

// B2 워치 심박: 실제 워치는 사용자 폰에서 확인. 여기선 가짜 워치(?hr=)로 화면 흐름만 검사
test('설정 → 워치 심박 연결 → 심박 숫자가 보이고 단계가 계산된다, 끊기도 된다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&hr=150');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#heart-status')).toContainText('가민');
  await page.locator('#btn-heart').click();
  await expect(page.locator('#btn-heart')).toHaveText('끊기');
  await expect(page.locator('#heart-status')).toContainText('bpm', { timeout: 5000 });
  await expect(page.locator('#heart-status b')).toHaveText(/^1[45]\d$/);
  const g = await page.evaluate(() => window.__game);
  expect(g.heartState).toBe('connected');
  expect(g.heartZone).toBe(4); // 150 / 184(35살 기본) = 82% → 무산소(4)
  await page.screenshot({ path: 'tests/e2e/screenshots/b2-heart-connected.png' });
  // 설정 줄이 늘어도 맨 아래 닫기 버튼까지 닿을 수 있다(밀어서)
  await page.locator('#btn-settings-close').scrollIntoViewIfNeeded();
  await expect(page.locator('#btn-settings-close')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#settings-title')).toHaveCount(1);
  await page.locator('#btn-heart').click();
  await expect(page.locator('#btn-heart')).toHaveText('연결');
  await expect(page.locator('#heart-status')).toContainText('가민');
  expect(errors).toEqual([]);
});

test('블루투스가 없는 브라우저면 연결 버튼 대신 안내', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'bluetooth', { value: undefined, configurable: true }); });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await expect(page.locator('#heart-status')).toContainText('안드로이드 크롬');
  await expect(page.locator('#btn-heart')).toBeHidden();
});

// B3 화면에 단계 표시: 워치를 이으면 숫자 줄 아래 오른쪽에 색 점 + 단계 이름, 안 이으면 안 보임
test('워치를 이으면 위쪽에 심박 단계가 작게 보이고, 안 이으면 안 보인다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&hr=150');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await expect(page.locator('#heart-badge')).toBeHidden();
  await page.locator('#btn-settings').click();
  await page.locator('#btn-heart').click();
  await page.locator('#btn-settings-close').click();
  await expect(page.locator('#heart-badge')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#heart-badge .zone-name')).toHaveText('무산소'); // 150 / 184 = 82%
  await page.locator('#btn-start').click();
  await page.waitForTimeout(1500);
  // 숫자 줄과 겹치지 않고, 글씨가 너무 작지 않다
  const hud = await page.locator('#hud').boundingBox();
  const badge = await page.locator('#heart-badge').boundingBox();
  expect(badge.y).toBeGreaterThanOrEqual(hud.y + hud.height);
  const fontPx = await page.locator('#heart-badge').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(fontPx).toBeGreaterThanOrEqual(18);
  await page.screenshot({ path: 'tests/e2e/screenshots/b3-heart-badge.png' });
  // 크게 모드에서도 숫자와 안 겹침
  await page.evaluate(() => document.body.classList.remove('hud-compact'));
  const hudBig = await page.locator('#hud').boundingBox();
  const badgeBig = await page.locator('#heart-badge').boundingBox();
  expect(badgeBig.y).toBeGreaterThanOrEqual(hudBig.y + hudBig.height);
  await page.screenshot({ path: 'tests/e2e/screenshots/b3-heart-badge-big.png' });
  expect(errors).toEqual([]);
});
