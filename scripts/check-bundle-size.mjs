// 빌드 결과 JS 크기 예산 검사 (SPEC §8.3: gzip 후 250KB 이하, three.js 포함). npm run build 뒤에 실행.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 250;
const dir = 'dist/assets';
// preview-*.js = 캐릭터 미리보기 화면 전용 (게임은 안 받음)
const files = readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('preview-'));
if (files.length === 0) {
  console.error('dist/assets에 JS가 없어요. 먼저 npm run build');
  process.exit(1);
}
let total = 0;
for (const f of files) {
  const kb = gzipSync(readFileSync(join(dir, f))).length / 1024;
  total += kb;
  console.log(`${f}: ${kb.toFixed(1)}KB (gzip)`);
}
console.log(`합계 ${total.toFixed(1)}KB / 예산 ${BUDGET_KB}KB`);
if (total > BUDGET_KB) {
  console.error('JS 크기 예산 초과');
  process.exit(1);
}
