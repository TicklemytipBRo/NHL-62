import {aiIntensity,attacking} from './team-ai.mjs?v=dread1';
// Team decisions are deliberately slower than the physics tick. A plan changes
// with the play, not on every frame. All puck movement still comes from contact.
import {ICE,clamp,bladeTarget} from './physics.mjs?v=dread1';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dirOf=t=>t===0?1:-1;
const unit=(x,z)=>{const m=Math.hypot(x,z)||1;return {x:x/m,z:z/m};};
const rink=(x,z)=>({x:clamp(x,-56.7,56.7),z:clamp(z,-25.9,25.9)});
const random=g=>clamp(g.random(),0,.999999);
const lerp=(a,b,t)=>a+(b-a)*t;
const speed=k=>Math.hypot(k.vx,k.vz);
const attackPart=(g,t)=>attacking(g,t)?'offence':'defence';
const manual=(g,p)=>p.id===g.selected&&!g.onBench&&!g.shootout?.watch||!!g.remoteInput&&p.id===g.remotePlayer;
const skaters=(g,t)=>g.players.filter(p=>p.team===t&&!p.goalie&&p.active!==false);
const noMercy=(g,t)=>['nomercy','pleasedont'].includes(g.settings.difficulty);
const dread=(g,t)=>g.settings.difficulty==='pleasedont'&&t===1;
const isHell=(g,t)=>['hell','nomercy','pleasedont'].includes(g.settings.difficulty);
const difficulty=(g,t)=>({rookie:.81,pro:1,allstar:1.13,hell:1.34,nomercy:2.05,pleasedont:t===1?3.2:2.05}[g.settings.difficulty]||1)*aiIntensity(g,t,attacking(g,t)?'offence':'defence');
// Estimate a reachable interception rather than blindly chasing the last puck position.
function interceptTime(p,k,top=20){let best=1.12;for(let t=.08;t<=1.13;t+=.08){const target=rink(k.x+k.vx*t,k.z+k.vz*t),px=p.x+p.vx*Math.min(t,.25),pz=p.z+p.vz*Math.min(t,.25);if(Math.hypot(target.x-px,target.z-pz)<top*t+2.5){best=t;break;}}return best;}
function laneScore(a,b,opponents){const length=dist(a,b),travel=clamp(length/38,.10,1.15);const predicted=opponents.map(q=>({...q,x:q.x+(q.vx||0)*travel*.48,z:q.z+(q.vz||0)*travel*.48}));return Math.min(clearance(a,b,opponents),clearance(a,b,predicted));}
function pick(g,options){
 const total=options.reduce((s,o)=>s+Math.max(0,o.weight),0);let r=random(g)*total;
 for(const o of options){r-=Math.max(0,o.weight);if(r<=0)return o;}
 return options.at(-1);
}
function clearance(a,b,opponents){
 const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz||1;
 let gap=10;
 for(const q of opponents){
  const t=clamp(((q.x-a.x)*dx+(q.z-a.z)*dz)/len,.10,.94);
  gap=Math.min(gap,Math.hypot(a.x+dx*t-q.x,a.z+dz*t-q.z));
 }
 return gap;
}
export function worldBlade(p,x,z,yaw,pitch=0){
 const dx=x-p.x,dz=z-p.z,forward=dx*p.fx+dz*p.fz,side=dz*p.fx-dx*p.fz;
 return bladeTarget(p,side/3.6,forward/3.6,0,pitch,yaw-Math.atan2(p.fz,p.fx)-Math.PI,true);
}
export function resetTactics(g){g.tactics=[null,null];for(const p of g.players){p.aiPlay=null;p.aiStroke=null;p.aiCatch=null;p.aiBlade=null;p.aiKind=null;p.aiSpeed=29;p.aiRole=null;p.aiReceive=false;}}
export function updateTactics(g,dt){
 if(g.training||g.drill)return;
 const k=g.puck;
 for(let team=0;team<2;team++){
  const d=dirOf(team),hell=isHell(g,team),mercy=noMercy(g,team),all=skaters(g,team),candidates=all.filter(p=>!manual(g,p)&&p.stun<.25);
  let state=g.tactics?.[team];if(!g.tactics)g.tactics=[null,null];
  if(!state)state=g.tactics[team]={time:0,styleTime:0,style:null,pursuer:null,lastKind:null};
  state.time-=dt;state.styleTime-=dt;
  if(state.styleTime<=0){
   const styles=['rush','cycle','counter','forecheck','protect','pinch'].filter(x=>x!==state.style);
   const differential=g.score[team]-g.score[1-team],late=g.period>=3&&g.clock<g.settings.periodLength*.45;
   const weights=styles.map(kind=>({kind,weight:late&&differential<0&&['rush','pinch','forecheck'].includes(kind)?3:late&&differential>0&&['protect','counter'].includes(kind)?4:1}));
   state.style=hell?(differential<0&&late?'pinch':differential>0&&late?'protect':k.lastTeam===team?(k.x*d>23?'cycle':'counter'):'forecheck'):pick(g,weights).kind;state.styleTime=mercy?.38+random(g)*.42:hell?1.1+random(g)*1.2:3.5+random(g)*4.5;
  }
  const lead=clamp(speed(k)*.017,.12,.60),target=rink(k.x+k.vx*lead,k.z+k.vz*lead);
  if(state.time<=0||state.pursuer!==null&&!candidates.some(p=>p.id===state.pursuer)){
   state.time=(dread(g,team)?.002+random(g)*.003:mercy?.004+random(g)*.008:hell?.028+random(g)*.030:.22+random(g)*.22)/aiIntensity(g,team,attacking(g,team)?'offence':'defence');
   // Retain the current forechecker briefly instead of swapping at every tick.
   const ranked=candidates.map(p=>({p,cost:(hell?interceptTime(p,k,mercy?37:20)*17+dist(p,target)*.20:dist(p,target))-(p.id===state.pursuer?(mercy?1.1:3.4):0)+(p.slot>=3&&k.x*d>9?4.5:0)-(p.ovr||80)*.025-(k.passTarget===p.id&&k.lastTeam===team?7:0)}));
   ranked.sort((a,b)=>a.cost-b.cost);
   const controlled=all.find(p=>manual(g,p));
   const userHasPlay=controlled&&dist(controlled,k)<3.7&&((Math.hypot(controlled.vx,controlled.vz)>2)||k.lastOwner===controlled.id);
   state.pursuer=userHasPlay?null:ranked[0]?.p.id??null;
   state.support=(hell?ranked.find(o=>o.p.id!==state.pursuer&&o.p.slot<3)||ranked.find(o=>o.p.id!==state.pursuer):ranked.find(o=>o.p.id!==state.pursuer))?.p.id??null;
  }
  if(hell&&team===1&&g.opponentRead){const r=g.opponentRead,bias=(r.right-r.left)/(2+r.right+r.left);state.readBias=bias;state.readStyle=r.pass>r.shot*1.5?'passing':r.rush>12?'rush':'shooting';if(!state.attack&&k.lastTeam===0){target.z=clamp(target.z+bias*(mercy?4.8:2),-24,24);}}state.target=target;
  state.attack=k.lastTeam===team||k.lastTeam==null&&k.vx*d>3;
 }
}
export function choosePlay(g,p,state){
 const k=g.puck,d=dirOf(p.team),enemy=g.players.filter(q=>q.active!==false&&q.team!==p.team),mates=skaters(g,p.team).filter(q=>q!==p);
 const hell=isHell(g,p.team),mercy=noMercy(g,p.team),x=k.x*d,side=Math.sign(k.z||((p.slot%2)?1:-1)),pressure=enemy.some(q=>!q.goalie&&dist(q,k)<5);
 const goalie=enemy.find(q=>q.goalie),openCorner=goalie&&Math.abs(goalie.z)>.5?-Math.sign(goalie.z):random(g)<.5?-1:1;
 const shotPoint={x:ICE.goalX*d,z:openCorner*(.9+random(g)*1.2)};
 const options=[{kind:'shot',...shotPoint,weight:x>15&&x<50&&Math.abs(k.z)<22?(x>28?(Math.abs(k.z)<15?32:7):5)*(clearance(k,shotPoint,enemy.filter(q=>!q.goalie))>.95?1:.42):0},
  {kind:'carry',x:k.x+d*(8+random(g)*8),z:clamp(k.z+(random(g)-.5)*12,-20,20),weight:x<30?(pressure?2:6):1.2},
  {kind:'cycle',x:k.x+d*(x>39?-6:7),z:-side*(10+random(g)*8),weight:x>50?12:x>14?3.8:1.2},
  {kind:'clear',x:k.x+d*18,z:side*21,weight:x<-27?(pressure?8:3):.13}];
 for(const q of mates){
  const length=dist(q,k),ahead=(q.x-k.x)*d;
  if(length<6||length>35||ahead<-16)continue;
  const lead=rink(q.x+q.vx*.22,q.z+q.vz*.22);
  // Don't intentionally lead a teammate already offside across the blue line.
  if(g.settings.difficulty!=='pleasedont'&&x<22&&lead.x*d>22)continue;
  const gap=clearance(k,lead,enemy);
  options.push({kind:'pass',...lead,to:q.id,weight:(ahead>0?3.0:1.7)*(gap>2?1.65:gap>.9?.7:.13)*(pressure?1.25:1)*(x>29&&Math.abs(k.z)<13?.58:1)});
 }
 for(const o of options){
  if(o.kind===state.lastKind)o.weight*=o.kind==='shot'?.72:.47;
  if(state.style==='rush'&&['shot','carry'].includes(o.kind))o.weight*=1.35;
  if(state.style==='cycle'&&['cycle','pass'].includes(o.kind))o.weight*=1.55;
  if(state.style==='counter'&&['pass','clear'].includes(o.kind))o.weight*=1.35;
  if(state.style==='forecheck'&&o.kind==='carry')o.weight*=1.25;
  if(state.style==='protect'&&['clear','cycle','pass'].includes(o.kind))o.weight*=1.6;if(state.style==='protect'&&o.kind==='carry')o.weight*=.6;
  if(state.style==='pinch'&&['shot','carry'].includes(o.kind))o.weight*=1.65;
  if(o.kind==='pass'&&Math.abs(k.z)>15&&Math.abs(o.z)<8)o.weight*=1.4;
 }
 if(hell){
  // Score multiple shooting lanes against projected defenders and the goalkeeper.
  const blockers=enemy.filter(q=>!q.goalie);
  const shotOptions=(mercy?[-2.38,-2.05,-1.5,-.8,0,.8,1.5,2.05,2.38]:[-2.38,-1.65,0,1.65,2.38]).map(z=>{const point={x:ICE.goalX*d,z},gap=laneScore(k,point,blockers);const travel=clamp(dist(k,point)/42,.06,.95),keeperZ=goalie?clamp(goalie.z+(goalie.vz||0)*Math.min(travel,.18),-3.3,3.3):0;const open=Math.abs(z-keeperZ);return {kind:'shot',...point,weight:x>19&&x<51&&Math.abs(k.z)<22?(x>33?30:10)*(Math.abs(k.z)<12?1.55:.55)*clamp(gap/2,.08,1.5)*(.65+open*.55):0};});
  options.splice(0,1,...shotOptions);
  for(const o of options){
   if(o.kind==='pass'){
    const gap=laneScore(k,o,blockers),q=mates.find(q=>q.id===o.to),space=q?Math.min(...blockers.map(b=>dist(q,b)),12):0;
    const dangerous=o.x*d>29&&Math.abs(o.z)<11;
    o.weight=(gap>.95?1:.10)*(1+space*.20)*(dangerous?(mercy?18:11):3.6)*(pressure?1.5:1)*(Math.abs(k.z-o.z)>9&&dangerous?1.55:1);
   }else if(o.kind==='carry'){
    // Choose the best open skating lane, keeping the blade in reach of the puck.
    const lanes=[-17,-8,0,8,17].map(z=>{const point=rink(k.x+d*9,z);return {...point,quality:laneScore(k,point,blockers)-Math.abs(z-k.z)*.04};}).sort((a,b)=>b.quality-a.quality);
    Object.assign(o,{x:lanes[0].x,z:lanes[0].z,weight:x<34?(pressure?2:7)*clamp(lanes[0].quality/2,.15,2):1.4});
   }else if(o.kind==='cycle')o.weight*=x>43?1.4:.72;
  }
  // Retain a little variation instead of making the opponent a predictable script.
  for(const o of options)o.weight*=mercy?.98+random(g)*.04:.88+random(g)*.24;
 }
 const choice=hell?(random(g)<(mercy?.98:.84)?options.reduce((best,o)=>o.weight>best.weight?o:best,options[0]):pick(g,options)):pick(g,options);const n=unit(choice.x-k.x,choice.z-k.z);
 // A wall-side puck must be approached from playable ice, not outside a board.
 if(Math.abs(k.z)>24&&Math.sign(k.z)*n.z<-.05){n.x=d;n.z*=.18;Object.assign(n,unit(n.x,n.z));}
 if(Math.abs(k.x)>54&&Math.sign(k.x)*n.x<-.05){n.x*=.12;n.z=k.z>0?-1:1;Object.assign(n,unit(n.x,n.z));}
 return {...choice,n,expires:g.elapsed+(mercy?.24+random(g)*.11:hell?.62+random(g)*.33:.7+random(g)*.65)};
}
function chase(g,p,dt,state,skill){
 const k=g.puck,d=dirOf(p.team),hell=isHell(g,p.team),mercy=noMercy(g,p.team),reach=dist(p,k),fast=speed(k);
 let stroke=p.aiStroke;
 if(stroke){
  stroke.time+=dt;
  const {n,anchor,kind}=stroke;const t=stroke.time;
  p.aiReceive=false;
  // Read the puck during the wind-up, then commit to a fixed swing path.
  // This makes a moving pass playable, but still allows an opponent to disrupt it.
  const aggression=aiIntensity(g,p.team,attacking(g,p.team)?'offence':'defence');const windup=(dread(g,p.team)?.012:mercy?.022:hell?.048:.085)/aggression;if(t<windup){anchor.x=k.x+k.vx*.042;anchor.z=k.z+k.vz*.042;}
  const duration=(kind==='carry'?.25:kind==='pass'||kind==='cycle'?.17:.12)*(mercy?.68:hell?.90:1);
  const start=kind==='carry'?.58:.91,end=kind==='carry'?.72:1.78;
  const progress=clamp((t-windup)/duration,0,1),at=lerp(-start,end,progress);
  const yaw=Math.atan2(n.z,n.x);
  g.move(p,0,0,dt,0);p.vx*=Math.exp(-dt*6);p.vz*=Math.exp(-dt*6);p.fx=n.x;p.fz=n.z;
  p.aiBlade=worldBlade(p,anchor.x+n.x*at,anchor.z+n.z*at,yaw+Math.PI/2,kind==='shot'?stroke.pitch:0);
  p.aiSpeed=(kind==='carry'?15:kind==='pass'||kind==='cycle'?25:34)*(dread(g,p.team)?2.25:mercy?1.70:hell?1.30:1)*aggression;
  if(t>windup+duration+.10||dist(p,k)>8){p.aiStroke=null;p.aiPlay=null;p.cooldown=Math.max(p.cooldown,(mercy?.025:hell?.09:.20)+random(g)*(mercy?.025:hell?.06:.14));}
  return;
 }
 if(!p.aiPlay||p.aiPlay.expires<g.elapsed||hell&&p.aiPlay.kind==='pass'&&reach<5&&laneScore(k,p.aiPlay,g.players.filter(q=>q.team!==p.team&&!q.goalie&&q.active!==false))<.55)p.aiPlay=choosePlay(g,p,state);
 const plan=p.aiPlay;
 const intended=unit(plan.x-k.x,plan.z-k.z),desired=plan.kind==='shot'?43:plan.kind==='carry'?19:27;
 const n=unit(intended.x*desired-k.vx*.50,intended.z*desired-k.vz*.50);
 if(Math.abs(k.z)>24&&Math.sign(k.z)*n.z<-.05){n.x=d;n.z*=.18;Object.assign(n,unit(n.x,n.z));}
 if(Math.abs(k.x)>54&&Math.sign(k.x)*n.x<-.05){n.x*=.12;n.z=k.z>0?-1:1;Object.assign(n,unit(n.x,n.z));}
 const lead=mercy?clamp(reach/37,.025,.48):hell?clamp(reach/29,.035,.48):clamp(reach/23,.035,.44);
 const intercept=rink(k.x+k.vx*lead,k.z+k.vz*lead);
 const behind=rink(intercept.x-n.x*2.65,intercept.z-n.z*2.65);
 const gap=dist(p,behind),yaw=Math.atan2(n.z,n.x);
 const side=(k.z-p.z)*n.x-(k.x-p.x)*n.z,front=(k.x-p.x)*n.x+(k.z-p.z)*n.z;
 g.move(p,behind.x-p.x,behind.z-p.z,dt,Math.min(18.3*skill,gap*3.8+.4));
 p.fx=n.x;p.fz=n.z;p.aiSpeed=(dread(g,p.team)?65:mercy?43:hell?23:18)*aiIntensity(g,p.team,attacking(g,p.team)?'offence':'defence');p.aiReceive=true;
 // First position the blade short of the puck, then perform a timed stroke.
 const preload=rink(k.x-n.x*.90,k.z-n.z*.90);
 p.aiBlade=worldBlade(p,preload.x,preload.z,yaw+Math.PI/2,0);
 if(k.y<.72&&reach<3.85&&front>.85&&front<3.75&&Math.abs(side)<1.5&&fast<(mercy?45:hell?34:28)&&p.cooldown<=0&&p.stun<.05){
  const anchor={x:k.x+k.vx*.075,z:k.z+k.vz*.075};
  p.aiStroke={time:0,anchor,n:{...n},kind:plan.kind,to:plan.to,pitch:plan.kind==='shot'?(random(g)<(mercy?.68:hell?.52:.34)?13:2):0};
  p.aiKind=plan.kind;state.lastKind=plan.kind;
 }else if(reach<3.8&&gap<.65&&fast<5&&p.cooldown<=0){
  // Recover an awkward angle (wall or scrum) with a short, honest poke.
  const toward=unit(k.x-p.x,k.z-p.z);
  p.aiStroke={time:0,anchor:{x:k.x,z:k.z},n:toward,kind:'carry',pitch:0};p.aiKind='recover';state.lastKind='carry';
 }
}
export function tacticalAI(g,p,dt){
 const state=g.tactics?.[p.team];if(!state)return false;
 const k=g.puck,d=dirOf(p.team),skill=difficulty(g,p.team),hell=isHell(g,p.team),mercy=noMercy(g,p.team);
 if(p.stun>.1){p.aiReceive=false;g.move(p,0,0,dt,0);return true;}
 if(p.id===state.pursuer||p.aiStroke||(mercy&&!state.attack&&p.id===state.support&&dist(p,k)<7.5&&dist(g.players[state.pursuer]||p,k)>4.8)){p.aiRole='pursuer';chase(g,p,dt,state,skill);return true;}
 p.aiPlay=null;p.aiKind=null;p.aiSpeed=(dread(g,p.team)?45:mercy?28:13)*aiIntensity(g,p.team,attackPart(g,p.team));p.aiReceive=true;
 const attack=state.attack,x=k.x*d,lanes=[0,-15,15,-10,10];
 const wing=p.slot===1?-1:p.slot===2?1:(p.slot%2?-1:1);
 let tx,tz;
 if(p.id===state.support&&p.slot<3){
  p.aiRole=attack?'outlet':'pressure';tx=k.x+d*(attack?(state.style==='rush'?10:5):-6);tz=k.z+wing*(attack?9:6);
 }else if(p.slot>=3){
  p.aiRole=attack?'point':'cover';tx=k.x+d*(attack?-15:-19);tz=lanes[p.slot]+k.z*.20;
  if(!attack&&x<-22)tx=Math.min(tx*d,-36)*d;
 }else{
  p.aiRole=attack?'wing':'backcheck';tx=k.x+d*(attack?(state.style==='cycle'?5:13):-10);tz=lanes[p.slot]+k.z*.26;
  if(p.slot===0)tz=k.z*.35+(state.style==='cycle'?wing*7:0);
 }
 if(hell){
  if(!attack&&p.id===state.support&&p.slot<3){p.aiRole='lane pressure';const carrier=g.players[k.lastOwner];const read=carrier&&carrier.team!==p.team?carrier:k;tx=read.x+(read.vx||0)*.20-d*(mercy?2.3:4.7);tz=read.z+(read.vz||0)*.20+wing*(mercy?2.1:3.8);}
  else if(!attack&&p.slot>=3){p.aiRole='slot coverage';tx=d*Math.max(-46,Math.min(-18,x-10)-(state.readStyle==='rush'?2:0));tz=clamp(k.z*(mercy?.55:.35)+wing*(mercy?4.4:6)+(state.readBias||0)*(mercy?5:3),-12,12);}
  else if(attack&&p.slot<3&&p.id!==state.support){p.aiRole=x>38?'rebound threat':'scoring outlet';tx=k.x+d*(x>38?3:x>30?7:15);tz=wing*(x>38?5.5:x>27?9:14);}
 }
 // Tag up at the offensive blue line before entering: no repeated automatic offside.
 if(g.settings.difficulty!=='pleasedont'&&x<=22.35)tx=Math.min(tx*d,20.3)*d;
 if(attack&&x>22.35&&p.slot>=3)tx=Math.max(tx*d,24)*d;
 const target=rink(clamp(tx,-46,46),clamp(tz,-23,23)),gap=dist(p,target);
 g.move(p,target.x-p.x,target.z-p.z,dt,Math.min(14.8*skill,gap*(mercy?4.7:hell?3.3:2.7)));
 // Show a stick for passes and intercepts rather than all players facing goal.
 const n=unit(k.x-p.x,k.z-p.z);
 if(gap<4||!attack){const a=Math.atan2(p.fz,p.fx),b=Math.atan2(n.z,n.x),turn=Math.atan2(Math.sin(b-a),Math.cos(b-a)),heading=a+clamp(turn,-dt*(mercy?14:hell?8:5),dt*(mercy?14:hell?8:5));p.fx=Math.cos(heading);p.fz=Math.sin(heading);}
 if(hell&&!attack&&p.id===state.support&&p.cooldown<=0){const carrier=g.players[k.lastOwner];if(carrier&&carrier.team!==p.team&&!carrier.goalie&&dist(carrier,k)<3.4&&dist(p,carrier)<(mercy?4.2:3.5)){const closing=unit(carrier.x-p.x,carrier.z-p.z);if(p.vx*closing.x+p.vz*closing.z>(mercy?3.2:5)){p.fx=closing.x;p.fz=closing.z;g.check(p);}}}
 const reach=clamp(dist(p,k)-.45,1.4,2.7);
 p.aiBlade=worldBlade(p,p.x+n.x*reach,p.z+n.z*reach,Math.atan2(n.z,n.x)+Math.PI/2,0);
 return true;
}

// Real faceoff: varied delayed low sweeps cross a falling puck. No preset winner
// or forced possession. Manual timing is optional; an unassisted mouse still works.
export function beginDraw(g,input){
 if(g.training||g.drill)return;
 const k=g.puck,origin={x:k.x,z:k.z},plans=[];
 for(let team=0;team<2;team++){
  const d=dirOf(team),p=skaters(g,team).sort((a,b)=>dist(a,origin)-dist(b,origin))[0];if(!p)continue;
  p.x=origin.x-d*2.65;p.z=origin.z;p.fx=d;p.fz=0;p.vx=p.vz=0;
  const mine=manual(g,p),tap=Number.isFinite(g.faceoffTap);
  let side=mine&&tap&&Math.abs(g.drawSide||0)>.08?Math.sign(g.drawSide):random(g)<.5?-1:1;
  const variants=[{x:-d*.68,z:side*.74},{x:-d*.18,z:side*.98},{x:d*.59,z:side*.80},{x:-d,z:side*.19}];
  let n=variants[Math.floor(random(g)*variants.length)];n=unit(n.x,n.z);
  const quality=tap?clamp(1-Math.abs(g.faceoffTap-.15)/.24,0,1):0;
  const hell=isHell(g,team)&&!mine,mercy=noMercy(g,team)&&!mine;const delay=mine&&tap?.125+(1-quality)*.20+random(g)*.10:mercy?.052+random(g)*.045:hell?.105+random(g)*.12:.13+random(g)*.29-(difficulty(g,team)-1)*.07;
  const force=mine?1:aiIntensity(g,team,'offence');const plan={id:p.id,n,delay:delay/force,manual:mine&&!tap,speed:mine&&tap?15+quality*7+random(g)*2:((mercy?32:hell?19:15)+random(g)*9)*force};
  plans.push(plan);
  const b=mine&&!tap?bladeTarget(p,input.stickX||0,input.stickReach??.50,0,0,input.bladeTwist||0,true):worldBlade(p,origin.x-n.x*.93,origin.z-n.z*.93,Math.atan2(n.z,n.x)+Math.PI/2);
  p.blade={...b};p.prevBlade={...b};
 }
 g.draw={origin,plans,age:0,winner:null,contactAt:null};
 k.y=.69;k.vy=0;k.vx=k.vz=0;
}
export function drawBlade(g,p,input){
 const draw=g.draw,plan=draw?.plans.find(q=>q.id===p.id);if(!plan)return null;
 if(plan.manual)return bladeTarget(p,input.stickX||0,input.stickReach??.5,0,0,input.bladeTwist||0,true);
 const {n}=plan,o=draw.origin;
 const winner=draw.winner;
 if(winner!==null&&winner!==p.id)return worldBlade(p,p.x+p.fx*1.35,p.z,Math.atan2(n.z,n.x)+Math.PI/2);
 const at=lerp(-.93,1.35,clamp((draw.age-plan.delay)/.135,0,1));
 return worldBlade(p,o.x+n.x*at,o.z+n.z*at,Math.atan2(n.z,n.x)+Math.PI/2);
}



