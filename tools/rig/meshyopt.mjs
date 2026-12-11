// Meshy 캐릭터 줄이기: 쓰는 동작만, 서 있기(Idle) 자세 만들기, 색 그림만 1024 webp, 양자화
// 실행: @gltf-transform/core·extensions·functions, sharp가 깔린 폴더에서 node meshyopt.mjs 원본.glb 결과.glb Walking Running Run_02 Run_03
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const [src, out, ...keep] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
// 서 있기: 걷기 한 바퀴의 평균 자세 (좌우 대칭, 팔은 아래로)
const walk = root.listAnimations().find((a) => a.getName() === 'Walking');
const idle = doc.createAnimation('Idle');
const buf = root.listBuffers()[0];
for (const ch of walk.listChannels()) {
  const s = ch.getSampler(); const o = s.getOutput().getArray(); const n = s.getOutput().getElementSize(); const cnt = o.length / n;
  const avg = new Array(n).fill(0);
  for (let i = 0; i < cnt; i++) {
    // 쿼터니언 부호 맞추기
    let sign = 1;
    if (n === 4) { let d = 0; for (let k = 0; k < 4; k++) d += o[i * 4 + k] * o[k]; if (d < 0) sign = -1; }
    for (let k = 0; k < n; k++) avg[k] += sign * o[i * n + k] / cnt;
  }
  if (n === 4) { const l = Math.hypot(...avg); for (let k = 0; k < 4; k++) avg[k] /= l; }
  const inp = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 2])).setBuffer(buf);
  const outp = doc.createAccessor().setType(n === 4 ? 'VEC4' : 'VEC3').setArray(new Float32Array([...avg, ...avg])).setBuffer(buf);
  const smp = doc.createAnimationSampler().setInput(inp).setOutput(outp).setInterpolation('LINEAR');
  idle.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(ch.getTargetNode()).setTargetPath(ch.getTargetPath()).setSampler(smp));
}
const want = new Set(['Idle', ...keep]);
for (const a of root.listAnimations()) if (!want.has(a.getName())) a.dispose();
// 게임 재질(Lambert)은 색 그림만 씀
for (const m of root.listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); }
await doc.transform(
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85 }),
  quantize(),
);
await io.write(out, doc);
console.log('anims', root.listAnimations().map((a) => a.getName()));
