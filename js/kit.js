// เครื่องมือช่าง: สะสมชิ้นส่วนตามวัสดุแล้วรวมเป็นเมชเดียวต่อวัสดุ (draw call น้อย ลื่นบนมือถือ)
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from './../vendor/three/addons/BufferGeometryUtils.js';
import { MAT } from './materials.js';

export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Kit {
  constructor(seed = 7) { this.bins = {}; this.rand = rng(seed); this.n = 0; this.wins = []; }

  add(mat, g, matrix, lit = 1) {
    if (!MAT[mat]) throw new Error('ไม่มีวัสดุ ' + mat);
    if (g.index) g = g.toNonIndexed();
    if (matrix) g.applyMatrix4(matrix);
    // หดแต่ละชิ้น 0.5-3 มม. ไม่เท่ากัน กันผิวซ้อนระนาบเดียวกันแล้วกะพริบ
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), s = g.boundingBox.getSize(new THREE.Vector3()), e = 0.001 + 0.005 * ((++this.n * 0.618034) % 1), f = (v) => (v > 0.02 ? 1 - e / v : 1);
    g.translate(-c.x, -c.y, -c.z).scale(f(s.x), f(s.y), f(s.z)).translate(c.x, c.y, c.z);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(lit), 1));
    (this.bins[mat] ||= []).push(g);
  }

  box(mat, x0, x1, y0, y1, z0, z1, matrix, lit) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(mat, g, matrix, lit);
  }

  cyl(mat, x, z, y0, y1, r, seg = 24, r2 = r) {
    const g = toCreasedNormals(new THREE.CylinderGeometry(r2, r, y1 - y0, seg), 0.6);
    g.translate(x, (y0 + y1) / 2, z); this.add(mat, g);
  }

  /** แท่งกลมระหว่างจุดสองจุด */
  bar(mat, a, b, r, seg = 6, r2 = r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = toCreasedNormals(new THREE.CylinderGeometry(r2, r, L, seg), 1.2);
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    this.add(mat, g, m);
  }

  /** ยกผัง [[x,z],…] ขึ้นเป็นก้อนจาก y0 ถึง y1 */
  plan(mat, pts, y0, y1) {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    this.add(mat, toCreasedNormals(g, 0.6));
  }

  /** ยกรูปด้านหน้า [[x,y],…] ให้หนาจาก z0 ถึง z1 */
  elev(mat, pts, z0, z1) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false });
    g.translate(0, 0, z0); this.add(mat, toCreasedNormals(g, 0.6));
  }

  /** ผนังจาก a ไป b (เดินทวนเข็มเมื่อมองจากด้านบน หน้านอกอยู่ขวามือ) ops = ช่องเปิด {u0,u1,y0,y1,kind,nx,ny} */
  wall(mat, a, b, y0, y1, th = 0.25, ops = []) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const M = new THREE.Matrix4().set(ux, 0, -uz, a[0], 0, 1, 0, 0, uz, 0, ux, a[1], 0, 0, 0, 1);
    const cut = (lo, hi, vals) => [...new Set([lo, hi, ...vals.filter((v) => v > lo && v < hi)])].sort((p, q) => p - q);
    const us = cut(0, L, ops.flatMap((o) => [o.u0, o.u1])), ys = cut(y0, y1, ops.flatMap((o) => [o.y0, o.y1]));
    for (let j = 0; j < ys.length - 1; j++) {
      let start = null; const cy = (ys[j] + ys[j + 1]) / 2;
      for (let i = 0; i < us.length; i++) {
        const cu = i < us.length - 1 ? (us[i] + us[i + 1]) / 2 : -1;
        const solid = cu > 0 && !ops.some((o) => cu > o.u0 && cu < o.u1 && cy > o.y0 && cy < o.y1);
        if (solid && start === null) start = us[i];
        if (!solid && start !== null) { this.box(mat, start, us[i], ys[j], ys[j + 1], -th, 0, M); start = null; }
      }
    }
    for (const o of ops) if (o.kind !== 'open') this.window(o, M);
    return M;
  }

  window(o, M) {
    const { u0, u1, y0, y1, kind = 'glass', nx = 1, ny = 1, bar = 'frame', w = 0.035 } = o, d = 0.16;
    const at = (u) => new THREE.Vector3(u, 0, -d).applyMatrix4(M), A = at(u0), B = at(u1);
    this.wins.push({ a: [A.x, A.z], b: [B.x, B.z], y0, y1, kind }); // ฝ่ายตกแต่งภายในใช้เจาะช่องหน้าต่างให้ตรงกัน
    for (let i = 0; i < nx; i++) {
      const p = u0 + ((u1 - u0) * i) / nx, q = u0 + ((u1 - u0) * (i + 1)) / nx;
      this.box(kind, p, q, y0, y1, -d - 0.04, -d, M, this.rand());
    }
    for (let i = 0; i <= nx; i++) { const c = u0 + ((u1 - u0) * i) / nx;
      this.box(bar, Math.max(u0, c - w), Math.min(u1, c + w), y0, y1, -d, -d + 0.07, M); }
    for (let i = 0; i <= ny; i++) { const c = y0 + ((y1 - y0) * i) / ny;
      this.box(bar, u0, u1, Math.max(y0, c - w), Math.min(y1, c + w), -d, -d + 0.06, M); }
  }

  /** ราวระเบียงเหล็กแนวนอน */
  rail(a, b, y, h = 1.0, n = 4) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= k; i++) { const x = a[0] + ((b[0] - a[0]) * i) / k, z = a[1] + ((b[1] - a[1]) * i) / k;
      this.bar('steel', [x, y, z], [x, y + h, z], 0.028, 6); }
    for (let i = 1; i <= n; i++) { const yy = y + (h * i) / n, r = i === n ? 0.04 : 0.018;
      this.bar('steel', [a[0], yy, a[1]], [b[0], yy, b[1]], r, 6); }
  }

  build(group) {
    for (const [k, list] of Object.entries(this.bins)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), MAT[k]);
      mesh.name = k; mesh.castShadow = !['grass', 'paving', 'asphalt', 'paint'].includes(k); mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** จุดบนส่วนโค้งในผัง (องศา 0 = +x, 90 = +z) */
export const arc = (cx, cz, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
