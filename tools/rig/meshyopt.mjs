// Meshy 캐릭터 줄이기: 쓰는 동작만, 서 있기(Idle) 자세 만들기, 색 그림만 1024 webp, 양자화
// 실행: @gltf-transform/core·extensions·functions, sharp가 깔린 폴더에서 [BASE=채운그림.png] [TEX=1024] node meshyopt.mjs 원본.glb 결과.glb Walking Running Run_02 Run_03 Hello_Run
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const [src, out, ...keep] = process.argv.slice(2);
const SIZE = Number(process.env.TEX ?? 2048); // 색 그림 크기 (2026-12-11 사용자: 1024는 화질이 아쉬움)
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
// 바지↔손 떼기: 차렷 자세에서 손이 바지 옆에 닿아, 바지 점이 손 뼈에도 붙어 있음 → 팔 들면 바지가 딸려 올라감.
// 한 점이 팔 쪽과 다리·엉덩이 쪽 뼈에 같이 붙어 있으면, 더 많이 붙은 쪽만 남김 (허리 위 몸통은 안 건드림)
const ARM = /Shoulder|Arm|Hand/, LOWER = /Hips|UpLeg|Leg$|Foot|Toe/;
for (const node of root.listNodes()) {
  const skin = node.getSkin(); const mesh = node.getMesh(); if (!skin || !mesh) continue;
  const names = skin.listJoints().map((j) => j.getName());
  const cat = names.map((n) => (ARM.test(n) ? 1 : LOWER.test(n) ? 2 : 0));
  let fixed = 0;
  for (const prim of mesh.listPrimitives()) {
    const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
    const j = [0, 0, 0, 0], w = [0, 0, 0, 0];
    for (let i = 0; i < J.getCount(); i++) {
      J.getElement(i, j); W.getElement(i, w);
      let arm = 0, low = 0;
      for (let k = 0; k < 4; k++) { if (cat[j[k]] === 1) arm += w[k]; if (cat[j[k]] === 2) low += w[k]; }
      if (arm === 0 || low === 0) continue;
      const drop = arm > low ? 2 : 1;
      for (let k = 0; k < 4; k++) if (cat[j[k]] === drop) w[k] = 0;
      const sum = w[0] + w[1] + w[2] + w[3];
      for (let k = 0; k < 4; k++) w[k] /= sum;
      W.setElement(i, w); fixed++;
    }
  }
  console.log('reweighted verts', fixed);
}
const want = new Set(['Idle', ...keep]);
for (const a of root.listAnimations()) if (!want.has(a.getName())) a.dispose();
// 조각 사이 검은 빈 곳을 채운 색 그림으로 바꿈 (BASE=padtex.py 결과. 검은 줄 번짐 막기)
if (process.env.BASE) {
  const { readFileSync } = await import('node:fs');
  for (const m of root.listMaterials()) m.getBaseColorTexture()?.setImage(new Uint8Array(readFileSync(process.env.BASE))).setMimeType('image/png');
}
// 게임 재질(Lambert)은 색 그림만 씀
for (const m of root.listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); }
await doc.transform(
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [SIZE, SIZE], quality: 90 }),
  quantize(),
);
await io.write(out, doc);
console.log('anims', root.listAnimations().map((a) => a.getName()));
