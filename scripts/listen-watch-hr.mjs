// 워치 앱이 보내는 심박을 PC에서 받아 시각·간격을 찍는다(화면 끈 채로 끊기는지 확인용).
// node scripts/listen-watch-hr.mjs <워치코드6자리> [초, 기본 180]
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const code = process.argv[2];
const sec = Number(process.argv[3] || 180);
if (!/^\d{6}$/.test(code || '')) { console.log('사용법: node scripts/listen-watch-hr.mjs <코드6자리> [초]'); process.exit(1); }
const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => l.trim().split('=')));
const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
const t0 = Date.now(); let last = null; let maxGap = 0; let n = 0;
client.channel(`watch-hr-${code}`).on('broadcast', { event: 'hr' }, ({ payload }) => {
  const now = Date.now(); const gap = last ? (now - last) / 1000 : 0; last = now; n++;
  maxGap = Math.max(maxGap, gap);
  console.log(`${((now - t0) / 1000).toFixed(0).padStart(4)}초  bpm ${payload?.bpm}  간격 ${gap.toFixed(1)}초${gap > 12 ? '  ⚠️ 길게 빔' : ''}`);
}).subscribe((s) => console.log('구독 상태:', s));
setTimeout(() => { console.log(`끝: ${n}개 받음, 가장 긴 간격 ${maxGap.toFixed(1)}초`); process.exit(0); }, sec * 1000);
