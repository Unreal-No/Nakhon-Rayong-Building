// ฝ่ายภูมิทัศน์: ลาน ถนน รั้วผูกผ้า ธง ต้นไม้ เสาไฟ รถ และบ้านเรือนรอบข้าง
import * as THREE from 'three';
import { Kit, rng, arc } from './kit.js';
import { plant, hero } from './trees.js';
import { carParts } from './cars.js';
import { town } from './town.js';

// ส่วนที่เป็นตัวอาคาร: ใบไม้และกิ่งห้ามทะลุเข้าไป
const indoors = (x, y, z) => y < 21 && ((x > -18.2 && x < 16.5 && z > -9.5 && z < 6.3) || (x > -20.9 && x < 19.6 && z > -33 && z <= -9.2));

export function buildSite() {
  const g = new THREE.Group(), k = new Kit(5), R = rng(21);
  ground(k); fence(k); street(k); cars(k, R); yard(k); k.build(g);
  const T = town(); g.add(T.mesh);
  // ก้ามปูใหญ่ข้างอาคารและไม้ใหญ่หน้าตึก
  g.add(hero(['rain', -25.4, -1, 0.74, 0.86, 0.4], indoors), hero(['rain', 29.2, 3.5, 0.6, 0.52, 2.2, 0.92], indoors), hero(['rain', 28, -33, 0.58, 0.5, 4.0, 0.95], indoors));
  const near = [['mid', -26.4, 12.5, 0.55, 0.62, 1, 1.05], ['round', -26.5, -40, 0.55, 0.62, 2], ['rain', -53.5, 24, 0.5, 0.55, 3], ['mid', -52, -8, 0.7, 0.8, 4], ['round', -51, -38, 0.62, 0.75, 5], ['rain', 48, 50, 0.5, 0.56, 0.3], ['mid', 26, 52, 0.62, 0.72, 1.4, 0.95], ['round', -27, 54, 0.66, 0.74, 2.4],
    ['mid', 46, 12, 0.66, 0.78, 3.4], ['round', 45, -16, 0.66, 0.8, 4.1, 1.05], ['mid', 46, -32, 0.72, 0.8, 5.5], ['rain', 27, -68, 0.5, 0.52, 1.1], ['mid', -29, -64, 0.68, 0.8, 2.6], ['round', 44, -64, 0.66, 0.8, 0.9], ['mid', 7, 58, 0.5, 0.6, 2.1], ['round', 38, 15.5, 0.42, 0.5, 2.9], ['mid', -7, -75, 0.6, 0.7, 2.0]];
  g.add(plant(near));
  const far = T.trees.map(([x, z], i) => [i % 2 ? 'farA' : 'farB', x, z, 0.4 + R() * 0.45, 0.55 + R() * 0.5, R() * 6.28, 0.75 + R() * 0.35]);
  for (let i = 0; i < 260; i++) { const a = R() * 6.2832, r = 320 + R() * 190; far.push([i % 2 ? 'farA' : 'farB', Math.cos(a) * r, Math.sin(a) * r, 0.7 + R() * 0.6, 1.1 + R() * 0.9, R() * 6.28, 0.7 + R() * 0.3]); }
  // ไกลออกไปใช้ต้นแบบเบา (ใบน้อยลงแต่ใหญ่ขึ้น) และไม่ต้องทอดเงา ตอนส่งฉากให้ Blender ใช้ต้นเต็มทั้งหมด
  const full = new URLSearchParams(location.search).has('dump'), lod = full ? 1e9 : innerWidth < 800 ? 85 : 130, r = (t) => Math.hypot(t[1], t[2] + 10), mid = far.filter((t) => r(t) < lod);
  g.add(plant(mid.filter((t) => r(t) < 75)), plant(mid.filter((t) => r(t) >= 75), { shadow: false }), plant(far.filter((t) => r(t) >= lod).map(([k, ...q]) => [k + 'L', ...q]), { shadow: false, wood: false }));
  g.add(shrubs(), palms(), flags());
  return g;
}

function ground(k) {
  k.box('grass', -700, 700, -0.6, -0.14, -700, 700);
  k.box('concrete', -330, -45, -0.4, -0.09, -46, 21); k.box('concrete', 75, 330, -0.4, -0.09, -46, 21); k.box('concrete', -330, 330, -0.4, -0.09, 36, 66); k.box('concrete', -330, 330, -0.4, -0.09, -90, -56);
  k.box('paving', -30, 30, -0.3, 0, -44, 19.4); k.box('paving', 34, 57, -0.4, -0.02, -40, 19.4); k.box('paving', -24, 54, -0.4, -0.03, 37, 60); k.box('paving', -24, 48, -0.4, -0.03, -84, -58.5);
  k.box('grass', -29.4, -21.4, -0.1, 0.12, -20, 17.5); k.box('concrete', -21.4, -21.1, 0, 0.18, -8.5, 17.5);
  k.box('grass', 22, 29.4, -0.1, 0.12, -40, 13); k.box('concrete', 21.8, 22, 0, 0.18, -40, 13);
  k.box('grass', -29.4, -22, -0.1, 0.12, -43, -24);
  k.box('grass', 30.4, 38, -0.1, 0.08, -40, 19); k.box('grass', 42, 50, -0.1, 0.1, -38, 17); k.box('concrete', 41.85, 42, 0, 0.16, -38, 17);
  k.box('grass', -26, 56, -0.1, 0.09, 50, 61); k.box('grass', -24, 48, -0.1, 0.09, -83, -74);
  // ถนนหน้า ข้างซ้าย และหลัง
  k.box('concrete', -330, 330, -0.3, 0.02, 19.4, 22.5); k.box('asphalt', -700, 700, -0.3, -0.06, 22.5, 34); k.box('concrete', -330, 330, -0.3, 0.02, 34, 36.5);
  k.box('asphalt', -45, -33, -0.3, -0.065, -700, 22.5); k.box('concrete', -33, -30, -0.3, 0.015, -44, 22.4); k.box('concrete', -48, -45, -0.3, 0.015, -330, 22.4);
  k.box('asphalt', -700, 700, -0.3, -0.07, -56, -47); k.box('concrete', -33, 30, -0.3, 0.01, -47, -44); k.box('asphalt', 74, 82, -0.3, -0.072, -700, 700);
  for (let x = -300; x < 300; x += 6) { if (x < -46 || x > -33) k.box('paint', x, x + 3, -0.1, -0.045, 28.15, 28.3); if (Math.abs(x) < 200) k.box('paint', x, x + 3, -0.1, -0.055, -51.6, -51.45); }
  for (const z of [22.85, 33.5]) k.box('paint', -300, 300, -0.1, -0.046, z, z + 0.12);
  for (let z = -240; z < 16; z += 6) k.box('paint', -39.1, -38.95, -0.1, -0.05, z, z + 3);
  for (let i = 0; i < 9; i++) k.box('paint', 12 + i * 0.95, 12.5 + i * 0.95, -0.1, -0.05, 23.2, 26.4);
  for (let i = 0; i <= 7; i++) k.box('paint', -12 + i * 2.7, -11.9 + i * 2.7, 0, 0.012, 13.2, 18.2);
  for (let i = 0; i <= 10; i++) k.box('paint', -14 + i * 2.7, -13.9 + i * 2.7, -0.05, -0.02, -64.5, -59.5);
  // ขอบทางสลับขาวแดงและฝาท่อ
  for (let i = 0; i < 90; i++) { const x = -62 + i * 1.5; if (x > -46 && x < -32) continue; k.box(i % 2 ? 'brick' : 'paint', x, x + 1.49, -0.1, 0.05, 22.42, 22.6); k.box(i % 2 ? 'brick' : 'paint', x, x + 1.49, -0.1, 0.05, 33.9, 34.08); }
  for (const [x, z] of [[-14, 25.2], [22, 31.4], [-38, -6], [6, -49]]) k.cyl('steel', x, z, -0.1, -0.052, 0.38, 26);
}

// รั้ว: ช่วงเสา-ลูกกรง-ผ้าผูก
const RUNS = [[[-30, 19], [12, 19], 'brick'], [[21, 19], [30, 19], 'brick'], [[-30, -44], [-30, 19], 'picket'], [[-30, -44], [30, -44], 'picket'], [[30, -44], [30, 19], 'picket']];
function fence(k) {
  for (const [a, b, pier] of RUNS) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 4.2), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const at = (s) => [a[0] + d[0] * s, a[1] + d[1] * s];
    for (let i = 0; i <= n; i++) { const [x, z] = at((L * i) / n), w = pier === 'brick' ? 0.42 : 0.16; k.box(pier, x - w, x + w, 0, pier === 'brick' ? 2.1 : 1.9, z - w, z + w); }
    const [p, q] = [at(0), at(L)], rail = (y, r) => k.bar('picket', [p[0], y, p[1]], [q[0], y, q[1]], r, 4);
    rail(0.35, 0.035); rail(1.4, 0.035);
    k.box('concrete', Math.min(p[0], q[0]) - 0.1, Math.max(p[0], q[0]) + 0.1, 0, 0.25, Math.min(p[1], q[1]) - 0.1, Math.max(p[1], q[1]) + 0.1);
    for (let s = 0.3; s < L; s += 0.24) { const [x, z] = at(s); k.box('picket', x - 0.018, x + 0.018, 0.2, 1.62, z - 0.018, z + 0.018); }
    for (let i = 0; i < n; i++) k.add(i % 2 ? 'drapeV' : 'drapeW', swag(at((L * i) / n), at((L * (i + 1)) / n), d));
  }
}

/** ผ้าระบายขึงระหว่างเสาสองต้น: รวบที่เสา ท้องผ้าหย่อน มีจีบ */
function swag(a, b, d) {
  const g = new THREE.PlaneGeometry(1, 1, 30, 14), p = g.attributes.position, R = rng(Math.floor(a[0] * 31 + a[1] * 17 + 900)), ph = [R() * 6, R() * 6, 0.85 + R() * 0.3];
  for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, v = 0.5 - p.getY(i), s = Math.sin(Math.PI * t), y = 1.84 - v * (0.1 + 0.36 * s ** 0.8 * ph[2]) - 0.20 * s * (0.35 + 0.65 * v), f = 0.16 + (0.03 + 0.05 * s) * Math.sin(v * 15 + s * 3 + ph[0]) + 0.035 * s * Math.sin(t * 21 + v * 6 + ph[1]) + 0.05 * s * v;
    p.setXYZ(i, a[0] + (b[0] - a[0]) * t + d[1] * f, y, a[1] + (b[1] - a[1]) * t + d[0] * f); }
  g.computeVertexNormals(); return g;
}

function street(k) {
  const poles = [[-49, 21.2], [-24, 21.2], [3, 21.2], [29, 21.2], [56, 21.2], [84, 21.2], [-78, 21.2]], left = [[-31.6, 20.6], [-31.6, -8], [-31.6, -45.5], [-31.6, -75]];
  const wire = (a, b, y, off, sag, r = 0.022) => { let p; for (let i = 0; i <= 8; i++) { const t = i / 8, q = [a[0] + (b[0] - a[0]) * t + off[0], y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + off[1]]; if (p) k.bar('cable', p, q, r, 3); p = q; } };
  const run = (ps, dir) => ps.forEach((p, i) => {
    k.box('concrete', p[0] - 0.15, p[0] + 0.15, 0, 10.5, p[1] - 0.15, p[1] + 0.15);
    k.box('frame', p[0] - (dir ? 0.06 : 1.1), p[0] + (dir ? 0.06 : 1.1), 9.6, 9.75, p[1] - (dir ? 1.1 : 0.06), p[1] + (dir ? 1.1 : 0.06));
    if (i) for (let j = 0; j < 14; j++) { const top = j < 3, o = top ? (j - 1) * 0.95 : 0.2 + (j % 3) * 0.05; wire(ps[i - 1], p, top ? 9.9 : 6.15 + (j - 3) * 0.115 + (j > 9 ? 0.6 : 0), dir ? [0, o] : [o, 0], top ? 0.35 : 0.42 + ((j * 7) % 5) * 0.13, top ? 0.022 : 0.014 + (j % 3) * 0.006); }
  });
  run(poles.sort((a, b) => a[0] - b[0]), true); run(left, false);
  // ขดสายสื่อสาร ไฟส่องป้าย และกล่อง CCTV บนเสาหน้าตึก ตามภาพถ่าย
  const coil = (x, y, r, z = 21) => { for (let j = 0; j < 5; j++) { const a = arc(0, 0, r + j * 0.03, 0, 360, 14); for (let i = 1; i < a.length; i++) k.bar('cable', [x + a[i - 1][0], y + a[i - 1][1], z - j * 0.03], [x + a[i][0], y + a[i][1], z - j * 0.03], 0.02, 3); } };
  coil(-24, 6.2, 0.34); coil(1.6, 6.5, 0.36, 21.35); coil(2.3, 5.9, 0.28, 21.3); coil(4.3, 6.35, 0.33, 21.35); coil(28.2, 6.3, 0.3, 21.3);
  for (const [x, y, t] of [[1.9, 7.2, 0.3], [4.1, 7.15, -0.3], [3.9, 5.3, -0.5], [2.2, 5.35, 0.5]]) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, t, 0)).setPosition(x, y, 20.85); k.box('frame', -0.21, 0.21, -0.15, 0.15, -0.05, 0.05, M); k.box('lens', -0.18, 0.18, -0.12, 0.12, -0.06, -0.05, M); k.bar('steel', [x, y, 20.88], [3, y - 0.1, 21.15], 0.02, 4); }
  k.box('picket', 2.72, 3.28, 3.1, 4.3, 21.36, 21.6); k.box('steel', 2.84, 3.16, 2.2, 2.9, 21.36, 21.52);
  // หม้อแปลงด้านหลัง
  k.box('steel', 19, 20.4, 5, 6.7, -46, -45); k.box('concrete', 17.8, 21.6, 4.7, 5, -46.2, -44.8); for (const x of [18, 21.4]) k.box('concrete', x - 0.16, x + 0.16, 0, 11, -45.7, -45.3);
}

function yard(k) {
  // ไม้กั้นและแบริเออร์หน้าทางลงที่จอดรถ
  k.box('hazard', -16.1, -15.6, 0, 1.1, -2.2, -1.7);
  for (let i = 0; i < 8; i++) k.box(i % 2 ? 'hazard' : 'picket', -20.6 + i * 0.56, -20.04 + i * 0.56, 0.95, 1.07, -1.98, -1.9);
  for (let i = 0; i < 4; i++) { const z = 3 + i * 1.75; k.box('hazard', -20.95, -20.45, 0, 0.35, z, z + 1.6); k.box('hazard', -20.83, -20.57, 0.35, 1.0, z, z + 1.6); }
  // เสาธง และแปลงไม้ดอก
  k.cyl('steel', 27.5, 15.5, 0, 14, 0.07, 10, 0.04); k.plan('concrete', arc(27.5, 15.5, 1.6, 0, 360, 28).slice(1), 0, 0.35);
  k.plan('concrete', arc(9.5, 10.5, 2.6, 0, 360, 32).slice(1), 0, 0.3); k.plan('grass', arc(9.5, 10.5, 2.4, 0, 360, 32).slice(1), 0.3, 0.38);
  k.box('picket', -23.6, -21.8, 0.5, 0.6, 5.2, 5.7); for (const x of [-23.3, -22.2]) k.box('concrete', x, x + 0.2, 0.1, 0.5, 5.25, 5.65);
}

function cars(k) {
  const park = (type, paint, x, z, ry) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); for (const [m, g] of carParts(type)) k.add(m === 'body' ? paint : m, g, M, 1); };
  const F = Math.PI / 2;
  park('pickup', 'carG', -10.6, 15.6, F); park('suv', 'carW', -7.9, 15.8, F); park('sedan', 'carS', -2.5, 15.7, -F); park('pickup', 'carW', 0.2, 15.6, F); park('hatch', 'carR', 5.6, 15.9, F);
  park('sedan', 'carW', -5.5, 25.3, Math.PI); park('suv', 'carB', 25.5, 25.3, Math.PI); park('pickup', 'carN', -62, 31.2, 0); park('hatch', 'carW', 66, 25.2, Math.PI);
  park('suv', 'carS', -36, -25, F); park('sedan', 'carN', 3.5, -53.6, 0); park('suv', 'carW', -3, -36.6, F); park('pickup', 'carR', 6, -36.9, F); park('hatch', 'carS', 11, -36.7, F);
  park('sedan', 'carS', 1.3, -62, -F); park('pickup', 'carG', 6.7, -62, -F); park('suv', 'carW', -6.8, -62, F); park('sedan', 'carB', 38, 42, 0.1); park('hatch', 'carW', 45.5, 42.4, 3.1); park('pickup', 'carS', 53, -6, 0); park('suv', 'carN', 53, 4, 0); park('sedan', 'carW', 53, -14, 0);
}

function palms() {
  const spots = [[-19.9, -6.4, 0.8], [-22, -24, 1.2], [-22.5, -29, 1.3], [-21.8, -14, 1], [-23, -19, 1.2], [21, -30, 1.2], [20.6, 3, 0.8], [7.6, 9.4, 0.7], [-23.5, 8, 0.9], [23, -14, 1]], pos = [], col = [], R = rng(9), c = new THREE.Color();
  for (const [x, z, s] of spots) for (let i = 0; i < 22; i++) {
    const a = R() * 6.28, el = 0.45 + R() * 1.0, L = (1.9 + R()) * s, tip = [], hue = c.setHSL(0.23 + R() * 0.05, 0.5, 0.2 + R() * 0.12).toArray();
    for (let j = 0; j <= 18; j++) { const t = j / 18; tip.push(new THREE.Vector3(x + Math.cos(a) * L * t * Math.cos(el * 0.7), 0.25 + L * (Math.sin(el) * t * 1.4 - 0.75 * t * t), z + Math.sin(a) * L * t * Math.cos(el * 0.7))); }
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), tri = (...v) => { if (v.some((q) => indoors(q.x, q.y, q.z))) return; for (const q of v) { pos.push(q.x, q.y, q.z); col.push(...hue); } };
    for (let j = 0; j < 18; j++) { const w = 0.012 * s; tri(tip[j].clone().addScaledVector(side, w), tip[j].clone().addScaledVector(side, -w), tip[j + 1]); if (j < 2) continue;
      // ใบย่อยสองท่อน ปลายลู่ลง
      for (const e of [-1, 1]) for (const h of [0, 0.5]) { const p = tip[j].clone().lerp(tip[j + 1], h), dir = tip[j + 1].clone().sub(tip[j]).normalize(), len = 0.52 * s * Math.sin((Math.PI * (j + h)) / 19.5 + 0.25), m = p.clone().addScaledVector(side, e * len * 0.5).addScaledVector(dir, len * 0.3).setY(p.y + 0.05 * s), q = m.clone().addScaledVector(side, e * len * 0.42).addScaledVector(dir, len * 0.28).setY(p.y - 0.10 * s), b = dir.clone().multiplyScalar(0.02 * s); tri(p.clone().add(b), p.clone().sub(b), m); tri(m.clone().add(b), m.clone().sub(b), p); tri(m.clone().add(b), m.clone().sub(b), q); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 })); m.material.name = m.name = 'palm'; m.castShadow = m.receiveShadow = true; return m;
}

function shrubs() {
  const R = rng(31), list = [], put = (x, z, s, t, y = 0.05) => list.push(['bush', x, z, s * (0.8 + R() * 0.3), s * (0.85 + R() * 0.35), R() * 6.28, t, y]);
  for (let i = 0; i < 20; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 1.9; put(9.5 + Math.cos(a) * r, 10.5 + Math.sin(a) * r, 0.34, 1.35 + R() * 0.3, 0.45); }
  for (let z = -20; z < -9; z += 1.1) put(-21.9 + R() * 0.3, z, 0.42, 0.9 + R() * 0.5);
  for (let z = 6; z < 17; z += 1.2) put(-22.3 - R() * 0.4, z, 0.36, 1 + R() * 0.5);
  for (let z = -26; z < 1; z += 1.25) put(20.1, z, 0.34, 0.9 + R() * 0.4, 0);
  for (let z = -36; z < 12; z += 2.1) put(29 - R() * 0.3, z, 0.4, 0.8 + R() * 0.4);
  return plant(list, { wood: false });
}

function flags() {
  const c = document.createElement('canvas'); c.width = 180; c.height = 120; const x = c.getContext('2d');
  [['#a51931', 0, 120], ['#f4f5f8', 20, 80], ['#2d2a4a', 40, 40]].forEach(([f, y, h]) => { x.fillStyle = f; x.fillRect(0, y, 180, h); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1.35, 0.9, 14, 1).translate(0.68, 0, 0), mat = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 });
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 4.5) * 0.13 * x); p.setY(i, p.getY(i) - x * x * 0.12); } geo.computeVertexNormals(); }
  const time = { value: 0 }; g.userData.time = time;
  mat.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=(sin(position.x*4.5-uT*4.)-sin(position.x*4.5))*.13*position.x;'); };
  const poles = new Kit();
  const put = (px, pz, y, s, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, y, pz); m.scale.setScalar(s); m.rotation.y = ry; g.add(m); };
  for (const [px, pz, ry] of [[-25.8, 19.2, 0], [-9, 19.2, 0], [3.6, 19.2, 0], [30, 19.2, 0], [-30.2, 6, 1.4], [-30.2, -10, 1.4], [-30.2, -27, 1.4], [-13, -44.2, 0.2], [4, -44.2, 0.2], [17, -44.2, 0.2]]) { poles.bar('frame', [px, 1, pz], [px, 3.5, pz], 0.025, 5); put(px, pz, 3.0, 1, ry); }
  put(27.55, 15.5, 12.7, 2.1, -0.4); poles.build(g); return g;
}
