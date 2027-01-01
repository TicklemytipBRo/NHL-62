import * as T from './vendor/three.module.js';
export const species=['Lynx','Polar bear','Fox','Moose','Owl','Dragon'];
const globe=new T.SphereGeometry(1,16,12),cone=new T.ConeGeometry(1,1,12);
export function mascotModel(cfg,team){
 const root=new T.Group(),arms=[],mats=new Map();
 const fur=cfg.fur,jersey=cfg.outfit==='Away'?'#fcf9f3':cfg.outfit==='Alternate'?team.accent:team.color;
 function shape(parent,color,x,y,z,a,b,c,geo=globe){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.77}));
  const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);m.scale.set(a,b,c);parent.add(m);return m;
 }
 const face=new T.Group();root.add(face);face.position.y=3.72;
 const ink='#121b2a',cream='#ffefd5',antler='#be8958',owl=cfg.species==='Owl',bear=cfg.species==='Polar bear';
 shape(root,jersey,0,2.04,0,.95,1.05,.74);
 shape(root,team.dark,0,1.49,0,.93,.32,.70);
 shape(root,team.accent,0,1.62,0,.94,.14,.74);
 shape(root,team.dark,0,2.18,.70,.45,.45,.095);
 shape(root,team.accent,0,2.18,.79,.29,.29,.05);
 shape(face,fur,0,0,0,1.18,1.06,.98);
 for(const s of [-1,1]){
  const arm=new T.Group();arms.push(arm);arm.position.set(s*.8,2.54,0);root.add(arm);
  shape(arm,jersey,0,-.44,0,.34,.64,.36);
  shape(arm,team.accent,0,-.82,0,.34,.12,.35);
  shape(arm,fur,0,-1.13,0,.39,.39,.4);
  shape(root,fur,s*.43,.88,0,.39,.66,.4);
  shape(root,team.dark,s*.46,.29,.12,.53,.32,.68);
  shape(face,cream,s*.43,.08,.77,owl?.58:.38,owl?.56:.46,.23);
  shape(face,ink,s*.425,.08,.98,.17,.23,.09);
  shape(face,'white',s*.39,.17,1.06,.056,.067,.04);
  if(cfg.species==='Moose'){
   shape(face,antler,s*1.17,.87,0,.72,.20,.17).rotation.z=s*.5;
   for(let j=0;j<3;j++)shape(face,antler,s*(1+j*.34),1.14+j*.13,0,.12,.37,.12);
  }else{
   const horn=cfg.species==='Dragon';
   shape(face,horn?cream:fur,s*.79,.86,0,.38,bear?.40:1.03,.36,bear?globe:cone).rotation.z=-s*.32;
   if(!horn)shape(face,'#e59386',s*.8,.86,.18,.21,bear?.25:.63,.19,bear?globe:cone).rotation.z=-s*.32;
  }
  if(cfg.species==='Lynx'||cfg.species==='Fox')
   shape(face,cream,s*.89,-.29,.45,.39,.67,.38,cone).rotation.z=-s*2;
 }
 shape(face,owl?'#ffab32':cream,0,-.36,.93,owl?.24:.59,.35,cfg.species==='Moose'?.69:.35);
 if(!owl)shape(face,ink,0,-.21,cfg.species==='Moose'?1.54:1.23,.26,.16,.16);
 shape(face,ink,0,-.53,owl?1.24:1.19,.18,.055,.05);
 if(cfg.species==='Dragon')for(let i=0;i<4;i++)shape(face,team.accent,0,.94-i*.13,-i*.27,.24,.59,.27,cone);
 function pose(t,party){
  const wave=cfg.mood==='Hype'?7:cfg.mood==='Chill'?2.5:4.4;
  face.rotation.z=.13*Math.sin(t*wave*.55);face.rotation.y=Math.sin(t*.85)*.29;
  arms.forEach((arm,i)=>arm.rotation.z=(i?1:-1)*((party||i?2.32:.38)+.5*Math.sin(t*wave+i)));
  root.rotation.z=Math.sin(t*wave)*.075;root.position.y=(party?.59:.11)*Math.abs(Math.sin(t*wave));
 }
 return {root,pose,dispose(){root.removeFromParent();mats.forEach(m=>m.dispose());}};
}
export function mascotTick(v,g){
 const team=g.settings.club;
 if(!team?.enabled||!team.mascot){if(v.mascot)v.mascot.root.visible=false;return;}
 const key=JSON.stringify([team.mascot,team.color,team.dark,team.accent]);
 if(key!==v.mascotKey){
  v.mascot?.dispose();v.mascot=mascotModel(team.mascot,team);v.mascotKey=key;v.scene.add(v.mascot.root);
 }
 const m=v.mascot,party=!!v.cinematic||g.mode==='intermission'||((g.mode==='goal'||g.mode==='replay')&&g.lastGoal?.team===0);
 m.root.visible=!g.zamboni;m.pose(v.visualTime,party);
 m.root.position.x=party?6:5;m.root.position.z=party?-24:-30.6;
 if(v.cinematic&&v.cinematic.time<4.5){
  m.root.position.x=-3;m.root.position.z=-4;
  m.root.rotation.y=-1.2;
 }
 m.root.position.y+=party?0:1.5;
 if(!v.cinematic||v.cinematic.time>=4.5)m.root.rotation.y=Math.sin(v.visualTime*(party?3:.8))*.64;m.root.scale.setScalar(1.35);
}
