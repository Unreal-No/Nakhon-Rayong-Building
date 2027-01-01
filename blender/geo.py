"""เครื่องมือปั้นแบบเบา: ทุกชิ้นเก็บเป็นอาเรย์เดียว (จุด, ทิศผิว, สี, ความเงา, สามเหลี่ยม)
พิกัดแบบเว็บ: y ขึ้น, หน้าของเฟอร์นิเจอร์หัน +z"""
import math, contextlib
import numpy as np

def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)

def rot(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

# กล่องลบเหลี่ยม 24 จุด: ทิศผิวตั้งฉากหน้า จึงไล่เงาที่ขอบให้เอง
def _box_topo():
    sg = [(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; ix = {c: n for n, c in enumerate(sg)}
    P = np.array([[c[d] * (1 if d == a else 0.9) for d in range(3)] for c in sg for a in range(3)]); F = []
    def put(q):
        a, b, c = P[q[0]], P[q[1]], P[q[2]]
        if np.dot(np.cross(b - a, c - a), P[q].mean(0)) < 0: q = q[::-1]
        for t in range(1, len(q) - 1): F.append([q[0], q[t], q[t + 1]])
    for a in range(3):
        o = [d for d in range(3) if d != a]
        for s in (-1, 1):
            q = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                c = [0, 0, 0]; c[a] = s; c[o[0]] = u; c[o[1]] = v; q.append(ix[tuple(c)] * 3 + a)
            put(q)
    for a, b, c in ((0, 1, 2), (0, 2, 1), (1, 2, 0)):
        for sa in (-1, 1):
            for sb in (-1, 1):
                e = []
                for sc in (-1, 1):
                    k = [0, 0, 0]; k[a] = sa; k[b] = sb; k[c] = sc; e.append(ix[tuple(k)])
                put([e[0] * 3 + a, e[1] * 3 + a, e[1] * 3 + b, e[0] * 3 + b])
    for n in range(8): put([n * 3, n * 3 + 1, n * 3 + 2])
    return np.array(sg), np.array(F)
SG, BF = _box_topo()

class Geo:
    def __init__(self): self.V, self.N, self.C, self.G, self.F, self.n = [], [], [], [], [], 0; self.R, self.T = np.eye(3), np.zeros(3); self.blocks = []; self.models = []
    @contextlib.contextmanager
    def at(self, x=0, y=0, z=0, a=0, tilt=0, s=1):
        R, T = self.R, self.T; self.T = R @ np.array([x, y, z], float) + T; r = rot(a)
        if tilt: c, q = math.cos(tilt), math.sin(tilt); r = r @ np.array([[1, 0, 0], [0, c, -q], [0, q, c]])
        self.R = R @ r * s
        yield self
        self.R, self.T = R, T
    def add(self, v, n, f, color, gloss=0.0):
        v = np.asarray(v, float) @ self.R.T + self.T; n = np.asarray(n, float) @ self.R.T; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        self.V.append(v); self.N.append(n); self.F.append(np.asarray(f) + self.n); self.n += len(v)
        self.C.append(np.broadcast_to(lin(color) if isinstance(color, str) else np.asarray(color), (len(v), 3))); self.G.append(np.full(len(v), gloss))
    def box(self, x0, x1, y0, y1, z0, z1, color, gloss=0.0, b=0.006):
        c = np.array([x0 + x1, y0 + y1, z0 + z1]) / 2; h = np.abs(np.array([x1 - x0, y1 - y0, z1 - z0])) / 2; b = min(b, h.min() * 0.45)
        V = np.array([[s[d] * (h[d] - (0 if d == a else b)) for d in range(3)] for s in SG for a in range(3)]) + c
        N = np.array([[s[d] if d == a else 0 for d in range(3)] for s in SG for a in range(3)], float); self.add(V, N, BF, color, gloss)
    def lathe(self, prof, color, seg=14, sx=1, sz=1, gloss=0.0, cap=True):
        """prof = [(รัศมี, สูง), …] จากล่างขึ้นบน"""
        r = np.array(prof, float); A = np.arange(seg) / seg * 2 * math.pi; m = len(r)
        d = np.gradient(r, axis=0); nr, ny = d[:, 1], -d[:, 0]; V, N = [], []
        for i in range(m):
            V.append(np.stack([r[i, 0] * sx * np.cos(A), np.full(seg, r[i, 1]), r[i, 0] * sz * np.sin(A)], 1)); N.append(np.stack([nr[i] * np.cos(A) / sx, np.full(seg, ny[i]), nr[i] * np.sin(A) / sz], 1))
        F = []
        for i in range(m - 1):
            for j in range(seg):
                a, b, c, e = i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg; F += [[a, c, b], [b, c, e]]
        self.add(np.concatenate(V), np.concatenate(N), F, color, gloss)
        if cap:
            for i, s in ((0, -1), (m - 1, 1)):
                if r[i, 0] > 0.004:
                    f = [[0, j, j + 1] if s < 0 else [0, j + 1, j] for j in range(1, seg - 1)]; self.add(V[i], np.tile([0, s, 0], (seg, 1)), f, color, gloss)
    def cyl(self, x, z, y0, y1, r, color, seg=12, gloss=0.0, r2=None):
        with self.at(x, 0, z): self.lathe([(r, y0), (r if r2 is None else r2, y1)], color, seg, gloss=gloss)
    def rod(self, a, b, r, color, seg=8, gloss=0.0, r2=None):
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L
        h = np.array([1, 0, 0]) if abs(d[0]) < 0.9 else np.array([0, 0, 1]); u = np.cross(h, d); u /= np.linalg.norm(u); w = np.cross(u, d)
        R, T = self.R, self.T; self.T = R @ a + T; self.R = R @ np.stack([u, d, w], 1); r2 = r if r2 is None else r2
        self.lathe([(r * 0.5, -r * 0.6), (r * 0.9, -r * 0.25), (r, r * 0.2), (r2, L - r2 * 0.2), (r2 * 0.9, L + r2 * 0.25), (r2 * 0.5, L + r2 * 0.6)], color, seg, gloss=gloss); self.R, self.T = R, T
    def blob(self, x, y, z, sx, sy, sz, color, e=0.35, seg=14, ring=8, gloss=0.0):
        """ก้อนมน: e=1 ทรงไข่, e น้อย = หมอน/เบาะ"""
        p = lambda c, q: np.sign(c) * np.abs(c) ** q
        U = np.arange(seg) / seg * 2 * math.pi + 0.0001; W = np.linspace(-math.pi / 2, math.pi / 2, ring + 1); V, N = [], []
        for w in W:
            cw, sw = max(math.cos(w), 1e-4), math.sin(w); V.append(np.stack([p(np.cos(U), e) * cw ** e, np.full(seg, p(np.array(sw), e)), p(np.sin(U), e) * cw ** e], 1)); N.append(np.stack([p(np.cos(U), 2 - e) * cw ** (2 - e), np.full(seg, p(np.array(sw), 2 - e)), p(np.sin(U), 2 - e) * cw ** (2 - e)], 1))
        V, N = np.concatenate(V) * np.array([sx, sy, sz]) / 2 + np.array([x, y, z]), np.concatenate(N) / np.array([sx, sy, sz]); F = []
        for i in range(ring):
            for j in range(seg):
                a, b, c, d = i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg
                if i: F.append([a, c, b])
                if i < ring - 1: F.append([b, c, d])
        self.add(V, N, F, color, gloss)
    def sheet(self, o, u, v, nu, nv, color, gloss=0.0):
        """แผ่นแบ่งตาราง ใช้กับผิวใหญ่ที่เก็บแสงต่อจุด"""
        o, u, v = (np.array(q, float) for q in (o, u, v)); n = np.cross(u, v); V = [o + u * i / nu + v * j / nv for j in range(nv + 1) for i in range(nu + 1)]; F = []
        for j in range(nv):
            for i in range(nu): a = j * (nu + 1) + i; F += [[a, a + 1, a + nu + 2], [a, a + nu + 2, a + nu + 1]]
        self.add(V, np.tile(n, (len(V), 1)), F, color, gloss)
    def blade(self, base, a, L, w, up, color, n=5):
        """ใบไม้โค้งตกปลาย"""
        V, N = [], []; d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-math.sin(a), 0, math.cos(a)])
        for i in range(n + 1):
            t = i / n; c = np.array(base) + d * L * t * 0.75 + np.array([0, up * (1.6 * t - 1.25 * t * t), 0]); q = w * math.sin(math.pi * min(0.97, t * 0.85 + 0.12))
            V += [c - s * q, c + s * q]; N += [np.array([0, 1, 0]) + d * 0.3 - s * 0.3, np.array([0, 1, 0]) + d * 0.3 + s * 0.3]
        F = [f for i in range(n) for f in ([2 * i, 2 * i + 1, 2 * i + 2], [2 * i + 1, 2 * i + 3, 2 * i + 2])]; self.add(V, N, F, color, 0.25)
    def model(self, name, s=1.0):
        """วางคนหรือต้นไม้จาก assets/people.json (สร้างโดย people.py)"""
        k = float(np.linalg.norm(self.R[:, 0])); self.models.append(dict(m=name, p=[round(float(q), 3) for q in self.T], a=round(math.atan2(self.R[0, 2], self.R[2, 2]), 4), s=round(k * s, 3)))
    def block(self, x0, x1, z0, z1):
        """พื้นที่ที่คนเดินทับไม่ได้"""
        self.blocks.append([(self.R @ np.array([x, 0, z]) + self.T)[[0, 2]].tolist() for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))])
    def arrays(self):
        return np.concatenate(self.V), np.concatenate(self.N), np.concatenate(self.C), np.concatenate(self.G), np.concatenate(self.F)
