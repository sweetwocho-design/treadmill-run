// glb의 색 그림과 UV를 꺼냄 (padtex.py 입력)
const {NodeIO}=require('@gltf-transform/core');const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');const fs=require('fs');const path=require('path');
new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]).then(d=>{const r=d.getRoot();const dir=process.argv[3];
fs.writeFileSync(path.join(dir,'base.png'),Buffer.from(r.listMaterials()[0].getBaseColorTexture().getImage()));
const uv=[],idx=[];let off=0;for(const m of r.listMeshes())for(const p of m.listPrimitives()){uv.push(...p.getAttribute('TEXCOORD_0').getArray());idx.push(...Array.from(p.getIndices().getArray()).map(i=>i+off));off+=p.getAttribute('POSITION').getCount()}
fs.writeFileSync(path.join(dir,'uv.json'),JSON.stringify({uv,idx}));console.log('meshes',r.listMeshes().length,'materials',r.listMaterials().length)});
