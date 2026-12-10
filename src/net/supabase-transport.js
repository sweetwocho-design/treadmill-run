// 실제 연결: Supabase Realtime. 멤버 목록 = Presence, 이벤트 = Broadcast. 기기 id = 익명 로그인 사용자 id(기기에 고정).
// supabase-js는 같이 달리기를 처음 열 때만 불러온다(혼자 달리는 사람은 내려받지 않음 → 첫 화면이 가벼움).

/** @typedef {import('./transport.js').Member} Member */

/**
 * @param {{ url: string, key: string }} opts
 * @returns {import('./transport.js').Transport}
 */
export function createSupabaseTransport({ url, key }) {
  /** @type {import('@supabase/supabase-js').SupabaseClient | null} */
  let client = null;
  /** @type {import('@supabase/supabase-js').RealtimeChannel | null} */
  let channel = null;
  let selfId = '';
  /** @type {Member | null} */
  let me = null;
  const eventListeners = new Map(); // event → Set<cb>
  const memberListeners = new Set();
  /** @type {Promise<void> | null} */
  let readyPromise = null;

  function emitMembers(list) { for (const cb of memberListeners) cb(list); }

  /** Presence 상태 { key: [meta, ...] } → 멤버 목록 (같은 사람이 여러 번 있으면 마지막 것) */
  function membersFromState() {
    if (!channel) return [];
    const state = channel.presenceState();
    const list = [];
    for (const metas of Object.values(state)) {
      const m = /** @type {any} */ (metas[metas.length - 1]);
      if (m?.id) list.push({ id: m.id, nickname: m.nickname, bib: m.bib, color: m.color, host: !!m.host, ready: !!m.ready, mode: m.mode === 'group' ? 'group' : undefined });
    }
    return list.sort((a, b) => a.id.localeCompare(b.id));
  }

  return {
    get selfId() { return selfId; },

    /** 라이브러리 불러오기 + 익명 로그인 (이미 로그인돼 있으면 그대로) */
    ready() {
      readyPromise ??= (async () => {
        const { createClient } = await import('@supabase/supabase-js');
        client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
        const { data } = await client.auth.getSession();
        let user = data.session?.user ?? null;
        if (!user) {
          const res = await client.auth.signInAnonymously();
          if (res.error) throw res.error;
          user = res.data.user;
        }
        if (!user) throw new Error('익명 로그인 실패');
        selfId = user.id;
      })();
      readyPromise.catch(() => { readyPromise = null; }); // 실패하면 다음에 다시 시도
      return readyPromise;
    },

    async join(roomCode, member) {
      await this.ready();
      if (channel) await this.leave();
      me = { ...member, id: selfId };
      const ch = /** @type {NonNullable<typeof client>} */ (client).channel(`room:${roomCode}`, {
        config: { presence: { key: selfId }, broadcast: { self: false } },
      });
      channel = ch;
      ch.on('presence', { event: 'sync' }, () => emitMembers(membersFromState()));
      ch.on('broadcast', { event: '*' }, ({ event, payload }) => {
        if (!payload || payload.from === selfId) return;
        for (const cb of eventListeners.get(event) ?? []) cb(payload.data, payload.from);
      });
      await new Promise((resolve, reject) => {
        let settled = false;
        ch.subscribe(async (status, err) => {
          if (status === 'SUBSCRIBED') {
            await ch.track(me);
            if (!settled) { settled = true; resolve(undefined); }
          } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !settled) {
            settled = true;
            reject(err ?? new Error(status));
          }
          // 처음 연결 뒤 끊겼다 다시 붙으면 SUBSCRIBED가 다시 오고, 위에서 다시 track 한다
        });
      });
      emitMembers(membersFromState());
    },

    async leave() {
      if (!channel || !client) return;
      const ch = channel;
      channel = null;
      me = null;
      try { await ch.untrack(); } catch { /* 이미 끊김 */ }
      await client.removeChannel(ch);
      emitMembers([]);
    },

    updateMe(patch) {
      if (!me || !channel) return;
      me = { ...me, ...patch, id: selfId };
      channel.track(me);
    },

    send(event, payload) {
      channel?.send({ type: 'broadcast', event, payload: { from: selfId, data: payload } });
    },

    on(event, cb) {
      if (!eventListeners.has(event)) eventListeners.set(event, new Set());
      eventListeners.get(event).add(cb);
      return () => eventListeners.get(event)?.delete(cb);
    },

    onMembers(cb) {
      memberListeners.add(cb);
      return () => memberListeners.delete(cb);
    },

    /** 워치 앱은 REST(POST /realtime/v1/api/broadcast/{topic}/events/{event})로 보내고, 여기선 그 채널을 듣는다 */
    async listen(topic, event, cb) {
      await this.ready();
      const c = /** @type {NonNullable<typeof client>} */ (client);
      const ch = c.channel(topic).on('broadcast', { event }, ({ payload }) => cb(payload));
      ch.subscribe(); // 끊기면 supabase-js가 다시 붙음
      return () => { c.removeChannel(ch); };
    },
  };
}
