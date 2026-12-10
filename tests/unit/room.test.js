import { describe, it, expect, afterEach } from 'vitest';
import { createFakeTransport } from '../../src/net/fake-transport.js';
import { createRoomSession, colorForId } from '../../src/net/room.js';
import { createFriends } from '../../src/sim/friends.js';

// 탭끼리 메시지는 비동기라, 다른 테스트와 함께 돌아 느려져도 넉넉히 기다린다
const tick = () => new Promise((r) => setTimeout(r, 120));
const open = [];
afterEach(async () => { await Promise.all(open.splice(0).map((s) => s.leave())); });

/** 기기 하나: 가짜 연결 + 달리기 상태 흉내 + 방 */
function device(id, clock, skewMs = 0) {
  const me = { distanceM: 0, speedKmh: 8, phase: 'ready' };
  const friends = createFriends();
  const sent = [];
  const transport = createFakeTransport({ selfId: id });
  const origSend = transport.send.bind(transport);
  transport.send = (event, payload) => { sent.push([event, payload]); origSend(event, payload); };
  let wentAt = null;
  let late = null;
  const cheers = [];
  const session = createRoomSession({
    transport, friends,
    getMyState: () => me,
    onGo: (lateSec) => { me.phase = 'running'; wentAt = clock.wall; late = lateSec; }, // wentAt = 실제(공통) 시각
    onCheer: (m, kind, count) => cheers.push(`${m.nickname}:${kind}:${count}`),
    wallNow: () => clock.wall + skewMs,
    perfNowSec: () => clock.perf,
  });
  open.push(session);
  return { me, friends, session, sent, get wentAt() { return wentAt; }, get late() { return late; }, cheers };
}

describe('방', () => {
  it('같은 코드로 들어가면 서로 보이고, 방장만 출발할 수 있다', async () => {
    const clock = { wall: 1000, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    expect(a.session.members.map((m) => m.nickname)).toEqual(['가', '나']);
    expect(b.session.members.find((m) => m.id === 'a')?.host).toBe(true);
    expect(a.session.canStart).toBe(true);
    expect(b.session.canStart).toBe(false);
  });

  it('방장이 출발하면 모두 같은 시각(5초 뒤)에 출발한다', async () => {
    const clock = { wall: 1000, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    a.session.requestStart();
    await tick();
    expect(a.session.update()).toBeCloseTo(5, 5);
    expect(b.session.update()).toBeCloseTo(5, 5);
    clock.wall = 5999;
    a.session.update(); b.session.update();
    expect(a.me.phase).toBe('ready');
    clock.wall = 6000;
    a.session.update(); b.session.update();
    expect(a.wentAt).toBe(6000);
    expect(b.wentAt).toBe(6000);
  });

  it('기기 시계가 3초 어긋나 있어도 실제로는 같은 순간에 출발한다', async () => {
    const clock = { wall: 1000, perf: 0 };
    const a = device('a', clock); // 방장(PC): 시계가 정확
    const b = device('b', clock, -3000); // 친구 폰: 시계가 3초 늦음
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    for (let i = 0; i < 15; i++) await tick(); // 시계 맞추기 신호가 오가길 기다림
    expect(b.session.clockOffsetMs('a')).toBeCloseTo(3000, -1);
    expect(a.session.clockOffsetMs('b')).toBeCloseTo(-3000, -1);
    a.session.requestStart();
    await tick();
    for (clock.wall = 1000; clock.wall <= 20000 && !(a.wentAt && b.wentAt); clock.wall += 10) {
      a.session.update(); b.session.update();
    }
    expect(a.wentAt).not.toBeNull();
    expect(Math.abs(a.wentAt - b.wentAt)).toBeLessThanOrEqual(50);
  });

  it('화면이 꺼져 있다 늦게 돌아오면 늦은 만큼 알려 준다 (이미 달린 것으로 치게)', async () => {
    const clock = { wall: 1000, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    a.session.requestStart();
    await tick();
    clock.wall = 6000;
    a.session.update(); // 방장은 제때
    clock.wall = 9500; // 친구 탭은 3.5초 늦게 다시 그려짐
    b.session.update();
    expect(a.late).toBe(0);
    expect(b.late).toBeCloseTo(3.5, 5);
  });

  it('달리는 중엔 1초마다, 상태가 바뀌면 바로 보낸다 (안 달릴 땐 안 보냄)', async () => {
    const clock = { wall: 0, perf: 0 };
    const a = device('a', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    a.session.update(); // 처음 상태
    a.sent.length = 0;
    for (clock.perf = 0; clock.perf < 3; clock.perf += 0.1) a.session.update();
    expect(a.sent.filter(([e]) => e === 'state')).toHaveLength(0); // 대기 중
    a.me.phase = 'running';
    for (clock.perf = 3; clock.perf < 6.05; clock.perf += 0.1) a.session.update();
    expect(a.sent.filter(([e]) => e === 'state').length).toBeGreaterThanOrEqual(3);
    expect(a.sent.filter(([e]) => e === 'state').length).toBeLessThanOrEqual(4);
  });

  it('친구 상태를 받으면 친구 목록에 위치가 생긴다', async () => {
    const clock = { wall: 0, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    b.me.distanceM = 42; b.me.phase = 'running';
    b.session.update();
    await tick();
    const views = a.friends.update(0);
    expect(views).toHaveLength(1);
    expect(views[0].nickname).toBe('나');
    expect(views[0].bib).toBe('2');
    expect(views[0].distanceM).toBeCloseTo(42, 1);
  });

  it('내 심박 단계를 위치와 함께 보내고, 친구 쪽에 보인다 (B4, 메시지 수는 그대로)', async () => {
    const clock = { wall: 0, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    b.me.zone = 3; b.me.phase = 'running';
    b.session.update();
    await tick();
    expect(a.friends.update(0)[0].zone).toBe(3);
    const last = b.sent.filter(([e]) => e === 'state').at(-1);
    expect(Object.keys(last[1]).sort()).toEqual(['distanceM', 'phase', 'seq', 'speedKmh', 'zone']); // 심박 숫자(bpm)는 안 보냄
    b.me.zone = null; clock.perf += 1.1; // 워치 끊김 → 다음 1초 소식에 반영
    b.session.update();
    await tick();
    expect(a.friends.update(0)[0].zone).toBe(null);
  });

  it('방장이 나가면 남은 사람이 출발할 수 있다', async () => {
    const clock = { wall: 0, perf: 0 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    await a.session.leave();
    await tick();
    expect(b.session.canStart).toBe(true);
  });

  it('응원: 마음껏 눌러도 되고, 0.4초 동안 모아 종류별로 한 번에 보낸다', async () => {
    const clock = { wall: 0, perf: 10 };
    const a = device('a', clock); const b = device('b', clock);
    await a.session.join('ABCD', { nickname: '가', bib: '1' }, true);
    await b.session.join('ABCD', { nickname: '나', bib: '2' }, false);
    await tick();
    a.sent.length = 0;
    for (let i = 0; i < 3; i++) expect(a.session.sendCheer('heart')).toBe(true);
    a.session.sendCheer('없는종류'); // 모르는 종류는 기본(하트)
    a.session.sendCheer('clap');
    a.session.update();
    expect(a.sent.filter(([e]) => e === 'cheer')).toHaveLength(0); // 아직 모으는 중
    clock.perf = 10.5;
    a.session.update();
    expect(a.sent.filter(([e]) => e === 'cheer')).toHaveLength(2); // 하트 4번 + 박수 1번 = 메시지 2개
    await tick();
    expect(b.cheers).toEqual(['가:heart:4', '가:clap:1']);
    expect(a.cheers).toEqual([]);
    for (let i = 0; i < 30; i++) a.session.sendCheer('party'); // 아주 많이 눌러도 한 번에 최대 10개
    clock.perf = 11;
    a.session.update();
    await tick();
    expect(b.cheers.at(-1)).toBe('가:party:10');
  });

  it('같은 id는 어느 기기에서나 같은 색', () => {
    expect(colorForId('abc')).toBe(colorForId('abc'));
  });
});
