// ฝ่ายแสง: แสงฟ้าและแสงสะท้อนรอบอาคารที่อบด้วย Cycles (blender/exterior.py bake) แดดตรงยังคิดสดในเว็บ
import * as THREE from 'three';
import { MAT, uniforms, unzip } from './materials.js';

export async function loadLight(shell, site, gate) {
  if (new URLSearchParams(location.search).has('dump')) return;
  try {
    const load = async (n) => { const t = await new THREE.TextureLoader().loadAsync(`assets/outside_${n}.webp`); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
    const [meta, a, b] = await Promise.all([fetch('assets/outside.json').then((r) => r.json()), load('day'), load('dusk')]), uv = new Uint16Array(await unzip(meta.data));
    const put = (m, [at, n]) => { if (m.geometry.attributes.position.count !== n) throw new Error('แสงอบไม่ตรงกับโมเดล ' + m.name); m.geometry.setAttribute('lm', new THREE.BufferAttribute(uv.slice(at * 2, (at + n) * 2), 2, true)); };
    for (const m of [...shell.children, ...site.children]) if (meta.parts[m.name] && m.material === MAT[m.name]) put(m, meta.parts[m.name]);
    // ประตูเลื่อนขยับได้ จึงไม่มีที่ของตัวเองบนแผ่นแสง: ยืมค่าจากกระจกบานติดกัน
    const g = shell.children.find((m) => m.name === 'glass').geometry.attributes, c = new THREE.Vector3(), q = new THREE.Vector3();
    gate.updateMatrixWorld(true); gate.traverse((m) => {
      if (!m.isMesh || m.material !== MAT.glass) return; m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(c).applyMatrix4(m.matrixWorld);
      let best = 1e9, k = 0; for (let i = 0; i < g.position.count; i++) { const d = q.fromBufferAttribute(g.position, i).distanceToSquared(c); if (d < best && g.normal.getZ(i) > 0.9) { best = d; k = i; } }
      const lm = new Float32Array(m.geometry.attributes.position.count * 2); for (let i = 0; i < lm.length; i += 2) { lm[i] = g.lm.getX(k); lm[i + 1] = g.lm.getY(k); } m.geometry.setAttribute('lm', new THREE.BufferAttribute(lm, 2));
    });
    uniforms.uLmA.value = a; uniforms.uLmB.value = b; uniforms.uLmK.value.set(meta.RL[0] * Math.PI, meta.RL[1] * Math.PI); uniforms.uLm.value = 1;
  } catch (e) { console.warn('ใช้แสงแบบประมาณแทน', e); } // ไม่มีแสงอบก็ยังดูได้
}
