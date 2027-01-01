// ฝ่ายพาชม: กล้อง โหมดเลื่อนชม โหมดสำรวจชั้น และไกด์บรรยาย
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/OrbitControls.js';
import { STATIONS, FLOORS, LEVEL } from './spec.js';
import { cutPlane, loadTextures, sway, uniforms } from './materials.js';
import { loadTrees } from './trees.js';
import { loadLight } from './light.js';
import { buildBuilding, buildPickers } from './building.js';
import { buildSite } from './site.js';
import { buildSky } from './sky.js';
import { loadFloor } from './interior.js';
import { buildEntrance, createWalk } from './walk.js';
import { createStill, WIDE } from './still.js';
import { loadCast, peopleOutside } from './people.js';

const $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp, root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = STATIONS.length, FULL = 40; // FULL = ระนาบตัดอยู่เหนืออาคาร

try { await start(); } catch (e) {
  console.error(e); $('load').innerHTML = '<p>เครื่องนี้เปิดภาพ 3 มิติไม่ได้ ลองใช้ Chrome, Edge หรือ Safari รุ่นใหม่ และเปิดการเร่งความเร็วกราฟิก</p>';
}

async function start() {
  const stage = $('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.CustomToneMapping; renderer.localClippingEnabled = true; stage.prepend(renderer.domElement);
  const step = (t) => { $('loadtext').textContent = t; return new Promise((r) => setTimeout(r, 30)); };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.3, 1200);
  await step('กำลังขนวัสดุและต้นไม้'); loadCast().catch(() => {}); await Promise.all([loadTextures(), loadTrees()]);
  await step('กำลังจัดแสงและท้องฟ้า'); const setTime = buildSky(scene, renderer);
  await step('กำลังก่อสร้างอาคาร'); const shell = buildBuilding(), gate = buildEntrance(); scene.add(shell, gate); setTime.probe([shell, gate]); const pick = buildPickers(); scene.add(...pick);
  await step('กำลังปลูกต้นไม้และจัดบริเวณ'); const site = buildSite(); scene.add(site);
  await peopleOutside().then((g) => scene.add(g), (e) => console.warn('ไม่มีคนหน้าตึก', e));
  await step('กำลังจัดแสงเงา'); await loadLight(shell, site, gate);
  const flagTime = site.children.at(-1).userData.time;

  // ── สถานะ ──
  let mode = 'tour', floor = -1, hover = -1, manual = null, dusk = 0, cut = FULL, at = 0, shown = -1, fly = null, guide = null, dirty = true;
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enabled: false, enableDamping: true, minDistance: 14, maxDistance: 95, maxPolarAngle: 1.52, enablePan: false });

  const curve = (k) => new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s[k])), false, 'centripetal');
  const cp = curve('p'), ct = curve('t');
  const along = (t) => { const i = Math.min(Math.floor(t), N - 2), f = t - i, e = f * f * (3 - 2 * f); return (i + f * 0.45 + e * 0.55) / (N - 1); };
  const tourPose = (t) => { const s = along(t); cp.getPoint(s, pos); ct.getPoint(s, look); };

  // ── ขนาดจอ ──
  let ratio = Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2);
  let lift = 0; // จอมือถือ: ยกภาพขึ้นให้อาคารพ้นการ์ดข้อมูล (สัดส่วนของความสูงจอ)
  const shift = () => { const w = stage.clientWidth, h = stage.clientHeight; lift ? cam.setViewOffset(w, h, 0, h * lift, w, h) : cam.clearViewOffset(); };
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h;
    // จอแนวตั้ง: ขยายมุมกล้องให้เห็นตัวอาคารครบ
    if (mode !== 'walk') cam.fov = clamp(2 * Math.atan(Math.tan((56 * Math.PI) / 360) / cam.aspect) * 57.3, 42, 72);
    if (mode !== 'walk' && cam.aspect > WIDE && cam.aspect < 2.75) cam.fov = 2 * Math.atan((Math.tan((21 * Math.PI) / 180) * WIDE) / cam.aspect) * 57.2958; // จอกว้างมาก: ซูมเข้านิด ให้ภาพเรนเดอร์ยังคลุมเต็มจอ (มือถือแนวนอนแบนเกินไป ใช้ฉากสดแทน)
    cam.updateProjectionMatrix(); shift();
  }
  new ResizeObserver(resize).observe(stage); resize();

  // ── เลื่อนชม ──
  $('track').style.height = `${N * 90 + 100}vh`;
  const span = () => root.scrollHeight - innerHeight, tNow = () => clamp((scrollY / Math.max(1, span())) * (N - 1), 0, N - 1);
  const goTo = (i, smooth = true) => scrollTo({ top: (i / (N - 1)) * span(), behavior: smooth && !calm ? 'smooth' : 'instant' });
  $('stops').innerHTML = STATIONS.map((s, i) => `<button id="stop-${i}" aria-label="${s.name}" title="${s.name}"></button>`).join('');
  [...$('stops').children].forEach((b, i) => { b.onclick = () => { stopGuide(); goTo(i); }; });

  function caption(name, text) { $('name').textContent = name; $('text').textContent = text; }
  function showStation(i) { if (i === shown) return; shown = i; caption(STATIONS[i].name, STATIONS[i].text);
    [...$('stops').children].forEach((b, j) => b.toggleAttribute('aria-current', j === i)); }

  // ── ไกด์ ── เดินทีละจุด อ่านบรรยายด้วยเสียงไทยถ้าเครื่องมี
  const voice = () => self.speechSynthesis?.getVoices().find((v) => /^th/i.test(v.lang));
  const refreshVoice = () => { $('voice').hidden = !voice(); }; self.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoice); refreshVoice();
  let speak = true; $('voice').onclick = () => { speak = !speak; $('voice').setAttribute('aria-pressed', speak); if (!speak) speechSynthesis.cancel(); };
  const wait = (ms, g) => new Promise((r) => { const end = performance.now() + ms; (function f() { !g.on || g.rush || performance.now() > end ? r() : setTimeout(f, 100); })(); });
  async function narrate(name, text, g) {
    const read = 1800 + text.length * 55, v = voice();
    if (v && speak) { const m = new SpeechSynthesisUtterance(name + ' ' + text); m.voice = v; m.lang = v.lang; const done = new Promise((r) => { m.onend = m.onerror = r; }); speechSynthesis.speak(m); await Promise.race([done, wait(read * 2.5, g)]); if (g.rush || !g.on) speechSynthesis.cancel(); await wait(500, g); }
    else await wait(read, g);
  }
  async function startGuide() {
    if (mode === 'walk') return walk.guide();
    if (guide) return stopGuide();
    if (mode !== 'tour') setMode('tour');
    const g = (guide = { on: true }); $('guide').textContent = 'หยุดไกด์'; let i = tNow() > N - 1.2 ? 0 : Math.round(tNow());
    for (; i < N && g.on; i++) {
      const from = scrollY, to = (i / (N - 1)) * span(), ms = calm ? 0 : clamp(Math.abs(to - from) * 5, 900, 5200), t0 = performance.now();
      await new Promise((r) => { (function f() { if (!g.on) return r(); const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; scrollTo({ top: from + (to - from) * k * k * (3 - 2 * k), behavior: 'instant' }); k < 1 ? requestAnimationFrame(f) : r(); })(); });
      if (!g.on) break;
      await narrate(STATIONS[i].name, STATIONS[i].text, g);
    }
    if (guide === g) stopGuide();
  }
  function stopGuide() { if (!guide) return; guide.on = false; guide = null; self.speechSynthesis?.cancel(); $('guide').textContent = 'ให้ไกด์พาชม'; }
  $('guide').onclick = startGuide;
  for (const e of ['wheel', 'touchmove']) addEventListener(e, stopGuide, { passive: true });
  addEventListener('keydown', (e) => { if (/Arrow|Page|Home|End/.test(e.key)) stopGuide(); if (e.key === 'Escape' && mode === 'walk') return $('walk').click(); if (e.key === 'Escape' && mode === 'floors') floor >= 0 ? setFloor(-1) : setMode('tour'); });

  // ── กลางวัน/หัวค่ำ ──
  $('time').onclick = () => { manual = dusk > 0.5 ? 0 : 1; };

  // ── สำรวจรายชั้น ──
  const OVER = { p: new THREE.Vector3(36, 17, 46), t: new THREE.Vector3(0, 8, -8) };
  function setMode(m) {
    stopGuide(); mode = m; const f = m === 'floors'; root.classList.toggle('floors', f); $('explore').textContent = f ? 'กลับไปรอบตึก' : 'ดูรายชั้น';
    if (f) { shown = -1; caption('สำรวจรายชั้น', 'ลากเพื่อหมุน ซูมได้ แตะชั้นบนอาคารหรือเลือกจากปุ่ม เพื่อเปิดดูด้านบนของชั้นนั้น'); flyTo(OVER.p, OVER.t); }
    else { setFloor(-1, true); ctl.enabled = false; fly = { p0: cam.position.clone(), t0: ctl.target.clone(), t: 0, tour: true }; }
  }
  function flyTo(p, t) { const k = cam.aspect < 0.8 ? 1.25 : 1; ctl.enabled = false; fly = { p0: cam.position.clone(), t0: (mode === 'floors' && !tourLook ? ctl.target : look).clone(), p1: t.clone().add(p.clone().sub(t).multiplyScalar(k)), t1: t.clone(), t: 0 }; tourLook = false; }
  let tourLook = true, open = null;
  // บ้านตุ๊กตา: ชั้นที่เปิดอยู่แสดงห้องที่อบแสงไว้
  function dollhouse(i) {
    if (open) { scene.remove(open.group); open = null; } if (i < 0) return; $('fnote').textContent = 'กำลังโหลดห้องภายใน';
    loadFloor(i).then((d) => { if (floor !== i || mode !== 'floors') return; open = d; d.reflect(0); scene.add(d.group); $('fnote').textContent = (d.meta.real ? 'จำลองจากวิดีโอจริง: ' : 'ผังสมมุติ: ') + Object.values(d.meta.rooms).map((r) => r.name).join(', '); }).catch(() => { $('fnote').textContent = 'โหลดห้องภายในไม่สำเร็จ ลองเปิดชั้นนี้อีกครั้ง'; });
  }
  function setFloor(i, quiet) {
    floor = i; hoverTo(-1); dollhouse(i);
    [...$('floors').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); $('panel').hidden = i < 0;
    if (i >= 0) { const y = LEVEL[i]; $('fname').textContent = FLOORS[i].name; $('ftext').textContent = FLOORS[i].text; const s = innerWidth > 640 ? 5 : 0; flyTo(new THREE.Vector3(27 - s * 0.86, y + 34, 31 + s * 0.52), new THREE.Vector3(1 - s * 0.86, y, -12 + s * 0.52)); /* เลื่อนภาพพ้นแผงข้อมูล */ }
    else if (!quiet) flyTo(OVER.p, OVER.t);
  }
  $('floors').innerHTML = FLOORS.map((f, i) => `<button id="floor-${i}" aria-pressed="false">${f.name}</button>`).join(''); // CSS กลับด้านให้ชั้น 4 อยู่บน
  [...$('floors').children].forEach((b, i) => { b.onclick = () => (mode === 'walk' ? walk.goFloor(i) : setFloor(floor === i ? -1 : i)); b.onpointerenter = () => mode === 'floors' && floor < 0 && hoverTo(i); b.onpointerleave = () => hoverTo(-1); });
  $('explore').onclick = () => { tourLook = mode === 'tour'; setMode(mode === 'tour' ? 'floors' : 'tour'); }; $('close').onclick = () => setFloor(-1);

  // ── เดินเข้าตึก ──
  const press = (i) => [...$('floors').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  const walk = createWalk({ scene, cam, renderer, shell, entrance: gate.userData.slider, caption, narrate, calm, onFloor: press,
    onExit() { mode = 'tour'; root.classList.remove('walk', 'plan'); $('walk').textContent = 'เดินเข้าตึก'; press(-1); shown = -1; fly = null; resize(); goTo(2, false); at = tNow(); } });
  function enterWalk(i = -1) {
    stopGuide(); if (mode === 'floors') setFloor(-1, true); hoverTo(-1); mode = 'walk'; ctl.enabled = false; fly = null; root.classList.remove('floors'); root.classList.add('walk'); $('walk').textContent = 'ออกจากตึก'; $('explore').textContent = 'ดูรายชั้น'; $('planbtn').setAttribute('aria-expanded', false);
    i >= 0 ? walk.enterAt(i) : walk.enter();
  }
  $('walk').onclick = () => (mode === 'walk' ? walk.leave() : enterWalk()); $('walkhere').onclick = () => enterWalk(floor);

  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2();
  function hitFloor(e) { const r = renderer.domElement.getBoundingClientRect(); m2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(m2, cam); return ray.intersectObjects(pick)[0]?.object.userData.floor ?? -1; }
  function hoverTo(i, e) { hover = i; const tip = $('tip'); tip.hidden = i < 0 || !e; stage.style.cursor = i >= 0 ? 'pointer' : '';
    if (i >= 0 && e) { $('tipname').textContent = FLOORS[i].name; const r = stage.getBoundingClientRect(); tip.style.transform = `translate(${clamp(e.clientX - r.left + 22, 8, r.width - 190)}px,${clamp(e.clientY - r.top - 24, 8, r.height - 80)}px)`; } }
  let down = null;
  stage.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && mode !== 'walk' && floor < 0 && !e.buttons && e.target === renderer.domElement) hoverTo(hitFloor(e), e); });
  stage.addEventListener('pointerleave', () => hoverTo(-1));
  stage.addEventListener('click', (e) => {
    if (mode === 'walk' || e.target !== renderer.domElement || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || floor >= 0) return;
    const i = hitFloor(e); if (i < 0) return; if (mode === 'tour') { tourLook = true; setMode('floors'); } setFloor(i);
  });

  // ── ภาพเรนเดอร์ประจำจุดชม ──
  const still = createStill($('still'), await fetch('assets/still/list.json').then((q) => q.json()).catch(() => []));
  let scrolled = 0; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });

  // ── วาดภาพ ──
  let last = performance.now(), slow = 0, frames = 0, shadowDusk = -1;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); const raw = now - last; last = now;
    if (document.hidden) return;
    const t0 = tNow(), near = Math.round(t0), t = !guide && Math.abs(t0 - near) < 0.36 && now - scrolled > 160 ? near : t0; // หยุดเลื่อนใกล้จุดชม กล้องจะเข้าที่ให้เอง
    at += (t - at) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(t - at) < 1e-3) at = t;
    if (mode === 'tour') showStation(Math.round(at));
    const up = mode === 'floors' && floor >= 0 && innerWidth <= 640 ? 0.14 : 0; if (lift !== up) { lift = mode === 'walk' || calm || Math.abs(up - lift) < 0.002 ? up : lift + (up - lift) * (1 - Math.exp(-dt * 4)); shift(); }
    if (mode === 'walk') walk.update(dt, now);
    else if (fly) {
      fly.t = Math.min(1, fly.t + (calm ? 1 : dt / 1.7)); const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (2 - 2 * fly.t) ** 3 / 2;
      if (fly.tour) { tourPose(at); fly.p1 = pos.clone(); fly.t1 = look.clone(); }
      cam.position.lerpVectors(fly.p0, fly.p1, e); const y = cam.position.y; // ยกโค้งเล็กน้อย กันบินทะลุอาคาร
      const c = Math.hypot(cam.position.x, cam.position.z + 13); if (c < 34) cam.position.y = Math.max(y, 24 * Math.min(1, (34 - c) / 10) * Math.sin(Math.PI * e) + y * 0.6);
      ctl.target.lerpVectors(fly.t0, fly.t1, e); cam.lookAt(ctl.target);
      if (fly.t === 1) { fly = null; if (mode === 'floors') { ctl.enabled = true; } }
    } else if (mode === 'tour') { tourPose(at); cam.position.copy(pos); cam.lookAt(look); ctl.target.copy(look); }
    else ctl.update();

    const a = Math.min(N - 2, Math.floor(at)), auto = THREE.MathUtils.lerp(STATIONS[a].dusk, STATIONS[a + 1].dusk, at - a);
    const want = mode === 'walk' ? 0 : manual ?? (mode === 'floors' ? 0 : auto); dusk += (want - dusk) * (calm ? 1 : 1 - Math.exp(-dt * 3)); if (Math.abs(want - dusk) < 0.002) dusk = want;
    const target = floor >= 0 ? LEVEL[floor] + 2.75 : FULL, from = Math.min(cut, 23);
    if (cut !== target) { cut = target > 23 && from > 22 ? FULL : from + (target - from) * (calm ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(cut - target) < 0.01) cut = target; if (target === FULL && cut > 22) cut = FULL; cutPlane.constant = cut; uniforms.uCutOn.value = cut < FULL ? 1 : 0; dirty = true; }
    setTime(dusk); if (Math.abs(dusk - shadowDusk) > 0.02) { shadowDusk = dusk; dirty = true; }
    $('time').textContent = dusk > 0.5 ? 'ดูกลางวัน' : 'ดูหัวค่ำ';
    pick.forEach((p, i) => { const w = i === hover && floor < 0 ? 0.3 : 0; p.material.opacity += (w - p.material.opacity) * 0.2; p.material.visible = p.material.opacity > 0.01; });
    flagTime.value = sway.value = calm ? 0 : now / 1000;
    if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
    const rest = mode === 'tour' && !fly && at === near && !lift && cut === FULL && (dusk === 0 || dusk === 1), covered = still.update(rest ? near : -1, dusk === 1, cam, stage.clientWidth, stage.clientHeight, now);
    if (mode === 'tour' && frames % 90 === 0) for (const i of [near, near + 1]) still.warm(i, (manual ?? STATIONS[i]?.dusk) > 0.5, stage.clientWidth, stage.clientHeight);
    if (!covered) mode === 'walk' ? walk.render() : renderer.render(scene, cam); // ภาพนิ่งบังสนิทแล้วไม่ต้องวาดซ้ำ เครื่องไม่ร้อน
    // เครื่องช้า: ลดความละเอียดลงเอง
    if (++frames > 30 && raw < 400) { slow = slow * 0.95 + raw * 0.05; if (frames % 60 === 0 && slow > 30 && mode === 'walk' && walk.S.reflect) { walk.setReflect(false); slow = 0; } else if (frames % 60 === 0 && slow > 30 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); } }
  }
  await step('กำลังเปิดม่าน'); tourPose((at = tNow())); renderer.compile(scene, cam);
  renderer.setAnimationLoop(frame); $('load').classList.add('done'); setTimeout(() => $('load').remove(), 900);
  if (new URLSearchParams(location.search).has('debug')) window.__view = { windows: scene.children.find((c) => c.userData.windows).userData.windows, cam, renderer, scene, tourPose, pos, look, setFloor, setMode, N, walk };
}
