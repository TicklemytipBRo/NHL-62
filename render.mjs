import {installOfficials} from './officials.mjs?v=rink27';
import {mascotTick} from './mascot.mjs?v=rink27';
import {ICE} from './physics.mjs?v=winblade2';
import {net,decorate,score} from './studio.mjs?v=rink27';
import {screenPuckIndicator} from './stick-control.mjs?v=rink27';
import {buildAthlete,animateAthlete,buildViewmodel,updateViewmodel,buildCrowd,animateCrowd,setupReflection,drawReflection} from './visual-x.mjs?v=rink27';
import {ArenaDetail} from './arena-detail.mjs?v=rink27';
import {teamPresentation,teamPack} from './team-builder.mjs?v=rink27';
import * as THREE from './vendor/three.module.js';
import { TEAMS, clamp } from './engine.mjs?v=winblade2';
const UP=new THREE.Vector3(0,1,0);
export class RinkRenderer {
  constructor(container,game){
    this.game=game;this.cinematic=null;this.rosterVersion=-1;this.container=container;this.cameraMode='first';this.quality='high';this.yaw=0;this.pitch=-.18;this.stickX=0;this.stickReach=0;this.mirrorStrength=.65;this.width=0;this.height=0;this.flash=0;this.visualTime=0;this.sparks=[];
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.4));this.renderer.setClearColor(0x080f1a);
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
    container.appendChild(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-hidden','true');
    this.scene=new THREE.Scene();this.scene.fog=new THREE.Fog(0x080f1a,180,320);
    this.camera=new THREE.PerspectiveCamera(39,1,.2,500);this.camera.position.set(0,102,112);
    this.target=new THREE.Vector3(0,0,0);this.scene.add(new THREE.HemisphereLight(0xd5f1ff,0x233648,2.1));
    const key=new THREE.DirectionalLight(0xe5f6ff,3.3);key.position.set(-20,78,25);key.castShadow=true;
    key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-75,right:75,top:50,bottom:-50,near:1,far:160});key.shadow.bias=-.0005;key.shadow.normalBias=.06;this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x85b8ff,1.3);fill.position.set(40,45,-45);this.scene.add(fill);
    this.goalLight=new THREE.PointLight(0xcefa54,0,70,1);this.goalLight.position.set(0,12,0);this.scene.add(this.goalLight);
    this.matCache=new Map();this.boxGeometry=new THREE.BoxGeometry(1,1,1);this.sphereGeometry=new THREE.SphereGeometry(1,20,14);this.cylinderGeometry=new THREE.CylinderGeometry(1,1,1,14);
    this.winter=new URLSearchParams(location.search).has('winter');this.serviceGate=[];this.buildRink();this.buildStands();if(this.winter)this.buildWinter();this.officials=installOfficials(this);this.skaterGroup=new THREE.Group();this.scene.add(this.skaterGroup);this.players=[];this.rebuildPlayers();
    this.trainingMarker=new THREE.Mesh(new THREE.RingGeometry(2.8,3.3,40),new THREE.MeshBasicMaterial({color:0xcefa54,side:THREE.DoubleSide,depthTest:false,transparent:true,opacity:.8}));this.trainingMarker.rotation.x=-Math.PI/2;this.scene.add(this.trainingMarker);
    this.puckMesh=this.mesh(this.cylinderGeometry,0x050810,[.48,.25,.48],[0,.25,0]);this.puckMesh.castShadow=true;this.scene.add(this.puckMesh);
    this.puckDot=new THREE.Mesh(new THREE.RingGeometry(.84,1.32,48),new THREE.MeshBasicMaterial({color:0xffe94b,transparent:true,opacity:.93,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));this.puckDot.rotation.x=-Math.PI/2;this.puckDot.renderOrder=50;this.scene.add(this.puckDot);
    this.manualRig=this.createBladeRig(teamPresentation(game.settings,0,TEAMS));
    this.selection=new THREE.Mesh(new THREE.RingGeometry(2.05,2.35,40),new THREE.MeshBasicMaterial({color:0xcefa54,side:THREE.DoubleSide,depthWrite:false}));this.selection.rotation.x=-Math.PI/2;this.scene.add(this.selection);
    const pointerGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.7,0,0),new THREE.Vector3(.7,0,0),new THREE.Vector3(0,-1,0)]);pointerGeo.setIndex([0,1,2]);
    this.pointer=new THREE.Mesh(pointerGeo,new THREE.MeshBasicMaterial({color:0xcefa54,side:THREE.DoubleSide,depthTest:false}));this.pointer.renderOrder=20;this.scene.add(this.pointer);
    const aimPositions=new Float32Array(3*2);this.aimGeom=new THREE.BufferGeometry();this.aimGeom.setAttribute('position',new THREE.BufferAttribute(aimPositions,3));
    this.aim=new THREE.Line(this.aimGeom,new THREE.LineDashedMaterial({color:0x193b4d,dashSize:1.1,gapSize:.65,transparent:true,opacity:.6}));this.scene.add(this.aim);
    this.trailPositions=new Float32Array(24*3);this.trailGeom=new THREE.BufferGeometry();this.trailGeom.setAttribute('position',new THREE.BufferAttribute(this.trailPositions,3));
    this.trail=new THREE.Line(this.trailGeom,new THREE.LineBasicMaterial({color:0x467ba0,transparent:true,opacity:.36}));this.scene.add(this.trail);this.trailHistory=[];
    this.decor=new ArenaDetail(this);this.refreshArena();this.fpModel=buildViewmodel(this);setupReflection(this);this.resize();new ResizeObserver(()=>this.resize()).observe(container);
  }
  material(color,extra={}){const key=String(color)+JSON.stringify(extra);if(!this.matCache.has(key))this.matCache.set(key,new THREE.MeshStandardMaterial({color,roughness:.7,...extra}));return this.matCache.get(key);}
  mesh(geometry,color,scale,pos,extra={}){const m=new THREE.Mesh(geometry,this.material(color,extra));if(scale)m.scale.set(...scale);if(pos)m.position.set(...pos);return m;}
  box(color,scale,pos,extra={}){return this.mesh(this.boxGeometry,color,scale,pos,extra);}
  rod(a,b,r,color,group=this.scene){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),m=this.mesh(this.cylinderGeometry,color,[r,A.distanceTo(B),r]);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UP,B.sub(A).normalize());group.add(m);return m;}
  buildRink(){
    const shape=new THREE.Shape();shape.moveTo(-50,-28);shape.lineTo(50,-28);shape.quadraticCurveTo(59,-28,59,-19);shape.lineTo(59,19);shape.quadraticCurveTo(59,28,50,28);shape.lineTo(-50,28);shape.quadraticCurveTo(-59,28,-59,19);shape.lineTo(-59,-19);shape.quadraticCurveTo(-59,-28,-50,-28);
    const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=1536;const c=canvas.getContext('2d');
    c.fillStyle='#e7f4f8';c.fillRect(0,0,3072,1536);
    const g=c.createLinearGradient(0,0,0,1536);g.addColorStop(0,'#dfedf2');g.addColorStop(.48,'#f8fdff');g.addColorStop(1,'#dcecf4');c.fillStyle=g;c.fillRect(0,0,3072,1536);
    const sx=3072/120,sz=1536/60,px=x=>(x+60)*sx,pz=z=>(z+30)*sz;
    const line=(x,z,X,Z,color,width)=>{c.beginPath();c.strokeStyle=color;c.lineWidth=width*sx;c.moveTo(px(x),pz(z));c.lineTo(px(X),pz(Z));c.stroke();};
    const circle=(x,z,r,color,width)=>{c.beginPath();c.strokeStyle=color;c.lineWidth=width*sx;c.ellipse(px(x),pz(z),r*sx,r*sz,0,0,Math.PI*2);c.stroke();};
    const dot=(x,z,r,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(px(x),pz(z),r*sx,r*sz,0,0,Math.PI*2);c.fill();};
    line(0,-30,0,30,'#d3455f',.35);line(-19,-30,-19,30,'#2272b6',.8);line(19,-30,19,30,'#2272b6',.8);
    circle(0,0,9,'#2b709e',.2);dot(0,0,.5,'#26739e');
    for(const x of [-38,38])for(const z of [-14,14]){circle(x,z,8,'#d65c69',.17);dot(x,z,.65,'#d64c5b');for(const sign of [-1,1]){line(x-1,z+sign*2,x-1,z+sign*3.8,'#d65c69',.13);line(x+1,z+sign*2,x+1,z+sign*3.8,'#d65c69',.13);line(x-2.4,z+sign*2,x-1,z+sign*2,'#d65c69',.13);line(x+1,z+sign*2,x+2.4,z+sign*2,'#d65c69',.13);}}
    for(const x of [-14,14])for(const z of [-14,14])dot(x,z,.5,'#d75e6d');
    for(const sign of [-1,1]){
      const x=52*sign;line(x,-28,x,28,'#d84e66',.17);c.beginPath();c.fillStyle='#92cdec88';c.strokeStyle='#d84e66';c.lineWidth=.16*sx;
      c.ellipse(px(x),pz(0),6*sx,6*sz,0,sign===1?Math.PI/2:-Math.PI/2,sign===1?Math.PI*1.5:Math.PI/2);c.closePath();c.fill();c.stroke();
      line(x,9,59*sign,13,'#dd7784',.12);line(x,-9,59*sign,-13,'#dd7784',.12);
    }
    c.globalAlpha=.22;c.fillStyle='#6b90a4';c.textAlign='center';c.font='700 31px Arial';c.fillText('ICE DYNASTY X',px(0),pz(-23));c.fillText('TAKE THE ICE',px(0),pz(24));c.globalAlpha=1;
    // Fine skate cuts add ice texture without fetching image assets.
    let seed=937;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
    c.lineWidth=.6;for(let i=0;i<11000;i++){const x=random()*3072,z=random()*1536;c.strokeStyle=i%2?'#8fb4c00b':'#ffffff38';c.beginPath();c.moveTo(x,z);c.lineTo(x+random()*100-50,z+random()*35-17);c.stroke();}
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(this.renderer.capabilities.getMaxAnisotropy(),8);
    const geometry=new THREE.ShapeGeometry(shape,28);const uv=geometry.attributes.uv,pos=geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+60)/120,(pos.getY(i)+30)/60);
    const ice=new THREE.Mesh(geometry,new THREE.MeshPhysicalMaterial({map:texture,roughness:.15,metalness:.18,clearcoat:1,clearcoatRoughness:.07,color:0xffffff}));this.iceMaterial=ice.material;this.iceMesh=ice;ice.rotation.x=-Math.PI/2;ice.receiveShadow=true;this.scene.add(ice);
    const base=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:2.2,bevelEnabled:false,curveSegments:28}),this.material(0x1c3148));base.rotation.x=-Math.PI/2;base.position.y=-2.25;this.scene.add(base);
    const outline=shape.getPoints(10);const glass=this.glass=new THREE.MeshPhysicalMaterial({color:0x97d6ed,transparent:true,opacity:.1,roughness:.12,metalness:0,depthWrite:false,side:THREE.DoubleSide});
    for(let i=0;i<outline.length-1;i++){
      const a=outline[i],b=outline[i+1],dx=b.x-a.x,dz=-(b.y-a.y),length=Math.hypot(dx,dz);if(length<.01)continue;
      const x=(a.x+b.x)/2,z=-(a.y+b.y)/2;const board=this.box(0xe9f3f7,[length+.09,2.1,.5],[x,1.03,z]);board.rotation.y=-Math.atan2(dz,dx);board.castShadow=true;this.scene.add(board);if(x>58&&length>20)this.serviceGate.push(board);
      const cap=this.box(0x1c3e62,[length+.1,.19,.7],[x,2.12,z]);cap.rotation.y=board.rotation.y;this.scene.add(cap);if(x>58&&length>20)this.serviceGate.push(cap);
      const trim=this.box(0xffb326,[length+.09,.3,.52],[x,.22,z]);trim.rotation.y=board.rotation.y;this.scene.add(trim);if(x>58&&length>20)this.serviceGate.push(trim);
      const panel=new THREE.Mesh(this.boxGeometry,glass);panel.scale.set(length,3,.12);panel.position.set(x,3.7,z);panel.rotation.y=board.rotation.y;this.scene.add(panel);if(x>58&&length>20)this.serviceGate.push(panel);
    }
    for(let x=-48;x<=48;x+=8)for(const z of [-28,28])this.rod([x,2.2,z],[x,5.2,z],.035,0x718ea3);
    this.buildGoal(-1);this.buildGoal(1);
    
    
  }
  addBoardText(text,z,flip){
    const c=document.createElement('canvas');c.width=2048;c.height=80;const x=c.getContext('2d');x.fillStyle='#e9f3f7';x.fillRect(0,0,2048,80);x.fillStyle='#214666';x.font='italic 800 46px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(text,1024,43);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(86,1.35),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));m.position.set(0,1.15,z);if(flip)m.rotation.y=Math.PI;this.scene.add(m);
  }
  buildGoal(sign){net(this,sign);}
  buildStands(){
    this.scene.add(this.box(0x0c1827,[210,2,155],[0,-4,0]));
    buildCrowd(this);
    if(this.winter)return;
    // The light ribbons and truss frame the playable rink.
    for(const z of [-57,57]){
      this.scene.add(this.box(0x183d5a,[160,.65,1],[0,15,z],{emissive:0x3b82a1,emissiveIntensity:.5}));
      for(let x=-66;x<=66;x+=12)this.scene.add(this.box(0xc9eaff,[7,.13,1.8],[x,32,z*.65],{emissive:0xc9eaff,emissiveIntensity:2}));
      this.scene.add(this.box(0x162b40,[150,.6,.9],[0,32.5,z*.65]));
    }
  }
  buildWinter(){this.scene.background=new THREE.Color(0x789dbb);this.scene.fog=new THREE.FogExp2(0x9fb8c8,.0035);const count=1400,positions=new Float32Array(count*3);for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*170;positions[i*3+1]=Math.random()*55;positions[i*3+2]=(Math.random()-.5)*115;}const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));this.snow=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xffffff,size:.23,transparent:true,opacity:.72,depthWrite:false}));this.scene.add(this.snow);for(const side of [-1,1]){const hill=this.mesh(this.sphereGeometry,0xe2f0f8,[58,7,15],[0,-2,side*83]);this.scene.add(hill);}}
  refreshArena(){const team=teamPresentation(this.game.settings,0,TEAMS);decorate(this,team);
    this.styleStick(this.manualRig,team);
  }
  rebuildPlayers(){if(this.decor)this.refreshArena();
    for(const p of this.players){this.skaterGroup.remove(p.group);if(p.rig){this.scene.remove(p.rig.root);p.rig.shaft.geometry.dispose();}for(const resource of p.disposable??[])resource.dispose();}this.players=[];
    this.rosterVersion=this.game.rosterVersion;
    for(const p of this.game.players){const team=teamPresentation(this.game.settings,p.team,TEAMS);const model=this.buildSkater(p,team);model.rig=this.createBladeRig(team);this.players.push(model);}
  }
  buildSkater(p,team){return buildAthlete(this,p,team);}
  setQuality(quality){this.quality=['performance','high','ultra'].includes(quality)?quality:'high';this.mirrorStrength=this.quality==='performance'?0:.65;if(this.mirrorShader)this.mirrorShader.uniforms.xMirrorStrength.value=this.mirrorStrength;this.resize();}
  setCameraMode(mode){this.cameraMode=mode;this.camera.fov=mode==='first'?90:mode==='chase'?70:39;this.camera.updateProjectionMatrix();}
  resize(){this.width=this.container.clientWidth;this.height=this.container.clientHeight;const ratio=this.quality==='ultra'?Math.max(.5,Math.min(3840/Math.max(1,this.width),2160/Math.max(1,this.height),4)):this.quality==='performance'?Math.min(1,window.devicePixelRatio||1):Math.min(1.4,window.devicePixelRatio||1,2560/Math.max(1,this.width),1440/Math.max(1,this.height));this.renderer.setPixelRatio(ratio);this.renderer.setSize(this.width,this.height);if(this.mirrorTarget)this.mirrorTarget.setSize(this.quality==='ultra'?1024:640,Math.round((this.quality==='ultra'?1024:640)*this.height/Math.max(1,this.width)));this.camera.aspect=this.width/Math.max(1,this.height);this.camera.updateProjectionMatrix();}
  goal(team){let style='classic';try{style=localStorage.getItem('ice.legend.celebration')||style;}catch{}this.celebration=style;this.flash=style==='classic'?3:4.5;this.goalLight.color.set(TEAMS[team===0?this.game.settings.home:this.game.settings.away].color);this.goalLight.position.x=team===0?48:-48;
    for(const s of this.sparks){this.scene.remove(s.mesh);s.mesh.geometry.dispose();s.mesh.material.dispose();}this.sparks=[];
    const colors=style==='ice-storm'?[0x8deaef,0xffffff,0x42a5ff]:style==='gold-rush'?[0xffd36b,0xfff0ba,0xdf8c15]:style==='neon'?[0x9a50ff,0x32ffca,0xf65abc]:[0xcefa54,0xffffff,team===0?0xff681f:0xef334b];for(let i=0;i<(style==='classic'?75:110);i++){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.35,.7),new THREE.MeshBasicMaterial({color:colors[i%3],side:THREE.DoubleSide}));mesh.position.set((Math.random()-.5)*70,12+Math.random()*20,(Math.random()-.5)*32);this.scene.add(mesh);this.sparks.push({mesh,fall:4+Math.random()*4,spin:Math.random()*7});}
  }
  projectPuckIndicator(){
    const k=this.game.puck,point=new THREE.Vector3(k.x,k.y+.35,k.z),local=point.clone().applyMatrix4(this.camera.matrixWorldInverse),ndc=point.project(this.camera);
    return screenPuckIndicator(ndc.x,ndc.y,-local.z,this.width,this.height,55,local.x,local.y);
  }
  createBladeRig(team){
    const root=new THREE.Group();
    // Unit-length shaft. Every finish, grip wrap and paddle shares its axis.
    const shaft=this.box(0x122132,[.125,1,.105]);shaft.geometry=new THREE.BoxGeometry(1,1,1,1,8,1);shaft.userData.base=Float32Array.from(shaft.geometry.attributes.position.array);
    const grip=this.box(0x122132,[1.09,.22,1.09],[0,.39,0]);
    const paddle=this.box(0x122132,[1.85,.49,1.6],[0,-.255,0]);
    const bands=Array.from({length:4},()=>this.box(0xffffff,[1.03,.026,1.03]));
    shaft.add(grip,paddle,...bands);
    // Hockey profile: a slim heel, taller rounded forward toe, flat ice edge.
    // The negative X end is the toe, matching the physical blade axis.
    const outline=new THREE.Shape();
    outline.moveTo(.535,-.10);outline.lineTo(-.39,-.10);
    outline.quadraticCurveTo(-.565,-.09,-.545,.065);
    outline.quadraticCurveTo(-.52,.16,-.39,.155);
    outline.lineTo(.38,.09);outline.quadraticCurveTo(.55,.085,.535,-.10);
    const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:.12,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:2,steps:1,curveSegments:8}),this.material(0x131a24,{roughness:.38}));
    blade.geometry.translate(0,0,-.06);blade.castShadow=true;

    const tape=this.box(0xffffff,[.30,.20,.16]);
    root.add(shaft,blade,tape);root.visible=false;this.scene.add(root);
    const rig={root,shaft,grip,paddle,bands,blade,tape,heel:new THREE.Vector3(),handle:new THREE.Vector3(),axis:new THREE.Vector3()};
    this.styleStick(rig,team);
    return rig;
  }
  styleStick(rig,team){
    rig.shaft.material=this.material(team.stick||0x151922,{roughness:.38,metalness:.18});
    rig.tape.material=this.material(team.tape||0xebf6ff);
    rig.grip.material=this.material(team.accent||0x20d8ff);
    rig.paddle.material=rig.shaft.material;
    const split=team.pattern==='Split shaft';
    rig.bands.forEach((band,i)=>{
      band.visible=team.pattern==='Racing bands'||(split&&i===0);
      band.material=rig.grip.material;
      band.position.y=split?-.25:-.34+i*.075;
      band.scale.y=split?.5:.026;
    });
  }
  drawBladeRig(p,rig,active,first=false){
    const b=p?.blade;
    rig.root.visible=!!(active&&b&&p.active!==false&&!p.brokenStick);
    if(!rig.root.visible)return;
    const hand=p.id===this.game.selected?(this.hand||1):(p.hand==='L'?-1:1);
    const {shaft,blade,heel,handle,axis,tape,paddle}=rig;
    // Pitch around the blade's own long axis. Its endpoints remain on the
    // physics segment, even at full loft or when the toe rotates behind us.
    axis.set(Math.cos(b.yaw)*Math.cos(b.roll||0),Math.sin(b.roll||0),Math.sin(b.yaw)*Math.cos(b.roll||0));
    blade.position.set(b.x,b.y,b.z);
    blade.rotation.set(b.pitch||0,-b.yaw,b.roll||0,'YZX');
    heel.copy(blade.position).addScaledVector(axis,.49);
    tape.position.copy(blade.position).addScaledVector(axis,-.20);
    tape.quaternion.copy(blade.quaternion);
    // Keep the grip on the player's shooting side as the blade slides past center.
    const az=Math.atan2(p.fz,p.fx);
    const lateral=(b.z-p.z)*p.fx-(b.x-p.x)*p.fz;
    const side=first?hand*1.53+lateral*.24:hand*.82+lateral*.18;
    const forward=first?1.26:.43,top=first?(p.goalie&&p.butterfly?2.28:3.39):(p.goalie&&p.butterfly?1.78:2.76);
    const raised=clamp((b.y-1.4)/3.25,0,1);
    handle.set(p.x+forward*Math.cos(az)-side*Math.sin(az),top-raised*.65,
               p.z+forward*Math.sin(az)+side*Math.cos(az));
    shaft.position.lerpVectors(heel,handle,.5);
    axis.subVectors(handle,heel);
    shaft.scale.y=Math.max(.08,axis.length());
    shaft.quaternion.setFromUnitVectors(UP,axis.normalize());const flex=p.stickFlex||0,prev=shaft.userData.flex||0;if(Math.abs(flex-prev)>.015||(!flex&&prev)){const a=shaft.geometry.attributes.position,base=shaft.userData.base;for(let i=0;i<a.count;i++){const y=base[i*3+1];a.setX(i,base[i*3]+Math.sin((y+.5)*Math.PI)*flex*1.8);}a.needsUpdate=true;shaft.userData.flex=flex;}
    paddle.visible=!!p.goalie;
  }
  render(dt){
    const g=this.game;if(this.rosterVersion!==g.rosterVersion)this.rebuildPlayers();this.visualTime+=dt;if(this.snow){const a=this.snow.geometry.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i)-dt*3.8;a.setY(i,y<0?55:y);a.setX(i,((a.getX(i)+85+dt*.8)%170)-85);}a.needsUpdate=true;}if(this.iceMaterial)this.iceMaterial.roughness=.10;const inMenu=g.mode==='menu';
    let cx=0,cz=0;const aspect=this.camera.aspect;
    if(!inMenu&&aspect<1){cx=clamp(g.puck.x*.83,-33,33);cz=clamp(g.puck.z*.2,-4,4);}
    else if(!inMenu&&this.cameraMode==='follow'){cx=clamp(g.puck.x*.65,-26,26);cz=g.puck.z*.23;}
    let height=aspect<1?86:92,depth=aspect<1?93:96;
    if(aspect>1&&aspect<1.5){height=112;depth=117;}
    if(!inMenu&&this.cameraMode==='follow'&&aspect>1){height=69;depth=75;}
    if(inMenu){cx=5;cz=0;height=88;depth=98;}
    const desired=new THREE.Vector3(cx, height, depth+cz);
    if(g.settings.playerMode!=='goalie'||inMenu||g.mode==='intro'){this.camera.position.lerp(desired,1-Math.exp(-dt*2.7));this.target.lerp(new THREE.Vector3(cx,0,cz-1),1-Math.exp(-dt*3));}
    if(g.settings.playerMode==='goalie'&&!inMenu&&g.mode!=='intro'){
      const high=this.cameraMode==='follow';const p=g.players[5];this.camera.position.lerp(new THREE.Vector3(high?-93:-81,high?40:31,p.z*.22),1-Math.exp(-dt*5));this.target.lerp(new THREE.Vector3(-18,0,p.z*.12),1-Math.exp(-dt*5));
    }
    if(this.cinematic){
      const t=this.cinematic.time;const phase=Math.min(3,Math.floor(t/4.5)),u=clamp((t-phase*4.5)/4.5,0,1),e=u*u*(3-2*u);
      const shots=[{a:[-45,5,21],b:[-12,3,13],at:[0,2,0]},{a:[-57,3,12],b:[-44,7,14],at:[-49,2,0]},{a:[30,10,-22],b:[8,5,-12],at:[5,2,0]},{a:[-25,48,64],b:[0,100,105],at:[0,0,0]}];
      const pack=teamPack(g.settings.club);const shot=structuredClone(shots[phase]);shot.a[2]+=(pack.seed%4-1.5)*3;shot.b[1]+=Math.floor(pack.seed/4)*2;this.camera.position.fromArray(shot.a).lerp(new THREE.Vector3(...shot.b),e);this.target.set(...shot.at);
    }
    const first=!g.onBench&&this.cameraMode==='first'&&!inMenu&&!this.cinematic&&g.mode!=='intro'&&g.mode!=='replay'&&!g.zamboni;
    const controlled=g.players[g.selected];
    const chase=this.cameraMode==='chase'&&!inMenu&&!this.cinematic&&g.mode!=='replay';const overhead=this.cameraMode==='overhead'&&!inMenu&&!this.cinematic;const fov=first?(this.userFov||92):chase?70:overhead?52:39;if(this.camera.fov!==fov){this.camera.fov=fov;this.camera.updateProjectionMatrix();}
    if(first&&controlled){const yaw=this.yaw,pitch=clamp(this.pitch+(this.tilt||0),-1.4,1),eye=controlled.goalie?(controlled.butterfly?2.7:3.76):3.74;const px=controlled.x+Math.cos(yaw)*.22,pz=controlled.z+Math.sin(yaw)*.22;this.camera.position.set(px,eye,pz);this.target.set(px+Math.cos(yaw)*Math.cos(pitch)*20,eye+Math.sin(pitch)*20,pz+Math.sin(yaw)*Math.cos(pitch)*20);}
    if(chase&&controlled){const yaw=this.yaw;this.camera.position.set(controlled.x-Math.cos(yaw)*12,9.2-(this.tilt||0)*10,controlled.z-Math.sin(yaw)*12);this.target.set(controlled.x+Math.cos(yaw)*6,1,controlled.z+Math.sin(yaw)*6);}
    if(overhead){this.camera.position.set(0,Math.max(78,132/Math.max(.8,aspect)),.01);this.target.set(0,0,0);}
    if(g.mode==='replay'){const k=g.puck,a=this.replayOrbit||0;this.camera.position.set(k.x+Math.sin(a)*28,this.replayHeight||17,k.z+Math.cos(a)*28);this.target.set(k.x,k.y,k.z);}
    if(g.onBench&&!g.settings.manager&&!inMenu&&g.mode!=='replay'&&!this.cinematic){
      const k=g.puck;
      if(!g.benchWide){
        this.camera.position.set(-8.65,4.05,-29.45);
        this.target.set(k.x,1,k.z);
      }else{this.camera.position.set(-10,16,-46);this.target.set(k.x*.6,0,k.z*.5);}
      this.camera.fov=g.benchWide?58:80;this.camera.updateProjectionMatrix();
    }
    this.officials.tick(dt,g);if(g.settings.manager&&g.managerReview?.phase!=='offer'&&g.managerReview){this.camera.position.lerp(new THREE.Vector3(0,17,24),1-Math.exp(-dt*4));this.target.lerp(new THREE.Vector3(0,1.5,0),1-Math.exp(-dt*4));}this.camera.lookAt(this.target);this.camera.updateMatrixWorld();updateViewmodel(this,first,controlled);
    for(let i=0;i<g.players.length;i++){
      const p=g.players[i],v=this.players[i];if(!v)continue;v.stick.visible=!(p.blade&&!inMenu&&!this.cinematic);this.drawBladeRig(p,v.rig,!!p.blade&&!inMenu&&!this.cinematic&&(g.settings.manager||i!==g.selected||g.mode==='replay'));v.group.visible=p.active!==false&&!(first&&i===g.selected);if(!v.group.visible)continue;v.group.position.set(p.x,0,p.z);v.group.rotation.y=-Math.atan2(p.fz,p.fx);
      const speed=Math.hypot(p.vx,p.vz),stride=Math.sin(p.skate*1.6)*Math.min(speed*.022,.4);
      v.legs[0].rotation.z=stride;v.legs[1].rotation.z=-stride;v.legs[0].rotation.x=stride*.35;v.legs[1].rotation.x=stride*.35;
      const target=p.stun>0?1.2:0;v.torso.rotation.x+=(target-v.torso.rotation.x)*Math.min(1,dt*12);v.torso.position.y=p.stun>0?-.45:p.goalie&&p.butterfly?-.64:Math.sin(p.skate*3.2)*Math.min(speed*.0025,.08);
      v.torso.rotation.z=p.goalie?(p.butterfly?-.095:p.action>0?-.22:0):-Math.min(speed*.005,.12);v.stick.rotation.y=p.action>0?Math.sin(p.action*18)*.45:0;if(p.goalie){v.legs[0].rotation.x=p.butterfly?-.65:0;v.legs[1].rotation.x=p.butterfly?.65:0;v.torso.rotation.x=p.slide>0?Math.sign(p.vz)*.22:0;}animateAthlete(v,p,speed,stride,i===g.selected,g);
    }
    this.puckMesh.position.set(g.puck.x,g.puck.y,g.puck.z);this.puckDot.position.set(g.puck.x,g.puck.y+.16,g.puck.z);this.puckDot.scale.setScalar(first?.43:1);this.puckDot.material.color.set(g.puck.owner===g.selected?0xc8ff4f:0xffe94b);
    this.drawBladeRig(controlled,this.manualRig,!g.settings.manager&&!inMenu&&!this.cinematic&&g.mode!=='replay'&&!g.zamboni,first);
    const selected=g.players[g.selected];this.selection.visible=!g.onBench&&!inMenu&&g.mode!=='intro'&&!first;this.pointer.visible=this.selection.visible;
    if(selected){this.selection.position.set(selected.x,.04,selected.z);this.selection.material.color.set(g.puck.owner===selected.id?0xcefa54:0x31cced);this.pointer.position.set(selected.x,6+Math.sin(this.visualTime*4)*.15,selected.z);this.pointer.quaternion.copy(this.camera.quaternion);}
    this.aim.visible=false;
    if(this.aim.visible){const a=this.aimGeom.attributes.position;a.setXYZ(0,g.puck.x,.35,g.puck.z);a.setXYZ(1,51.5,.35,g.aimZ??0);a.needsUpdate=true;this.aim.computeLineDistances();}
    const trailActive=g.mode==='play'&&g.puck.owner===null&&Math.hypot(g.puck.vx,g.puck.vz)>18;
    this.trail.material.color.set(0xffd652);this.trail.material.opacity=.78;this.trail.visible=trailActive;if(trailActive){this.trailHistory.unshift([g.puck.x,g.puck.y+.04,g.puck.z]);this.trailHistory.length=Math.min(12,this.trailHistory.length);for(let i=0;i<24;i++){const v=this.trailHistory[Math.min(i,this.trailHistory.length-1)];this.trailPositions.set(v,i*3);}this.trailGeom.attributes.position.needsUpdate=true;}else this.trailHistory=[];
    this.flash=Math.max(0,this.flash-dt);this.goalLight.intensity=this.flash>0?(Math.sin(this.visualTime*(this.celebration==='ice-storm'?7:12))+1)*12:0;
    for(const s of this.sparks){s.mesh.position.y-=dt*s.fall;s.mesh.position.x+=Math.sin(this.visualTime+s.spin)*dt*2;s.mesh.rotation.x+=dt*s.spin;s.mesh.rotation.z+=dt*2;s.mesh.visible=s.mesh.position.y>.2&&this.flash>0;}
    this.trainingMarker.visible=false;
    const drill=g.drill;
    if(drill?.type==='skating'&&g.gates?.[drill.gate]){const [x,z]=g.gates[drill.gate];this.trainingMarker.position.set(x,.08,z);this.trainingMarker.visible=true;}
    else if(drill?.type==='shooting'){this.trainingMarker.position.set(51.5,.08,g.target?.z??0);this.trainingMarker.visible=true;}
    else if(g.training&&g.settings.playerMode==='goalie'&&g.mode==='play'&&g.puck.vx<-.1){const t=(-49-g.puck.x)/g.puck.vx;if(t>0&&t<2){this.trainingMarker.position.set(-49,.08,clamp(g.puck.z+g.puck.vz*t,-12,12));this.trainingMarker.visible=true;}}
    if(this.reaction>0){this.reaction-=dt;this.goalLight.position.set(g.puck.x,8,g.puck.z);this.goalLight.color.set(0x68cfff);this.goalLight.intensity+=this.reaction*26;}
    mascotTick(this,g);this.decor.render(dt);score(this);animateCrowd(this);if(this.quality!=='performance'&&(first||Math.floor(this.visualTime*30)%2===0))drawReflection(this);this.renderer.render(this.scene,this.camera);
  }
}




