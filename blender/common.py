"""ตัวช่วยร่วม: อ่านไฟล์ดิบจาก dump_scene.cjs และสร้างวัสดุ Cycles
พิกัดเว็บ (x, y สูง, z เข้าหาถนน) → Blender (x, -z, y)"""
import bpy, json, math, os
import numpy as np

def reset(samples=128, w=1280, h=608, bounces=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.world = bpy.data.worlds.new('w')
    s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    c.max_bounces = bounces; c.diffuse_bounces = min(4, bounces); c.glossy_bounces = 3; c.transparent_max_bounces = 24
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    try: c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print('ไม่มีตัวลดจุดรบกวน', e); c.use_denoising = False
    return s

def to_bl(p):
    p = np.asarray(p, np.float32).reshape(-1, 3); return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)

def mesh_object(name, pos, idx, mat, uv=None, col=None, smooth=True, weld=0.0):
    me = bpy.data.meshes.new(name); v = to_bl(pos); idx = np.asarray(idx, np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    n = len(idx) // 3
    me.loops.add(len(idx)); me.loops.foreach_set('vertex_index', idx)
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
    if uv is not None: me.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, np.float32).reshape(-1, 2)[idx].ravel())
    if col is not None:
        c = np.ones((len(v), 4), np.float32); c[:, :3] = np.asarray(col).reshape(-1, 3)
        me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel())
    me.update(calc_edges=True); me.validate()
    if weld:
        import bmesh
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=weld); b.to_mesh(me); b.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if smooth and len(me.polygons):
        me.shade_smooth()
        try: me.set_sharp_from_angle(angle=math.radians(32))
        except Exception as e: print(e)
    return o

class Nodes:
    """เขียนกราฟวัสดุแบบสั้น"""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
    def n(self, kind, **kw):
        x = self.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            if hasattr(x, k): setattr(x, k, v)
            else: self.set(x, k.replace('_', ' '), v)
        return x
    def set(self, x, key, v):
        s = x.inputs[key]
        if hasattr(v, 'links') or isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
        else: s.default_value = v
    def math(self, op, a, b=0.0):
        x = self.n('Math', operation=op); self.set(x, 0, a); self.set(x, 1, b); return x.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        x = self.n('MixRGB', blend_type=mode); self.set(x, 0, f); self.set(x, 1, a); self.set(x, 2, b); return x.outputs[0]
    def bsdf(self, color, rough=0.5, metal=0.0, **kw):
        b = self.n('BsdfPrincipled'); self.set(b, 'Base Color', color); self.set(b, 'Roughness', rough); self.set(b, 'Metallic', metal)
        for k, v in kw.items(): self.set(b, k.replace('_', ' '), v)
        return b
    def finish(self, surf): self.t.links.new(surf.outputs[0] if hasattr(surf, 'outputs') else surf, self.out.inputs[0]); return self.m

def srgb(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (a,)

def load_dump(folder):
    """count > 0 = เมชวางซ้ำ: mats เป็นเมทริกซ์ 4×4 แบบเรียงคอลัมน์ของ three.js ในพิกัดเว็บ"""
    meta = json.load(open(f'{folder}/meta.json')); W = dict(pos=3, nor=3, uv=2, col=3, lit=1, ao=1, mats=16, tints=3, idx=1)
    for m in meta['meshes']:
        for k, w in W.items(): m[k] = np.fromfile(f"{folder}/{m['i']}.{k}", np.uint32 if k == 'idx' else np.float32).reshape(*((-1, w) if w > 1 else (-1,))) if k in m['has'] else None
        m['uvs'] = m['uv']; m['png'] = f"{folder}/{m['i']}.png" if m['map'] else None
    return meta

WEB2BL = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
def web_mesh(m, mat, lm=None):
    """สร้างวัตถุจากเมชของเว็บ ใช้เส้นตั้งฉากเดิม คืนรายการวัตถุ (หลายชิ้นถ้าเป็นเมชวางซ้ำ)"""
    from mathutils import Matrix
    me = bpy.data.meshes.new(m['name']); v = to_bl(m['pos']); idx = m['idx'].astype(np.int32); n = len(idx) // 3
    if m['nor'] is not None:  # หน้าที่เรียงจุดกลับทางกับเส้นตั้งฉากจะดำใน Cycles: เรียงใหม่ให้ตรงกัน
        f = idx.reshape(-1, 3).copy(); g = np.cross(m['pos'][f[:, 1]] - m['pos'][f[:, 0]], m['pos'][f[:, 2]] - m['pos'][f[:, 0]]); b = (g * m['nor'][f].sum(1)).sum(1) < 0; f[b] = f[b][:, ::-1]; idx = f.ravel()
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(idx)); me.loops.foreach_set('vertex_index', idx); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
    if m['uv'] is not None: me.uv_layers.new(name='uv').data.foreach_set('uv', m['uv'][idx].ravel())
    if lm is not None: me.uv_layers.new(name='lm').data.foreach_set('uv', lm[idx].ravel())
    for k, t in (('col', 3), ('lit', 1), ('ao', 1)):
        if m[k] is None: continue
        if t == 3: me.color_attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([m[k], np.ones((len(v), 1), np.float32)], 1).ravel())
        else: me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', m[k])
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    if m['nor'] is not None and np.abs(m['nor']).sum() > 0: me.normals_split_custom_set_from_vertices(to_bl(m['nor']).tolist())
    me.materials.append(mat); out = []
    for k in range(max(1, m['count'])):
        o = bpy.data.objects.new(m['name'], me); bpy.context.collection.objects.link(o); out.append(o)
        if m['count']: M = m['mats'][k].reshape(4, 4).T; o.matrix_world = Matrix((WEB2BL @ M @ np.linalg.inv(WEB2BL)).tolist()); o.color = (*map(float, m['tints'][k]), 1)
    return out
