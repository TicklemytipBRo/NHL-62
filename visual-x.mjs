import * as THREE from './vendor/three.module.js';
const UP=new THREE.Vector3(0,1,0);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const colors=[0xd2aa8d,0xb98263,0xe3b999,0x805342,0x9b644d,0xe8c6ab,0xc68f68];
const ink=0x17283c;
function surface(rings,n=24){
 const positions=[],indices=[];
 for(const [y,rx,rz,cx=0] of rings)for(let i=0;i<n;i++){const t=i/n*Math.PI*2;positions.push(cx+rx*Math.cos(t),y,rz*Math.sin(t));}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;indices.push(a,c,b,b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
const torsoGeometry=surface([[1.46,.01,.01],[1.50,.40,.61],[1.64,.48,.65],[1.90,.43,.62],[2.35,.56,.75],[2.78,.60,.93],[3.02,.48,.91],[3.18,.33,.64],[3.25,.17,.26],[3.27,.01,.01]]);
function textPlane(label,fg,w=256,h=96,opts={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d');if(opts.bg){cx.fillStyle=opts.bg;cx.fillRect(0,0,w,h);}
 cx.fillStyle=fg;cx.textAlign='center';cx.textBaseline='middle';cx.font='900 '+(opts.size||Math.floor(h*.67))+'px Arial';cx.fillText(String(label).slice(0,20),w/2,h/2,w*.94);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshBasicMaterial({map:tex,transparent:!opts.bg,side:THREE.DoubleSide,depthWrite:!!opts.bg});return{tex,m};
}
function attachLabel(group,label,fg,pos,scale,rot,disposable,opts){
 const {tex,m}=textPlane(label,fg,256,96,opts);const g=new THREE.PlaneGeometry(...scale),mesh=new THREE.Mesh(g,m);mesh.position.set(...pos);mesh.rotation.y=rot;group.add(mesh);disposable.push(tex,m,g);return mesh;
}
export function buildAthlete(view,p,team){
 const group=new THREE.Group(),torso=new THREE.Group(),disposable=[];group.add(torso);group.scale.setScalar(clamp((p.height||188)/188,.91,1.1));
 const jersey=p.team===0?team.color:'#e8eef5',trim=p.team===0?team.dark:team.color,accent=team.accent||'#ffffff',helmet=p.custom?p.helmet:p.team===0?(team.helmet||team.dark):team.color;
 const skin=colors[Math.abs(Number(p.nhlId)||p.id)%colors.length],gear=team.gloves||helmet,pants=team.pants||0x101c2b;
 const add=(par,geo,color,scale,pos,extra)=>{const m=view.mesh(geo,color,scale,pos,extra);m.castShadow=true;par.add(m);return m;};
 const ell=(par,c,scale,pos,e)=>add(par,view.sphereGeometry,c,scale,pos,e);
 const box=(par,c,scale,pos,e)=>add(par,view.boxGeometry,c,scale,pos,e);
 const rod=(par,a,b,r,c)=>view.rod(a,b,r,c,par);
 const cloth={roughness:.88,metalness:0};const plastic={roughness:.26,metalness:.12};
 const body=new THREE.Mesh(torsoGeometry,view.material(jersey,cloth));body.castShadow=true;torso.add(body);
 ell(torso,pants,[.51,.38,.78],[-.035,1.34,0],cloth);
 for(const s of [-1,1]){
  ell(torso,jersey,[.53,.35,.48],[0,2.94,s*.68],cloth);
  ell(torso,trim,team.jersey==='shoulder'?[.53,.26,.53]:[.40,.17,.44],[-.03,3.03,s*.67],cloth);
 }
 ell(torso,trim,[.48,.14,.66],[0,1.62,0],cloth);
 ell(torso,accent,[.485,team.jersey==='hoops'?.15:.042,.665],[0,1.73,0],cloth);
 if(team.jersey==='classic')ell(torso,accent,[.52,.062,.72],[0,2.13,0],cloth);
 if(team.jersey==='chevron'){const band=ell(torso,accent,[.52,.045,.72],[0,2.14,0],cloth);band.rotation.x=.25;}
 if(team.jersey==='pinstripe')for(let i=-2;i<=2;i++)box(torso,accent,[.025,.95,.025],[.57,2.50,i*.22],cloth);
 ell(torso,trim,[.25,.12,.30],[.02,3.23,0],cloth);
 ell(torso,skin,[.17,.27,.17],[.03,3.38,0],cloth);
 // Helmet, true facial geometry, ears, jaw, eyes and mouth.
 ell(torso,skin,[.44,.53,.39],[.18,3.67,0],{roughness:.75});
 ell(torso,skin,[.35,.25,.33],[.31,3.40,0],{roughness:.77});
 for(const s of [-1,1]){
  ell(torso,skin,[.095,.15,.09],[.13,3.65,s*.39]);
  ell(torso,0xe9e8e3,[.035,.047,.083],[.572,3.77,s*.145]);
  ell(torso,0x273944,[.042,.028,.027],[.596,3.77,s*.145]);
  const brow=ell(torso,0x47302b,[.055,.035,.10],[.563,3.84,s*.15]);brow.rotation.x=s*.14;
 }
 ell(torso,skin,[.14,.12,.077],[.635,3.64,0]);ell(torso,0x854f40,[.026,.025,.105],[.572,3.46,0]);
 ell(torso,helmet,[.57,.47,.49],[-.035,3.99,0],plastic);
 ell(torso,helmet,[.45,.25,.51],[-.19,3.73,0],plastic);
 for(const s of [-1,1]){
  ell(torso,helmet,[.24,.24,.08],[.07,3.64,s*.445],plastic);
  rod(torso,[.05,3.7,s*.43],[.40,3.36,s*.26],.035,ink);
  for(let i=0;i<3;i++)box(torso,ink,[.13,.035,.07],[-.22+i*.14,4.33,s*.20],{roughness:.5});
 }
 rod(torso,[.4,3.36,-.25],[.4,3.36,.25],.032,ink);
 if(!p.goalie){const visor=ell(torso,team.visorTint||0xb8e2f5,[.10,.20,.45],[.53,3.79,0],{transparent:true,opacity:.22,roughness:.07,metalness:.15,depthWrite:false});visor.castShadow=false;}
 else{
  ell(torso,p.team===0?team.color:0xf1f7fb,[.47,.51,.45],[.32,3.67,0],plastic);
  for(let y=3.38;y<=4.02;y+=.16)rod(torso,[.70,y,-.29],[.70,y,.29],.026,0xc9dce3);
  for(let z=-.29;z<=.3;z+=.145)rod(torso,[.70,3.38,z],[.70,4.02,z],.026,0xc9dce3);
  ell(torso,ink,[.048,.058,.22],[.72,3.84,0]);
 }
 // Shoulder/elbow/wrist and hip/knee/ankle joints.
 const legs=[],arms=[];
 for(const s of [-1,1]){
  const leg=new THREE.Group();leg.position.set(0,1.30,s*.43);torso.add(leg);legs.push(leg);
  ell(leg,pants,[.35,.38,.30],[.01,-.14,0],cloth);
  const shin=new THREE.Group();shin.position.set(.12,-.61,0);leg.add(shin);
  ell(shin,team.socks||jersey,[.30,.48,.29],[.06,-.02,0],cloth);
  ell(shin,trim,[.303,.10,.30],[.06,-.19,0],cloth);
  ell(shin,accent,[.31,.045,.31],[.06,-.28,0],cloth);
  ell(shin,0x151f2a,[.53,.21,.29],[.18,-.47,0],plastic);
  box(shin,0x314251,[.54,.16,.35],[.01,-.42,0],plastic);
  for(let j=0;j<4;j++)box(shin,0xd6e7ee,[.035,.015,.25],[.14+j*.095,-.29,0]);
  box(shin,0xa1b2b8,[.94,.09,.10],[.14,-.69,0],{metalness:.85,roughness:.19});
  box(shin,0xf1f7fb,[.48,.10,.17],[.03,-.58,0],plastic);
  leg.userData.shin=shin;
  const arm=new THREE.Group();arm.position.set(.07,2.93,s*.83);torso.add(arm);arms.push(arm);
  ell(arm,jersey,[.31,.44,.34],[.05,-.29,0],cloth);
  ell(arm,trim,[.30,.18,.31],[.12,-.51,0],cloth);
  const fore=new THREE.Group();fore.position.set(.15,-.59,0);fore.rotation.z=.64;arm.add(fore);arm.userData.fore=fore;
  ell(fore,jersey,[.28,.39,.29],[.0,-.25,0],cloth);
  ell(fore,accent,[.29,.075,.30],[0,-.30,0],cloth);
  ell(fore,gear,[.36,.32,.34],[.04,-.58,0],plastic);
  for(let j=0;j<3;j++)ell(fore,trim,[.15,.15,.08],[.24,-.65,-.16+j*.15],plastic);
  ell(fore,gear,[.18,.19,.17],[-.15,-.59,s*.23],plastic);
  if(p.goalie){
   const pad=new THREE.Group();group.add(pad);leg.userData.pad=pad;
   const shell=p.pads||team.pads||0xeaf2fa;
   box(pad,shell,[.49,1.66,.92],[0,0,0],plastic);
   box(pad,shell,[.64,.30,.94],[.06,-.69,0],plastic);
   for(const z of [-.39,.39])box(pad,trim,[.075,1.61,.11],[.26,0,z],plastic);
   for(let j=0;j<3;j++)box(pad,accent,[.08,.064,.68],[.265,.53-j*.135,0],plastic);
   box(pad,gear,[.07,.19,.70],[.26,-.42,0],plastic);

  }
 }
 let gloveGear=null,blockerGear=null;
 const stick=new THREE.Group();torso.add(stick);const stickColor=p.custom?p.stick:(team.stick||0x151d28);
 rod(stick,[.18,2.48,.84],[2.28,.2,1.13],.075,stickColor);
 rod(stick,[.18,2.48,.84],[.60,2.024,.898],.085,accent);
 const blade=ell(stick,stickColor,[.64,.115,.12],[2.68,.16,1.13],{roughness:.35,metalness:.1});
 for(let i=0;i<6;i++){const tape=box(stick,team.tape||0xd4e0e6,[.065,.18,.22],[2.3+i*.145,.16,1.13]);tape.castShadow=false;}
 if(p.hand==='R')stick.scale.z=-1;
 if(p.goalie){
  blockerGear=new THREE.Group();gloveGear=new THREE.Group();torso.add(blockerGear,gloveGear);
  ell(blockerGear,team.pads||0xe4edf1,[.23,.50,.40],[0,0,0],plastic);
  box(blockerGear,trim,[.075,.46,.64],[.21,0,0],plastic);
  ell(gloveGear,team.pads||0xe4edf1,[.30,.38,.46],[0,0,0],plastic);
  for(let i=0;i<4;i++)rod(gloveGear,[.27,-.22,-.30+i*.15],[.23,.20,-.30+i*.15],.025,trim);
  rod(stick,[1.23,1.34,.985],[2.28,.2,1.13],.15,trim);
 }
 const fg=p.team===0?(team.numberColor||'#ffffff'):team.dark;
 attachLabel(torso,(p.lastName||p.name||'').toUpperCase(),fg,[-.56,2.94,0],[1.22,.32],-Math.PI/2,disposable,{size:54});
 attachLabel(torso,p.number,fg,[-.59,2.41,0],[1.04,.96],-Math.PI/2,disposable,{size:88});
 attachLabel(torso,p.number,fg,[.615,2.62,.47],[.30,.31],Math.PI/2,disposable,{size:82});
 if(team.logo){const tex=new THREE.TextureLoader().load(team.logo);tex.colorSpace=THREE.SRGBColorSpace;const logo=new THREE.Mesh(new THREE.PlaneGeometry(.92,.92),new THREE.MeshBasicMaterial({map:tex,transparent:true}));logo.rotation.y=Math.PI/2;logo.position.set(.63,2.64,0);torso.add(logo);disposable.push(tex,logo.material,logo.geometry);}else attachLabel(torso,team.short||'ICE',fg,[.617,2.7,-.04],[1.02,.42],Math.PI/2,disposable,{size:73});
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(1.4,32),new THREE.MeshBasicMaterial({color:0x123550,transparent:true,opacity:.12,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.023;group.add(shadow);disposable.push(shadow.geometry,shadow.material);
 view.skaterGroup.add(group);return{group,torso,legs,arms,stick,shadow,disposable,gloveGear,blockerGear};
}
export function animateAthlete(v,p,speed,stride,selected,game){
 if(!v.arms)return;
 if(p.goalie&&v.gloveGear){
  for(let i=0;i<2;i++){
   const sign=i?1:-1,leg=v.legs[i],pad=leg.userData.pad;
   const low=p.butterfly;
   leg.rotation.x=low?-sign*1.35:0;
   leg.rotation.z=low?-.52:0;
   leg.position.x=low?-.21:0;
   pad.position.set(.68,low?.51:.88,sign*(low?1.06:.53));
   pad.rotation.x=low?-sign*Math.PI/2:0;
  }
  const hand=p.shootingHand===-1?-1:1,g=p.glove||0,b=p.blocker||0,base=p.butterfly?1.62:1.92;
  v.gloveGear.position.set(.83+g*.35,base+g*.78,-hand*(1.04+g*.67));
  v.blockerGear.position.set(.80+b*.38,base-.04+b*.52,hand*(1+b*.65));
 }
 for(let i=0;i<2;i++){const sign=i?1:-1;const leg=v.legs[i],arm=v.arms[i];leg.userData.shin.rotation.z=.19+Math.max(0,-stride*sign)*.75;arm.rotation.x=sign*.17+stride*sign*.24;arm.rotation.z=.12+stride*sign*.24;arm.userData.fore.rotation.z=.57+Math.max(0,p.action)*.8;}
 if(selected&&game.lastInput?.mouseStick){v.stick.rotation.y=-game.lastInput.stickX*.65;v.stick.rotation.z=game.lastInput.stickReach*.07;}
 else v.stick.rotation.z=0;
}
export function buildViewmodel(view){
 view.scene.add(view.camera);
 return null;
}
export function updateViewmodel(){}
export function buildCrowd(view){
 const random=(i)=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v);};
 const people=[],bounds=[];
 for(let row=0;row<9;row++){
  const inner=33+row*4.7,y=1.5+row*2.1,ex=64+row*4.7;
  for(let side of [-1,1]){
   view.scene.add(view.box(row%2?0x20394c:0x152738,[132+row*7,2.05,4.7],[0,y,side*inner]));
   if(side===1&&row<3){const e=(59+row*10)/2;view.scene.add(view.box(0x122339,[4.7,2.05,e+9],[side*ex,y,(9-e)/2]));view.scene.add(view.box(0x122339,[4.7,2.05,e-24],[side*ex,y,(24+e)/2]));}
   else view.scene.add(view.box(row%2?0x20394c:0x152738,[4.7,2.05,59+row*10],[side*ex,y,0]));
   for(let x=-60-row*3;x<=60+row*3;x+=2.5){if(row===0&&Math.abs(x)<52||Math.abs(x%27)<1.6)continue;people.push({x:x+(row%2)*1.1,y:y+1.69,z:side*inner,rot:side===1?Math.PI:0,row});}
   for(let z=-28-row*3;z<=28+row*3;z+=2.5){if(side===1&&row<3&&z>8&&z<25||Math.abs(z%25)<1.25)continue;people.push({x:side*ex,y:y+1.69,z,rot:side===1?-Math.PI/2:Math.PI/2,row});}
  }
 }
 const meshes={body:new THREE.InstancedMesh(view.sphereGeometry,view.material(0xffffff,{roughness:.9}),people.length),head:new THREE.InstancedMesh(view.sphereGeometry,view.material(0xffffff),people.length),hair:new THREE.InstancedMesh(view.sphereGeometry,view.material(0xffffff),people.length),leg:new THREE.InstancedMesh(view.sphereGeometry,view.material(0xffffff),people.length*2),arm:new THREE.InstancedMesh(view.sphereGeometry,view.material(0xffffff),people.length*2),seat:new THREE.InstancedMesh(view.boxGeometry,view.material(0x263d54),people.length)};
 view.seats=meshes.seat;meshes.seat.material=meshes.seat.material.clone();
 const palette=[0xd56836,0x234f76,0x29394c,0xe8edf3,0x427a91,0x768ba3,0x151d27,0xb44040,0x9e3d76,0x4f8558];
 const dummy=new THREE.Object3D(),q=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0);
 const place=(mesh,i,p,offset,scale,rot=0,color)=>{const off=new THREE.Vector3(...offset);q.setFromAxisAngle(axis,p.rot);off.applyQuaternion(q);dummy.position.set(p.x+off.x,p.y+off.y,p.z+off.z);dummy.rotation.set(0,p.rot,rot);dummy.scale.set(...scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(color!=null)mesh.setColorAt(i,new THREE.Color(color));};
 const signs=[],foam=[],towels=[];const slogans=['MAKE SOME NOISE','GO FOR THE CUP','LET’S GO!','ICE DYNASTY','THE NEXT SHIFT','WE BELIEVE','HOME ICE','SHOOT!'];
 const signTextures=slogans.map((s,i)=>textPlane(s,i%2?'#ffffff':'#172943',256,96,{bg:i%2?'#255578':'#f0c94c',size:43}));
 const signGeo=new THREE.PlaneGeometry(2.45,.94),handShape=new THREE.Shape();handShape.moveTo(-.28,0);handShape.lineTo(-.43,.46);handShape.lineTo(-.32,.77);handShape.lineTo(-.19,.77);handShape.lineTo(-.19,1.56);handShape.quadraticCurveTo(-.19,1.72,0,1.72);handShape.quadraticCurveTo(.19,1.72,.19,1.56);handShape.lineTo(.19,.79);handShape.lineTo(.39,.63);handShape.lineTo(.39,.22);handShape.lineTo(.27,0);handShape.closePath();
 const handGeo=new THREE.ExtrudeGeometry(handShape,{depth:.12,bevelEnabled:true,bevelSize:.025,bevelThickness:.03,bevelSegments:1,steps:1});const handMats=[view.material(0xf0c94c),view.material(0xe55434),view.material(0x5ed6ed)];
 people.forEach((p,i)=>{const shirt=palette[Math.floor(random(i*4)*palette.length)],skin=colors[Math.floor(random(i*4+1)*colors.length)],hair=[0x2c211b,0x4c3932,0x6c5740,0xae895b,0x151c26][Math.floor(random(i*4+2)*5)];
  place(meshes.seat,i,p,[0,-.5,-.46],[1.29,1.25,.18]);place(meshes.body,i,p,[0,.30,0],[.60,.73,.38],0,shirt);place(meshes.head,i,p,[0,1.20,.03],[.34,.38,.31],0,skin);place(meshes.hair,i,p,[0,1.37,-.045],[.35,.25,.32],0,hair);
  for(let s of [-1,1]){let j=i*2+(s>0?1:0);place(meshes.leg,j,p,[s*.28,-.37,.28],[.27,.32,.62],0,0x243345);place(meshes.arm,j,p,[s*.50,.22,.13],[.19,.40,.22],s*.19,shirt);}
  if(i%43===0&&p.row>0){let o=new THREE.Mesh(signGeo,signTextures[i%signTextures.length].m);o.position.set(p.x,p.y+2.15,p.z);o.rotation.y=p.rot;view.scene.add(o);signs.push({o,p,phase:random(i)*6});}
  if(i%67===0&&p.row>0){const o=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.7),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));o.position.set(p.x,p.y+1.75,p.z);o.rotation.y=p.rot;view.scene.add(o);towels.push({o,p,phase:random(i)*6});}
  if(i%29===0&&p.row>0){let o=new THREE.Mesh(handGeo,handMats[i%3]);o.position.set(p.x+.55,p.y+1.03,p.z);o.rotation.y=p.rot;view.scene.add(o);foam.push({o,p,phase:random(i)*6});}
 });
 Object.values(meshes).forEach(m=>{m.instanceMatrix.needsUpdate=true;view.scene.add(m);});
 view.crowdFans={signs,foam,towels,count:people.length,meshes};
}
export function animateCrowd(view){
 if(!view.crowdFans)return;const t=view.visualTime,g=view.game,blowout=g.period>=3&&Math.abs(g.score[0]-g.score[1])>=5&&g.clock<g.settings.periodLength*.7,cheer=view.flash>0||view.reaction>0,amp=cheer?.28:blowout?.025:.075;const fans=view.crowdFans;if(fans.meshes){for(const [name,mesh] of Object.entries(fans.meshes)){const count=fans.count*(name==='arm'||name==='leg'?2:1);mesh.count=name==='seat'?count:Math.floor(count*(blowout?.72:1));}}
 for(const {o,p,phase} of view.crowdFans.signs){o.visible=!blowout||p.row<6;o.position.y=p.y+2.2+Math.sin(t*3+phase)*amp;o.rotation.z=Math.sin(t*2+phase)*amp;}
 for(const {o,p,phase} of view.crowdFans.towels||[]){const cheer=view.flash>0||view.reaction>0;o.position.y=p.y+1.65+(cheer?.5*Math.sin(t*7+phase):0);o.rotation.z=cheer?Math.sin(t*10+phase)*1.2:.13;}
 for(const {o,p,phase} of view.crowdFans.foam){o.visible=!blowout||p.row<6;o.rotation.z=Math.sin(t*3.2+phase)*((view.flash>0||view.reaction>0)?.5:.13);o.position.y=p.y+1.03+Math.sin(t*2.7+phase)*amp;}
}
export function setupReflection(view){
 view.mirrorCamera=new THREE.PerspectiveCamera();view.mirrorTarget=new THREE.WebGLRenderTarget(768,432,{depthBuffer:true});view.mirrorMatrix=new THREE.Matrix4();view.mirrorClip=new THREE.Plane(new THREE.Vector3(0,1,0),-.025);
 const mat=view.iceMaterial;mat.onBeforeCompile=(shader)=>{
  shader.uniforms.xMirror={value:view.mirrorTarget.texture};shader.uniforms.xMirrorMatrix={value:view.mirrorMatrix};shader.uniforms.xMirrorStrength={value:view.mirrorStrength};view.mirrorShader=shader;
  shader.vertexShader='uniform mat4 xMirrorMatrix; varying vec4 xMirrorUv;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nxMirrorUv=xMirrorMatrix * modelMatrix * vec4(transformed,1.0);');
  shader.fragmentShader='uniform sampler2D xMirror; uniform float xMirrorStrength; varying vec4 xMirrorUv;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','vec2 mirrorUV=xMirrorUv.xy/max(.0001,xMirrorUv.w); if(xMirrorUv.w>0.0 && all(greaterThanEqual(mirrorUV,vec2(0.0))) && all(lessThanEqual(mirrorUV,vec2(1.0)))) { vec3 reflectIce=texture2D(xMirror,mirrorUV).rgb; float fresnel=pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.0); outgoingLight=mix(outgoingLight,reflectIce,xMirrorStrength*(0.08+0.72*fresnel)); }\n#include <opaque_fragment>');
 };
 mat.needsUpdate=true;
}
export function drawReflection(view){
 if(view.quality==='performance'||!view.iceMesh||view.camera.position.y<.1)return;
 const c=view.camera,m=view.mirrorCamera,r=view.renderer,scene=view.scene;
 m.position.copy(c.position);m.position.y=-m.position.y;
 const target=view.target.clone();target.y=-target.y;m.up.set(0,-1,0);m.lookAt(target);m.fov=c.fov;m.aspect=c.aspect;m.near=c.near;m.far=c.far;m.updateProjectionMatrix();m.updateMatrixWorld();
 view.mirrorMatrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
 const old=r.clippingPlanes,shadow=r.shadowMap.autoUpdate,fp=view.fpModel?.root.visible;
 view.iceMesh.visible=false;if(view.fpModel)view.fpModel.root.visible=false;r.clippingPlanes=[view.mirrorClip];r.shadowMap.autoUpdate=false;
 r.setRenderTarget(view.mirrorTarget);r.clear();r.render(scene,m);r.setRenderTarget(null);r.clippingPlanes=old;r.shadowMap.autoUpdate=shadow;view.iceMesh.visible=true;if(view.fpModel)view.fpModel.root.visible=fp;
}


