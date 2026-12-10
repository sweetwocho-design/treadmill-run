// 가짜 연결: 같은 브라우저의 탭끼리 BroadcastChannel로 통한다. Supabase 계정 없이 개발·E2E 검사용.
// Presence는 흉내 낸다: 들어오면 'hello', 다른 탭이 'here'로 답하고, 2초마다 살아 있다는 신호, 6초 없으면 나간 것으로.
import { NET } from '../config.js';

/** @typedef {import('./transport.js').Member} Member */

/**
 * @param {{
 *   selfId?: string,
 *   channelFactory?: (name: string) => BroadcastChannel,
 *   now?: () => number,
 *   setInterval?: typeof globalThis.setInterval,
 *   clearInterval?: typeof globalThis.clearInterval,
 * }} [opts]
 * @returns {import('./transport.js').Transport}
 */
export function createFakeTransport(opts = {}) {
  const selfId = opts.selfId ?? `fake-${Math.random().toString(36).slice(2, 10)}`;
  const channelFactory = opts.channelFactory ?? ((name) => new BroadcastChannel(name));
  const now = opts.now ?? (() => Date.now());
  const setIntervalFn = opts.setInterval ?? globalThis.setInterval;
  const clearIntervalFn = opts.clearInterval ?? globalThis.clearInterval;

  /** @type {BroadcastChannel | null} */
  let channel = null;
  /** @type {Member | null} */
  let me = null;
  /** @type {Map<string, { member: Member, seenAt: number }>} */
  const others = new Map();
  const eventListeners = new Map(); // event → Set<cb>
  const memberListeners = new Set();
  let timer = null;

  function post(msg) { channel?.postMessage({ ...msg, from: selfId }); }

  function members() {
    const list = [...others.values()].map((o) => o.member);
    if (me) list.push(me);
    return list.sort((a, b) => a.id.localeCompare(b.id));
  }

  function emitMembers() {
    const list = members();
    for (const cb of memberListeners) cb(list);
  }

  function onMessage(ev) {
    const msg = ev.data;
    if (!msg || msg.from === selfId) return;
    switch (msg.kind) {
      case 'hello':
        others.set(msg.from, { member: msg.member, seenAt: now() });
        post({ kind: 'here', member: me });
        emitMembers();
        break;
      case 'here':
      case 'beat': {
        const known = others.get(msg.from);
        const changed = !known || JSON.stringify(known.member) !== JSON.stringify(msg.member);
        others.set(msg.from, { member: msg.member, seenAt: now() });
        if (changed) emitMembers();
        break;
      }
      case 'bye':
        if (others.delete(msg.from)) emitMembers();
        break;
      case 'event':
        for (const cb of eventListeners.get(msg.event) ?? []) cb(msg.payload, msg.from);
        break;
    }
  }

  function heartbeat() {
    post({ kind: 'beat', member: me });
    const limit = now() - NET.presenceTimeoutSec * 1000;
    let removed = false;
    for (const [id, o] of others) if (o.seenAt < limit) { others.delete(id); removed = true; }
    if (removed) emitMembers();
  }

  return {
    selfId,
    async join(roomCode, member) {
      if (channel) await this.leave();
      me = { ...member, id: selfId };
      channel = channelFactory(`treadmill-room:${roomCode}`);
      channel.onmessage = onMessage;
      post({ kind: 'hello', member: me });
      timer = setIntervalFn(heartbeat, NET.presenceHeartbeatSec * 1000);
      emitMembers();
    },
    async leave() {
      if (!channel) return;
      post({ kind: 'bye' });
      clearIntervalFn(timer);
      timer = null;
      channel.close();
      channel = null;
      me = null;
      others.clear();
      emitMembers();
    },
    updateMe(patch) {
      if (!me) return;
      me = { ...me, ...patch, id: selfId };
      post({ kind: 'beat', member: me });
      emitMembers();
    },
    send(event, payload) { post({ kind: 'event', event, payload }); },
    on(event, cb) {
      if (!eventListeners.has(event)) eventListeners.set(event, new Set());
      eventListeners.get(event).add(cb);
      return () => eventListeners.get(event)?.delete(cb);
    },
    onMembers(cb) {
      memberListeners.add(cb);
      return () => memberListeners.delete(cb);
    },
    /** 테스트에선 new BroadcastChannel(topic).postMessage({ event, payload })로 보낸다 */
    async listen(topic, event, cb) {
      const ch = channelFactory(topic);
      ch.onmessage = (ev) => { if (ev.data?.event === event) cb(ev.data.payload); };
      return () => ch.close();
    },
  };
}
