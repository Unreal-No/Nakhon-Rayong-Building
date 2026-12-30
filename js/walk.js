// ฝ่ายพาเดิน: ประตูต้อนรับ เดินในอาคาร ลิฟต์ ผัง และไกด์พาเดินทุกแผนก
import * as THREE from 'three';
import { loadFloor, isLoaded, glassMaterial } from './interior.js';
import { FLOORS, LEVEL } from './spec.js';
import { DOOR } from './building.js';
import { MAT, uniforms } from './materials.js';

const $ = (id) => document.getElementById(id), { clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2;
const EYE = 1.6, KEYS = 'ABCDEFG', wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, ease = (k) => k * k * (3 - 2 * k);
const DX = (DOOR.x0 + DOOR.x1) / 2, inRect = ([a, b, c, d], x, z) => x > a && x < b && z > c && z < d;
/** ลิฟต์ของชั้น: ตัวเลข = แกนกลางแบบผังสมมุติ, วัตถุ = ตำแหน่งเฉพาะชั้น (a = ทิศที่ประตูหัน) */
const liftsOf = (m) => m.lifts.map((l) => { const { x, z, a, w } = typeof l === 'number' ? { x: l, z: -14, a: 0, w: 0.55 } : l, at = (d) => [x + Math.sin(a) * d, z + Math.cos(a) * d]; return { x, z, a, w, out: at(1.3), sill: at(0.4), in: at(-1.2) }; });

const flat = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
const box = (g, m, x0, x1, y0, y1, z0, z1) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m); const n = o.geometry.attributes.position.count; o.geometry.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(n).fill(0.3), 1)); g.add(o); return o; };

/** ประตูบานเลื่อนคู่: shift = ระยะที่แต่ละบานเลื่อน */
class Slider {
  constructor(leaves, shift) { this.leaves = leaves; this.shift = shift; this.k = 0; this.want = 0; this.set(0); }
  set(k) { this.k = k; const e = ease(k) * this.shift; this.leaves[0].position.x = -e; this.leaves[1].position.x = e; }
  update(dt) { if (this.k !== this.want) this.set(clamp(this.k + Math.sign(this.want - this.k) * dt * 1.15, Math.min(this.k, this.want), Math.max(this.k, this.want))); }
}

export function buildEntrance() {
  const g = new THREE.Group(), w = (DOOR.x1 - DOOR.x0) / 2, y0 = LEVEL[0] + 0.03, y1 = 4.12, z = DOOR.z - 0.13; g.position.set(DX, 0, z);
  const leaves = [-1, 1].map((s) => { const l = new THREE.Group(), a = s < 0 ? -w : 0, b = s < 0 ? 0 : w, f = 0.055;
    for (const [p, q, c, d] of [[a, a + f, y0, y1], [b - f, b, y0, y1], [a, b, y0, y0 + 0.09], [a, b, y1 - 0.07, y1]]) box(l, MAT.frame, p, q, c, d, -0.025, 0.025);
    box(l, MAT.glass, a + f, b - f, y0 + 0.09, y1 - 0.07, -0.006, 0.006); const hx = s < 0 ? -0.13 : 0.13; box(l, MAT.steel, hx - 0.015, hx + 0.015, y0 + 0.75, y0 + 1.45, 0.03, 0.06); box(l, MAT.steel, hx - 0.015, hx + 0.015, y0 + 0.75, y0 + 1.45, -0.06, -0.03); g.add(l); return l; });
  g.userData.slider = new Slider(leaves, w - 0.07); return g;
}

function floorDoors({ meta, onDoor }) { // ประตูห้องและประตูลิฟต์ของชั้น
  const g = new THREE.Group(), rooms = [], lifts = [], dark = flat('#1b1d20'), wood = flat('#7a5636'), groove = flat('#4f351f'), gl = glassMaterial(meta.y);
  const list = meta.doors ?? KEYS.split('').map((k) => meta.rooms[k]).filter((r) => r.gate).map((r) => ({ gate: r.gate, style: ['council', 'exec', 'lounge'].includes(r.type) ? 'wood' : 'glass', h: 2.5, w: 1 })), frost = new THREE.MeshBasicMaterial({ color: '#cfd8da', transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  list.forEach(({ gate, style, h: H, w: W }, n) => {
    const h = new THREE.Group(); h.position.set(gate[0], meta.y, gate[1]); h.rotation.y = gate[2]; g.add(h); const zc = 0.15, T = H - 0.06;
    const leaves = [-1, 1].map((s) => { const l = new THREE.Group(), a = s < 0 ? -W : 0, b = a + W;
      if (style === 'wood') { box(l, wood, a + 0.004, b - 0.004, 0.03, 2.5, zc - 0.022, zc + 0.022); for (let i = 1; i < 5; i++) box(l, groove, a + i * 0.2 - 0.005, a + i * 0.2 + 0.005, 0.03, 2.5, zc - 0.024, zc + 0.024); }
      else { for (const [p, q, c, d] of [[a, a + 0.05, 0.03, H], [b - 0.05, b, 0.03, H], [a, b, 0.03, 0.13], [a, b, T, H]]) box(l, dark, p, q, c, d, zc - 0.02, zc + 0.02); box(l, style === 'frost' ? frost : gl, a + 0.05, b - 0.05, 0.13, T, zc - 0.003, zc + 0.003).renderOrder = 5; }
      box(l, flat('#b9bdc1'), s * 0.12 - 0.013, s * 0.12 + 0.013, 0.8, 1.4, zc - 0.05, zc + 0.05); h.add(l); return l; });
    h.updateMatrix(); const inv = h.matrix.clone().invert(); for (const o of onDoor.filter((q) => q.door === n)) { const m = o.mesh; m.geometry.applyMatrix4(inv); m.renderOrder = 7; leaves[new THREE.Vector3(o.x, 0, o.z).applyMatrix4(inv).x < 0 ? 0 : 1].add(m); }
    box(h, dark, -2 * W, 2 * W, H, H + 0.08, zc - 0.04, zc + 0.04); const sl = new Slider(leaves, W - 0.04); sl.at = gate; rooms.push(sl);
  });
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#c9ccd0'); gr.addColorStop(0.55, '#9da2a8'); gr.addColorStop(1, '#7d8288'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '40,45,50'},.05)`; x.fillRect((i * 37) % 64, 0, 1, 256); }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const steel = new THREE.MeshBasicMaterial({ map });
  for (const q of liftsOf(meta)) { const h = new THREE.Group(), w = q.w + 0.01; h.position.set(q.x, meta.y, q.z); h.rotation.y = q.a; g.add(h); lifts.push(new Slider([-1, 1].map((s) => { const l = new THREE.Group(); box(l, steel, s < 0 ? -w : 0.004, s < 0 ? -0.004 : w, 0.02, 2.22, -0.02, 0.02); h.add(l); return l; }), q.w - 0.02)); }
  return { g, rooms, lifts };
}

export function createWalk({ scene, cam, renderer, shell, entrance, caption, narrate, calm, onExit, onFloor }) {
  const S = { on: false, inside: false, floor: -1, data: null, reflect: true, guiding: false }, mirrorScene = new THREE.Scene();
  const P = new THREE.Vector3(), doors = new Map(), tasks = new Set(), keys = new Set(), hide = shell.children.filter((m) => ['floor', 'dark'].includes(m.name)), glass = MAT.glass;
  let yaw = 0, pitch = 0, bob = 0, job = null, locked = false, queued = null, room = null, glide = 0, fov = 62, scripted = null, muteRoom = false, here = null;

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); ring.renderOrder = 3; ring.visible = false; scene.add(ring);

  // ── งานที่กินเวลา: หยุดได้ และข้ามได้ ──
  const alive = (j) => j.on && !j.rush;
  const task = (j, step) => (alive(j) ? new Promise((res) => tasks.add({ j, step, res })) : Promise.resolve());
  const anim = (j, sec, fn) => { let t = 0; return task(j, (dt) => { t = Math.min(1, t + dt / sec); fn(ease(t)); return t >= 1; }); };
  async function run(fn, guide = false) {
    if (locked) { queued = [fn, guide]; return; }
    if (job) job.on = false; flush(); ring.visible = false; const j = (job = { on: true, rush: false, guide }); setGuide(guide);
    try { await fn(j); } catch (e) { console.error(e); caption('โหลดไม่สำเร็จ', 'ตรวจอินเทอร์เน็ตแล้วลองกดอีกครั้ง'); locked = false; }
    if (job === j) { job = null; skip(null); setGuide(false); }
    if (queued && !locked) { const q = queued; queued = null; await run(...q); }
  }
  const flush = () => { for (const t of [...tasks]) if (!alive(t.j)) { tasks.delete(t); t.res(); } };
  function skip(label) { $('skip').hidden = !label; if (label) $('skip').textContent = label; }
  function setGuide(v) { S.guiding = v; $('guide').textContent = v ? 'หยุดไกด์' : S.on ? 'ให้ไกด์พาเดิน' : 'ให้ไกด์พาชม'; }
  $('skip').onclick = () => { if (job) { job.rush = true; flush(); skip(null); } };
  const fade = (v) => { $('fade').classList.toggle('on', !!v); return new Promise((r) => setTimeout(r, 330)); };

  // ── ชั้น ──
  async function fetchFloor(i) {
    const name = FLOORS[i].name; if (!isLoaded(i)) caption(`กำลังเตรียม${name}`, 'กำลังโหลดห้องและแสงประมาณ 3 MB');
    const d = await loadFloor(i);
    if (!doors.has(i)) { const q = floorDoors(d); d.group.add(q.g); doors.set(i, q); } return d;
  }
  function show(d) {
    if (S.data) { scene.remove(S.data.group); mirrorScene.remove(S.data.mirror); }
    S.data = d; S.floor = d ? d.i : -1; if (!d) return; scene.add(d.group); mirrorScene.add(d.mirror); d.reflect(S.reflect ? 1 : 0); P.y = LEVEL[d.i];
    const q = doors.get(d.i); [...q.rooms, ...q.lifts].forEach((s) => { s.want = 0; s.set(0); }); room = undefined; list(); onFloor(d.i);
  }

  // ── เคลื่อนที่ ──
  const face = (x, z) => Math.atan2(-(x - P.x), -(z - P.z));
  function smooth(pts) { const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], f = (p) => { const L = Math.hypot(p[0] - b[0], p[1] - b[1]), k = Math.min(0.45, L * 0.4) / Math.max(L, 1e-6); return [b[0] + (p[0] - b[0]) * k, b[1] + (p[1] - b[1]) * k]; }, p = f(a), q = f(c); for (let t = 0; t <= 1; t += 0.25) out.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } out.push(pts.at(-1)); return out; }
  function walkPath(j, raw, speed = 2.9) {
    if (!raw || raw.length < 2) return Promise.resolve(); const pts = smooth(raw), D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = D.at(-1), at = (s) => { let i = 1; while (i < D.length - 1 && D[i] < s) i++; const k = clamp((s - D[i - 1]) / Math.max(1e-6, D[i] - D[i - 1]), 0, 1); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; }; let s = 0, v = 0;
    return task(j, (dt) => {
      const a = at(Math.min(L, s + 1.5)), d = Math.hypot(a[0] - P.x, a[1] - P.z) > 0.25 && !j.free ? wrap(face(...a) - yaw) : 0; yaw += clamp(d * (1 - Math.exp(-dt * 4)), -dt * 2.6, dt * 2.6); if (!j.free) pitch *= Math.exp(-dt * 2);
      v = Math.min(v + dt * 4, speed * Math.max(0.12, Math.cos(clamp(d, -1.5, 1.5)) ** 2), Math.sqrt(5 * (L - s)) + 0.25); s = Math.min(L, s + v * dt); [P.x, P.z] = at(s); bob += v * dt; return s >= L - 1e-3;
    });
  }
  const turn = (j, y, p = 0, sec) => { if (j.free) return Promise.resolve(); const y0 = yaw, p0 = pitch, d = wrap(y - yaw); return anim(j, sec ?? clamp(Math.abs(d) * 0.6, 0.35, 1.3), (k) => { yaw = y0 + d * k; pitch = lerp(p0, p, k); }); };
  const lookAt = (j, [x, y, z]) => turn(j, face(x, z), Math.atan2(y - P.y - EYE, Math.hypot(x - P.x, z - P.z)));
  function pose(x, z, l) { P.x = x; P.z = z; if (l) { yaw = face(l[0], l[2]); pitch = Math.atan2(l[1] - P.y - EYE, Math.hypot(l[0] - x, l[2] - z)); } }

  async function ride(j, i) { // เดินไปหน้าลิฟต์ เข้า ปิดประตู เปลี่ยนชั้น เปิด เดินออก
    const all = liftsOf(S.data.meta), li = all.reduce((b, q, k) => (Math.hypot(q.x - P.x, q.z - P.z) < Math.hypot(all[b].x - P.x, all[b].z - P.z) ? k : b), 0), L = all[li], next = fetchFloor(i); next.catch(() => {});
    caption(`ไป${FLOORS[i].name}`, S.data.meta.real ? 'เดินไปขึ้นลิฟต์ที่โถงบันได' : 'เดินไปขึ้นลิฟต์กลางอาคาร'); await walkPath(j, S.data.nav.path([P.x, P.z], L.out), 3.4); if (!alive(j)) return;
    j.free = false; await turn(j, L.a, 0); if (!alive(j)) return; const from = doors.get(S.floor).lifts[li]; from.want = 1; await anim(j, 0.75, () => {}); if (!alive(j)) return;
    locked = true; await walkPath(j, [[P.x, P.z], L.sill, L.in], 1.9); await turn(j, L.a + Math.PI, 0, 0.9); from.want = 0; await anim(j, 0.95, () => {});
    const d = await next; if (!j.on) return;
    const a = S.floor, n = Math.abs(i - a); caption(`${FLOORS[a].name}`, i > a ? 'ลิฟต์กำลังขึ้น' : 'ลิฟต์กำลังลง');
    await anim(j, 0.7 + 0.6 * n, (k) => { const q = a + Math.round((i - a) * k); $('name').textContent = FLOORS[q].name; S.shake = Math.sin(Math.PI * k) * 0.004; }); S.shake = 0; if (!j.on) return;
    show(d); const M = liftsOf(d.meta)[Math.min(li, d.meta.lifts.length - 1)], to = doors.get(i).lifts[Math.min(li, d.meta.lifts.length - 1)]; [P.x, P.z] = M.in; yaw += M.a - L.a; /* ภายในตู้เหมือนกันทุกชั้น จึงย้ายตำแหน่งได้โดยไม่เห็น */
    to.want = 1; await anim(j, 0.75, () => {}); await walkPath(j, [[P.x, P.z], M.out], 1.9); if (!j.on) return; [P.x, P.z] = M.out; to.want = 0; locked = false; if (queued || j.last) j.on = false;
  }
  async function jump(j, i, x, z, l) { await fade(1); if (!j.on) return fade(0); const d = await fetchFloor(i); if (!j.on) return fade(0); locked = false; if (S.data !== d) show(d); else P.y = LEVEL[i]; inside(true); scripted = null; pose(x, z, l); j.rush = false; await fade(0); }
  async function goRoom(j, i, k) {
    if (calm) { const d = await fetchFloor(i), r = d.meta.rooms[k]; await jump(j, i, ...r.stop, r.look); return j.on; }
    skip('ข้ามไปถึงเลย'); if (S.floor !== i) await ride(j, i);
    if (alive(j)) { const r = S.data.meta.rooms[k]; await walkPath(j, S.data.nav.path([P.x, P.z], r.stop)); if (alive(j)) await lookAt(j, r.look); }
    if (j.on && j.rush) { const d = await fetchFloor(i), r = d.meta.rooms[k]; await jump(j, i, ...r.stop, r.look); }
    skip(null); return j.on;
  }
  async function goFloor(j, i) {
    if (S.floor === i) return; if (!calm) { skip('ข้ามไปถึงเลย'); await ride(j, i); }
    if (j.on && (calm || j.rush)) await arrive(j, i);
    if (j.on && !calm && !S.data.meta.real) { const l = P.x < 0 ? -3.1 : 3.1; await lookAt(j, [l, P.y + 1.6, -13.9]); } skip(null);
  }
  async function arrive(j, i) { const m = (await fetchFloor(i)).meta, [L] = liftsOf(m); return m.real ? jump(j, i, ...L.out, [L.out[0] * 2 - L.x, LEVEL[i] + EYE, L.out[1] * 2 - L.z]) : jump(j, i, 0, L.out[1], [0, LEVEL[i] + EYE, -20]); }

  // ── เข้าอาคาร ──
  function inside(v) { S.inside = v; document.documentElement.classList.toggle('inside', v); v ? uniforms.uCap.value.setRGB(0.02, 0.022, 0.025) : uniforms.uCap.value.setRGB(0.3, 0.105, 0.04); hide.forEach((m) => { m.visible = !v; }); if (v) { glass.opacity = 0.07; cam.near = 0.07; } else cam.near = 0.3; cam.updateProjectionMatrix(); }
  function begin() {
    S.on = true; fov = cam.fov; glass.transparent = true; glass.opacity = 1; glass.depthWrite = false; glass.needsUpdate = true; setGuide(false);
  }
  function enter() {
    begin(); entrance.want = 0;
    return run(async (j) => {
      const c0 = cam.position.clone(), look0 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(30).add(c0); scripted = { p: c0.clone(), t: look0.clone() };
      const load = fetchFloor(0); load.then(() => { if (scripted && S.floor < 0) caption('กำลังพาไปที่ประตูหน้า', 'ห้องภายในพร้อมแล้ว'); }, () => {}); const door = new THREE.Vector3(DX, 3.1, DOOR.z), st = new THREE.Vector3(DX, 6.4, 21);
      if (calm) { const d = await load; show(d); entrance.want = 1; const r = d.meta.rooms.A; await jump(j, 0, ...r.stop, r.look); scripted = null; hello(); return; }
      skip('ข้ามไปถึงเลย');
      const cz = -13, a0 = Math.atan2(c0.x, c0.z - cz), r0 = Math.hypot(c0.x, c0.z - cz), a1 = Math.atan2(st.x, st.z - cz), r1 = Math.hypot(st.x, st.z - cz), da = wrap(a1 - a0), big = Math.abs(da);
      await anim(j, 1.6 + big * 1.1, (k) => { const a = a0 + da * k, r = lerp(r0, r1, k) + Math.sin(Math.PI * k) * big * 7; scripted.p.set(Math.sin(a) * r, lerp(c0.y, st.y, k) + Math.sin(Math.PI * k) * big * 6, cz + Math.cos(a) * r); scripted.t.lerpVectors(look0, door, Math.min(1, k * 1.6)); });
      const d = await load; if (!j.on) return; if (S.data !== d) show(d);
      caption('ยินดีต้อนรับ', 'เชิญด้านในครับ ประตูกำลังเปิด'); const y1 = LEVEL[0] + EYE, mid = new THREE.Vector3(DX, y1, 3.4), end = new THREE.Vector3(DX, y1, -5.6), p0 = scripted.p.clone(), tA = new THREE.Vector3(DX, y1 - 0.1, -10);
      if (alive(j)) await anim(j, 3.4, (k) => { scripted.p.lerpVectors(p0, mid, k); scripted.p.y = lerp(p0.y, y1, ease(clamp((17 - scripted.p.z) / 10, 0, 1))); scripted.t.lerpVectors(door, tA, k); if (scripted.p.z < 11) entrance.want = 1; glass.opacity = lerp(1, 0.07, clamp(k * 1.5 - 0.4, 0, 1)); });
      entrance.want = 1; if (alive(j)) { cam.near = 0.07; cam.updateProjectionMatrix(); await anim(j, 3, (k) => { scripted.p.lerpVectors(mid, end, k); if (scripted.p.z < DOOR.z) inside(true); }); }
      if (!j.on) return; const r = d.meta.rooms.A; if (j.rush) await jump(j, 0, ...r.stop, r.look); else { inside(true); pose(...r.stop, [DX, y1 - 0.1, -10]); } scripted = null; hello();
      setTimeout(() => { if (S.on) [1, 2, 3].reduce((p, i) => p.then(() => S.on && loadFloor(i)), Promise.resolve()).catch(() => {}); }, 2500);
    });
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  function hello() { room = 'A'; mark(); muteRoom = true; caption('ยินดีต้อนรับสู่โถงชั้น 1', touch ? 'แตะพื้นเพื่อเดินไปจุดนั้น ลากเพื่อมองรอบตัว หรือเลือกแผนกจากผัง' : 'คลิกพื้นเพื่อเดินไปจุดนั้น ลากเพื่อมองรอบตัว ใช้ปุ่มลูกศรเดินได้ หรือเลือกแผนกจากผัง'); }
  function enterAt(i) { begin(); entrance.want = 0; return run(async (j) => { scripted = { p: cam.position.clone(), t: new THREE.Vector3(1, LEVEL[i], -12) }; await arrive(j, i); scripted = null; }); }
  async function leave() {
    if (!S.on) return; self.speechSynthesis?.cancel(); await fade(1); S.on = false; if (job) job.on = false; locked = false; queued = null; flush(); keys.clear(); skip(null); scripted = null; show(null); inside(false); ring.visible = false; entrance.want = 0; entrance.set(0);
    Object.assign(glass, { transparent: false, opacity: 1, depthWrite: true, needsUpdate: true }); setGuide(false); onExit(); fade(0);
  }

  // ── ไกด์พาเดินครบทุกแผนก ──
  function guide() {
    if (!S.inside && !S.guiding) return;
    if (S.guiding) { if (locked && job) { job.last = true; self.speechSynthesis?.cancel(); setGuide(false); return; } /* อยู่ในลิฟต์: ไปถึงชั้นก่อนแล้วค่อยหยุด */ if (job) job.on = false; flush(); self.speechSynthesis?.cancel(); setGuide(false); skip(null); room = undefined; return; }
    run(async (j) => {
      const orderOf = (q) => (q === 0 ? KEYS : 'ABCEGFD'); /* ชั้น 1 เรียงตามผังจริง */ let i = S.floor, n = Math.max(0, room && room !== 'A' ? orderOf(i).indexOf(room) : 0);
      for (; i < 4 && j.on; i++, n = 0) for (const order = orderOf(i); n < order.length && j.on; n++) {
        const k = order[n]; if (!(await goRoom(j, i, k))) return; const r = S.data.meta.rooms[k]; caption(r.name, r.text); skip(n < order.length - 1 ? 'ไปแผนกถัดไป' : i < 3 ? `ขึ้น${FLOORS[i + 1].name}` : null);
        const y0 = yaw; let t = 0; if (!calm) task(j, (dt) => { t += dt; if (!j.free) yaw = y0 + Math.sin(t * 0.32) * 0.42; return j.talkDone; }); j.talkDone = false; await narrate(r.name, r.text, j); j.talkDone = true; j.rush = false; await new Promise((q) => setTimeout(q, 60));
      }
      if (j.on) caption('ครบทุกแผนกแล้ว', 'ขอบคุณที่มาเยี่ยมชมครับ เดินต่อเองได้ หรือกดออกจากอาคารเพื่อกลับไปด้านนอก');
    }, true);
  }

  // ── ผังและรายชื่อแผนก ──
  const map = $('map'), mx = map.getContext('2d'), VX = -20.6, VZ = -32.4, VS = 36.4; let base = null, drawn = '';
  function list() {
    const m = S.data.meta; $('plannote').textContent = m.real ? 'ชั้นนี้จำลองจากวิดีโอจริง' : 'ชั้นนี้ยังเป็นผังสมมุติ รอข้อมูลจริง'; $("planname").textContent = `${FLOORS[S.floor].name}\n${m.theme}`;
    $('rooms').innerHTML = [...KEYS].map((k, i) => `<li><button data-k="${k}"><b style="background:${m.rooms[k].accent}">${i + 1}</b>${m.rooms[k].name}</button></li>`).join('');
    const px = 520, c = (base = document.createElement('canvas')); c.width = c.height = px; const x = c.getContext('2d'), u = (v) => ((v - VX) / VS) * px, w = (v) => ((v - VZ) / VS) * px;
    const poly = () => { x.beginPath(); m.poly.forEach(([a, b], i) => (i ? x.lineTo(u(a), w(b)) : x.moveTo(u(a), w(b)))); x.closePath(); }; poly(); x.fillStyle = '#e9ebed'; x.fill(); x.save(); poly(); x.clip();
    x.font = '700 30px "Bai Jamjuree",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...KEYS].forEach((k, i) => { const r = m.rooms[k], [a, b, p, q] = r.rect; x.fillStyle = '#fff'; x.fillRect(u(a), w(p), u(b) - u(a), w(q) - w(p)); x.globalAlpha = 0.16; x.fillStyle = r.accent; x.fillRect(u(a), w(p), u(b) - u(a), w(q) - w(p)); x.globalAlpha = 1; x.strokeStyle = '#59606b'; x.lineWidth = 3; x.strokeRect(u(a), w(p), u(b) - u(a), w(q) - w(p)); x.fillStyle = '#23272f'; x.fillText(i + 1, u((a + b) / 2 + (k === 'F' ? 1.5 : 0)), w((p + q) / 2)); });
    x.font = '600 22px Anuphan,"Noto Sans Thai",sans-serif'; const [L] = liftsOf(m), bx = m.real ? [L.x - 0.9, L.x + 0.9, L.z + 0.1, L.z + 2.1] : [-4, 4, -21, -14]; x.fillStyle = '#59606b'; x.fillRect(u(bx[0]), w(bx[2]), u(bx[1]) - u(bx[0]), w(bx[3]) - w(bx[2])); x.fillStyle = m.real ? '#59606b' : '#fff'; x.fillText('ลิฟต์', u((bx[0] + bx[1]) / 2), w(m.real ? bx[3] + 0.8 : -17.5));
    x.fillStyle = '#e9ebed'; for (const g of m.doors?.map((q) => q.gate) ?? [...KEYS].map((k) => m.rooms[k].gate)) { if (g) { const s = Math.abs(Math.sin(g[2])) > 0.5; x.fillRect(u(g[0]) - (s ? 4 : 13), w(g[1]) - (s ? 13 : 4), s ? 8 : 26, s ? 26 : 8); } }
    x.restore(); poly(); x.strokeStyle = '#3a414d'; x.lineWidth = 5; x.stroke(); drawn = ''; mark();
  }
  function plan() {
    if (!base || $('plan').offsetParent === null) return; const id = [P.x.toFixed(1), P.z.toFixed(1), yaw.toFixed(2), room, S.floor].join(); if (id === drawn) return; drawn = id;
    const px = map.width, u = (v) => ((v - VX) / VS) * px, w = (v) => ((v - VZ) / VS) * px; mx.clearRect(0, 0, px, px); mx.drawImage(base, 0, 0, px, px);
    mx.save(); mx.translate(u(P.x), w(P.z)); mx.rotate(-yaw); mx.fillStyle = '#b4501f40'; mx.beginPath(); mx.moveTo(0, 0); mx.arc(0, 0, 74, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); mx.fill(); mx.fillStyle = '#b4501f'; mx.strokeStyle = '#fff'; mx.lineWidth = 5; mx.beginPath(); mx.arc(0, 0, 13, 0, 7); mx.stroke(); mx.fill(); mx.restore();
  }
  function mark() { for (const b of $('rooms').querySelectorAll('button')) b.toggleAttribute('aria-current', b.dataset.k === room); }
  $('rooms').onclick = (e) => { const b = e.target.closest('button'); if (b) go(S.floor, b.dataset.k); };
  map.onclick = (e) => { const r = map.getBoundingClientRect(), x = VX + ((e.clientX - r.left) / r.width) * VS, z = VZ + ((e.clientY - r.top) / r.height) * VS, m = S.data?.meta; if (!m) return; const k = [...KEYS].find((q) => inRect(m.rooms[q].rect, x, z)); if (k) go(S.floor, k); };
  const go = (i, k) => { if (S.inside || locked) { shut(); return run((j) => goRoom(j, i, k).then(() => { if (j.on) say(true); })); } };
  const shut = () => { if (innerWidth < 1081) togglePlan(false); };
  function togglePlan(v = !document.documentElement.classList.contains('plan')) { document.documentElement.classList.toggle('plan', v); $('planbtn').setAttribute('aria-expanded', v); drawn = ''; }
  $('planbtn').onclick = () => togglePlan();

  function say(force) {
    const m = S.data?.meta; if (!m || locked || scripted) return; const at = [...KEYS].find((q) => Math.hypot(P.x - m.rooms[q].stop[0], P.z - m.rooms[q].stop[1]) < 0.5) /* จุดยืนชมของห้องนั้น */, spot = at ? null : m.areas?.find((q) => inRect(q.rect, P.x, P.z)), k = at ?? (spot?.first ? null : [...KEYS].find((q) => inRect(m.rooms[q].rect, P.x, P.z)) ?? null), was = here; here = spot;
    if (k === room && (k || spot?.name === was?.name) && !force) return; if (k !== room) muteRoom = false; room = k; mark(); if (muteRoom && !force) return;
    if (k) caption(m.rooms[k].name, m.rooms[k].text); else if (!job || !job.guide) spot ? caption(spot.name, spot.text) : caption(`โถงทางเดิน ${FLOORS[S.floor].name}`, m.theme);
  }

  // ── ควบคุม ──
  const el = renderer.domElement, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let drag = null;
  function pickFloor(e) {
    const r = el.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(v2, cam); const h = ray.intersectObjects([S.data.arch, S.data.floor])[0]; if (!h) return null;
    const p = h.point; if (p.y > P.y + 0.2) p.addScaledVector(ray.ray.direction, -0.6); return S.data.nav.near(p.x, p.z);
  }
  el.addEventListener('pointerdown', (e) => { if (!S.on || !S.inside) return; drag = { x: e.clientX, y: e.clientY, m: 0 }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!S.on || !S.inside) return;
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 6 && !locked) { if (job) job.free = true; const k = 0.0042; yaw += dx * k; pitch = clamp(pitch + dy * k * 0.8, -0.9, 0.9); ring.visible = false; } }
    else if (e.pointerType === 'mouse' && !job && S.data) { const p = pickFloor(e); ring.visible = !!p; if (p) ring.position.set(p[0], P.y + 0.045, p[1]); }
  });
  el.addEventListener('pointercancel', () => { drag = null; }); el.addEventListener('pointerleave', () => { if (!job) ring.visible = false; });
  el.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; if (!S.on || !S.inside || !d || d.m > 6 || locked || !S.data) return; const p = pickFloor(e); if (!p) return; shut();
    run(async (j) => { const way = S.data.nav.path([P.x, P.z], p); if (!way) return; if (calm) { pose(...way.at(-1)); return; } ring.position.set(way.at(-1)[0], P.y + 0.045, way.at(-1)[1]); ring.visible = true; await walkPath(j, way); if (j.on) ring.visible = false; });
  });
  el.addEventListener('wheel', (e) => { if (S.on && S.inside && !locked) { stop(); glide = clamp(glide - e.deltaY * 0.006, -2.5, 2.5); } }, { passive: true });
  const MOVE = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowLeft: 1, ArrowRight: -1, KeyQ: 1, KeyE: -1 };
  addEventListener('keydown', (e) => { if (!S.on || !S.inside || e.ctrlKey || e.metaKey || e.altKey || !(e.code in MOVE)) return; e.preventDefault(); keys.add(e.code); if (!locked) stop(); });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const stop = () => { if (job && !locked) { job.on = false; flush(); self.speechSynthesis?.cancel(); room = undefined; } ring.visible = false; };
  const tryMove = (dx, dz) => { const n = S.data.nav; if (!n.can(P.x, P.z)) { const q = n.near(P.x, P.z); if (q) { P.x += (q[0] - P.x) * 0.3; P.z += (q[1] - P.z) * 0.3; } return; } if (n.can(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; } else if (n.can(P.x + dx, P.z)) P.x += dx; else if (n.can(P.x, P.z + dz)) P.z += dz; };

  function update(dt, now) {
    for (const t of [...tasks]) if (!alive(t.j) || t.step(dt)) { tasks.delete(t); t.res(); }
    entrance.update(dt); if (S.inside && S.floor === 0 && !scripted) entrance.want = P.z > -7 && Math.abs(P.x - DX) < 2.6 ? 1 : 0;
    if (S.inside && S.data && !locked && !scripted) {
      let fx = 0, fz = 0, t = 0; for (const k of keys) { const m = MOVE[k]; if (typeof m === 'number') t += m; else { fx += m[0]; fz += m[1]; } }
      yaw += t * dt * 1.7; let v = fz * dt * 2.9; if (Math.abs(glide) > 0.01) { const g = glide * Math.min(1, dt * 5); glide -= g; v += g; } if (v || fx) { const s = fx * dt * 2.4, sy = Math.sin(yaw), cy = Math.cos(yaw); tryMove(-sy * v + cy * s, -cy * v - sy * s); bob += Math.abs(v); }
    }
    if (S.data) { const q = doors.get(S.floor); for (const s of q.rooms) { s.want = Math.hypot(P.x - s.at[0], P.z - s.at[1]) < 3.1 ? 1 : 0; s.update(dt); } q.lifts.forEach((s) => s.update(dt)); }
    const f = S.inside || scripted ? clamp(2 * Math.atan(Math.tan(0.82) / cam.aspect) * 57.3, 62, 80) : 42; if (Math.abs(f - fov) > 0.01 || Math.abs(cam.fov - fov) > 0.01) { fov += (f - fov) * (calm ? 1 : 1 - Math.exp(-dt * 1.6)); cam.fov = fov; cam.updateProjectionMatrix(); }
    if (scripted) { cam.position.copy(scripted.p); cam.lookAt(scripted.t); if (S.inside) { P.x = scripted.p.x; P.z = scripted.p.z; } }
    else { cam.position.set(P.x, P.y + EYE + (calm ? 0 : Math.sin(bob * 4.4) * 0.012 + (S.shake || 0) * Math.sin(now * 0.05)), P.z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); say(); plan(); }
  }
  function render() {
    if (!S.inside || !S.reflect || !S.data) return renderer.render(scene, cam);
    renderer.autoClear = false; renderer.setClearColor('#c9d8e2'); renderer.clear(); renderer.render(mirrorScene, cam); renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = true;
  }
  return { S, enter, enterAt, leave, guide, update, render, stop, go, goFloor: (i) => { if (S.inside || locked) { shut(); return run((j) => goFloor(j, i).then(() => { if (j.on) say(true); })); } }, setReflect(v) { S.reflect = v; S.data?.reflect(v ? 1 : 0); }, get pos() { return { x: P.x, y: P.y, z: P.z, yaw, room, floor: S.floor, busy: !!job, locked }; }, pose, look: (a, b = 0) => { yaw = a; pitch = b; } };
}
