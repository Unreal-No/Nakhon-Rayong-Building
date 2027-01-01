"""เตรียมไฟล์ที่เว็บและ Blender ใช้ร่วมกัน: ต้นไม้ (.json) ผิววัสดุ และท้องฟ้า (.webp)
ใช้: python pack_assets.py <โฟลเดอร์จาก trees.cjs> <โฟลเดอร์วัตถุดิบ> <assets> [โฟลเดอร์ผิววัสดุภายใน]"""
import sys, json, gzip, os, base64
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, raw, out = sys.argv[1:4]; os.makedirs(f'{out}/tex', exist_ok=True)

# ── ต้นไม้: ตำแหน่ง 16 บิต, uv 16 บิต; เงาในพุ่ม (ao) คำนวณจากความลึกจากผิวพุ่ม ──
buf, lay = bytearray(), {}
def put(k, a): lay[k] = [len(buf), int(a.size)]; buf.extend(a.tobytes()); buf.extend(b'\0' * (-len(buf) % 4))
meta = json.load(open(f'{src}/meta.json'))
def load(n, part): f = lambda k, t, c: np.fromfile(f'{src}/{n}.{part}.{k}', t).reshape(-1, c); return f('pos', '<f4', 3), f('nor', '<f4', 3), f('uv', '<f4', 2), f('idx', '<u4', 3)

def pack(name, n, every=1, grow=1.0, minr=0.0):
    P, N, U, F = load(n, 'leaf'); q = P.reshape(-1, 8, 3)  # ใบหนึ่งกลุ่ม = 2 แผ่นไขว้ 8 จุด
    u = U.reshape(-1, 8, 2)[::every]; q = q[::every]; c = q.mean(1, keepdims=True); q = c + (q - c) * grow; P = q.reshape(-1, 3); U = u.reshape(-1, 2)
    F = (np.array([[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7]])[None] + np.arange(len(q))[:, None, None] * 8).reshape(-1, 3) if every > 1 else F
    W, WN, WU, WF = load(n, 'wood')
    if minr:  # กิ่งเล็กมองไม่เห็นจากระยะไกล ตัดทิ้ง
        e = np.linalg.norm(W[WF[:, 0]] - W[WF[:, 1]], axis=1); e = np.minimum(e, np.linalg.norm(W[WF[:, 1]] - W[WF[:, 2]], axis=1)); e = np.minimum(e, np.linalg.norm(W[WF[:, 2]] - W[WF[:, 0]], axis=1)); WF = WF[e > minr]; k = np.unique(WF); m = np.zeros(len(W), int); m[k] = np.arange(len(k)); W, WN, WU, WF = W[k], WN[k], WU[k], m[WF]
    lo = np.minimum(P.min(0), W.min(0)); hi = np.maximum(P.max(0), W.max(0)); c = P.mean(0); r = np.percentile(np.abs(P - c), 96, axis=0)
    d = np.linalg.norm((P - c) / r, axis=1); h = (P[:, 1] - P[:, 1].min()) / np.ptp(P[:, 1]); ao = np.clip(.28 + .5 * np.clip(d, 0, 1.2) ** 2 + .34 * h, .2, 1)
    q16 = lambda v: np.concatenate([np.round((v - lo) / (hi - lo) * 65535), np.zeros((len(v), 1))], 1).astype('<u2')
    a = q16(P); a[:, 3] = (ao * 65535).astype('<u2'); put(name + '.lp', a); put(name + '.lu', np.round(np.clip(U, 0, 1) * 65535).astype('<u2')); put(name + '.li', F.astype('<u4'))
    put(name + '.wp', q16(W)); put(name + '.wn', np.concatenate([np.round(WN * 127), np.zeros((len(WN), 1))], 1).astype('i1')); put(name + '.wu', WU.astype('<f4')); put(name + '.wi', WF.astype('<u4'))
    info[name] = dict(lo=lo.tolist(), hi=hi.tolist(), c=c.tolist(), leaf=meta[n]['leaf']); print(name, 'ใบ', len(F), 'ไม้', len(WF), 'สูง', round(float(hi[1]), 1), 'กว้าง', (hi - lo)[[0, 2]].round(1))
info = {}
pack('rain', 'rain'); pack('mid', 'mid'); pack('round', 'round'); pack('bush', 'bush', 2, 1.35, .02)
pack('farA', 'mid', 7, 2.3, .09); pack('farB', 'round', 7, 2.3, .09)
json.dump(dict(layout=lay, kinds=info, data=base64.b64encode(gzip.compress(bytes(buf), 9, mtime=0)).decode()), open(f'{out}/trees.json', 'w'), separators=(',', ':'))

# ── ผิววัสดุ ──
lin = lambda f, s: np.asarray(Image.open(f).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
def detail(f, s=1024, k=.16, blur=90):
    """เหลือเฉพาะลายละเอียด: ความสว่างรอบค่ากลาง 0.5 ตัดสีและแสงกว้างออก"""
    a = lin(f, s) @ np.array([.3, .6, .1]); F = np.fft.fft2(a); fx = np.hypot(np.fft.fftfreq(s)[:, None], np.fft.fftfreq(s)[None]); a = np.real(np.fft.ifft2(F * (1 - np.exp(-(fx * blur) ** 2)))); return np.clip(.5 + a / a.std() * k, 0, 1)
D = np.stack([detail(f'{raw}/concrete.webp'), detail(f'{raw}/asphalt.webp', blur=30), detail(f'{raw}/plaster.webp')], -1)
Image.fromarray((D * 255).astype(np.uint8)).save(f'{out}/tex/detail.webp', quality=82, method=6)
for n, f, s, q in [('grass', 'grass.jpg', 1024, 78), ('soil', 'soil.jpg', 1024, 74), ('bark', 'bark.jpg', 1024, 78)]: Image.open(f'{raw}/{f}').convert('RGB').resize((s, s), Image.LANCZOS).save(f'{out}/tex/{n}.webp', quality=q, method=6)
for n in ('ash', 'aspen'):
    im = np.asarray(Image.open(f'{raw}/{n}_color.png').convert('RGBA').resize((1024, 1024), Image.LANCZOS)).astype(np.float32); a = im[..., 3:] / 255
    if n == 'aspen': g = im[..., :3] @ np.array([.35, .5, .15]); im[..., :3] = g[..., None] * np.array([.50, .78, .22])  # ใบเหลืองฤดูใบไม้ร่วง → เขียวเขตร้อน
    c = im[..., :3] * a; w = a.copy()  # ต่อสีออกนอกขอบใบ กันขอบดำ
    for r in (2, 6, 16, 48):
        k = lambda v: np.asarray(Image.fromarray(v.astype(np.float32)).resize((1024 // r, 1024 // r), Image.BOX).resize((1024, 1024), Image.BILINEAR)); bw = k(w[..., 0]); bc = np.stack([k(c[..., i]) for i in range(3)], -1) / np.maximum(bw, 1e-4)[..., None]; h = (w < .05) & (bw[..., None] > .002); c = np.where(h, bc * 1, c); w = np.where(h, 1, w)
    o = np.concatenate([np.where(a > .05, im[..., :3], c / np.maximum(w, 1e-4)), im[..., 3:]], -1); Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(f'{out}/tex/{n}.webp', quality=80, method=6, exact=True)
for t in ('day', 'dusk'):  # ครึ่งบนของท้องฟ้า + ต่ำกว่าเส้นขอบฟ้าเล็กน้อย
    f = np.load(f'{raw}/sky_{t}_ldr.npy')[:1024]; Image.fromarray((np.clip(f, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f'{out}/tex/sky_{t}.webp', quality=95, method=6)
for f in sorted(os.listdir(f'{out}/tex')) + ['../trees.json']: print(f, os.path.getsize(f'{out}/tex/{f}') // 1024, 'KB')

def inside(tex, out):
    """ลายไม้สองแบบกับพรมสำหรับในอาคาร: เก็บเฉพาะลาย (สีมาจากผัง) ช่อง R ไม้เสี้ยนละเอียด G ไม้ลายภูเขา B พรม"""
    from scipy.ndimage import gaussian_filter as G
    ch = []
    for f, rot, k in (('timber.grey-oak', 0, 2.4), ('wall.oak', 1, 1.25), ('floor.carpet-wool', 0, 1.3)):
        a = np.asarray(Image.open(f'{tex}/{f}.0.diff.jpg.webp').convert('L').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255; a = np.rot90(a) if rot else a; a = a / G(a, 60, mode='wrap'); ch.append(np.clip(.5 * (1 + (a - 1) * k), 0, 1))
    Image.fromarray((np.stack(ch, -1) * 255).astype(np.uint8)).save(f'{out}/tex/inside.webp', quality=86, method=6); print('inside.webp', os.path.getsize(f'{out}/tex/inside.webp') // 1024, 'KB')
if len(sys.argv) > 4: inside(sys.argv[4], out)
