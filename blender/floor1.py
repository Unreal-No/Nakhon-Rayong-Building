"""ชั้น 1 ตามวิดีโอจริง (30 ธ.ค. 2569): โถงต้อนรับ โถงบริการ ทางเดิน โถงบันได
ระยะประมาณจากภาพวิดีโอ ส่วนที่วิดีโอไม่ได้ถ่าย (ลิฟต์ ห้องหลังเคาน์เตอร์ ห้องกองสวัสดิการ) เป็นแบบสมมุติ
ไม่ใส่ใบหน้าบุคคล ชื่อบุคคล และการจัดแสดงชั่วคราวหน้าฉากไม้"""
import math
import numpy as np
import furniture as fu
from geo import Geo, lin
pi = math.pi
OAK, LAM_L, GOLD, NAVY, FRAME, CHROME, GREY = '#c0a07a', '#d6b98f', '#b08c45', '#1e2b63', '#23262a', '#b7bbbf', '#6d7276'
XL0, XL1, XW, ZB1, ZBK, XC = -19.7, -15.7, -3.6, -20.6, -27.0, -6.9  # แนวผนังหลัก: ซ้ายสุด ผนังซ้ายโถง ผนังกระจกโถงบริการ ฉากไม้ ท้ายทางเดิน ผนังซ้ายทางเดิน


def put(g, V, N, F, color, gloss):
    """เพิ่มแผ่นโค้ง พลิกสามเหลี่ยมให้หันตามทิศผิว"""
    V, N, F = np.array(V, float), np.array(N, float), np.array(F); n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (n * N[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; g.add(V, N, F, color, gloss)


# ── เฟอร์นิเจอร์แบบที่เห็นในวิดีโอ ──
def beam_seat(g, n=4):
    """เก้าอี้เหล็กเจาะรูแบบแถว คานดำ ขาโครเมียม หันหน้า +z"""
    p = 0.56; w = n * p; g.box(-w / 2, w / 2, .31, .38, -.05, .02, '#1b1c1f', .4)
    for s in (-1, 1):
        x = s * (w / 2 - .06); g.rod((x, .33, -.02), (x, .05, .28), .022, CHROME, 8, .9, .016); g.rod((x, .33, -.02), (x, .05, -.3), .022, CHROME, 8, .9, .016)
        for z in (.3, -.32): g.cyl(x, z, 0, .035, .035, CHROME, 10, .8)
        e = s * (w / 2 + .01); g.rod((e, .4, -.2), (e, .62, -.16), .016, CHROME, 6, .9); g.rod((e, .62, -.16), (e, .62, .16), .018, CHROME, 6, .9); g.rod((e, .62, .16), (e, .42, .22), .016, CHROME, 6, .9)
    prof = [(.27, .40), (.24, .425), (.1, .41), (-.08, .40), (-.18, .43), (-.225, .52), (-.27, .68), (-.31, .84), (-.335, .86)]
    for i in range(n):
        x0, x1 = -w / 2 + i * p + .012, -w / 2 + (i + 1) * p - .012; V, N, F, C = [], [], [], []
        for j, (z, y) in enumerate(prof):
            a, b = prof[max(0, j - 1)], prof[min(len(prof) - 1, j + 1)]; d = np.array([a[0] - b[0], b[1] - a[1]]); nz, ny = d[1], d[0]
            for k in range(7): V.append((x0 + (x1 - x0) * k / 6, y, z)); N.append((0, ny, nz)); C.append(lin('#7c8184') * (1 if 0 < k < 6 else 1.7))
        m = len(prof)
        for j in range(m - 1):
            for k in range(6): q = j * 7 + k; F += [[q, q + 1, q + 8], [q, q + 8, q + 7]]
        put(g, V, N, F, np.array(C), .3)
    g.block(-w / 2, w / 2, -.36, .34)


def tub(g, color='#6f7577'):
    """เก้าอี้โอบหลังสีเทา ฐานลวดดำ หันหน้า +z"""
    A = np.linspace(pi * .02, -pi * 1.02, 15); V, N, F = [], [], []
    for a in A:
        c, s = math.cos(a), math.sin(a); top = .60 + .20 * max(0, -s) ** .8
        for r, y in ((.24, .45), (.285, .52), (.30, top - .03), (.285, top), (.265, top - .03), (.25, .52)): V.append((c * r, y, s * r * .95)); N.append((c * (1 if r >= .285 else -1), .25 if y >= top else 0, s * (1 if r >= .285 else -1)))
    for i in range(len(A) - 1):
        for j in range(5): q = i * 6 + j; F += [[q, q + 6, q + 7], [q, q + 7, q + 1]]
    put(g, V, N, F, color, .12); g.blob(0, .46, .02, .5, .1, .5, color, .5, 16, 6, .1)
    for s in (-1, 1):
        for z in (-1, 1): g.rod((s * .13, .42, z * .13), (s * .2, .02, z * .19), .009, '#141517', 6, .5)
    for i in range(12): a, b = i * pi / 6, (i + 1) * pi / 6; g.rod((.27 * math.cos(a), .012, .27 * math.sin(a)), (.27 * math.cos(b), .012, .27 * math.sin(b)), .009, '#141517', 5, .5)
    g.block(-.24, .24, -.24, .24)


def front(g, x0, x1, y0, y1, z, color, gloss=.25):
    """แผ่นหน้าหัน -z แบ่งตาราง ให้เก็บแสงได้เรียบ"""
    g.sheet((x1, y0, z), (x0 - x1, 0, 0), (0, y1 - y0, 0), 7, 4, color, gloss)


def pillar(g, x, z0, z1, h=1.36, w=.27):
    """แผงไม้มนหัวท้ายคั่นช่องเคาน์เตอร์"""
    g.box(x - w / 2, x + w / 2, .02, h, z0 + w / 2, z1, OAK, .3, .02); g.cyl(x, z0 + w / 2, .02, h, w / 2, OAK, 18, .3)


def booth_open(g, w, seed, staff=True):
    """ช่องบริการเตี้ยของสำนักคลัง: ประชาชน -z เจ้าหน้าที่ +z (เสาไม้วางแยก)"""
    a, b = -w / 2 + .13, w / 2 - .13
    front(g, a + .02, b - .02, .06, .73, -.14, '#e4e4e0'); g.box(a, b, .06, .74, -.12, -.08, '#dcdcd8', .25); g.box(a, b, 0, .06, -.1, .3, '#3a3d40'); g.box(a, b, .74, .78, -.36, .42, '#eeede9', .5, .012)
    g.box(a, b, .78, 1.12, .42, .45, '#b9bcbc', .3); fu.monitor(g, .2, .14, .78); fu.clutter(g, .78)
    with g.at(0, 0, .98, pi): fu.task_chair(g)
    if staff:
        with g.at(0, 0, .96, pi): fu.person(g, 'sit', seed)
    with g.at(0, 0, -.78): tub(g)
    g.block(-w / 2, w / 2, -.4, 1.3)


def booth_arch(g, w, seed, staff=True, chair=True):
    """ช่องบริการซุ้มไม้ของงานทะเบียน: ประชาชน -z"""
    a, b = -w / 2, w / 2
    g.box(a, b, 1.98, 2.42, -.18, .24, OAK, .3, .012); front(g, a + .13, b - .13, .06, .73, -.17, '#e4e4e0'); front(g, a + .02, b - .02, 2.0, 2.4, -.186, OAK, .3); g.box(a, b, .06, .74, -.1, -.06, '#dcdcd8', .25); g.box(a, b, 0, .06, -.08, .2, '#3a3d40')
    for x in (a, b): g.box(x - (0 if x < 0 else .11), x + (.11 if x < 0 else 0), 0, 1.98, -.16, .24, OAK, .3, .012)
    g.box(a + .11, b - .11, .74, .79, -.3, .5, '#cdb087', .45, .012); fu.monitor(g, .22, .2, .79); fu.clutter(g, .79)
    with g.at(0, 0, 1.0, pi): fu.task_chair(g)
    if staff:
        with g.at(0, 0, .98, pi): fu.person(g, 'sit', seed)
    if chair:
        with g.at(0, 0, -.78): tub(g)
    g.block(a, b, -.34, 1.3)


def ribbon(g, path, y0, y1, color, gloss=.3, off=0.0, thick=None):
    """แถบตั้งตามเส้นทาง ด้านประชาชนอยู่ซ้ายของทิศเดิน; thick = ปิดแผ่นบนลึกเข้าไป"""
    P = np.array(path, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); L = np.stack([T[:, 1], -T[:, 0]], 1); A = P + L * off; ny = max(1, int((y1 - y0) / .16)); V, N, F = [], [], []
    for i in range(len(P)):
        for j in range(ny + 1): V.append((A[i, 0], y0 + (y1 - y0) * j / ny, A[i, 1])); N.append((L[i, 0], 0, L[i, 1]))
    m = ny + 1
    for i in range(len(P) - 1):
        for j in range(ny): q = i * m + j; F += [[q, q + 1, q + m + 1], [q, q + m + 1, q + m]]
    put(g, V, N, F, color, gloss)
    if thick:
        for y, s in ((y1, 1), (y0, -1)):
            V, N, F = [], [], []; k = 4
            for i in range(len(P)):
                for j in range(k + 1): q = A[i] - L[i] * thick * j / k; V.append((q[0], y, q[1])); N.append((0, s, 0))
            for i in range(len(P) - 1):
                for j in range(k): q = i * (k + 1) + j; F += [[q, q + 1, q + k + 2], [q, q + k + 2, q + k + 1]]
            put(g, V, N, F, color, gloss)


def copier(g):
    g.box(-.3, .3, .05, .82, -.3, .3, '#1c1d20', .4, .02); g.box(-.32, .32, .82, 1.02, -.32, .3, '#26282b', .4, .03); g.box(-.3, .3, 1.02, 1.1, -.28, .26, '#1c1d20', .4, .02); g.box(-.26, .26, .2, .4, .3, .315, '#2f3236', .3); g.box(-.26, .26, .46, .66, .3, .315, '#2f3236', .3); g.block(-.32, .32, -.32, .32)


def display(g):
    """จอประชาสัมพันธ์ตั้งพื้น"""
    g.box(-.42, .42, .05, 1.95, -.05, .05, '#141518', .5, .01); g.box(-.45, .45, 0, .08, -.22, .22, '#141518', .4); g.block(-.45, .45, -.2, .2)


def rack(g):
    for s in (-1, 1): g.rod((s * .16, .02, .12), (s * .16, 1.45, -.12), .012, '#141518', 6, .4)
    g.box(-.24, .24, 0, .03, -.2, .24, '#141518', .3)
    for i in range(5):
        with g.at(0, .36 + i * .25, .07 - i * .042, tilt=-.45): g.box(-.15, .15, -.11, .11, 0, .012, ['#a3342b', '#c06a2f', '#2f4f93', '#a3342b', '#2f7d62'][i], .5, .003); g.box(-.17, .17, -.13, -.115, -.01, .05, '#141518', .3)
    g.block(-.2, .2, -.2, .2)


def cassette(g, y):
    g.box(-.47, .47, y - .035, y, -.47, .47, '#ecece9', .1, .01); g.box(-.24, .24, y - .042, y - .034, -.24, .24, '#8b8f90', 0, .002)
    for s in (-1, 1): g.box(-.33, .33, y - .041, y - .034, s * .38 - .035, s * .38 + .035, '#3c3f41', 0, .002); g.box(s * .38 - .035, s * .38 + .035, y - .041, y - .034, -.33, .33, '#3c3f41', 0, .002)


def hose_cabinet(g):
    """ตู้สายดับเพลิงแดงติดผนัง หันหน้า +z"""
    g.box(-.3, .3, .5, 1.6, 0, .2, '#b3231c', .45, .012); g.box(-.26, .26, .54, 1.56, .2, .21, '#c22a22', .5, .004); g.box(.17, .2, 1.0, 1.12, .21, .235, CHROME, .6, .003); g.rod((-.2, 1.6, .1), (-.2, 3.3, .1), .04, '#b3231c', 10, .5)


def white_shelf(g, w=2.9, h=2.25):
    """ชั้นศูนย์ข้อมูลข่าวสาร: ตู้ล่างเทา ช่องบนขาว"""
    g.box(-w / 2, w / 2, 0, .82, -.2, .22, '#6b6360', .25, .008)
    for i in range(1, 4): g.box(-w / 2 + i * w / 4 - .004, -w / 2 + i * w / 4 + .004, .03, .8, .22, .223, '#3f3a38')
    g.box(-w / 2, w / 2, .82, h, -.2, -.17, '#d9dada', .1)
    for i in range(5): x = -w / 2 + i * w / 4; g.box(x - .015, x + .015, .82, h, -.18, .16, '#ececea', .2)
    for y in (.82, 1.16, 1.5, 1.84, 2.22): [g.box(-w / 2 + i * w / 4 + .017, -w / 2 + (i + 1) * w / 4 - .017, y, y + .03, -.165, .17, '#ececea', .2) for i in range(4)]
    for (c, r, col) in ((0, 2, '#6b6360'), (0, 1, '#e4e4e2'), (1, 2, '#e4e4e2')): g.box(-w / 2 + c * w / 4 + .02, -w / 2 + (c + 1) * w / 4 - .02, .85 + r * .34, 1.16 + r * .34, .15, .165, col, .2, .004)
    for c, r, col in ((2, 3, '#e8e2cf'), (3, 3, '#dfd7bd'), (2, 2, '#9cc9cf'), (3, 1, '#e7e7e2'), (2, 0, '#c9a63d'), (1, 0, '#2f3a56'), (1, 1, '#d8d3c6')):
        with g.at(-w / 2 + (c + .5) * w / 4, .86 + r * .34, 0, tilt=-.14): g.box(-.17, .17, 0, .23, -.01, .01, '#5a4632', .3, .004); g.box(-.15, .15, .02, .21, .01, .013, col, .3, .001)
    g.block(-w / 2, w / 2, -.25, .25)


def make(base):
    """คืนคลาสชั้น 1 ที่ต่อยอดจากเครื่องมือผนังของ build_interior"""
    Floor, H, PAINT, SLAT = base['Floor'], base['H'], base['PAINT'], base['SLAT']; Arch, PIER, LV, PLAN = base['Arch'], base['PIER'], base['LV'], base['PLAN']
    FLATC, LAM = base['FLATC'], base['LAM']; WHITEW, CLAD = '#eeece7', '#dfe2e3'; XR, ZB = base['XR'], base['ZB']

    class Real(Floor):
        curtains = False; home = (-7.5, -6.0); core_box = False; led_e = 1.2; pane = 1.3
        lifts = [dict(x=-16.62, z=-15.4, a=pi, w=.5)]
        def skip(s, w): return w['a'][0] > 15 and min(w['a'][1], w['b'][1]) > -15.2  # ผนังขวาด้านหน้าทึบในวิดีโอ

        def __init__(s):
            s.n, s.y = 0, LV[0]; s.R = PLAN['floors'][0]['rooms']; s.f = base['FR'][0]; s.arch, s.g, s.led, s.cur, s.neon = Arch(), Geo(), Geo(), Geo(), Geo(); s.glass, s.signs, s.rooms, s.walls, s.lights, s.doors = [], [], {}, [], [], []
            for q in (s.g, s.led, s.cur, s.neon): q.T = np.array([0, s.y + (0.021 if q is s.g else 0), 0.0])
            fu.R.seed(1); s.perimeter(); s.shell(); s.ceiling(); s.lobby(); s.backdrop(); s.stairs(); s.passage(); s.hall(); s.offices(); s.zones()

        # ── ผนัง ──
        def panel(s, x0, x1, y0, y1, z0, z1, kind, color, block=False):
            s.arch.box(x0, x1, y0, y1, z0, z1, kind, color, s.y)
            if block: s.walls.append((x0, x1, z0, z1))
        def glazed(s, a, b, spans, solids=()):
            """ผนังกระจกกรอบดำ: spans = [(เริ่ม, จบ, 'glass'|'open')] ตามแกนยาว มีช่องแสงบน"""
            o = []
            for p, q, k in spans:
                if k == 'open': o += [(p, q, 0, 2.36, 'open'), (p, q, 2.46, 3.08, 'glass')]
                else: o += [(p, q, .04, 2.36, 'glass'), (p, q, 2.46, 3.08, 'glass')]
            s.wall(a, b, o, color=WHITEW, th=.14)
            ax = abs(a[0] - b[0]) > abs(a[1] - b[1]); c = a[1] if ax else a[0]
            for p, q, k in spans: (s.g.box(p - .03, q + .03, 2.34, 2.48, c - .08, c + .08, FRAME, .4) if ax else s.g.box(c - .08, c + .08, 2.34, 2.48, p - .03, q + .03, FRAME, .4))
        def column(s, x0, x1, z0, z1):
            """เสาหุ้มแผ่นขาวเทา มีร่องแบ่งแผ่น"""
            s.panel(x0, x1, 0, H, z0, z1, PAINT, CLAD, True)
            for y in (1.12, 2.24): s.g.box(x0 - .003, x1 + .003, y, y + .012, z0 - .003, z1 + .003, '#8f9496', 0, .001)

        def shell(s):
            w = s.wall
            # ผนังซ้ายโถง (ต่อจากผนังนอกที่ z -9.3)
            w((XL1, -12.7), (XL1, -9.3), color=WHITEW); w((XL1, -16.4), (XL1, -12.7), color=WHITEW)
            s.glazed((XL1, -21.2), (XL1, -16.4), [(-20.5, -19.0, 'glass'), (-19.0, -17.2, 'open'), (-17.2, -16.45, 'glass')])
            w((XL0, -11.5), (XL1, -11.5), color=WHITEW); w((XL0, -21.2), (XL1, -21.2), color=WHITEW)
            # ผนังขวาโถง
            w((XW, -9.15), (XW, -3.3), color=WHITEW)
            s.glazed((XW, -12.75), (XW, -9.15), [(-12.7, -9.25, 'glass')])
            s.glazed((XW, -18.4), (XW, -13.3), [(-18.3, -16.6, 'glass'), (-16.6, -14.6, 'open'), (-14.6, -13.35, 'glass')])
            w((XW, ZBK), (XW, -18.4), color=WHITEW)
            # ห้องรับส่งเอกสาร และแนวผนังหลังช่อง 17
            w((XW, -8.3), (.3, -8.3), color=WHITEW); w((.3, -8.3), (.3, -.3), color=WHITEW)
            # ทางเดินและห้องด้านใน
            w((XC, -21.1), (XC, ZBK), [(-25.7, -24.5, 0, 2.3, 'glass')], color=WHITEW)
            s.glazed((XC, ZBK), (XW, ZBK), [(-6.25, -4.25, 'open')])
            w((XL0, ZBK), (XC, ZBK), color=WHITEW); w((XW, ZBK), (3, ZBK), color=WHITEW); w((3, ZB), (3, ZBK), color=WHITEW)
            for x0, x1, z0, z1 in PIER[0]: s.panel(x0, x1, 0, H, z0, z1, PAINT, WHITEW, True)

        def ceiling(s):
            xs, zs = [p[0] for p in s.poly], [p[1] for p in s.poly]; r = (min(xs), max(xs), min(zs), max(zs))
            s.arch.poly.append((s.poly, r, s.y + H, FLATC, lin('#f1f0ed'), -1)); s.arch.poly.append((s.poly, r, s.y + .02, LAM, lin('#837e7b'), 1))
            sq = lambda x, z, e=16: (s.led.sheet((x - .08, H - .012, z - .08), (.16, 0, 0), (0, 0, .16), 1, 1, '#ffffff'), s.g.box(x - .1, x + .1, H - .01, H, z - .1, z + .1, '#f4f4f2', 0, .002), s.lights.append((x, H - .03, z, .3, e, (1, .985, .965))))
            def rd(x, z, e=9):
                A = [(.065 * math.cos(q * pi / 5), .065 * math.sin(q * pi / 5)) for q in range(10)]; V = [(x + a, H - .012, z + b) for a, b in A]; s.led.add(V, [(0, -1, 0)] * 10, [[0, i, i + 1] for i in range(1, 9)], '#ffffff'); s.lights.append((x, H - .03, z, .2, e, (1, .99, .975)))
            for x in (-14.2, -11.8, -9.4, -7.0, -4.9):
                for z in np.arange(-4.7, -20, -2.45): sq(x, z, 19)
            for z in (-22.3, -24.3, -26.2): sq(-5.25, z, 13)
            for x, z in ((-17.6, -17.4), (-17.6, -19.8), (-18.6, -10.4), (-18.6, -14.9), (-18.6, -12.6)): sq(x, z, 20)
            for x in np.arange(-1.9, 14.6, 2.75):  # โถงบริการ: ไฟกลมเรียงชุดละสามดวง
                for z in np.arange(-25.4, -1, 2.45):
                    if x < .3 and z > -8.3: continue
                    [rd(x + d, z) for d in (-.42, 0, .42)]
            for x in (-17.4, -14.2, -11, -7.9): [sq(x, z) for z in (-25.4, -23)]
            for x in (-16.5, -13, -9.5, -5.6, -1.6, 1.4): [sq(x, z, 22) for z in (-30.5, -28.2) if not (x < -16 and z < -30)]
            for x, z in ((-1.7, -5.8), (-1.7, -2.4), (6, -29.3), (9, -29.3), (12, -29.3)): sq(x, z)
            for x, z in ((-12.9, -7.2), (-12.9, -13.2), (-6.0, -9.6), (-6.0, -16.2), (-10.6, -18.4), (2.3, -15.4), (8.6, -15.4), (2.3, -22.9), (8.6, -22.9), (8.6, -6.7), (-1.9, -10.3), (12.6, -11.6)):
                with s.g.at(x, 0, z): cassette(s.g, H)

        # ── โถงต้อนรับ ──
        def lobby(s):
            g, at = s.g, s.g.at; sg = s.sign; X = XL1 + .08
            # แผงไม้ + ทำเนียบ (กรอบเปล่า ไม่ใส่ภาพบุคคล)
            s.panel(XL1, X + .1, 0, H, -10.25, -8.35, LAM, LAM_L); z = -9.3
            g.box(X + .1, X + .17, .98, 2.52, z - .72, z + .72, '#c9a550', .7, .03); s.neon.sheet((X + .172, 1.05, z + .66), (0, 0, -1.32), (0, 1.4, 0), 1, 1, '#33406f'); sg('roster', X + .176, 1.75, z, pi / 2, 1.26, 1.34); sg('text', X + .11, 2.76, z - .08, pi / 2, 1.2, .24, t=[['เทศบาลนครระยอง', .62, .72, 1]], color='#ffffff'); sg('seal', X + .112, 2.76, z + .72, pi / 2, .28, .28)
            # ประตูน้ำเงิน
            sg('navy', X + .02, 1.18, -11.2, pi / 2, 1.66, 2.3); [g.box(X - .02, X + .05, 0, 2.4, q - .04, q + .04, FRAME, .4) for q in (-12.06, -11.2, -10.34)]; g.box(X - .02, X + .05, 2.33, 2.41, -12.1, -10.3, FRAME, .4)
            s.column(XL1, XL1 + .32, -12.75, -12.15)
            # แผงทอง ทำเนียบนายกเทศมนตรี
            s.panel(XL1, XL1 + .26, 0, H, -15.9, -12.75, LAM, GOLD); x = XL1 + .26; z = -14.32
            s.neon.sheet((x + .006, .5, z + 1.36), (0, 0, -2.72), (0, 1.98, 0), 1, 1, '#4c5cb8'); sg('city', x + .02, 1.49, z, pi / 2, 2.6, 1.86); sg('text', x + .01, 2.8, z - .3, pi / 2, 2.1, .26, t=[['ทำเนียบนายกเทศมนตรีนครระยอง', .7, .74, 1]], color='#ffffff'); sg('disc', x + .014, 2.8, z + 1.08, pi / 2, .42, .42)
            s.column(XL1, XL1 + .34, -16.42, -15.9)
            # เก้าอี้รอฝั่งซ้าย หันเข้ากลางโถง
            for x, zs in ((-14.35, (-5.6, -8.2)), (-13.05, (-6.4, -9.0))):
                for z in zs:
                    with at(x, 0, z, pi / 2): beam_seat(g, 4)
            with at(-14.32, 0, -6.45, pi / 2): fu.person(g, 'sit', 31, 'civil')
            with at(-13.02, 0, -8.7, pi / 2): fu.person(g, 'sit', 44, 'civil')
            # โต๊ะเจ้าหน้าที่หน้าแผงทอง
            g.box(-14.55, -13.95, .72, .75, -15.3, -13.7, '#d9d3c6', .3, .01); [g.rod((x, 0, q), (x, .72, q), .014, CHROME, 6, .7) for x in (-14.48, -14.02) for q in (-15.2, -13.8)]; g.box(-14.4, -14.15, .75, .78, -14.3, -13.95, '#f2f0ea', 0, .003); g.box(-14.42, -14.2, .75, .77, -15.0, -14.7, '#27406b', .2, .003); g.block(-14.6, -13.9, -15.3, -13.7)
            for x, z, a, c, sd in ((-14.95, -14.1, pi / 2, '#3f9a3c', 81), (-14.95, -14.9, pi / 2, '#3f9a3c', 84), (-14.25, -13.3, pi, '#3f9a3c', 0), (-14.1, -15.7, 0, '#3a7fc0', 0)):
                with at(x, 0, z, a): fu.guest_chair(g, c); g.block(-.24, .24, -.24, .24)
                if sd:
                    with at(x + .02, 0, z, a): fu.person(g, 'sit', sd, 'civil')
            # เคาน์เตอร์ประชาสัมพันธ์โค้งสีขาว ไฟเส้นและไฟใต้ฐานสีน้ำเงิน
            c = (-5.35, -7.35); r = 1.0; path = [(XW - .1, -6.35), (-4.3, -6.35), (-4.9, -6.35)] + [(c[0] - r * math.sin(a), c[1] + r * math.cos(a)) for a in np.linspace(0, pi / 2, 12)] + [(-6.35, z) for z in np.arange(-7.8, -12.55, -.45)]
            path = [np.array(p) for p in path]; path = [tuple(p) for p in path]
            ribbon(g, path, .1, .78, '#f1f1f1', .35, -.05); ribbon(g, path, .8, 1.1, '#f4f4f4', .4, .1, .42); ribbon(g, path, 0, .1, '#5a1f22', .2, -.18); ribbon(g, path, .74, .76, '#eeeeee', .3, -.3, .62)
            for y in (.24, .5, .795): ribbon(s.neon, path[1:], y, y + .022, '#8f9cff', 0, -.044)
            ribbon(s.neon, path[1:], .085, .1, '#3b49ff', 0, -.12)
            for p, q in zip(path[1:-1], path[2:]): s.lights.append(((p[0] + q[0]) / 2 - (.35 if p[0] < -6 else 0), .12, (p[1] + q[1]) / 2 + (.35 if p[0] > -6 else 0), .7, 1.1, (.25, .3, 1)))
            P = np.array(path); L = [[(-3.7, -6.75), (-3.7, -6.2), (-5.5, -6.2), (-5.5, -6.75)], [(-5.4, -6.2), (-6.2, -6.55), (-6.5, -7.3), (-5.6, -7.5)], [(-6.5, -7.2), (-6.5, -12.5), (-5.7, -12.5), (-5.7, -7.2)]]; g.blocks += L
            for i, z in enumerate((-8.3, -9.9, -11.4)):
                with at(-5.05, 0, z, -pi / 2): fu.task_chair(g)
                if i != 1:
                    with at(-5.07, 0, z, -pi / 2): fu.person(g, 'sit', 12 + i * 3)
                with at(-5.85, .02, z + .35, pi / 2): fu.monitor(g, 0, 0, .74); fu.clutter(g, .74)
            # ผนังป้ายติดต่อสอบถาม
            w = XW - .08; g.box(w - .05, w, .95, 2.15, -9.0, -6.35, '#a9afb8', .15, .01); sg('text', w - .054, 1.72, -7.68, -pi / 2, 2.2, .62, t=[['ติดต่อ-สอบถาม', .55, .5, 1], ['INFORMATION', .27, .9, 1]], color='#ffffff', shade=1); sg('plate', w - .056, 1.18, -7.68, -pi / 2, 2.45, .28, t=[['ศูนย์บริการแบบเบ็ดเสร็จ (One Stop Service : OSS)', .52, .66]], bg='#24327f', color='#ffffff', r=.5)
            with at(w, 0, -7.9, -pi / 2): fu.tv(g, 1.5, .86, 2.26)
            g.box(w - .5, w, 0, .74, -9.0, -6.8, '#e4e4e1', .2, .01); g.block(-4.2, w, -9, -6.8)
            # ประตูห้องรับส่งเอกสาร ลายดอกสีเทศบาล
            z = -5.0; sg('floral', w - .02, 1.52, z, -pi / 2, 1.86, 2.98); [g.box(w - .05, w + .01, 0, 3.08, q - .045, q + .045, FRAME, .4) for q in (z - .95, z + .95)]; g.box(w - .05, w + .01, 0, 2.36, z - .03, z + .03, FRAME, .4)
            for y in (2.36, 3.05): g.box(w - .05, w + .01, y, y + .07, z - .98, z + .98, FRAME, .4)
            for q in (-.07, .07): g.rod((w - .09, .95, z + q), (w - .09, 1.35, z + q), .014, CHROME, 8, .9)
            sg('plate', w - .024, 1.62, z - .47, -pi / 2, .62, .17, t=[['ห้องรับ-ส่งเอกสาร', .52, .66]], bg='#f3f3f1', color='#3b3f45', r=.04)
            # ของตั้งพื้นรอบประตูหน้า
            with at(-4.35, 0, -4.05, -2.6): rack(g)
            with at(-5.35, 0, -3.95, pi): display(g)
            sg('poster', -5.35, 1.36, -4.004, pi, .78, 1.06, text='W')
            with at(-12.0, 0, -4.35, .25): g.box(-.42, .42, 0, .05, -.1, .1, CHROME, .5); g.box(-.4, .4, .05, 1.95, -.01, .01, '#e9e9e6', .1, .002); g.block(-.42, .42, -.12, .12)
            sg('poster', -12.0 + .0045, 1.02, -4.35 + .018, .25, .78, 1.84, text='B')
            # ป้ายตั้งช้างต้อนรับ (วาดใหม่แบบง่าย)
            with at(-7.05, 0, -12.9, -.35): g.cyl(0, 0, 0, .1, .28, '#22407c', 20, .3); g.block(-.28, .28, -.2, .2)
            sg('mascot', -7.05, .86, -12.9, -.35, .92, 1.56, ds=1)
            for x, z, a in ((-6.75, -13.7, -.6), (-6.2, -14.2, -.4)):
                with at(x, 0, z, a): fu.guest_chair(g, '#26282c'); g.block(-.24, .24, -.24, .24)
            # กระจกหน้าและกระจกโถงบริการ: ตราและป้ายระวังกระจก
            for x in (-10.1, -4.9): sg('seal', x, 1.62, -3.2, pi, .36, .36, ds=1)
            for z in (-15.1, -16.1): sg('caution', XW + .118, 1.6, z, -pi / 2, .5, .8, ds=1, door=0)
            sg('badge', XW - .03, 1.4, -17.45, -pi / 2, 1.0, 1.72, ds=1, t=['สำนักคลัง', 'ส่วนพัฒนารายได้', 'รับชำระภาษี'], li=['ที่ดินและสิ่งปลูกสร้าง', 'ภาษีป้าย', 'ค่าธรรมเนียมเก็บและขนมูลฝอย', 'ค่าเช่าอาคารพาณิชย์', 'ค่าเช่าแผง', 'งานจดทะเบียนพาณิชย์'])
            sg('badge', XW - .03, 1.4, -13.98, -pi / 2, 1.0, 1.72, ds=1, t=['สำนักทะเบียนท้องถิ่น', 'เทศบาลนครระยอง'], li=['การแจ้งเกิด', 'การแจ้งตาย', 'การขอเลขที่บ้าน', 'การแก้ไขรายการทะเบียนราษฎร', 'งานอื่นที่เกี่ยวกับทะเบียนราษฎร', 'ขอมีบัตรประจำตัวประชาชน'])
            s.column(XW - .3, XW + .3, -13.3, -12.72)
            g.box(-8.9, -6.1, .022, .03, -4.6, -3.6, '#3d4043', 0, .003)

        def backdrop(s):
            """ฉากไม้ปลายโถง เจาะช่องโค้งส้มมีไฟ ตราอยู่ยอดโค้ง"""
            a, b, z, d = XL1, XC, ZB1, .5; cx, rx, ry = (a + b) / 2, 3.25, 2.72; ch = s.arch.chart(b - a, H); n = 48; q = s.arch.free
            X = [cx - rx * math.cos(i * pi / n) for i in range(n + 1)]; Y = [ry * math.sin(i * pi / n) for i in range(n + 1)]; wood = lin(LAM_L); uv = lambda x, y: ((x - a) / (b - a), y / H)
            def face(p, k=LAM, c=wood): q.append(([(x, s.y + y, z) for x, y in p], [uv(*t) for t in p], (0, 0, 1), k, c, ch))
            face([(a, 0), (cx - rx, 0), (cx - rx, H), (a, H)]); face([(cx + rx, 0), (b, 0), (b, H), (cx + rx, H)])
            for i in range(n): face([(X[i], Y[i]), (X[i + 1], Y[i + 1]), (X[i + 1], H), (X[i], H)])
            s.arch.quad((cx - rx - .1, s.y, z - d), (2 * rx + .2, 0, 0), (0, H, 0), PAINT, '#e8b27c')
            c2 = s.arch.chart(8.2, d)
            for i in range(n): f = lambda j: (X[j], s.y + Y[j]); nx, ny = cx - (X[i] + X[i + 1]) / 2, -(Y[i] + Y[i + 1]) / 2; L = math.hypot(nx, ny); q.append(([(*f(i), z), (*f(i), z - d), (*f(i + 1), z - d), (*f(i + 1), z)], [(i / n, 0), (i / n, 1), ((i + 1) / n, 1), ((i + 1) / n, 0)], (nx / L, ny / L, 0), PAINT, lin('#ecbd8a'), c2))
            s.arch.box(a, b, 0, H, z - d - .16, z - d - .001, PAINT, WHITEW, s.y); s.arch.quad((b, s.y, z), (0, 0, -d - .16), (0, H, 0), LAM, LAM_L)
            s.walls.append((a, b, z - d - .16, z - .02))
            for i in range(3, n - 2, 5): x, y = cx - (rx - .14) * math.cos(i * pi / n), (ry - .14) * math.sin(i * pi / n); s.lights.append((x, y, z - .16, .22, 9, (1, .56, .24), (0, 0, -1)))
            s.sign('seal', cx, 2.12, z - d + .03, 0, .92, .92)
            g = s.g
            for x in (a + .45, b - .45):
                with g.at(x, 0, z + .4): fu.plant(g, 1.5, '#efede8')
            for i in range(9): g.box(cx - 1.2 + i * .3, cx - 1.14 + i * .3, H - .2, H - .06, z + 1.75, z + 1.83, '#e4e4e2', .2, .01)
            g.box(cx - 1.3, cx + 1.3, H - .06, H - .03, z + 1.77, z + 1.81, '#e4e4e2', .2)

        # ── โถงบันไดและลิฟต์ (ตำแหน่งลิฟต์สมมุติ) ──
        def stairs(s):
            g, sg = s.g, s.sign; X0, X1, zb = XL0 + .05, -17.5, -15.4
            s.wall((X1, zb), (X1, -11.58), color=WHITEW); lx, hw = s.lifts[0]['x'], s.lifts[0]['w']
            s.wall((X1 + .08, zb), (XL1 - .08, zb), [(lx - hw, lx + hw, 0, 2.2, 'open')], color=WHITEW, th=.24); s.walls.append((lx - hw, lx + hw, zb - .12, zb + .12))
            st, z0, z1, h = '#a9adb1', zb + .13, zb + 2.0, .78; sh = lambda o, u, v, c=st, q=.5: g.sheet(o, u, v, 6, 6, c, q)
            sh((lx + h, 0, z1), (-2 * h, 0, 0), (0, 2.4, 0)); sh((lx - h, 0, z1), (0, 0, z0 - z1), (0, 2.4, 0)); sh((lx + h, 0, z0), (0, 0, z1 - z0), (0, 2.4, 0)); sh((lx - h, .025, z1), (2 * h, 0, 0), (0, 0, z0 - z1), '#6b655c', .3); sh((lx - h, 2.4, z0), (2 * h, 0, 0), (0, 0, z1 - z0), '#dddddd', 0)
            for p, q, c, d in ((lx - h, lx - hw, 0, 2.4), (lx + hw, lx + h, 0, 2.4), (lx - hw, lx + hw, 2.2, 2.4)): g.box(p, q, c, d, z0, z0 + .03, st, .5)
            s.led.sheet((lx - .4, 2.385, z0 + .5), (.8, 0, 0), (0, 0, .9), 1, 1, '#ffffff'); s.lights.append((lx, 2.36, z0 + .95, .7, 14, (1, .98, .95))); g.rod((lx - .6, .95, z1 - .06), (lx + .6, .95, z1 - .06), .018, CHROME, 8, .6)
            for p, q, c, d in ((lx - hw - .07, lx - hw, 0, 2.27), (lx + hw, lx + hw + .07, 0, 2.27), (lx - hw - .07, lx + hw + .07, 2.2, 2.27)): g.box(p, q, c, d, zb - .16, zb - .1, CHROME, .6)
            sg('liftnum', lx, 2.42, zb - .135, pi, .5, .2, text='1'); sg('plate', lx, 2.72, zb - .13, pi, .62, .26, t=[['ลิฟต์', .62, .7]], bg='#24327f', color='#f3df3a', r=.08)
            # บันไดสองช่วง ชานพักกลาง
            m = 12; w = (X1 - .08 - X0) / 2; z = lambda i: zb + .3 + i * .26
            for i in range(m):
                y = (i + 1) * .165; g.box(X0, X0 + w - .04, 0, y, z(i), z(i) + .27, '#b7b4ac', .2, .006); g.box(X0, X0 + w - .04, y - .01, y + .004, z(i) - .01, z(i) + .04, '#3d3f41', .1, .002)
            zl = z(m); g.box(X0, X1 - .08, m * .165 - .15, m * .165 + .01, zl, -11.6, '#b7b4ac', .2)
            for i in range(7): y = (m + i + 1) * .165; g.box(X0 + w + .04, X1 - .08, y - .17, y, zl - (i + 1) * .26, zl - i * .26 + .01, '#b7b4ac', .2, .006)
            for x in (X0 + w - .02,):
                for i in range(0, m, 2): y = (i + 1) * .165; g.rod((x, y, z(i) + .13), (x, y + .9, z(i) + .13), .014, CHROME, 6, .8)
                g.rod((x, .165 + .9, z(0) + .1), (x, m * .165 + .9, z(m - 1) + .13), .024, CHROME, 8, .8)
            g.block(X0, X1, zb + .15, -11.6)
            sg('plate', XL0 + .03, 1.9, -15.72, pi / 2, .26, .34, t=[['ชั้น', .26, .3], ['1', .6, .86, 1]], bg='#24327f', color='#f3df3a', r=.06); sg('clock', XL0 + .03, 2.45, -15.72, pi / 2, .34, .34)
            for x, k in ((-18.9, 'B'), (-17.9, 'G')): sg('poster', x, 1.45, -21.1, 0, .7, 1.0, text=k)
            s.neon.sheet((-17.0, .04, -21.07), (.9, 0, 0), (0, 2.2, 0), 1, 1, '#a9c6c4'); g.box(-17.0, -16.1, .98, 1.04, -21.1, -21.03, CHROME, .8); [g.box(q - .03, q + .03, 0, 2.3, -21.13, -21.05, FRAME, .4) for q in (-17.03, -16.07)]; g.box(-17.06, -16.04, 2.24, 2.31, -21.13, -21.05, FRAME, .4)
            for z in (-17.0, -20.0):
                with g.at(XL0 + .1, 0, z, pi / 2): g.rod((-.8, 1.0, .02), (.8, 1.0, .02), .015, CHROME, 6, .8)
            with g.at(-19.3, 0, -18.5): fu.plant(g, 1.25)

        # ── ทางเดินไปกองสวัสดิการสังคม ──
        def passage(s):
            g, sg, at = s.g, s.sign, s.g.at
            for z in (-22.6, -25.2): s.panel(XW - .24, XW - .07, 0, H, z - .3, z + .3, PAINT, WHITEW, True)
            sg('plate', -5.25, 2.77, -26.9, 0, 1.3, .42, t=[['กองสวัสดิการสังคม', .46, .5, 1], ['Division of Social Welfare', .24, .84]], bg='#24327f', color='#f3df3a', r=.03)
            sg('poster', XW - .09, 1.5, -23.9, -pi / 2, .62, .9, text='B'); sg('poster', XW - .09, 1.5, -20.0, -pi / 2, .5, .34, text='S')
            sg('film', XC + .012, 1.17, -25.1, pi / 2, 1.14, 2.2, dark=1)
            with at(XC + .08, 0, -26.05, pi / 2): hose_cabinet(g)
            with at(XC + .42, 0, -26.62, pi / 2): copier(g)
            sg('plate', XC + .09, 1.6, -24.15, pi / 2, .2, .3, t=[['ถังดับเพลิง', .17, .85]], bg='#f0d536', color='#24327f', r=.05)
            with at(XC + .22, 0, -24.15): fu.extinguisher(g)

        # ── โถงบริการประชาชน ──
        def hall(s):
            g, sg, at = s.g, s.sign, s.g.at; zc = -20.1
            # สำนักคลัง ช่อง 1-9
            W = 1.36; xs = [-2.55 + i * W for i in range(2)] + [2.6 + i * W for i in range(7)]
            for i, x in enumerate(xs):
                with at(x, 0, zc, pi): booth_open(g, W, 70 + i, i not in (3, 6))
            for x0, m, first in ((xs[0] - W / 2, 2, 1), (xs[2] - W / 2, 7, 3)):
                for i in range(m + 1):
                    x = x0 + i * W
                    with at(x, 0, zc, pi): pillar(g, 0, -.42, .5)
                    if i: sg('text', x, 1.1, zc + .424, 0, .2, .26, t=[[str(first + i - 1), .95, .85, 1]], color='#f4f4f2')
            # ผนังป้ายหลังเคาน์เตอร์
            s.panel(-3.5, .1, 0, H, -22.75, -22.6, SLAT, '#d8cfbd', True); sg('text', -1.65, 2.25, -22.585, 0, 3.0, .95, t=[['งานจดทะเบียนพาณิชย์', .36, .4, 1], ['ค่าเช่าอาคารพาณิชย์  |  ค่าเช่าแผง', .2, .82, 1]], color='#2b3a86')
            s.panel(1.1, 4.4, 0, 2.35, -23.3, -23.14, PAINT, '#f2f1ee', True); sg('text', 2.75, 1.75, -23.125, 0, 2.9, .5, t=[['ฝ่ายจัดเก็บรายได้', .46, .44, 1], ['ที่ดินและสิ่งปลูกสร้าง  |  ภาษีป้าย', .26, .84]], color='#2b3a86')
            s.panel(4.9, 11.2, 0, 2.6, -24.1, -23.94, PAINT, '#f2f1ee', True); sg('text', 6.9, 1.98, -23.925, 0, 3.4, 1.0, t=[['สำนักคลัง', .46, .4, 1], ['ส่วนพัฒนารายได้', .26, .7, 1], ['ค่าธรรมเนียมเก็บและขนมูลฝอย', .14, .92]], color='#2b3a86')
            g.box(9.3, 10.6, 1.45, 2.3, -23.94, -23.9, '#a9812f', .5, .012); sg('plate', 9.95, 1.875, -23.895, 0, 1.18, .74, t=[['ค่านิยมองค์กร', .16, .24, 1], ['บริการโปร่งใส', .1, .48], ['ตรวจสอบได้', .1, .66], ['ใส่ใจประชาชน', .1, .84]], bg='#e3c22f', color='#5b4312', r=0)
            for x in (1.6, 5.6, 7.4):
                with at(x, 0, -22.4): fu.cabinet(g, 1.2)
            with at(.75, 0, -20.4, 0): copier(g)
            for i in range(5): g.box(-.02 + .02 * (i % 2), .34, i * .11, i * .11 + .1, -21.2, -20.85, ['#8a6b43', '#997a4e'][i % 2], 0, .01)
            s.column(.85, 1.55, -19.35, -18.75); s.column(12.0, 12.6, -18.2, -17.6); s.column(.45, 1.15, -11.55, -10.85)
            with at(1.95, 0, -18.7): g.box(-.42, .42, 0, .07, -.1, .1, CHROME, .5); g.box(-.4, .4, .07, 1.95, -.01, .01, '#e9e9e6', .1, .002); g.block(-.42, .42, -.12, .12)
            sg('poster', 1.95, 1.02, -18.685, 0, .78, 1.84, text='G')
            # ห้องกระจกฝ้ามุมใน และตู้ริมผนัง
            s.glazed((12.2, -18.4), (XR, -18.4), [(12.3, 15.0, 'glass')]); s.glazed((12.2, -23.6), (12.2, -18.4), [(-23.4, -18.5, 'glass')]); s.wall((12.2, -23.6), (XR, -23.6), color=WHITEW)
            sg('film', 13.65, 1.2, -18.385, 0, 2.6, 2.3, ds=1); sg('film', 12.185, 1.2, -20.95, -pi / 2, 4.8, 2.3, ds=1)
            g.box(XR - .45, XR - .06, 0, .85, -15.4, -12.7, '#77706c', .2, .008); g.block(XR - .45, XR, -15.4, -12.7)
            with at(XR - .2, 0, -12.0, -pi / 2): white_shelf(g, 1.2, 2.1)
            # งานทะเบียนราษฎร ช่อง 10-15 (หันหน้า -x)
            xb, B = 6.4, 1.4
            for i in range(6):
                z = -10.5 + i * B
                with at(xb, 0, z, pi / 2): booth_arch(g, B, 40 + i, i not in (2, 5))
                sg('text', xb - .19, 2.2, z - .52, -pi / 2, .26, .26, t=[[str(10 + i), .8, .8, 1]], color='#f4f4f2')
                if i in (3, 4):
                    for q in (-.3, .3): g.rod((xb - .3, 2.92, z + q), (xb - .3, H, z + q), .008, '#3a3d40', 5)
                    g.box(xb - .33, xb - .27, 2.72, 2.92, z - .42, z + .42, '#191a1c', .3); sg('led', xb - .335, 2.82, z, -pi / 2, .8, .17, text=f'A0{i + 9}  ช่อง {10 + i}')
            g.box(xb - .2, xb + 1.1, 0, 2.42, -11.24, -11.2, OAK, .3, .01)
            sg('plate', xb - .195, 2.2, -7.62, -pi / 2, 1.0, .3, t=[['งานทะเบียนราษฎร', .5, .66, 1]], bg='#24327f', color='#ffffff', r=.03)
            # งานบัตรประจำตัวประชาชน ช่อง 17
            zq = -8.35
            for i, x in enumerate((1.2, 2.85)):
                with at(x, 0, zq, 0): booth_arch(g, 1.65, 55 + i, i == 0)
            sg('text', 1.95, 2.2, zq - .19, pi, .3, .28, t=[['17', .8, .8, 1]], color='#f4f4f2'); sg('plate', 1.0, 2.2, zq - .195, pi, 1.2, .3, t=[['งานบัตรประจำตัวประชาชน', .46, .66, 1]], bg='#24327f', color='#ffffff', r=.03)
            # ศูนย์ข้อมูลข่าวสาร
            with at(-2.0, 0, -8.62, pi): white_shelf(g, 2.9)
            sg('org', -.17, 1.62, -8.395, pi, .68, 1.32); sg('plate', -1.85, 2.72, -9.0, pi, 1.75, .36, t=[['ⓘ ศูนย์ข้อมูลข่าวสาร', .5, .56, 1], ['เทศบาลนครระยอง', .2, .86]], bg='#efd92e', color='#24327f', r=.08); g.box(-2.73, -.97, 2.53, 2.91, -8.995, -8.97, '#24327f', .2, .004)
            for x in (-2.6, -1.85, -1.1): g.rod((x, 2.9, -8.98), (x, H, -8.98), .012, CHROME, 6, .6)
            # เคาน์เตอร์เขียนริมกระจก
            g.box(XW + .1, XW + .5, .98, 1.02, -12.6, -8.6, '#eeede9', .4, .01); [g.box(XW + .1, XW + .48, 0, .98, z - .03, z + .03, '#6b6360', .2) for z in (-12.5, -11.2, -9.9, -8.7)]; g.block(XW, XW + .5, -12.6, -8.6)
            with at(XW - .36, 0, -12.95, -pi / 2 - .4): fu.tv(g, 1.1, .64, 2.25)
            sg('screen', XW - .36 - math.cos(.4) * .058, 2.57, -12.95 - math.sin(.4) * .058, -pi / 2 - .4, 1.06, .6, text='L', color='#2f8f9d')
            with at(XW + .34, 0, -12.95, pi / 2 + .5): fu.tv(g, 1.1, .64, 2.2)
            sg('screen', XW + .34 + math.sin(pi / 2 + .5) * .058, 2.52, -12.95 + math.cos(pi / 2 + .5) * .058, pi / 2 + .5, 1.06, .6, text='B', color='#2f8f9d')
            # เก้าอี้รอ: หันเข้าเคาน์เตอร์แต่ละฝั่ง
            for x, z in ((3.6, -17.3), (7.2, -17.3), (3.9, -16.35), (7.5, -16.35)):
                with at(x, 0, z, pi): beam_seat(g, 5)
            for z in (-17.3, -16.35):
                with at(0, 0, z, pi): beam_seat(g, 4)
            for z in (-14.2, -13.35, -12.5, -11.65):
                with at(-1.65, 0, z, 0): beam_seat(g, 4)
            for x in (1.95, 2.95, 3.95):
                with at(x, 0, -13.0, pi / 2): beam_seat(g, 4)
            for x, z, a, sd in ((3.88, -17.28, pi, 61), (-1.93, -13.33, 0, 62), (2.97, -12.16, pi / 2, 63), (7.78, -16.33, pi, 64)):
                with at(x, 0, z, a): fu.person(g, 'sit', sd, 'civil')
            with at(4.7, 0, -12.6, 2.2): fu.person(g, 'walk', 65, 'civil')
            for x, z, a in ((-1.9, -18.9, 0), (3.3, -18.9, 0), (6.0, -18.9, 0), (8.8, -18.9, 0)):
                for q in (-.16, .16): g.rod((x + q, 2.95, z), (x + q, H, z), .007, '#3a3d40', 5)
                g.box(x - .36, x + .36, 2.78, 2.95, z - .03, z + .03, '#4a4f55', .3)

        # ── ห้องที่วิดีโอไม่ได้ถ่าย: จัดแบบสมมุติ ──
        def offices(s):
            g, at = s.g, s.g.at
            for x, z in ((9.6, -7.9), (12.9, -7.9), (9.6, -3.6), (12.9, -3.6), (-13.0, -24.2), (-9.4, -24.2), (-1.0, -25.2), (6.6, -29.4), (10.6, -29.4), (3.2, -25.3)):
                with at(x, 0, z): fu.cluster(g, '#8a9099')
            for x, z in ((3.0, -4.6), (3.0, -2.2), (13.8, -21.0)):
                with at(x, 0, z): fu.desk(g)
            with at(5.05, 0, -6.9, pi): fu.desk(g, w=1.4)
            for i in range(6): g.box(4.0 + (i % 3) * .42, 4.38 + (i % 3) * .42, (i // 3) * .3, (i // 3) * .3 + .28, -5.3, -4.9, ['#b98d5a', '#a67c4c'][i % 2], 0, .008)
            for z in np.arange(-9.5, -1, .95):
                with at(XR - .3, 0, z, -pi / 2): fu.cabinet(g)
            for x in np.arange(-15, -8, .95):
                with at(x, 0, -21.6): fu.cabinet(g)
            for x in np.arange(5.0, 14.5, .95):
                with at(x, 0, -26.6 if x < 12 else -31.3): fu.cabinet(g, 1.3)
            for z in (-6.6, -5.0, -3.4):
                with at(-3.2, 0, z, pi / 2): fu.shelf(g, 1.4, 2.0)
            with at(-1.4, 0, -4.4, pi / 2): fu.desk(g)
            # กองสวัสดิการสังคม (สมมุติ)
            for i, x in enumerate((-9.6, -8.05, -2.6, -1.05)):
                with at(x, 0, -29.6, pi): fu.counter(g, 1.5, '#24327f', i % 3 != 1, 90 + i)
            for x in (-16.2, -13.2):
                with at(x, 0, -29.4): fu.cluster(g, '#5a6fa8')
            for x in (-7.6, -2.9):
                with at(x, 0, -27.55, pi): beam_seat(g, 3)
            for x in np.arange(-10.2, 2.6, .95):
                if not -6.8 < x < -3.6:
                    with at(x, 0, -31.35): fu.cabinet(g, 1.2)
            with at(-5.25, 0, -31.2): fu.plant(g, 1.4)
            s.sign('board', -5.25, 1.75, -31.62, 0, 1.6, 1.05, text='สิทธิสวัสดิการ')

        def zones(s):
            y = s.y; put = lambda k, rect, stop, look: s.rooms.__setitem__(k, dict(name=s.R[k]['name'], text=s.R[k]['text'], accent=s.R[k]['accent'], type=s.R[k]['type'], rect=list(rect), stop=list(stop), look=[look[0], round(y + look[1], 2), look[2]], door=list(stop), gate=None))
            put('A', (XL1, XW, ZB1, -3.3), (-7.6, -5.4), (-9.6, 1.55, -20.6)); put('B', (XW, XR, ZBK, -14.6), (5.6, -15.0), (4.2, 1.3, -21.0)); put('C', (4.4, XR, -11.6, -.3), (3.1, -11.1), (6.4, 1.6, -6.9)); put('D', (.3, 4.4, -11.6, -.3), (2.2, -11.0), (2.05, 1.55, -8.4)); put('E', (XW, .3, -11.6, -8.3), (-1.7, -10.75), (-1.6, 1.7, -8.6))
            put('F', (XL0, 3, ZB, ZBK), (-5.25, -28.2), (-5.4, 1.35, -31.6)); put('G', (XL0, XL1, -21.2, -11.5), (-16.9, -18.9), (-17.6, 1.3, -14.6))
            s.areas = [dict(name='โถงบริการประชาชน', text='จุดนั่งรอเรียกคิวของสำนักคลังและสำนักทะเบียนท้องถิ่น', rect=[XW, -1.0, -17.6, -11.6], first=1), dict(name='โถงบริการประชาชน', text='จุดนั่งรอเรียกคิวของสำนักคลังและสำนักทะเบียนท้องถิ่น', rect=[XW, XR, -14.6, -11.6]), dict(name='ทางเดินชั้น 1', text='ทางเดินไปกองสวัสดิการสังคม', rect=[XC, XW, ZBK, ZB1])]
            s.doors = [dict(gate=[XW, -15.6, pi / 2], style='glass', h=2.34, w=1.0), dict(gate=[-5.25, ZBK, pi], style='frost', h=2.34, w=1.0), dict(gate=[XL1, -18.1, -pi / 2], style='glass', h=2.34, w=.9)]
    return Real
