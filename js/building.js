// ฝ่ายก่อสร้าง: ตัวอาคาร
import * as THREE from 'three';
import { Kit, arc } from './kit.js';
import { LEVEL, FLOORS } from './spec.js';
import { cutPlane } from './materials.js';
import { seal } from './interior.js';

const [L1, L2, L3, L4, R] = LEVEL;
export const DOOR = { x0: -8.8, x1: -6.2, z: -3.12 }; // ช่องประตูบานเลื่อนหน้าอาคาร

export function buildBuilding() {
  const k = new Kit(11), g = new THREE.Group();
  structure(k); portico(k); middle(k); right(k); rear(k); roof(k);
  k.build(g); g.add(sign()); g.userData.windows = k.wins; g.userData.shell = true;
  return g;
}

// ── พื้น เสา ────────────────────────────────────────────────
const curveCorner = (r) => arc(-12, -24, r, 180, 270, 12);
const footprint = [[-15.9, -3.1], [-2.1, -3.1], [-2.1, -0.1], [15.4, -0.1], [15.4, -31.8], ...curveCorner(7.8).reverse(), [-19.8, -9.2], [-15.9, -9.2]];

function structure(k) {
  k.plan('dark', footprint.map(([x, z]) => [x * 0.985, z * 0.985 - 0.2]), 0, L1 - 0.3);
  k.plan('floor', footprint, L1 - 0.3, L1);
  for (const L of [L2, L3]) {
    k.plan('floor', footprint, L - 0.35, L);
    k.box('floor', -16.7, -2.3, L - 0.35, L, -3.1, 3.3);
  }
  k.plan('floor', footprint, L4 - 0.35, L4);
  k.box('floor', -15.7, -3.2, L4 - 0.35, L4, -3.1, 0.8);
}

// ── กรอบสีเงินเหนือทางเข้า + กล่องเทาชั้น 4 ───────────────────
function portico(k) {
  const y0 = 4.9, y1 = 13.9, zf = 5, r = 0.9;
  const deck = (inset) => [[-17 + inset, -9], ...arc(-17 + r, zf - r, r - inset, 180, 90, 8), ...arc(-2 - 0.4, zf - 0.4, 0.4 - inset * 0.4, 90, 0, 5), [-2 - inset, -3]];
  k.plan('silver', deck(0), y0, y0 + 0.3);
  k.plan('silver', deck(0), L4 - 0.4, L4 - 0.02); // หลังคามุขต่ำกว่าขอบกันตก และไม่ล้ำพื้นห้องชั้น 4
  // มุมโค้งซ้ายและขวา
  k.plan('silver', [...arc(-17 + r, zf - r, r, 180, 90, 8), ...arc(-17 + r, zf - r, r - 0.4, 90, 180, 8)], y0, y1);
  k.plan('silver', [...arc(-2.4, zf - 0.4, 0.4, 90, 0, 5), [-2.4, zf - 0.4]], y0, y1);
  // หน้า: ช่องใหญ่
  const f0 = -17 + r, u = (x) => x - f0, a = -14.6, b = -4.6, oy0 = 6.1, oy1 = 12.3, back = 3.4;
  k.wall('silver', [f0, zf], [-2.4, zf], y0, y1, 0.4, [{ u0: u(a), u1: u(b), y0: oy0, y1: oy1, kind: 'open' }]);
  k.box('silver', a - 0.2, a, oy0, oy1, back, zf - 0.02); k.box('silver', b, b + 0.2, oy0, oy1, back, zf - 0.02);
  k.box('silver', a, b, oy0 - 0.2, oy0, back, zf - 0.02); k.box('silver', a, b, oy1, oy1 + 0.2, back, zf - 0.02);
  k.wall('white', [a, back], [b, back], oy0, oy1, 0.25, [
    { u0: 0.05, u1: 9.95, y0: oy0 + 0.05, y1: 8.55, kind: 'teal', nx: 5 },
    { u0: 0.05, u1: 9.95, y0: 9.85, y1: oy1 - 0.05, kind: 'teal', nx: 5 }]);
  k.box('white', a, b, 8.5, 9.9, back, back + 0.35);
  // ข้างซ้าย: หน้าต่างแนวยาวสองชั้น เว้าเข้า
  const side = [{ u0: 0.7, u1: 7.4 }, { u0: 8.4, u1: 11.4 }].flatMap((o) => [[6.5, 8.6], [10.2, 12.5]].map(([p, q]) => ({ ...o, y0: p, y1: q, kind: 'open' })));
  k.wall('silver', [-17, -9], [-17, zf - r], y0, y1, 0.3, side);
  k.wall('white', [-16.5, -9], [-16.5, zf - r], y0 + 0.3, y1 - 0.35, 0.2, side.map((o) => ({ ...o, kind: 'teal', nx: o.u1 > 8 ? 2 : 4, ny: 2 })));
  k.wall('silver', [-2, zf - 0.4], [-2, 0], y0, y1, 0.3); k.wall('silver', [-2, 0], [-2, -1.6], y0, L4 - 0.05, 0.3);
  // เสากลม
  for (const x of [-15.7, -3.3]) { k.cyl('silver', x, 3.7, 0, y0, 0.48, 32); k.cyl('granite', x, 3.7, 0, 0.12, 0.62, 32); }
  for (let i = 0; i < 4; i++) k.box('lamp', -14 + i * 3, -13.7 + i * 3, y0 - 0.03, y0, 1.2, 1.5, undefined, 0.1);
  // โถงทางเข้า
  k.wall('white', [-16, -3], [-2, -3], L1, y0, 0.25, [
    { u0: 0.8, u1: 3.4, y0: 2.0, y1: 4.4, nx: 2, ny: 2 }, { u0: 4.6, u1: DOOR.x0 + 16, y0: L1 + 0.05, y1: 4.2, nx: 2 }, { u0: DOOR.x1 + 16, u1: 12.4, y0: L1 + 0.05, y1: 4.2, nx: 2 },
    { u0: DOOR.x0 + 16, u1: DOOR.x1 + 16, y0: L1, y1: 4.2, kind: 'open' }]);
  k.box('frame', DOOR.x0 - 0.05, DOOR.x1 + 0.05, 4.12, 4.24, -3.22, -2.98);
  k.wall('white', [-2, -3], [-2, 0], L1, y0, 0.25);
  k.wall('white', [-16, -9], [-16, -3], 0, y0, 0.25, [{ u0: 0.9, u1: 5.0, y0: 1.9, y1: 4.5, nx: 3, ny: 3 }]);
  // บันได
  for (let i = 0; i < 8; i++) { const e = (7 - i) * 0.36, y = (L1 * i) / 8, w = 14.6 + e * 0.6;
    k.plan('granite', [[-w, -3], ...arc(-w + 2.4, 5.6 + e - 2.4, 2.4, 180, 90, 8), [5.4 + e, 5.6 + e], [5.4 + e, 0], [-2, 0], [-2, -3]], y, y + L1 / 8); }
  k.box('white', 5.3, 5.6, 0, 2.2, 0.1, 6.4); k.box('white', 5.6, 13, 0, 1.15, 5.9, 6.2);
  k.elev('concrete', [[5.6, 0], [13, 0], [5.6, L1]], 3.8, 5.9);
  // กล่องเทาเข้มชั้น 4
  const z4 = 1.5, t = 20.2;
  k.wall('grey', [-16, z4], [-3, z4], y1, t, 0.35, [{ u0: 0.9, u1: 12.1, y0: y1, y1: 19.4, kind: 'open' }]);
  k.box('grey', -15.3, -15.1, y1, 19.4, 0.7, z4); k.box('grey', -3.9, -3.7, y1, 19.4, 0.7, z4); k.box('grey', -15.1, -3.9, 19.4, 19.6, 0.7, z4);
  k.wall('silver', [-15.1, 0.9], [-3.9, 0.9], L4, 19.4, 0.25, [{ u0: 0.05, u1: 11.15, y0: 14.0, y1: 16.6, kind: 'teal', nx: 5 }]);
  k.wall('grey', [-16, -9.2], [-16, z4 - 0.35], y1, t, 0.3, [{ u0: 1, u1: 9, y0: 14.6, y1: 16.6, kind: 'teal', nx: 5 }]);
  k.wall('grey', [-3, z4 - 0.35], [-3, -6], R, t, 0.3); k.wall('grey', [-3, -6], [-16, -6], R, t, 0.3);
  k.box('roof', -15.7, -3.3, 19.3, 19.5, -6, 0.8);
}

function sign() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = () => {
    const x = c.getContext('2d'); x.clearRect(0, 0, 2048, 256);
    x.fillStyle = '#2b2d33'; x.textAlign = 'center';
    x.font = '700 142px "Bai Jamjuree","Noto Sans Thai",sans-serif'; x.fillText('สำนักงานเทศบาลนครระยอง', 1190, 150, 1560);
    x.font = '700 60px "Bai Jamjuree",Arial,sans-serif'; x.fillText('RAYONG CITY MUNICIPALITY OFFICE', 1190, 228, 1500);
    x.save(); x.shadowColor = '#0006'; x.shadowBlur = 8; x.shadowOffsetX = 5; x.shadowOffsetY = 6; x.beginPath(); x.arc(250, 128, 94, 0, 7); x.fillStyle = '#c9c4b8'; x.fill(); x.restore(); seal(x, 250, 128, 88, '#e6c98f'); tex.needsUpdate = true;
  };
  draw(); document.fonts?.load('700 142px "Bai Jamjuree"', 'สำนักงาน').then(draw, () => {});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.175),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, clippingPlanes: [cutPlane], polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(-9.6, 9.2, 3.77); return m;
}

// ── ช่วงกลาง: ระเบียงสองชั้นและแนวกระจกชั้น 4 ─────────────────
const slit = (u, y0 = 1.8, y1 = 4.5, w = 0.85) => ({ u0: u - w / 2, u1: u + w / 2, y0, y1, ny: 2 });
function greyPatch(k, x0, x1, y0, y1, z) { k.box('grey', x0, x1, y0, y1, z, z + 0.07); }

function middle(k) {
  // ชั้น 1 ตลอดแนวหน้า
  k.wall('white', [-2, 0], [15.5, 0], 0, 4.9, 0.25, [1, 3.6, 5.2, 11, 12.6, 14.2, 15.8].map((u) => slit(u)));
  greyPatch(k, 4.0, 8.2, L1, 4.9, 0);
  for (const L of [L2, L3]) {
    k.wall('white', [-2, -1.7], [8, -1.7], L, L + 3.6, 0.2, [{ u0: 0.6, u1: 1.5, y0: L + 0.02, y1: L + 2.4 }, slit(3, L + 0.5, L + 2.8), slit(4.4, L + 0.5, L + 2.8)]);
    greyPatch(k, 3.6, 7.6, L, L + 3.4, -1.7);
    k.box('white', -2, 8, L - 0.5, L, -1.7, 0.9);
    k.box('silver', -2, 8, L - 0.6, L + 0.35, 0.75, 1.0);
    k.rail([-2, 0.88], [8, 0.88], L + 0.35, 0.75, 3);
  }
  // ชั้น 4
  k.box('silver', -3, 8, 13.0, 14.2, 0.2, 1.0);
  k.box('white', -3, 8, L4 - 0.5, L4, -1.7, 0.3);
  k.wall('white', [-3, 0.25], [8, 0.25], 14.2, 17.1, 0.2, Array.from({ length: 4 }, (_, i) => ({ u0: 0.1 + i * 2.72, u1: 2.62 + i * 2.72, y0: 14.25, y1: 17, kind: 'teal' })));
  k.box('grey', -3, 8.2, 17.0, 17.7, -1, 1.9);
}

// ── ฝั่งขวา: ผนังส้มมุมโค้ง กล่องเทา ระเบียงยาว ─────────────────
function right(k) {
  const y0 = 4.9, y1 = 13.4, z = 1, X = 18, r = 1.1;
  // ส้มด้านหน้า
  k.wall('orange', [8, z], [X - r, z], y0, 8.8, 0.35, [{ u0: 2.8, u1: 7.4, y0: 5.7, y1: 8.45, kind: 'open' }]);
  k.box('orange', 10.6, 10.8, 5.7, 8.45, -1.6, z - 0.02); k.box('orange', 15.4, 15.6, 5.7, 8.45, -1.6, z - 0.02);
  k.wall('orange', [15.3, z], [X - r, z], 8.8, y1, 0.35);
  k.plan('orange', [...arc(X - r, z - r, r, 90, 0, 14), ...arc(X - r, z - r, r - 0.35, 0, 90, 14)], y0, y1);
  k.wall('orange', [X, z - r], [X, -4.2], y0, y1, 0.35);
  k.wall('orange', [8, -1.7], [8, z], y0, 8.8, 0.3);
  k.wall('white', [8, -1.7], [15.5, -1.7], L2, y1, 0.2, [{ u0: 3.1, u1: 4.1, y0: L2 + 0.02, y1: 8 }, { u0: 5.2, u1: 6.4, y0: L2 + 0.02, y1: 8 }]);
  k.box('white', 8, X - 0.4, L2 - 0.5, L2, -4, z - 0.35); k.box('floor', 8, X - 0.4, L3 - 0.35, L3, -4, z - 0.35);
  k.box('floor', 8, X - 0.3, L4 - 0.35, L4, -4, z - 0.4);
  k.box('white', 8, X - 0.36, 8.45, 8.7, -1.7, z - 0.35);
  k.rail([10.8, z - 0.15], [15.4, z - 0.15], 5.7, 0.95, 5);

  // กล่องเทาชั้น 3-4 ยื่นออก
  const a = 8, b = 15.4, zf = 4.1, by = 8.6, ty = 18.1, e = 1;
  k.box('grey', a, a + 0.75, by, ty, 0.3, zf);
  k.plan('grey', [[b - 0.75, 0.3], [b - 0.75, zf], ...arc(b - 0.45, zf - 0.45, 0.45, 90, 0, 6), [b, 0.3]], by, ty);
  k.box('grey', a, b - 0.3, ty - e, ty, 0.3, zf - 0.01); k.box('grey', a, b - 0.3, by, by + 1.5, 0.3, zf - 0.01);
  k.wall('white', [a + 0.75, z], [b - 0.75, z], by + 1.5, ty - e, 0.25, [0, 1].map((i) => ({ u0: 0.15 + i * 2.95, u1: 2.95 + i * 2.95, y0: 14.1, y1: ty - e - 0.05, kind: 'teal' })));
  k.box('silver', a + 0.75, b - 0.75, 12.7, 13.7, z, z + 0.9);
  k.rail([a + 0.8, z + 0.8], [b - 0.8, z + 0.8], 13.7, 0.7, 3);

  // มุมกระจกชั้น 4
  k.wall('white', [b, 0.7], [X - 0.2, 0.7], y1, 17.2, 0.2, [{ u0: 0.1, u1: 2.3, y0: y1 + 0.05, y1: 17.1, kind: 'teal', nx: 2 }]);
  k.wall('white', [X - 0.2, 0.7], [X - 0.2, -4.2], y1, 17.2, 0.2, [{ u0: 0.1, u1: 4.8, y0: y1 + 0.05, y1: 17.1, kind: 'teal', nx: 3 }]);
  k.box('grey', 14.6, X + 1.5, 17.1, 18.1, -27, 2.4);

  // ชั้น 1 มุมร่นเข้า + ชานยก
  k.box('grey', 14.8, 16.2, 0, 4.9, -1.2, 0.35);
  k.box('white', 15.4, X + 0.3, 0.85, L1, -27, 0.2);
  k.box('white', 8, X - 0.2, 4.86, 4.98, -27, 0.7);
  k.rail([X + 0.15, 0.1], [X + 0.15, -27], L1, 1.1, 5); k.rail([16.2, 0.1], [X + 0.15, 0.1], L1, 1.1, 5);
  const doors = (L, n = 4) => Array.from({ length: n }, (_, i) => [{ u0: 5.4 + i * 5.4, u1: 6.4 + i * 5.4, y0: L + 0.03, y1: L + 2.4 }, { u0: 7.4 + i * 5.4, u1: 9.6 + i * 5.4, y0: L + 0.9, y1: L + 2.7, nx: 2, ny: 2 }]).flat();
  k.wall('white', [15.5, 0], [15.5, -27], 0, 17.2, 0.25, [L1, L2, L3, L4].flatMap((L) => doors(L)));
  for (const [L, m] of [[L2, 'orange'], [L3, 'silver'], [L4, 'silver']]) {
    k.box('white', 15.5, X - 0.2, L - 0.4, L, -27, -4.2);
    k.box(m, X - 0.25, X, L - 0.6, L + 0.4, -27, -4.2);
    k.rail([X - 0.12, -4.3], [X - 0.12, -27], L + 0.4, 0.7, 3);
  }
  k.box('orange', X - 0.3, X + 0.01, y0, L3 - 0.6, -13.2, -11.6);
  for (const zz of [-8, -14.6, -21]) k.box('white', X - 0.75, X - 0.3, L1, 17.1, zz - 0.22, zz + 0.22);
  // หอบันไดท้ายอาคาร
  k.wall('cream', [15, -27], [19, -27], 0, 19.2, 0.25); k.wall('cream', [19, -27], [19, -32], 0, 19.2, 0.25, [3, 7, 11, 15].map((y) => ({ u0: 1.8, u1: 3.2, y0: y, y1: y + 1.4, nx: 2 })));
  k.wall('cream', [19, -32], [15, -32], 0, 19.2, 0.25); k.box('roof', 15, 18.8, 18.7, 18.9, -31.8, -27.2);
}

// ── ปีกหลังและมุมโค้งฝั่งซ้าย ─────────────────────────────────
function rear(k) {
  const H = 18.7, lv = [L1, L2, L3, L4];
  // หน้าปีก + ทางลงที่จอดรถ
  k.wall('cream', [-20, -9], [-16, -9], 0, H, 0.25, [{ u0: 0.35, u1: 3.75, y0: 0, y1: 2.3, kind: 'open' },
    ...[L2, L3, L4].map((L) => ({ u0: 0.5, u1: 3.3, y0: L + 0.5, y1: L + 2.4, nx: 3, ny: 2 }))]);
  k.box('dark', -19.7, -16.1, 0, 2.4, -9.5, -9.3);
  // ด้านซ้ายติดถนน
  k.wall('cream', [-20, -24], [-20, -9], 0, H, 0.25, [
    ...lv.flatMap((L, i) => [[3.1, 4.9], [6.1, 7.9]].map(([u0, u1]) => ({ u0, u1, y0: i ? L + 0.45 : 0.9, y1: i ? L + 2.7 : 4.4, nx: 2, ny: i ? 2 : 3 }))),
    { u0: 12, u1: 13.6, y0: 1.2, y1: 3.6, nx: 2, ny: 2 }]);
  k.box('cream', -20.7, -19.9, 0, 19.7, -23.8, -21.6);
  // มุมโค้ง
  const N = 6, pts = arc(-12, -24, 8, 270, 180, N);
  for (let i = 0; i < N; i++) k.wall('cream', pts[i], pts[i + 1], 0, H, 0.25, i % 2 ? [] : lv.map((L, j) => ({ u0: 0.25, u1: 1.85, y0: j ? L + 1 : 1.2, y1: j ? L + 2.1 : 3.8, nx: 2, ny: j ? 1 : 2 })));
  // ด้านหลัง
  k.wall('cream', [15, -32], [-12, -32], 0, H, 0.25, lv.flatMap((L) => [11.6, 7.4, 2.6, -1.6, -10.2].map((x) => ({ u0: 15 - x - 1.15, u1: 15 - x + 1.15, y0: L + 0.8, y1: L + 2.4, nx: 3 }))));
  k.box('grey', 13.6, 19.1, 0, 19.8, -32.5, -31.9); k.box('grey', -8.2, -4.4, 0, 19.8, -32.6, -31.9);
  // แถบคาดระดับพื้น
  for (const L of [L2, L3, L4, R]) {
    const y0 = L - 0.45, y1 = L + 0.25;
    k.box('band', -20.12, -19.9, y0, y1, -21.6, -9); k.box('band', -20.12, -16.2, y0, y1, -9.1, -8.88);
    k.box('band', -12, 13.6, y0, y1, -32.12, -31.9);
    k.plan('band', [...arc(-12, -24, 8.12, 180, 270, 16), ...arc(-12, -24, 7.8, 270, 180, 16)], y0, y1);
  }
  // โครงเหล็กโค้งบนดาดฟ้า
  const path = (r) => [...arc(-12, -24, r, 188, 270, 14), ...Array.from({ length: 13 }, (_, i) => [-10 + i * 2, -24 - r])];
  const lo = path(8), hi = path(5.4), rails = [[lo, 19.0], [lo.map((p, i) => [p[0] * 0.55 + hi[i][0] * 0.45, p[1] * 0.55 + hi[i][1] * 0.45]), 20.3], [hi, 21.0]];
  for (const [p, y] of rails) for (let i = 1; i < p.length; i++) k.bar('frame', [p[i - 1][0], y, p[i - 1][1]], [p[i][0], y, p[i][1]], 0.1, 6);
  lo.forEach((p, i) => { const m = rails[1][0][i]; k.bar('frame', [p[0], 18.6, p[1]], [m[0], 20.3, m[1]], 0.07, 5);
    k.bar('frame', [m[0], 20.3, m[1]], [hi[i][0], 21, hi[i][1]], 0.07, 5); if (i % 3 === 0) k.bar('frame', [hi[i][0], R, hi[i][1]], [hi[i][0], 21, hi[i][1]], 0.08, 5); });
  // โรงจอดรถหลังคาโค้ง
  const edge = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [16 - 32 * t, -37 - 4.6 * Math.sin(Math.PI * t)]; });
  k.plan('roof', [[16, -32.6], [-16, -32.6], ...edge.slice().reverse()].reverse(), 4.55, 4.75);
  k.plan('band', [...edge, ...edge.slice().reverse().map(([x, z]) => [x, z + 0.3])], 4.1, 5.0);
  for (let i = 1; i < 20; i += 3) k.box('frame', edge[i][0] - 0.15, edge[i][0] + 0.15, 0, 4.5, edge[i][1] + 0.7, edge[i][1] + 1.0);
  for (let x = -14; x < 16; x += 2) k.bar('frame', [x, 4.45, -32.4], [x, 4.45, -37], 0.05, 4);
}

// ── หลังคา ─────────────────────────────────────────────────
function roof(k) {
  k.plan('roof', footprint, R - 0.35, R);
  k.wall('cream', [-15.8, -9], [-15.8, -8.7], R, 18.7, 0.25);
  k.wall('white', [15.5, -4], [15.5, -27], R, 18.6, 0.25);
  // แผ่นหลังคาส้ม โค้งแอ่นขึ้นทางขวา
  const Q = (p, c, q, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [0, 1].map((j) => s * s * p[j] + 2 * s * t * c[j] + t * t * q[j]); });
  k.elev('orange', [...Q([-3, 17.7], [9, 17.6], [19.9, 20.4], 14), ...Q([20.2, 21.2], [9, 19.9], [-3, 20.4], 14)], -9, 2.3);
  // งานระบบบนดาดฟ้า
  k.box('cream', -2, 6, R, 20.6, -20, -14); k.box('roof', -2.2, 6.2, 20.6, 20.8, -20.2, -13.8);
  for (const x of [8.5, 10.6]) for (const z of [-15, -18]) { k.box('white', x, x + 1.4, R, R + 1.5, z, z + 1.4); k.cyl('frame', x + 0.7, z + 0.7, R + 1.5, R + 1.56, 0.5, 20); }
  for (const x of [-9, -5.5]) k.cyl('steel', x, -16, R, R + 2.6, 1.2, 28);
}

/** ปริมาตรล่องหนของแต่ละชั้น ใช้รับการชี้/แตะ และเป็นแถบไฮไลต์ */
export function buildPickers() {
  const s = new THREE.Shape([[-17.4, 5.3], [-1.7, 5.3], [-1.7, 1.4], [7.7, 1.4], [7.7, 4.4], [15.8, 4.4], [15.8, 1.4], [18.4, 1.4], [18.4, -27], [19.4, -27], [19.4, -32.9],
    [-12, -32.9], [-18, -30], [-21, -24], [-21, -8.6], [-17.4, -8.6]].map(([x, z]) => new THREE.Vector2(x, -z)));
  return FLOORS.map((f, i) => {
    const y0 = i ? LEVEL[i] - 0.5 : 0.2, y1 = i === 3 ? 17.4 : LEVEL[i + 1] - 0.5;
    const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffb27a', transparent: true, opacity: 0, depthWrite: false }));
    m.userData.floor = i; m.renderOrder = 5; return m;
  });
}
