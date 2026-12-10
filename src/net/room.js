// 방 진행: 들어가기·나가기, 누가 있는지, 방장 출발 → 모두 같은 시각에 출발, 달리는 동안 1초마다 내 상태 보내기.
// 화면(DOM)은 모른다 → 단위 테스트 가능. 통신은 Transport(가짜 또는 Supabase).
import { CHEER, CLOCK_SYNC, FRIENDS, NET, ROOM } from '../config.js';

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
 *   getMyState: () => { distanceM: number, speedKmh: number, phase: RemoteState['phase'], zone?: number | null },
 *   onGo: (lateSec: number) => void,
 *   onCheer?: (from: Member, kind: string, count: number) => void,
 *   wallNow?: () => number,
 *   perfNowSec?: () => number,
 * }} deps wallNow: 기기끼리 맞추는 시계(ms, 출발 시각용). perfNowSec: 친구 움직임 계산용 시계(초)
 *   onGo(lateSec): 출발. 화면이 꺼져 있다 돌아와 늦게 알게 되면 lateSec만큼 이미 달린 것으로 친다(트레드밀은 카운트다운에 맞춰 돌았으므로)
 */
/** 모르는 응원 종류는 기본(박수)으로 */
export function cheerKind(kind) {
  return CHEER.kinds.some((k) => k.id === kind) ? kind : CHEER.kinds[0].id;
}

export function createRoomSession({ transport, friends, getMyState, onGo, onCheer, wallNow = () => Date.now(), perfNowSec = () => performance.now() / 1000 }) {
  /** @type {Member[]} */
  let members = [];
  let code = '';
  let joined = false;
  let isHost = false;
  /** @type {number | null} */
  let startAt = null;
  /** 내가 방장일 때 고른 방 모드 */
  let myMode = 'distance';
  let seq = 0;
  let nextSendSec = 0;
  let lastPhase = '';
  /** 아직 안 보낸 응원 { kind: 개수 }, 보낼 시각 */
  let pendingCheers = new Map();
  let cheerFlushSec = Infinity;
  function flushCheers() {
    for (const [kind, count] of pendingCheers) transport.send('cheer', { kind, count });
    pendingCheers = new Map();
    cheerFlushSec = Infinity;
  }
  const listeners = new Set();
  const unsubs = [];
  /**
   * 시계 차이: 상대 시계 - 내 시계(ms). 신호를 주고받은 시간(왕복)이 가장 짧았던 것을 쓴다(지연 영향이 가장 적음).
   * @type {Map<string, { offsetMs: number, rttMs: number, samples: number }>}
   */
  const clocks = new Map();

  function ping(id) { transport.send('ping', { to: id, t0: wallNow() }); }

  /** 상대가 보낸 시각을 내 시계로 바꾼다 (아직 못 쟀으면 그대로) */
  function toLocal(fromId, ms) { return ms - (clocks.get(fromId)?.offsetMs ?? 0); }

  function sendState() {
    const s = getMyState();
    seq++;
    transport.send('state', { seq, distanceM: s.distanceM, speedKmh: s.speedKmh, phase: s.phase, zone: s.zone ?? null }); // 심박은 단계 숫자만(B4)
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
    /** 시계 차이(ms, 상대 - 나). 테스트·디버그용 */
    clockOffsetMs(id) { return clocks.get(id)?.offsetMs ?? null; },
    /** 출발을 누를 수 있는가: 방장, 또는 방장이 나갔으면 누구나 */
    /** 방 모드: 방장이 고른 것(방장 정보에 실려 옴). 'distance' = 실제 거리, 'group' = 모두 나란히 */
    get mode() {
      if (isHost) return myMode;
      return members.find((m) => m.host)?.mode === 'group' ? 'group' : 'distance';
    },
    get canStart() { return joined && startAt === null && (isHost || !members.some((m) => m.host)); },
    /** 화면을 다시 그릴 때 (멤버·출발 예약이 바뀌면) */
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },

    /**
     * 실패하면(인터넷·로그인 문제) 원래대로 되돌리고 오류를 던진다.
     * @param {string} roomCode @param {{ nickname: string, bib: string }} profile @param {boolean} host
     * @param {'distance' | 'group'} [mode] 방장만 의미 있음
     */
    async join(roomCode, profile, host, mode = 'distance') {
      try {
        await transport.ready?.(); // 로그인이 끝나야 내 id(selfId)를 안다
        code = roomCode;
        isHost = host;
        myMode = host && mode === 'group' ? 'group' : 'distance';
        unsubs.push(transport.onMembers((list) => {
          const newcomers = list.filter((m) => m.id !== transport.selfId && !members.some((o) => o.id === m.id));
          const added = newcomers.length > 0;
          members = list;
          for (const m of newcomers) if (!clocks.has(m.id)) ping(m.id); // 새로 만난 사람과 시계 맞추기
          friends.setMembers(list.filter((m) => m.id !== transport.selfId));
          if (added && joined) sendState(); // 새로 들어온 사람도 내 위치를 바로 알게
          emit();
        }));
        unsubs.push(transport.on('state', (p, from) => friends.receive(from, p, perfNowSec())));
        unsubs.push(transport.on('start', (p, from) => { if (Number.isFinite(p?.startAt)) scheduleStart(toLocal(from, p.startAt)); }));
        unsubs.push(transport.on('cheer', (p, from) => {
          const m = members.find((x) => x.id === from);
          const count = Math.max(1, Math.min(CHEER.maxPerBatch, Math.floor(Number(p?.count) || 1)));
          if (m) onCheer?.(m, cheerKind(p?.kind), count);
        }));
        // 시계 맞추기: ping을 받으면 내 시각을 붙여 돌려주고, pong을 받으면 차이를 계산
        unsubs.push(transport.on('ping', (p, from) => {
          if (p?.to === transport.selfId) transport.send('pong', { to: from, t0: p.t0, t1: wallNow() });
        }));
        unsubs.push(transport.on('pong', (p, from) => {
          if (p?.to !== transport.selfId || !Number.isFinite(p.t0) || !Number.isFinite(p.t1)) return;
          const t2 = wallNow();
          const rttMs = t2 - p.t0;
          const offsetMs = p.t1 - (p.t0 + rttMs / 2); // 상대가 답한 순간 = 왕복의 가운데로 침
          const c = clocks.get(from) ?? { offsetMs, rttMs, samples: 0 };
          if (rttMs <= c.rttMs) { c.offsetMs = offsetMs; c.rttMs = rttMs; }
          c.samples++;
          clocks.set(from, c);
          if (c.samples < CLOCK_SYNC.samples) ping(from);
        }));
        await transport.join(roomCode, { id: transport.selfId, nickname: profile.nickname, bib: profile.bib, color: colorForId(transport.selfId), host, ...(host ? { mode: myMode } : {}) });
        joined = true;
        sendState();
        emit();
      } catch (err) {
        for (const u of unsubs.splice(0)) u();
        members = []; code = ''; isHost = false; joined = false;
        clocks.clear();
      pendingCheers = new Map(); cheerFlushSec = Infinity;
        pendingCheers = new Map(); cheerFlushSec = Infinity;
        friends.setMembers([]);
        emit();
        throw err;
      }
    },

    async leave() {
      for (const u of unsubs.splice(0)) u();
      clocks.clear();
      pendingCheers = new Map(); cheerFlushSec = Infinity;
      await transport.leave();
      friends.setMembers([]);
      members = [];
      joined = false;
      isHost = false;
      startAt = null;
      code = '';
      emit();
    },

    /**
     * 응원 보내기. 몇 번이든 눌러도 되고, batchSec 동안 모아서 update()에서 한 번에 보낸다.
     * @param {string} [kind] CHEER.kinds의 id @returns {boolean} 받아들였으면 true
     */
    sendCheer(kind) {
      if (!joined) return false;
      const k = cheerKind(kind);
      pendingCheers.set(k, Math.min(CHEER.maxPerBatch, (pendingCheers.get(k) ?? 0) + 1));
      if (cheerFlushSec === Infinity) cheerFlushSec = perfNowSec() + CHEER.batchSec;
      return true;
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
      if (nowSec >= cheerFlushSec) flushCheers();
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
