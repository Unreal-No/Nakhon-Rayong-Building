"""ฝ่ายบุคคล: ประกอบคนจากข้อมูล MakeHuman (CC0) → จัดท่า แต่งชุด ลดจำนวนหน้า รวมภาพผิวเป็นแผ่นเดียว → assets/people.json + people.webp
ใช้: python people.py <โฟลเดอร์ assets ของแพ็กเกจ ara3d-data> <assets ของเว็บ> [โฟลเดอร์ที่มี props/ และ tex/ ของต้นไม้]  (อ่านเฉพาะข้อมูล ไม่รันโค้ดของแพ็กเกจ)"""
import sys, os, json, gzip, struct, base64, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import Image
DATA, OUT = sys.argv[1:3]; ATLAS = 2048; rad = math.radians
TY = dict(Uint32Array='<u4', Uint16Array='<u2', Uint8Array='u1', Float32Array='<f4')
def pack(p):
    b = gzip.open(f'{DATA}/{p}.pack').read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = (8 + n + 3) // 4 * 4; return h['meta'], {a['name']: np.frombuffer(b, TY[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
BM, B = pack('base'); TM, TA = pack('targets'); NV = BM['vertexCount']; REST = B['positions'].reshape(-1, 3).astype(float); BONES = {b['name']: b for b in BM['bones']}; BN = [b['name'] for b in BM['bones']]
W0 = np.zeros((NV, len(BN)), np.float32); W0[np.repeat(np.arange(NV), np.diff(B['wOff'])), B['wBone']] = B['wVal']
def target(P, name, w):
    o, n, s = TM['targets'][name]; i = TA['idx'][o:o + n]
    for c, k in enumerate('xyz'): P[i, c] += w * s * (TA[k + 'lo'][o:o + n].astype(np.int32) | TA[k + 'hi'][o:o + n].astype(np.int32) << 8).astype(np.uint16).astype(np.int16)

def body(sex, old=0.0, heavy=0.0, height=0.0, extra=()):
    P = REST.copy()
    for age, a in (('young', 1 - old), ('old', old)):
        if a <= 0: continue
        target(P, f'macrodetails/asian-{sex}-{age}', a); ws = 'maxweight' if heavy > 0 else 'minweight'; h = abs(heavy)
        for wn, w in (('averageweight', 1 - h), (ws, h)):
            if w > 0: target(P, f'macrodetails/universal-{sex}-{age}-averagemuscle-{wn}', a * w)
            if w > 0 and height: target(P, f'macrodetails/height/{sex}-{age}-averagemuscle-{wn}-{"max" if height > 0 else "min"}height', a * w * abs(height))
    for n, w in extra: target(P, n, w)
    P[0] = REST[0] + P[1] - REST[1]; return P  # จุดแรกในข้อมูลเคลื่อนผิดที่ ใช้ระยะของจุดข้างเคียง

def part(name, P):
    """ผูกเสื้อผ้า/ผมเข้ากับร่าง: จุด น้ำหนักกระดูก หน้า ภาพผิว"""
    m, a = pack('proxies/' + name); r = a['refs'].reshape(-1, 3); w = a['weights'].reshape(-1, 3); s = [abs(P[q[0], c] - P[q[1], c]) / q[2] if q else 1 for c, q in enumerate(m['scale'])]
    V = np.einsum('ij,ijk->ik', w, P[r]) + a['offsets'].reshape(-1, 3) * np.array(s); K = np.maximum(np.einsum('ij,ijk->ik', w, W0[r]), 0); K /= np.maximum(K.sum(1), 1e-6)[:, None]
    return dict(V=V, W=K, F=faces(a), UV=a['uvs'].reshape(-1, 2), gone=a.get('deleteVerts', np.zeros(0, int)), mat=m.get('material', {}))
def faces(a):
    fv, fu = a['faceVerts'].astype(int), a['faceUVs'].astype(int); n = a['faceSizes'].astype(int) if 'faceSizes' in a else np.full(len(fv) // 4, 4); o = 0; out = []
    if len(fv) == 4 * len(n): q, t = fv.reshape(-1, 4), fu.reshape(-1, 4)
    else:
        st = np.concatenate([[0], np.cumsum(n)[:-1]]); tri = len(fv) == n.sum(); q = np.stack([fv[st + np.minimum(i, n - 1)] for i in range(4)], 1) if tri else fv.reshape(-1, 4); t = np.stack([fu[st + np.minimum(i, n - 1)] for i in range(4)], 1) if tri else fu.reshape(-1, 4)
    q, t = q.copy(), t.copy(); q[n[:len(q)] == 3, 3] = q[n[:len(q)] == 3, 2]; t[n[:len(t)] == 3, 3] = t[n[:len(t)] == 3, 2]  # สามเหลี่ยมมีช่องที่สี่ว่าง
    F = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); T = np.concatenate([t[:, [0, 1, 2]], t[:, [0, 2, 3]]]); ok = (F[:, 0] != F[:, 2]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 1]); return F[ok], T[ok]

# ── จัดท่า: บอกทิศของแขนขาในพิกัดโลก แล้วหมุนข้อต่อด้วยมุมที่สั้นที่สุดต่อจากข้อก่อนหน้า ──
def swing(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; s = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + s + s @ s / (1 + c + 1e-9)
def axis(u, t): u = np.asarray(u, float); u = u / np.linalg.norm(u); s = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + math.sin(t) * s + (1 - math.cos(t)) * s @ s
CHAIN = dict(upperarm01='lowerarm01', lowerarm01='wrist', wrist='finger3-1', upperleg01='lowerleg01', lowerleg01='foot', foot='toe2-1')
def pose(P, aim, turn, curl):
    """aim: กระดูก → ทิศ, turn: กระดูก → (แกน, องศา) หมุนเพิ่ม, curl: งอนิ้ว (องศา)"""
    J = {k: P[v].mean(0) for k, v in BM['joints'].items()}; head = {b: J[BONES[b]['head']] for b in BN}; G, T = {}, {}
    def go(b):
        if b in G: return
        p = BONES[b]['parent']
        if p in BONES: go(p); R = G[p]; T[b] = T[p] + R @ (head[b] - head[p])
        else: R = np.eye(3); T[b] = head[b].copy()
        base, side = (b[:-2], b[-2:]) if b[-2:] in ('.L', '.R') else (b, '')
        if b in turn: R = axis(turn[b][0], rad(turn[b][1])) @ R
        if b in aim: R = swing(R @ (head[CHAIN[base] + side] - head[b]), np.array(aim[b], float)) @ R
        if curl and base.startswith('finger') and base[6] != '1':
            ax = head['finger5-1' + side] - head['finger2-1' + side]; sg = 1 if side == '.L' else -1; R = R @ axis(ax, sg * rad(curl))
        G[b] = R
    for b in BN: go(b)
    return lambda V, W: np.einsum('vb,vbk->vk', W, np.stack([(V - head[b]) @ G[b].T + T[b] for b in BN], 1))
LR = lambda f: {k: v for s, e in (('.L', 1), ('.R', -1)) for k, v in f(s, e).items()}
def stand(s, e): return {'upperarm01' + s: (e * .2, -1, -.02), 'lowerarm01' + s: (e * .07, -1, .22), 'wrist' + s: (e * -.05, -1, .2), 'upperleg01' + s: (e * .06, -1, .0), 'lowerleg01' + s: (e * .02, -1, -.05)}
def typing(s, e): return {'upperarm01' + s: (e * .22, -1, .28), 'lowerarm01' + s: (e * -.22, -.02, 1), 'wrist' + s: (e * -.05, -.12, 1), 'upperleg01' + s: (e * .12, -.2, 1), 'lowerleg01' + s: (e * .02, -1, .12), 'foot' + s: (e * .1, -.35, 1)}
def lap(s, e): return {'upperarm01' + s: (e * .16, -1, .16), 'lowerarm01' + s: (e * -.34, -.32, 1), 'wrist' + s: (e * -.5, -.4, .9), 'upperleg01' + s: (e * .1, -.18, 1), 'lowerleg01' + s: (e * .03, -1, .06), 'foot' + s: (e * .1, -.35, 1)}
def wai(s, e): return {**stand(s, e), 'upperarm01' + s: (e * .12, -1, .30), 'lowerarm01' + s: (e * -.64, .62, .42), 'wrist' + s: (e * -.03, 1, .16)}
def walk(s, e): return {'upperarm01' + s: (e * .2, -1, -.28 * e), 'lowerarm01' + s: (e * .04, -1, .35 - .2 * e), 'wrist' + s: (0, -1, .25), 'upperleg01' + s: (e * .05, -1, .38 * e), 'lowerleg01' + s: (0, -1, .1 * e - .22), 'foot' + s: (0, -.45 - .35 * (e < 0), 1)}
X = (1, 0, 0); POSES = dict(stand=(stand, {}, 14), typing=(typing, {'neck01': (X, 6), 'head': (X, 5)}, 12), lap=(lap, {'head': (X, 3)}, 16), wai=(wai, {'neck01': (X, 8), 'head': (X, 8)}, 0), walk=(walk, {'spine03': (X, 2)}, 14))

# ชื่อ: เพศ, ท่า, ชุด, รองเท้า, ผม, ผิว, สีชุด(None = ตามเดิม), อายุ, น้ำหนัก, ส่วนสูง
# color = ย้อมทั้งชุด, top = ย้อมเฉพาะเสื้อ (ขอบเขตกางเกงในภาพผิวอยู่ใน JEANS), LOGO = ลบลายกลางเสื้อ
JEANS = dict(male_casualsuit04=(0, .42, .77, 1), female_casualsuit01=(0, .44, .74, 1), male_casualsuit03=(.065, 0, .80, .585)); LOGO = dict(male_casualsuit04=(.57, .05, .77, .26), female_casualsuit01=(.66, .1, .88, .34))
WHO = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'people.json')))
SIZE = dict(head=340, skin=150, outfit=400, hair=250, shoes=90, brow=90, eyes=64)
TRI = dict(head=3000, skin=700, outfit=2300, hair=1100, shoes=260, brow=200, eyes=180)

def build(w, scale_tri=1.0):
    P = body(w['sex'], w.get('old', 0), w.get('heavy', 0), w.get('height', 0), w.get('face', ())); parts = {}; gone = np.zeros(NV, bool); skin = w['skin']
    for k, n in (('outfit', 'outfit_' + w['outfit']), ('shoes', 'shoes_' + w['shoes']), ('hair', 'hair_' + w['hair'])): parts[k] = part(n, P); gone[parts[k]['gone']] = True
    parts['brow'] = part('eyebrows_eyebrow0' + w.get('brow', '01'), P); parts['eyes'] = part('eyes_low-poly', P)
    F, T = faces(B); keep = ~gone[F].any(1); F, T = F[keep], T[keep]; hb = [i for i, b in enumerate(BN) if b.startswith(('head', 'neck', 'jaw', 'eye', 'special', 'oris', 'levator', 'temporalis', 'tongue', 'risorius', 'orbicularis'))]; up = W0[:, hb].sum(1) > .5; hd = up[F].all(1)
    for k, q in (('head', hd), ('skin', ~hd)):
        if q.any(): parts[k] = dict(V=P, W=W0 / np.maximum(W0.sum(1), 1e-6)[:, None], F=(F[q], T[q]), UV=B['uvs'].reshape(-1, 2), mat=dict(diffuse=f'skin_{skin}.jpg', color='#ffffff'))
    f, turn, curl = POSES[w['pose']]; turn = {'clavicle.L': ((0, 0, 1), -5), 'clavicle.R': ((0, 0, 1), 5), 'shoulder01.L': ((0, 0, 1), -9), 'shoulder01.R': ((0, 0, 1), 9), **turn, **{k: tuple(v) for k, v in w.get('turn', {}).items()}}; move = pose(P, LR(f), turn, curl); out = {}
    for k, p in parts.items(): out[k] = dict(V=move(p['V'], p['W']) / 10, F=p['F'][0], T=p['F'][1], UV=p['UV'], mat=p['mat'])
    low = out['shoes']['V'][:, 1].min(); hip = move(P[BM['joints'][BONES['upperleg01.L']['head']]], (W0 / np.maximum(W0.sum(1), 1e-6)[:, None])[BM['joints'][BONES['upperleg01.L']['head']]]).mean(0) / 10
    for p in out.values(): p['V'] = p['V'] - np.array([0, low, hip[2] if w['pose'] in ('typing', 'lap') else 0])
    print(w['name'], {k: len(p['F']) for k, p in out.items()}, f"สูง {max(p['V'][:, 1].max() for p in out.values()):.2f} ม. สะโพก {hip[1] - low:.2f}, {hip[2]:.2f}", flush=True); return out

def slim(k, p, n):
    """ลดจำนวนหน้าโดยรักษาแนวภาพผิว คืนจุด เส้นตั้งฉาก uv ต่อจุด และหน้า"""
    me = bpy.data.meshes.new(k); use, inv = np.unique(p['F'], return_inverse=True); F = inv.reshape(-1, 3); me.from_pydata(p['V'][use].tolist(), [], F.tolist()); me.uv_layers.new(name='uv').data.foreach_set('uv', p['UV'][p['T']].reshape(-1, 2).astype(np.float32).ravel()); o = bpy.data.objects.new(k, me); bpy.context.collection.objects.link(o)
    if len(me.polygons) != len(F): print('   หน้าซ้ำ', k, len(F) - len(me.polygons))
    if len(F) > n: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(F); m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); q.calc_loop_triangles(); nl = len(q.loops); co = np.empty(len(q.vertices) * 3, np.float32); q.vertices.foreach_get('co', co); no = np.empty(len(q.vertices) * 3, np.float32); q.vertex_normals.foreach_get('vector', no); uv = np.empty(nl * 2, np.float32); q.uv_layers[0].data.foreach_get('uv', uv)
    lt = np.empty(len(q.loop_triangles) * 3, np.int32); q.loop_triangles.foreach_get('loops', lt); vi = np.empty(nl, np.int32); q.loops.foreach_get('vertex_index', vi); e.to_mesh_clear(); bpy.data.objects.remove(o); co, no, uv = co.reshape(-1, 3), no.reshape(-1, 3), uv.reshape(-1, 2)
    key = np.concatenate([vi[lt][:, None], np.round(uv[lt] * 8192).astype(np.int32)], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); L = lt[first]; return co[vi[L]], no[vi[L]], uv[L], back.reshape(-1, 3)

def dress(im, box, size, outfit, color, top):
    """ย้อมชุดเป็นสีใหม่ คงรอยยับและเงาเดิมไว้บางส่วน"""
    a = np.asarray(im).astype(np.float32) / 255; h, w = a.shape[:2]; X = (box[0] + (np.arange(w) + .5) / w * (box[2] - box[0])) / size[0]; Y = (box[1] + (np.arange(h) + .5) / h * (box[3] - box[1])) / size[1]
    if outfit in LOGO: q = LOGO[outfit]; m = np.outer((Y > q[1]) & (Y < q[3]), (X > q[0]) & (X < q[2])); u = np.roll(a, int(h * (q[3] - q[1]) / (box[3] - box[1]) * size[1] * .95), 0); a[m, :3] = np.median(a[m, :3], 0) * (.97 + .06 * np.random.default_rng(1).random((m.sum(), 1)))
    l = a[..., :3] @ np.array((.3, .59, .11), np.float32); m = np.ones(l.shape, bool)
    if top: q = JEANS[outfit]; m = ~np.outer((Y > q[1]) & (Y < q[3]), (X > q[0]) & (X < q[2]))
    c = color or top; c = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255; from scipy.ndimage import gaussian_filter as G; lo = G(l, 11) + .02; r = np.clip(l / lo, .6, 1.4) ** (.06 if outfit in ('female_elegantsuit01', 'male_casualsuit03') else .5) * np.clip(lo / np.median(lo[m]), .7, 1.25) ** .25; a[m, :3] = np.clip(c * r[m][:, None], 0, 1); return Image.fromarray((a * 255).astype(np.uint8))

class Sheet:
    def __init__(s): s.im = Image.new('RGBA', (ATLAS, ATLAS), (128, 110, 96, 0)); s.x = s.y = s.h = 0; s.have = {}; s.todo = []
    def want(s, key, tex, uv, px, color=None):
        lo, hi = uv.min(0), uv.max(0); s.todo.append([key, tex, lo, hi, px, color])
    def lay(s):
        W = {}; items = []
        for key, tex, lo, hi, px, color in s.todo:
            im = Image.open(tex if '/' in tex else f'{DATA}/textures/{tex}').convert('RGBA'); w, h = im.size; box = [int(np.floor(lo[0] * w)) - 2, int(np.floor((1 - hi[1]) * h)) - 2, int(np.ceil(hi[0] * w)) + 2, int(np.ceil((1 - lo[1]) * h)) + 2]; q = im.crop(box); k = min(1, px / max(q.size)); q = q.resize((max(4, round(q.width * k)), max(4, round(q.height * k))), Image.LANCZOS)
            if color: q = dress(q, box, (w, h), *color)
            items.append((key, q, box, w, h))
        for key, q, box, w, h in sorted(items, key=lambda t: -t[1].height):
            if s.x + q.width + 2 > ATLAS: s.x = 0; s.y += s.h + 2; s.h = 0
            if s.y + q.height > ATLAS: raise SystemExit('แผ่นภาพเต็ม')
            s.im.paste(q, (s.x, s.y)); W[key] = (s.x, s.y, q.width, q.height, box, w, h); s.x += q.width + 2; s.h = max(s.h, q.height)
        print('แผ่นภาพใช้สูง', s.y + s.h); return W

PROPS = dict(plantA=('plant.floor-tall', 2600, dict(pot=('potted_plant_01_pot', 'plant.floor-tall.1.potted_plant_01_pot_diff.webp', 150), leaves=('potted_plant_01_leaves', 'plant.floor-tall.4.potted_plant_01_leaves_diff.png.webp', 420))),
             plantB=('plant.floor-02', 1500, dict(pot=('potted_plant_02_pot', 'plant.floor-02.1.potted_plant_02_pot_diff.webp', 200), leaves=('potted_plant_02_leaves', 'plant.floor-02.4.potted_plant_02_leaves_diff.webp', 360))), plantC=('plant.table', 900, dict(all=('potted_plant_04', 'plant.table.1.potted_plant_04_diff.webp', 220))))
def prop(name, folder):
    f, n, mats = PROPS[name]; d = json.load(open(f'{folder}/props/{f}.json')); tot = sum(len(m['I']) for m in d) / 3; out = {}
    for k, (mn, tex, px) in mats.items():
        V, U, F, o = [], [], [], 0
        for m in d:
            if m['mat'] == mn: v = np.array(m['P']).reshape(-1, 3); V.append(v); U.append(np.array(m['U']).reshape(-1, 2) * (1, -1) + (0, 1)); F.append(np.array(m['I']).reshape(-1, 3) + o); o += len(v)
        V, U, F = np.concatenate(V), np.concatenate(U), np.concatenate(F); key, inv = np.unique(np.round(V / 1e-4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); W = np.zeros((len(key), 3)); W[inv] = V; G = inv[F]; ok = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2]); _, first = np.unique(np.sort(G, 1), axis=0, return_index=True); keep = np.zeros(len(G), bool); keep[first] = True; ok &= keep
        out[k] = (dict(V=W, F=G[ok], T=F[ok], UV=U), int(n * ok.sum() / tot) if k != 'leaves' else 10 ** 9, f'{folder}/tex/{tex}', px)
    return out

if __name__ == '__main__':
    reset(1, 64, 64, 1); sheet = Sheet(); made = []; seen = set()
    for name in PROPS if len(sys.argv) > 3 else ():
        got = {}
        for k, (p, n, tex, px) in prop(name, sys.argv[3]).items(): V, N, U, F = slim(k, p, n); got[k] = (V, N, U, F, (tex, k, None)); sheet.want((tex, k, None), tex, U, px)
        made.append((dict(name=name, pose='prop'), got))
    for w in WHO:
        got = {}
        for k, p in build(w).items():
            V, N, U, F = slim(k, p, TRI[k]); tex = p['mat'].get('diffuse') or 'skin_' + w['skin'] + '.jpg'; col = (w['outfit'], w.get('color'), w.get('top')) if k == 'outfit' else ('hair', w['haircolor'], None) if k == 'hair' else None; key = (tex, k, col) if k != 'skin' else (tex, k, w['name']); got[k] = (V, N, U, F, key)
            if k == 'eyes': tex = 'eyes_blackbrown.png' if os.path.exists(f'{DATA}/textures/eyes_blackbrown.png') else tex
            if key in seen and k != 'skin':  # ภาพเดียวกันใช้ร่วมกัน แต่กรอบ uv ต้องครอบทั้งสองคน
                t = next(t for t in sheet.todo if t[0] == key); t[2] = np.minimum(t[2], U.min(0)); t[3] = np.maximum(t[3], U.max(0))
            else: sheet.want(key, tex, U, SIZE[k], col); seen.add(key)
        made.append((w, got))
    at = sheet.lay(); buf, lay, info = bytearray(), {}, {}
    def put(k, a): lay[k] = [len(buf), int(a.size)]; buf.extend(a.tobytes()); buf.extend(b'\0' * (-len(buf) % 4))
    for w, got in made:
        Vs, Ns, Us, Fs, n = [], [], [], [], 0
        for k, (V, N, U, F, key) in got.items(): x, y, qw, qh, box, tw, th = at[key]; u = (U[:, 0] * tw - box[0]) / (box[2] - box[0]) * qw + x; v = ((1 - U[:, 1]) * th - box[1]) / (box[3] - box[1]) * qh + y; Vs.append(V); Ns.append(N); Us.append(np.stack([u, v], 1) / ATLAS); Fs.append(F + n); n += len(V)
        V, N, U, F = map(np.concatenate, (Vs, Ns, Us, Fs)); lo, hi = V.min(0), V.max(0); put(w['name'] + '.p', np.concatenate([np.round((V - lo) / (hi - lo) * 65535), np.zeros((len(V), 1))], 1).astype('<u2')); put(w['name'] + '.n', np.concatenate([np.round(np.clip(N, -1, 1) * 127), np.zeros((len(N), 1))], 1).astype('i1')); put(w['name'] + '.u', np.round(np.clip(U, 0, 1) * 65535).astype('<u2')); put(w['name'] + '.i', F.astype('<u2'))
        info[w['name']] = dict(lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), n=len(V), pose=w['pose']); print(w['name'], len(V), 'จุด', len(F), 'หน้า')
    sheet.im.save(f'{OUT}/people.webp', quality=88, method=6, exact=False); json.dump(dict(who=info, layout=lay, data=base64.b64encode(gzip.compress(bytes(buf), 9, mtime=0)).decode()), open(f'{OUT}/people.json', 'w'), separators=(',', ':')); print('people.json', os.path.getsize(f'{OUT}/people.json') // 1024, 'KB webp', os.path.getsize(f'{OUT}/people.webp') // 1024, 'KB')
