// ฝ่ายตกแต่งภายใน: โหลดชั้นที่อบแสงจาก Blender มาแสดง (แสงอยู่ในไฟล์แล้ว จึงลื่นบนมือถือ)
import * as THREE from 'three';
import { cutPlane, TEX, unzip } from './materials.js';
import { loadCast, place as placeOne } from './people.js';

const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.3+vn(p*4.3+7.)*.2;}
float ln(float c,float w,float hw){float d=abs(fract(c/w-.5)-.5)*w,a=fwidth(c);return (1.-smoothstep(hw,hw+a*1.3,d))*min(1.,hw*2.5/max(a,1e-4));}`;
const VERT = (attr, turn) => `attribute vec4 aC;${attr}varying vec4 vC;varying vec3 vW,vN;varying vec2 vU;uniform float uFlip;
#include <clipping_planes_pars_vertex>
void main(){vC=aC;${turn ? 'mat3 M=mat3(modelMatrix);vN=mat3(normalize(M[0]),normalize(M[1]),normalize(M[2]))*normal;' : 'vN=normal*vec3(1.,uFlip,1.);'}${attr ? 'vU=aU;' : 'vU=vec2(0.);'}vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`;
const HEAD = `varying vec4 vC;varying vec3 vW,vN;varying vec2 vU;uniform float uY,uGain;
#include <common>
#include <clipping_planes_pars_fragment>
${NOISE}`;
const TAIL = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
// k: 0 ผนังทาสี 1 กระเบื้อง 2 ฝ้า 3 ไม้ระแนง 4 หิน 5 พรม 6 ไม้พื้น 7 ฝ้าเรียบ 8 ลายไม้ชั้น 1 (ตั้ง = แผ่นกรุ, นอน = พื้นแผ่นยาวตามแนวลึก)
const ARCH = HEAD + `uniform sampler2D uL,uTex,uDet;uniform float uRL,uRef;
vec3 tx(vec2 p){return texture2D(uTex,p).rgb*2.;}
void main(){
#include <clipping_planes_fragment>
  if(!gl_FrontFacing){gl_FragColor=vec4(vec3(.30,.105,.04),1.);${TAIL}return;}
  int k=int(floor(vC.a*255./30.+.5));vec3 c=vC.rgb*vC.rgb,l=texture2D(uL,vU).rgb;l=l*l*uRL;
  vec3 n=normalize(vN),v=normalize(cameraPosition-vW);vec2 q=abs(n.y)>.5?vW.xz:(abs(n.x)>.5?vW.zy:vW.xy);float r=0.;float hy=abs(vW.y-uY);
  if(k==0){c*=.985+.03*vn(q*3.);c*=1.+.16*(texture2D(uDet,q/1.9).b-.5);if(abs(n.y)<.5&&hy<.1)c=vec3(.16,.155,.15);}
  else if(k==1){vec2 id=floor(q/.8+.5);c*=.95+.09*h21(id);c*=.9+.16*vn(q*46.)*vn(q*90.+4.)+.1*fb(q*1.7+id*5.);c*=1.-.4*max(ln(q.x,.8,.0022),ln(q.y,.8,.0022));r=.16;}
  else if(k==2){c*=.97+.04*step(.72,vn(q*70.))*(1.-smoothstep(.02,.06,fwidth(q.x)));c*=1.-.28*max(ln(q.x,.6,.011),ln(q.y,.6,.011));}
  else if(k==3){float s=fract(q.x/.11),a=fwidth(q.x)/.11;float g=smoothstep(.8,.8+a+.04,s)*(1.-smoothstep(1.-a-.02,1.,s)*.5)*clamp(1.6-a*2.,0.,1.);c*=.97*mix(1.,tx(vec2(q.y*.55+h21(vec2(floor(q.x/.11),1.)),q.x*.9)).r,.9)*(.9+.16*h21(vec2(floor(q.x/.11),5.)));c*=1.-.72*g;}
  else if(k==4){float w=fb(q*1.3+fb(q*2.4)*2.2);c*=.93+.12*w;c*=1.+.3*(texture2D(uDet,q/2.3).r-.5);c*=1.-.09*smoothstep(.02,.0,abs(w-.5));c*=1.-.3*max(ln(q.x,1.2,.002),ln(q.y,1.1,.002));}
  else if(k==5){float f=1.-smoothstep(.004,.02,fwidth(q.x));vec2 id=floor(q/.5);c*=.9+.12*mod(id.x+id.y,2.)*.5+.1*fb(q*3.);c*=mix(1.,tx(q*1.15).b,.95);}
  else if(k==7){c*=1.42;c*=.985+.03*fb(q*.7);}
  else if(k==8&&abs(n.y)>.5){float row=floor(q.x/.152);float sh=h21(vec2(row,3.))*.92;vec2 id=vec2(row,floor((q.y+sh)/.92));float fd=1.-smoothstep(.004,.03,fwidth(q.x));c*=.96+.07*h21(id)+.14*(fb(vec2(q.x*46.,q.y*2.1)+id*7.)-.5);vec2 o8=vec2(h21(id+2.),h21(id+5.));c*=mix(1.,tx(vec2(q.y*.62,q.x*1.1)+o8).r,.9);c*=mix(1.,tx(vec2(q.y*.5,q.x*.9)+o8).g,.45);c*=1.-.16*max(ln(q.x,.152,.0012),ln(q.y+sh,.92,.0012));r=.03;}
  else if(k==8){float pn=floor(q.x/1.22+.5);c*=mix(1.,tx(vec2(q.y*.41+pn*.37,q.x*.62+pn*.21)).g,.85)*mix(1.,tx(vec2(q.y*.7,q.x*.9)).r,.5);c*=1.-.35*max(ln(q.x,1.22,.0025),ln(q.y-uY,2.44,.0025));}
  else{float row=floor(q.y/.18);float sh=h21(vec2(row,3.))*1.2;vec2 id=vec2(floor((q.x+sh)/1.2),row);c*=.88+.2*h21(id);vec2 o6=vec2(h21(id+2.),h21(id+5.));c*=mix(1.,tx(vec2(q.x*.5,q.y*.9)+o6).g,.9)*mix(1.,tx(vec2(q.x*.6,q.y*1.1)+o6).r,.6);c*=1.-.35*max(ln(q.y,.18,.0016),ln(q.x+sh,1.2,.0016));r=.07;}
  float f=pow(1.-max(dot(n,v),0.),4.);
  gl_FragColor=vec4(c*l*uGain,1.);${TAIL}
  gl_FragColor.a=1.-uRef*clamp(r+r*3.4*f,0.,.72);
}`;
const FURN = HEAD + `uniform float uRF;
void main(){
#include <clipping_planes_fragment>
  vec3 c=vC.rgb*vC.rgb*uRF,n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
  vec3 r=reflect(-v,n);float lum=clamp(dot(c,vec3(.33))*2.2+.25,0.,1.);
  float panel=smoothstep(.35,.5,abs(fract((vW.x+r.x*2.)/2.4)-.5))*smoothstep(.3,.45,abs(fract((vW.z+r.z*2.)/2.4)-.5))*step(.25,r.y);
  c+=vC.a*(.035+.5*pow(1.-max(dot(n,v),0.),4.))*(mix(.12,.75,smoothstep(-.3,.7,r.y))+panel*2.)*lum;
  gl_FragColor=vec4(c*uGain,1.);${TAIL}
}`;
const GLASS = HEAD + `void main(){
#include <clipping_planes_fragment>
  vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(n,v)),3.);float y=vW.y-uY;vec2 q=vec2(vW.x+vW.z,y);
  float band=smoothstep(.98,1.,y)*(1.-smoothstep(1.16,1.18,y))*step(length(fract(q/.045)-.5),.36);
  gl_FragColor=vec4(vec3(.82,.9,.9),.05+.3*f+band*.4);${TAIL}
}`;

const shader = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT(o.uv ? 'attribute vec2 aU;' : '', o.turn), fragmentShader: frag, uniforms, clipping: true, clippingPlanes: [cutPlane], side: THREE.DoubleSide, ...o.mat });

// คำอธิบายป้าย: ds = เห็นสองด้าน (หลังสติกเกอร์เป็นสีพื้น), door = ติดอยู่บนบานประตู (js/walk.js รับไปติด)
export const glassMaterial = (y) => shader(GLASS, { uY: { value: y }, uGain: { value: 1.6 }, uFlip: { value: 1 } }, { mat: { transparent: true, depthWrite: false } });

async function fetchBytes(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return new Uint8Array(await r.arrayBuffer()); }

// ── คนและต้นไม้ในอาคาร: ตัวแบบชุดเดียวใช้ทุกชั้น แสงอบแยกทุกตัว ──
const PEOPLE = HEAD + `uniform sampler2D uP;uniform float uRL;
void main(){
#include <clipping_planes_fragment>
  vec4 t=texture2D(uP,vU);if(t.a<.45)discard;vec3 l=vC.rgb*vC.rgb*uRL,n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
  float f=pow(1.-max(dot(n,v),0.),3.);vec3 h=normalize(v+vec3(0.,1.,0.));
  gl_FragColor=vec4((t.rgb*l*(1.+.25*f)+l*(.02*pow(max(dot(n,h),0.),24.)+.018*f))*uGain,1.);${TAIL}
}`;
/** วางคนและต้นไม้ของชั้นนั้น พร้อมแสงที่อบไว้ต่อจุด */
function crowd(meta, buf, C, mat, y0) {
  const g = new THREE.Group(), [o] = meta.layout.pl; let at = 0;
  for (const m of meta.models) {
    const w = C.who[m.m], q = new THREE.BufferGeometry(); q.setAttribute('position', w.p); q.setAttribute('normal', w.nor); q.setAttribute('aU', w.u); q.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(buf, o + at * 4, w.n * 4), 4, true)); q.setIndex(w.i); at += w.n;
    q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.9); const x = new THREE.Mesh(q, mat); x.matrixAutoUpdate = false;
    placeOne(x.matrix, w, m);
    if (y0 != null) x.matrix.premultiply(new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * y0, 0)); g.add(x);
  }
  return g;
}

const cache = new Map();
export function loadFloor(i) { if (!cache.has(i)) cache.set(i, build(i).catch((e) => { cache.delete(i); throw e; })); return cache.get(i); }
export const isLoaded = (i) => cache.has(i);

async function build(i) {
  const base = `assets/floor${i + 1}`, meta = await (await fetch(base + '.json')).json();
  const [buf, img, C] = await Promise.all([unzip(meta.data), fetchBytes(base + '.webp'), meta.models && loadCast()]); delete meta.data;
  const tex = new THREE.Texture(await createImageBitmap(new Blob([img], { type: 'image/webp' }), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
  const A = (k, T, n, norm = true) => { const [o, c] = meta.layout[k]; return new THREE.BufferAttribute(new T(buf, o, c), n, norm); };
  const geo = (p, n, c, u, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('aC', c); if (u) g.setAttribute('aU', u); g.setIndex(idx);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), 1); return g; };
  const ap = A('ap', Uint16Array, 4), an = A('an', Int8Array, 4), ac = A('ac', Uint8Array, 4), au = A('au', Uint16Array, 2);
  const gA = geo(ap, an, ac, au, A('ai', Uint32Array, 1, false)), gF = geo(ap, an, ac, au, A('gi', Uint32Array, 1, false)), gU = geo(A('fp', Uint16Array, 4), A('fn', Int8Array, 4), A('fc', Uint8Array, 4), null, A('fi', Uint32Array, 1, false));
  const U = (o = {}) => ({ uY: { value: meta.y }, uGain: { value: 1.6 }, uFlip: { value: 1 }, uL: { value: tex }, uTex: { value: TEX.inside }, uDet: { value: TEX.detail }, uRL: { value: meta.RL }, uRF: { value: meta.RF }, uRef: { value: 0 }, ...o });
  const lo = new THREE.Vector3(...meta.lo), size = new THREE.Vector3(...meta.hi).sub(lo), y0 = meta.y + 0.02;
  const place = (m, flip) => { m.position.copy(lo); m.scale.copy(size); if (flip) { m.position.y = 2 * y0 - lo.y; m.scale.y *= -1; } m.matrixAutoUpdate = false; m.updateMatrix(); m.frustumCulled = false; return m; };
  const uFloor = U(), group = new THREE.Group(), mirror = new THREE.Group();
  const arch = place(new THREE.Mesh(gA, shader(ARCH, U(), { uv: 1 })));
  // พื้นวาดก่อน แล้วปล่อยให้ภาพสะท้อนรอบแรกลอดขึ้นมาตาม alpha
  const floor = place(new THREE.Mesh(gF, shader(ARCH, uFloor, { uv: 1, mat: { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } }))); floor.renderOrder = -10;
  const furn = place(new THREE.Mesh(gU, shader(FURN, U())));
  const gg = new THREE.BufferGeometry(), gp = [], gn = [];
  for (const [x0, a, z0, x1, b, z1] of meta.glass) { const nx = x0 === x1 ? 1 : 0; gp.push(x0, a, z0, x1, a, z1, x1, b, z1, x0, a, z0, x1, b, z1, x0, b, z0); for (let j = 0; j < 6; j++) gn.push(nx, 0, 1 - nx); }
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3)); gg.setAttribute('aC', new THREE.Float32BufferAttribute(new Float32Array(gp.length / 3 * 4), 4));
  const glass = new THREE.Mesh(gg, glassMaterial(meta.y)); glass.renderOrder = 6;
  await Promise.all([document.fonts?.load('700 40px "Bai Jamjuree"', 'ชั้น'), document.fonts?.load('500 40px Anuphan', 'ชั้น')]).catch(() => {});
  const signs = signMesh(meta, meta.signs.filter((s) => s.door == null)), onDoor = meta.signs.filter((s) => s.door != null).map((s) => ({ door: s.door, x: s.p[0], z: s.p[2], mesh: signMesh(meta, [s], 512) }));
  const pu = { uP: { value: C?.tex }, uRL: { value: meta.RL } }, pm = (o) => shader(PEOPLE, U({ ...pu, ...o }), { uv: 1, turn: 1 });
  group.add(floor, arch, furn, glass, signs); if (C) group.add(crowd(meta, buf, C, pm()));
  const u2 = { uFlip: { value: -1 } }; mirror.add(place(new THREE.Mesh(gA, shader(ARCH, U(u2), { uv: 1 })), true), place(new THREE.Mesh(gU, shader(FURN, U(u2))), true));
  const ms = new THREE.Mesh(signs.geometry, signs.material); ms.scale.y = -1; ms.position.y = 2 * y0; mirror.add(ms); if (C) mirror.add(crowd(meta, buf, C, pm(), y0));
  return { i, meta, group, mirror, arch, floor, onDoor, reflect: (v) => { uFloor.uRef.value = v; }, nav: makeNav(meta.nav) };
}

// ── ป้าย: วาดด้วยฟอนต์ไทยลงผืนเดียว ──
function signMesh(meta, list, S = 2048) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), B = '"Bai Jamjuree","Noto Sans Thai",Thonburi,sans-serif', T = 'Anuphan,"Noto Sans Thai",Thonburi,sans-serif';
  const res = { door: 300, counter: 230, liftnum: 260, level: 300, directory: 300, small: 300, board: 190, screen: 170, welcome: 215, clock: 260, art: 170,
    text: 200, plate: 240, seal: 330, disc: 300, roster: 210, navy: 90, city: 200, floral: 130, poster: 220, mascot: 230, caution: 330, badge: 300, film: 6, org: 330, led: 260 };
  const items = list.flatMap((s) => (s.ds && s.kind !== 'film' ? [s, { ...s, back: 1 }] : [s])).map((s) => ({ s, w: Math.round(s.w * res[s.kind]), h: Math.round(s.h * res[s.kind]) })).sort((a, b) => b.h - a.h);
  const same = new Map(); let X = 2, Y = 2, row = 0; const P = [], UV = [], N = [];
  for (const it of items) {
    const { s, w, h } = it, key = JSON.stringify({ ...s, p: 0, a: 0 }); let at = same.get(key);
    if (!at) {
      if (X + w + 2 > S) { X = 2; Y += row + 3; row = 0; } if (Y + h > S) { console.warn('ป้ายเกินผืน', key); continue; }
      at = [X, Y]; same.set(key, at); X += w + 3; row = Math.max(row, h);
      x.save(); x.translate(...at); x.beginPath(); x.rect(0, 0, w, h); x.clip(); draw(x, s, w, h, meta, B, T); if (s.back) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = s.kind === 'mascot' ? '#e6e9ec' : '#4d6f74'; x.fillRect(0, 0, w, h); } x.restore();
    }
    const c = Math.cos(s.a), q = Math.sin(s.a), [px, py, pz] = s.p, e = 0.004, pt = (u, v) => [px + c * u * s.w / 2 + q * e, py + v * s.h / 2, pz - q * u * s.w / 2 + c * e], uv = (u, v) => [(at[0] + (u + 1) / 2 * w) / S, 1 - (at[1] + (1 - v) / 2 * h) / S];
    if (!s.back) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(...pt(u, v)); UV.push(...uv(u, v)); N.push(q, 0, c); }
    if (s.back || (s.ds && s.kind === 'film')) for (const [u, v] of [[1, -1], [-1, -1], [1, 1], [-1, -1], [-1, 1], [1, 1]]) { const m = pt(u, v); P.push(m[0] - 2 * q * e, m[1], m[2] - 2 * c * e); UV.push(...uv(u, v)); N.push(-q, 0, -c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color: '#e9e9e9', transparent: true, alphaTest: 0.02, clippingPlanes: [cutPlane], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

// ตราแบบย่อ วาดใหม่เอง ไม่ใช่ตราทางการ
export function seal(x, cx, cy, r, ring = '#e9cf3a') {
  const c = (q, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r * q, 0, 7); x.fill(); }; c(1, ring); c(0.94, '#2b3a86'); c(0.9, ring); c(0.7, '#2b3a86'); c(0.67, '#cfe6ee');
  x.save(); x.beginPath(); x.arc(cx, cy, r * 0.67, 0, 7); x.clip(); x.fillStyle = '#3f86b8'; x.fillRect(cx - r, cy + r * 0.22, 2 * r, r); x.fillStyle = '#4f8a4a'; x.beginPath(); x.ellipse(cx, cy + r * 0.26, r * 0.5, r * 0.13, 0, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy - r * 0.56); x.lineTo(cx + r * 0.07, cy - r * 0.16); x.quadraticCurveTo(cx + r * 0.24, cy, cx + r * 0.28, cy + r * 0.2); x.lineTo(cx - r * 0.28, cy + r * 0.2); x.quadraticCurveTo(cx - r * 0.24, cy, cx - r * 0.07, cy - r * 0.16); x.fill(); x.restore();
}

function draw(x, s, w, h, meta, B, T) {
  const fit = (t, font, size, max) => { do { x.font = font.replace('$', size); } while (x.measureText(t).width > max && (size -= 2) > 8); return size; };
  const box = (c, r = 0) => { x.fillStyle = c; x.beginPath(); x.roundRect(0, 0, w, h, r); x.fill(); }, say = (t, px, py, c, al = 'left') => { x.fillStyle = c; x.textAlign = al; x.fillText(t, px, py); };
  x.textBaseline = 'alphabetic'; const dark = '#2e333b', K = s.kind;
  const lines = (c, pad = 0.94) => { for (const [t, z, y, bold] of s.t) { fit(t, `${bold ? 700 : 500} $px ${bold ? B : T}`, Math.round(h * z), w * pad); say(t, w / 2, h * y, c, 'center'); } };
  if (K === 'text') { if (s.shade) { x.shadowColor = '#0008'; x.shadowBlur = 5; x.shadowOffsetY = 2; } lines(s.color, 1); }
  else if (K === 'plate') { box(s.bg, h * (s.r ?? 0.1)); lines(s.color); }
  else if (K === 'seal') seal(x, w / 2, h / 2, w / 2 - 1);
  else if (K === 'disc') { x.fillStyle = '#fffbe9'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 1, 0, 7); x.fill(); seal(x, w / 2, h / 2, w * 0.42); }
  else if (K === 'film') box(s.dark ? 'rgba(22,26,30,.72)' : 'rgba(226,234,236,.66)');
  else if (K === 'led') { box('#0d0d0f'); fit(s.text, `700 $px ${T}`, Math.round(h * 0.72), w * 0.94); say(s.text, w / 2, h * 0.76, '#ff3b30', 'center'); }
  else if (K === 'roster') { // กรอบทำเนียบ เว้นภาพและชื่อไว้
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#24327f'); g.addColorStop(1, '#141c4e'); x.fillStyle = g; x.fillRect(0, 0, w, h); seal(x, w / 2, h * 0.11, h * 0.075); x.fillStyle = '#d9b64f'; x.fillRect(w * 0.2, h * 0.205, w * 0.6, 3);
    [1, 2, 4, 5].forEach((n, j) => { const cw = w * 0.13, ch = h * 0.12, y = h * (0.245 + j * 0.185), gap = w * 0.17; for (let i = 0; i < n; i++) { const cx = w / 2 + (i - (n - 1) / 2) * gap; x.fillStyle = '#d9b64f'; x.fillRect(cx - cw / 2, y, cw, ch); x.fillStyle = '#dfe6f2'; x.fillRect(cx - cw / 2 + 2, y + 2, cw - 4, ch - 4); x.fillStyle = '#e9cf7a'; x.fillRect(cx - cw / 2, y + ch + 4, cw, 5); } });
  } else if (K === 'city') { // ภาพเมืองมุมสูงแบบกราฟิก กับแผ่นชื่อเปล่า
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3340c4'); g.addColorStop(0.42, '#5f86e6'); g.addColorStop(0.52, '#a9c8ea'); g.addColorStop(0.53, '#3d6a66'); g.addColorStop(1, '#25493c'); x.fillStyle = g; x.fillRect(0, 0, w, h); let k = 7; const rn = () => (k = (k * 16807) % 2147483647) / 2147483647, hz = h * 0.53;
    for (let j = 0; j < 90; j++) { const px = rn() * w, bh = h * (0.01 + rn() * rn() * 0.07); x.fillStyle = rn() < 0.5 ? '#7f9fc4' : '#9db6cf'; x.fillRect(px, hz - bh, 3 + rn() * 7, bh + 2); }
    for (let j = 0; j < 900; j++) { const v = j / 900, y = hz + (h - hz) * v * v, z = 2 + v * 13, px = rn() * w; x.fillStyle = ['#e9ece9', '#c9d2d6', '#b5694c', '#8fa3ad', '#3f7a4c', '#2f6340', '#d9c9a4'][Math.floor(rn() * 7)]; x.fillRect(px, y, z * (0.8 + rn()), z * (0.45 + rn() * 0.4)); x.fillStyle = 'rgba(14,30,40,.35)'; x.fillRect(px, y + z * 0.5, z, z * 0.2); }
    [[5, 0.06], [6, 0.19], [6, 0.32]].forEach(([n, y]) => { for (let i = 0; i < n; i++) { const pw = w * 0.125, px = w * 0.47 + (i - (n - 1) / 2) * w * 0.15 - pw / 2, py = h * y; x.fillStyle = '#8d6a1f'; x.fillRect(px + 2, py + 3, pw, h * 0.085); x.fillStyle = '#d8b552'; x.fillRect(px, py, pw, h * 0.085); x.fillStyle = '#f0dc9c'; x.fillRect(px + 4, py + 4, pw - 8, h * 0.085 - 8); } });
  } else if (K === 'navy') { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#22347a'); g.addColorStop(1, '#141f52'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#0c1230'; x.fillRect(w / 2 - 1.5, 0, 3, h); x.fillStyle = '#c9ced4'; for (const q of [-0.07, 0.05]) x.fillRect(w * (0.5 + q), h * 0.4, 3, h * 0.18); }
  else if (K === 'floral') { box('#474b57'); const C = ['#2f8fb5', '#e9c23a', '#f0eee6', '#5aa66a', '#24589c', '#d98a3a']; [[0.2, 0.62, 0.17], [0.86, 0.67, 0.2], [0.13, 0.9, 0.13], [0.62, 0.9, 0.18], [0.86, 0.1, 0.13], [0.06, 0.12, 0.1], [0.42, 0.44, 0.1]].forEach(([u, v, z], m) => { const cx = u * w, cy = v * h, r = z * w; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = C[(i + m) % 6]; x.beginPath(); x.roundRect(r * 0.28, -r * 0.26, r * 0.7, r * 0.52, [r * 0.05, r * 0.26, r * 0.26, r * 0.05]); x.fill(); x.fillStyle = '#474b57'; x.beginPath(); x.arc(r * 0.68, 0, r * 0.11, 0, 7); x.fill(); x.restore(); } x.fillStyle = C[(m + 1) % 6]; x.beginPath(); x.arc(cx, cy, r * 0.2, 0, 7); x.fill(); }); x.fillStyle = '#16181b'; x.fillRect(w / 2 - 1.5, 0, 3, h); }
  else if (K === 'badge') { // สติกเกอร์ขอบมนบนกระจก
    const hd = s.t.length, r = w * 0.2; x.fillStyle = '#2b3596'; x.beginPath(); x.ellipse(w / 2, h * 0.5, w * 0.5, h * 0.3, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(w / 2, h * 0.2, w * 0.33, h * 0.2, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(w / 2, h * 0.8, w * 0.33, h * 0.2, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(w * 0.05, h * 0.2, w * 0.9, h * 0.6, r); x.fill();
    s.t.forEach((t, j) => { const z = fit(t, `700 $px ${B}`, Math.round(h * 0.062), w * (0.56 + j * 0.12)); say(t, w / 2, h * (0.12 + j * 0.068) + z * 0.2, '#fff', 'center'); });
    s.li.forEach((t, j) => { const y = h * (0.2 + hd * 0.068 + (j * (0.6 - hd * 0.068)) / s.li.length); fit(`• ${t}`, `500 $px ${T}`, Math.round(h * 0.046), w * 0.8); say(`• ${t}`, w * 0.11, y, '#fff'); });
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.fillStyle = i % 2 ? '#fff' : '#e8873a'; x.beginPath(); x.ellipse(w / 2 + Math.cos(a) * w * 0.05, h * 0.89 + Math.sin(a) * w * 0.05, w * 0.03, w * 0.014, a, 0, 7); x.fill(); }
  } else if (K === 'caution') { seal(x, w / 2, w * 0.32, w * 0.3); x.fillStyle = '#efd92e'; x.beginPath(); x.roundRect(w * 0.04, h * 0.5, w * 0.92, h * 0.26, 10); x.fill(); x.font = `700 ${h * 0.1}px ${B}`; say('ระวังกระจก', w / 2, h * 0.61, '#24327f', 'center'); fit('BEWARE OF THE GLASS', `600 $px ${T}`, Math.round(h * 0.055), w * 0.84); say('BEWARE OF THE GLASS', w / 2, h * 0.71, '#24327f', 'center'); }
  else if (K === 'org') { box('#1f3a8f', 4); x.fillStyle = '#efd92e'; x.beginPath(); x.roundRect(w * 0.05, h * 0.03, w * 0.9, h * 0.1, h * 0.05); x.fill(); fit('โครงสร้างส่วนราชการ', `700 $px ${B}`, Math.round(h * 0.05), w * 0.78); say('โครงสร้างส่วนราชการ', w / 2, h * 0.098, '#24327f', 'center'); x.fillStyle = '#ffffff90'; x.fillRect(w / 2 - 1, h * 0.2, 2, h * 0.3); [1, 1, 3, 4, 4, 4].forEach((n, j) => { const y = h * (0.18 + j * 0.135); for (let i = 0; i < n; i++) { const bw = w * 0.17, bx = w / 2 + (i - (n - 1) / 2) * w * 0.225 - bw / 2; x.fillStyle = '#f4f6fb'; x.fillRect(bx + bw * 0.22, y, bw * 0.56, h * 0.06); x.fillRect(bx, y + h * 0.068, bw, h * 0.028); } }); }
  else if (K === 'poster') { const P = { W: ['#24327f', '#efd92e', 'ยินดีต้อนรับ', 'เทศบาลนครระยอง'], B: ['#2c7fc0', '#f3df3a', 'เทศบาลนครระยอง', 'ใส่ใจบริการประชาชน'], G: ['#2f9a78', '#e6f4d8', 'ชำระค่าธรรมเนียม', 'ผ่านแอปพลิเคชัน'], S: ['#f4f4f2', '#24327f', 'กองสวัสดิการสังคม', 'ตรงไป'] }[s.text], lt = s.text === 'S', g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, lt ? '#fff' : '#f6fbfb'); g.addColorStop(lt ? 1 : 0.42, P[0]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (lt) { x.strokeStyle = P[1]; x.lineWidth = 3; x.strokeRect(3, 3, w - 6, h - 6); fit(P[2], `700 $px ${B}`, Math.round(h * 0.3), w * 0.86); say(P[2], w / 2, h * 0.48, P[1], 'center'); fit(P[3], `500 $px ${T}`, Math.round(h * 0.22), w * 0.8); say(P[3], w / 2, h * 0.8, P[1], 'center'); }
    else { seal(x, w / 2, h * 0.075, Math.min(w * 0.12, h * 0.06)); fit(P[2], `700 $px ${B}`, Math.round(h * 0.07), w * 0.88); say(P[2], w / 2, h * 0.21, '#24327f', 'center'); fit(P[3], `500 $px ${T}`, Math.round(h * 0.05), w * 0.86); say(P[3], w / 2, h * 0.285, '#24327f', 'center'); x.fillStyle = P[1]; x.beginPath(); x.roundRect(w * 0.12, h * 0.38, w * 0.76, h * 0.27, 8); x.fill(); x.fillStyle = P[0]; for (let j = 0; j < 4; j++) x.fillRect(w * 0.2, h * (0.42 + j * 0.055), w * (j === 3 ? 0.34 : 0.6), 4); x.fillStyle = '#ffffffd0'; for (let j = 0; j < 3; j++) { x.beginPath(); x.roundRect(w * (0.12 + j * 0.265), h * 0.72, w * 0.23, h * 0.13, 5); x.fill(); } x.fillRect(w * 0.2, h * 0.91, w * 0.6, 4); } }
  else if (K === 'mascot') { // ช้างต้อนรับ วาดใหม่แบบง่าย
    const u = w / 100, E = (cx, cy, rx, ry, f, a = 0) => { x.fillStyle = f; x.beginPath(); x.ellipse(cx * u, cy * u, rx * u, ry * u, a, 0, 7); x.fill(); }, G = '#eff4fa', D = '#d3dfec', L = '#5f9fdc';
    E(17, 62, 17, 22, L, -0.25); E(83, 62, 17, 22, L, 0.25); E(20, 63, 10, 14, '#a9cdef', -0.25); E(80, 63, 10, 14, '#a9cdef', 0.25); E(38, 152, 11, 13, D); E(62, 152, 11, 13, D); E(50, 124, 23, 27, G); E(25, 116, 6, 14, G, 0.7); E(75, 116, 6, 14, G, -0.7); E(50, 64, 30, 28, G);
    x.strokeStyle = D; x.lineCap = 'round'; x.lineWidth = 13 * u; x.beginPath(); x.moveTo(50 * u, 72 * u); x.quadraticCurveTo(48 * u, 97 * u, 60 * u, 95 * u); x.stroke(); x.fillStyle = '#d8615d'; x.beginPath(); x.arc(41 * u, 82 * u, 6 * u, 0, Math.PI); x.fill();
    for (const q of [37, 63]) { E(q, 60, 5.4, 6.8, '#1c2230'); E(q + 1.6, 57.5, 1.9, 2.3, '#fff'); } E(28, 71, 5, 3, '#f2b3b0'); E(72, 71, 5, 3, '#f2b3b0');
    x.fillStyle = '#5fb04a'; x.beginPath(); x.roundRect(9 * u, 2 * u, 82 * u, 33 * u, 14 * u); x.fill(); x.beginPath(); x.moveTo(44 * u, 33 * u); x.lineTo(50 * u, 42 * u); x.lineTo(57 * u, 33 * u); x.fill(); x.font = `700 ${12.5 * u}px ${B}`; say('จุดคัดกรอง', w / 2, 16.5 * u, '#fff', 'center'); say('งานทะเบียน', w / 2, 29.5 * u, '#fff', 'center');
    x.fillStyle = '#efd92e'; x.beginPath(); x.roundRect(30 * u, 114 * u, 40 * u, 22 * u, 3 * u); x.fill(); x.fillStyle = '#24327f'; for (let j = 0; j < 3; j++) x.fillRect(35 * u, (119 + j * 5) * u, (j === 2 ? 18 : 30) * u, 2 * u); }
  else if (K === 'door') { box(dark, 8); x.fillStyle = s.color; x.fillRect(0, h - 10, w, 10); const z = fit(s.text, `700 $px ${B}`, h * 0.5, w - 70); say(s.text, w / 2, h / 2 + z * 0.3, '#fff', 'center'); }
  else if (K === 'counter') { box('#fff', 6); fit(s.text, `700 $px ${B}`, h * 0.8, w); say(s.text, w * 0.72, h * 0.77, s.color, 'center'); x.font = `500 ${h * 0.34}px ${T}`; say('ช่อง', w * 0.3, h * 0.62, dark, 'center'); }
  else if (K === 'liftnum') { box('#15171a', 4); x.font = `700 ${h * 0.8}px ${B}`; say(s.text, w / 2, h * 0.8, '#ff8a4a', 'center'); }
  else if (K === 'level') { x.font = `700 ${h * 0.72}px ${B}`; say(s.text, w / 2, h * 0.68, dark, 'center'); fit(s.sub, `500 $px ${T}`, h * 0.12, w); say(s.sub, w / 2, h * 0.9, dark, 'center'); }
  else if (K === 'small') { box(dark, 6); const z = fit(s.text, `500 $px ${T}`, h * 0.6, w - 20); say(s.text, w / 2, h / 2 + z * 0.3, '#fff', 'center'); }
  else if (K === 'welcome') { x.font = `700 ${h * 0.42}px ${B}`; say('ยินดีต้อนรับ', w / 2, h * 0.44, '#fff', 'center'); x.font = `500 ${h * 0.25}px ${T}`; say('สำนักงานเทศบาลนครระยอง', w / 2, h * 0.84, '#fff', 'center'); }
  else if (K === 'directory') {
    box(dark, 10); x.font = `700 ${h * 0.09}px ${B}`; say(`ชั้น ${meta.n}`, w * 0.07, h * 0.14, '#fff'); fit(meta.theme, `500 $px ${T}`, h * 0.05, w * 0.6); say(meta.theme, w * 0.93, h * 0.135, '#ffd0b5', 'right');
    Object.values(meta.rooms).forEach((r, j) => { const y = h * (0.265 + j * 0.108); x.fillStyle = r.accent; x.fillRect(w * 0.07, y - h * 0.045, w * 0.028, h * 0.055); fit(r.name, `500 $px ${T}`, h * 0.055, w * 0.8); say(r.name, w * 0.135, y, '#fff'); });
  } else if (K === 'board') {
    box('#7d5434', 4); x.fillStyle = '#d9cdb4'; x.fillRect(8, 8, w - 16, h - 16); fit(s.text, `700 $px ${B}`, h * 0.13, w * 0.86); say(s.text, w / 2, h * 0.2, dark, 'center');
    [['#fff', '#c4744c'], ['#fff', '#2f8f7d'], ['#fdf3dc', '#5a6fa8'], ['#fff', '#4f8a4a']].forEach(([p, a], j) => { const px = w * (0.07 + j * 0.225), py = h * (0.29 + (j % 2) * 0.03), pw = w * 0.19, ph = h * 0.58; x.fillStyle = p; x.fillRect(px, py, pw, ph); x.fillStyle = a; x.fillRect(px + 5, py + 5, pw - 10, ph * 0.38); x.fillStyle = '#b9b6ae'; for (let q = 0; q < 5; q++) x.fillRect(px + 7, py + ph * (0.52 + q * 0.085), pw * (q === 4 ? 0.4 : 0.76), 3); });
  } else if (K === 'clock') { x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 2, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = dark; x.stroke(); for (let q = 0; q < 12; q++) { x.save(); x.translate(w / 2, h / 2); x.rotate(q * Math.PI / 6); x.fillStyle = dark; x.fillRect(-1.5, -w * 0.41, 3, 8); x.restore(); } for (const [an, l, t] of [[5.1, 0.24, 5], [0.95, 0.35, 3.5]]) { x.save(); x.translate(w / 2, h / 2); x.rotate(an); x.fillRect(-t / 2, -w * l, t, w * l + 6); x.restore(); } }
  else if (K === 'art') { // ภาพทะเลและชายฝั่งแบบกราฟิก
    const g = x.createLinearGradient(0, 0, 0, h), P = { 1: ['#f3c9a0', '#e58f62', '#2d6f7a'], 2: ['#cfe4ea', '#7fb8c6', '#1f5f73'], 3: ['#f7e3bf', '#e9a86c', '#3b7f74'] }[s.text]; g.addColorStop(0, P[0]); g.addColorStop(0.6, P[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff8ea'; x.beginPath(); x.arc(w * 0.7, h * 0.36, h * 0.13, 0, 7); x.fill();
    for (let j = 0; j < 4; j++) { x.fillStyle = P[2]; x.globalAlpha = 0.3 + j * 0.2; x.beginPath(); x.moveTo(0, h); for (let q = 0; q <= 40; q++) x.lineTo((w * q) / 40, h * (0.56 + j * 0.11) + Math.sin(q * 0.45 + j * 1.7) * h * 0.025); x.lineTo(w, h); x.fill(); } x.globalAlpha = 1; x.lineWidth = 12; x.strokeStyle = '#5a3b26'; x.strokeRect(0, 0, w, h);
  } else if (K === 'screen') {
    box('#12304a'); x.fillStyle = s.color; x.fillRect(0, 0, w, h * 0.17); x.font = `700 ${h * 0.11}px ${B}`;
    if ('BCDE'.includes(s.text)) { say('เชิญหมายเลข', w * 0.05, h * 0.125, '#fff'); [['A012', 1], ['A013', 2], ['B007', 3]].forEach(([q, n], j) => { const y = h * (0.42 + j * 0.23); x.font = `700 ${h * 0.19}px ${B}`; say(q, w * 0.07, y, '#fff'); x.font = `500 ${h * 0.12}px ${T}`; say(`ช่อง ${n}`, w * 0.93, y - h * 0.02, '#ffd0b5', 'right'); }); }
    else if (s.text === 'L') { say('ขั้นตอนติดต่อราชการ', w * 0.05, h * 0.125, '#fff'); x.font = `500 ${h * 0.115}px ${T}`;['กดบัตรคิวที่ตู้', 'นั่งรอเรียกหมายเลข', 'ยื่นเอกสารที่ช่องบริการ', 'รับเอกสารและใบเสร็จ'].forEach((t, j) => { const y = h * (0.36 + j * 0.175); x.fillStyle = '#ffd0b5'; x.beginPath(); x.arc(w * 0.085, y - h * 0.035, h * 0.045, 0, 7); x.fill(); say(t, w * 0.16, y, '#fff'); }); }
    else if (s.text === 'S') { say('ประชุมสภาเทศบาล', w * 0.05, h * 0.125, '#fff'); x.font = `500 ${h * 0.12}px ${T}`;['ระเบียบวาระที่ 1  แจ้งเพื่อทราบ', 'ระเบียบวาระที่ 2  รับรองรายงาน', 'ระเบียบวาระที่ 3  พิจารณาญัตติ'].forEach((t, j) => say(t, w * 0.07, h * (0.42 + j * 0.2), '#fff')); }
    else { say(s.text === 'T' ? 'การให้บริการประชาชน' : 'สรุปผลงานรายไตรมาส', w * 0.05, h * 0.125, '#fff'); [0.35, 0.5, 0.44, 0.66, 0.58, 0.78].forEach((v, j) => { x.fillStyle = j === 5 ? '#ff9a5e' : '#6fa9cf'; x.fillRect(w * (0.08 + j * 0.095), h * (0.9 - v * 0.62), w * 0.06, h * v * 0.62); }); x.fillStyle = '#ffffffb0'; for (let j = 0; j < 5; j++) x.fillRect(w * 0.7, h * (0.32 + j * 0.12), w * (j % 2 ? 0.17 : 0.23), h * 0.035); }
  }
}

// ── หาเส้นทางเดิน ──
function makeNav(n) {
  const raw = atob(n.bits), ok = new Uint8Array(n.nx * n.nz); for (let i = 0; i < ok.length; i++) ok[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  const ix = (x) => Math.floor((x - n.x0) / n.res), iz = (z) => Math.floor((z - n.z0) / n.res), cx = (i) => n.x0 + (i + 0.5) * n.res, cz = (j) => n.z0 + (j + 0.5) * n.res;
  const free = (i, j) => i >= 0 && j >= 0 && i < n.nx && j < n.nz && ok[j * n.nx + i] === 1, can = (x, z) => free(ix(x), iz(z));
  const near = (x, z, max = 40) => { const a = ix(x), b = iz(z); let best = null, bd = 1e9; for (let r = 0; r <= max && (!best || r * r <= bd); r++) for (let i = -r; i <= r; i++) for (const j of Math.abs(i) === r ? Array.from({ length: 2 * r + 1 }, (_, k) => k - r) : [-r, r]) if (free(a + i, b + j)) { const d = i * i + j * j; if (d < bd) { bd = d; best = [a + i, b + j]; } } return best; };
  const sight = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L / (n.res * 0.4)); for (let k = 0; k <= m; k++) if (!can(a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m)) return false; return true; };
  // ช่องที่ชิดของมีต้นทุนสูง เส้นทางจึงเดินกลางทาง
  const cost = new Float32Array(ok.length).fill(1); for (let j = 0; j < n.nz; j++) for (let i = 0; i < n.nx; i++) if (free(i, j)) { let c = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (!free(i + p, j + q)) c++; cost[j * n.nx + i] = 1 + c * 0.09; }
  function path(from, to) {
    const s = near(...from), e = near(...to); if (!s || !e) return null;
    const N = ok.length, g = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), done = new Uint8Array(N), S = s[1] * n.nx + s[0], E = e[1] * n.nx + e[0], heap = [[0, S]]; g[S] = 0;
    const push = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) { const [, u] = pop(); if (done[u]) continue; done[u] = 1; if (u === E) break; const i = u % n.nx, j = (u / n.nx) | 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if (!p && !q) continue; if (!free(i + p, j + q) || (p && q && (!free(i + p, j) || !free(i, j + q)))) continue; const v = (j + q) * n.nx + i + p, c = g[u] + Math.hypot(p, q) * cost[v]; if (c < g[v] - 1e-5) { g[v] = c; par[v] = u; push([c + Math.hypot(i + p - e[0], j + q - e[1]), v]); } } }
    if (par[E] < 0 && E !== S) return null;
    const cells = []; for (let u = E; u >= 0; u = par[u]) cells.push([cx(u % n.nx), cz((u / n.nx) | 0)]); cells.reverse();
    const out = [cells[0]]; let a = 0; while (a < cells.length - 1) { let b = Math.min(cells.length - 1, a + 60); while (b > a + 1 && !sight(cells[a], cells[b])) b--; out.push(cells[b]); a = b; } return out;
  }
  return { can, near: (x, z) => { const c = near(x, z); return c && [cx(c[0]), cz(c[1])]; }, path };
}
