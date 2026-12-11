# 생성한 캐릭터 메시에 Quaternius UAL 뼈대를 맞춰 넣고(T포즈 → 메시의 A포즈), 조깅 등 동작을 고쳐서 GLB로 내보냄.
# blender -b --factory-startup -P rig.py -- char.glb ual.glb out.glb
import bpy, sys, math
from mathutils import Vector, Matrix, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
CHAR, UAL, OUT = argv[0], argv[1], argv[2]
KEEP = {"Idle_Loop": "idle", "Walk_Loop": "walk", "Jog_Fwd_Loop": "jog", "Sprint_Loop": "run"}

bpy.ops.wm.read_factory_settings(use_empty=True)

# ── 뼈대 (UAL)
bpy.ops.import_scene.gltf(filepath=UAL)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)
for a in list(bpy.data.actions):
    if a.name not in KEEP: bpy.data.actions.remove(a)
bones = arm.data.bones
def wpos(n, tail=False):
    b = bones[n]; return arm.matrix_world @ (b.tail_local if tail else b.head_local)
top_old = max(wpos(b.name, True).z for b in bones)
top_old = max(top_old, wpos("Head", True).z)
fwd_arm = 1 if (wpos("ball_l").y - wpos("foot_l").y) > 0 else -1

# ── 캐릭터 메시
before = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=CHAR)
meshes = [o for o in bpy.context.scene.objects if o not in before and o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(False)
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
mesh = bpy.context.view_layer.objects.active
mesh.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# 같은 자리 점 합치기 (UV 경계에서 갈라진 점 → 무게가 따로 붙어 찢어지는 것 방지; UV는 면 모서리별로 남음)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_flat()  # 면마다 각진 로우폴리 느낌
def verts(): return [mesh.matrix_world @ v.co for v in mesh.data.vertices]
V = verts()
zmin = min(v.z for v in V); zmax = max(v.z for v in V)
cx = (min(v.x for v in V) + max(v.x for v in V)) / 2; cy = (min(v.y for v in V) + max(v.y for v in V)) / 2
s = (top_old - 0.0) / (zmax - zmin)
mesh.location = (-cx * s, -cy * s, -zmin * s); mesh.scale = (s, s, s)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
V = verts(); H = max(v.z for v in V)
# 앞 방향: 발끝 쪽 (발목 높이 아래 점들의 y 평균 vs 정강이)
low = [v for v in V if v.z < 0.04 * H]; shin = [v for v in V if 0.12 * H < v.z < 0.2 * H]
fwd_mesh = 1 if (sum(v.y for v in low) / len(low) - sum(v.y for v in shin) / len(shin)) > 0 else -1
if fwd_mesh != fwd_arm:
    mesh.rotation_euler = (0, 0, math.pi); bpy.ops.object.transform_apply(rotation=True)
    V = verts()
print("SCALE", s, "H", H, "fwd arm/mesh", fwd_arm, fwd_mesh)

# ── 메시 기준점
def slice_(z0, z1): return [v for v in V if z0 <= v.z < z1]
band = 0.012 * H
crotch = None
z = 0.25 * H
while z < 0.65 * H:
    if any(abs(v.x) < 0.015 * H for v in slice_(z - band, z + band)): crotch = z; break
    z += 0.005 * H
legs = slice_(0.25 * H, 0.32 * H)
leg_x = sum(abs(v.x) for v in legs) / len(legs)
# 목: 위에서 내려오며 폭이 가장 좁은 곳 (머리 아래), 어깨: 폭이 확 넓어지는 곳
widths = []
z = 0.95 * H
while z > 0.6 * H:
    sl = slice_(z - band, z + band)
    if sl: widths.append((z, max(abs(v.x) for v in sl)))
    z -= 0.005 * H
head_w = max(w for zz, w in widths if zz > 0.85 * H)
neck_z, neck_w = min(((zz, w) for zz, w in widths if zz < 0.9 * H and zz > 0.7 * H), key=lambda t: t[1])
sh_z = next(zz for zz, w in widths if zz < neck_z and w > head_w * 1.35)
sh_w = dict(widths)[sh_z]
handL = max(V, key=lambda v: v.x); handR = min(V, key=lambda v: v.x)
print("CROTCH", crotch, "LEGX", leg_x, "NECK", neck_z, neck_w, "SHOULDER", sh_z, sh_w, "HANDS", tuple(handL), tuple(handR))

# ── 뼈대 맞추기 (편집 모드)
bpy.context.view_layer.objects.active = arm
for o in bpy.context.scene.objects: o.select_set(o == arm)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
rest_old = {b.name: b.matrix.copy() for b in eb}
parent_of = {b.name: (b.parent.name if b.parent else None) for b in eb}
ARM_CHAIN = lambda n: any(n.startswith(k) for k in ("upperarm", "lowerarm", "hand", "index", "middle", "pinky", "ring", "thumb"))
side_of = lambda n: n[-1] if n.endswith(("_l", "_r")) else None
hip_old = eb["thigh_l"].head.z
neck_old = eb["Head"].head.z
legx_old = abs(eb["calf_l"].head.x)
hip_new = crotch + 0.045 * H
def map_z(z):
    if z <= hip_old: return z * hip_new / hip_old
    if z <= neck_old: return hip_new + (z - hip_old) * (neck_z - hip_new) / (neck_old - hip_old)
    return neck_z + (z - neck_old) * (H - neck_z) / (top_old - neck_old)
LEG = lambda n: any(n.startswith(k) for k in ("thigh", "calf", "foot", "ball"))
for b in eb:
    if ARM_CHAIN(b.name): continue
    for attr in ("head", "tail"):
        p = getattr(b, attr).copy(); p.z = map_z(p.z)
        if LEG(b.name): p.x *= leg_x / legx_old
        setattr(b, attr, p)
# 팔: 어깨 → 손목 방향으로 돌리고 길이 맞춤 (손 끝점에서 손 길이만큼 뺀 곳이 손목)
for sd, hand_pt in (("l", handL), ("r", handR)):
    up, lo, hd, cl = eb[f"upperarm_{sd}"], eb[f"lowerarm_{sd}"], eb[f"hand_{sd}"], eb[f"clavicle_{sd}"]
    sign = 1 if sd == "l" else -1
    sh_new = Vector((sign * sh_w * 0.72, up.head.y, sh_z - 0.05 * H))
    sh_old = up.head.copy()
    wr_old = hd.head.copy()
    hand_len = (hand_pt - sh_new).length * 0.13
    d_new = (hand_pt - sh_new).normalized()
    wr_new = hand_pt - d_new * hand_len
    d_old = (wr_old - sh_old).normalized()
    R = d_old.rotation_difference(d_new).to_matrix().to_4x4()
    k = (wr_new - sh_new).length / (wr_old - sh_old).length
    T = Matrix.Translation(sh_new) @ R @ Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation(-sh_old)
    for b in eb:
        if ARM_CHAIN(b.name) and side_of(b.name) == sd: b.transform(T, scale=True, roll=True)
    cl.tail = sh_new
rest_new = {b.name: b.matrix.copy() for b in eb}
bpy.ops.object.mode_set(mode='OBJECT')

# ── 동작 고치기: 뼈 자세(월드 방향)가 예전과 같도록  P' = (L'^-1 L) P,  L = 부모 기준 쉬는 자세
def local_rest(rest, n):
    p = parent_of[n]
    m = rest[n] if p is None else rest[p].inverted() @ rest[n]
    return m.to_quaternion()
C = {}
for n in rest_old:
    c = local_rest(rest_new, n).inverted() @ local_rest(rest_old, n)
    if abs(c.angle) > 1e-4: C[n] = c
print("FIXED BONES", len(C))
def fcurves_of(action):
    out = []
    try:
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags: out.extend(cb.fcurves)
    except AttributeError:
        out = list(action.fcurves)
    return out
for act in bpy.data.actions:
    fcs = fcurves_of(act)
    by = {}
    for fc in fcs:
        if not fc.data_path.startswith('pose.bones["'): continue
        n = fc.data_path.split('"')[1]; prop = fc.data_path.rsplit('.', 1)[1]
        by.setdefault((n, prop), {})[fc.array_index] = fc
    for (n, prop), chans in by.items():
        if n not in C: continue
        c = C[n]
        frames = sorted({round(kp.co.x, 3) for fc in chans.values() for kp in fc.keyframe_points})
        if prop == "rotation_quaternion" and len(chans) == 4:
            vals = [Quaternion([chans[i].evaluate(f) for i in range(4)]) for f in frames]
            new = [c @ q for q in vals]
            for i in range(4):
                fc = chans[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(frames))
                for kp, f, q in zip(fc.keyframe_points, frames, new): kp.co = (f, q[i]); kp.interpolation = 'LINEAR'
        elif prop == "location" and len(chans) == 3:
            vals = [Vector([chans[i].evaluate(f) for i in range(3)]) for f in frames]
            new = [c @ v for v in vals]
            for i in range(3):
                fc = chans[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(frames))
                for kp, f, v in zip(fc.keyframe_points, frames, new): kp.co = (f, v[i]); kp.interpolation = 'LINEAR'
for a in bpy.data.actions: a.name = KEEP[a.name]

# ── 살 붙이기 (자동 무게)
for o in bpy.context.scene.objects: o.select_set(False)
mesh.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
empty_groups = sum(1 for v in mesh.data.vertices if not v.groups)
print("UNWEIGHTED VERTS", empty_groups, "of", len(mesh.data.vertices))

# ── 내보내기
for o in bpy.context.scene.objects: o.select_set(o in (arm, mesh))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='ACTIONS', export_yup=True)
print("EXPORTED", OUT)
