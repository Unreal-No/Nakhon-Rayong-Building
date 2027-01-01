"""อบแสงด้วย Cycles: ผนัง/พื้น/ฝ้า → ภาพแผ่นแสง, เฟอร์นิเจอร์ → สีต่อจุด แล้วบีบเป็นไฟล์ .webp + .json"""
import os, time, json, gzip
from common import *
RL, RF = 3.0, 2.0  # ช่วงความสว่างที่เก็บได้ (แผ่นแสง, เฟอร์นิเจอร์)
SHELL = dict(silver='#b9bdc2', grey='#4a5058', orange='#c4744c', band='#bcc3ce', white='#e6e3da', cream='#e2dccb', frame='#17191b', steel='#b5b9bd', dark='#0c0c0d', granite='#4b4f54', roof='#93958f', brick='#a8502f', picket='#dcdcd6', drapeW='#ececef', drapeV='#8f88bd', paving='#a8a398', asphalt='#434446', grass='#5c6b2f', paint='#dcdcd6', concrete='#9d9a93', bark='#5d4b3a', hazard='#e8591c')

def flat(name, color=None, attr=None, emit=None, glow=0):
    k = Nodes(name)
    if emit: e = k.n('Emission', Color=emit[0]); k.set(e, 'Strength', emit[1]); return k.finish(e)
    c = k.n('VertexColor', layer_name=attr).outputs[0] if attr else color; b = k.bsdf(c, 0.6, 0.0); k.set(b, 'Specular IOR Level', 0.0)
    if glow: k.set(b, 'Emission Color', c); k.set(b, 'Emission Strength', glow)
    return k.finish(b)

def guide(slot, S):
    """สีประจำแผ่น บอกตัวลดจุดรบกวนว่าขอบไหนห้ามเบลอข้าม"""
    g, r = np.zeros((S, S, 4), np.float32), np.random.default_rng(1)
    for x, y, w, h, _ in slot: g[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3, :3] = r.uniform(.15, .95, 3)
    g[..., 3] = 1; im = bpy.data.images.new('guide', S, S, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(g.ravel()); return im

def denoise(img, S, slot):
    """เรนเดอร์ภาพแบนผ่านกล้องตั้งฉาก 1 แซมเปิล เพื่อยืมตัวลดจุดรบกวน OIDN ของ Cycles"""
    old = bpy.context.scene; s = bpy.data.scenes.new('dn'); bpy.context.window.scene = s if bpy.context.window else s
    s.render.engine = 'CYCLES'; s.cycles.samples = 1; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.use_adaptive_sampling = False; s.cycles.pixel_filter_type = 'BOX'; s.cycles.filter_width = 0.01
    s.render.resolution_x = s.render.resolution_y = S; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in s.view_settings.bl_rna.properties['view_transform'].enum_items] else s.view_settings.view_transform
    k = Nodes('dn'); t = k.n('TexImage', image=img, interpolation='Closest', Vector=k.n('UVMap').outputs[0]); e = k.n('Emission', Color=t.outputs[0]); q = k.n('TexImage', image=guide(slot, S), interpolation='Closest', Vector=k.n('UVMap').outputs[0]); add = k.n('AddShader'); df = k.n('BsdfDiffuse', Color=q.outputs[0]); [k.t.links.new(o.outputs[0], add.inputs[i]) for i, o in enumerate((e, df))]; m = k.finish(add)
    me = bpy.data.meshes.new('dn'); me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); me.materials.append(m); s.collection.objects.link(bpy.data.objects.new('dn', me))
    cam = bpy.data.cameras.new('dn'); cam.type = 'ORTHO'; cam.ortho_scale = 2; o = bpy.data.objects.new('dn', cam); o.location = (0, 0, 1); s.collection.objects.link(o); s.camera = o
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; p = f'/tmp/dn_{os.getpid()}.exr'; s.render.filepath = p
    bpy.ops.render.render(write_still=True, scene=s.name); r = bpy.data.images.load(p); r.colorspace_settings.name = img.colorspace_settings.name; a = np.empty(S * S * 4, np.float32); r.pixels.foreach_get(a); os.remove(p)
    bpy.context.window.scene = old; bpy.data.scenes.remove(s); return a.reshape(S, S, 4)

def soften(px, slot, thin=26, s=2.4):
    """หน้าแคบมีจุดน้อยเกินให้ตัวลดจุดรบกวนทำงานได้ดี: เกลี่ยในแผ่นตัวเอง แล้วต่อขอบออกไป"""
    from scipy.ndimage import gaussian_filter
    for x, y, w, h, _ in slot:
        if min(w, h) < thin: q = gaussian_filter(px[y:y + h, x:x + w], (s, s, 0), mode='nearest'); px[y - 3:y + h + 3, x - 3:x + w + 3] = np.pad(q, ((3, 3), (3, 3), (0, 0)), 'edge')
    return px

def models(lst, ROOT):
    import base64
    d = json.load(open(f'{ROOT}/assets/people.json')); b = gzip.decompress(base64.b64decode(d['data'])); g = lambda n, t, w: np.frombuffer(b, t, d['layout'][n][1], d['layout'][n][0]).reshape(-1, w)
    k = Nodes('people'); im = bpy.data.images.load(f'{ROOT}/assets/people.webp'); t = k.n('TexImage', image=im, Vector=k.n('UVMap', uv_map='uv').outputs[0]); q = k.bsdf(t.outputs[0], .7); k.set(q, 'Specular IOR Level', 0.0); k.set(q, 'Alpha', k.math('GREATER_THAN', t.outputs[1], .42)); mat = k.finish(q); P, N, U, F, o = [], [], [], [], 0
    for m in lst:
        w = d['who'][m['m']]; lo, hi = np.array(w['lo']), np.array(w['hi']); v = lo + g(m['m'] + '.p', '<u2', 4)[:, :3] / 65535 * (hi - lo); c, e = math.cos(m['a']), math.sin(m['a']); R = np.array([[c, 0, e], [0, 1, 0], [-e, 0, c]])
        P.append(v * m['s'] @ R.T + m['p']); N.append(g(m['m'] + '.n', 'i1', 4)[:, :3] / 127. @ R.T); u = g(m['m'] + '.u', '<u2', 2) / 65535; U.append(np.stack([u[:, 0], 1 - u[:, 1]], 1)); F.append(g(m['m'] + '.i', '<u2', 3).astype(int) + o); o += len(v)
    P, N, U, F = map(np.concatenate, (P, N, U, F)); ob = web_mesh(dict(name='people', pos=P.astype(np.float32), nor=N, idx=F.ravel(), uv=U.astype(np.float32), col=None, lit=None, ao=None, count=0), mat)[0]; return ob, P, N, F

def run(A, n, fl, av, fv, meta, ROOT):
    t0 = time.time(); S = reset(A.spp, 1280, 720, 8); S.cycles.diffuse_bounces = 6; S.cycles.sample_clamp_indirect = 4
    d = load_dump(A.dump)
    for m in d['meshes']:
        if m['name'] in SHELL and not m['count']: mesh_object(m['name'], m['pos'], m['idx'], flat(m['name'], srgb(SHELL[m['name']])), smooth=False)
    sun = np.array([-46, 70, 80], float); L = bpy.data.lights.new('sun', 'SUN'); L.energy = 5.0; L.angle = 0.02; L.color = (1, .93, .82); o = bpy.data.objects.new('sun', L); S.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = (-Vector(to_bl(sun)[0])).to_track_quat('-Z', 'Y').to_euler()
    S.world.use_nodes = True; bg = S.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.62, .8, 1, 1); bg.inputs[1].default_value = 1.1

    V, N, U, C, K, F, FF, slot = av; mat = flat('arch', attr='col'); arch = mesh_object('arch', V, np.concatenate([F, FF]).ravel(), mat, uv=U, col=C, smooth=False)
    fV, fN, fC, fG, fF = fv; cV, cN, cC, cG, cF = fl.cur.arrays() if fl.cur.V else (np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0), np.zeros((0, 3), int)); lV, lN, _, _, lF = fl.led.arrays()
    bV, bC = np.concatenate([fV, cV]), np.concatenate([fC, cC]); bF = np.concatenate([fF, cF + len(fV)])
    furn = mesh_object('furn', bV, bF.ravel(), flat('furn', attr='col'), col=bC, smooth=False); me = furn.data; me.materials.append(flat('cur', attr='col', glow=0.9))
    mi = np.zeros(len(bF), np.int32); mi[len(fF):] = 1
    if len(me.polygons) != len(bF): print('  !! สามเหลี่ยมหายไป', len(bF) - len(me.polygons))
    else: me.polygons.foreach_set('material_index', mi)
    me.shade_smooth(); me.normals_split_custom_set_from_vertices(to_bl(np.concatenate([fN, cN])).tolist())
    mesh_object('led', lV, lF.ravel(), flat('led', emit=((1, .965, .92, 1), fl.led_e)), smooth=False)
    neon = getattr(fl, 'neon', None)  # ป้ายไฟและไฟเส้น: เรืองเอง ไม่ต้องอบ
    if neon: eV, eN, eC, _, eF = neon.arrays(); mesh_object('neon', eV, eF.ravel(), flat('neon', attr='col', glow=1.5), col=eC, smooth=False)
    for x, y, z, size, watt, col, *way in getattr(fl, 'lights', []):  # ดาวน์ไลต์
        q = bpy.data.lights.new('dl', 'AREA'); q.shape = 'DISK'; q.size = size; q.energy = watt; q.color = col; o = bpy.data.objects.new('dl', q); o.location = to_bl((x, y + fl.y, z))[0]; S.collection.objects.link(o)
        o.rotation_euler = Vector(to_bl(way[0] if way else (0, -1, 0))[0]).to_track_quat('-Z', 'Y').to_euler()
    folk = models(fl.g.models, ROOT) if fl.g.models else None  # คนและต้นไม้: อบแสงต่อจุดแยกทุกตัว
    if A.blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.blend), compress=True)

    if not A.no_bake:
        sel = lambda ob: (bpy.ops.object.select_all(action='DESELECT'), ob.select_set(True), setattr(bpy.context.view_layer.objects, 'active', ob))
        bk = S.render.bake; bk.margin = 6; bk.use_clear = True
        img = bpy.data.images.new('lm', A.size, A.size, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'; x = mat.node_tree.nodes.new('ShaderNodeTexImage'); x.image = img; mat.node_tree.nodes.active = x
        sel(arch); bk.target = 'IMAGE_TEXTURES'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); print(f'  อบผนัง {time.time() - t0:.0f} วิ', flush=True)
        px = soften(denoise(img, A.size, slot)[..., :3].copy(), slot); print(f'  ลดจุดรบกวน {time.time() - t0:.0f} วิ  เฉลี่ย {px[px.sum(-1) > .05].mean():.2f}', flush=True)
        la = me.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = la; me.color_attributes.render_color_index = list(me.color_attributes).index(la)
        S.cycles.samples = A.vspp; sel(furn); bk.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        lt = np.empty(len(bV) * 4, np.float32); me.color_attributes['light'].data.foreach_get('color', lt); lt = lt.reshape(-1, 4)[:, :3]; print(f'  อบเฟอร์นิเจอร์ {time.time() - t0:.0f} วิ  เฉลี่ย {lt.mean():.2f}', flush=True)
        E = np.concatenate([bF[:, [0, 1]], bF[:, [1, 2]], bF[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])  # จุดที่จมในชิ้นอื่นจะมืดสนิท: ยืมแสงจากจุดข้างเคียง
        for _ in range(8):
            bad = lt.mean(1) < .025; e = E[bad[E[:, 0]] & ~bad[E[:, 1]]]
            if not len(e): break
            w = np.bincount(e[:, 0], minlength=len(lt)); ad = np.stack([np.bincount(e[:, 0], lt[e[:, 1], q], len(lt)) for q in range(3)], 1); k = w > 0; lt[k] = ad[k] / w[k, None]
        bN = np.concatenate([fN, cN]); e = E[(np.linalg.norm(bV[E[:, 0]] - bV[E[:, 1]], axis=1) < .5) & ((bN[E[:, 0]] * bN[E[:, 1]]).sum(1) > .8)]; w = np.bincount(e[:, 0], minlength=len(lt)); k = w > 0
        for _ in range(3): ad = np.stack([np.bincount(e[:, 0], lt[e[:, 1], q], len(lt)) for q in range(3)], 1); lt[k] = lt[k] * .5 + ad[k] / w[k, None] * .5  # เกลี่ยจุดรบกวนบนผิวเรียบเดียวกัน
        fin = bC * lt; fin[len(fV):] += bC[len(fV):] * 0.6
        if folk:
            ob, pP, pN, pF = folk; pm = ob.data; la = pm.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); pm.color_attributes.active_color = la; pm.color_attributes.render_color_index = list(pm.color_attributes).index(la); sel(ob); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
            pl = np.empty(len(pP) * 4, np.float32); pm.color_attributes['light'].data.foreach_get('color', pl); pl = pl.reshape(-1, 4)[:, :3]; e = np.concatenate([pF[:, [0, 1]], pF[:, [1, 2]], pF[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); e = e[(pN[e[:, 0]] * pN[e[:, 1]]).sum(1) > .6]; w = np.bincount(e[:, 0], minlength=len(pl)); k = w > 0
            for _ in range(3): ad = np.stack([np.bincount(e[:, 0], pl[e[:, 1], q], len(pl)) for q in range(3)], 1); pl[k] = pl[k] * .5 + ad[k] / w[k, None] * .5
            print(f'  อบคนและต้นไม้ {len(fl.g.models)} ชิ้น {len(pP)} จุด {time.time() - t0:.0f} วิ  เฉลี่ย {pl.mean():.2f}', flush=True)
        from PIL import Image
        Image.fromarray((np.sqrt(np.clip(px[::-1] / RL, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{ROOT}/assets/floor{n + 1}.webp', quality=86, method=6)
        aV = np.concatenate([bV, lV]); aN = np.concatenate([fN, cN, lN]); aC = np.concatenate([fin, np.full((len(lV), 3), 1.6) * (1, .97, .92)]); aG = np.concatenate([fG, cG, np.zeros(len(lV))]); aF = np.concatenate([bF, lF + len(bV)])
        if neon: aF = np.concatenate([aF, eF + len(aV)]); aV = np.concatenate([aV, eV]); aN = np.concatenate([aN, eN]); aC = np.concatenate([aC, eC * 1.7]); aG = np.concatenate([aG, np.zeros(len(eV))])
        lo = np.minimum(V.min(0), aV.min(0)) - .01; hi = np.maximum(V.max(0), aV.max(0)) + .01; buf, lay = bytearray(), {}
        def put(k, a): lay[k] = [len(buf), int(a.size)]; buf.extend(a.tobytes()); buf.extend(b'\0' * (-len(buf) % 4))
        q16 = lambda v: np.concatenate([np.round((v - lo) / (hi - lo) * 65535), np.full((len(v), 1), 65535)], 1).astype('<u2'); q8 = lambda v: np.concatenate([np.round(np.clip(v, -1, 1) * 127), np.zeros((len(v), 1))], 1).astype('i1')
        c8 = lambda c, w, r: np.concatenate([np.sqrt(np.clip(c / r, 0, 1)) * 255 + .5, np.asarray(w, float)[:, None]], 1).astype('u1')
        put('ap', q16(V)); put('an', q8(N)); put('au', np.round(np.clip(U, 0, 1) * 65535).astype('<u2')); put('ac', c8(C, K * 30, 1)); put('ai', F.astype('<u4')); put('gi', FF.astype('<u4'))
        put('fp', q16(aV)); put('fn', q8(aN)); put('fc', c8(aC, aG * 255, RF)); put('fi', aF.astype('<u4'))
        if folk: put('pl', np.concatenate([np.sqrt(np.clip(pl / RL, 0, 1)) * 255 + .5, np.zeros((len(pl), 1))], 1).astype('u1')); meta['models'] = fl.g.models
        import base64
        raw = len(buf); z = gzip.compress(bytes(buf), 9, mtime=0); meta.update(lo=lo.tolist(), hi=hi.tolist(), layout=lay, RL=RL, RF=RF, data=base64.b64encode(z).decode()); json.dump(meta, open(f'{ROOT}/assets/floor{n + 1}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        print(f'  ข้อมูล {raw / 1e6:.2f} → {len(z) / 1e6:.2f} MB, webp {os.path.getsize(f"{ROOT}/assets/floor{n + 1}.webp") / 1e6:.2f} MB, รวม {time.time() - t0:.0f} วิ', flush=True)
    for cam_s, out in A.preview:
        v = [float(q) for q in cam_s.split(',')]; c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(c); S.camera = c; p, q = Vector(to_bl(v[:3])[0]), Vector(to_bl(v[3:])[0]); c.location = p; c.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(62); c.data.clip_start = .05
        S.cycles.samples = 24; S.render.resolution_x, S.render.resolution_y = 960, 540; S.view_settings.view_transform = 'AgX'; S.render.image_settings.file_format = 'PNG'; S.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True); print('  ภาพ', out, f'{time.time() - t0:.0f} วิ', flush=True)
