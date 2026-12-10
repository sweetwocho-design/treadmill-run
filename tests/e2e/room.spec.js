import { test, expect } from '@playwright/test';

/** 같이 달리기 창을 열고 닉네임·번호 입력 */
async function fillProfile(page, nickname, bib) {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__game?.renderCount > 5);
  await page.locator('#btn-together').click();
  await page.locator('#input-nickname').fill(nickname);
  await page.locator('#input-bib').fill(bib);
}

/** 탭 두 개를 같은 방에 넣고 바로 같이 출발 (응원 등 달리는 중 기능 확인용) */
async function startRoomPair(context) {
  const a = await context.newPage();
  const b = await context.newPage();
  await fillProfile(a, '달림이', '1024');
  await a.locator('#btn-room-create').click();
  const code = (await a.locator('#room-code').textContent())?.trim();
  await fillProfile(b, '새벽러너', '');
  await b.locator('#input-room-code').fill(code);
  await b.locator('#btn-room-join').click();
  await expect(a.locator('.member')).toHaveCount(2);
  await a.locator('#btn-room-start').click();
  for (const p of [a, b]) await p.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 10000 });
  return { a, b };
}

test('두 탭이 같은 방에 들어가 같이 출발하고 서로 보인다', async ({ context }) => {
  test.setTimeout(60000); // 카운트다운·가속까지 확인
  const errors = [];
  const a = await context.newPage();
  const b = await context.newPage();
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message));

  // 탭 A: 방 만들기
  await fillProfile(a, '달림이', '1024');
  await a.screenshot({ path: 'tests/e2e/screenshots/a3-profile.png' });
  await a.locator('#btn-room-create').click();
  const code = (await a.locator('#room-code').textContent())?.trim();
  expect(code).toMatch(/^[A-Z2-9]{4}$/);

  // 탭 B: 코드로 들어가기 (소문자로 넣어도 됨)
  await fillProfile(b, '새벽러너', '');
  await b.locator('#input-room-code').fill(code.toLowerCase());
  await b.locator('#btn-room-join').click();

  await expect(a.locator('.member')).toHaveCount(2);
  await expect(b.locator('.member')).toHaveCount(2);
  await expect(a.locator('#room-members')).toContainText('달림이 1024');
  await expect(a.locator('#btn-room-start')).toBeVisible();
  await expect(b.locator('#btn-room-start')).toBeHidden();
  await expect(b.locator('#room-wait')).toBeVisible();
  await expect(a.locator('#btn-start')).toBeHidden(); // 혼자 시작 버튼은 숨김
  // 대기실에서 내 시작 속도가 보이고 아래 +로 바뀜
  await expect(a.locator('#room-speed')).toHaveText('8.0');
  await a.locator('#btn-plus').click();
  await expect(a.locator('#room-speed')).toHaveText('8.1');
  await a.locator('#btn-minus').click();
  // 대기실의 속도 숫자를 눌러도 숫자판이 열림 (방 판 위에 보임)
  await a.locator('#btn-room-speed').click();
  await expect(a.locator('#speed-pad')).toBeVisible();
  await a.locator('#speed-pad-keys [data-kmh="10"]').click();
  await expect(a.locator('#room-speed')).toHaveText('10.0');
  await a.locator('#btn-room-speed').click();
  await a.locator('#speed-pad-keys [data-kmh="8"]').click();
  await expect(a.locator('#room-speed')).toHaveText('8.0');
  await a.screenshot({ path: 'tests/e2e/screenshots/a3-room.png' });

  // 방장 출발 → 카운트다운 → 같이 출발
  await a.locator('#btn-room-start').click();
  await expect(a.locator('#countdown')).toBeVisible();
  await expect(b.locator('#countdown')).toBeVisible();
  await expect(b.locator('#countdown-hint')).toBeVisible();
  await b.screenshot({ path: 'tests/e2e/screenshots/a3-countdown.png' });
  await a.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 8000 });
  await b.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 8000 });
  const ta = await a.evaluate(() => window.__game.runStartedAtMs);
  const tb = await b.evaluate(() => window.__game.runStartedAtMs);
  console.log(`출발 시각 차이 ${Math.abs(ta - tb)}ms`);
  expect(Math.abs(ta - tb)).toBeLessThan(500);

  // 출발 직후엔 트레드밀처럼 서서히 빨라짐
  const early = await a.evaluate(() => window.__game.rampKmh);
  expect(early).toBeLessThan(4);
  // 3초 뒤: 서로의 캡슐이 보이고 거리가 맞음
  await a.waitForTimeout(3000);
  const ga = await a.evaluate(() => window.__game);
  const gb = await b.evaluate(() => window.__game);
  expect(ga.friendsVisible).toBe(1);
  expect(gb.friendsVisible).toBe(1);
  expect(ga.roomMembers).toBe(2);
  await a.screenshot({ path: 'tests/e2e/screenshots/a3-running.png' });

  expect(errors).toEqual([]);
});

test('응원: 5가지 중 마음껏 눌러 보내면 양쪽 화면에 이모티콘이 빠르게 떠올랐다 사라짐', async ({ context }) => {
  test.setTimeout(60000);
  const { a, b } = await startRoomPair(context);
  const errors = [];
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message));

  await expect(a.locator('#btn-cheer')).toBeVisible();
  await a.locator('#btn-cheer').click();
  await expect(a.locator('#cheer-picker button')).toHaveCount(5);
  await expect(a.locator('#cheer-picker')).toBeVisible();
  // 하트 3번 연타 + 박수 1번: 칸은 열린 채로, 내 화면에도 바로 떠오름
  // (사람 손 연타처럼 빠르게: 0.4초 안의 연타는 한 묶음으로 감)
  await a.evaluate(() => {
    const b = document.querySelector('#cheer-picker [data-kind="heart"]');
    b.click(); b.click(); b.click();
  });
  await a.locator('#cheer-picker [data-kind="clap"]').click();
  await expect(a.locator('#cheer-picker')).toBeVisible();
  expect(await a.evaluate(() => window.__game.cheerFloats)).toBe(4);
  // 응원 버튼·고르는 칸은 오른쪽 아래 (위쪽은 정보만)
  const vh = a.viewportSize().height;
  const cb = await a.locator('#btn-cheer').boundingBox();
  expect(cb.y).toBeGreaterThan(vh / 2);
  expect(cb.x + cb.width).toBeGreaterThan(a.viewportSize().width - 20);
  expect((await a.locator('#cheer-picker').boundingBox()).y).toBeGreaterThan(vh / 2);
  await a.screenshot({ path: 'tests/e2e/screenshots/a5-cheer-picker.png' });
  await a.screenshot({ path: 'tests/e2e/screenshots/a5-picker.png' });

  // 상대 화면: 같은 개수만큼 이모티콘만 떠오름 (누가 보냈는지는 안 보임), 소리는 묶음마다 한 번
  await b.waitForFunction(() => window.__game.cheerFloats >= 4, null, { timeout: 5000 });
  await b.screenshot({ path: 'tests/e2e/screenshots/a5-cheer.png' });
  expect(await b.evaluate(() => window.__game.cheerFloats)).toBe(4);
  expect(await b.evaluate(() => window.__game.cheers)).toBeLessThanOrEqual(2);
  const floatText = await b.locator('#cheer-floats').textContent();
  expect(floatText).not.toContain('달림이');
  await expect(b.locator('#cheer-floats .cheer-float')).toHaveCount(0, { timeout: 4000 }); // 빠르게 사라짐
  // 마지막으로 누르고 4초 지나면 칸이 저절로 닫힘
  await expect(a.locator('#cheer-picker')).toBeHidden({ timeout: 6000 });
  expect(errors).toEqual([]);
});

test('입력이 틀리면 안내하고 들어가지 않는다', async ({ page }) => {
  await fillProfile(page, '  ', '');
  await page.locator('#btn-room-create').click();
  await expect(page.locator('#together-error')).toHaveText('닉네임을 적어 주세요');
  await page.locator('#input-nickname').fill('가');
  await page.locator('#input-room-code').fill('AB');
  await page.locator('#btn-room-join').click();
  await expect(page.locator('#together-error')).toHaveText('방 코드 4자리를 확인해 주세요');
  await expect(page.locator('#overlay-together')).toBeVisible();
});

test('방을 나가면 다시 혼자 달리기 화면, 닉네임은 기억', async ({ page }) => {
  await fillProfile(page, '거북이', '7');
  await page.locator('#btn-room-create').click();
  await expect(page.locator('#room-panel')).toBeVisible();
  await page.locator('#btn-room-leave').click();
  await expect(page.locator('#room-panel')).toBeHidden();
  await expect(page.locator('#btn-start')).toBeVisible();
  await page.locator('#btn-together').click();
  await expect(page.locator('#input-nickname')).toHaveValue('거북이');
  await expect(page.locator('#input-bib')).toHaveValue('7');
});

test('출발 때 화면이 멈춰 있던 탭도, 돌아오면 같은 거리에서 달린다', async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await fillProfile(a, '방장', '1');
  await a.locator('#btn-room-create').click();
  const code = (await a.locator('#room-code').textContent())?.trim();
  await fillProfile(b, '늦잠', '2');
  await b.locator('#input-room-code').fill(code);
  await b.locator('#btn-room-join').click();
  await expect(a.locator('.member')).toHaveCount(2);

  // 탭 B의 화면 그리기를 멈춘다 (뒤에 깔린 탭·꺼진 화면처럼. 메시지는 계속 받음)
  await b.evaluate(() => {
    const held = [];
    window.__held = held;
    window.__realRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => { held.push(cb); return 0; };
  });
  await b.waitForTimeout(200);
  const framesBefore = await b.evaluate(() => window.__game.renderCount);
  await a.locator('#btn-room-start').click();
  await a.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 8000 });
  await a.waitForTimeout(6000); // 출발하고 6초 지나서야 돌아옴
  expect(await b.evaluate(() => window.__game.renderCount)).toBe(framesBefore); // 정말 멈춰 있었음
  await b.evaluate(() => {
    window.requestAnimationFrame = window.__realRaf;
    for (const cb of window.__held.splice(0)) window.requestAnimationFrame(cb);
  });
  await b.waitForFunction(() => window.__game.phase === 'running', null, { timeout: 5000 });

  const da = await a.evaluate(() => window.__game.distanceM);
  const db = await b.evaluate(() => window.__game.distanceM);
  console.log(`방장 ${da.toFixed(1)}m / 늦게 돌아온 탭 ${db.toFixed(1)}m`);
  expect(db).toBeGreaterThan(3); // 가속하며 6초 달린 거리(약 5m)가 이미 반영됨
  expect(Math.abs(da - db)).toBeLessThan(2);
});
