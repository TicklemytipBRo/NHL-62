import {ICE,bladeTarget,goalieEquipment} from './physics.mjs?v=winblade2';
export const LESSONS={
 skater:[
 ['Skate & glide','Use W A S D to build momentum. Release to glide, or hold B to stop.','move'],
 ['Blade control','Push forward to reach, then sweep left and right at the same depth. Pull back to retract.','sweep'],
 ['Full-height control','Hold middle mouse and drag up until the stick is above your head. Drag down to put it back on the ice.','height'],
 ['Lift the puck','Roll the wheel up a few notches to open the blade. Swing through the loose puck to lift it.','lift'],
 ['Shot contact','Pull the blade back with the mouse, then sweep forward through the puck. Aim by the swing itself.','shot'],
 ['Pass contact','Sweep the blade sideways through the puck to send a pass across the ice.','pass'],
 ['Camera control','Press C to change view. Hold right mouse or Alt and drag to rotate your view.','camera'],
 ['Free practice','Move the mouse to reach, pull back or sweep. Middle drag up/down to lift, sideways to twist. Ctrl drag lifts while sweeping. Scroll rotates the face; Ctrl scroll rotates the toe. Retry resets the puck.','free']
 ],
 goalie:[
 ['Crease movement','Use W A S D to move in the crease. Let go to glide.','move'],
 ['Stick coverage','Sweep the blade left and right using the mouse.','sweep'],
 ['High stick coverage','Hold middle mouse and drag up above your mask, then down to the ice.','height'],
 ['Butterfly save','Hold Space to spread your pads. Stop the incoming low shot.','butterfly'],
 ['Slide across','Tap Q or E to slide across the crease. Rest to recover stamina.','slide'],
 ['Stick save','Pull back to your skates and extend fully to the right. Deflect the incoming shot.','stick'],
 ['Glove save','Hold G (or your glove binding) to extend the glove before contact.','glove'],
 ['Blocker save','Hold H (or your blocker binding) to extend the blocker before contact.','blocker'],
 ['Clear the crease','Sweep the loose puck out by striking it with the stick.','shot'],
 ['Camera control','Press C to change view. Hold right mouse or Alt to look independently.','camera'],
 ['Free goalie practice','Incoming shots repeat. Middle drag to lift/twist the stick; Ctrl drag to lift/sweep. Scroll tilts the face; Ctrl scroll rotates the toe. Retry resets the crease.','free']
 ]};
export class MouseAcademy{
 constructor(game,role,onChange=()=>{},free=false){this.game=game;this.role=role;this.steps=free?[LESSONS[role].at(-1)]:LESSONS[role];this.index=0;this.onChange=onChange;this.prepare();}
 get step(){return this.steps[this.index];}
 prepare(){
  const g=this.game;g.training={};g.setupPlayers();g.faceoff(false);g.mode='play';g.clock=999;g.charge=0;g.lastPass=null;g.selected=this.role==='goalie'?5:0;g.settings.playerMode=this.role;
  for(const p of g.players){p.active=p.id===g.selected;p.vx=p.vz=0;p.cooldown=p.stun=0;p.fx=1;p.fz=0;p.butterfly=false;p.glove=p.blocker=p.slide=0;p.blade=p.prevBlade=null;}
  const p=g.players[g.selected];p.x=p.goalie?-48:23;p.z=0;g.stamina=1;this.origin={x:p.x,z:p.z};this.complete=false;this.left=this.right=this.raised=false;this.time=0;
  const kind=this.step[2];if(kind==='pass'){for(const [i,z] of [[1,-12],[2,12]])Object.assign(g.players[i],{active:true,x:p.x+6,z});}
  Object.assign(g.puck,{owner:null,x:p.x+2.65,z:p.z,y:ICE.floor,vx:0,vz:0,vy:0,lock:0,lastOwner:null,lastTeam:null,shot:false,passTarget:null});
  this.launchDelay=['stick','butterfly','glove','blocker'].includes(kind)||(p.goalie&&kind==='free')?1.5:null;
  if(kind==='free')this.complete=true;
  this.onChange(this);
 }
 launch(){
  const g=this.game,p=g.players[5],kind=this.step[2],hand=p.shootingHand||1;
  let target;
  if(kind==='stick')target=bladeTarget(p,1,0,0,0,0,true);
  else if(kind==='glove'||kind==='blocker')target=goalieEquipment({...p,glove:1,blocker:1}).find(e=>e.kind===kind).center;
  else if(kind==='free')target={x:p.x+.9,z:clamp(p.z+(g.random()-.5)*6,-3,3),y:g.random()*2.3+.23};
  else target={x:p.x+.8,z:p.z+1.55,y:.23};
  const t=.53,startX=p.x+23,startY=ICE.floor,vy=target.y<.3?0:(target.y-startY+ICE.gravity*.5*t*t)/t;
  Object.assign(g.puck,{owner:null,x:startX,z:target.z,y:startY,vx:(target.x-startX)/t,vz:0,vy,lock:0,lastOwner:6,lastTeam:1,shot:true,passTarget:null});
  this.launchDelay=3.8;
 }
 success(){if(!this.complete){this.complete=true;this.onChange(this);}}
 tick(dt,pose){
  const g=this.game,p=g.players[g.selected],kind=this.step[2];if(g.mode!=='play')return;
  if(this.launchDelay!==null&&(!this.complete||kind==='free')){this.launchDelay-=dt;if(this.launchDelay<=0)this.launch();}
  if(this.complete)return;this.time+=dt;
  if(kind==='slide'&&p.slide>0)this.success();
  if(kind==='move'&&Math.hypot(p.x-this.origin.x,p.z-this.origin.z)>(p.goalie?2:4))this.success();
  if(kind==='sweep'){this.left||=pose.stickX<-.65;this.right||=pose.stickX>.65;if(this.left&&this.right)this.success();}
  if(kind==='height'){this.raised||=(p.blade?.y??0)>3.9;if(this.raised&&(p.blade?.y??9)<.35)this.success();}
  if(kind==='lift'&&g.puck.lastOwner===p.id&&g.puck.y>.54)this.success();
  // Failed attempts can be reset with the existing Retry button.
 }
 onGesture(){ }
 onEvent(event){
  const kind=this.step[2],id=this.game.selected;
  if(event.type==='save'&&event.manual&&event.shot&&event.saveKind===kind)this.success();
  if(event.type==='stickcontact'&&event.player===id){
   if(kind==='shot'&&event.speed>17)this.success();
   if(kind==='pass'&&Math.abs(this.game.puck.vz)>10)this.success();
  }
 }
 camera(){if(this.step[2]==='camera')this.success();}
 next(){if(this.index>=this.steps.length-1)return false;this.index++;this.prepare();return true;}
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}


