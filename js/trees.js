// ฝ่ายภูมิทัศน์: ต้นไม้จาก EZ-Tree (ปลูกไว้ล่วงหน้าใน blender/trees.cjs) วางซ้ำแบบ instance
import * as THREE from 'three';
import { TEX, sway, unzip } from './materials.js';

const KINDS = {};
export async function loadTrees() {
  if (KINDS.rain) return;
  const meta = await (await fetch('assets/trees.json')).json(), buf = await unzip(meta.data);
  const at = (k, T) => new T(buf, meta.layout[k][0], meta.layout[k][1]);
  for (const [k, m] of Object.entries(meta.kinds)) {
    const size = m.hi.map((v, i) => v - m.lo[i]), un = (q, n) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = m.lo[c] + (q[i * 4 + c] / 65535) * size[c]; return o; };
    const lp = at(k + '.lp', Uint16Array), ln = lp.length / 4, wp = at(k + '.wp', Uint16Array), wn = wp.length / 4, pos = un(lp, ln), ao = new Float32Array(ln), nor = new Float32Array(ln * 3), v = new THREE.Vector3();
    for (let i = 0; i < ln; i++) { ao[i] = lp[i * 4 + 3] / 65535; v.set(pos[i * 3] - m.c[0], (pos[i * 3 + 1] - m.c[1]) * 1.2 + size[1] * 0.16, pos[i * 3 + 2] - m.c[2]).normalize().toArray(nor, i * 3); }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.BufferAttribute(pos, 3)); leaf.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); leaf.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
    leaf.setAttribute('uv', new THREE.BufferAttribute(at(k + '.lu', Uint16Array), 2, true)); leaf.setIndex(new THREE.BufferAttribute(at(k + '.li', Uint32Array), 1));
    const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.BufferAttribute(un(wp, wn), 3)); wood.setAttribute('normal', new THREE.BufferAttribute(at(k + '.wn', Int8Array).slice(), 4, true)); wood.setAttribute('uv', new THREE.BufferAttribute(at(k + '.wu', Float32Array), 2)); wood.setIndex(new THREE.BufferAttribute(at(k + '.wi', Uint32Array), 1));
    KINDS[k] = { leaf, wood, tex: m.leaf }; if (k.startsWith('far')) KINDS[k + 'L'] = { leaf: thin(leaf, 5, 2.1), wood, tex: m.leaf };
  }
}

/** ต้นแบบเบา: เก็บใบ 1 ใน n ใบ ขยายแต่ละใบ s เท่ารอบกลางใบ */
function thin(g, n, s) {
  const I = g.index.array, A = g.attributes, out = {}, idx = [], at = new Map(); for (const k in A) out[k] = [];
  for (let t = 0; t < I.length; t += 6 * n) {
    const q = [...new Set(I.slice(t, t + 6))], c = [0, 1, 2].map((a) => q.reduce((u, i) => u + A.position.array[i * 3 + a], 0) / q.length);
    for (const i of q) { at.set(i, out.ao.length / A.ao.itemSize); for (const k in A) { const w = A[k].itemSize; for (let a = 0; a < w; a++) { const v = A[k].array[i * w + a]; out[k].push(k === 'position' ? c[a] + (v - c[a]) * s : v); } } }
    for (let j = 0; j < 6; j++) idx.push(at.get(I[t + j]));
  }
  const r = new THREE.BufferGeometry(); for (const k in A) r.setAttribute(k, new THREE.BufferAttribute(new A[k].array.constructor(out[k]), A[k].itemSize, A[k].normalized)); r.setIndex(idx); return r;
}

const leafMats = {};
/** ใบไม้: รับแดดทะลุใบ (ส่องจากหลังแล้วเขียวสว่าง) และมืดลงในทรงพุ่ม */
function leafMat(tex) {
  if (leafMats[tex]) return leafMats[tex];
  const m = new THREE.MeshStandardMaterial({ map: TEX[tex], alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.55 }); m.name = 'leaf_' + tex;
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = sway;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAo=ao;
        #ifdef USE_INSTANCING
        vec3 ip=instanceMatrix[3].xyz;
        #else
        vec3 ip=vec3(0.);
        #endif
        transformed+=.05*ao*vec3(sin(uT*1.3+position.y*.9+position.x*1.7+ip.x),.5*sin(uT*1.9+position.z*2.1+ip.z),cos(uT*1.1+position.x*1.3+ip.z));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;')
      .replace('#include <map_fragment>', `vec4 sm=texture2D(map,vMapUv);float ml=max(0.,.5*log2(max(dot(dFdx(vMapUv),dFdx(vMapUv)),dot(dFdy(vMapUv),dFdy(vMapUv)))*1048576.));
        sm.a*=1.+ml*.28;diffuseColor*=sm;diffuseColor.rgb*=mix(.10,.86,vAo*vAo)*vec3(.94,1.,.36);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
        float back=saturate(.25-dot(geometryNormal,directLight.direction)*.75);
        reflectedLight.directDiffuse+=back*directLight.color*BRDF_Lambert(material.diffuseColor*vec3(1.2,1.25,.3))*vAo*.7;`));
  };
  return (leafMats[tex] = m);
}
let bark;
const barkMat = () => (bark ||= Object.assign(new THREE.MeshStandardMaterial({ map: TEX.bark, color: '#b5a899', roughness: 1, bumpMap: TEX.bark, bumpScale: 2.2 }), { name: 'bark' }));

const shade = (c, tex, t) => (tex === 'ash' ? c.setRGB(0.74 * t, 0.74 * t, 0.50 * t) : c.setRGB(0.50 * t, 0.50 * t, 0.42 * t));

/** list: [ชนิด, x, z, ความสูงเป็นเท่าของต้นแบบ, ความกว้างเป็นเท่า, หมุน, เฉดสี] */
export function plant(list, { shadow = true, wood: trunk = true } = {}) {
  const g = new THREE.Group(), by = {}; for (const t of list) (by[t[0]] ||= []).push(t);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const [k, ts] of Object.entries(by)) {
    const K = KINDS[k], leaf = new THREE.InstancedMesh(K.leaf, leafMat(K.tex), ts.length), wood = new THREE.InstancedMesh(K.wood, barkMat(), ts.length);
    ts.forEach(([, x, z, sy, sw, ry, tint = 1, y = 0], i) => { o.position.set(x, y - 0.15, z); o.rotation.set(0, ry, 0); o.scale.set(sw, sy, sw); o.updateMatrix(); leaf.setMatrixAt(i, o.matrix); wood.setMatrixAt(i, o.matrix); leaf.setColorAt(i, shade(c, K.tex, tint)); });
    for (const m of trunk ? [leaf, wood] : [leaf]) { m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  }
  return g;
}

/** ต้นเดี่ยวชิดอาคาร: ตัดใบและกิ่งที่ล้ำเข้าไปในอาคารออก */
export function hero([k, x, z, sy, sw, ry, tint = 1], inside) {
  const K = KINDS[k], g = new THREE.Group(), M = new THREE.Matrix4().compose(new THREE.Vector3(x, -0.15, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sw, sy, sw));
  for (const [part, step] of [['leaf', 6], ['wood', 3]]) {
    const q = K[part].clone().applyMatrix4(M), p = q.attributes.position, I = q.index.array, keep = [];
    for (let i = 0; i < I.length; i += step) { let bad = false; for (let j = 0; j < step; j++) if (inside(p.getX(I[i + j]), p.getY(I[i + j]), p.getZ(I[i + j]))) { bad = true; break; } if (!bad) for (let j = 0; j < step; j++) keep.push(I[i + j]); }
    q.setIndex(keep); const m = new THREE.Mesh(q, part === 'leaf' ? leafMat(K.tex).clone() : barkMat()); if (part === 'leaf') { m.material.onBeforeCompile = leafMat(K.tex).onBeforeCompile; shade(m.material.color, K.tex, tint); }
    m.castShadow = m.receiveShadow = true; g.add(m);
  }
  return g;
}
