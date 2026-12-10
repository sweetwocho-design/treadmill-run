// 친구 목록: 멤버 정보(닉네임·색) + 거리 채우기(remote-runner)를 한데 묶어, 화면에 줄 FriendView를 만든다.
import { createRemoteRunner } from './remote-runner.js';

/** @typedef {import('./remote-runner.js').RemoteState} RemoteState */
/** @typedef {import('../scene/remote-runners.js').FriendView} FriendView */

export function createFriends() {
  /** @type {Map<string, { nickname: string, bib?: string | number | null, color: number, runner: ReturnType<typeof createRemoteRunner> }>} */
  const map = new Map();
  /** @type {FriendView[]} */
  const views = [];

  return {
    get size() { return map.size; },
    /** 멤버 목록이 바뀔 때 (나는 빼고 넘긴다). 새 사람은 추가, 없어진 사람은 삭제 */
    setMembers(members) {
      const ids = new Set(members.map((m) => m.id));
      for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
      for (const m of members) {
        const f = map.get(m.id);
        if (f) { f.nickname = m.nickname; f.bib = m.bib; f.color = m.color; }
        else map.set(m.id, { nickname: m.nickname, bib: m.bib, color: m.color, runner: createRemoteRunner() });
      }
    },
    /** @param {string} id @param {RemoteState} s @param {number} nowSec */
    receive(id, s, nowSec) { map.get(id)?.runner.receive(s, nowSec); },
    /** 매 프레임. 아직 상태를 한 번도 못 받은 친구는 빼고 돌려준다. 반환 배열은 재사용된다 */
    update(nowSec) {
      views.length = 0;
      for (const [id, f] of map) {
        f.runner.update(nowSec);
        if (!f.runner.hasData) continue;
        const stale = f.runner.isStale(nowSec);
        views.push({ id, nickname: f.nickname, bib: f.bib, color: f.color, distanceM: f.runner.distanceM, speedKmh: f.runner.speedKmh, stale, zone: stale ? null : f.runner.zone });
      }
      return views;
    },
  };
}

/**
 * 디버그용 가짜 친구 n명(?friends=n): 1초마다 상태를 보내는 친구를 흉내 내어 실제와 같은 경로(receive→update)로 넣는다.
 * i번째 친구: 출발 위치 offsets[i] m, 속도 = 내 속도 + speedDelta[i]
 * firstAtM: 첫 친구를 내 기준 이 거리(m, 음수 = 뒤)에 같은 속도로 고정 (?friendAt=, 겹침 확인용)
 */
export function createDebugFriendFeed(friends, n, colors, firstAtM, firstSpeedDelta, firstKmh) {
  const offsets = [4, -3, 9, 1.5, 14, -6, 20, 30];
  const speedDelta = [0, 0.5, -0.5, 1, -1, 0.3, 0, 0];
  if (firstAtM !== undefined && Number.isFinite(firstAtM)) { offsets[0] = firstAtM; speedDelta[0] = 0; }
  if (firstSpeedDelta !== undefined && Number.isFinite(firstSpeedDelta)) speedDelta[0] = firstSpeedDelta; // ?friendSpeed= (지나치기 확인용)
  const members = [];
  const names = ['달림이', '새벽러너', '거북이', '런린이', '토끼발', '바람', '하늘', '초코'];
  const bibs = [1024, null, 7, 2026, null, 42, 815, 3];
  const zones = [3, null, 2, 5, 1, 4, 0, null]; // B4 심박 단계 (null = 워치 없음)
  for (let i = 0; i < n; i++) members.push({ id: `debug-${i}`, nickname: names[i % names.length], bib: bibs[i % bibs.length], color: colors[i % colors.length] });
  friends.setMembers(members);
  let seq = 0;
  let nextSendSec = 0;
  let elapsed = 0;
  return {
    /** @param {number} nowSec @param {number} mySpeedKmh @param {number} dtSec @param {boolean} running */
    update(nowSec, mySpeedKmh, dtSec, running) {
      if (running) elapsed += dtSec;
      if (nowSec < nextSendSec) return;
      nextSendSec = nowSec + 1;
      seq++;
      members.forEach((m, i) => {
        // ?friendKmh= 첫 친구는 내 속도와 상관없이 이 속도 (지나치기 확인용)
        const kmh = i === 0 && Number.isFinite(firstKmh) ? firstKmh : Math.max(0, mySpeedKmh + speedDelta[i % speedDelta.length]);
        friends.receive(m.id, { seq, distanceM: offsets[i % offsets.length] + (kmh / 3.6) * elapsed, speedKmh: kmh, phase: running ? 'running' : 'ready', zone: zones[i % zones.length] }, nowSec);
      });
    },
  };
}
