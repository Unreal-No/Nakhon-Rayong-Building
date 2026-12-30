// ฝ่ายแสง: ท้องฟ้า ดวงอาทิตย์ และช่วงเวลา (0 กลางวัน … 1 หัวค่ำ)
import * as THREE from 'three';
import { uniforms } from './materials.js';

const lerp = THREE.MathUtils.lerp, C = (a) => new THREE.Color(a);
const day = { top: C('#1f62b8'), low: C('#a9cdea'), sun: C('#fff1d6'), fog: C('#b9d0e2') };
const eve = { top: C('#1b3470'), low: C('#d99a7c'), sun: C('#8fa4d8'), fog: C('#5b5670') };

export function buildSky(scene, renderer) {
  const u = { uD: { value: 0 }, uTop: { value: C('#fff') }, uLow: { value: C('#fff') }, uSun: { value: new THREE.Vector3() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform float uD;uniform vec3 uTop,uLow,uSun;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(uLow,uTop,pow(smoothstep(0.,.75,y),mix(.55,.3,uD)));
        vec2 q=v.xz/(y+.16);float cl=smoothstep(.5,.86,fb(q*1.1+4.))*smoothstep(.02,.2,y)*.75;
        c=mix(c,mix(vec3(1.),vec3(.62,.36,.38),uD),cl*(1.-.45*uD));
        float s=max(dot(v,normalize(uSun)),0.);c+=vec3(1.,.9,.7)*(pow(s,900.)*6.+pow(s,24.)*.16)*(1.-uD);
        float st=step(.9975,h(floor(v.xz/(y+.3)*170.)))*smoothstep(.25,.6,y)*uD;c+=st*.5;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);

  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#e6e8ea', '#8d8573', 0.5);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 42, bottom: -46, near: 20, far: 230 });
  sun.target.position.set(0, 4, -8); scene.add(sun, sun.target, hemi);
  const spots = [[-9.5, 4.2, 1.5, 26], [0, 1.2, 8, 26], [14, 2.5, 7, 22], [-23, 1, 3, 20], [2, 3.6, -36, 24]].map(([x, y, z, p]) => { const l = new THREE.PointLight('#ffc98a', 0, 30, 1.6); l.position.set(x, y, z); l.userData.p = p; scene.add(l); return l; });
  scene.fog = new THREE.Fog('#fff', 90, 420);

  const place = (d) => {
    u.uD.value = d; u.uTop.value.lerpColors(day.top, eve.top, d); u.uLow.value.lerpColors(day.low, eve.low, d);
    scene.fog.color.lerpColors(day.fog, eve.fog, d);
    sun.position.set(lerp(-46, -60, d), lerp(74, 46, d), lerp(72, 60, d)); u.uSun.value.copy(sun.position);
    sun.color.lerpColors(day.sun, eve.sun, d); sun.intensity = lerp(3.3, 0.5, d); hemi.intensity = lerp(0.75, 0.75, d);
    scene.environmentIntensity = lerp(0.7, 0.75, d); renderer.toneMappingExposure = lerp(0.88, 1.15, d);
    uniforms.uNight.value = d; spots.forEach((l) => { l.intensity = l.userData.p * d * d; });
  };
  // แผนที่แสงสะท้อนสองช่วงเวลา อบครั้งเดียวตอนเปิด
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(); tmp.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(800, 32).rotateX(-Math.PI / 2).translate(0, -20, 0), new THREE.MeshBasicMaterial({ color: '#8f8c82' })); tmp.add(ground);
  const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  const env = [0, 1].map((d) => { place(d); ground.material.color.set(d ? '#2a2830' : '#8f8c82'); return pm.fromScene(tmp, 0, 1, 1000).texture; });
  renderer.toneMapping = tone; scene.add(dome);
  let cur = -1;
  return (d) => { place(d); const i = d > 0.5 ? 1 : 0; if (i !== cur) scene.environment = env[(cur = i)]; };
}
