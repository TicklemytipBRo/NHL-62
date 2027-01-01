import * as THREE from './vendor/three.module.js';
import {teamPack,teamPresentation} from './team-builder.mjs?v=rink27';
import {TEAMS} from './teams.mjs?v=rink27';
export class ArenaDetail {
 constructor(view){this.v=view;this.group=new THREE.Group();view.scene.add(this.group);this.waves=[];this.flex=0;this.people=[];this.lastClub='';const add=(color,scale,pos,extra)=>{const m=view.box(color,scale,pos,extra);this.group.add(m);return m;};this.add=add;
 // Benches sit between the ice and the first spectator row; coaches stand behind them.
 for(const side of [-1,1]){const center=side*22;add(0x142738,[30,.6,4],[center,.4,-31]);add(0x3e627d,[28,.35,1.5],[center,1.4,-31.4]);for(let i=0;i<8;i++)this.person(center-12+i*3.4,-31,side<0?0:1,false);for(let i=0;i<2;i++)this.person(center-5+i*10,-33.4,side<0?0:1,true);}
 // Reserve a seat at the home gate. Face the live play from the riser.
 this.rookie=new THREE.Group();this.group.add(this.rookie);this.rookie.position.set(-8.6,0,-31.2);
 const seatPart=(color,size,pos)=>{const mesh=view.box(color,size,pos);this.rookie.add(mesh);return mesh;};
 this.rookieSweater=seatPart(0x19327a,[1.26,1.34,.88],[0,2.34,0]);
 this.rookie.add(view.mesh(view.sphereGeometry,0xc79c80,[.45,.5,.48],[0,3.49,.11]));
 this.cap=view.mesh(view.sphereGeometry,0x19327a,[.49,.31,.5],[0,3.79,.08]);this.rookie.add(this.cap);
 for(const s of [-1,1]){
  seatPart(0x162639,[.51,.48,1.25],[s*.35,1.79,.52]);
  seatPart(0xe7f0fa,[.42,1.1,.42],[s*.35,1.14,1.04]);
  seatPart(0x121c2c,[.55,.32,.83],[s*.35,.51,1.21]);
  seatPart(0x273953,[.31,.38,1.15],[s*.72,2.25,.5]);
 }
 this.penaltyPeople=[];for(const side of [-1,1]){add(0x152c42,[15,.3,5],[side*11,.2,31]);add(0x47718b,[13,.35,1.5],[side*11,1.4,32]);for(const x of [side*11-7.5,side*11+7.5])add(0x86c9dc,[.1,4,6],[x,2,31],{transparent:true,opacity:.2});this.label('PENALTY BOX',side*11,2.2,34,12,1.3);for(let i=0;i<2;i++){const p=this.person(side*11-2+i*4,31,side<0?0:1,false);p.group.visible=false;this.penaltyPeople.push(p);}}
 this.label('HOME BENCH',-22,3.2,-35,21,1.4);this.label('VISITORS',22,3.2,-35,21,1.4);
 this.sponsorSigns=[];for(const z of [-27.63,27.63])for(const [i,name] of ['FROST FUEL','APEX ATHLETICS','NORTHLINE','VERY BAD GAMES','GLASSWATER'].entries()){this.sponsorSigns.push(this.label(name,-42+i*21,1.1,z,19,1.45,z>0));}
 this.ribbon=this.label('RINK 26 · HOME ICE',0,16,-54,88,3);
 this.lights=[];for(let i=0;i<12;i++){const beam=new THREE.Mesh(new THREE.ConeGeometry(3.5,28,12,1,true),new THREE.MeshBasicMaterial({color:0x78dfff,transparent:true,opacity:.065,side:THREE.DoubleSide,depthWrite:false}));beam.position.set(-50+i*9,16,i%2?23:-23);this.group.add(beam);this.lights.push(beam);}
 const waterGeo=new THREE.PlaneGeometry(112,50,36,18);waterGeo.rotateX(-Math.PI/2);this.water=new THREE.Mesh(waterGeo,new THREE.MeshPhysicalMaterial({color:0xa5eaff,metalness:.15,roughness:.1,transparent:true,opacity:.16,depthWrite:false}));this.water.position.y=.045;this.group.add(this.water);
 this.glassPanels=[];for(let x=-48;x<=48;x+=8)for(const z of [-28.05,28.05]){const panel=add(0xa7e6f2,[7.9,3,.09],[x,3.7,z],{transparent:true,opacity:.065,roughness:.05});this.glassPanels.push({panel,x,z,velocity:0,angle:0});}
 this.truck=new THREE.Group();this.group.add(this.truck);const part=(color,scale,pos)=>{const m=view.box(color,scale,pos);this.truck.add(m);return m;};part(0x1764ad,[6,2.7,3.8],[0,2.2,0]);part(0xe8eff4,[3,1.6,3.5],[-1.2,4.1,0]);part(0x76cbde,[2,1.4,3.3],[.4,4,0]);part(0x252d36,[1,.45,5],[-3.4,.4,0]);this.wheels=[];for(const x of [-2,2])for(const z of [-2,2]){const w=view.mesh(view.cylinderGeometry,0x101923,[.85,.5,.85],[x,.85,z]);w.rotation.x=Math.PI/2;this.truck.add(w);this.wheels.push(w);}this.truck.visible=false;
 this.cleanTiles=new THREE.InstancedMesh(new THREE.PlaneGeometry(3.95,3.95),new THREE.MeshBasicMaterial({color:0x80eeff,transparent:true,opacity:.25,depthWrite:false}),336);this.group.add(this.cleanTiles);this.cleanTiles.visible=false;this.dummy=new THREE.Object3D();
 this.garage=new THREE.Group();this.group.add(this.garage);const floor=add(0x344857,[20,.2,12],[66,0,16]);this.garage.add(floor);this.label('PARK / SERVICE BAY',68,5,22,17,2);this.garage.visible=false;this.gateWall=add(0xe9f3f7,[.5,2.1,29],[59,1,-4.5]);this.gateWall.visible=false;
 }
 person(x,z,team,coach){const v=this.v,g=new THREE.Group();g.position.set(x,0,z);const body=v.box(coach?0x242936:0x1b75b1,[1.55,1.7,1],[0,2.8,0]);g.add(body);g.add(v.mesh(v.sphereGeometry,0xc79c80,[.52,.55,.5],[0,4,0]));for(const s of [-1,1])g.add(v.box(0x152131,[.5,1.8,.65],[s*.4,1,0]));if(coach)g.add(v.box(0xe6e8ed,[.2,1.1,.06],[0,2.9,.51]));this.group.add(g);const p={group:g,body,team,coach};this.people.push(p);return p;}
 label(text,x,y,z,w,h,flip=false){const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#eaf3f8';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#173954';ctx.font='900 62px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,67,990);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));mesh.position.set(x,y,z);if(flip)mesh.rotation.y=Math.PI;this.group.add(mesh);return mesh;}
 impact(x,z){this.waves.push({x,z,time:0});if(this.waves.length>6)this.waves.shift();for(const p of this.glassPanels)if(Math.hypot(p.x-x,p.z-z)<15)p.velocity+=1.5;}
 render(dt){const v=this.v,g=v.game,pack=teamPack(g.settings.club),mini=g.zamboni;this.rookie.visible=!!g.onBench&&g.mode!=='menu'&&(g.benchWide||g.mode==='replay');
 if(this.rookie.visible){this.rookieSweater.material=this.cap.material=v.material(TEAMS[g.settings.home].color);this.rookie.rotation.y=Math.atan2(g.puck.x+9,g.puck.z+31)*.65;}
 this.water.visible=!!v.cinematic||!!mini;const pos=this.water.geometry.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,Math.sin(x*.18+v.visualTime*2+pack.seed)*Math.cos(z*.24-v.visualTime)*pack.ripple);}pos.needsUpdate=true;
 for(const p of this.glassPanels){p.velocity+=(-p.angle*40-p.velocity*7)*dt;p.angle+=p.velocity*dt;p.panel.rotation.x=p.angle*(g.settings.club?.glass??1);}
 for(const [i,b] of this.lights.entries()){b.visible=!!v.cinematic;b.material.color.set(pack.color);b.rotation.z=Math.sin(v.visualTime*.6+i+pack.seed)*.35;}
 for(const p of this.people){if(!p.coach){const t=teamPresentation(g.settings,p.team,TEAMS);p.body.material=v.material(p.team===0?t.color:0xdcecf2);}else p.group.rotation.z=Math.sin(v.visualTime*1.8+p.group.position.x)*.04;}
 this.penaltyPeople.forEach((p,i)=>{p.group.visible=(g.penalties||[]).filter(n=>n.team===p.team).length>i%2;});
 const identity=g.settings.home+'|'+g.settings.club?.arena+'|'+g.settings.club?.name+'|'+g.settings.club?.enabled;if(identity!==this.lastClub){this.lastClub=identity;const t=teamPresentation(g.settings,0,TEAMS);const old=this.ribbon;this.group.remove(old);old.geometry.dispose();old.material.map.dispose();old.material.dispose();this.ribbon=this.label((t.arena||t.city+' Arena')+' · '+t.name,0,16,-54,88,3);}
 for(const m of v.serviceGate)m.visible=!mini;this.gateWall.visible=!!mini;this.truck.visible=!!mini;this.cleanTiles.visible=!!mini;this.garage.visible=!!mini;if(mini){this.truck.position.set(mini.x,0,mini.z);this.truck.rotation.y=-mini.heading;for(const w of this.wheels)w.rotation.y+=mini.speed*dt;for(let i=0;i<336;i++){this.dummy.position.set(-54+(i%28)*4,.075,-22+Math.floor(i/28)*4);this.dummy.rotation.x=-Math.PI/2;this.dummy.scale.setScalar(mini.clean.has(i)?1:0);this.dummy.updateMatrix();this.cleanTiles.setMatrixAt(i,this.dummy.matrix);}this.cleanTiles.instanceMatrix.needsUpdate=true;v.camera.position.lerp(new THREE.Vector3(mini.x*.6,75,85+mini.z*.15),Math.min(1,dt*3));v.camera.lookAt(mini.x*.5,0,0);v.skaterGroup.visible=false;v.puckMesh.visible=false;v.selection.visible=false;v.pointer.visible=false;}else{v.skaterGroup.visible=true;v.puckMesh.visible=true;}
 }
}
