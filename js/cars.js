// ฝ่ายยานพาหนะ: ปั้นรถจากเส้นผังและเส้นข้าง (ไม่อิงยี่ห้อ) เก๋ง อเนกประสงค์ กระบะ แฮตช์แบ็ก
import * as THREE from 'three';
import { toCreasedNormals } from '../vendor/three/addons/BufferGeometryUtils.js';

const S = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// L ยาว W กว้าง · wh ระยะล้อหน้า/หลังจากกลาง · sh จุดเส้นไหล่ [x, y] · cab ห้องโดยสาร: [หน้าล่าง, หลังล่าง, หน้าบน, หลังบน, สูง]
const T = {
  sedan: { L: 4.62, W: 1.78, r: 0.33, wh: [1.42, -1.28], sill: 0.2, sh: [[2.31, 0.62], [2.0, 0.74], [1.1, 0.9], [0, 0.94], [-1.5, 0.98], [-2.1, 1.0], [-2.31, 0.92]], cab: [1.02, -1.86, 0.32, -1.0, 1.45], pillars: [0.02, 0.46, 0.53, 0.93] },
  hatch: { L: 4.05, W: 1.72, r: 0.31, wh: [1.3, -1.22], sill: 0.2, sh: [[2.02, 0.64], [1.7, 0.78], [0.95, 0.92], [0, 0.95], [-1.5, 1.0], [-2.02, 0.98]], cab: [1.0, -1.98, 0.28, -1.5, 1.5], pillars: [0.02, 0.44, 0.5, 0.8] },
  suv: { L: 4.78, W: 1.86, r: 0.39, wh: [1.46, -1.3], sill: 0.34, sh: [[2.39, 0.84], [2.1, 1.0], [1.15, 1.12], [0, 1.15], [-1.5, 1.18], [-2.39, 1.18]], cab: [1.1, -2.33, 0.45, -2.1, 1.82], pillars: [0.02, 0.33, 0.37, 0.62, 0.66, 0.93] },
  pickup: { L: 5.3, W: 1.86, r: 0.39, wh: [1.68, -1.42], sill: 0.36, sh: [[2.65, 0.84], [2.35, 1.0], [1.4, 1.12], [0, 1.14], [-2.0, 1.16], [-2.65, 1.16]], cab: [1.35, -0.86, 0.72, -0.72, 1.78], pillars: [0.03, 0.5, 0.56, 0.95], bed: [-0.98, -2.56] },
};
/** คืนรายการ [วัสดุ, geometry]; 'body' = สีตัวถัง รถหันหน้าไป +x */
export function carParts(type) {
  const t = T[type], { L, W, r, wh } = t, hw = W / 2, buckets = {}, put = (m, g) => (buckets[m] ||= []).push(g);
  const sh = (x) => { const a = t.sh; for (let i = 1; i < a.length; i++) if (x >= a[i][0]) { const f = (x - a[i][0]) / (a[i - 1][0] - a[i][0]); return mix(a[i][1], a[i - 1][1], f * f * (3 - 2 * f) * 0.5 + f * 0.5); } return a.at(-1)[1]; };
  // ผังตัวรถ: สี่เหลี่ยมมุมมน หน้า-ท้ายโค้ง; คืนจุดครึ่งขวา (z ≥ 0) จากกลางหน้าไปกลางท้าย
  const plan = []; const nf = 8, nc = 8, ns = 64;
  const cr = 0.42, bow = 0.16, xf = L / 2, xr = -L / 2;
  for (let i = 0; i <= nf; i++) { const z = (hw - cr) * (i / nf); plan.push([xf - bow * (z / hw) ** 2, z, 'f']); }
  const xfe = plan.at(-1)[0]; for (let i = 1; i <= nc; i++) { const a = (i / nc) * Math.PI / 2; plan.push([xfe - cr * 1.15 * (1 - Math.cos(a)), hw - cr + cr * Math.sin(a), 'fc']); }
  const xs0 = plan.at(-1)[0], xs1 = xr + 0.12 + cr * 0.9; for (let i = 1; i <= ns; i++) { const x = mix(xs0, xs1, i / ns); plan.push([x, hw - 0.03 * (2 * x / L) ** 2, 's']); }
  for (let i = 1; i <= nc; i++) { const a = (i / nc) * Math.PI / 2; plan.push([xs1 - cr * 0.9 * Math.sin(a), hw - 0.02 - cr * (1 - Math.cos(a)), 'rc']); }
  const zr = plan.at(-1)[1]; for (let i = 1; i <= nf; i++) { const z = zr * (1 - i / nf); plan.push([xr + 0.12 - 0.12 * (1 - (z / zr) ** 2), z, 'r']); }
  const N = plan.length, arch = (x) => { let y = t.sill; for (const c of wh) { const d = Math.abs(x - c), R = r * 1.2; if (d < R) y = Math.max(y, r + Math.sqrt(R * R - d * d) * 0.98); } return y; };
  const quad = (pts, a, b, c, d, out) => out.push(...pts[a], ...pts[b], ...pts[c], ...pts[a], ...pts[c], ...pts[d]);
  const H = 14, ring = (k, side) => plan.map(([x, z, seg]) => { const s = k / H, y0 = seg === 's' ? arch(x) : t.sill + 0.02, y1 = sh(x), y = mix(y0, y1, s);
    const h = (y - t.sill) / (y1 - t.sill), pinch = 1 - 0.05 * (1 - S(0, 0.25, h)) - 0.028 * S(0.72, 1, h) ** 2 + 0.008 * Math.exp(-(((h - 0.66) / 0.06) ** 2)), nose = (seg[0] === 'f' ? 1 - 0.035 * S(0.45, 1, h) : 1) - (seg[0] === 'r' ? 0.018 * S(0.5, 1, h) : 0);
    return [x * nose, y, z * pinch * side]; });
  const tris = {}, T3 = (m) => (tris[m] ||= []);
  const mat = (i, k) => { const seg = plan[i][2], h = (k + 0.5) / H, z = Math.abs(plan[i][1]) / hw, nx = plan[Math.min(N - 1, i + 1)][2];
    if (h < 0.1) return 'trim';
    if (seg === 'f' || (seg === 'fc' && nx !== 's')) { if (h > 0.6 && h < 0.84 && (z > 0.52)) return 'lens'; if (h > 0.5 && h < 0.86 && z <= 0.5) return 'trim'; if (h > 0.14 && h < 0.34 && z < 0.66) return 'trim'; }
    if ((seg === 'r' || seg === 'rc') && h > 0.62 && h < 0.86 && z > 0.55) return 'tail';
    if (seg === 'r' && h < 0.26) return 'trim';
    return 'body'; };
  for (const side of [1, -1]) {
    const R = Array.from({ length: H + 1 }, (_, k) => ring(k, side));
    for (let k = 0; k < H; k++) for (let i = 0; i < N - 1; i++) { const o = T3(mat(i, k)), a = R[k][i], b = R[k][i + 1], c = R[k + 1][i + 1], d = R[k + 1][i]; side < 0 ? o.push(...a, ...b, ...c, ...a, ...c, ...d) : o.push(...a, ...c, ...b, ...a, ...d, ...c); }
    // ฝาบน: ฝากระโปรงหน้า ไหล่ ฝาท้าย (กระบะเว้นช่องกระบะ)
    const C = 6, cap = Array.from({ length: C + 1 }, (_, k) => R[H].map(([x, y, z]) => { const f = 1 - k / C; return [x * mix(0.992, 1, f) - Math.sign(x) * 0.02 * (1 - f), y + 0.055 * (1 - f * f) * (x > 0.5 || !t.bed ? 1 : 0), z * f]; }));
    for (let k = 0; k < C; k++) for (let i = 0; i < N - 1; i++) { const x = (R[H][i][0] + R[H][i + 1][0]) / 2; if (t.bed && x < t.bed[0] && x > t.bed[1] && k >= 1) continue; const o = T3('body'), a = cap[k][i], b = cap[k][i + 1], c = cap[k + 1][i + 1], d = cap[k + 1][i]; side < 0 ? o.push(...a, ...b, ...c, ...a, ...c, ...d) : o.push(...a, ...c, ...b, ...a, ...d, ...c); }
  }
  // ห้องโดยสาร: วงแหวนสี่เหลี่ยมมุมมนสอบขึ้น กระจกแบ่งด้วยเสา
  const [fb, rb, ft, rt, top] = t.cab, lv = [0, 0.07, 0.86, 0.95, 1], side = [0, ...t.pillars, 1], cabRing = (s, sgn) => {
    const y0 = (x) => sh(x) + 0.02, xa = mix(fb, ft, s), xb = mix(rb, rt, s), w = mix(hw - 0.05, hw - 0.27, s * 0.92 + 0.08 * s * s), p = [], rc = 0.16, push = (x, z, m) => { const Y = mix(y0(x), top - 0.05 * ((x - (xa + xb) / 2) / ((xa - xb) / 2)) ** 2, s); p.push([[x, Y, z * sgn], m]); };
    for (let i = 0; i <= 6; i++) { const z = (w - rc) * (i / 6); push(xa + 0.11 * (1 - (z / w) ** 2), z, 'carGlass'); }
    for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; push(xa + 0.11 * (1 - ((w - rc) / w) ** 2) * (1 - i / 4) - rc * (1 - Math.cos(a)), w - rc + rc * Math.sin(a), 'post'); }
    const x0 = p.at(-1)[0][0], x1 = xb + 0.14; side.slice(1).forEach((u, j) => { for (let i = 1; i <= 4; i++) push(mix(x0, x1, mix(side[j], u, i / 4)), w + 0.012 * Math.sin(Math.PI * mix(side[j], u, i / 4)), j % 2 ? 'carGlass' : 'post'); });
    for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; push(x1 - 0.14 * Math.sin(a), w - 0.14 * (1 - Math.cos(a)), 'post'); }
    for (let i = 1; i <= 6; i++) push(xb - 0.04 * Math.sin((i / 6) * Math.PI / 2), (w - 0.14) * (1 - i / 6), 'carGlass'); return p; };
  for (const sgn of [1, -1]) { const R = lv.map((s) => cabRing(s, sgn)), n = R[0].length;
    for (let k = 0; k < 4; k++) for (let i = 0; i < n - 1; i++) { const m0 = R[k][i + 1][1], m = k === 1 && m0 === 'carGlass' ? 'carGlass' : k === 0 ? 'trim' : k === 1 && i > 12 && i < n - 12 ? 'trim' : 'body', o = T3(m), a = R[k][i][0], b = R[k][i + 1][0], c = R[k + 1][i + 1][0], d = R[k + 1][i][0]; sgn < 0 ? o.push(...a, ...b, ...c, ...a, ...c, ...d) : o.push(...a, ...c, ...b, ...a, ...d, ...c); }
    const e = R[4].map((q) => q[0]); for (let k = 0; k < 4; k++) for (let i = 0; i < n - 1; i++) { const f = (p, j) => { const q = 1 - j / 4; return [mix((ft + rt) / 2, p[0], mix(1, 0.97, 1 - q)), p[1] + 0.045 * (1 - q * q), p[2] * q]; }, a = f(e[i], k), b = f(e[i + 1], k), c = f(e[i + 1], k + 1), d = f(e[i], k + 1), o = T3('body'); sgn < 0 ? o.push(...a, ...b, ...c, ...a, ...c, ...d) : o.push(...a, ...c, ...b, ...a, ...d, ...c); } }
  // เกลี่ยผิวตัวถังร่วมกันทุกวัสดุก่อน แล้วค่อยแยก: ให้กระจกและไฟเรียบต่อเนื่องกับตัวถัง
  const names = Object.keys(tris), all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(names.flatMap((n) => tris[n]), 3)); const sm = toCreasedNormals(all, 0.62); let off = 0;
  for (const n of names) { const c = tris[n].length, g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(sm.attributes[k].array.slice(off, off + c), 3)); off += c; put(n, g); }
  const box = (m, x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); put(m, g); };
  box('trim', xr + 0.3, xf - 0.35, t.sill - 0.04, t.sill + 0.34, -hw + 0.24, hw - 0.24); // ท้องรถ
  if (t.bed) { const [b1, b0] = t.bed, y = sh(-1.8); box('trim', b0, b1, 0.72, 0.78, -hw + 0.16, hw - 0.16); for (const s of [-1, 1]) box('body', b0, b1, 0.74, y + 0.02, s > 0 ? hw - 0.17 : -hw + 0.1, s > 0 ? hw - 0.1 : -hw + 0.17); box('body', b0 - 0.05, b0 + 0.02, 0.72, y + 0.02, -hw + 0.12, hw - 0.12); box('body', b1 - 0.03, b1 + 0.04, 0.72, y + 0.02, -hw + 0.12, hw - 0.12); }
  for (const s of [-1, 1]) {
    const mir = new THREE.SphereGeometry(0.1, 12, 8); mir.scale(0.75, 0.75, 1.15); mir.translate(fb - 0.32, sh(fb - 0.3) + 0.16, s * (hw + 0.06)); put('body', mir);
    for (const u of side.slice(2, -1).filter((_, i) => i % 2 === 0)) { const x = mix(fb - 0.16, rb + 0.14, u) - 0.02, y1 = sh(x) - 0.02, y0 = Math.max(t.sill + 0.14, arch(x) + 0.03); if (y1 - y0 > 0.3) box('tyre', x - 0.005, x + 0.005, y0, y1, s > 0 ? hw - 0.03 : -hw - 0.002, s > 0 ? hw + 0.002 : -hw + 0.03); box('body', x + 0.06, x + 0.24, y1 - 0.17, y1 - 0.135, s > 0 ? hw - 0.01 : -hw - 0.022, s > 0 ? hw + 0.022 : -hw + 0.01); }
    for (const cx of wh) {
      const prof = [[r * 0.64, -0.1], [r * 0.9, -0.115], [r * 0.985, -0.085], [r, -0.04], [r, 0.04], [r * 0.985, 0.085], [r * 0.9, 0.115], [r * 0.64, 0.1]].map(([a, b]) => new THREE.Vector2(a, b));
      const ty = new THREE.LatheGeometry(prof, 30); ty.rotateX(Math.PI / 2); ty.translate(cx, r, s * (hw - 0.13)); put('tyre', ty);
      const rim = new THREE.LatheGeometry([[0, 0.05], [r * 0.16, 0.055], [r * 0.2, 0.03], [r * 0.56, 0.0], [r * 0.6, 0.085], [r * 0.655, 0.1]].map(([a, b]) => new THREE.Vector2(a, b)), 30); rim.rotateX(Math.PI / 2); if (s < 0) rim.rotateY(Math.PI); rim.translate(cx, r, s * (hw - 0.13)); put('trim', rim);
      for (let j = 0; j < 10; j++) { const sp = new THREE.BoxGeometry(r * 0.5, 0.045, 0.03); sp.translate(r * 0.38, 0, 0); sp.rotateZ((Math.floor(j / 2) + (j % 2 ? 0.2 : -0.2) * 1) * (Math.PI * 2 / 5)); sp.translate(cx, r, s * (hw - 0.06)); put('rim', sp); }
      const lip = new THREE.TorusGeometry(r * 0.63, 0.014, 6, 30); lip.translate(cx, r, s * (hw - 0.03)); put('rim', lip);
      const well = new THREE.CylinderGeometry(r * 1.17, r * 1.17, 0.5, 22, 1, true); well.rotateX(Math.PI / 2); well.translate(cx, r, s * (hw - 0.29)); put('trim', well);
    }
  }
  const zn = sh(xr + 0.1); box('carW', xr - 0.012, xr + 0.02, zn * 0.62, zn * 0.62 + 0.12, -0.17, 0.17); box('carW', xf - 0.01, xf + 0.012, t.sill + 0.16, t.sill + 0.28, -0.17, 0.17);
  box('rim', xf - 0.045, xf + 0.008, mix(t.sill, sh(xf), 0.68), mix(t.sill, sh(xf), 0.68) + 0.022, -0.42, 0.42);
  return Object.entries(buckets).flatMap(([m, gs]) => gs.map((g) => [m, g]));
}
