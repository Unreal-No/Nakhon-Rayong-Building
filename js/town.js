// ฝ่ายผังเมือง: ตึกแถว บ้าน และถนนรอบอาคาร เป็นแบบทั่วไปของเมืองไทย ไม่อิงอาคารจริงหลังใด
import * as THREE from 'three';
import { rng } from './kit.js';

const CELL = 256, COLS = 8, ROWS = 4;
// แถวล่างสุดของแผ่นลาย = ชั้นล่าง, สองแถวถัดไป = ชั้นบน, แถวบนสุด = ผนังข้าง หลังคา
function atlas() {
  const c = document.createElement('canvas'); c.width = COLS * CELL; c.height = ROWS * CELL; const x = c.getContext('2d'), R = rng(404);
  const cell = (i, j, f) => { x.save(); x.beginPath(); x.rect(i * CELL, j * CELL, CELL, CELL); x.clip(); x.translate(i * CELL, j * CELL); f(); x.restore(); };
  const box = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const stain = (n = 26, k = 0.1) => { for (let i = 0; i < n; i++) { const a = R() * CELL, b = R() * CELL * 0.6, h = 30 + R() * 150, g = x.createLinearGradient(0, b, 0, b + h); g.addColorStop(0, `rgba(60,52,42,${k * R()})`); g.addColorStop(1, 'rgba(60,52,42,0)'); x.fillStyle = g; x.fillRect(a, b, 2 + R() * 16, h); } for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,36,30' : '255,255,250'},${R() * 0.05})`; x.fillRect(R() * CELL, R() * CELL, 1 + R() * 5, 1 + R() * 4); } };
  const glass = (a, b, w, h, nx, ny) => { box('#2c2d2c', a - 3, b - 3, w + 6, h + 6); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const X = a + (w * i) / nx + 1.5, Y = b + (h * j) / ny + 1.5, W = w / nx - 3, H = h / ny - 3, g = x.createLinearGradient(X, Y, X + W * 0.4, Y + H), v = R(); g.addColorStop(0, v < 0.4 ? '#56656d' : '#39454b'); g.addColorStop(0.55, '#20282c'); g.addColorStop(1, '#151a1d'); x.fillStyle = g; x.fillRect(X, Y, W, H); if (R() < 0.45) { x.fillStyle = `rgba(${200 + R() * 40},${195 + R() * 30},${180 + R() * 30},.45)`; x.fillRect(X, Y, W * (0.25 + R() * 0.3), H); } } box('rgba(0,0,0,.28)', a - 3, b + h + 3, w + 6, 4); };
  const wall = () => { box('#dedad0', 0, 0, CELL, CELL); box('rgba(0,0,0,.20)', 0, 0, 7, CELL); box('rgba(255,255,255,.25)', 7, 0, 3, CELL); box('#c9c4b8', 0, 0, CELL, 20); box('rgba(0,0,0,.3)', 0, 20, CELL, 5); };
  const ac = (a, b) => { box('rgba(0,0,0,.35)', a + 3, b + 4, 44, 32); box('#e4e3dd', a, b, 44, 30); x.fillStyle = '#5a5c5c'; x.beginPath(); x.arc(a + 16, b + 15, 11, 0, 7); x.fill(); x.fillStyle = '#85878a'; x.beginPath(); x.arc(a + 16, b + 15, 4, 0, 7); x.fill(); };
  // ชั้นบน 16 แบบ
  for (let j = 1; j < 3; j++) for (let i = 0; i < COLS; i++) cell(i, j, () => { wall(); const k = i + (j - 1) * COLS;
    if (k % 5 === 0) { box('#8f8b82', 20, 60, 216, 190); glass(34, 78, 90, 150, 2, 1); glass(140, 78, 80, 84, 2, 1); box('#4c4a46', 20, 170, 216, 3); for (let q = 0; q < 24; q++) box('#55534e', 22 + q * 9, 172, 3, 74); box('#55534e', 20, 168, 216, 5); }
    else if (k % 5 === 1) glass(38, 74, 180, 100, 4, 1);
    else if (k % 5 === 2) { glass(30, 70, 84, 112, 2, 2); glass(142, 70, 84, 112, 2, 2); box('#cfcabd', 24, 60, 208, 8); }
    else if (k % 5 === 3) { glass(52, 66, 152, 132, 3, 2); for (let q = 0; q < 9; q++) box('rgba(210,208,200,.85)', 52, 70 + q * 14, 152, 3); }
    else { for (let q = 0; q < 11; q++) for (let p = 0; p < 9; p++) box('#4b4741', 28 + q * 18, 66 + p * 18, 11, 11); }
    if (k % 3 === 1) ac(180, 196); if (k % 7 === 2) ac(30, 200); stain(); });
  // ชั้นล่าง: ประตูม้วน ร้านกระจก โรงรถ
  for (let i = 0; i < COLS; i++) cell(i, 3, () => { wall(); const k = i % 4;
    if (k === 0 || k === 3) { box(['#8d9498', '#7f8a86', '#9a9184'][i % 3], 18, 52, 220, 204); for (let q = 0; q < 34; q++) { box('rgba(0,0,0,.22)', 18, 54 + q * 6, 220, 2); box('rgba(255,255,255,.16)', 18, 57 + q * 6, 220, 1.5); } box('#4c5052', 120, 236, 16, 6); }
    else if (k === 1) { glass(18, 56, 220, 196, 4, 1); box('#e9e6de', 112, 130, 3, 40); for (let q = 0; q < 7; q++) box(`hsl(${R() * 360},45%,${40 + R() * 30}%)`, 24 + R() * 190, 120 + R() * 80, 14 + R() * 22, 16 + R() * 30); }
    else { box('#33302c', 18, 52, 220, 204); for (let q = 0; q < 12; q++) box(`hsl(${20 + R() * 200},${15 + R() * 30}%,${18 + R() * 28}%)`, 22 + R() * 190, 110 + R() * 100, 16 + R() * 34, 30 + R() * 60); }
    box(['#2f6f8f', '#a5402f', '#e2c14a', '#3f7d4f', '#d9d5ca', '#7a2f3a', '#31527f', '#e07b2c'][i], 10, 22, 236, 26); for (let q = 0; q < 9; q++) box('rgba(255,255,255,.75)', 40 + q * 19, 30, 11, 10); stain(18, 0.14); });
  // แถวบน: 0-1 ผนังทึบ 2 ผนังมีหน้าต่างเล็ก 3 ดาดฟ้า 4 กระเบื้องหลังคา 5 เมทัลชีท 6 ผนังบ้านมีหน้าต่าง 7 ผนังบ้านมีประตู
  for (const i of [0, 1, 2]) cell(i, 0, () => { box('#d6d1c5', 0, 0, CELL, CELL); box('rgba(0,0,0,.08)', 0, 0, CELL, 6); if (i === 2) { glass(60, 90, 50, 44, 2, 1); glass(150, 90, 50, 44, 2, 1); } stain(44, 0.16); });
  cell(3, 0, () => { box('#a39f95', 0, 0, CELL, CELL); stain(60, 0.25); });
  cell(4, 0, () => { box('#a79c92', 0, 0, CELL, CELL); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = 130 + R() * 60; x.fillStyle = `rgb(${v},${v * 0.97},${v * 0.94})`; x.fillRect(i * 16 + (j % 2) * 8 - 8, j * 16, 15, 15); box('rgba(0,0,0,.45)', i * 16 + (j % 2) * 8 - 8, j * 16 + 13, 15, 3); } stain(30, 0.2); });
  cell(5, 0, () => { box('#b9bcbd', 0, 0, CELL, CELL); for (let i = 0; i < 32; i++) { box('rgba(0,0,0,.28)', i * 8, 0, 2, CELL); box('rgba(255,255,255,.35)', i * 8 + 3, 0, 2, CELL); } for (let i = 0; i < 20; i++) box(`rgba(120,70,40,${R() * 0.25})`, R() * CELL, R() * CELL, 4 + R() * 20, 20 + R() * 90); });
  cell(6, 0, () => { box('#e3dfd6', 0, 0, CELL, CELL); glass(70, 84, 116, 96, 3, 1); box('#bdb7aa', 0, 236, CELL, 20); stain(20, 0.1); });
  cell(7, 0, () => { box('#e3dfd6', 0, 0, CELL, CELL); glass(26, 84, 70, 96, 2, 1); box('#6b4a33', 140, 84, 74, 172); box('#4f3625', 176, 84, 3, 172); box('#bdb7aa', 0, 236, 140, 20); stain(20, 0.1); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function town() {
  const R = rng(77), pos = [], nor = [], uv = [], col = [], c = new THREE.Color(), pick = (a) => a[Math.floor(R() * a.length)];
  const quad = (p, n, [i, j], tint, fx = 1, fy = 1) => { const u0 = (i + 0.008) / COLS, u1 = (i + 0.008 + 0.984 * fx) / COLS, v1 = 1 - (j + 0.008) / ROWS, v0 = 1 - (j + 0.008 + 0.984 * fy) / ROWS, U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k]); nor.push(...n); uv.push(...U[k]); col.push(tint.r, tint.g, tint.b); } };
  /** ตึก: มุม (x,z) หน้าหันทิศ d [dx,dz], กว้าง w = จำนวนคูหา × bay */
  const block = (x, z, d, bays, bay, depth, floors, paint, o = {}) => {
    const s = [-d[1], d[0]], fh = 3.35, w = bays * bay, H = floors * fh, P = (a, b, y) => [x + s[0] * a + d[0] * b, y, z + s[1] * a + d[1] * b], n = (a, b) => [s[0] * a + d[0] * b, 0, s[1] * a + d[1] * b], g = c.clone().set(paint), dim = g.clone().multiplyScalar(0.9);
    const up = Math.floor(R() * 16), per = R() < 0.35;
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) { const k = per ? Math.floor(R() * 16) : (up + f * 0) % 16, cell = f === 0 && !o.noShop ? [Math.floor(R() * 8), 3] : [k % 8, 1 + Math.floor(k / 8)], a0 = -w / 2 + i * bay, a1 = a0 + bay;
      quad([P(a1, 0, f * fh), P(a0, 0, f * fh), P(a0, 0, (f + 1) * fh), P(a1, 0, (f + 1) * fh)], n(0, 1), cell, g);
      const kb = Math.floor(R() * 16); quad([P(a0, -depth, f * fh), P(a1, -depth, f * fh), P(a1, -depth, (f + 1) * fh), P(a0, -depth, (f + 1) * fh)], n(0, -1), f ? [kb % 8, 1 + (kb >> 3)] : [0, 0], dim);
      // กันสาดและแผ่นพื้นยื่น ให้มีเงาจริง
      if (f) { const e = f === 1 ? 1.5 : 0.55, y = f * fh; quad([P(a1, 0, y), P(a0, 0, y), P(a0, e, y - (f === 1 ? 0.25 : 0)), P(a1, e, y - (f === 1 ? 0.25 : 0))].reverse(), [0, 1, 0], f === 1 && R() < 0.5 ? [5, 0] : [3, 0], g, 1, 0.3); quad([P(a0, e, y - 0.3), P(a1, e, y - 0.3), P(a1, e, y), P(a0, e, y)].map((q) => q).reverse(), n(0, 1), [0, 0], dim, 1, 0.05); } }
    const nb = Math.max(1, Math.round(depth / 4.5)); for (let f = 0; f < floors; f++) for (let i = 0; i < nb; i++) for (const q of [-1, 1]) { const b0 = -depth + (i / nb) * depth, b1 = -depth + ((i + 1) / nb) * depth, a = (q * w) / 2, V = [P(a, b0, f * fh), P(a, b1, f * fh), P(a, b1, (f + 1) * fh), P(a, b0, (f + 1) * fh)]; quad(q > 0 ? V : [V[1], V[0], V[3], V[2]], n(q, 0), [R() < 0.3 && f ? 2 : Math.floor(R() * 2), 0], dim); }
    const pz = 0.9; quad([P(-w / 2, 0, H), P(w / 2, 0, H), P(w / 2, -depth, H), P(-w / 2, -depth, H)].reverse(), [0, 1, 0], [3, 0], c.clone().setScalar(0.95));
    for (const [A, B, N] of [[P(w / 2, 0, H), P(-w / 2, 0, H), n(0, 1)], [P(-w / 2, -depth, H), P(w / 2, -depth, H), n(0, -1)], [P(w / 2, -depth, H), P(w / 2, 0, H), n(1, 0)], [P(-w / 2, 0, H), P(-w / 2, -depth, H), n(-1, 0)]]) { quad([A, B, [B[0], H + pz, B[2]], [A[0], H + pz, A[2]]], N, [1, 0], dim, 1, 0.25); const q = 0.14, I = (p, y) => [p[0] - N[0] * q, y, p[2] - N[2] * q]; quad([I(B, H), I(A, H), I(A, H + pz), I(B, H + pz)], N.map((v) => -v), [1, 0], dim, 1, 0.25); quad([[A[0], H + pz, A[2]], [B[0], H + pz, B[2]], I(B, H + pz), I(A, H + pz)], [0, 1, 0], [1, 0], dim, 1, 0.1); }
    for (let i = 0; i < bays; i++) { const r = R(); if (r < 0.45) { const a = -w / 2 + (i + 0.5) * bay, b = -depth * (0.55 + R() * 0.3), q = 0.7, h = 1.7, t = c.clone().set(pick(['#d8dadb', '#3b5f8c', '#c9ccce', '#8e9396'])); prism(P(a, b, H + 0.4), q, h, t); } else if (r < 0.7) { const a = -w / 2 + (i + 0.5) * bay; gable(P(a, -depth * 0.62, H), s, d, bay * 0.96, depth * 0.55, 2.4, 1.0, c.clone().set(pick(['#8f9698', '#5d7f9a', '#9c5a45', '#b9bcbd'])), [5, 0], dim); } }
  };
  const prism = (p, r, h, t) => { const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, A = [p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r], B = [p[0] + Math.cos(b) * r, p[2] + Math.sin(b) * r], m = (a + b) / 2; quad([[B[0], p[1], B[1]], [A[0], p[1], A[1]], [A[0], p[1] + h, A[1]], [B[0], p[1] + h, B[1]]], [Math.cos(m), 0, Math.sin(m)], [1, 0], t, 0.1, 0.4); quad([[B[0], p[1] + h, B[1]], [A[0], p[1] + h, A[1]], [p[0], p[1] + h * 1.12, p[2]], [p[0], p[1] + h * 1.12, p[2]]], [0, 1, 0], [1, 0], t, 0.1, 0.1); } };
  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  /** บ้านหรือเพิงหลังคาจั่ว: o = กลางบ้านที่พื้น */
  const gable = (o, s, d, w, dp, h, rise, rt, rc, wt, over = 0.5, house = false) => {
    const P = (a, b, y) => [o[0] + s[0] * a + d[0] * b, o[1] + y, o[2] + s[1] * a + d[1] * b], a = w / 2, b = dp / 2, N = (p, q) => [s[0] * p + d[0] * q, 0, s[1] * p + d[1] * q], fl = house ? Math.max(1, Math.round(h / 3)) : 1;
    for (const [p0, p1, n, L] of [[[a, b], [-a, b], N(0, 1), w], [[-a, -b], [a, -b], N(0, -1), w], [[a, -b], [a, b], N(1, 0), dp], [[-a, b], [-a, -b], N(-1, 0), dp]]) { const k = house ? Math.max(1, Math.round(L / 4)) : 1; for (let f = 0; f < fl; f++) for (let i = 0; i < k; i++) { const u = (t) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], A = u(i / k), B = u((i + 1) / k), y0 = (h * f) / fl, y1 = (h * (f + 1)) / fl; quad([P(...A, y0), P(...B, y0), P(...B, y1), P(...A, y1)], n, house ? [f === 0 && R() < 0.3 ? 7 : R() < 0.7 ? 6 : 0, 0] : [1, 0], wt); } }
    const e = over, slope = rise / b, y0 = h - slope * e;
    for (const q of [1, -1]) { const A = P(-a - e, q * (b + e), y0), B = P(a + e, q * (b + e), y0), C = P(a + e, 0, h + rise), D = P(-a - e, 0, h + rise), v = q > 0 ? [B, A, D, C].reverse() : [A, B, C, D].reverse(); let n = unit(cross(sub(v[1], v[0]), sub(v[2], v[0]))); if (n[1] < 0) n = n.map((z) => -z); const kx = Math.max(1, Math.round((w + 2 * e) / 4)); for (let i = 0; i < kx; i++) { const L = (p, r, t) => p.map((z, m) => z + (r[m] - z) * t), a0 = L(A, B, i / kx), b0 = L(A, B, (i + 1) / kx), c0 = L(D, C, (i + 1) / kx), d0 = L(D, C, i / kx); quad([a0, b0, c0, d0], n, rc, rt); } }
    for (const q of [1, -1]) quad([P(q * a, b, h), P(q * a, -b, h), P(q * a, 0, h + rise), P(q * a, 0, h + rise)], N(q, 0), [0, 0], wt, 1, 0.3);
  };
  const house = (x, z) => { const ry = pick([0, 1, 2, 3]), d = [[0, 1], [1, 0], [0, -1], [-1, 0]][ry], s = [-d[1], d[0]], w = 8 + R() * 5, dp = 7 + R() * 4, two = R() < 0.5, wt = c.clone().set(pick(['#efe9dc', '#e6dcc6', '#d8dfd9', '#f1ece4', '#dccbb0', '#c9d3d8'])), rt = c.clone().set(pick(['#a5472f', '#8c4a36', '#6d5a50', '#5f7488', '#4f6b58', '#9a8f84', '#b5603f'])), rc = R() < 0.62 ? [4, 0] : [5, 0];
    gable([x, 0, z], s, d, w, dp, two ? 6 : 3.2, 1.7 + R() * 0.9, rt, rc, wt, 0.8, true); if (R() < 0.6) gable([x + d[0] * (dp / 2 + 1.6), 0, z + d[1] * (dp / 2 + 1.6)], s, d, w * 0.55, 3, 2.7, 0.6, rt, rc, wt, 0.4, false); };
  const paints = ['#f0ebde', '#e9dfc8', '#dfe3e2', '#f2efe8', '#d9c6a3', '#c6d2d6', '#e8c9ae', '#cfd6c4', '#bfc3c4', '#ead9d0'], trees = [], keep = (x, z) => x > -47 && x < 78 && z > -84 && z < 62;
  // แถวตึกแถวริมถนน: [จาก, ถึง, แนวหน้า, แกน, ทิศหน้า]
  const row = (a, b, front, axis, d) => { let t = a; while (t < b - 8) { if (R() < 0.13) { trees.push(axis ? [front - d[0] * 5, t + 3] : [t + 3, front - d[1] * 5]); t += 7; continue; } const bays = 2 + Math.floor(R() * 4), bay = 4, w = bays * bay; if (t + w > b) break; const m = t + w / 2; block(axis ? front : m, axis ? m : front, d, bays, bay, 11 + R() * 4, R() < 0.12 ? 5 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3), pick(paints)); t += w + (R() < 0.3 ? 1.5 + R() * 3 : 0.05); } };
  row(-330, -50, 38.5, 0, [0, -1]); row(56, 330, 38.5, 0, [0, -1]); row(-330, -50, 18.5, 0, [0, 1]); row(82, 330, 18.5, 0, [0, 1]);
  row(-330, -50, -43, 0, [0, -1]); row(82, 330, -43, 0, [0, -1]); row(-330, -50, -60, 0, [0, 1]); row(50, 330, -60, 0, [0, 1]);
  row(-300, -62, -49, 1, [1, 0]); row(-26, 2, -49, 1, [1, 0]); row(-300, -92, -28, 1, [-1, 0]);
  row(-30, 60, 66, 0, [0, -1]); row(-26, 44, -88, 0, [0, 1]);
  // บ้านเดี่ยวด้านในบล็อก
  for (let x = -320; x <= 320; x += 17) for (let z = -320; z <= 320; z += 17) { const X = x + R() * 5, Z = z + R() * 5; if (keep(X, Z) || (Z > -76 && Z < 58 && (Math.abs(Z - 28) < 30 || Math.abs(Z + 51) < 30)) || (X > -68 && X < -10 && Z < 0) || (X > -68 && X < -28) || (X > -36 && X < 66 && Z > 50 && Z < 84) || (X > -30 && X < 50 && Z < -84 && Z > -106)) continue;
    const r = R(); if (r < 0.62) house(X, Z); else if (r < 0.7) block(X, Z, pick([[0, 1], [1, 0], [0, -1]]), 3, 4, 10, 3 + Math.floor(R() * 4), pick(paints), { noShop: true }); if (R() < 0.75) trees.push([X + 8, Z + 7]); }
  // อาคารเพื่อนบ้านทางขวา หลังคาแดงสองชั้น
  block(58, -6, [-1, 0], 9, 4, 10, 2, '#efece3', { noShop: true }); gable([63, 6.7, -6], [0, 1], [-1, 0], 37, 11, 0.4, 2.6, c.clone().set('#a2432e'), [4, 0], c.clone().set('#efece3'), 1.1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); mat.name = 'town'; mat.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const m = new THREE.Mesh(g, mat); m.name = 'town'; m.castShadow = m.receiveShadow = true; return { mesh: m, trees };
}
