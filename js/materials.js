// ฝ่ายตกแต่ง: วัสดุและสี — ผิวละเอียดจากภาพสแกน CC0 (assets/tex) รอยต่อแผ่น คราบ จีบม่าน คำนวณในเชดเดอร์
import * as THREE from 'three';

export const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
export const sway = { value: 0 }; // เวลาสำหรับใบไม้ไหว
export const TEX = {};
const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
/** uCap สีหน้าตัด · uLm ใช้แผนที่แสงที่อบจาก Blender หรือไม่ · uLmK กำลังแสงอบ [กลางวัน, หัวค่ำ] */
export const uniforms = { uNight: { value: 0 }, uCap: { value: new THREE.Color(0.30, 0.105, 0.04) }, uDet: { value: blank }, uGrass: { value: blank }, uSoil: { value: blank }, uLmA: { value: blank }, uLmB: { value: blank }, uLm: { value: 0 }, uCutOn: { value: 0 }, uLmK: { value: new THREE.Vector2(1, 1) } };

export const unzip = async (b64) => new Response(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

async function tex(name, srgb, wrap = true) {
  const t = await new THREE.TextureLoader().loadAsync(`assets/tex/${name}.webp`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (TEX[name] = t);
}
export async function loadTextures() {
  await Promise.all([tex('detail', false), tex('inside', false), tex('grass', true), tex('soil', true), tex('bark', true), tex('ash', true), tex('aspen', true), tex('sky_day', true), tex('sky_dusk', true)]);
  uniforms.uDet.value = TEX.detail; uniforms.uGrass.value = TEX.grass; uniforms.uSoil.value = TEX.soil;
}

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float lineAA(float c,float w,float hw){float d=abs(fract(c/w-.5)-.5)*w;float a=fwidth(c);return (1.-smoothstep(hw,hw+a*1.2,d))*min(1.,hw*2.2/max(a,1e-4));}`;

const CH = { concrete: 'r', asphalt: 'g', plaster: 'b' };
/** joint: [กว้าง,สูง] แผ่นอะลูมิเนียม · slab: แผ่นคอนกรีตเทพื้น · grain: [ลาย, ขนาด ม., แรงสี, แรงนูน] · grime: คราบน้ำ
 *  pleat: จีบม่านหลังกระจก · pane: กระจก (เอียงไม่เท่ากันทีละบาน) · glow: สีไฟกลางคืน · cut: ให้ถูกตัดชั้นได้ · lm: รับแสงอบ */
function make(color, roughness, metalness, o = {}) {
  const P = { color, roughness, metalness, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, envMapIntensity: o.env ?? 1 };
  const m = o.coat ? new THREE.MeshPhysicalMaterial({ ...P, clearcoat: o.coat, clearcoatRoughness: o.coatRough ?? 0.06 }) : new THREE.MeshStandardMaterial(P);
  if (o.cut !== false) { m.clippingPlanes = [cutPlane]; m.clipShadows = true; }
  m.userData.o = o; const f = (v) => Number(v).toFixed(4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lit;attribute vec2 lm;varying float vLit;varying vec2 vLm;varying vec3 vW,vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=lit;vLm=lm;vW=position;vG=normal;');
    let body = '', bump = '';
    if (o.joint) { body += `
      vec2 J=vec2(${f(o.joint[0])},${f(o.joint[1])}),id=floor(q/J+.5),pf=fract(q/J+.5)-.5;
      diffuseColor.rgb*=.975+.05*h21(id);
      float jl=max(lineAA(q.x,J.x,.005),lineAA(q.y,J.y,.005));
      diffuseColor.rgb*=1.-${f(o.jointDark ?? 0.5)}*jl;`;
      bump += `
      vec2 tl=(vec2(h21(id+3.),h21(id+7.))-.5)*.016+pf*vec2(.010,.012)*(.4+h21(id+11.));wn=normalize(wn+T*tl.x+B*tl.y);`; }
    if (o.slab) body += `
      vec2 id=floor(q/${f(o.slab)}+.5);float jl=max(lineAA(q.x,${f(o.slab)},.006),lineAA(q.y,${f(o.slab)},.006));
      diffuseColor.rgb*=(.94+.1*h21(id))*(.86+.26*vn(q*.23)*.6+.13*vn(q*1.1+4.))*(1.-.42*jl);
      diffuseColor.rgb*=1.-.28*smoothstep(.62,.9,vn(q*.5+20.))*vn(q*3.);`;
    if (o.grain) { const [k, size, a, b] = o.grain; body += `
      float gr=texture2D(uDet,q/${f(size)}).${CH[k]};float gr2=texture2D(uDet,q.yx/${f(size * 5.3)}).${CH[k]};diffuseColor.rgb*=1.+${f(a)}*(gr-.5)+${f(a * 0.7)}*(gr2-.5);`;
      if (b) bump += `
      vec2 e=vec2(.0018,0.);float h0=texture2D(uDet,q/${f(size)}).${CH[k]};vec2 gd=vec2(texture2D(uDet,q/${f(size)}+e.xy).${CH[k]}-h0,texture2D(uDet,q/${f(size)}+e.yx).${CH[k]}-h0);wn=normalize(wn-${f(b)}*(T*gd.x+B*gd.y));`; }
    if (o.grime) body += `
      float g=ax==0?vn(q*.45)*.6+vn(q*1.9+9.)*.35+vn(q*.09)*.3:vn(q*vec2(1.7,.35))*.5+vn(q*vec2(6.3,.22)+9.)*.3+vn(q*vec2(.35,.5)+9.)*.4;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.70,.63),${f(o.grime)}*smoothstep(.42,.95,g));`;
    if (o.turf) body += `
      vec3 tg=texture2D(uGrass,q/3.1).rgb*mix(.9,1.25,vn(q*.11)),ts=texture2D(uSoil,q/4.3).rgb*.85;
      float tm=smoothstep(.48,.78,vn(q*.35)*.55+vn(q*1.7+3.)*.3+texture2D(uDet,q/2.7).g*.25);diffuseColor.rgb=mix(tg*vec3(1.55,1.5,.95),ts*vec3(1.,.95,.85),tm*${f(o.turf)});`;
    if (o.pleat) body += `
      float pw=q.x*19.+sin(q.x*2.3)*2.+sin(q.x*7.1+floor(q.y/3.)*2.)*.7;float aa=1.-smoothstep(.7,2.6,fwidth(pw));float pl=.5+.5*sin(pw);
      diffuseColor.rgb*=mix(.84,.62+.44*pl,aa)*(.9+.2*vn(q*vec2(1.3,.25)))*(.86+.28*vLit);`;
    if (o.pane) bump += `
      vec2 pt=(vec2(h21(vec2(vLit*91.,3.)),h21(vec2(vLit*57.,8.)))-.5)*.014+(vec2(vn(q*.9+vLit*40.),vn(q*.8+vLit*70.))-.5)*.010;wn=normalize(wn+T*pt.x+B*pt.y);`;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight,uLm,uCutOn;uniform vec2 uLmK;uniform vec3 uCap;uniform sampler2D uDet,uGrass,uSoil,uLmA,uLmB;varying float vLit;varying vec2 vLm;varying vec3 vW,vG;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an=abs(vG);int ax=an.y>.7?0:(an.x>an.z?1:2);vec2 q=ax==0?vW.xz:(ax==1?vW.zy:vW.xy);\n` + body)
      .replace('#include <normal_fragment_maps>', bump ? `{vec3 T=ax==1?vec3(0.,0.,1.):vec3(1.,0.,0.),B=ax==0?vec3(0.,0.,1.):vec3(0.,1.,0.),wn=normalize(vG);${bump}
        vec3 pn=normalize((viewMatrix*vec4(wn,0.)).xyz);normal=gl_FrontFacing?pn:-pn;}` : '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.glow
        ? `totalEmissiveRadiance+=vec3(${o.glow.map(f)})*smoothstep(vLit,vLit+.18,uNight)*step(vLit,.8)*(.75+.35*vn(q*.8))${o.pleat ? '*diffuseColor.rgb*3.' : ''};` : ''))
      // แสงอ้อมที่อบจาก Cycles แทนแสงฟ้าแบบประมาณ และใช้บังเงาสะท้อนในซอกมืด
      .replace('#include <lights_fragment_maps>', o.lm === false ? '#include <lights_fragment_maps>' : `
        {vec3 a=texture2D(uLmA,vLm).rgb,b=texture2D(uLmB,vLm).rgb;vec3 li=a*a*uLmK.x*(1.-uNight)+b*b*uLmK.y*uNight;
        float oc=vLm.x>0.?mix(1.,clamp(dot(li,vec3(.33))/mix(1.5,.5,uNight)+.12,0.,1.),uLm):1.;
        if(uLm>.5&&vLm.x>0.)irradiance=li;else iblIrradiance+=getIBLIrradiance(geometryNormal);
        radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*oc;
        #ifdef USE_CLEARCOAT
        clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*mix(1.,oc,.6);
        #endif
        }`)
      // ผิวด้านในของก้อนที่ถูกตัด = หน้าตัดสีทึบ
      .replace('#include <opaque_fragment>', o.cut === false ? '#include <opaque_fragment>' : `if(!gl_FrontFacing&&uCutOn>.5) outgoingLight=uCap*(1.-.75*uNight);\n#include <opaque_fragment>`);
    if (o.coat) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;');
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}

const out = { cut: false };
export const MAT = {
  silver: make('#d6d8d9', 0.36, 0.4, { joint: [1.5, 1.0] }),
  grey: make('#595d63', 0.38, 0.25, { joint: [1.5, 1.0] }),
  orange: make('#cf8158', 0.4, 0.22, { joint: [1.6, 1.1], jointDark: 0.4 }),
  white: make('#eeebe4', 0.85, 0, { grain: ['plaster', 2.4, 0.08, 1.2], grime: 0.16 }),
  cream: make('#ece8dc', 0.9, 0, { grain: ['plaster', 2.4, 0.11, 1.6], grime: 0.24 }),
  band: make('#b9c0cd', 0.55, 0.1, { joint: [2.4, 9], jointDark: 0.3, grime: 0.3 }),
  frame: make('#17191c', 0.42, 0.3, { lm: false }),
  steel: make('#b4b9be', 0.3, 0.85, { lm: false }),
  dark: make('#0e0f11', 0.9, 0),
  glass: make('#16211f', 0.5, 0, { coat: 1, pane: 1, env: 1, glow: [1.0, 0.72, 0.4] }),
  teal: make('#58a695', 0.8, 0, { coat: 1, pane: 1, pleat: 1, glow: [0.62, 0.62, 0.42] }),
  granite: make('#56595e', 0.5, 0.0, { joint: [1.2, 9], jointDark: 0.4, grain: ['asphalt', 1.1, 0.35, 0.5], grime: 0.3 }),
  floor: make('#cfcabd', 0.35, 0, { joint: [0.8, 0.8], jointDark: 0.18 }),
  roof: make('#96968f', 0.95, 0, { grain: ['concrete', 3.2, 0.5, 2], grime: 0.9 }),
  brick: make('#b4532f', 0.9, 0, { grain: ['asphalt', 0.8, 0.5, 2.5], grime: 0.5, ...out }),
  picket: make('#dfdfda', 0.5, 0.1, { lm: false, ...out }),
  drapeW: make('#eeeef2', 0.9, 0, { lm: false, ...out }),
  drapeV: make('#a7a1d2', 0.9, 0, { lm: false, ...out }),
  paving: make('#b5b0a5', 0.9, 0, { slab: 4, grain: ['concrete', 2.6, 0.34, 1.6], ...out }),
  asphalt: make('#55565a', 0.92, 0, { grain: ['asphalt', 1.6, 0.6, 3], grime: 0.4, ...out }),
  grass: make('#ffffff', 1, 0, { turf: 0.9, ...out }),
  paint: make('#d8d8d0', 0.75, 0, { grain: ['asphalt', 1.3, 0.55, 1], ...out }),
  concrete: make('#a5a199', 0.9, 0, { grain: ['concrete', 2.1, 0.4, 2], grime: 0.6, ...out }),
  cable: make('#1a1a1c', 0.7, 0, { lm: false, ...out }),
  hazard: make('#e65a1e', 0.5, 0, { lm: false, ...out }),
  lamp: make('#f4efe2', 0.5, 0, { glow: [2.2, 1.6, 0.95], lm: false }),
  // รถ
  ...Object.fromEntries(Object.entries({ carW: ['#e9ebec', 0], carS: ['#a9adb1', 0.6], carG: ['#3b3f45', 0.55], carB: ['#121316', 0.3], carR: ['#7c1418', 0.35], carN: ['#1d2f52', 0.45] }).map(([k, [c, m]]) => [k, make(c, 0.42, m, { coat: 1, coatRough: 0.04, lm: false, ...out })])),
  carGlass: make('#0a0c0d', 0.1, 0, { coat: 1, lm: false, ...out }),
  trim: make('#1b1c1e', 0.75, 0, { lm: false, ...out }),
  tyre: make('#18181a', 0.9, 0, { lm: false, ...out }),
  rim: make('#b9bdc1', 0.28, 0.9, { lm: false, ...out }),
  lens: make('#dfe6ea', 0.12, 0.35, { coat: 1, lm: false, ...out }),
  tail: make('#8e0d10', 0.25, 0, { coat: 1, lm: false, ...out }),
};
export const SHADELESS = ['grass', 'paving', 'asphalt', 'paint'];
