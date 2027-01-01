// ปลูกต้นไม้ด้วย EZ-Tree (MIT) แล้วส่งออกเป็นไฟล์ดิบให้ Blender และเว็บใช้
// ใช้: node trees.cjs <โฟลเดอร์ออก> <url ของ three.module> <url ของ ez-tree.es.js>   หน่วยผลลัพธ์เป็นเมตร
const { chromium } = require('playwright'), fs = require('fs');
const [, , out, three, ez] = process.argv;
const K = 0.3; // 1 หน่วยของ EZ-Tree = 0.3 ม.
const SPEC = {
  // ก้ามปูใหญ่ข้างอาคาร: ลำต้นสั้น กิ่งแผ่กว้าง พุ่มเป็นร่ม
  rain: { base: 'ash_large', seed: 1207, branch: { angle: { 1: 58, 2: 46, 3: 42 }, children: { 0: 9, 1: 6, 2: 5 }, force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.012 }, gnarliness: { 0: 0.05, 1: 0.24, 2: 0.2, 3: 0.08 }, length: { 0: 33, 1: 33, 2: 17, 3: 6.5 }, radius: { 0: 2.7, 1: 0.6, 2: 0.66, 3: 0.8 }, sections: { 0: 12, 1: 10, 2: 6, 3: 4 }, segments: { 0: 14, 1: 8, 2: 5, 3: 3 }, start: { 1: 0.3, 2: 0.22, 3: 0.05 }, taper: { 0: 0.72, 1: 0.66, 2: 0.74, 3: 0.3 } }, leaves: { angle: 42, count: 15, start: 0.02, size: 3.5, sizeVariance: 0.6 } },
  // ไม้กลางริมรั้ว
  mid: { base: 'ash_medium', seed: 41, branch: { children: { 0: 8, 1: 5, 2: 4 }, angle: { 1: 52, 2: 58, 3: 55 }, length: { 0: 27, 1: 17, 2: 8.5, 3: 4.4 }, radius: { 0: 1.1, 1: 0.6, 2: 0.7, 3: 0.7 }, force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.01 } }, leaves: { angle: 50, count: 14, start: 0.02, size: 2.9 } },
  // ทรงพุ่มแน่น ใบกลม
  round: { base: 'ash_medium', seed: 977, leaf: 'aspen', branch: { children: { 0: 11, 1: 5, 2: 3 }, angle: { 1: 60, 2: 55, 3: 50 }, length: { 0: 24, 1: 12, 2: 7.5, 3: 4 }, radius: { 0: 1, 1: 0.55, 2: 0.7, 3: 0.7 }, start: { 1: 0.3, 2: 0.2, 3: 0 }, force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.02 } }, leaves: { angle: 48, count: 15, start: 0.02, size: 2.7 } },
  bush: { base: 'bush_1', seed: 11, branch: { children: { 0: 9, 1: 4, 2: 3 }, length: { 0: 0.1, 1: 5, 2: 2.6, 3: 2 } }, leaves: { count: 9, size: 1.35, angle: 50 } },
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 200)));
  await p.goto(new URL('/', ez).href);
  await p.setContent(`<script type="importmap">{"imports":{"three":"${three}"}}</script><script type="module">import {Tree} from '${ez}';window.Tree=Tree;</script>`);
  await p.waitForFunction(() => window.Tree); fs.mkdirSync(out, { recursive: true }); const meta = {};
  for (const [name, s] of Object.entries(SPEC)) {
    const r = await p.evaluate(({ s, K }) => {
      const t = new window.Tree(); t.loadPreset(s.base.replace(/_(\w)/, (_, c) => ' ' + c.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase()));
      const o = t.options; o.seed = s.seed; for (const [k, v] of Object.entries(s.branch)) o.branch[k] = typeof v === 'object' ? { ...o.branch[k], ...v } : v; Object.assign(o.leaves, s.leaves); if (s.leaf) o.leaves.type = s.leaf; t.generate();
      const get = (m) => { const g = m.geometry, a = g.attributes; return { pos: Array.from(a.position.array, (x) => +(x * K).toFixed(4)), nor: Array.from(a.normal.array, (x) => +x.toFixed(3)), uv: Array.from(a.uv.array, (x) => +x.toFixed(4)), idx: Array.from(g.index.array) }; };
      return { wood: get(t.branchesMesh), leaf: get(t.leavesMesh) };
    }, { s, K });
    for (const part of ['wood', 'leaf']) { const d = r[part]; for (const k of ['pos', 'nor', 'uv']) fs.writeFileSync(`${out}/${name}.${part}.${k}`, Buffer.from(new Float32Array(d[k]).buffer)); fs.writeFileSync(`${out}/${name}.${part}.idx`, Buffer.from(new Uint32Array(d.idx).buffer)); }
    const q = r.leaf.pos, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < q.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q[i]); hi[i % 3] = Math.max(hi[i % 3], q[i]); }
    meta[name] = { leaf: s.leaf || 'ash', lo, hi, wood: r.wood.idx.length / 3, leaves: r.leaf.idx.length / 3 }; console.log(name, JSON.stringify(meta[name]));
  }
  fs.writeFileSync(`${out}/meta.json`, JSON.stringify(meta)); await b.close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
