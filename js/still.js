// ภาพเรนเดอร์แบบ path tracing จากกล้องจุดเดียวกัน (blender/exterior.py still) ค่อย ๆ ซ้อนขึ้นเมื่อหยุดที่จุดชม
// w = จอกว้าง, t = จอตั้ง: มุมมองแนวตั้ง (องศา) และสัดส่วนภาพต้องตรงกับที่เรนเดอร์
const KIND = { w: { fov: 42, aspect: 2.2 }, t: { fov: 72, aspect: 0.74 } }, tan = (d) => Math.tan((d * Math.PI) / 360);

export const WIDE = KIND.w.aspect - 0.005;
const kindOf = (W, H) => (W / H > 1.386 ? 'w' : 't');

export function createStill(el, have) {
  const cache = new Map(); let now = '', ready = false, seen = 0;
  const load = (k) => { if (!cache.has(k)) { const im = new Image(); im.src = `assets/still/${k}.webp`; cache.set(k, im.decode().then(() => true, () => false)); } return cache.get(k); };
  /** ขนาดภาพบนจอที่ทำให้ซ้อนตรงกับกล้อง ถ้าภาพไม่เต็มจอคืน null */
  const fit = (kind, cam, W, H) => { const K = KIND[kind], h = (H * tan(K.fov)) / tan(cam.fov), w = h * K.aspect; return w >= W - 1 && h >= H - 1 ? [w, h] : null; };
  return {
    /** i = จุดชมที่กล้องหยุดนิ่งอยู่ หรือ -1; คืน true เมื่อภาพบังฉากสดสนิทแล้ว (หยุดวาดได้) */
    update(i, night, cam, W, H, t) {
      const kind = kindOf(W, H), k = i < 0 ? '' : `${i}${night ? 'n' : 'd'}${kind}`, size = k && have.includes(k) && fit(kind, cam, W, H);
      if (!size) { if (now) { now = ''; ready = false; el.classList.remove('on'); } return false; }
      el.style.width = size[0] + 'px'; el.style.height = size[1] + 'px';
      if (k !== now) { now = k; ready = false; el.classList.remove('on'); load(k).then((ok) => { if (!ok || now !== k) return; el.src = `assets/still/${k}.webp`; el.decode().catch(() => {}).then(() => { if (now === k) { el.classList.add('on'); ready = true; seen = performance.now(); } }); }); }
      return ready && t - seen > 1300;
    },
    warm(i, night, W, H) { const k = `${i}${night ? 'n' : 'd'}${kindOf(W, H)}`; if (have.includes(k)) load(k); },
  };
}
