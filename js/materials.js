// ฝ่ายตกแต่ง: วัสดุและสี — ลวดลาย (รอยต่อแผ่น คราบ จีบม่าน) คำนวณในเชดเดอร์ ไม่ต้องใช้ไฟล์ภาพ
import * as THREE from 'three';

export const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
export const uniforms = { uNight: { value: 0 }, uCap: { value: new THREE.Color(0.30, 0.105, 0.04) } }; // uCap = สีหน้าตัด

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float lineAA(float c,float w,float hw){float d=abs(fract(c/w-.5)-.5)*w;float a=fwidth(c);return (1.-smoothstep(hw,hw+a*1.2,d))*min(1.,hw*3./max(a,1e-4));}`;

/** joint: [กว้าง,สูง] รอยต่อแผ่น · grime: คราบ · pleat: จีบม่าน · glow: สีไฟกลางคืน · cut: ให้ถูกตัดชั้นได้ */
function make(color, roughness, metalness, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, envMapIntensity: o.env ?? 1 });
  if (o.cut !== false) { m.clippingPlanes = [cutPlane]; m.clipShadows = true; }
  const f = (v) => Number(v).toFixed(4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lit;varying float vLit;varying vec3 vW,vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=lit;vW=position;vG=normal;');
    let body = `vec3 an=abs(vG);
      vec2 q=an.y>.7?vW.xz:(an.x>an.z?vW.zy:vW.xy);`;
    if (o.joint) body += `
      vec2 id=floor(q/vec2(${f(o.joint[0])},${f(o.joint[1])})+.5);
      diffuseColor.rgb*=.965+.07*h21(id);
      float jl=max(lineAA(q.x,${f(o.joint[0])},.012),lineAA(q.y,${f(o.joint[1])},.012));
      diffuseColor.rgb*=1.-${f(o.jointDark ?? 0.45)}*jl;`;
    if (o.grime) body += `
      float g=vn(q*vec2(1.7,.35))*.6+vn(q*vec2(.35,.5)+9.)*.4;
      diffuseColor.rgb*=1.-${f(o.grime)}*smoothstep(.35,.95,g);`;
    if (o.pleat) body += `
      float pw=q.x*17.+sin(q.x*2.3)*2.;float aa=1.-smoothstep(.6,2.4,fwidth(pw));
      diffuseColor.rgb*=.86+.2*(.5+.5*sin(pw))*aa+.06*vn(q*.6);`;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;uniform vec3 uCap;varying float vLit;varying vec3 vW,vG;' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + body)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.glow
        ? `totalEmissiveRadiance+=vec3(${o.glow.map(f)})*smoothstep(vLit,vLit+.18,uNight)*step(vLit,.8)*(.75+.35*vn(q*.8));` : ''))
      // ผิวด้านในของก้อนที่ถูกตัด = หน้าตัดสีทึบ
      .replace('#include <opaque_fragment>', `if(!gl_FrontFacing) outgoingLight=uCap*(1.-.75*uNight);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}

export const MAT = {
  silver: make('#c6cbd1', 0.36, 0.55, { joint: [1.5, 1.0] }),
  grey: make('#646871', 0.38, 0.45, { joint: [1.5, 1.0], jointDark: 0.5 }),
  orange: make('#cc8460', 0.42, 0.25, { joint: [1.6, 1.1], jointDark: 0.4 }),
  white: make('#e9e6dc', 0.85, 0, { grime: 0.07 }),
  cream: make('#e4dfd0', 0.9, 0, { grime: 0.16 }),
  band: make('#c3cad6', 0.6, 0.15, { joint: [2.4, 9] }),
  frame: make('#15181b', 0.45, 0.4),
  steel: make('#aeb4ba', 0.3, 0.8),
  dark: make('#101113', 0.9, 0),
  glass: make('#324a50', 0.06, 0.6, { env: 1.35, glow: [1.0, 0.72, 0.4] }),
  teal: make('#3aa792', 0.22, 0.05, { env: 0.9, pleat: 1, glow: [0.5, 0.85, 0.55] }),
  granite: make('#50545a', 0.55, 0.05, { joint: [1.2, 9], grime: 0.15 }),
  floor: make('#cfcabd', 0.35, 0, { joint: [0.8, 0.8], jointDark: 0.18 }),
  roof: make('#9a9c9b', 0.95, 0, { grime: 0.3 }),
  brick: make('#a8502f', 0.85, 0, { grime: 0.25, cut: false }),
  picket: make('#e6e6e2', 0.6, 0.1, { cut: false }),
  drapeW: make('#efeef2', 0.9, 0, { cut: false }),
  drapeV: make('#9a94c4', 0.9, 0, { cut: false }),
  paving: make('#b3aea3', 0.92, 0, { joint: [4, 4], grime: 0.22, jointDark: 0.35, cut: false }),
  asphalt: make('#4a4b4d', 0.95, 0, { grime: 0.25, cut: false }),
  grass: make('#6d7d3c', 1, 0, { grime: 0.4, cut: false }),
  paint: make('#dcdcd6', 0.8, 0, { cut: false }),
  concrete: make('#9d9a93', 0.9, 0, { grime: 0.3, cut: false }),
  bark: make('#6a5745', 1, 0, { grime: 0.5, cut: false }),
  cable: make('#1d1d1f', 0.8, 0, { cut: false }),
  hazard: make('#e8591c', 0.6, 0, { cut: false }),
  lamp: make('#f4efe2', 0.5, 0, { glow: [2.2, 1.6, 0.95] }),
};
