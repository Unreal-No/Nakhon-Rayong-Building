"""วางผังภายใน 4 ชั้น → อบแสงด้วย Cycles → ส่งออก assets/ ให้เว็บ
ใช้: python build_interior.py <dump> [--floor 1] [--size 2048] [--spp 64] [--preview x,y,z,tx,ty,tz ภาพ.png]"""
import sys, os, json, math, base64, argparse, random
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # ต้องมาก่อน mathutils
import numpy as np
from geo import Geo, lin
import furniture as fu, floor1
pi = math.pi
ap = argparse.ArgumentParser(); ap.add_argument('dump'); ap.add_argument('--floor', type=int); ap.add_argument('--size', type=int, default=2048); ap.add_argument('--spp', type=int, default=40); ap.add_argument('--vspp', type=int, default=72)
ap.add_argument('--preview', nargs=2, action='append', default=[]); ap.add_argument('--no-bake', action='store_true'); ap.add_argument('--blend'); A = ap.parse_args()
PLAN = json.load(open(f'{ROOT}/data/rooms.json')); WINS = json.load(open(f'{A.dump}/meta.json'))['windows']
LV = [1.3, 5.5, 9.5, 13.5]; H = 3.3; DH = 2.5
PAINT, TILE, CEIL, SLAT, STONE, CARPET, VINYL, FLATC, LAM = range(9)  # ต้องตรงกับ js/interior.js
XR, XL, ZB = 15.2, -19.7, -31.7
FR = [dict(ax0=-15.7, ax1=-1.68, az=-3.3, bz=-0.3, bx=-1.68), dict(ax0=-16.25, ax1=-2.35, az=3.1, bz=-1.95, bx=-2.2), dict(ax0=-16.25, ax1=-2.35, az=3.1, bz=-1.95, bx=-2.2), dict(ax0=-15.65, ax1=-3.05, az=0.6, bz=0.0, bx=-3.05)]
LIFTX = (-1.4, 1.4)
_P, _Q = (14.9, 15.2, -27.45, -26.8), (-16.25, -15.88, -9.3, -8.75)
PIER = [[(14.55, 15.2, -1.4, -0.3), _P], [_P, _Q], [_P, _Q], [_P]]  # เสาปิดโครงนอกที่ล้ำเข้าห้อง (x0, x1, z0, z1)

class Arch:
    """ผนัง พื้น ฝ้า: ทุกหน้าเป็นสี่เหลี่ยม มีที่ของตัวเองบนแผ่นแสง"""
    def __init__(self): self.q = []; self.poly = []; self.charts = []; self.free = []  # free = แผ่นรูปอิสระ (จุด 4 จุด, ที่บนแผ่นแสง, ทิศผิว, ชนิด, สี, แผ่น)
    def chart(self, w, h): self.charts.append((w, h)); return len(self.charts) - 1
    def quad(self, o, u, v, kind, color, dens=1.0, chart=None):
        """chart = (แผ่น, s0, s1, t0, t1) ให้หลายชิ้นของผนังเดียวกันใช้แผ่นแสงร่วมกัน จึงไม่มีรอยต่อ"""
        o, u, v = (np.array(q, float) for q in (o, u, v))
        if chart is None and dens > 0: chart = (self.chart(np.linalg.norm(u), np.linalg.norm(v)), 0, 1, 0, 1)
        self.q.append((o, u, v, kind, lin(color), chart))
    def box(self, x0, x1, y0, y1, z0, z1, kind, color, y=0, ch=None):
        X, Y, Z = x1 - x0, y1 - y0, z1 - z0; y0 += y; ch = ch or {}; q = lambda o, u, v, d=1.0, c=None: self.quad(o, u, v, kind, color, d, c)
        q((x0, y0, z1), (X, 0, 0), (0, Y, 0), 1, ch.get('z1')); q((x1, y0, z0), (-X, 0, 0), (0, Y, 0), 1, ch.get('z0')); q((x1, y0, z1), (0, 0, -Z), (0, Y, 0), 1, ch.get('x1')); q((x0, y0, z0), (0, 0, Z), (0, Y, 0), 1, ch.get('x0'))
        q((x0, y0 + Y, z1), (X, 0, 0), (0, 0, -Z), 0 if y1 >= H - .01 else 1); q((x0, y0, z0), (X, 0, 0), (0, 0, Z), 0 if y0 - y < .01 else 1)

def cells(L, H0, H1, ops):
    """แบ่งผนังเป็นชิ้นทึบ: แถบบนยาวตลอดก่อน แล้วค่อยเสาระหว่างช่อง"""
    ys = sorted({H0, H1, *[min(max(v, H0), H1) for o in ops for v in (o[2], o[3])]}); out = []
    for a, b in zip(ys, ys[1:]):
        m = (a + b) / 2; cut = sorted((max(0, o[0]), min(L, o[1])) for o in ops if o[2] < m < o[3]); x = 0; row = []
        for c, d in cut:
            if c > x + 1e-4: row.append((x, c))
            x = max(x, d)
        if x < L - 1e-4: row.append((x, L))
        out += [[p, q, a, b] for p, q in row]
    out.sort(); i = 0  # รวมชิ้นที่ช่วงเท่ากันและต่อกันแนวตั้ง
    while i < len(out) - 1:
        p, q = out[i], out[i + 1]
        if abs(p[0] - q[0]) < 1e-4 and abs(p[1] - q[1]) < 1e-4 and abs(p[3] - q[2]) < 1e-4: p[3] = q[3]; out.pop(i + 1)
        else: i += 1
    return out

class Floor:
    curtains, home, core_box, lifts, areas, doors, led_e, pane = True, (0, -12.6), True, list(LIFTX), None, None, 13, 1.1
    def skip(s, w): return False

    def __init__(s, n):
        s.n, s.y = n, LV[n]; s.R = PLAN['floors'][n]['rooms']; s.f = FR[n]; s.arch, s.g, s.led, s.cur, s.glass, s.signs, s.rooms, s.walls = Arch(), Geo(), Geo(), Geo(), [], [], {}, []
        for q in (s.g, s.led, s.cur): q.T = np.array([0, s.y + (0.021 if q is s.g else 0), 0.0])
        fu.R.seed(40 + n); s.perimeter(); s.partitions(); s.slabs(); s.core(); s.corridor()
        for k in 'ABCDEFG': s.room(k)

    def sign(s, kind, x, y, z, a, w, h, **kw): s.signs.append(dict(kind=kind, p=[round(x, 3), round(s.y + y, 3), round(z, 3)], a=round(a, 4), w=w, h=h, **kw))

    # ── ผนังรอบนอก (ผิวเดียวหันเข้าใน เจาะตามหน้าต่างจริงของเปลือกอาคาร) ──
    def perimeter(s):
        f = s.f; arc = [(-12 + 7.7 * math.cos(math.radians(a)), -24 + 7.7 * math.sin(math.radians(a))) for a in np.linspace(270, 180, 7)]
        pts = [(XR, f['bz']), (XR, ZB), *arc, (XL, -9.3), (f['ax0'], -9.3), (f['ax0'], f['az']), (f['ax1'], f['az']), (f['ax1'], f['bz'])]; s.poly = pts
        for P, Q in zip(pts, pts[1:] + pts[:1]):
            P, Q = np.array(P), np.array(Q); d = Q - P; L = np.linalg.norm(d); d = d / L; n = np.array([-d[1], d[0]]) * -1  # หันเข้าในอาคาร
            ops = []
            for w in WINS:
                if s.skip(w): continue
                a, b = np.array(w['a']), np.array(w['b']); e = b - a; e = e / np.linalg.norm(e)
                if abs(abs(e @ d) - 1) > 0.004: continue
                u0, u1 = sorted(((a - P) @ d, (b - P) @ d)); off = -(a - P) @ n; y0, y1 = max(w['y0'] - s.y, 0.0), min(w['y1'] - s.y, H - 0.12)
                if off < -0.1 or off > 1.5 or y1 - y0 < 0.4 or u1 < 0.15 or u0 > L - 0.15: continue
                ops.append((max(u0, 0.08), min(u1, L - 0.08), y0 if y0 > 0.12 else 0, y1, w['kind'], off))
            if s.n == 0 and abs(P[1] - f['az']) < .01 and abs(Q[1] - f['az']) < .01:  # ช่องประตูหน้า
                c = lambda x: abs(x - P[0]); ops.append((min(c(-8.8), c(-6.2)), max(c(-8.8), c(-6.2)), 0, 2.9, 'door', 0.2))
            V3 = lambda u, y, o=0: (P[0] + d[0] * u - n[0] * o, s.y + y, P[1] + d[1] * u - n[1] * o); D3 = lambda u: (d[0] * u, 0, d[1] * u)
            ci = s.arch.chart(L, H)
            for a, b, c, e in cells(L, 0, H, ops): s.arch.quad(V3(b, c), D3(a - b), (0, e - c, 0), PAINT, '#ecebe6', 1, (ci, b / L, a / L, c / H, e / H))
            for u0, u1, y0, y1, kind, off in ops:
                O = lambda w: (-n[0] * w, 0, -n[1] * w); k = '#e3e1da'
                s.arch.quad(V3(u0, y0, off), tuple(-q for q in O(off)), (0, y1 - y0, 0), PAINT, k); s.arch.quad(V3(u1, y0), O(off), (0, y1 - y0, 0), PAINT, k)
                s.arch.quad(V3(u1, y1), O(off), D3(u0 - u1), PAINT, k); s.arch.quad(V3(u0, y0), O(off), D3(u1 - u0), STONE, '#d8d6cf')
                if not s.curtains: continue
                if kind == 'teal': s.curtain(V3, u0, u1, 0.02 if y0 < .5 else y0, y1, max(0.03, min(off - 0.13, 0.16)), n)
                elif u1 - u0 > 1.4 and y0 > 0.2:  # หน้าต่างใส: ม่านรวบสองข้าง
                    w = min(0.45, (u1 - u0) * .16); s.curtain(V3, u0, u0 + w, y0 - .1, y1, 0.02, n, 1.9); s.curtain(V3, u1 - w, u1, y0 - .1, y1, 0.02, n, 1.9)

    def curtain(s, V3, u0, u1, y0, y1, off, n, dense=1.0):
        m = max(8, int((u1 - u0) / 0.045 * dense)); V, N, col = [], [], []
        for y in (y0, (y0 + y1) / 2, y1):
            for i in range(m + 1):
                t = i / m; w = 0.028 * math.sin(t * m * 0.9); p = np.array(V3(u0 + (u1 - u0) * t, y, off - 0.03 + w)); p[1] -= s.y; V.append(p); sl = math.cos(t * m * 0.9) * 0.55; col.append(lin('#4fa593') * (0.8 + 0.3 * math.sin(t * m * 0.9) + 0.12 * sl)); dd = np.array([-n[1], 0, n[0]]); N.append(np.array([n[0], 0.0, n[1]]) + dd * sl)
        F = [q for j in range(2) for i in range(m) for q in ([j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1], [j * (m + 1) + i, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i])]
        s.cur.add(V, N, F, np.array(col), 0.05)

    # ── ผนังกั้นห้อง ──
    def wall(s, a, b, ops=(), kind=PAINT, color='#ecebe6', th=0.16):
        (x0, z0), (x1, z1) = a, b; ax = abs(x1 - x0) > abs(z1 - z0); L = abs(x1 - x0) + abs(z1 - z0); base = min(x0, x1) if ax else min(z0, z1)
        loc = [(o[0] - base, o[1] - base, o[2], o[3], o[4]) for o in ops]; t = th / 2
        ca, cb = s.arch.chart(L, H), s.arch.chart(L, H)
        for p, q, c, d in cells(L, 0, H, loc):
            f, g = (p / L, q / L, c / H, d / H), (q / L, p / L, c / H, d / H)
            if ax: s.arch.box(base + p, base + q, c, d, z0 - t, z0 + t, kind, color, s.y, dict(z1=(ca, *f), z0=(cb, *g)))
            else: s.arch.box(x0 - t, x0 + t, c, d, base + p, base + q, kind, color, s.y, dict(x1=(ca, *g), x0=(cb, *f)))
        walk = [(o[0], o[1]) for o in loc if o[4] == 'open']; x = 0
        for p, q in sorted(walk) + [(L, L)]:
            if p > x: s.walls.append((base + x, base + p, z0 - t, z0 + t) if ax else (x0 - t, x0 + t, base + x, base + p))
            x = q
        B = lambda p, q, c, d, w=0.045: s.g.box(p, q, c, d, z0 - w, z0 + w, '#23262a', 0.4) if ax else s.g.box(x0 - w, x0 + w, c, d, p, q, '#23262a', 0.4)
        for p, q, c, d, k in ops:
            if k == 'glass':
                s.glass.append([p, s.y + c, z0, q, s.y + d, z0] if ax else [x0, s.y + c, p, x0, s.y + d, q])
                for m in np.linspace(p, q, 1 + max(1, round((q - p) / s.pane))): B(max(p, m - .025), min(q, m + .025), c, d)
                B(p, q, c, c + 0.06); B(p, q, d - 0.05, d)
            elif k == 'open' and d < 2.6: w = th / 2 + .012; B(p - .05, p + .01, 0, d + .05, w); B(q - .01, q + .05, 0, d + .05, w); B(p, q, d - .01, d + .05, w)

    def door(s, k):
        f = s.f; ax = {'A': -9.0, 'B': 2.3, 'C': 10.9}
        if k in ax: return (ax[k], -11.0, 0.0)            # จุดกลางประตู + ทิศที่เดินเข้า
        return {'D': (-6.6, -17.6, -pi / 2), 'E': (6.6, -17.6, pi / 2), 'F': (-3.3, -23.5, pi), 'G': (3.3, -23.5, pi)}[k]

    def partitions(s):
        solid = lambda k: s.R[k]['type'] in ('council', 'exec', 'lounge')
        def ops(k, lo, hi):
            x, z, a = s.door(k); c = x if k in 'ABCFG' else z; o = [(c - .95, c + .95, 0, DH, 'open')]
            if not solid(k): o += [(max(lo, c - 3.4), c - 1.15, 0.0, DH, 'glass'), (c + 1.15, min(hi, c + 3.4), 0.0, DH, 'glass')]
            return [q for q in o if q[1] - q[0] > .5]
        f, bx = s.f, s.f['bx']; wood = lambda k: dict(kind=SLAT, color='#b18f6b') if solid(k) else {}
        if s.n: s.wall((-16.1, -11), (bx, -11), ops('A', -15.5, bx - .5), **wood('A')); s.wall((-16.1, -11), (-16.1, -9.3))
        else: s.wall((-16.1, -11), (-16.1, -9.3))
        s.wall((bx, -11), (6.6, -11), ops('B', bx + .5, 6.2), **wood('B')); s.wall((6.6, -11), (XR, -11), ops('C', 7.0, 14.6), **wood('C'))
        s.wall((bx, -11.08), (bx, f['bz'] if s.n else f['az'])); s.wall((6.6, -11.08), (6.6, f['bz']))
        for k, x in (('D', -6.6), ('E', 6.6)): s.wall((x, -23.5), (x, -14), ops(k, -22.8, -14.6), **wood(k))
        s.wall((XL, -14), (-6.6, -14)); s.wall((6.6, -14), (XR, -14)); s.wall((XL, -23.5), (-6.6, -23.5)); s.wall((6.6, -23.5), (XR, -23.5))
        s.wall((-6.6, -23.5), (0, -23.5), ops('F', -6.2, -.4), **wood('F')); s.wall((0, -23.5), (6.6, -23.5), ops('G', .4, 6.2), **wood('G')); s.wall((0, ZB), (0, -23.58))
        for x0, x1, z0, z1 in PIER[s.n]: s.arch.box(x0, x1, 0, H, z0, z1, PAINT, '#ecebe6', s.y); s.walls.append((x0, x1, z0, z1))
        # แกนลิฟต์
        L = [(x - .55, x + .55, 0, 2.2, 'open') for x in LIFTX]; s.wall((-4, -14), (4, -14), L, STONE, '#c9c4ba', 0.24)
        s.walls += [(x - .55, x + .55, -14.12, -13.88) for x in LIFTX]
        for x in (-4, 4): s.wall((x, -21), (x, -14.12))
        s.wall((-4, -21), (4, -21))

    def slabs(s):
        f, y = s.f, s.y; k = {'service': (TILE, '#c9c5bb'), 'lobby': (TILE, '#c4c0b6'), 'office': (VINYL, '#c2b7a4'), 'training': (VINYL, '#b9a589'), 'council': (CARPET, '#925b4c'), 'exec': (CARPET, '#938b7f'), 'lounge': (CARPET, '#9c8f7d'), 'meeting': (CARPET, '#808a97')}
        R = {'A': (f['ax0'], f['ax1'], -11, f['az']), 'B': (f['bx'], 6.6, -11, f['bz']), 'C': (6.6, XR, -11, f['bz']), 'D': (XL, -6.6, -23.5, -14), 'E': (6.6, XR, -23.5, -14), 'G': (0, XR, ZB, -23.5)}
        s.rect = {**R, 'F': (XL, 0, ZB, -23.5)}
        for q, r in R.items(): kd, c = k[s.R[q]['type']]; s.floor(r, kd, c)
        kd, c = k[s.R['F']['type']]; arc = [p for p in s.poly if p[0] <= -11.99 and p[1] <= -23.9]; s.floor((XL, 0, ZB, -23.5), kd, c, [(0, ZB), *arc, (XL, -23.5), (0, -23.5)])
        for r in ((XL, XR, -14, -11), (XL, f['ax0'], -11, -9.3), (-6.6, -4, -21, -14), (4, 6.6, -21, -14), (-6.6, 6.6, -23.5, -21)): s.floor(r, TILE, '#c4c0b6')
        # ฝ้าเป็นผืนเดียวตามแนวอาคาร
        xs, zs = [p[0] for p in s.poly], [p[1] for p in s.poly]; s.arch.poly.append((s.poly, (min(xs), max(xs), min(zs), max(zs)), s.y + H, CEIL, lin('#e6e6e2'), -1))
        # โคมฝ้า
        lamp = lambda x, z, w, d: s.led.sheet((x - w / 2, H - .012, z - d / 2), (w, 0, 0), (0, 0, d), 1, 1, '#ffffff')
        core = lambda x, z: -4.2 < x < 4.2 and -21.2 < z < -13.8
        for x in np.arange(-18.4, 15, 2.4): lamp(x, -12.5, 1.2, .3)
        for z in (-15.4, -17.8, -20.2): lamp(-5.3, z, .3, 1.2); lamp(5.3, z, .3, 1.2)
        for x in (-5, -2.5, 0, 2.5, 5): lamp(x, -22.2, 1.2, .3)
        for q, (x0, x1, z0, z1) in s.rect.items():
            nx, nz = max(2, round((x1 - x0) / 2.7)), max(2, round((z1 - z0) / 2.7))
            for i in range(nx):
                for j in range(nz):
                    x, z = x0 + (i + .5) * (x1 - x0) / nx, z0 + (j + .5) * (z1 - z0) / nz
                    if q == 'F' and math.hypot(min(0, x + 12), min(0, z + 24)) > 6.8: continue
                    lamp(x, z, .6, .6)

    def floor(s, r, kind, color, poly=None):
        x0, x1, z0, z1 = r; s.arch.poly.append((poly or [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r, s.y + 0.02, kind, lin(color), 1))

    # ── ลิฟต์ ห้องน้ำ ป้ายชั้น ──
    def core(s):
        g = s.g
        for i, x in enumerate(LIFTX):
            st, z0, z1 = '#a9adb1', -14.13, -16.1
            g.sheet((x - 1, 0, z1), (2, 0, 0), (0, 2.4, 0), 6, 6, st, .5); g.sheet((x - 1, 0, z0), (0, 0, z1 - z0), (0, 2.4, 0), 6, 6, st, .5); g.sheet((x + 1, 0, z1), (0, 0, z0 - z1), (0, 2.4, 0), 6, 6, st, .5)
            g.sheet((x - 1, .025, z0), (2, 0, 0), (0, 0, z1 - z0), 6, 6, '#6b655c', .3); g.sheet((x - 1, 2.4, z1), (2, 0, 0), (0, 0, z0 - z1), 4, 4, '#dddddd')
            for a, b in ((x - 1, x - .55), (x + .55, x + 1)): g.box(a, b, 0, 2.4, z0 - .03, z0, st, .5)
            g.box(x - .55, x + .55, 2.2, 2.4, z0 - .03, z0, st, .5); s.led.sheet((x - .5, 2.385, z1 + .5), (1, 0, 0), (0, 0, 1), 1, 1, '#ffffff')
            g.rod((x - .85, .95, z1 + .06), (x + .85, .95, z1 + .06), .018, fu.STEEL, 8, .6)
            for a, b, c, d in ((x - .62, x - .55, 0, 2.27), (x + .55, x + .62, 0, 2.27), (x - .62, x + .62, 2.2, 2.27)): g.box(a, b, c, d, -13.9, -13.84, fu.STEEL, .6)
            g.box(x + .72, x + .82, 1.05, 1.3, -13.885, -13.865, '#3a3d42', .5, .004);
            s.sign('liftnum', x, 2.42, -13.84, 0, .5, .2, text=str(s.n + 1))
        s.sign('level', 0, 1.62, -13.86, 0, 1.1, 1.3, text=str(s.n + 1), sub=PLAN['floors'][s.n]['theme'])
        s.sign('directory', 3.1, 1.6, -13.86, 0, 1.5, 1.75); s.sign('directory', -3.1, 1.6, -13.86, 0, 1.5, 1.75)
        # ประตูทึบด้านข้าง
        for x, sd, tx in ((-4.09, -1, 'ห้องน้ำ'), (4.09, 1, 'บันไดหนีไฟ')):
            z = -18.6; g.box(x - .02, x + .02, 0, 2.15, z - .5, z + .5, '#8b6a4a' if sd < 0 else '#b9bdc0', .3, .01); g.box(x - .03, x + .03, 0, 2.2, z - .56, z - .5, '#23262a', .3); g.box(x - .03, x + .03, 0, 2.2, z + .5, z + .56, '#23262a', .3); g.box(x - .03, x + .03, 2.15, 2.2, z - .56, z + .56, '#23262a', .3)
            g.rod((x + sd * .06, 1.0, z + .32), (x + sd * .06, 1.0, z + .44), .012, fu.STEEL, 6, .6); s.sign('small', x + sd * .03, 2.42, z, sd * pi / 2, 1.0, .26, text=tx)

    def corridor(s):
        g, at = s.g, s.g.at
        with at(-18.6, 0, -9.9, 0): fu.plant(g, 1.5)
        with at(-17.9, 0, -13.6, 0): fu.bench(g, 3)
        for x, z in ((-6.1, -14.4), (6.1, -14.4), (14.75, -13.5), (-6.15, -23.05), (6.15, -23.05)):
            with at(x, 0, z): fu.plant(g, 1.25)
        with at(5.0, 0, -20.7): fu.water(g)
        with at(-5.1, 0, -20.75): fu.bench(g, 2)
        for x, a in ((8.3, 0), (-8.2, 0)):
            with at(x + 3.6 if x > 0 else x - 3.6, 0, -13.58, a): fu.bench(g, 4)
        for x in (-7.4, 7.4):
            with at(x, 0, -13.8): fu.extinguisher(g)
        s.sign('board', 13.9, 1.55, -13.9, 0, 1.6, 1.05, text=['ประกาศเทศบาล', 'แผนพัฒนาท้องถิ่น', 'วาระการประชุม', 'ข่าวผู้บริหาร'][s.n]); s.sign('board', -14.2, 1.55, -13.9, 0, 1.6, 1.05, text=['แยกขยะก่อนทิ้ง', 'ความปลอดภัยในงานก่อสร้าง', 'การมีส่วนร่วมของประชาชน', 'วิสัยทัศน์'][s.n])
        with at(-10.2 if s.n else 100, 0, -13.2, 2.8): fu.person(g, 'walk', 11 + s.n, 'civil')
        if s.n < 3:
            with at(9.2, 0, -12.3, -1.4): fu.person(g, 'walk', 23 + s.n, 'civil')

    # ── ห้อง ──
    def room(s, k):
        info = s.R[k]; x0, x1, z0, z1 = s.rect[k]; dx, dz, a = s.door(k); pad = 0.1
        if a == 0: O, W, D, du = (x0, dz), x1 - x0, z1 - dz, dx - x0
        elif a == pi: O, W, D, du = (x1, dz), x1 - x0, dz - z0, x1 - dx
        elif a < 0: O, W, D, du = (dx, z0), z1 - z0, dx - x0, dz - z0
        else: O, W, D, du = (dx, z1), z1 - z0, x1 - dx, z1 - dz
        R = lambda u, v: (O[0] + math.cos(a) * u + math.sin(a) * v, O[1] - math.sin(a) * u + math.cos(a) * v)
        ctx = dict(W=W, D=D, du=du, ac=info['accent'], k=k, loc=R, a=a)
        stop, look = getattr(s, 't_' + info['type'])(ctx, O, a)
        sx, sz = R(*stop); lx, lz = R(*look[:2]); ox, oz = R(du, -1.3)
        s.rooms[k] = dict(name=info['name'], text=info['text'], accent=info['accent'], type=info['type'], rect=[round(q, 2) for q in (x0, x1, z0, z1)], stop=[round(sx, 2), round(sz, 2)], look=[round(lx, 2), round(s.y + (look[2] if len(look) > 2 else 1.25), 2), round(lz, 2)], door=[round(ox, 2), round(oz, 2)], gate=None if info['type'] == 'lobby' else [round(dx, 3), round(dz, 3), round(a, 4)])
        if info['type'] != 'lobby':
            b = R(du, -0.1); s.sign('door', b[0], 2.84, b[1], a + pi, 3.4, .4, text=info['name'], color=info['accent'])

    def put(s, c, O, a, u, v, r=0): x, z = c['loc'](u, v); return s.g.at(x, 0, z, a + r)
    def lsign(s, kind, c, a, u, v, y, r, w, h, **kw): x, z = c['loc'](u, v); s.sign(kind, x, y, z, a + r, w, h, **kw)

    def t_service(s, c, O, a):
        W, D, du, g, ac = c['W'], c['D'], c['du'], s.g, c['ac']; v = min(D * .56, 6.0); right = du < W / 2; m = int((W - 1.7) / 1.55); m = min(m, 5); u0 = (W - .35 - m * 1.55) if not right else .35
        for i in range(m):
            u = u0 + (i + .5) * 1.55
            with s.put(c, O, a, u, v): fu.counter(g, 1.5, ac, staff=i % 3 != 2, seed=ord(c['k']) * 5 + i + s.n * 31)
            s.lsign('counter', c, a, u, v - .3, 2.2, pi, .62, .3, text=str(i + 1), color=ac)
        cu = u0 + m * 1.55 / 2; x0, x1 = u0, u0 + m * 1.55
        p, q = c['loc'](x0, v - .27), c['loc'](x1, v - .27)  # คานป้ายเหนือเคาน์เตอร์
        with s.put(c, O, a, cu, v - .24): g.box(-m * .775, m * .775, 2.02, 2.4, -.045, .045, ac, .25); [g.rod((e * m * .7, 2.4, 0), (e * m * .7, H, 0), .012, fu.STEEL, 6, .5) for e in (-1, 1)]
        rows = max(1, int((v - 3.0) / 1.15)); sides = [q for q in ((.4, du - 1.15), (du + 1.15, W - .4)) if q[1] - q[0] > 1.3]
        for j in range(rows):
            for p, q in sides:
                n = min(4, int((q - p) / .57))
                with s.put(c, O, a, (p + q) / 2, 1.35 + j * 1.15): fu.bench(g, n)
                if (j + s.n + ord(c['k'])) % 2 == 0:
                    with s.put(c, O, a, (p + q) / 2 + .28 * (1 if n % 2 == 0 else 0), 1.35 + j * 1.15): fu.person(g, 'sit', 50 + j + ord(c['k']) + s.n, 'civil')
        with s.put(c, O, a, du + (1.35 if W - du > du else -1.35), .42): fu.kiosk(g, ac)
        n = int((W - 1) / .95)
        for i in range(n):
            if D - v > 2.6:
                with s.put(c, O, a, .5 + .95 * i + .3, D - .35, pi): fu.cabinet(g, 1.0)
        if D - v > 4.4:
            for i in range(int((W - 2) / 1.9)):
                with s.put(c, O, a, 1.6 + 1.9 * i, D - 2.1, pi): fu.desk(g, ac)
                if i % 2 == 0:
                    with s.put(c, O, a, 1.6 + 1.9 * i, D - 2.75, 0): fu.person(g, 'sit', 80 + i + s.n)
        with s.put(c, O, a, W - .45 if right else .45, D - .9): fu.plant(g, 1.2)
        wu, wr = (W - .1, -pi / 2) if right else (.1, pi / 2)
        with s.put(c, O, a, wu, 2.4, wr): fu.tv(g, 1.5, .86, 1.5)
        s.lsign('board', c, a, .1 if right else W - .1, 2.6, 1.6, pi / 2 if right else -pi / 2, 1.6, 1.05, text=['เอกสารที่ต้องเตรียม', 'ช่องทางชำระเงิน', 'สิทธิสวัสดิการ', 'ขั้นตอนร้องเรียน'][(ord(c['k']) - 66) % 4])
        s.lsign('screen', c, a, wu + (-.058 if right else .058), 2.4, 1.93, wr, 1.46, .82, text=c['k'], color=ac)
        return (du, .95), (cu, v, 1.35)

    def t_office(s, c, O, a):
        W, D, du, g, ac = c['W'], c['D'], c['du'], s.g, c['ac']; arc = c['k'] == 'F'; nu = max(1, int((W - 1.2 - (4.5 if arc else 0)) / 4.1)); nv = max(1, int((D - 2.6) / 3.7)); us = (W - (4.0 if arc else 0)) / nu; vs = (D - 2.0) / nv; p = 0
        for i in range(nu):
            for j in range(nv):
                u, v = us * (i + .5), 2.1 + vs * (j + .5) - .1
                with s.put(c, O, a, u, v, 0 if us > 3.7 else pi / 2):
                    fu.cluster(g, ac); p += 1
                    for sx, sz, r in ((-.77, 1.12, pi), (.77, -1.12, 0)):
                        if (p + int(sx > 0)) % 3:
                            with g.at(sx, 0, sz, r): fu.person(g, 'sit', p * 7 + int(sx * 3) + s.n * 13 + ord(c['k']))
        for u, r in ((.32, pi / 2), (W - .32, -pi / 2)):
            for v in np.arange(1.0, D - (3.2 if arc and u > 5 else 1.4), .92):
                if abs(v - D / 2) < 1.0: continue
                with s.put(c, O, a, u, v, r): fu.cabinet(g) if int(v * 2) % 3 else fu.shelf(g, .9)
        far = W - du > du; fd = du + (2.3 if far else -2.3)
        with s.put(c, O, a, fd, 1.5, 0): fu.desk(g, ac)
        with s.put(c, O, a, fd, .85, 0): fu.guest_chair(g, ac)
        with s.put(c, O, a, fd, 2.1, pi): fu.person(g, 'sit', 90 + ord(c['k']) + s.n)
        with s.put(c, O, a, du + (-1.4 if far else 1.4), .5): fu.plant(g, 1.3)
        s.lsign('board', c, a, .1, D / 2, 1.6, pi / 2, 1.5, 1.0, text='แผนงานประจำเดือน'); s.lsign('clock', c, a, W - .1, D / 2, 2.3, -pi / 2, .4, .4)
        return (du, 1.35), (W / 2 - (2 if arc else 0), D * .62, 1.0)

    def t_meeting(s, c, O, a):
        W, D, du, g = c['W'], c['D'], c['du'], s.g; w = W - (5 if c['k'] == 'F' else 0); L = min(w - 4.4, 9.5); n = int(L / .85); cu = w / 2 + .1
        if W > D * 1.2:
            with s.put(c, O, a, cu, D / 2 + .5): fu.meeting_table(g, L, 1.5, n)
            with s.put(c, O, a, .1, D / 2 + .5, pi / 2): fu.tv(g, 2.4, 1.35, 1.05)
            s.lsign('screen', c, a, .158, D / 2 + .5, 1.725, pi / 2, 2.36, 1.31, text='M', color=c['ac'])
        else:
            L = min(D - 4, 7); n = int(L / .85)
            with s.put(c, O, a, W / 2, D / 2 + .5, pi / 2): fu.meeting_table(g, L, 1.5, n)
            with s.put(c, O, a, W / 2, D - .1, pi): fu.tv(g, 2.4, 1.35, 1.05)
            s.lsign('screen', c, a, W / 2, D - .158, 1.725, pi, 2.36, 1.31, text='M', color=c['ac'])
        for u, v in ((.6, .6), (.6, D - .6), (w - .4, D - .7)):
            with s.put(c, O, a, u, v): fu.plant(g, 1.3)
        with s.put(c, O, a, w - 1.2, .4, 0): fu.cabinet(g, .9, 1.6)
        with s.put(c, O, a, 1.4, 1.3, .4): fu.lectern(g)
        with s.put(c, O, a, .55, 1.6, pi / 2): fu.flag(g)
        return (du, .9), (cu, D * .6, .9)

    def t_council(s, c, O, a):
        W, D, du, g = c['W'], c['D'], c['du'], s.g; m = W / 2; V = lambda v: v
        x, z = c['loc'](m, D - 1.7)
        with s.put(c, O, a, m, D - 1.75, pi):  # เวทีประธานสภา
            g.box(-3.4, 3.4, 0, .18, -1.2, 1.5, '#6b3a30', 0, .01); g.box(-3.1, 3.1, .18, .36, -1.2, 1.1, '#6b3a30', 0, .01)
            g.box(-2.6, 2.6, .36, 1.18, .62, .68, fu.WOOD, .4, .012); g.box(-2.7, 2.7, 1.16, 1.21, .2, .76, fu.WOOD2, .5, .012)
            for i in range(5): g.box(-2.5 + i * 1.02, -1.58 + i * 1.02, .46, 1.08, .68, .7, fu.WOOD2, .4, .01)
            for q in (-1.4, 0, 1.4):
                with g.at(q, .36, -.25, 0, s=1.18 if q == 0 else 1.05): fu.task_chair(g, '#3a2a22')
                with g.at(q + .25, 1.21, .45, 0): fu.mic(g, 0, 0); g.box(-.55, -.25, 0, .012, -.12, .1, '#f2f0ea', 0, .002)
            g.block(-3.4, 3.4, -1.3, 1.5)
        for q in (-1, 1):
            with s.put(c, O, a, m + q * 2.95, D - 1.0, pi): fu.flag(g, 'thai' if q > 0 else '#c4744c')
        with s.put(c, O, a, m - 4.5, D - 2.4, pi): fu.lectern(g)
        for r in range(4):  # ที่นั่งสมาชิก โค้งรับเวที
            for q in (-1, 1):
                for i in range(4):
                    e = q * (1.0 + i * 1.08); v = D - 5.0 - r * 1.5 + abs(e) * .22
                    with s.put(c, O, a, m + e, v, -q * .13):
                        g.box(-.52, .52, .7, .74, -.05, .42, fu.WOOD, .45, .01); g.box(-.52, .52, .12, .7, .36, .4, fu.WOOD, .35); g.box(-.52, -.49, 0, .7, -.02, .4, fu.WOOD2, .3); g.box(.49, .52, 0, .7, -.02, .4, fu.WOOD2, .3)
                        with g.at(0, .74, .1): fu.mic(g, .2, .1); g.box(-.3, 0, 0, .012, -.08, .14, '#f2f0ea', 0, .002)
                        with g.at(0, 0, -.42): fu.task_chair(g, '#5e2f27')
                        g.block(-.52, .52, -.7, .42)
        for q in (-1, 1):
            for i in range(2):
                with s.put(c, O, a, m + q * 4.9 - 0, 1.0 + i * .95, 0): fu.bench(g, 4, '#5e2f27')
            with s.put(c, O, a, m + q * (W / 2 - .1), D * .62, -q * pi / 2): fu.tv(g, 2.2, 1.24, 1.45)
            s.lsign('screen', c, a, m + q * (W / 2 - .158), D * .62, 2.07, -q * pi / 2, 2.16, 1.2, text='S', color=c['ac'])
        return (du, 1.3), (m, D - 2.2, 1.3)

    def t_exec(s, c, O, a):
        W, D, du, g = c['W'], c['D'], c['du'], s.g; side = 1 if du < W / 2 or c['k'] == 'C' else -1; m = W / 2 + side * .9
        with s.put(c, O, a, m, D - 2.4, 0):
            g.box(-1.15, 1.15, .74, .79, -.5, .5, fu.WOOD2, .55, .012); g.box(-1.05, 1.05, .05, .74, -.42, -.38, fu.WOOD, .4, .01); g.box(-1.05, -.6, 0, .74, -.4, .45, fu.WOOD2, .4, .01); g.box(.6, 1.05, 0, .74, -.4, .45, fu.WOOD2, .4, .01); g.block(-1.15, 1.15, -.5, .5)
            with g.at(.4, 0, 0): fu.monitor(g, 0, -.05, .79)
            with g.at(-.1, .04, 0): fu.clutter(g)
            g.box(-.95, -.5, .79, .8, -.3, .02, '#5e2f27', .2, .002)
            with g.at(0, 0, 1.0, pi, s=1.12): fu.task_chair(g, '#2a211c'); g.block(-.3, .3, -.3, .3)
            for q in (-1, 1):
                with g.at(q * .6, 0, -1.05, 0): fu.guest_chair(g, '#6b5a48'); g.block(-.25, .25, -.25, .25)
        for q, col in ((-1, 'thai'), (1, '#c4744c')):
            with s.put(c, O, a, m + q * 1.9, D - .55, pi): fu.flag(g, col)
        with s.put(c, O, a, m, D - .32, pi): g.box(-1.1, 1.1, 0, .72, -.2, .2, fu.WOOD, .35, .01); g.block(-1.1, 1.1, -.2, .2)
        bu = W - .28 if side > 0 else .28
        for i in range(3):
            with s.put(c, O, a, bu, D - 2.0 - i * 1.22, -side * pi / 2): fu.shelf(g, 1.2, 2.1, fu.WOOD2)
        su = 1.0 if side > 0 else W - 1.0; sv = min(D * .48, 4.6)
        with s.put(c, O, a, su + side * 1.35, sv): g.box(-1.9, 1.9, .022, .034, -1.75, 1.75, '#8d8069', 0, .004); g.box(-1.75, 1.75, .034, .037, -1.6, 1.6, '#a59a84', 0, .001); fu.coffee_table(g, .62, 1.2)
        with s.put(c, O, a, su - side * .28, sv, side * pi / 2): fu.sofa(g, 3, '#5f554a')
        for q in (-1, 1):
            with s.put(c, O, a, su + side * 1.35, sv + q * 1.5, 0 if q < 0 else pi): fu.sofa(g, 1, '#7a5b45')
        for u, v in ((.5, D - .6), (W - .5, .6)):
            with s.put(c, O, a, u if side > 0 else W - u, v): fu.plant(g, 1.4, '#3a3d42')
        s.lsign('art', c, a, .1 if side > 0 else W - .1, sv, 1.75, side * pi / 2, 1.9, 1.05, text='1', color=c['ac'])
        return (du, 1.1), (m, D - 2.4, .9)

    def t_lounge(s, c, O, a):
        W, D, du, g = c['W'], c['D'], c['du'], s.g
        for i, u in enumerate((W * .27, W * .73)):
            with s.put(c, O, a, u, D * .56):
                g.box(-2.2, 2.2, .022, .036, -2.0, 2.0, '#8d8069', 0, .004); g.box(-2.05, 2.05, .036, .039, -1.85, 1.85, '#a59a84' if i else '#97806a', 0, .001); fu.coffee_table(g, 1.4, .75)
                with g.at(0, 0, 1.45, pi): fu.sofa(g, 3, '#5f554a')
                with g.at(0, 0, -1.45, 0): fu.sofa(g, 2, '#5f554a')
                for q in (-1, 1):
                    with g.at(q * 1.6, 0, 0, -q * pi / 2): fu.sofa(g, 1, '#a0684a')
        for u, v in ((.5, D - .5), (W - .5, D - .5), (W / 2, D - .5), (.5, .5), (W - .5, .5)):
            with s.put(c, O, a, u, v): fu.plant(g, 1.55, '#3a3d42')
        for u, r in ((.28, pi / 2), (W - .28, -pi / 2)):
            with s.put(c, O, a, u, D * .56, r): g.box(-1.3, 1.3, 0, .8, -.2, .2, fu.WOOD2, .4, .01); g.block(-1.3, 1.3, -.2, .2)
            with s.put(c, O, a, u, D * .56 - .8, r):
                with g.at(0, .8, 0): fu.vase(g)
        s.lsign('art', c, a, W - .1, D * .56, 1.85, -pi / 2, 2.1, 1.15, text='2', color=c['ac'])
        return (du, 1.3), (W / 2, D * .62, .9)

    def t_training(s, c, O, a):
        W, D, du, g, ac = c['W'], c['D'], c['du'], s.g, c['ac']; w = 13.5
        with s.put(c, O, a, .1, D / 2 + .3, pi / 2): fu.tv(g, 3.0, 1.7, .95)
        s.lsign('screen', c, a, .158, D / 2 + .3, 1.8, pi / 2, 2.95, 1.65, text='T', color=ac)
        with s.put(c, O, a, 1.3, D / 2 + 2.6, pi / 2): fu.lectern(g)
        with s.put(c, O, a, .8, D / 2 + 2.55, pi / 2): fu.person(g, 'stand', 77)
        for i in range(5):
            for j in range(3):
                u, v = 4.2 + i * 1.75, 2.35 + j * 2.0
                with s.put(c, O, a, u, v, pi / 2):
                    g.box(-.8, .8, .72, .75, -.3, .25, fu.WOOD, .4, .01); g.box(-.78, -.75, 0, .72, -.25, .2, fu.WHITE, .2); g.box(.75, .78, 0, .72, -.25, .2, fu.WHITE, .2); g.box(-.75, .75, .3, .7, -.27, -.25, fu.WHITE, .2); g.block(-.8, .8, -.3, .25)
                    for q in (-.4, .4):
                        with g.at(q, 0, .62, pi): fu.guest_chair(g, ac); g.block(-.24, .24, -.24, .24)
                        g.box(q - .14, q + .14, .75, .765, -.1, .1, '#f2f0ea', 0, .002)
                    if (i + j) % 2:
                        with g.at(.4, 0, .6, pi): fu.person(g, 'sit', 60 + i * 3 + j, 'civil')
        with s.put(c, O, a, W - 7.2, D - .6): fu.plant(g, 1.3)
        return (du, .85), (3.4, D * .55, 1.3)

    def t_lobby(s, c, O, a):
        g, at = s.g, s.g.at; X = -7.5
        # ฉากหลังไม้ระแนง + เคาน์เตอร์โค้ง
        s.arch.box(X - 2.9, X + 2.9, 0, 2.75, -10.35, -10.15, SLAT, '#b18f6b', s.y); s.walls.append((X - 2.9, X + 2.9, -10.35, -10.15))
        s.sign('welcome', X, 2.2, -10.13, 0, 4.2, .92)
        n = 14
        for i in range(n):
            t0, t1 = -1.0 + 2.0 * i / n, -1.0 + 2.0 * (i + 1) / n; tm = (t0 + t1) / 2; r = 2.35; w = r * (t1 - t0) / 2 - .002
            with at(X + r * math.sin(tm), 0, -9.65 + r * math.cos(tm) * .62 + .25, tm * .72):
                g.box(-w, w, 0, .1, -.1, .06, fu.BLACK); g.box(-w, w, .1, 1.0, -.1, .1, fu.WOOD if i % 7 else '#c4744c', .35, .003); g.box(-w - .004, w + .004, 1.0, 1.05, -.16, .2, fu.WHITE, .6, .008); g.box(-w - .004, w + .004, .7, .74, -.6, -.1, fu.WHITE, .4, .004); g.block(-w, w, -.6, .2)
        for q, sd in ((-.75, 3), (.75, 8)):
            with at(X + q, 0, -8.95, 0): fu.person(g, 'stand', sd)
        with at(X, .3, -8.62, 0, s=1): fu.monitor(g, -1.35, .02, .75)
        with at(X + 1.75, 1.05, -8.35, 0): fu.vase(g)
        # เจ้าหน้าที่ยืนไหว้ต้อนรับสองข้างประตู
        with at(X - 1.75, 0, -5.1, .5): fu.person(g, 'wai', 4)
        with at(X + 1.75, 0, -5.1, -.5): fu.person(g, 'wai', 1)
        for j in range(2):
            with at(-13.6, 0, -6.2 - j * 1.5, 0): fu.bench(g, 4)
        with at(-14.0, 0, -6.2, 0): fu.person(g, 'sit', 31, 'civil')
        with at(-3.4, 0, -6.6, -pi / 2): fu.kiosk(g, c['ac'])
        with at(-2.5, 0, -8.6, -pi / 2): fu.shelf(g, 1.4, 1.5, fu.WOOD, 4)
        for x, z in ((-15.1, -3.9), (-2.6, -3.9), (-11.4, -4.0), (-3.75, -4.0), (-15.1, -10.4), (-2.6, -10.4)):
            with at(x, 0, z): fu.plant(g, 1.6 if z > -5 else 1.35)
        for x in (-12.0, -3.4):
            s.arch.box(x - .25, x + .25, 0, H, -8.05, -7.55, STONE, '#c9c4ba', s.y); s.walls.append((x - .25, x + .25, -8.05, -7.55))
        with at(-15.6, 0, -7.0, pi / 2): fu.tv(g, 1.7, .97, 1.4)
        s.sign('screen', -15.542, 1.885, -7.0, pi / 2, 1.66, .93, text='L', color=c['ac'])
        g.box(X - 1.5, X + 1.5, .022, .036, -5.0, -3.6, '#4a4d52', 0, .004)
        return (-7.5 + 15.7, 11 - 5.6 - .0), (-7.5 + 15.7, 1.6, 1.5)

    # ── ตารางทางเดิน ──
    def nav(s, res=0.2, clear=0.24):
        from matplotlib.path import Path
        X0, Z0 = -20.2, -32.2; nx, nz = int(36 / res), int(36 / res); gx, gz = np.meshgrid(X0 + (np.arange(nx) + .5) * res, Z0 + (np.arange(nz) + .5) * res); P = np.stack([gx.ravel(), gz.ravel()], 1)
        def dist(poly, pts):  # ระยะถึงรูปหลายเหลี่ยมนูน (0 ถ้าอยู่ใน)
            q = np.array(poly); d = np.full(len(pts), 9e9)
            for a, b in zip(q, np.roll(q, -1, 0)): e = b - a; t = np.clip(((pts - a) @ e) / max(e @ e, 1e-9), 0, 1); d = np.minimum(d, np.linalg.norm(pts - a - t[:, None] * e, axis=1))
            d[Path(q).contains_points(pts)] = 0; return d
        ok = Path(s.poly).contains_points(P); per = np.array(s.poly); d = np.full(len(P), 9e9)
        for a, b in zip(per, np.roll(per, -1, 0)): e = b - a; t = np.clip(((P - a) @ e) / max(e @ e, 1e-9), 0, 1); d = np.minimum(d, np.linalg.norm(P - a - t[:, None] * e, axis=1))
        ok &= d > clear
        for x0, x1, z0, z1 in s.walls: ok &= dist([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], P) > clear
        for b in s.g.blocks: ok &= dist(b, P) > clear * .75
        if s.core_box: ok &= ~((abs(P[:, 0]) < 4) & (P[:, 1] < -14) & (P[:, 1] > -21))
        ok = ok.reshape(nz, nx)
        from scipy import ndimage as nd  # เหลือเฉพาะพื้นที่ที่เดินถึงกันจากหน้าลิฟต์
        lab, _ = nd.label(ok); home = lab[int((s.home[1] - Z0) / res), int((s.home[0] - X0) / res)]; ok = lab == home; s.ok = ok; s.lab = (X0, Z0, res)
        for k, r in s.rooms.items():
            i, j = int((r['stop'][1] - Z0) / res), int((r['stop'][0] - X0) / res); r['reach'] = bool(ok[max(0, i - 3):i + 4, max(0, j - 3):j + 4].any())
        return dict(x0=X0, z0=Z0, res=res, nx=nx, nz=nz, bits=base64.b64encode(np.packbits(ok.ravel()).tobytes()).decode())

# ── แผ่นแสง: จัดสี่เหลี่ยมทุกหน้าลงผืนเดียว ──
def pack(sizes, S, pad=3):
    order = sorted(range(len(sizes)), key=lambda i: -min(sizes[i])); lo, hi = 2.0, 80.0; best = None
    def run(d):
        x = y = row = 0; out = [None] * len(sizes)
        for i in order:
            w, h = (max(2, math.ceil(q * d)) + 2 * pad for q in sizes[i]); r = h > w
            if r: w, h = h, w
            if w > S: return None
            if x + w > S: x, y, row = 0, y + row, 0
            if y + h > S: return None
            out[i] = (x + pad, y + pad, w - 2 * pad, h - 2 * pad, r); x += w; row = max(row, h)
        return out
    for _ in range(22):
        m = (lo + hi) / 2; o = run(m)
        if o: best, lo = o, m
        else: hi = m
    return best, lo

def arch_arrays(ar, S):
    sizes = list(ar.charts)
    for p in ar.poly: sizes.append((p[1][1] - p[1][0], p[1][3] - p[1][2]))
    slot, dens = pack(sizes, S); V, N, U, C, K, F = [], [], [], [], [], []; n = 0; np_ = len(sizes) - len(ar.poly)
    def uv(sl, a, b): x, y, w, h, r = sl; a, b = (b, a) if r else (a, b); return ((x + .5 + a * (w - 1)) / S, (y + .5 + b * (h - 1)) / S)
    for q in ar.q:
        o, u, v = q[:3]; ch = q[5]; nm = np.cross(u, v); nm = nm / np.linalg.norm(nm)
        for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)): V.append(o + u * a + v * b); N.append(nm); U.append(uv(slot[ch[0]], ch[1] + a * (ch[2] - ch[1]), ch[3] + b * (ch[4] - ch[3])) if ch else (0, 0)); C.append(q[4]); K.append(q[3])
        F += [[n, n + 1, n + 2], [n, n + 2, n + 3]]; n += 4
    for vs, us, nm, kind, col, ch in ar.free:
        for p, w in zip(vs, us): V.append(p); N.append(nm); U.append(uv(slot[ch], *w)); C.append(col); K.append(kind)
        a, b, c, d = (np.array(p, float) for p in vs); up = np.cross(b - a, c - a) + np.cross(c - a, d - a); F += [[n, n + 1, n + 2], [n, n + 2, n + 3]] if up @ np.array(nm) > 0 else [[n, n + 2, n + 1], [n, n + 3, n + 2]]; n += 4
    floorF = []
    from mathutils.geometry import tessellate_polygon; from mathutils import Vector
    for i, (poly, (x0, x1, z0, z1), y, kind, col, up) in enumerate(ar.poly):
        for x, z in poly: V.append((x, y, z)); N.append((0, up, 0)); U.append(uv(slot[np_ + i], (x - x0) / (x1 - x0), (z - z0) / (z1 - z0))); C.append(col); K.append(kind)
        for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in poly]]):
            a, b, c = (np.array(poly[k]) for k in t); cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); t = list(t) if (cr < 0) == (up > 0) else list(t)[::-1]; (floorF if up > 0 else F).append([n + k for k in t])
        n += len(poly)
    print(f'  แผ่นแสง {S}px ความละเอียด {dens:.1f} จุด/ม. หน้า {len(sizes)}'); return np.array(V), np.array(N, float), np.array(U), np.array(C), np.array(K), np.array(F), np.array(floorF), slot

def main():
    todo = [A.floor - 1] if A.floor else range(4)
    for n in todo:
        fl = floor1.make(globals())() if n == 0 else Floor(n); nav = fl.nav(); av = arch_arrays(fl.arch, A.size); fv = fl.g.arrays()
        print(f'ชั้น {n + 1}: เฟอร์นิเจอร์ {len(fv[0])} จุด {len(fv[4])} สามเหลี่ยม, ป้าย {len(fl.signs)}'); bad = [k for k, r in fl.rooms.items() if not r['reach']]
        if bad: print('  !! เดินเข้าไม่ถึง', bad)
        meta = dict(n=n + 1, y=LV[n], h=H, theme=PLAN['floors'][n]['theme'], rooms=fl.rooms, signs=fl.signs, glass=[[round(float(q), 3) for q in g] for g in fl.glass], nav=nav, lifts=fl.lifts, areas=fl.areas or [], poly=[[round(float(q), 2) for q in p] for p in fl.poly])
        if fl.doors: meta['doors'] = fl.doors
        if PLAN['floors'][n].get('real'): meta['real'] = True
        import bake; bake.run(A, n, fl, av, fv, meta, ROOT)
main()
