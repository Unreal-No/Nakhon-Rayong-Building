// คนและต้นไม้กระถาง (สร้างโดย blender/people.py): ตัวแบบชุดเดียวใช้ทั้งในอาคารและหน้าตึก
import * as THREE from 'three';
import { unzip } from './materials.js';

let cast;
export const loadCast = () => (cast ||= (async () => {
  const [d, tex] = await Promise.all([fetch('assets/people.json').then((r) => r.json()), new THREE.TextureLoader().loadAsync('assets/people.webp')]), buf = await unzip(d.data);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4; const at = (k, T, n, norm = true) => new THREE.BufferAttribute(new T(buf, ...d.layout[k]), n, norm), who = {};
  for (const [k, w] of Object.entries(d.who)) who[k] = { n: w.n, lo: new THREE.Vector3(...w.lo), size: new THREE.Vector3(...w.hi).sub(new THREE.Vector3(...w.lo)), p: at(k + '.p', Uint16Array, 4), nor: at(k + '.n', Int8Array, 4), u: at(k + '.u', Uint16Array, 2), i: at(k + '.i', Uint16Array, 1, false) };
  return { tex, who };
})().catch((e) => { cast = null; throw e; }));

const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
/** m = { p: [x,y,z], a: หันกี่เรเดียน (0 = หน้าอาคาร), s: ขนาด } */
export const place = (out, w, m) => out.compose(new THREE.Vector3(...m.p), Q.setFromAxisAngle(Y, m.a), new THREE.Vector3().copy(w.size).multiplyScalar(m.s)).multiply(M.makeTranslation(w.lo.x / w.size.x, w.lo.y / w.size.y, w.lo.z / w.size.z));

/** คนหน้าตึก: เดินเข้าออกและยืนต้อนรับ เว้นแนวกลางบันไดไว้ให้กล้องเดินเข้าประตู */
const OUT = [
  ['wm1', -4.9, 0, 11.4, 3.5], ['wf1', -4.0, 0, 12.5, 3.55], ['ks1', 2.1, 0, 12.4, 1.2], ['ks2', 3.1, 0, 12.9, -1.9], ['kw1', -10.1, 1.3, -1.6, 0.45], ['wf1', 9.6, 0, 16.2, -1.5], ['wm1', -22.5, 0, 5.5, 0.3],
];
export async function peopleOutside() {
  const C = await loadCast(), g = new THREE.Group(), map = C.tex.clone(); map.flipY = true; map.needsUpdate = true; // ต้นฉบับนับแนวตั้งจากบน ที่นี่กลับให้ตรงกับวัสดุภายนอกตัวอื่น
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.9 }); mat.name = 'people';
  for (const [k, x, y, z, a] of OUT) {
    const w = C.who[k], q = new THREE.BufferGeometry(), uv = new Float32Array(w.n * 2), P = new Float32Array(w.n * 3), v = new THREE.Vector3();
    for (let i = 0; i < w.n; i++) { uv[i * 2] = w.u.getX(i); uv[i * 2 + 1] = 1 - w.u.getY(i); v.fromBufferAttribute(w.p, i).multiply(w.size).add(w.lo).toArray(P, i * 3); } // ขนาดจริงเป็นเมตร เส้นตั้งฉากจึงไม่เพี้ยน
    q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', w.nor); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setIndex(w.i);
    const m = new THREE.Mesh(q, mat); m.position.set(x, y, z); m.rotation.y = a; m.scale.setScalar(k[1] === 'f' || k[1] === 'w' || k === 'ks2' ? 0.95 : 0.98); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  return g;
}
