// W1 전용 워치 앱 → 게임: 워치 앱이 심박을 인터넷으로(Supabase 채널 watch-hr-<코드>) 보내고 게임이 듣는다.
// 블루투스 연결·고르는 창 없음. 처음 한 번 게임의 "워치 코드"를 워치에 넣으면 끝.
import { WATCH } from '../config.js';

const CODE_KEY = 'treadmill-run.watchCode';
const LINKED_KEY = 'treadmill-run.watchLinked';

/** 워치 코드: 숫자 6자리, 기기에 저장(한 번 정하면 그대로) */
export function getWatchCode(storage = localStorage, random = Math.random) {
  let code = storage.getItem(CODE_KEY);
  if (!code || !/^\d{6}$/.test(code)) {
    code = String(Math.floor(random() * 900000) + 100000);
    storage.setItem(CODE_KEY, code);
  }
  return code;
}

/** 화면에 보이기 좋게 "123 456" */
export const formatWatchCode = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;
export const watchTopic = (code) => `watch-hr-${code}`;

/** @typedef {'off' | 'waiting' | 'connected'} WatchState */

/**
 * @param {{
 *   transport: { listen?: (topic: string, event: string, cb: (p: any) => void) => Promise<() => void> },
 *   onBpm: (bpm: number) => void,
 *   onState: (s: WatchState) => void,
 *   storage?: Pick<Storage, 'getItem' | 'setItem'>,
 *   nowSec?: () => number,
 * }} opts
 */
export function createWatchLink({ transport, onBpm, onState, storage = localStorage, nowSec = () => performance.now() / 1000 }) {
  const code = getWatchCode(storage);
  /** @type {WatchState} */ let state = 'off';
  let lastSec = -Infinity;
  let starting = false;
  /** @type {(() => void) | null} */ let stop = null;
  const set = (s) => { if (s !== state) { state = s; onState(s); } };

  return {
    code,
    get state() { return state; },
    /** 한 번이라도 워치에서 받은 적 있으면 다음부터는 켜자마자 듣는다 */
    get linked() { return storage.getItem(LINKED_KEY) === '1'; },
    get listening() { return !!stop || starting; },
    async start() {
      if (stop || starting || !transport.listen) return;
      starting = true;
      try {
        stop = await transport.listen(watchTopic(code), 'hr', (p) => {
          const bpm = Math.round(Number(p?.bpm));
          if (!Number.isFinite(bpm)) return;
          lastSec = nowSec();
          if (!this.linked) storage.setItem(LINKED_KEY, '1');
          set('connected');
          onBpm(bpm);
        });
        set('waiting');
      } catch (err) {
        console.warn('워치 채널 듣기 실패', err); // 인터넷 문제: 다음에 설정을 열면 다시 시도
      } finally { starting = false; }
    },
    /** 매 프레임: 한동안 안 오면 "워치에서 시작을 눌러요"로 */
    update() {
      if (state === 'connected' && nowSec() - lastSec > WATCH.staleSec) set('waiting');
    },
  };
}
