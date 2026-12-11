// 다른 Meshy 캐릭터(같은 Mixamo 뼈대)의 동작을 뼈 이름으로 맞춰 복사: node copyanim.mjs 받을.glb 줄.glb 동작이름 결과.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [dstPath, srcPath, clipName, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const dst = await io.read(dstPath); const src = await io.read(srcPath);
const sa = src.getRoot().listAnimations().find((a) => a.getName() === clipName);
const nodes = new Map(dst.getRoot().listNodes().map((n) => [n.getName(), n]));
const buf = dst.getRoot().listBuffers()[0];
const anim = dst.createAnimation(clipName);
let n = 0;
for (const ch of sa.listChannels()) {
  const node = nodes.get(ch.getTargetNode().getName()); if (!node) continue;
  const s = ch.getSampler();
  const acc = (a) => dst.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buf);
  const smp = dst.createAnimationSampler().setInput(acc(s.getInput())).setOutput(acc(s.getOutput())).setInterpolation(s.getInterpolation());
  anim.addSampler(smp).addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(ch.getTargetPath()).setSampler(smp));
  n++;
}
await io.write(out, dst);
console.log('copied channels', n);
