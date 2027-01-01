// ฝ่ายแสง: ท้องฟ้าจากภาพถ่าย HDRI ดวงอาทิตย์ เงาสะท้อน และช่วงเวลา (0 กลางวัน … 1 หัวค่ำ)
import * as THREE from 'three';
import { uniforms, TEX } from './materials.js';

// ฟิล์ม: AgX เร่งคอนทราสต์กับสีเล็กน้อยให้เหมือนภาพถ่าย (สูตรเดียวกับ blender/develop.py)
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping(vec3 c){
  const mat3 IN=mat3(.856627153,.137318973,.111898213,.095121241,.761241991,.076799419,.048251606,.101439036,.811302368),OU=mat3(1.127100582,-.141329763,-.141329763,-.110606643,1.157823702,-.110606643,-.016493939,-.016493939,1.251936407);
  c=IN*(LINEAR_SRGB_TO_LINEAR_REC2020*(c*toneMappingExposure));c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
  c=max(agxDefaultContrastApprox(c),0.);c=pow(c,vec3(1.34));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.32);
  return clamp(LINEAR_REC2020_TO_LINEAR_SRGB*pow(max(OU*c,0.),vec3(2.2)),0.,1.);}`);

const lerp = THREE.MathUtils.lerp, C = (r, g, b) => new THREE.Color(r, g, b), rad = Math.PI / 180;
const at = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
/** ทิศดวงอาทิตย์ตรงกับดวงอาทิตย์ในภาพท้องฟ้า (สูง 33.9°) ใช้ค่าเดียวกันใน blender/exterior.py */
export const SUN = at(Math.atan2(-46, -80), 33.9 * rad);
const day = { sun: C(1, 0.93, 0.82), power: 4.6, fog: C(0.43, 0.52, 0.60) }, eve = { sun: C(0.62, 0.50, 0.72), power: 0.22, fog: C(0.20, 0.145, 0.19) };
const OFF = { day: 215.86 / 360 - Math.atan2(-46, -80) / (2 * Math.PI), dusk: 232 / 360 - Math.atan2(-33, 45) / (2 * Math.PI) }, DUSK = 0.34;
export const EXPOSURE = { day: 2.2, dusk: 3.6 };

export function buildSky(scene, renderer) {
  for (const k of ['sky_day', 'sky_dusk']) { TEX[k].generateMipmaps = false; TEX[k].minFilter = THREE.LinearFilter; TEX[k].wrapT = THREE.ClampToEdgeWrapping; TEX[k].needsUpdate = true; }
  const u = { uD: { value: 0 }, uA: { value: TEX.sky_day }, uB: { value: TEX.sky_dusk }, uOff: { value: new THREE.Vector2(OFF.day, OFF.dusk) }, uSun: { value: SUN }, uFog: { value: C(0, 0, 0) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform float uD;uniform vec2 uOff;uniform vec3 uSun,uFog;uniform sampler2D uA,uB;
      void main(){vec3 v=normalize(d);float az=atan(v.x,-v.z)/6.2831853,t=max(asin(clamp(v.y,-1.,1.))/1.5707963,.002);
        vec3 a=texture2D(uA,vec2(az+uOff.x,t)).rgb,b=texture2D(uB,vec2(az+uOff.y,t)).rgb*${DUSK};
        float al=dot(a,vec3(.25,.6,.15));a=max(mix(vec3(al),a,1.35),0.)*vec3(1.,.94,1.1)*mix(.92,.62,smoothstep(.05,.45,v.y)*(1.-smoothstep(.25,.7,al)));float s=max(dot(v,uSun),0.);a+=vec3(1.,.93,.8)*(pow(s,2600.)*9.+pow(s,60.)*.12);
        vec3 c=mix(a,b,uD);c=mix(c,uFog,smoothstep(.05,-.04,v.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);

  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 40, bottom: -46, near: 20, far: 260 });
  sun.target.position.set(0, 4, -6); sun.position.copy(SUN).multiplyScalar(130).add(sun.target.position); scene.add(sun, sun.target);
  const spots = [[-9.5, 4.2, 1.5, 20], [0, 1.2, 8, 20], [14, 2.5, 7, 16], [-23, 1, 3, 16], [2, 3.6, -36, 18]].map(([x, y, z, p]) => { const l = new THREE.PointLight('#ffc98a', 0, 30, 1.6); l.position.set(x, y, z); l.userData.p = p; scene.add(l); return l; });
  scene.fog = new THREE.Fog('#fff', 70, 1100);

  const place = (d) => {
    u.uD.value = d; u.uFog.value.lerpColors(day.fog, eve.fog, d); scene.fog.color.copy(u.uFog.value);
    sun.color.lerpColors(day.sun, eve.sun, d); sun.intensity = lerp(day.power, eve.power, Math.sqrt(d));
    renderer.toneMappingExposure = lerp(EXPOSURE.day, EXPOSURE.dusk, d); uniforms.uNight.value = d; spots.forEach((l) => { l.intensity = l.userData.p * d * d; });
  };
  // แผนที่เงาสะท้อน: รอบแรกใช้ฟ้าอย่างเดียว แล้วถ่ายฉากจริงรอบอาคารอีกรอบ กระจกและแผ่นโลหะจึงสะท้อนเมืองรอบตัว
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(), ground = new THREE.Mesh(new THREE.CircleGeometry(800, 32).rotateX(-Math.PI / 2).translate(0, -20, 0), new THREE.MeshBasicMaterial()); tmp.add(ground);
  const skyEnv = (d) => { place(d); ground.material.color.setRGB(...(d ? [0.05, 0.04, 0.05] : [0.42, 0.40, 0.36])); tmp.add(dome); const t = pm.fromScene(tmp, 0, 1, 1000).texture; scene.add(dome); return t; };
  const env = []; let cur = -1, hide = [];
  const capture = (i) => { renderer.shadowMap.needsUpdate = true; const now = u.uD.value, vis = hide.map((m) => m.visible), fog = scene.fog; scene.environment = skyEnv(i); hide.forEach((m) => { m.visible = false; }); env[i] = pm.fromScene(scene, 0, 0.5, 1000, { size: 256, position: new THREE.Vector3(0, 9, 10) }).texture; hide.forEach((m, j) => { m.visible = vis[j]; }); scene.fog = fog; place(now); };
  const set = (d) => { const i = d > 0.5 ? 1 : 0; if (i !== cur) { if (!env[i]) capture(i); scene.environment = env[(cur = i)]; } place(d); };
  set.probe = (meshes) => { hide = meshes; };
  return set;
}
