// ฝ่ายภูมิทัศน์: ลาน ถนน รั้วผูกผ้า ธง ต้นไม้ เสาไฟ รถ และบ้านเรือนรอบข้าง
import * as THREE from 'three';
import { Kit, rng, arc } from './kit.js';

export function buildSite() {
  const g = new THREE.Group(), k = new Kit(5), R = rng(21);
  ground(k); fence(k); street(k); cars(k, R); yard(k);
  const leaves = [];
  bigTree(k, leaves, -25.2, -1, 13.5, 9.5, 3); bigTree(k, leaves, 28, 3.5, 12.5, 5.5, 8); bigTree(k, leaves, 27, -32, 12, 5.5, 13);
  for (const [x, z, h, r] of [[-26, 12.5, 7, 3], [-26.5, -40, 7, 3], [-52, 22, 9, 5], [-54, -8, 10, 5], [-52, -40, 9, 5], [47, 40, 10, 5.5], [20, 44, 9, 5], [-22, 45, 9, 5], [56, -22, 10, 5], [44, -38, 9, 5], [26, -66, 9, 5], [-30, -64, 10, 5]]) bigTree(k, leaves, x, z, h, r, x * 7 + z);
  k.build(g);
  g.add(leafMesh(leaves.filter((e) => !indoors(e.p.x, e.p.z))), palms(), shrubs(), town(), flags());
  return g;
}

function ground(k) {
  k.box('grass', -400, 400, -0.6, -0.12, -400, 400);
  k.box('paving', -30, 30, -0.3, 0, -44, 19.4);
  k.box('grass', -29.4, -21.4, -0.1, 0.12, -20, 17.5); k.box('concrete', -21.4, -21.1, 0, 0.18, -8.5, 17.5);
  k.box('grass', 22, 29.4, -0.1, 0.12, -40, 13); k.box('concrete', 21.8, 22, 0, 0.18, -40, 13);
  k.box('grass', -29.4, -22, -0.1, 0.12, -43, -24);
  // ถนนหน้า ข้างซ้าย และหลัง
  k.box('concrete', -160, 160, -0.3, 0.02, 19.4, 22.5); k.box('asphalt', -400, 400, -0.3, -0.06, 22.5, 34); k.box('concrete', -160, 160, -0.3, 0.02, 34, 36.5);
  k.box('asphalt', -45, -33, -0.3, -0.065, -400, 22.5); k.box('concrete', -33, -30, -0.3, 0.015, -44, 22.4);
  k.box('asphalt', -400, 400, -0.3, -0.07, -56, -47); k.box('concrete', -33, 30, -0.3, 0.01, -47, -44);
  for (let x = -150; x < 150; x += 6) { if (x < -46 || x > -33) k.box('paint', x, x + 3, -0.1, -0.045, 28.15, 28.3); k.box('paint', x, x + 3, -0.1, -0.055, -51.6, -51.45); }
  for (let z = -140; z < 16; z += 6) k.box('paint', -39.1, -38.95, -0.1, -0.05, z, z + 3);
  for (let i = 0; i < 9; i++) k.box('paint', 12 + i * 0.95, 12.5 + i * 0.95, -0.1, -0.05, 23.2, 26.4);
  for (let i = 0; i <= 7; i++) k.box('paint', -12 + i * 2.7, -11.9 + i * 2.7, 0, 0.012, 13.2, 18.2);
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
    // ผ้าระบาย
    for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) {
      const c = (t) => { const [x, z] = at((L * (i + t)) / n); return [x + d[1] * 0.2, 1.72 - 0.34 * Math.sin(Math.PI * t), z + d[0] * 0.2]; };
      const A = c(j / 8), B = c((j + 1) / 8); k.bar(i % 2 ? 'drapeV' : 'drapeW', A, B, 0.1 + 0.05 * Math.sin((Math.PI * (j + 0.5)) / 8), 7);
    }
  }
}

function street(k) {
  const poles = [[-49, 21.2], [-24, 21.2], [3, 21.2], [29, 21.2], [56, 21.2], [84, 21.2], [-78, 21.2]], left = [[-31.6, 20.6], [-31.6, -8], [-31.6, -45.5], [-31.6, -75]];
  const wire = (a, b, y, off, sag) => { let p; for (let i = 0; i <= 8; i++) { const t = i / 8, q = [a[0] + (b[0] - a[0]) * t + off[0], y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + off[1]]; if (p) k.bar('cable', p, q, 0.022, 3); p = q; } };
  const run = (ps, dir) => ps.forEach((p, i) => {
    k.box('concrete', p[0] - 0.15, p[0] + 0.15, 0, 10.5, p[1] - 0.15, p[1] + 0.15);
    k.box('frame', p[0] - (dir ? 0.06 : 1.1), p[0] + (dir ? 0.06 : 1.1), 9.6, 9.75, p[1] - (dir ? 1.1 : 0.06), p[1] + (dir ? 1.1 : 0.06));
    if (i) for (let j = 0; j < 7; j++) { const top = j < 3, o = top ? (j - 1) * 0.95 : 0.2; wire(ps[i - 1], p, top ? 9.9 : 6.6 + j * 0.16, dir ? [0, o] : [o, 0], top ? 0.35 : 0.5 + (j % 3) * 0.12); }
  });
  run(poles.sort((a, b) => a[0] - b[0]), true); run(left, false);
  for (let j = 0; j < 5; j++) { const a = arc(0, 0, 0.34 + j * 0.03, 0, 360, 14); for (let i = 1; i < a.length; i++) k.bar('cable', [-24 + a[i - 1][0], 6.2 + a[i - 1][1], 21 - j * 0.03], [-24 + a[i][0], 6.2 + a[i][1], 21 - j * 0.03], 0.02, 3); }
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

function cars(k, R) {
  const mats = ['picket', 'steel', 'frame', 'grey', 'picket', 'steel'];
  const car = (x, z, ry, truck) => {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), m = mats[Math.floor(R() * mats.length)];
    const body = (mat, pts, w) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: w, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 }); g.translate(0, 0, -w / 2); k.add(mat, g, M, 1); };
    body(m, [[-2.3, 0.38], [2.25, 0.38], [2.3, 0.75], [2.05, 0.98], [1.0, 1.08], [-2.25, 1.08]], 1.66);
    body('glass', truck ? [[0.95, 1.08], [0.35, 1.62], [-0.75, 1.62], [-0.9, 1.08]] : [[0.95, 1.08], [0.3, 1.6], [-1.7, 1.62], [-2.15, 1.08]], 1.44);
    k.box(m, truck ? -0.75 : -1.6, 0.25, 1.66, 1.74, -0.66, 0.66, M);
    for (const wx of [-1.45, 1.4]) for (const wz of [-0.82, 0.82]) { const g = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18); g.rotateX(Math.PI / 2); g.translate(wx, 0.36, wz); k.add('cable', g, M);
      const h = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10); h.rotateX(Math.PI / 2); h.translate(wx, 0.36, wz); k.add('steel', h, M); }
  };
  for (const i of [0, 1, 3, 4, 6]) car(-10.6 + i * 2.7, 15.7, Math.PI / 2, i % 3 === 0);
  car(-9, 25.4, Math.PI, 0); car(24, 31.2, 0, 1); car(-58, 31.2, 0, 0); car(-36, -26, Math.PI / 2, 1); car(4, -53.5, 0, 0); car(-3, -36.5, Math.PI / 2, 0); car(6, -36.8, Math.PI / 2, 1);
}

// ── ต้นไม้ ──────────────────────────────────────────────────
function bigTree(k, out, x, z, h, spread, seed) {
  const R = rng(Math.floor(seed * 97 + 5)), tips = [], big = h > 11.5;
  const branch = (p, dir, len, r, d) => {
    const q = p.clone().addScaledVector(dir, len); k.bar('bark', p.toArray(), q.toArray(), r, big ? 9 : 6, r * 0.68);
    if (d === 0) return tips.push(q);
    if (d < 3) tips.push(q);
    const n = 2 + (R() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) { const a = R() * 6.28, s = 0.5 + R() * 0.45; branch(q, dir.clone().add(new THREE.Vector3(Math.cos(a) * s, 0.12 * R(), Math.sin(a) * s)).normalize(), len * (0.72 + R() * 0.2), r * 0.62, d - 1); }
  };
  const base = new THREE.Vector3(x, -0.2, z), tr = big ? 0.75 : 0.28;
  branch(base, new THREE.Vector3(R() * 0.2 - 0.1, 1, R() * 0.2 - 0.1).normalize(), h * 0.3, tr, big ? 4 : 3);
  // จัดยอดให้อยู่ในทรงพุ่มแผ่
  const c = new THREE.Vector3(x, h * 0.72, z);
  const blobs = tips.concat(Array.from({ length: big ? 46 : 16 }, () => { const a = R() * 6.28, q = Math.sqrt(R()); return new THREE.Vector3(x + Math.cos(a) * q * spread, h * (0.62 + 0.36 * (1 - q * q) * R() + 0.06), z + Math.sin(a) * q * spread); }));
  for (const b of blobs) { const n = big ? 26 : 16, br = big ? 1.7 : 1.35;
    const dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz); if (l > spread) { b.x = x + (dx / l) * spread; b.z = z + (dz / l) * spread; }
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3(R() * 2 - 1, (R() * 2 - 1) * 0.55, R() * 2 - 1).normalize().multiplyScalar(br * Math.cbrt(R()) ); const p = b.clone().add(v);
      out.push({ p, n: p.clone().sub(c).setY(Math.max(0.2, p.y - c.y + 1.4)).normalize(), s: 0.9 + R() * 0.8, c: 0.24 + R() * 0.035, l: 0.2 + R() * 0.12 + 0.05 * v.y, q: [R() * 6.28, R() * 6.28, R() * 6.28] }); } }
}

// ใบไม้ที่ยื่นทะลุผนังเข้าไปในอาคาร
const indoors = (x, z) => (x > -17.7 && x < 16 && z > -9.5 && z < 5.6) || (x > -20.4 && x < 16 && z > -32.4 && z <= -9.5);

function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = rng(3);
  for (let i = 0; i < 80; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 98; x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(R() * 6.28);
    const v = 165 + R() * 90; x.fillStyle = `rgb(${v},${v},${v * 0.92})`; x.beginPath(); x.ellipse(0, 0, 15 + R() * 6, 6 + R() * 3, 0, 0, 7); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function leafMesh(list) {
  const geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.7 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=normalize((viewMatrix*vec4(aN,0.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), col = new THREE.Color(), n = new Float32Array(list.length * 3);
  list.forEach((e, i) => { o.position.copy(e.p); o.rotation.set(...e.q); o.scale.setScalar(e.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setHSL(e.c, 0.52, e.l)); n.set(e.n.toArray(), i * 3); });
  geo.setAttribute('aN', new THREE.InstancedBufferAttribute(n, 3)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}

function palms() {
  const spots = [[-19.6, -6.2, 0.8], [-22, -24, 1.2], [-22.5, -29, 1.3], [-21.6, -14, 1], [-23, -19, 1.2], [21, -30, 1.2], [20.6, 3, 0.8], [7.6, 9.4, 0.7]], pos = [];
  const R = rng(9);
  for (const [x, z, s] of spots) for (let i = 0; i < 16; i++) {
    const a = R() * 6.28, el = 0.5 + R() * 0.9, L = (2 + R()) * s, tip = [];
    for (let j = 0; j <= 9; j++) { const t = j / 9; tip.push(new THREE.Vector3(x + Math.cos(a) * L * t * Math.cos(el * 0.7), 0.3 + L * (Math.sin(el) * t * 1.4 - 0.75 * t * t), z + Math.sin(a) * L * t * Math.cos(el * 0.7))); }
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    for (let j = 1; j < 9; j++) for (const e of [-1, 1]) { const p = tip[j], q = tip[j + 1].clone().addScaledVector(side, e * 0.5 * s * Math.sin((Math.PI * j) / 10 + 0.3)).setY(tip[j].y - 0.08 * s), r = tip[j].clone().lerp(tip[j + 1], 0.45); if (!indoors(p.x, p.z) && !indoors(q.x, q.z)) pos.push(...p.toArray(), ...q.toArray(), ...r.toArray()); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#5b8a2c', side: THREE.DoubleSide, roughness: 0.6 })); m.castShadow = true; return m;
}

function shrubs() {
  const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position, R = rng(31);
  for (let i = 0; i < p.count; i++) { const f = 0.86 + 0.28 * Math.abs(Math.sin(p.getX(i) * 13 + p.getY(i) * 17) * Math.cos(p.getZ(i) * 15)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
  g.computeVertexNormals();
  const list = [], col = ['#5c7a2a', '#7f9a2f', '#476b2c', '#b9b52f'];
  for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 2.1; list.push([9.5 + Math.cos(a) * r, 0.55, 10.5 + Math.sin(a) * r, 0.7 + R() * 0.5, 1 + Math.floor(R() * 3)]); }
  for (let z = -20; z < -9; z += 0.75) list.push([-21.6 + R() * 0.3, 0.45, z, 1 + R() * 0.5, Math.floor(R() * 3)]);
  for (let z = 6; z < 17; z += 0.8) list.push([-22 - R() * 0.4, 0.4, z, 0.9 + R() * 0.4, Math.floor(R() * 2)]);
  for (let z = -26; z < 1; z += 0.9) list.push([19.6, 0.35, z, 0.9 + R() * 0.3, Math.floor(R() * 3)]);
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }), list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, s, i], n) => { o.position.set(x, y, z); o.rotation.y = R() * 6; o.scale.set(s, s * 0.9, s); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.set(col[i])); });
  m.castShadow = m.receiveShadow = true; return m;
}

// บ้านเรือนรอบข้าง: ก้อนอาคารอย่างง่าย ไม่อิงบ้านจริง
function town() {
  const R = rng(77), list = [];
  for (let x = -190; x <= 190; x += 15) for (let z = -190; z <= 190; z += 15) {
    if ((x > -66 && x < 52 && z > -92 && z < 52) || Math.abs(z - 28) < 15 || Math.abs(x + 39) < 14 || Math.abs(z + 51) < 13 || R() < 0.2) continue;
    list.push([x + R() * 4, z + R() * 4, 7 + R() * 6, R() < 0.75 ? 3.4 + R() * 4 : 9 + R() * 7, 7 + R() * 5, R()]);
  }
  const g = new THREE.Group(), walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.95 }), list.length);
  const cone = new THREE.ConeGeometry(0.76, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), roofs = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), list.length);
  const o = new THREE.Object3D(), c = new THREE.Color(), wc = ['#d9d3c4', '#cfcabf', '#e2ddd2', '#c9bfae', '#d4d8d6'], rc = ['#8a4a35', '#7b6256', '#9b5b41', '#6c7377', '#84786c'];
  list.forEach(([x, z, w, h, d, r], i) => { o.position.set(x, -0.1, z); o.scale.set(w, h, d); o.updateMatrix(); walls.setMatrixAt(i, o.matrix); walls.setColorAt(i, c.set(wc[Math.floor(r * 5)]));
    o.position.y = h - 0.1; o.scale.set(w * 1.05, h > 8 ? 0.3 : 2.1, d * 1.05); o.updateMatrix(); roofs.setMatrixAt(i, o.matrix); roofs.setColorAt(i, c.set(rc[Math.floor(r * 97) % 5])); });
  g.add(walls, roofs);
  // หมู่ไม้ไกล
  const n = 520, t = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), n);
  for (let i = 0; i < n; i++) { let x, z; do { x = (R() * 2 - 1) * 300; z = (R() * 2 - 1) * 300; } while ((x > -68 && x < 54 && z > -92 && z < 56) || Math.abs(z - 28) < 12 || Math.abs(x + 39) < 11 || Math.abs(z + 51) < 10);
    const s = 2.4 + R() * 3.4; o.position.set(x, s * 0.8, z); o.scale.set(s, s * (0.8 + R() * 0.5), s); o.rotation.y = R() * 6; o.updateMatrix(); t.setMatrixAt(i, o.matrix); t.setColorAt(i, c.setHSL(0.24 + R() * 0.05, 0.36, 0.2 + R() * 0.1)); }
  g.add(t); return g;
}

function flags() {
  const c = document.createElement('canvas'); c.width = 180; c.height = 120; const x = c.getContext('2d');
  [['#a51931', 0, 120], ['#f4f5f8', 20, 80], ['#2d2a4a', 40, 40]].forEach(([f, y, h]) => { x.fillStyle = f; x.fillRect(0, y, 180, h); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1.35, 0.9, 14, 1).translate(0.68, 0, 0), mat = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 });
  const time = { value: 0 }; g.userData.time = time;
  mat.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat w=sin(position.x*4.5-uT*4.)*.13*position.x;transformed.z+=w;transformed.y-=position.x*position.x*.12;'); };
  const poles = new Kit();
  const put = (px, pz, y, s, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, y, pz); m.scale.setScalar(s); m.rotation.y = ry; g.add(m); };
  for (const [px, pz, ry] of [[-25.8, 19.2, 0], [-9, 19.2, 0], [3.6, 19.2, 0], [30, 19.2, 0], [-30.2, 6, 1.4], [-30.2, -10, 1.4], [-30.2, -27, 1.4], [-13, -44.2, 0.2], [4, -44.2, 0.2], [17, -44.2, 0.2]]) { poles.bar('frame', [px, 1, pz], [px, 3.5, pz], 0.025, 5); put(px, pz, 3.0, 1, ry); }
  put(27.55, 15.5, 12.7, 2.1, -0.4); poles.build(g); return g;
}
