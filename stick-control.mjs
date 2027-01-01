// Mouse-only gestures use a deliberate pull-back before release. Camera movement
// and ordinary dekes never fire a shot. Units are normalized, independent of FPS.
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const CAMERAS=[['first','First person'],['chase','Over shoulder'],['follow','Puck follow'],['broadcast','Broadcast'],['overhead','Overhead']];
export class MouseStick {
 constructor(){this.sensitivity=1;this.angle=0;this.reset();}
 reset(){this.side=0;this.reach=.56;this.height=0;this.angle=0;this.roll=0;this.twist=0;this.armed=false;this.armSide=0;this.armReach=0;this.history=[];this.lastGesture=-Infinity;this.gesture=null;}
 rotate(dx){this.twist=wrapAngle(this.twist+dx*this.sensitivity*.012);}
 // Keep elevation independent of ice-plane travel and all three rotation axes.
 raise(dy){if(Number.isFinite(dy))this.height=clamp(this.height-dy*this.sensitivity/130,0,1);}
 tilt(direction,toe=false){const key=toe?'roll':'angle';this[key]=(this[key]+Math.sign(direction)*5+540)%360-180;}
 spatialMove(dx,dy,mode='plane',time=performance.now()){
  if(mode==='orient'){this.rotate(dx);this.raise(dy);this.armed=false;this.history=[];return null;}
  if(mode==='height'){this.side=clamp(this.side+dx*this.sensitivity/130,-1,1);this.raise(dy);this.armed=false;this.history=[];return null;}
  return this.move(dx,dy,time);
 }
 pose(){return {stickX:this.side,stickReach:this.reach,bladeAngle:this.angle,bladeTwist:this.twist,bladeRoll:this.roll,stickLift:this.height,stickArmed:this.armed};}
 move(dx,dy,time=performance.now()){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return null;
  // Clamp each axis separately. A sweep at full extension keeps its depth.
  // Record actual travel so pushing against a limit cannot charge a gesture.
  const x=clamp(this.side+dx*this.sensitivity/130,-1,1);
  const z=clamp(this.reach-dy*this.sensitivity/130,-1,1);
  const sx=x-this.side,sy=z-this.reach;
  this.side=x;this.reach=z;
  this.history.push({time,sx,sy});this.history=this.history.filter(x=>time-x.time<=155);
  if(!this.armed&&this.reach<-.18&&time-this.lastGesture>340){this.armed=true;this.armSide=this.side;this.armReach=this.reach;this.history=[];}
  else if(this.armed){
   if(this.reach<this.armReach){this.armReach=this.reach;this.armSide=this.side;}
   const sum=this.history.reduce((a,b)=>({x:a.x+b.sx,y:a.y+b.sy}),{x:0,y:0});
   const forward=this.reach-this.armReach, lateral=this.side-this.armSide;
   let release=null;
   if(forward>.64&&sum.y>.40&&sum.y>Math.abs(sum.x)*.6){
    release={type:'shot',side:this.side,reach:this.reach,power:clamp(.35+sum.y*.57,.4,1),lift:clamp((this.reach+.14)/.95+Math.max(0,sum.y-.53)*.42,0,1)};
   }else if(Math.abs(lateral)>.52&&Math.abs(sum.x)>.34&&Math.abs(sum.x)>Math.abs(sum.y)*1.25){
    release={type:'pass',side:Math.sign(lateral),reach:this.reach,power:clamp(.42+Math.abs(sum.x)*.50,.45,1),lift:clamp((this.reach+.25)*.45,0,.6)};
   }else if(this.reach>.4&&forward>.8){this.armed=false;} // slow extension/lift, no release
   if(release){release.lift=clamp(release.lift+this.angle/60,0,1);this.armed=false;this.lastGesture=time;this.history=[];this.gesture=release;return release;}
  }
  return null;
 }
 consume(){const result=this.gesture;this.gesture=null;return result;}
}
export function stickDirection(p,side=0,forward=1){
 const n=Math.hypot(p.fx,p.fz)||1,fx=p.fx/n,fz=p.fz/n;
 return {x:fx*forward-fz*side,z:fz*forward+fx*side};
}
export function aimFromBlade(p,side,lift){
 return {z:clamp(-p.z*.12+side*3.9,-4.35,4.35),height:clamp(.32+lift*2.85,.3,3.17)};
}
// A gesture triggers the same pass/shot events, physics, stats and rewards as
// keyboard controls; never create an extra shot or score directly.
export function performStickGesture(game,gesture){
 // Gesture detection is retained for the faceoff timing indicator only.
 // The puck never receives an impulse from a gesture event.
 if(game.mode==='faceoff'&&gesture&&!game.players[game.selected]?.goalie){game.drawSide=gesture.side;return !!game.drawFaceoff?.();}
 return false;
}
// Projected camera coordinates (x,y,z) are enough to place an accessible puck
// indicator at its actual screen point, or on the nearest screen edge.
export function screenPuckIndicator(ndcX,ndcY,depth,width,height,margin=45,localX=0,localY=0){
 if(![ndcX,ndcY,depth,width,height,localX,localY].every(Number.isFinite)||width<=0||height<=0)return null;
 const w=width/2,h=height/2;let x=ndcX*w,y=-ndcY*h;
 const on=depth>0&&Math.abs(x)<=w-margin&&Math.abs(y)<=h-margin;
 if(on)return {x:w+x,y:h+y,off:false,behind:false,angle:0};
 if(depth<=0){x=localX||.00001;y=Math.abs(localX)<.15?1:-localY*.35;}
 if(Math.hypot(x,y)<.001)y=1;
 const m=Math.max(Math.abs(x)/Math.max(1,w-margin),Math.abs(y)/Math.max(1,h-margin),.00001);
 return {x:w+x/m,y:h+y/m,off:true,behind:depth<=0,angle:Math.atan2(y,x)*180/Math.PI+90};
}
export function trackingTarget(game,p){
 const k=game.puck,dx=k.x-p.x,dz=k.z-p.z,dist=Math.hypot(dx,dz);
 const eye=p.goalie?(p.butterfly?2.7:3.76):3.74;
 // Look at the actual loose puck, including to either side and behind the net.
 return {yaw:dist>.25?Math.atan2(dz,dx):Math.atan2(p.fz,p.fx),pitch:clamp(Math.atan2(k.y-eye,Math.max(.45,dist))-.06,-1.25,.65)};
}
// Return a single shared heading for the camera, player and body-relative stick.
// The caller retains manual skating inputs and can temporarily override with free look.
export function followPuckPose(game,p,view,dt,enabled,freeLook=false){
 if(!enabled||freeLook||!p||p.active===false||game.onBench||game.changing||game.zamboni)return null;
 const target=trackingTarget(game,p),blend=1-Math.exp(-Math.max(0,dt)*8);
 return {yaw:wrapAngle(view.yaw+wrapAngle(target.yaw-view.yaw)*blend),pitch:view.pitch+(target.pitch-view.pitch)*blend};
}
