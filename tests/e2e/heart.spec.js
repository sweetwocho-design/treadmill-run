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

// B3-2 나이·성별·최대심박: 바꾸면 최대심박과 단계가 바로 따라오고, 새로고침해도 유지
test('설정에서 나이·성별을 넣으면 최대심박이 바뀌고, 직접 넣었다가 자동으로 되돌릴 수 있다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&hr=150');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#age-value')).toHaveText('—');
  await expect(page.locator('#maxhr-value')).toHaveText('184');
  await expect(page.locator('#maxhr-hint')).toHaveText('35살 기준 자동');
  await page.locator('#btn-heart').click();
  await page.locator('#btn-age-plus').click(); // 첫 누름은 35살
  await expect(page.locator('#age-value')).toHaveText('35');
  for (let i = 0; i < 15; i++) await page.locator('#btn-age-plus').click();
  await expect(page.locator('#age-value')).toHaveText('50');
  await expect(page.locator('#maxhr-value')).toHaveText('173'); // 208 − 0.7×50
  await page.locator('.seg[data-sex="female"]').click();
  await expect(page.locator('#maxhr-value')).toHaveText('162'); // 206 − 0.88×50
  await expect(page.locator('#maxhr-hint')).toHaveText('나이로 자동');
  await expect(page.locator('#btn-maxhr-auto')).toBeHidden();
  await page.waitForFunction(() => window.__game.maxHr === 162 && window.__game.heartZone === 5); // 150/162 = 93% → 최대
  await page.locator('#btn-age-minus').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/e2e/screenshots/b3-2-settings-age.png' });

  // 직접 넣기 → 자동으로 되돌리기
  await page.locator('#btn-maxhr-plus').click();
  await expect(page.locator('#maxhr-value')).toHaveText('163');
  await expect(page.locator('#maxhr-hint')).toHaveText('직접 넣음');
  await expect(page.locator('#btn-maxhr-auto')).toBeVisible();
  for (let i = 0; i < 27; i++) await page.locator('#btn-maxhr-plus').click();
  await expect(page.locator('#maxhr-value')).toHaveText('190');
  await page.waitForFunction(() => window.__game.maxHr === 190 && window.__game.heartZone === 3); // 150/190 = 79% → 유산소(3)
  await page.locator('#btn-maxhr-auto').click();
  await expect(page.locator('#maxhr-value')).toHaveText('162');
  await expect(page.locator('#btn-maxhr-auto')).toBeHidden();

  // 새로고침해도 나이·성별 유지
  await page.reload();
  await page.waitForFunction(() => window.__game?.renderCount > 5 && window.__game.maxHr === 162);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#age-value')).toHaveText('50');
  await expect(page.locator('.seg[data-sex="female"]')).toHaveAttribute('aria-checked', 'true');
  // 고른 성별을 다시 누르면 고르지 않음 → 남성·기본 공식
  await page.locator('.seg[data-sex="female"]').click();
  await expect(page.locator('#maxhr-value')).toHaveText('173');
  expect(errors).toEqual([]);
});

// B3-3 화면 심박 표시: 단계만(기본) / 숫자까지
test('설정에서 "숫자까지"를 고르면 위쪽 단계 옆에 bpm이 보인다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&hr=150');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-settings').click();
  await page.locator('#btn-heart').click();
  await expect(page.locator('.seg[data-heart-show="zone"]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#btn-settings-close').click();
  await expect(page.locator('#heart-badge .zone-name')).toHaveText('무산소', { timeout: 5000 });
  await expect(page.locator('#heart-badge .zone-bpm')).toBeHidden();
  await page.locator('#btn-settings').click();
  await page.locator('.seg[data-heart-show="bpm"]').scrollIntoViewIfNeeded();
  await page.locator('.seg[data-heart-show="bpm"]').click();
  await page.locator('#btn-settings-close').click();
  await expect(page.locator('#heart-badge .zone-bpm')).toHaveText(/^1[45]\d$/, { timeout: 3000 });
  await page.locator('#btn-start').click();
  await page.waitForTimeout(1500);
  const hud = await page.locator('#hud').boundingBox();
  const badge = await page.locator('#heart-badge').boundingBox();
  expect(badge.y).toBeGreaterThanOrEqual(hud.y + hud.height);
  expect(badge.x + badge.width).toBeLessThanOrEqual(page.viewportSize().width); // 숫자가 붙어도 화면 밖으로 안 나감
  await page.screenshot({ path: 'tests/e2e/screenshots/b3-3-heart-bpm.png' });
  expect(errors).toEqual([]);
});

// B5 최대심박 자동 학습: 공식(35살 184)보다 높은 심박이 내내 유지되면 최대심박을 올리고, 설정에서 지울 수 있다
test('공식보다 높은 심박이 유지되면 최대심박을 올리고, 새로고침해도 기억, 지우면 다시 공식', async ({ page }) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=1&hr=196&learnSec=3');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-settings').click();
  await page.locator('#btn-heart').click();
  await page.locator('#btn-settings-close').click();
  await page.waitForTimeout(4000); // 서 있는 동안은 배우지 않음
  expect(await page.evaluate(() => window.__game.maxHr)).toBe(184);
  await page.locator('#btn-start').click();
  await page.waitForFunction(() => window.__game.maxHr >= 194, null, { timeout: 15000 });
  const learned = await page.evaluate(() => window.__game.maxHr);
  expect(learned).toBeLessThanOrEqual(198);
  await page.locator('#btn-start').click(); // 일시정지
  await page.locator('#btn-settings').click();
  await expect(page.locator('#maxhr-value')).toHaveText(String(learned));
  await expect(page.locator('#maxhr-hint')).toHaveText('달리며 배운 값');
  await page.locator('#age-value').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/e2e/screenshots/b5-learned-maxhr.png' });

  await page.reload();
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  expect(await page.evaluate(() => window.__game.maxHr)).toBe(learned);
  await page.locator('#btn-settings').click();
  await page.locator('#btn-maxhr-auto').click();
  await expect(page.locator('#maxhr-value')).toHaveText('184');
  await expect(page.locator('#maxhr-hint')).toHaveText('35살 기준 자동');
  expect(errors).toEqual([]);
});

// 2026-12-11 사용자 관찰: 워치 심박이 5~10초씩 자주 빔 → 마지막 심박 뒤 20초까지는 마지막 단계 유지, 그 뒤 "심박 끊김"
test('심박이 잠깐 끊기면 마지막 단계를 그대로 보이고, 20초 넘게 안 오면 "심박 끊김"', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/?debug=1&hr=150');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-settings').click();
  await page.locator('#btn-heart').click();
  await expect(page.locator('#heart-status')).toContainText('bpm', { timeout: 5000 });
  await page.locator('#btn-heart').click(); // 끊기: 더는 심박이 안 옴
  const cutAt = Date.now();
  await page.locator('#btn-settings-close').click();
  await page.waitForTimeout(14000); // 14초 빔: 평균 구간(10초)은 비었지만 유지
  await expect(page.locator('#heart-badge .zone-name')).toHaveText('무산소');
  await page.screenshot({ path: 'tests/e2e/screenshots/heart-hold.png' });
  await expect(page.locator('#heart-badge .zone-name')).toHaveText('심박 끊김', { timeout: 10000 });
  expect(Date.now() - cutAt).toBeGreaterThan(19000);
  await page.screenshot({ path: 'tests/e2e/screenshots/heart-lost.png' });
});
