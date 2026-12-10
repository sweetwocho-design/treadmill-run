// 워치 앱 방식(REST broadcast) → 게임 방식(supabase-js 구독)이 실제 Supabase에서 통하는지 확인. node scripts/check-watch-broadcast.mjs
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => l.trim().split('=')));
const url = env.VITE_SUPABASE_URL; const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const topic = `watch-hr-check${Math.floor(Math.random() * 1e6)}`;
const client = createClient(url, key);
const got = new Promise((resolve) => {
  const ch = client.channel(topic).on('broadcast', { event: 'hr' }, ({ payload }) => resolve(payload));
  ch.subscribe(async (status) => {
    if (status !== 'SUBSCRIBED') return;
    const res = await fetch(`${url}/realtime/v1/api/broadcast/${topic}/events/hr`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ bpm: 142 }),
    });
    console.log('REST 응답', res.status);
  });
});
const result = await Promise.race([got, new Promise((r) => setTimeout(() => r('시간 초과'), 10000))]);
console.log('게임 쪽에서 받은 값:', JSON.stringify(result));
process.exit(0);
