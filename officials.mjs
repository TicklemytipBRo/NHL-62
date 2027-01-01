import * as THREE from './vendor/three.module.js';
const material=(color)=>new THREE.MeshStandardMaterial({color,roughness:.68});
const white=material(0xf5f4ed),black=material(0x111820),skin=material(0xc79978),orange=material(0xff7618),navy=material(0x18334e),gray=material(0x6c7889),screen=new THREE.MeshStandardMaterial({color:0x6cbdeb,emissive:0x246d9c,emissiveIntensity:.8});
function box(parent,w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function head(parent,x,y,z){const m=new THREE.Mesh(new THREE.SphereGeometry(.26,12,8),skin);m.position.set(x,y,z);parent.add(m);return m;}
function referee(scene,headRef){
 const g=new THREE.Group();scene.add(g);
 box(g,.62,.92,.37,0,1.91,0,white);
 for(let i=0;i<4;i++){box(g,.075,.91,.39,-.25+i*.165,1.91,0,black);}
 for(const s of [-1,1]){box(g,.24,.76,.24,s*.175,.94,0,black);box(g,.26,.14,.48,s*.175,.45,.08,black);box(g,.10,.06,.51,s*.175,.35,.08,gray);}
 head(g,0,2.63,0);box(g,.5,.22,.48,0,2.86,0,black);
 const arms=[];for(const s of [-1,1]){const pivot=new THREE.Group();pivot.position.set(s*.39,2.3,0);g.add(pivot);box(pivot,.22,.63,.24,0,-.25,0,white);box(pivot,.23,.13,.25,0,-.12,0,headRef?orange:black);box(pivot,.23,.14,.25,0,-.42,0,black);box(pivot,.18,.16,.18,0,-.62,0,skin);arms.push(pivot);}
 return {g,arms};
}
export function installOfficials(view){
 const scene=view.scene,refs=[referee(scene,true),referee(scene,false),referee(scene,false)];refs[0].g.position.set(0,0,-18);refs[1].g.position.set(25,0,23);refs[2].g.position.set(-25,0,23);
 // Physical broadcast desk in the central gap between the existing penalty boxes.
 const booth=new THREE.Group();scene.add(booth);booth.position.set(0,0,31.8);
 box(booth,6.6,.32,2.3,0,.35,0,navy);box(booth,6.25,.18,1.25,0,1.75,-.2,gray);box(booth,6.18,1.05,.15,0,1.08,-.8,navy);
 for(let k=-1;k<=1;k++){const x=k*1.8;box(booth,.65,.8,.48,x,1.65,.44,k===0?gray:navy);head(booth,x,2.25,.44);box(booth,.55,.13,.52,x,2.38,.44,black);box(booth,.08,.19,.09,x+.28,2.30,.25,black);box(booth,.75,.47,.1,x,2.02,-.55,black);box(booth,.66,.37,.12,x,2.02,-.61,screen);box(booth,.55,.04,.27,x,1.87,-.26,black);}
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const c=canvas.getContext('2d');c.fillStyle='#081729';c.fillRect(0,0,256,64);c.fillStyle='#79dcff';c.font='bold 24px sans-serif';c.textAlign='center';c.fillText('DYNASTY LIVE',128,40);const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.3,1.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),side:THREE.DoubleSide}));sign.rotation.y=Math.PI;sign.position.set(0,1.02,-.9);booth.add(sign);
 return {refs,tick(dt,g){
  const r=g.managerReview,review=!!r&&r.phase!=='offer',targets=review?[[0,0],[20,23],[-20,23]]:[[Math.max(-39,Math.min(39,g.puck.x*.65)), -20],[Math.max(-43,Math.min(43,g.puck.x+17)),23],[Math.max(-43,Math.min(43,g.puck.x-17)),-24]];
  refs.forEach((o,i)=>{const [x,z]=targets[i],f=1-Math.exp(-dt*(review&&i===0?2.1:1.3));o.g.position.x+=(x-o.g.position.x)*f;o.g.position.z+=(z-o.g.position.z)*f;o.g.rotation.y=review&&i===0?0:Math.atan2(g.puck.x-o.g.position.x,g.puck.z-o.g.position.z);o.arms.forEach((a,j)=>{a.rotation.z=review&&i===0&&r.phase==='verdict'?(r.overturned?(j===0?-1.25:1.25):0):Math.sin(view.visualTime*3+i+j)*.11;});});
 }};
}
