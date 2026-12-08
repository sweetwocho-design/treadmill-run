import { test, expect } from '@playwright/test';

const text = (page, id) => page.locator(`#${id}`).textContent();

test('처음 속도는 8.0, +를 20번 누르면 10.0', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hud-speed')).toHaveText('8.0');
  for (let i = 0; i < 20; i++) await page.locator('#btn-plus').click();
  await expect(page.locator('#hud-speed')).toHaveText('10.0');
  await expect(page.locator('#hud-pace')).toHaveText(`6'00"`);
});

test('25.0에서 +는 무시하고 안내 문구를 띄운다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('treadmill-run.speedKmh', '24.9'));
  await page.goto('/');
  await page.locator('#btn-plus').click();
  await expect(page.locator('#hud-speed')).toHaveText('25.0');
  await page.locator('#btn-plus').click();
  await expect(page.locator('#hud-speed')).toHaveText('25.0');
  await expect(page.locator('#toast')).toHaveText('25km/h 이상은 입력할 수 없어요');
  await expect(page.locator('#toast')).toHaveClass(/show/);
  await page.screenshot({ path: 'tests/e2e/screenshots/t6-max-toast.png' });
});

test('+를 누르고 있으면 계속 올라간다 (초당 약 1.0km/h)', async ({ page }) => {
  await page.goto('/');
  const box = await page.locator('#btn-plus').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1600);
  await page.mouse.up();
  const v = Number(await text(page, 'hud-speed'));
  expect(v).toBeGreaterThanOrEqual(8.8);
  expect(v).toBeLessThanOrEqual(9.5);
});

test('시작하면 거리·시간이 늘고, 일시정지하면 멈춘다', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hud-distance')).toHaveText('0.00');
  await page.locator('#btn-start').click();
  await expect(page.locator('#btn-start')).toHaveText('일시정지');
  await page.waitForTimeout(3200);
  expect(await text(page, 'hud-time')).toBe('00:03');
  await page.screenshot({ path: 'tests/e2e/screenshots/t6-running.png' });

  await page.locator('#btn-start').click();
  await expect(page.locator('#btn-start')).toHaveText('이어달리기');
  const d = await text(page, 'hud-distance');
  const t = await text(page, 'hud-time');
  await page.waitForTimeout(2000);
  expect(await text(page, 'hud-distance')).toBe(d);
  expect(await text(page, 'hud-time')).toBe(t);
});

test('숫자는 40px 이상, 버튼은 72px 이상', async ({ page }) => {
  await page.goto('/');
  for (const id of ['hud-distance', 'hud-time', 'hud-pace', 'hud-speed']) {
    const size = await page.locator(`#${id}`).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(40);
  }
  for (const id of ['btn-minus', 'btn-plus', 'btn-start']) {
    const box = await page.locator(`#${id}`).boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(72);
    expect(box.height).toBeGreaterThanOrEqual(72);
  }
});

test('마지막 속도를 기억한다', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-minus').click();
  await page.reload();
  await expect(page.locator('#hud-speed')).toHaveText('7.9');
});
