// ใช้: node props.cjs <โฟลเดอร์> <ชื่อไฟล์...>  ในโฟลเดอร์ต้องมี tex/*.glb กับแพ็กเกจ three ที่แตกไว้ใน npm/package และเปิดเซิร์ฟเวอร์พอร์ต 8124 ที่โฟลเดอร์นั้น
// อ่าน glb (meshopt) ด้วย GLTFLoader ของ three แล้วส่งจุด/uv/หน้า เป็นไฟล์ดิบ
const {chromium}=require('playwright'),fs=require('fs');const [,,root,...names]=process.argv;
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.route('**/blank.html',r=>r.fulfill({contentType:'text/html',body:`<script type="importmap">{"imports":{"three":"/npm/package/build/three.module.js"}}</script>`}));
await p.goto('http://localhost:8124/blank.html');
fs.mkdirSync(root+'/props',{recursive:true});
for(const n of names){const r=await p.evaluate(async n=>{const T=await import('three');const {GLTFLoader}=await import('/npm/package/examples/jsm/loaders/GLTFLoader.js');const {MeshoptDecoder}=await import('/npm/package/examples/jsm/libs/meshopt_decoder.module.js');
const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/tex/'+n+'.glb');g.scene.updateMatrixWorld(true);const out=[];
g.scene.traverse(m=>{if(!m.isMesh)return;const q=m.geometry,v=new T.Vector3(),P=[],U=[];for(let i=0;i<q.attributes.position.count;i++){v.fromBufferAttribute(q.attributes.position,i).applyMatrix4(m.matrixWorld);P.push(+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4));const t=m.material.map;const a=new T.Vector2(q.attributes.uv.getX(i),q.attributes.uv.getY(i));if(t){t.updateMatrix();a.applyMatrix3(t.matrix)}U.push(+a.x.toFixed(5),+a.y.toFixed(5));}
out.push({name:m.name,mat:m.material.name,map:m.material.map?.name,alpha:m.material.alphaTest,P,U,I:[...q.index.array]})});return out},n);
fs.writeFileSync(`${root}/props/${n}.json`,JSON.stringify(r));const ys=r.flatMap(m=>m.P.filter((_,i)=>i%3==1));console.log(n,r.map(m=>[m.mat,m.map,m.I.length/3,m.alpha].join('|')).join('  '),'h',Math.min(...ys.slice(0,1e5)),Math.max(...ys.slice(0,1e5)))}
await b.close()})()
