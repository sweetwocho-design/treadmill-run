# AI가 만든 3D의 얼룩진 색을, 콘셉트 그림의 색 몇 가지로 면마다 딱 떨어지게 다시 칠함 (로우폴리 느낌).
# blender -b --factory-startup -P recolor.py -- in.glb concept.png out.glb [k]
import bpy, sys, bmesh
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, CONCEPT, OUT = argv[0], argv[1], argv[2]
K = int(argv[3]) if len(argv) > 3 else 8

def img_array(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

def to_lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

# ── 팔레트: 콘셉트 그림에서 배경(회색)을 빼고 k-평균
cimg = bpy.data.images.load(CONCEPT)
C = img_array(cimg)[..., :3].reshape(-1, 3)  # Blender가 읽은 값 (sRGB 그림은 선형으로 바뀌어 있음)
C = C[::7]
sat = C.max(1) - C.min(1)
mean = C.mean(1)
keep = ~((sat < 0.05) & (mean > 0.55) & (mean < 0.9))  # 배경 회색 빼기 (흰 머리띠·양말, 검정은 남김)
C = C[keep]
rng = np.random.default_rng(0)
def feat(x):  # 밝기보다 색깔을 더 중요하게 (그림자로 어두워진 같은 옷을 같은 색으로)
    s = x.sum(1, keepdims=True) + 1e-4
    chroma = x / s
    light = np.log(s + 0.02) * 0.08
    return np.hstack([chroma, light])
F = feat(C)
cent = F[rng.choice(len(F), K, replace=False)]
for _ in range(25):
    lab = ((F[:, None, :] - cent[None]) ** 2).sum(2).argmin(1)
    for k in range(K):
        if (lab == k).any(): cent[k] = F[lab == k].mean(0)
# 각 무리의 대표 색 = 그 무리에서 밝은 쪽(그림자 아닌 쪽) 중간값
pal = []
for k in range(K):
    m = C[lab == k]
    if len(m) == 0: pal.append(np.array([0.5, 0.5, 0.5])); continue
    lum = m.sum(1); pal.append(np.median(m[lum >= np.percentile(lum, 25)], axis=0))
pal = np.array(pal)
print("PALETTE", np.round(pal, 3).tolist(), "counts", np.bincount(lab, minlength=K).tolist())

# ── 모델
bpy.ops.wm.read_factory_settings(use_empty=True)
cimg = None
bpy.ops.import_scene.gltf(filepath=SRC)
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
mat = mesh.data.materials[0]
tex = next(n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
T = img_array(tex)[..., :3]
H_, W_ = T.shape[:2]
bm = bmesh.new(); bm.from_mesh(mesh.data)
uvl = bm.loops.layers.uv.active
bm.faces.ensure_lookup_table()
cols = np.zeros((len(bm.faces), 3), np.float32)
for f in bm.faces:
    uvs = [l[uvl].uv for l in f.loops]
    pts = uvs + [sum(uvs, uvs[0].copy() * 0) / len(uvs)]
    acc = np.zeros(3, np.float32)
    for p in pts:
        x = int(np.clip(p.x, 0, 0.9999) * W_); y = int(np.clip(p.y, 0, 0.9999) * H_)
        acc += T[y, x]
    cols[f.index] = acc / len(pts)
lab = ((feat(cols)[:, None, :] - cent[None]) ** 2).sum(2).argmin(1)
# 얼룩 없애기: 이웃 면 다수결 2번
for _ in range(3):
    new = lab.copy()
    for f in bm.faces:
        nb = [g.index for e in f.edges for g in e.link_faces if g.index != f.index]
        if not nb: continue
        vals, cnt = np.unique(lab[nb], return_counts=True)
        if cnt.max() >= 2 and vals[cnt.argmax()] != lab[f.index] and (lab[nb] == lab[f.index]).sum() <= 1:
            new[f.index] = vals[cnt.argmax()]
    lab = new
# 머리 부분: 머리에 흔한 색 3가지(살·머리카락·머리띠)만 남기고, 나머지는 이웃 중 그 색으로 (뒤통수 얼룩 정리)
zs = np.array([f.calc_center_median().z for f in bm.faces]); zmin_, zmax_ = zs.min(), zs.max()
head = zs > zmin_ + 0.82 * (zmax_ - zmin_)
hc = np.bincount(lab[head], minlength=K); print('HEAD COUNTS', hc.tolist())
allowed = set(np.nonzero(hc >= 0.06 * hc.sum())[0].tolist())
for _ in range(6):
    changed = 0
    for f in bm.faces:
        i = f.index
        if not head[i] or lab[i] in allowed: continue
        nb = [g.index for e in f.edges for g in e.link_faces if g.index != i and lab[g.index] in allowed]
        if nb:
            vals, cnt = np.unique(lab[nb], return_counts=True); lab[i] = vals[cnt.argmax()]; changed += 1
    if not changed: break
print("HEAD COLORS", sorted(allowed), "FACE COUNTS", np.bincount(lab, minlength=K).tolist())

# ── 팔레트 그림(K×1)과 면별 UV
pimg = bpy.data.images.new("palette", K, 1, alpha=False)
px = np.ones((1, K, 4), np.float32); px[0, :, :3] = pal
pimg.pixels.foreach_set(px.ravel())
pimg.file_format = 'PNG'; pimg.pack()
for f in bm.faces:
    u = (lab[f.index] + 0.5) / K
    for l in f.loops: l[uvl].uv = (u, 0.5)
bm.to_mesh(mesh.data); bm.free()
for n in mat.node_tree.nodes:
    if n.type == 'TEX_IMAGE': n.image = pimg; n.interpolation = 'Closest'
bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
if bsdf:
    bsdf.inputs['Roughness'].default_value = 1.0
    if 'Metallic' in bsdf.inputs: bsdf.inputs['Metallic'].default_value = 0.0
for p in mesh.data.polygons: p.use_smooth = False
for o in bpy.context.scene.objects: o.select_set(o == mesh)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True)
print("EXPORTED", OUT)
