import { describe, it, expect, afterEach } from 'vitest';
import { createFakeTransport } from '../../src/net/fake-transport.js';
import { makeRoomCode, normalizeRoomCode, ROOM_CODE_CHARS } from '../../src/net/transport.js';

// 탭끼리 메시지는 비동기라, 다른 테스트와 함께 돌아 느려져도 넉넉히 기다린다
const tick = () => new Promise((r) => setTimeout(r, 120));
const open = [];
function make(id, extra = {}) {
  const t = createFakeTransport({ selfId: id, ...extra });
  open.push(t);
  return t;
}
afterEach(async () => { await Promise.all(open.splice(0).map((t) => t.leave())); });

describe('방 코드', () => {
  it('4자리, 헷갈리는 글자 없음', () => {
    for (let i = 0; i < 200; i++) {
      const c = makeRoomCode();
      expect(c).toHaveLength(4);
      expect(c).not.toMatch(/[01OIL]/);
    }
  });
  it('입력 정리: 소문자·공백 허용, 틀리면 null', () => {
    expect(normalizeRoomCode(' ab c d ')).toBe('ABCD');
    expect(normalizeRoomCode('AB0D')).toBeNull();
    expect(normalizeRoomCode('ABC')).toBeNull();
    expect(normalizeRoomCode(null)).toBeNull();
    expect(ROOM_CODE_CHARS).toHaveLength(31);
  });
});

describe('가짜 연결 (탭끼리)', () => {
  it('같은 방에 들어가면 서로 멤버 목록에 보인다', async () => {
    const a = make('a'); const b = make('b');
    let seenByA = [];
    a.onMembers((m) => { seenByA = m; });
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('ABCD', { id: '', nickname: '나', color: 2 });
    await tick();
    expect(seenByA.map((m) => m.nickname)).toEqual(['가', '나']);
  });

  it('다른 방끼리는 안 보인다', async () => {
    const a = make('a'); const b = make('b');
    let seenByA = [];
    a.onMembers((m) => { seenByA = m; });
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('WXYZ', { id: '', nickname: '나', color: 2 });
    await tick();
    expect(seenByA).toHaveLength(1);
  });

  it('이벤트는 상대에게만 간다', async () => {
    const a = make('a'); const b = make('b');
    const gotA = []; const gotB = [];
    a.on('state', (p, from) => gotA.push([p, from]));
    b.on('state', (p, from) => gotB.push([p, from]));
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('ABCD', { id: '', nickname: '나', color: 2 });
    a.send('state', { seq: 0, distanceM: 10 });
    await tick();
    expect(gotA).toEqual([]);
    expect(gotB).toEqual([[{ seq: 0, distanceM: 10 }, 'a']]);
  });

  it('내 정보를 바꾸면 상대 목록에 반영된다', async () => {
    const a = make('a'); const b = make('b');
    let seenByB = [];
    b.onMembers((m) => { seenByB = m; });
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('ABCD', { id: '', nickname: '나', color: 2 });
    await tick();
    a.updateMe({ ready: true });
    await tick();
    expect(seenByB.find((m) => m.id === 'a').ready).toBe(true);
  });

  it('나가면 목록에서 빠진다', async () => {
    const a = make('a'); const b = make('b');
    let seenByA = [];
    a.onMembers((m) => { seenByA = m; });
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('ABCD', { id: '', nickname: '나', color: 2 });
    await tick();
    await b.leave();
    await tick();
    expect(seenByA.map((m) => m.id)).toEqual(['a']);
  });

  it('신호가 6초 없으면 (탭이 닫힘) 목록에서 빠진다', async () => {
    let clock = 0;
    let beatA = null;
    const a = make('a', { now: () => clock, setInterval: (fn) => { beatA = fn; return 1; }, clearInterval: () => {} });
    const b = make('b', { now: () => clock, setInterval: () => 2, clearInterval: () => {} });
    let seenByA = [];
    a.onMembers((m) => { seenByA = m; });
    await a.join('ABCD', { id: '', nickname: '가', color: 1 });
    await b.join('ABCD', { id: '', nickname: '나', color: 2 });
    await tick();
    expect(seenByA).toHaveLength(2);
    clock = 7000; // b는 신호를 안 보냄
    beatA();
    expect(seenByA.map((m) => m.id)).toEqual(['a']);
  });
});
