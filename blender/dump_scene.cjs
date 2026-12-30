// ดึงเรขาคณิตจากหน้าเว็บ (Three.js) ออกมาเป็นไฟล์ดิบให้ Blender อ่าน
// ใช้: node blender/dump_scene.cjs <โฟลเดอร์ปลายทาง> (ต้องเปิด python3 -m http.server 8123 ที่รากโปรเจกต์)
const { chromium } = require('playwright'), fs = require('fs'), out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8123/?debug'); await p.waitForFunction(() => window.__view, null, { timeout: 60000 });
  fs.mkdirSync(out, { recursive: true });
  const n = await p.evaluate(async () => {
    const THREE = await import('three'), { MAT } = await import('/js/materials.js'), v = window.__view; v.renderer.setAnimationLoop(null);
    const list = []; v.scene.updateMatrixWorld(true);
    v.scene.traverse((o) => { if (o.isMesh && !o.material.isShaderMaterial && !o.material.isMeshBasicMaterial) list.push(o); });
    window.__out = list.map((o, i) => {
      const g = o.geometry, P = g.attributes.position, U = g.attributes.uv, I = g.index, name = Object.keys(MAT).find((k) => MAT[k] === o.material) || `m${i}`;
      const cnt = o.isInstancedMesh ? o.count : 1, nv = P.count, pos = new Float32Array(cnt * nv * 3), col = new Float32Array(cnt * nv * 3), uv = U && new Float32Array(cnt * nv * 2);
      const idx = [], m = new THREE.Matrix4(), q = new THREE.Vector3(), c = new THREE.Color();
      for (let k = 0; k < cnt; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); o.getColorAt(k, c); c.multiply(o.material.color); } else { m.copy(o.matrixWorld); c.copy(o.material.color); }
        for (let j = 0; j < nv; j++) { const t = k * nv + j; q.fromBufferAttribute(P, j).applyMatrix4(m); pos.set([q.x, q.y, q.z], t * 3); col.set([c.r, c.g, c.b], t * 3); if (uv) uv.set([U.getX(j), U.getY(j)], t * 2); }
        if (I) for (let j = 0; j < I.count; j++) idx.push(k * nv + I.getX(j)); else for (let j = 0; j < nv; j++) idx.push(k * nv + j);
      }
      const map = o.material.map?.image?.toDataURL?.('image/png');
      return { name, rough: o.material.roughness, metal: o.material.metalness, map, pos, col, uv, idx: new Uint32Array(idx) };
    });
    const { STATIONS } = await import('/js/spec.js'); window.__st = STATIONS; return window.__out.length;
  });
  const meta = [];
  for (let i = 0; i < n; i++) {
    const m = await p.evaluate((i) => { const o = window.__out[i], e = (a) => { if (!a) return null; const u = new Uint8Array(a.buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); };
      return { ...o, pos: e(o.pos), col: e(o.col), uv: e(o.uv), idx: e(o.idx) }; }, i);
    for (const k of ['pos', 'col', 'uv', 'idx']) if (m[k]) fs.writeFileSync(`${out}/${i}.${k}`, Buffer.from(m[k], 'base64'));
    if (m.map) fs.writeFileSync(`${out}/${i}.png`, Buffer.from(m.map.split(',')[1], 'base64'));
    meta.push({ i, name: m.name, rough: m.rough, metal: m.metal, map: !!m.map, uv: !!m.uv });
  }
  fs.writeFileSync(`${out}/meta.json`, JSON.stringify({ meshes: meta, stations: await p.evaluate(() => window.__st), windows: await p.evaluate(() => window.__view.windows) }));
  console.log(n, 'meshes'); await b.close();
})();
