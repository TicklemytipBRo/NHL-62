// Rink coordinates are in scaled feet. The puck is never a child of a player.
// All impulses use relative velocity at a contact; fixed 120 Hz updates and
// smaller collision substeps keep even hard shots from tunnelling.
export const ICE={x:59,z:28,floor:.23,gravity:32.2,puckRadius:.24,goalX:52,goalHalf:3,goalHeight:3.15,goalDepth:3.1,glassHeight:5.25};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const V=(x=0,y=0,z=0)=>({x,y,z});
const mag=v=>Math.hypot(v.x,v.y,v.z);
const sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const add=(a,b,t=1)=>V(a.x+b.x*t,a.y+b.y*t,a.z+b.z*t);
const scale=(a,t)=>V(a.x*t,a.y*t,a.z*t);
const mix=(a,b,t)=>add(a,sub(b,a),t);
const unit=(v,fallback=V(1,0,0))=>mag(v)>1e-6?scale(v,1/mag(v)):fallback;
const vel=k=>V(k.vx,k.vy,k.vz);
function setVel(k,v){const m=mag(v);if(m>90)v=scale(v,90/m);k.vx=v.x;k.vy=v.y;k.vz=v.z;}
const local=(p,forward,height,side)=>V(p.x+p.fx*forward-p.fz*side,height,p.z+p.fz*forward+p.fx*side);
export const MANUAL_BLADE_HEIGHT=4.65;
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const bladeAxis=b=>V(Math.cos(b.yaw)*Math.cos(b.roll||0),Math.sin(b.roll||0),Math.sin(b.yaw)*Math.cos(b.roll||0));
export function bladeTarget(p,side=0,reach=0,lift=0,angle=0,twist=0,manual=false,roll=0){
 if(manual){
  // Translate in the skater's plane. Only turning or twisting changes blade yaw.
  const forward=3.6*clamp(reach,-1,1),lateral=3.6*clamp(side,-1,1);
  const yaw=Math.atan2(p.fz,p.fx)+Math.PI/2+twist;
  const toe=roll*Math.PI/180, floor=ICE.floor+Math.abs(Math.sin(toe))*.56;
  const height=floor+clamp(lift,0,1)*(MANUAL_BLADE_HEIGHT-floor);
  return {...local(p,forward,height,lateral),yaw,pitch:angle*Math.PI/180,roll:toe};
 }
 const x=clamp(side,-1,1),z=clamp(reach,-1,1)+.55,a=Math.atan2(x,z);
 const radius=Math.min(3.6,1.1+Math.hypot(x,z)*1.65);
 const yaw=Math.atan2(p.fz,p.fx)+a;
 return {...local(p,radius*Math.cos(a),ICE.floor+clamp(lift,0,1)*1.2,radius*Math.sin(a)),yaw:yaw+Math.PI/2+twist,pitch:clamp(angle,-35,60)*Math.PI/180,roll:0};
}
export function setBlade(p,target,dt,maxSpeed=58){
 const before=p.blade;
 if(!before||Math.hypot(before.x-target.x,before.z-target.z)>15){p.blade={...target};p.prevBlade={...target};return;}
 p.prevBlade={...before};
 // Moving the stick is finite-speed, rather than teleporting it to the cursor.
 const delta=sub(target,before),d=mag(delta),t=Math.min(1,dt*maxSpeed/Math.max(d,.0001));
 const yawDelta=Math.atan2(Math.sin(target.yaw-before.yaw),Math.cos(target.yaw-before.yaw));
 p.blade={...mix(before,target,t),yaw:before.yaw+clamp(yawDelta,-dt*24,dt*24),pitch:before.pitch+clamp(angleDelta(target.pitch,before.pitch),-dt*18,dt*18),roll:(before.roll||0)+clamp(angleDelta(target.roll||0,before.roll||0),-dt*18,dt*18)};
 p.blade.y=Math.max(p.blade.y,ICE.floor+Math.abs(Math.sin(p.blade.roll))*.56);
}
export function goalieEquipment(p){
 const hand=p.shootingHand===-1?-1:1,low=p.butterfly||p.diving;
 const glove=clamp(p.glove||0,0,1),blocker=clamp(p.blocker||0,0,1);
 return [
  {center:local(p,.65,low?.50:.78,-(low?1.17:.53)),r:low?.87:.66,kind:low?'butterfly':'pad'},
  {center:local(p,.65,low?.50:.78,low?1.17:.53),r:low?.87:.66,kind:low?'butterfly':'pad'},
  ...(low?[{center:local(p,.64,.51,0),r:.53,kind:'butterfly'}]:[]),
  ...(p.diving?[{center:local(p,.72,.66,Math.sign(p.vz||1)*1.9),r:.78,kind:'desperation'}]:[]),
  {center:local(p,.16,low?1.52:2.15,0),r:low?.70:.78,kind:'body'},
  {center:local(p,.83+glove*.35,(low?1.38:1.92)+glove*.78,-hand*(1.04+glove*.67)),r:.52,kind:'glove'},
  {center:local(p,.80+blocker*.38,(low?1.35:1.88)+blocker*.52,hand*(1.00+blocker*.65)),r:.48,kind:'blocker'},
  {center:local(p,.14,low?2.92:3.68,0),r:.42,kind:'mask'}
 ];
}
export function skating(p,ax,az,dt,speed,stop=false,facing=null,accelScale=1){
 const enabled=Math.hypot(ax,az)>.05&&p.stun<=0,n=unit(V(ax,0,az)),v=V(p.vx,0,p.vz);
 let next;
 if(stop){next=scale(v,Math.exp(-dt*12));p.edgeLoad=0;}
 else if(enabled){
  const forward=dot(v,n),lateral=sub(v,scale(n,forward)),edge=Math.abs(forward)/(mag(v)||1),turn=forward<0?5.9:2.4+edge*1.8;
  const cross=Math.abs(v.x*n.z-v.z*n.x);p.edgeLoad=clamp(cross/Math.max(1,speed),0,1);const acceleration=forward<0?39:21+edge*5+Math.min(5,cross*.42);
  const ahead=forward+clamp(speed-forward,-acceleration*dt*accelScale,acceleration*dt*accelScale);
  next=add(scale(n,ahead),scale(lateral,Math.exp(-dt*turn*Math.sqrt(accelScale))));
  if(mag(next)>speed*1.15)next=scale(next,speed*1.15/mag(next));
 }else next=scale(v,Math.exp(-dt*(p.stun>0?1.7:.39)));
 p.vx=next.x;p.vz=next.z;
 if(Number.isFinite(facing)){p.fx=Math.cos(facing);p.fz=Math.sin(facing);}
 else if(enabled){const a=Math.atan2(p.fz,p.fx),b=Math.atan2(n.z,n.x),delta=Math.atan2(Math.sin(b-a),Math.cos(b-a));const y=a+clamp(delta,-dt*5,dt*5);p.fx=Math.cos(y);p.fz=Math.sin(y);}
 p.x+=p.vx*dt;p.z+=p.vz*dt;p.skate+=Math.hypot(p.vx,p.vz)*dt*.9;
}
export function bodyContacts(game){
 const a=game.players;
 for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
  const p=a[i],q=a[j];if(p.active===false||q.active===false)continue;
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),r=(p.goalie||q.goalie)?2.05:1.82;if(d>=r)continue;
  const n=unit(V(dx,0,dz)),m1=p.goalie?1.35:1,m2=q.goalie?1.35:1;
  const overlap=(r-d+.01)/(1/m1+1/m2);
  p.x-=n.x*overlap/m1;p.z-=n.z*overlap/m1;q.x+=n.x*overlap/m2;q.z+=n.z*overlap/m2;
  const approach=(p.vx-q.vx)*n.x+(p.vz-q.vz)*n.z;
  if(approach>0){const impulse=1.09*approach/(1/m1+1/m2);p.vx-=n.x*impulse/m1;p.vz-=n.z*impulse/m1;q.vx+=n.x*impulse/m2;q.vz+=n.z*impulse/m2;
   if(p.team!==q.team&&approach>12&&!(p.hitLock>0)&&!(q.hitLock>0)){const hitter=Math.hypot(p.vx,p.vz)>Math.hypot(q.vx,q.vz)?p:q,other=hitter===p?q:p;game.stats.hits[hitter.team]++;hitter.hitLock=other.hitLock=.65;other.stun=Math.max(other.stun,.16);game.emit('hit',{team:hitter.team,player:hitter.id,playerName:hitter.name,target:other.id,targetName:other.name,x:other.x,z:other.z});game.physicalHit?.(hitter,other,approach);}
  }
 }
 for(const p of a){if(p.active===false)continue;game.bounds(p,.9,.16);}
}
function nearestOnBlade(k,b){
 const axis=bladeAxis(b),t=clamp(dot(sub(k,b),axis),-.56,.56);
 return {center:add(b,axis,t),t};
}
function bounce(k,center,radius,otherVelocity=V(),rest=.55,lift=0,friction=.12){
 const delta=sub(k,center),dist=mag(delta),limit=radius+ICE.puckRadius;if(dist>=limit)return null;
 const rel=sub(vel(k),otherVelocity);
 let n=unit(delta,unit(scale(rel,-1)));
 if(k.y<ICE.floor+.20&&(center.y<.58||n.y<0))n=unit(V(delta.x,0,delta.z),unit(V(-rel.x,0,-rel.z)));
 // Penetration correction only resolves overlap; there is no attraction.
 const push=limit-dist+.001;k.x+=n.x*push;k.y+=n.y*push;k.z+=n.z*push;
 const into=dot(rel,n);if(into>=-.03)return null;
 const normalImpulse=-(1+rest)*into;
 const tangent=sub(rel,scale(n,into));let out=add(vel(k),n,normalImpulse);
 out=add(out,tangent,-Math.min(friction,normalImpulse/(mag(tangent)||1)));
 // An open blade redirects some horizontal impulse into loft.
 if(lift!==0&&k.y<1.8){const horizontal=Math.hypot(out.x,out.z),raise=clamp(normalImpulse*lift,-6,Math.min(16,horizontal*.55));out.y+=raise;const keep=Math.sqrt(Math.max(.36,1-(raise/Math.max(horizontal,.01))**2));out.x*=keep;out.z*=keep;}
 out.y=clamp(out.y,-24,20);setVel(k,out);return {impulse:normalImpulse,speed:mag(out),relative:-into};
}
function goalHardware(game,old){
 const k=game.puck,{goalX:X,goalHalf:Z,goalHeight:H,goalDepth:D}=ICE;
 for(const s of [-1,1]){
  // Posts and crossbar have collision radii, including from behind.
  for(const z of [-Z,Z]){const hit=bounce(k,V(s*X,clamp(k.y,.12,H),z),.12,V(),.77);if(hit&&hit.impulse>3)game.emit('post');}
  const bar=bounce(k,V(s*X,H,clamp(k.z,-Z,Z)),.12,V(),.74);if(bar&&bar.impulse>3)game.emit('post');
  if(old.x*s<X+ICE.puckRadius&&k.x*s>=X+ICE.puckRadius){
   const t=clamp((s*(X+ICE.puckRadius)-old.x)/(k.x-old.x||.001),0,1),at=mix(old,k,t);
   if(Math.abs(at.z)<Z-.12-ICE.puckRadius&&at.y<H-.12-ICE.puckRadius){game.goal(s===1?0:1);return true;}
  }
  // Curved mesh is a physical soft barrier. The front remains open.
  const radial=(pos)=>Math.hypot((pos.x*s-X)/D,pos.z/Z);
  if(k.x*s>X&&k.y<H+.10&&Math.abs(k.z)<Z+.6&&radial(old)>1.015&&radial(k)<1.015){
   const n=unit(V(s*(k.x*s-X)/(D*D),0,k.z/(Z*Z)));const d=dot(vel(k),n);if(d<0)setVel(k,add(vel(k),n,-1.42*d));k.x=old.x;k.z=old.z;
  }
 }
 return false;
}
export function stepPuck(game,dt){
 const k=game.puck;k.owner=null;k.lock=0;
 // Only a completed glove catch stops the clock. Live play uses a free puck.
 const players=game.players.filter(p=>p.active!==false),steps=Math.max(2,Math.min(10,Math.ceil((Math.hypot(k.vx,k.vy,k.vz)+66)*dt/.17))),h=dt/steps;
 for(let i=0;i<steps;i++){
  const old=V(k.x,k.y,k.z),t=(i+1)/steps;
  k.vy-=ICE.gravity*h;
  k.x+=k.vx*h;k.y+=k.vy*h;k.z+=k.vz*h;
  if(k.y<ICE.floor){k.y=ICE.floor;k.vy=k.vy<-2?-k.vy*.31:0;const s=Math.hypot(k.vx,k.vz),drag=Math.max(0,s-.42*h)*Math.exp(-.115*h)/Math.max(s,.00001);k.vx*=drag;k.vz*=drag;const turn=clamp((k.spin||0)*.033*h,-.1,.1),vx=k.vx;k.vx=vx*Math.cos(turn)-k.vz*Math.sin(turn);k.vz=vx*Math.sin(turn)+k.vz*Math.cos(turn);k.spin=(k.spin||0)*Math.exp(-h*.75);}
  else {k.vx*=Math.exp(-.025*h);k.vz*=Math.exp(-.025*h);}
  for(const p of players){
   if(p.stun>0.3)continue;
   if(p.blade&&p.prevBlade&&!p.brokenStick){
    const b={...mix(p.prevBlade,p.blade,t),yaw:p.prevBlade.yaw+(p.blade.yaw-p.prevBlade.yaw)*t,pitch:p.prevBlade.pitch+angleDelta(p.blade.pitch,p.prevBlade.pitch)*t,roll:(p.prevBlade.roll||0)+angleDelta(p.blade.roll||0,p.prevBlade.roll||0)*t};
    const {center,t:along}=nearestOnBlade(k,b);
    // Track the same material point across both poses, including vertical toe rotation.
    const bv=scale(sub(add(p.blade,bladeAxis(p.blade),along),add(p.prevBlade,bladeAxis(p.prevBlade),along)),1/dt);
    // Cushion gentle touches and let hard sweeps spring off the blade.
    const impact=Math.hypot(bv.x-k.vx,bv.z-k.vz),hard=clamp((impact-4)/25,0,1);
    const drawContact=game.draw?.age<.62;
    // The referee's drop is a low-energy stick contest, not a full slapshot.
    // Reduce the bounce only during the draw and keep normal loft in live play.
    const receive=p.aiReceive&&(game.settings.manager||p.id!==game.selected)&&!p.goalie&&!drawContact;
    const flex=drawContact||receive?0:clamp((p.stickFlex||0)*.06,0,.10);
    const hit=bounce(k,center,.145,bv,drawContact?.14:receive?.075:.09+.51*hard+flex,drawContact||receive?0:Math.sin(b.pitch)*.48,receive?.48:.34-.14*hard);
    if(hit&&drawContact){k.vy=clamp(k.vy,-2,1.5);const drawSpeed=Math.hypot(k.vx,k.vz);if(drawSpeed>25){k.vx*=25/drawSpeed;k.vz*=25/drawSpeed;}}
    if(hit&&hit.impulse>.22){k.spin=clamp((k.spin||0)*.55+(bv.x*Math.sin(b.yaw)-bv.z*Math.cos(b.yaw))*.065,-8,8);game.physicalTouch?.(p,hit,bv,'stick');if(!drawContact&&!p.goalie&&hard>.8&&hit.impulse>18){p.stickFlex=Math.max(p.stickFlex||0,hard);p.stickWear=(p.stickWear||0)+hit.impulse*.0016;if(p.stickWear>1.25){p.brokenStick=true;game.emit('stickbreak',{team:p.team,player:p.id,playerName:p.name});}}}
   }
   const equipment=p.goalie?goalieEquipment(p):[
    {center:local(p,.04,.50,-.42),r:.40,kind:'skate'},
    {center:local(p,.04,.50,.42),r:.40,kind:'skate'},
    {center:local(p,0,1.35,0),r:.62,kind:'body'},
    {center:local(p,0,2.48,0),r:.76,kind:'equipment'},
    {center:local(p,.08,3.68,0),r:.44,kind:'helmet'}];
   for(const e of equipment){
    const impactVelocity=V(p.vx,0,p.vz);
    const hit=bounce(k,e.center,e.r,impactVelocity,p.goalie?(e.kind==='glove'?.14:e.kind==='blocker'?.56:e.kind==='desperation'?.31:.40):.44,0,.14);
    if(hit&&hit.impulse>.5){
     if(p.goalie){const shot=k.shot&&k.lastTeam!==p.team;const shooter=k.lastOwner;
      if(shot){game.stats.saves[p.team]++;game.emit('save',{team:p.team,manual:p.id===game.selected,shot:true,saveKind:e.kind,goalieName:p.name,player:p.id,shooterName:game.players[shooter]?.name});}
      game.physicalTouch?.(p,hit,impactVelocity,e.kind);
      if(e.kind==='glove'&&p.glove>.75&&hit.relative<80&&shot){game.freezeContact?.(p);if(game.mode!=='play')return;}
     }else game.physicalTouch?.(p,hit,impactVelocity,e.kind);
    }
   }
  }
  if(goalHardware(game,old))return;
  const bx=k.vx,bz=k.vz;
  game.bounds(k,ICE.puckRadius,k.y<2.1?.77:.64);
  if(bx*k.vx<0||bz*k.vz<0){k.spin=clamp((k.spin||0)*-.45+(bx*k.vx<0?bz:-bx)*.045,-6,6);if(Math.hypot(bx,bz)>8)game.emit(k.y>2.1?'glass':'board');}
  // Above the glass is out of play; return to a neutral-zone draw.
  if(k.y>ICE.glassHeight&&(Math.abs(k.x)>ICE.x-1||Math.abs(k.z)>ICE.z-1)){if(game.training||game.drill){k.y=ICE.glassHeight;k.vy=-Math.abs(k.vy)*.6;}else{game.whistle?.('PUCK OUT OF PLAY',{x:Math.abs(k.x)>28?Math.sign(k.x)*36:Math.abs(k.x)>9?Math.sign(k.x)*18:0,z:Math.abs(k.x)<9&&Math.abs(k.z)<5?0:Math.sign(k.z||1)*12});return;}}
  k.y=Math.max(ICE.floor,k.y);if(k.y===ICE.floor&&k.vy<0)k.vy=0;
 }
 k.spin=(k.spin||0)*Math.exp(-dt*.8);
}



export function stickContacts(game,dt){
 const ps=game.players.filter(p=>p.active!==false&&!p.goalie&&p.blade&&p.prevBlade);
 for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){
  const a=ps[i],b=ps[j];if(a.team===b.team||Math.hypot(a.x-b.x,a.z-b.z)>7)continue;
  const d=Math.hypot(a.blade.x-b.blade.x,a.blade.y-b.blade.y,a.blade.z-b.blade.z);
  const va=Math.hypot(a.blade.x-a.prevBlade.x,a.blade.z-a.prevBlade.z)/dt,vb=Math.hypot(b.blade.x-b.prevBlade.x,b.blade.z-b.prevBlade.z)/dt;
  if(d>.46||va+vb<12||a.stickCheckUntil>game.elapsed||b.stickCheckUntil>game.elapsed)continue;
  const winner=va>vb?a:b,loser=winner===a?b:a;
  loser.blade={...loser.blade,y:Math.min(4.65,loser.blade.y+.28+Math.min(.4,Math.abs(va-vb)*.012))};
  a.stickCheckUntil=b.stickCheckUntil=game.elapsed+.45;
  game.emit('stickcheck',{team:winner.team,player:winner.id,playerName:winner.name,target:loser.id,targetName:loser.name});
 }
}

