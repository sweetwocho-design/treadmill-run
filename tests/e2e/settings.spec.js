import { test, expect } from '@playwright/test';

/** 디버그 표시에서 값 하나 읽기 */
const readDebug = async (page, key) => {
  const text = await page.locator('#debug-panel').textContent();
  const line = text.split('\n').find((l) => l.startsWith(`${key} `));
  return line?.slice(key.length + 1);
};

/** 출발·이어달리기 뒤 트레드밀 가속이 끝나고 박자가 자리 잡을 때까지 */
const waitFullSpeed = async (page) => {
  await page.waitForFunction(() => window.__game.rampKmh >= 8, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
};

test('설정 화면: 키 190 → 같은 속도에서 케이던스가 170cm보다 낮다, 새로고침해도 유지', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/?debug=1');
  await page.locator('#btn-settings').click();
  await expect(page.locator('#overlay-settings')).toBeVisible();
  await page.locator('#toggle-debug').click();
  await page.locator('#btn-settings-close').click();

  // 170cm로 8km/h 달리기
  await page.locator('#btn-start').click();
  await expect(page.locator('#btn-settings')).toBeHidden(); // 달리는 중엔 숨김
  await expect(page.locator('#debug-panel')).toBeVisible();
  await waitFullSpeed(page);
  const spm170 = Number(await readDebug(page, 'spm'));
  expect(spm170).toBeCloseTo(163, -1);

  // 일시정지 → 키 190
  await page.locator('#btn-start').click();
  await page.locator('#btn-settings').click();
  for (let i = 0; i < 20; i++) await page.locator('#btn-height-plus').click();
  await expect(page.locator('#height-value')).toHaveText('190');
  await page.screenshot({ path: 'tests/e2e/screenshots/t12-settings.png' });
  await page.locator('#btn-settings-close').click();
  await expect(page.locator('#cadence-value')).not.toHaveText(String(spm170)); // 추천값도 키를 따라감

  await page.locator('#btn-start').click(); // 이어달리기
  await waitFullSpeed(page);
  const spm190 = Number(await readDebug(page, 'spm'));
  console.log(`8km/h 케이던스: 170cm ${spm170} → 190cm ${spm190}`);
  expect(spm190).toBeLessThan(spm170 - 3);
  expect(await readDebug(page, '키')).toBe('190cm');
  await page.screenshot({ path: 'tests/e2e/screenshots/t12-debug.png' });

  await page.reload();
  await page.locator('#btn-settings').click();
  await expect(page.locator('#height-value')).toHaveText('190');
  await expect(page.locator('#toggle-debug')).toHaveText('켬');
});

test('발소리 끄기·음량이 실제 소리에 반영되고 저장된다', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 0);
  expect(await page.evaluate(() => window.__game.audioVolume)).toBeCloseTo(0.6);

  await page.locator('#btn-settings').click();
  await page.locator('#btn-volume-plus').click();
  await expect(page.locator('#volume-value')).toHaveText('70');
  await page.waitForFunction(() => Math.abs(window.__game.audioVolume - 0.7) < 1e-6);

  await page.locator('#toggle-sound').click();
  await expect(page.locator('#toggle-sound')).toHaveText('끔');
  await page.waitForFunction(() => window.__game.audioVolume === 0);

  await page.reload();
  await page.waitForFunction(() => window.__game?.renderCount > 0);
  expect(await page.evaluate(() => window.__game.audioVolume)).toBe(0);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#volume-value')).toHaveText('70');
});

test('흔들림 빠른 버튼은 없고(설정에서만), 설정 버튼은 톱니 아이콘만 — 56px 이상', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#btn-shake')).toHaveCount(0);
  const btn = page.locator('#btn-settings');
  await expect(btn).toHaveText('⚙');
  await expect(btn).toHaveAttribute('aria-label', '설정');
  const box = await btn.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(56);
  expect(box.height).toBeGreaterThanOrEqual(56);
  await page.screenshot({ path: 'tests/e2e/screenshots/chips-tidy.png' });
});

test('키는 140~210cm 밖으로 못 나간다', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-settings').click();
  const box = await page.locator('#btn-height-plus').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(6000); // 길게 누르면 1초에 10씩 → 40cm 넘게 올라갈 시간
  await page.mouse.up();
  await expect(page.locator('#height-value')).toHaveText('210');
});
