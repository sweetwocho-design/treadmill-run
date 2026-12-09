// 방 진행: 들어가기·나가기, 누가 있는지, 방장 출발 → 모두 같은 시각에 출발, 달리는 동안 1초마다 내 상태 보내기.
// 화면(DOM)은 모른다 → 단위 테스트 가능. 통신은 Transport(가짜 또는 Supabase).
import { FRIENDS, NET, ROOM } from '../config.js';

/** @typedef {import('./transport.js').Member} Member */
/** @typedef {import('../sim/remote-runner.js').RemoteState} RemoteState */

/** 기기 id로 정하는 색 (모든 기기에서 같은 사람은 같은 색) */
export function colorForId(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FRIENDS.colors[h % FRIENDS.colors.length];
}

/**
 * @param {{
 *   transport: import('./transport.js').Transport,
 *   friends: ReturnType<import('../sim/friends.js').createFriends>,
 *   getMyState: () => { distanceM: number, speedKmh: number, phase: RemoteState['phase'] },
 *   onGo: (lateSec: number) => void,
 *   wallNow?: () => number,
 *   perfNowSec?: () => number,
 * }} deps wallNow: 기기끼리 맞추는 시계(ms, 출발 시각용). perfNowSec: 친구 움직임 계산용 시계(초)
 *   onGo(lateSec): 출발. 화면이 꺼져 있다 돌아와 늦게 알게 되면 lateSec만큼 이미 달린 것으로 친다(트레드밀은 카운트다운에 맞춰 돌았으므로)
 */
export function createRoomSession({ transport, friends, getMyState, onGo, wallNow = () => Date.now(), perfNowSec = () => performance.now() / 1000 }) {
  /** @type {Member[]} */
  let members = [];
  let code = '';
  let joined = false;
  let isHost = false;
  /** @type {number | null} */
  let startAt = null;
  let seq = 0;
  let nextSendSec = 0;
  let lastPhase = '';
  const listeners = new Set();
  const unsubs = [];

  function sendState() {
    const s = getMyState();
    seq++;
    transport.send('state', { seq, distanceM: s.distanceM, speedKmh: s.speedKmh, phase: s.phase });
  }

  function emit() { for (const cb of listeners) cb(); }

  function scheduleStart(at) {
    if (startAt !== null || getMyState().phase !== 'ready') return; // 이미 출발했거나 예약됨
    startAt = at;
    emit();
  }

  return {
    get code() { return code; },
    get joined() { return joined; },
    get isHost() { return isHost; },
    get members() { return members; },
    get startAt() { return startAt; },
    /** 출발을 누를 수 있는가: 방장, 또는 방장이 나갔으면 누구나 */
    get canStart() { return joined && startAt === null && (isHost || !members.some((m) => m.host)); },
    /** 화면을 다시 그릴 때 (멤버·출발 예약이 바뀌면) */
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },

    /**
     * 실패하면(인터넷·로그인 문제) 원래대로 되돌리고 오류를 던진다.
     * @param {string} roomCode @param {{ nickname: string, bib: string }} profile @param {boolean} host
     */
    async join(roomCode, profile, host) {
      try {
        await transport.ready?.(); // 로그인이 끝나야 내 id(selfId)를 안다
        code = roomCode;
        isHost = host;
        unsubs.push(transport.onMembers((list) => {
          const added = list.some((m) => !members.some((o) => o.id === m.id));
          members = list;
          friends.setMembers(list.filter((m) => m.id !== transport.selfId));
          if (added && joined) sendState(); // 새로 들어온 사람도 내 위치를 바로 알게
          emit();
        }));
        unsubs.push(transport.on('state', (p, from) => friends.receive(from, p, perfNowSec())));
        unsubs.push(transport.on('start', (p) => { if (Number.isFinite(p?.startAt)) scheduleStart(p.startAt); }));
        await transport.join(roomCode, { id: transport.selfId, nickname: profile.nickname, bib: profile.bib, color: colorForId(transport.selfId), host });
        joined = true;
        sendState();
        emit();
      } catch (err) {
        for (const u of unsubs.splice(0)) u();
        members = []; code = ''; isHost = false; joined = false;
        friends.setMembers([]);
        emit();
        throw err;
      }
    },

    async leave() {
      for (const u of unsubs.splice(0)) u();
      await transport.leave();
      friends.setMembers([]);
      members = [];
      joined = false;
      isHost = false;
      startAt = null;
      code = '';
      emit();
    },

    /** 방장이 출발: 지금부터 countdownSec 뒤 */
    requestStart() {
      if (!this.canStart) return;
      const at = wallNow() + ROOM.countdownSec * 1000;
      transport.send('start', { startAt: at });
      scheduleStart(at);
    },

    /**
     * 매 프레임. 출발 시각이 되면 onGo, 달리는 중 1초마다·상태가 바뀌면 바로 내 상태를 보낸다.
     * @returns {number | null} 출발까지 남은 초(카운트다운 표시용), 예약 없으면 null
     */
    update() {
      if (!joined) return null;
      let remaining = null;
      if (startAt !== null && getMyState().phase === 'ready') {
        remaining = (startAt - wallNow()) / 1000;
        if (remaining <= 0) {
          onGo(Math.max(0, -remaining));
          remaining = 0;
        }
      }
      const s = getMyState();
      const nowSec = perfNowSec();
      if (s.phase !== lastPhase) {
        lastPhase = s.phase;
        sendState();
        nextSendSec = nowSec + NET.sendIntervalSec;
      } else if (s.phase === 'running' && nowSec >= nextSendSec) {
        sendState();
        nextSendSec = nowSec + NET.sendIntervalSec;
      }
      return remaining;
    },
  };
}
