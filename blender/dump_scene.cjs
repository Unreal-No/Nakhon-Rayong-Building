// ดึงฉากจากหน้าเว็บ (Three.js) ออกมาเป็นไฟล์ดิบให้ Blender อ่าน: เมชเดี่ยว และเมชที่วางซ้ำ (ต้นแบบ + ตำแหน่ง)
// ใช้: node blender/dump_scene.cjs <โฟลเดอร์ปลายทาง> (ต้องเปิด python3 -m http.server 8123 ที่รากโปรเจกต์)
const { chromium } = require('playwright'), fs = require('fs'), out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 64, height: 40 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8123/?debug&dump'); await p.waitForFunction(() => window.__view, null, { timeout: 120000 });
  fs.mkdirSync(out, { recursive: true });
  const n = await p.evaluate(async () => {
    const THREE = await import('three'), { MAT } = await import('/js/materials.js'), v = window.__view; v.renderer.setAnimationLoop(null);
    const list = []; v.scene.updateMatrixWorld(true);
    v.scene.traverse((o) => { if (o.isMesh && !o.material.isShaderMaterial && !o.material.isMeshBasicMaterial && o.material.opacity > 0) list.push(o); });
    window.__out = list.map((o, i) => {
      const g = o.geometry, P = g.attributes.position, A = g.attributes, name = Object.keys(MAT).find((k) => MAT[k] === o.material) || o.material.name || `m${i}`, nv = P.count;
      const inst = o.isInstancedMesh, M = inst ? new THREE.Matrix4() : o.matrixWorld, N = new THREE.Matrix3().getNormalMatrix(M), q = new THREE.Vector3(), c = new THREE.Color(), take = (a, k) => { if (!a) return null; const r = new Float32Array(a.count * k); for (let j = 0; j < a.count; j++) { r[j * k] = a.getX(j); if (k > 1) r[j * k + 1] = a.getY(j); if (k > 2) r[j * k + 2] = a.getZ(j); } return r; };
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3); for (let j = 0; j < nv; j++) { q.fromBufferAttribute(P, j).applyMatrix4(M).toArray(pos, j * 3); if (A.normal) q.fromBufferAttribute(A.normal, j).applyMatrix3(N).normalize().toArray(nor, j * 3); }
      let mats = null, tints = null; if (inst) { mats = new Float32Array(o.count * 16); tints = new Float32Array(o.count * 3); const m = new THREE.Matrix4(); for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld).toArray(mats, k * 16); if (o.instanceColor) o.getColorAt(k, c); else c.set('#fff'); c.toArray(tints, k * 3); } }
      const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: nv }, (_, j) => j), img = o.material.map?.image, map = img?.toDataURL?.('image/png');
      return { name, shell: o.parent === v.scene.children.find((z) => z.userData.shell), rough: o.material.roughness, metal: o.material.metalness, base: o.material.color.toArray(), map, count: inst ? o.count : 0, pos, nor, idx, uv: take(A.uv, 2), col: take(A.color, 3), lit: take(A.lit, 1), ao: take(A.ao, 1), mats, tints };
    });
    const { STATIONS } = await import('/js/spec.js'); window.__st = STATIONS; return window.__out.length;
  });
  const meta = [], KEYS = ['pos', 'nor', 'idx', 'uv', 'col', 'lit', 'ao', 'mats', 'tints'];
  for (let i = 0; i < n; i++) {
    const m = await p.evaluate(([i, KEYS]) => { const o = { ...window.__out[i] }; for (const k of KEYS) { if (!o[k]) { delete o[k]; continue; } const u = new Uint8Array(o[k].buffer); let s = ''; for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); o[k] = btoa(s); } return o; }, [i, KEYS]);
    const has = KEYS.filter((k) => m[k]); for (const k of has) { fs.writeFileSync(`${out}/${i}.${k}`, Buffer.from(m[k], 'base64')); delete m[k]; }
    if (m.map) fs.writeFileSync(`${out}/${i}.png`, Buffer.from(m.map.split(',')[1], 'base64')); m.map = !!m.map; meta.push({ i, ...m, has });
  }
  fs.writeFileSync(`${out}/meta.json`, JSON.stringify({ meshes: meta, stations: await p.evaluate(() => window.__st), windows: await p.evaluate(() => window.__view.windows) }));
  console.log(n, 'meshes', meta.map((m) => m.name + (m.count ? '×' + m.count : '')).join(' ')); await b.close();
})();
