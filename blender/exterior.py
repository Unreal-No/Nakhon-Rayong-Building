"""ภายนอกแบบ path tracing ด้วย Cycles จากฉากเดียวกับเว็บ
ภาพนิ่งประจำจุดชม:  python exterior.py <dump> <assets> still <จุด> <กว้าง> <สูง> <มุมมองแนวตั้ง°> <spp> <ออก.exr> [dusk]
อบแสงอ้อมให้เว็บ:    python exterior.py <dump> <assets> bake <ขนาด> <spp> <โฟลเดอร์ออก> [dusk]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector
dump, ASSETS, mode = sys.argv[1:4]; dusk = sys.argv[-1] == 'dusk'; t0 = time.time()
S = reset(64, 1280, 720, 8); S.cycles.diffuse_bounces = 4; S.cycles.glossy_bounces = 4; S.cycles.transparent_max_bounces = 32; S.cycles.sample_clamp_indirect = 8
IMG = {}
def image(name, srgb_=True):
    if name not in IMG: IMG[name] = bpy.data.images.load(f'{ASSETS}/tex/{name}.webp'); IMG[name].colorspace_settings.name = 'sRGB' if srgb_ else 'Non-Color'
    return IMG[name]

def surface(name, color, rough, metal=0.0, joint=None, dark=.5, slab=0, grain=None, grime=0.0, coat=0.0, crough=.03, turf=0, pleat=False, pane=False, glow=None):
    """สูตรเดียวกับ make() ใน js/materials.js"""
    k = Nodes(name); M = k.math; g = k.n('NewGeometry'); P = k.n('SeparateXYZ', Vector=g.outputs['Position']).outputs; Nn = k.n('SeparateXYZ', Vector=g.outputs['True Normal']).outputs
    up = M('GREATER_THAN', M('ABSOLUTE', Nn[2]), .7); side = M('MULTIPLY', M('GREATER_THAN', M('ABSOLUTE', Nn[0]), M('ABSOLUTE', Nn[1])), M('SUBTRACT', 1.0, up)); flat = M('SUBTRACT', 1.0, side); wall = M('SUBTRACT', 1.0, up)
    u = M('ADD', M('MULTIPLY', P[0], flat), M('MULTIPLY', P[1], side)); v = M('ADD', M('MULTIPLY', P[2], wall), M('MULTIPLY', P[1], up)); uv = k.n('CombineXYZ', X=u, Y=v).outputs[0]
    c = color if not isinstance(color, str) else k.n('VertexColor', layer_name=color).outputs[0]; heights, nrm = [], None
    noise = lambda sx, sy, d=2, off=0: k.n('TexNoise', noise_dimensions='2D', Vector=k.n('CombineXYZ', X=M('ADD', M('MULTIPLY', u, sx), off), Y=M('MULTIPLY', v, sy)).outputs[0], Scale=1.0, Detail=float(d)).outputs[0]
    grey = lambda q: k.n('CombineColor', Red=q, Green=q, Blue=q).outputs[0]; mul = lambda a, q: k.mix(1.0, a, grey(q), 'MULTIPLY'); ramp = lambda q, a, b: k.n('MapRange', interpolation_type='SMOOTHSTEP', **{'Value': q, 'From_Min': a, 'From_Max': b}).outputs[0]
    lit = k.n('Attribute', attribute_name='lit').outputs['Fac']
    def lines(sx, sy, hw):
        l = None; ids = []
        for q, w in ((u, sx), (v, sy)): f = M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('SUBTRACT', M('DIVIDE', q, w), .5)), .5)); a = M('LESS_THAN', M('MULTIPLY', f, w), hw); l = a if l is None else M('MAXIMUM', l, a); ids.append(M('FLOOR', M('ADD', M('DIVIDE', q, w), .5)))
        return l, k.n('TexWhiteNoise', noise_dimensions='2D', Vector=k.n('CombineXYZ', X=ids[0], Y=ids[1]).outputs[0]).outputs
    def tilt(rc, amt):  # เอียงเส้นตั้งฉากทีละแผ่น เงาสะท้อนจึงไม่ต่อกันสนิทเหมือนของจริง
        off = k.n('VectorMath', operation='SCALE', Vector=k.n('VectorMath', operation='SUBTRACT', Vector=rc).outputs[0], Scale=amt); off.inputs[0].links[0].from_node.inputs[1].default_value = (.5, .5, .5); return k.n('VectorMath', operation='NORMALIZE', Vector=(lambda a: (k.set(a, 1, off.outputs[0]), a)[1])(k.n('VectorMath', operation='ADD', Vector=g.outputs['Normal'])).outputs[0]).outputs[0]
    if joint: l, r = lines(*joint, .005); c = mul(c, M('ADD', .975, M('MULTIPLY', r['Value'], .05))); c = mul(c, M('SUBTRACT', 1.0, M('MULTIPLY', l, dark))); nrm = tilt(r['Color'], .02); heights.append((M('SUBTRACT', 1.0, l), .003))
    if slab: l, r = lines(slab, slab, .006); c = mul(c, M('MULTIPLY', M('ADD', .94, M('MULTIPLY', r['Value'], .1)), M('ADD', .84, M('MULTIPLY', noise(.23, .23, 4), .3)))); c = mul(c, M('SUBTRACT', 1.0, M('MULTIPLY', l, .55))); c = mul(c, M('SUBTRACT', 1.0, M('MULTIPLY', ramp(noise(.5, .5, 5, 20), .55, .8), .22))); heights.append((M('SUBTRACT', 1.0, l), .004))
    if grain:
        ch, size, a, b = grain; t = lambda s, swap=False: k.n('SeparateColor', Color=k.n('TexImage', image=image('detail', False), Vector=k.n('VectorMath', operation='SCALE', Vector=k.n('CombineXYZ', X=v, Y=u).outputs[0] if swap else uv, Scale=1 / s).outputs[0]).outputs[0]).outputs[{'concrete': 0, 'asphalt': 1, 'plaster': 2}[ch]]
        d = t(size); c = mul(c, M('ADD', 1.0, M('ADD', M('MULTIPLY', M('SUBTRACT', d, .5), a), M('MULTIPLY', M('SUBTRACT', t(size * 5.3, True), .5), a * .7)))); heights.append((d, b * size * .0016))
    if grime: q = noise(.45, .45, 6) if name in ('asphalt', 'concrete', 'roof') else M('ADD', M('MULTIPLY', noise(1.7, .35, 3), .5), M('MULTIPLY', noise(6.3, .22, 3, 9), .5)); c = k.mix(1.0, c, k.mix(M('MULTIPLY', ramp(q, .5, .8), grime), (1, 1, 1, 1), (.70, .66, .58, 1)), 'MULTIPLY')
    if turf:
        tg = k.n('TexImage', image=image('grass'), Vector=k.n('VectorMath', operation='SCALE', Vector=uv, Scale=1 / 3.1).outputs[0]).outputs[0]; ts = k.n('TexImage', image=image('soil'), Vector=k.n('VectorMath', operation='SCALE', Vector=uv, Scale=1 / 4.3).outputs[0]).outputs[0]
        c = k.mix(M('MULTIPLY', ramp(noise(.35, .35, 5), .48, .62), turf), k.mix(1.0, mul(tg, M('ADD', .9, M('MULTIPLY', noise(.11, .11), .35))), (1.55, 1.5, .95, 1), 'MULTIPLY'), k.mix(1.0, ts, (.85, .81, .72, 1), 'MULTIPLY')); heights.append((noise(9, 9, 6), .03))
    if pleat: w = M('SINE', M('ADD', M('MULTIPLY', u, 19.0), M('ADD', M('MULTIPLY', M('SINE', M('MULTIPLY', u, 2.3)), 2.0), M('MULTIPLY', M('SINE', M('MULTIPLY', u, 7.1)), .7)))); c = mul(c, M('ADD', .84, M('MULTIPLY', w, .20))); c = mul(c, M('ADD', .86, M('MULTIPLY', lit, .28))); heights.append((w, .02))
    bn = None
    for h, dist in heights: bn = k.n('Bump', Strength=1.0, Distance=dist, Height=h, **({'Normal': bn} if bn is not None else {'Normal': nrm} if nrm is not None else {})).outputs[0]
    b = k.bsdf(c, rough, metal); nn = bn if bn is not None else nrm
    if nn is not None: k.set(b, 'Normal', nn)
    if coat:
        k.set(b, 'Coat Weight', coat); k.set(b, 'Coat Roughness', crough); k.set(b, 'Coat IOR', 1.62 if pane else 1.5)
        if pane: k.set(b, 'Coat Normal', tilt(k.n('TexWhiteNoise', noise_dimensions='1D', W=lit).outputs['Color'], .016))
    if glow and dusk: k.set(b, 'Emission Color', k.mix(1.0, c, (3 * glow[0], 3 * glow[1], 3 * glow[2], 1), 'MULTIPLY') if pleat else (*glow, 1)); k.set(b, 'Emission Strength', M('LESS_THAN', lit, .8))
    return k.finish(b)

C = srgb
M = dict(
    silver=surface('silver', C('#d6d8d9'), .36, .4, (1.5, 1.0)), grey=surface('grey', C('#595d63'), .38, .25, (1.5, 1.0)), orange=surface('orange', C('#cf8158'), .4, .22, (1.6, 1.1), .4), white=surface('white', C('#eeebe4'), .85, grain=('plaster', 2.4, .08, 1.2), grime=.12), cream=surface('cream', C('#ece8dc'), .9, grain=('plaster', 2.4, .11, 1.6), grime=.2),
    band=surface('band', C('#b9c0cd'), .55, .1, (2.4, 9), .3, grime=.3), frame=surface('frame', C('#17191c'), .42, .3), steel=surface('steel', C('#b4b9be'), .3, .85), dark=surface('dark', C('#0e0f11'), .9), glass=surface('glass', C('#16211f'), .5, coat=1, pane=True, glow=(1.0, .72, .4)), teal=surface('teal', C('#58a695'), .8, coat=1, pane=True, pleat=True, glow=(.62, .62, .42)),
    granite=surface('granite', C('#56595e'), .5, 0, (1.2, 9), .4, grain=('asphalt', 1.1, .35, .5), grime=.3), floor=surface('floor', C('#cfcabd'), .35, 0, (.8, .8), .18), roof=surface('roof', C('#96968f'), .95, grain=('concrete', 3.2, .5, 2), grime=.9), brick=surface('brick', C('#b4532f'), .9, grain=('asphalt', .8, .5, 2.5), grime=.5), picket=surface('picket', C('#dfdfda'), .5, .1),
    drapeW=surface('drapeW', C('#eeeef2'), .9), drapeV=surface('drapeV', C('#a7a1d2'), .9), paving=surface('paving', C('#b5b0a5'), .9, slab=4, grain=('concrete', 2.6, .34, 1.6)), asphalt=surface('asphalt', C('#55565a'), .92, grain=('asphalt', 1.6, .6, 3), grime=.4), grass=surface('grass', (1, 1, 1, 1), 1, turf=.9), paint=surface('paint', C('#d8d8d0'), .75, grain=('asphalt', 1.3, .55, 1)),
    concrete=surface('concrete', C('#a5a199'), .9, grain=('concrete', 2.1, .4, 2), grime=.6), cable=surface('cable', C('#1a1a1c'), .7), hazard=surface('hazard', C('#e65a1e'), .5), lamp=surface('lamp', C('#f4efe2'), .5, glow=(2.2, 1.6, .95)), carGlass=surface('carGlass', C('#0a0c0d'), .1, coat=1), trim=surface('trim', C('#1b1c1e'), .75), tyre=surface('tyre', C('#18181a'), .9), rim=surface('rim', C('#b9bdc1'), .28, .9), lens=surface('lens', C('#dfe6ea'), .12, .35, coat=1), tail=surface('tail', C('#8e0d10'), .25, coat=1),
    palm=surface('palm', 'col', .5), **{n: surface(n, C(h), .42, m, coat=1, crough=.03) for n, h, m in (('carW', '#e9ebec', 0), ('carS', '#a9adb1', .6), ('carG', '#3b3f45', .55), ('carB', '#121316', .3), ('carR', '#7c1418', .35), ('carN', '#1d2f52', .45))})

def leaf(name, tex):
    k = Nodes(name); t = k.n('TexImage', image=image(tex), Vector=k.n('UVMap', uv_map='uv').outputs[0]); ao = k.n('Attribute', attribute_name='ao').outputs['Fac']; q = k.math('ADD', .8, k.math('MULTIPLY', ao, .6)); c = k.mix(1.0, k.mix(1.0, t.outputs[0], k.n('ObjectInfo').outputs['Color'], 'MULTIPLY'), k.n('CombineColor', Red=q, Green=q, Blue=q).outputs[0], 'MULTIPLY')
    m1 = k.n('MixShader', Fac=.45); k.t.links.new(k.bsdf(c, .5).outputs[0], m1.inputs[1]); k.t.links.new(k.n('BsdfTranslucent', Color=k.mix(1.0, c, (1.6, 1.6, .42, 1), 'MULTIPLY')).outputs[0], m1.inputs[2])
    cut = k.n('MixShader', Fac=k.math('GREATER_THAN', t.outputs[1], .42)); k.t.links.new(k.n('BsdfTransparent').outputs[0], cut.inputs[1]); k.t.links.new(m1.outputs[0], cut.inputs[2]); return k.finish(cut)
def bark():
    k = Nodes('bark'); t = k.n('TexImage', image=image('bark'), Vector=k.n('UVMap', uv_map='uv').outputs[0]); b = k.bsdf(k.mix(1.0, t.outputs[0], C('#b5a899'), 'MULTIPLY'), 1.0); k.set(b, 'Normal', k.n('Bump', Strength=.9, Distance=.05, Height=t.outputs[0]).outputs[0]); return k.finish(b)
M.update(leaf_ash=leaf('leaf_ash', 'ash'), leaf_aspen=leaf('leaf_aspen', 'aspen'), bark=bark())
def picture(m):
    k = Nodes(m['name']); t = k.n('TexImage', image=bpy.data.images.load(os.path.abspath(f'{ASSETS}/people.webp' if m['name'] == 'people' else m['png'])), Vector=k.n('UVMap', uv_map='uv').outputs[0]); c = t.outputs[0]
    if m['name'] == 'town': c = k.mix(1.0, c, k.n('VertexColor', layer_name='col').outputs[0], 'MULTIPLY')
    b = k.bsdf(c, .8 if m['name'] != 'town' else .85)
    if m['name'].startswith('m') and m['i'] < 30: k.set(b, 'Alpha', t.outputs[1])  # ป้ายชื่อบนพื้นโปร่ง
    if m['name'] == 'people': k.set(b, 'Alpha', k.math('GREATER_THAN', t.outputs[1], .42)); k.set(b, 'Specular IOR Level', .25)
    return k.finish(b)

meta = load_dump(dump); LM = ('silver', 'grey', 'orange', 'white', 'cream', 'band', 'granite', 'floor', 'roof', 'dark', 'glass', 'teal', 'paving')
def add_all(skip=()):
    for m in meta['meshes']:
        if m['i'] in skip: continue
        web_mesh(m, M[m['name']] if m['name'] in M else picture(m))

# ── ฟ้าและแดด: ภาพและทิศเดียวกับ js/sky.js ──
DUSK_K = .34
def sky():
    f = np.load(f'{os.environ["SKY"]}/sky_{"dusk" if dusk else "day"}_ldr.npy'); H, W = f.shape[:2]; el = (90 - (np.arange(H) + .5) / H * 180) / 180 * np.pi
    if dusk: f = f * DUSK_K; off = 232 / 360 - math.atan2(-33, 45) / (2 * math.pi); fog = (.20, .145, .19)
    else:
        al = f @ np.array([.25, .6, .15], np.float32); ss = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1)); f = np.maximum(al[..., None] + (f - al[..., None]) * 1.35, 0) * np.array((1, .94, 1.1), np.float32) * (.92 + (.62 - .92) * ss(.05, .45, np.sin(el))[:, None] * (1 - ss(.25, .7, al)))[..., None]; off = 215.86 / 360 - math.atan2(-46, -80) / (2 * math.pi); fog = (.43, .52, .60)
    f[el < 0] = np.array(fog) * .8; f = np.roll(f, int(round((.25 - off) * W)), 1)
    im = bpy.data.images.new('sky', W, H, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; a = np.ones((H, W, 4), np.float32); a[..., :3] = f[::-1]; im.pixels.foreach_set(a.ravel()); return im
w = S.world; w.use_nodes = True; T = w.node_tree; e = T.nodes.new('ShaderNodeTexEnvironment'); e.image = sky(); T.links.new(e.outputs[0], T.nodes['Background'].inputs[0])
az = math.atan2(-46, -80); el = math.radians(33.9); d = np.array([math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)]); L = bpy.data.lights.new('sun', 'SUN'); L.angle = .0095; L.energy, L.color = (.22, (.62, .50, .72)) if dusk else (4.6, (1, .93, .82)); o = bpy.data.objects.new('sun', L); S.collection.objects.link(o); o.rotation_euler = (-Vector(to_bl(d)[0])).to_track_quat('-Z', 'Y').to_euler()
if dusk:
    for x, y, z, p in ((-9.5, 4.2, 1.5, 20), (0, 1.2, 8, 20), (14, 2.5, 7, 16), (-23, 1, 3, 16), (2, 3.6, -36, 18)): q = bpy.data.lights.new('l', 'POINT'); q.energy = p * 4 * math.pi; q.color = (1, .6, .28); q.shadow_soft_size = .25; o = bpy.data.objects.new('l', q); o.location = to_bl((x, y, z))[0]; S.collection.objects.link(o)

if mode == 'still':
    st, W, H, fov, spp, out = int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]), float(sys.argv[7]), int(sys.argv[8]), sys.argv[9]
    add_all(); s = meta['stations'][st]; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; p, q = Vector(to_bl(s['p'])[0]), Vector(to_bl(s['t'])[0]); cam.location = p; cam.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(fov); cam.data.clip_end = 3000; cam.data.clip_start = .1
    S.cycles.samples = spp; S.cycles.adaptive_threshold = .03; S.render.resolution_x, S.render.resolution_y = W, H; S.view_layers[0].use_pass_z = True; S.render.use_persistent_data = False
    f = S.render.image_settings; f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format = 'OPEN_EXR_MULTILAYER'; f.color_depth = '16'; S.render.filepath = os.path.abspath(out); print(f'ฉากพร้อม {time.time() - t0:.0f} วิ', flush=True); bpy.ops.render.render(write_still=True); print(f'เสร็จ {time.time() - t0:.0f} วิ', out, flush=True)

def islands(P, N):
    """จับสามเหลี่ยมที่อยู่ระนาบเดียวกันและติดกันเป็นแผ่นเดียว (P: n×3×3, N: n×3)"""
    n = len(P); par = np.arange(n)
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    key = {}; Q = np.round(P / .002).astype(np.int64); D = np.einsum('ij,ij->i', N, P[:, 0])
    for t in range(n):
        for e in ((0, 1), (1, 2), (2, 0)):
            a, b = tuple(Q[t, e[0]]), tuple(Q[t, e[1]]); k = (a, b) if a < b else (b, a)
            for s in key.get(k, ()):
                if N[t] @ N[s] > .999 and abs(D[t] - D[s]) < .004: par[find(t)] = find(s)
            key.setdefault(k, []).append(t)
    r = np.array([find(t) for t in range(n)]); return np.unique(r, return_inverse=True)[1]

def atlas(P, size, wt, pad=3):
    """แผ่ทุกแผ่นลงภาพเดียวด้วยความละเอียดเท่ากันทั้งอาคาร คืน uv ต่อจุด และช่องของแต่ละแผ่น"""
    N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; I = islands(P, N); m = I.max() + 1; first = np.unique(I, return_index=True)[1]
    n = N[first][I]; h = np.hypot(n[:, 0], n[:, 2]); hz = h < .3; U = np.where(hz[:, None], [1, 0, 0], np.stack([n[:, 2], 0 * h, -n[:, 0]], 1) / np.maximum(h, 1e-6)[:, None]); U -= n * np.einsum('ij,ij->i', U, n)[:, None]; U /= np.linalg.norm(U, axis=1)[:, None]; V = np.cross(n, U)
    u = np.einsum('ijk,ik->ij', P, U); v = np.einsum('ijk,ik->ij', P, V); lo = np.full((m, 2), 9e9); hi = -lo
    for q, a in enumerate((u, v)): np.minimum.at(lo[:, q], I, a.min(1)); np.maximum.at(hi[:, q], I, a.max(1))
    f = wt[first]; wh = (hi - lo) * f[:, None]; rot = wh[:, 1] > wh[:, 0]  # วางนอนทุกแผ่น
    def place(d):
        W = np.maximum(np.ceil(np.sort(wh, 1)[:, ::-1] * d).astype(int), 2) + 1; order = np.lexsort((-W[:, 0], -W[:, 1])); x = y = pad; row = 0; at = np.zeros((m, 2), int)
        for i in order:
            w_, h_ = W[i]
            if w_ + 2 * pad > size: return None
            if x + w_ + pad > size: x = pad; y += row + pad * 2; row = 0
            if y + h_ + pad > size: return None
            at[i] = x, y; x += w_ + pad * 2; row = max(row, h_)
        return W, at
    a, b = .5, 60.0
    for _ in range(16): c = (a * b) ** .5; (a, b) = (c, b) if place(c) else (a, c)
    W, at = place(a); s = np.stack([np.where(rot[I][:, None], v - lo[I, 1][:, None], u - lo[I, 0][:, None]), np.where(rot[I][:, None], u - lo[I, 0][:, None], v - lo[I, 1][:, None])], -1) * a * f[I][:, None, None]
    print(f'  {m} แผ่น ความละเอียด {a:.1f} จุด/เมตร', flush=True); return (at[I][:, None] + .5 + np.clip(s, 0, W[I][:, None] - 1)) / size, [(int(x), int(y), int(w_), int(h_), 0) for (x, y), (w_, h_) in zip(at, W)]

if mode == 'bake':
    import json, gzip, base64
    from bake import denoise, soften
    from PIL import Image
    size, spp, out = int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]; first = next(m['i'] for m in meta['meshes'] if m['name'] == 'paving'); pick = [m for m in meta['meshes'] if (m['name'] in LM and m['shell']) or m['i'] == first]
    P = np.concatenate([m['pos'][m['idx']].reshape(-1, 3, 3) for m in pick]); UV, slot = atlas(P, size, np.concatenate([np.full(len(m['idx']) // 3, .4 if m['name'] == 'paving' else 1.0) for m in pick])); print(f'ผัง {time.time() - t0:.0f} วิ', flush=True)
    add_all({m['i'] for m in pick})
    tone = {n: C(h)[:3] for n, h in dict(silver='#b4b7ba', grey='#50555c', orange='#c9794f', white='#e0ddd4', cream='#d8d2c3', band='#b0b7c3', granite='#54575b', floor='#cfcabd', roof='#8d8d86', dark='#0e0f11', glass='#1a2422', teal='#4f9988', paving='#a8a398').items()}; col = np.concatenate([np.tile(tone[m['name']], (len(m['idx']), 1)) for m in pick]).astype(np.float32)
    k = Nodes('lmbake'); b = k.bsdf(k.n('VertexColor', layer_name='col').outputs[0], .9); k.set(b, 'Specular IOR Level', 0.0); mat = k.finish(b)
    o = web_mesh(dict(name='lm', pos=P.reshape(-1, 3).astype(np.float32), nor=np.concatenate([m['nor'][m['idx']] for m in pick]), idx=np.arange(len(P) * 3), uv=UV.reshape(-1, 2).astype(np.float32), col=col, lit=None, ao=None, count=0), mat)[0]
    img = bpy.data.images.new('lm', size, size, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'; x = mat.node_tree.nodes.new('ShaderNodeTexImage'); x.image = img; mat.node_tree.nodes.active = x
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bk = S.render.bake; bk.margin = 4; bk.use_clear = True; bk.target = 'IMAGE_TEXTURES'; S.cycles.samples = spp
    # แดดตรงคิดสดในเว็บ จึงอบเฉพาะแสงฟ้ากับแสงสะท้อน: ปิดการมองเห็นแดดโดยตรงด้วยการอบสองรอบ (ทั้งหมด − แดดตรง)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); allp = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(allp); print(f'อบรวม {time.time() - t0:.0f} วิ', flush=True)
    S.cycles.samples = 12; w.node_tree.nodes['Background'].inputs[1].default_value = 0; [setattr(l.data, 'energy', 0) for l in S.collection.objects if l.type == 'LIGHT' and l.data.type == 'POINT']; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}); dirp = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(dirp)
    raw = np.maximum(allp - dirp, 0).reshape(size, size, 4); raw[..., 3] = 1
    for _ in range(5):  # จุดที่จมอยู่ในชิ้นอื่นมืดสนิท: ยืมแสงจากจุดข้างเคียง ไม่ให้เป็นเส้นดำตามรอยต่อ
        ok = raw[..., :3].sum(-1) > .006; acc = np.zeros_like(raw[..., :3]); cnt = np.zeros(ok.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): q = np.roll(ok, (dy, dx), (0, 1)); acc += np.roll(raw[..., :3], (dy, dx), (0, 1)) * q[..., None]; cnt += q
        f = ~ok & (cnt > 0); raw[f, :3] = acc[f] / cnt[f][:, None]
    img.pixels.foreach_set(raw.ravel()); px = soften(denoise(img, size, slot)[..., :3].copy(), slot, 10 ** 6, 1.35); print(f'ลดจุดรบกวน {time.time() - t0:.0f} วิ เฉลี่ย {px.mean():.3f} p99 {np.percentile(px, 99):.2f}', flush=True)
    RL = .5 if dusk else 1.6; Image.fromarray((np.sqrt(np.clip(px[::-1] / RL, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{out}/outside_{"dusk" if dusk else "day"}.webp', quality=88, method=6)
    if not dusk:
        q = np.round(UV.reshape(-1, 2) * 65535).astype('<u2'); cnt = {}; n0 = 0
        for m in pick: cnt[m['name']] = [n0, len(m['idx'])]; n0 += len(m['idx'])
        json.dump(dict(parts=cnt, RL=[1.6, .5], data=base64.b64encode(gzip.compress(q.tobytes(), 9, mtime=0)).decode()), open(f'{out}/outside.json', 'w'), separators=(',', ':'))
    for f in os.listdir(out):
        if f.startswith('outside'): print(f, os.path.getsize(f'{out}/{f}') // 1024, 'KB')
    print(f'เสร็จ {time.time() - t0:.0f} วิ', flush=True)
