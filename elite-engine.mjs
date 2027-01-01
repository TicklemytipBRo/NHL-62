import {HockeyGamePlus} from './upgrade-engine.mjs?v=winblade2';
import {clamp} from './engine.mjs?v=winblade2';
import {tendency} from './development.mjs?v=rink27';
export class EliteGame extends HockeyGamePlus {
 start(settings={},rosters){if(settings.pro)settings={...settings,pro:{line:2,morale:60,chemistry:50,...settings.pro}};
 this.benchRemaining=0;this.changing=false;this.benchWide=false;this.proStats={ice:0,goals:0,assists:0,shots:0,saves:0,hits:0,passes:0,blocks:0,penalties:0,plusMinus:0};this.assistTouch=null;super.start(settings,rosters);this.proId=this.proSlot();this.shiftRemaining=this.shiftLength;
 if(settings.pro){this.lineIndex[0]=settings.pro.line-1;this.assignLine(0);}this.benchRemaining=0;this.goalieRecovery=0;if(settings.pro?.energy!==undefined)this.stamina=clamp(settings.pro.energy,.28,1);}
 proSlot(){return this.settings.playerMode==='goalie'?5:({C:0,LW:1,RW:2,D:3,LD:3,RD:4}[this.settings.customPlayer?.position]??0);}
 initialSelected(){return this.settings.pro?this.proSlot():super.initialSelected();}
 emit(type,data={}){if(this.settings?.pro&&this.proStats&&!this.onBench&&data.player===this.proId){if(type==='block')this.proStats.blocks++;if(type==='penalty')this.proStats.penalties+=2;}super.emit(type,data);}
 physicalTouch(p,hit,velocity,kind){if(this.settings.pro&&kind==='stick'&&p.team===1)this.assistTouch=null;return super.physicalTouch(p,hit,velocity,kind);}
 switchPlayer(){if(this.settings.pro){this.selected=this.proId;this.emit('prohint',{message:'Player lock is on. Earn your own shift.'});return;}super.switchPlayer();}
 get onBench(){return !!(this.settings.pro&&this.benchRemaining>0);}
 get shiftLength(){return [0,50,43,36,30][this.settings.pro?.line||2];}
 changeLine(team=0){
  if(!this.settings.pro||team!==0)return super.changeLine(team);
  if(this.proId===5||this.onBench||this.mode!=='play')return false;
  this.shiftRemaining=0;this.changing=true;return true;
 }
 enterBench(){
  this.changing=false;this.benchRemaining=10+(this.settings.pro.line||2)*4;
  this.lineIndex[0]=(this.lineIndex[0]+1)%4;
  this.players[this.proId].custom=false;this.assignLine(0);this.swapAtGate();
  this.emit('bench');
 }
 swapAtGate(){
  const p=this.players[this.proId];
  Object.assign(p,{x:-9,z:-26,vx:0,vz:5,blade:null,prevBlade:null,aiBlade:null,strike:null,aiSwing:0});
  this.charge=0;this.assistTouch=null;this.lastPass=null;
  this.replayFrames=[];this.savePending=false;
  if(this.puck.lastOwner===this.proId)this.puck.lastOwner=null;
 }
 benchReplay(){
  if(!this.onBench||this.mode!=='play'||this.replayFrames.length<10)return;
  this.replay={frames:this.replayFrames.slice(-150),time:0,live:this.capture(),resume:true};this.mode='replay';
 }
 gainPuck(p){const pass=this.lastPass;super.gainPuck(p);if(this.settings.pro){if(p.team===1)this.assistTouch=null;if(pass?.from===this.proId&&p.team===0&&p.id!==this.proId){this.proStats.passes++;this.assistTouch={time:this.elapsed};}this.selected=this.proId;}}
 pass(p=this.players[this.selected],input){return super.pass(p,input);}
 shoot(power,p=this.players[this.selected],aim){return super.shoot(power,p,aim);}
 check(p=this.players[this.selected]){const ok=super.check(p);if(ok&&this.settings.pro&&p.id===this.proId)this.proStats.hits++;return ok;}
 goal(team){if(this.settings.pro&&!this.onBench&&this.mode==='play'&&this.proId!==5&&this.players[this.proId]?.active!==false&&!this.penalties?.length)this.proStats.plusMinus+=team===0?1:-1;if(this.settings.pro&&!this.onBench&&team===0&&this.mode==='play'){if(this.puck.lastOwner===this.proId)this.proStats.goals++;else if(this.assistTouch&&this.elapsed-this.assistTouch.time<8)this.proStats.assists++;}this.assistTouch=null;super.goal(team);}
 move(p,ax,az,dt,speed){const attrs=this.settings.pro?.attributes;super.move(p,ax,az,dt,attrs&&p.id===this.proId&&!this.onBench?(speed??16)*(1+(attrs.skating-65)*.005)*(.83+.17*this.stamina)*(this.settings.pro.hurt ? .88 : 1)*(1+(this.settings.pro.morale-50)*.001):speed);}
 ai(p,dt){
  const pro=this.settings.pro;
  if(pro&&!p.goalie){
   const boost=p.team===0?(pro.chemistry-50)*.001:(pro.rival ? .045 : 0)+(tendency(this.settings.away)[1]-1)*(this.settings.away%3===2&&Math.abs(this.puck.z)<14?0:1);
   p.ovrBoost=boost;
  }
  super.ai(p,dt);const form=this.settings.seasonForm?.[p.team];if(form&&!p.goalie){const f=1+((form.form||0)*.005-(form.injury?1:0)*.012);p.vx*=Math.pow(f,dt*10);p.vz*=Math.pow(f,dt*10);}}
 goalie(p,dt,skill){if(p.team===1&&['hell','nomercy'].includes(this.settings.difficulty)){const mercy=this.settings.difficulty==='nomercy',k=this.puck,dir=-1,arrival=(p.x-k.x)/(k.vx||.001),shot=k.vx*dir<0&&arrival>0&&arrival<1.1,screened=this.players.some(q=>!q.goalie&&q.team===0&&Math.abs(q.x-p.x)<9&&Math.abs(q.z-p.z)<1.6);p.readTimer=(p.readTimer??0)-dt;if(p.readTimer<=0||!Number.isFinite(p.readZ)){p.readTimer=mercy?(screened?.025:.005):screened?.075:.025;const depth=clamp(Math.min((k.x-10)*.12,(50-k.x)*.30),0,3.3);p.readX=shot?49.1:49.8-depth;p.readZ=shot?clamp(k.z+k.vz*arrival,-3.7,3.7):clamp(k.z*(.25+depth*.052)+(k.vz||0)*.065,-4,4);p.butterfly=shot&&arrival<.36&&k.y<1.7;const high=shot&&k.y+k.vy*Math.min(arrival,.15)>1.35;p.glove=high&&p.readZ<p.z?1:0;p.blocker=high&&p.readZ>=p.z?1:0;}const top=mercy?24:14.2;p.vz+=clamp((p.readZ-p.z)*(mercy?22:11)-p.vz,-top*(mercy?11:7)*dt,top*(mercy?11:7)*dt);p.vz=clamp(p.vz,-top,top);p.z=clamp(p.z+p.vz*dt,-5,5);p.x+=clamp((p.readX-p.x)*(mercy?10:5)*dt,-(mercy?13:7)*dt,(mercy?13:7)*dt);const yaw=Math.atan2(k.z-p.z,-Math.max(4,p.x-k.x));p.fx=Math.cos(yaw);p.fz=Math.sin(yaw);return;}const dir=p.team===0?1:-1,k=this.puck,arrival=(p.x-k.x)/(k.vx||.001);p.readTimer=(p.readTimer??0)-dt;if(p.readTimer<=0){const screened=this.players.some(q=>!q.goalie&&Math.abs(q.x-p.x)<14&&Math.abs(q.z-p.z)<2);p.readTimer=screened?.22:.09;p.readZ=clamp(k.z+(arrival>0&&arrival<1?k.vz*arrival:k.z*-.35),-3.7,3.7);p.readX=-dir*(Math.abs(k.x)<35?48:49.5);p.butterfly=k.owner===null&&arrival>0&&arrival<.3&&k.y<1.4;}
 const speed=({rookie:7,pro:10,allstar:12,hell:12,nomercy:12}[this.settings.difficulty]||10)*(p.team===0?1:skill);p.vz+=clamp((p.readZ-p.z)*6-p.vz,-speed*5*dt,speed*5*dt);p.vz=clamp(p.vz,-speed,speed);p.z=clamp(p.z+p.vz*dt,-5.5,5.5);p.x+=(p.readX-p.x)*Math.min(1,dt*3);const yaw=Math.atan2(k.z-p.z,Math.max(4,(k.x-p.x)*dir)*dir);p.fx=Math.cos(yaw);p.fz=Math.sin(yaw);}
 manualGoalie(p,dt,input){const was=p.butterfly;super.manualGoalie(p,dt,input);if(was&&!p.butterfly)this.goalieRecovery=.18;if(this.goalieRecovery>0){this.goalieRecovery-=dt;p.vx*=Math.exp(-dt*7);p.vz*=Math.exp(-dt*7);}if(p.slide>0){p.vz*=Math.exp(-dt*1.0);}if(p.x<=-51.1&&p.vx<0)p.vx=0;if(Math.abs(p.z)>=12)p.vz=0;}
 update(dt,input={}){
  if(this.settings.pro&&this.mode==='play'){
   this.selected=this.proId;
   if(this.shiftTime>42){super.changeLine(1);if(this.proId===5)super.changeLine(0);}
   if(this.onBench){
    this.benchRemaining=Math.max(0,this.benchRemaining-dt);input={};
    this.stamina=Math.min(1,this.stamina+dt*.1);
    if(!this.onBench){
     this.lineIndex[0]=this.settings.pro.line-1;this.assignLine(0);this.swapAtGate();
     this.shiftRemaining=this.shiftLength;this.emit('shiftstart');
    }
   }else if(this.proId!==5){
    this.shiftRemaining-=dt;this.proStats.ice+=dt;
    if(this.shiftRemaining<=0)this.changing=true;
    if(this.changing){
     const p=this.players[this.proId],dx=-9-p.x,dz=-26-p.z,n=Math.hypot(dx,dz);
     if(n<2.8||this.shiftRemaining< -7){this.enterBench();input={};}
     else input={x:dx/n,z:dz/n,lookYaw:Math.atan2(dz,dx)};
    }
   }else if(this.proId===5){this.proStats.ice+=dt;}
  }
  super.update(dt,input);
  if(this.settings.pro){
   this.selected=this.proId;
   this.proStats.saves=this.proId===5?this.stats.saves[0]:0;
   if(this.mode==='play'&&this.proId!==5&&!this.onBench){
    this.stamina=Math.min(this.stamina,.35+.65*clamp(this.shiftRemaining/this.shiftLength,0,1));
   }
  }
 }
}




