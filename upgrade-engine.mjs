import {ICE,bladeTarget} from './physics.mjs?v=winblade2';
import {HockeyGame,clamp} from './engine.mjs?v=winblade2';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const SHOTS=['wrist','slap','snap'];
export class HockeyGamePlus extends HockeyGame {
 start(settings={},rosters=null){
  this.pendingHit=null;this.delayedPenalty=null;this.saveClip=null;this.savePending=false;this.lastSaveReplay=-Infinity;this.drawSide=0;this.training=null;this.customPlayer=null;this.penalties=[];this.ruleMessage='';this.icing=null;this.faceoffTap=null;this.shotType='wrist';this.aimZ=0;this.aimHeight=1.8;this.replayFrames=[];this.replay=null;this.drill=null;this.lastPass=null;this.diveTime=0;
  super.start(settings,rosters);this.matchType=settings.matchType??'exhibition';
  if(settings.customPlayer?.enabled){this.customPlayer={...settings.customPlayer};this.applyCustom();}else this.customPlayer=null;
  if(['shootout','goaliePractice','shooting','passing','skating'].includes(this.matchType)){
   this.drill={type:this.matchType,attempt:0,total:this.matchType==='goaliePractice'?12:10,success:0,time:0,stage:'ready',turn:0,attempts:[0,0],goals:[0,0],gate:0};if(settings.practiceTheme==='inferno')this.drill.total=6;if(settings.practiceTheme==='storm')this.drill.total=16;this.beginAttempt();
  }
 }
 switchPlayer(){if(this.drill&&this.drill.type!=='passing')return;super.switchPlayer();}
 changeLine(team=0){if(this.drill)return false;return super.changeLine(team);}
 applyCustom(){const p=this.players[this.proSlot?.()??(this.settings.playerMode==='goalie'?5:0)];if(!p||!this.customPlayer)return;Object.assign(p,{...this.customPlayer,custom:true,nhlId:-1,lastName:this.customPlayer.name,role:p.goalie?'G':['C','LW','RW','LD','RD'][p.slot]});this.selected=p.id;this.rosterVersion++;}
 assignLine(team){super.assignLine(team);if(team===0&&this.customPlayer&&!this.onBench)this.applyCustom();}
 faceoff(announce=true,zone={x:0,z:0}){super.faceoff(announce,zone);this.faceoffTap=null;this.icing=null;this.applyPenalties();}
 applyPenalties(){for(const p of this.players)p.active=!(this.penalties??[]).some(n=>n.id===p.id&&n.time>0);if(!this.settings.pro&&this.players[this.selected]?.active===false)this.selected=this.players.find(p=>p.team===0&&!p.goalie&&p.active)?.id??5;}
 drawFaceoff(){if(this.mode!=='faceoff'||this.settings.playerMode==='goalie')return false; if(this.faceoffTap===null){this.faceoffTap=this.phaseTimer;this.emit('drawtiming',{good:this.phaseTimer<=.32&&this.phaseTimer>=0});}return true;}
 whistle(message,zone){this.ruleMessage=message;this.faceoff(true,zone);this.emit('whistle',{message});}
 physicalHit(p,victim,approach){
  if(this.settings.pro&&!this.onBench&&p.id===this.proId)this.proStats.hits++;
  if(p.custom&&p.style==='power'&&p.checkIntent>0){victim.stun=Math.max(victim.stun,.35);}
  if(this.settings.rules&&!this.training&&!this.drill&&!this.delayedPenalty&&p.checkIntent>0&&this.penalties.filter(n=>n.team===p.team).length<2&&dist(victim,this.puck)>5)this.pendingHit={p,zone:{x:p.team===0?-36:36,z:p.z>=0?12:-12}};
 }
 resolvePendingHit(){
  if(this.pendingHit&&!this.delayedPenalty){this.delayedPenalty={...this.pendingHit,until:this.elapsed+4};this.pendingHit=null;this.emit('delayedpenalty',{team:this.delayedPenalty.p.team,playerName:this.delayedPenalty.p.name});}
  const h=this.delayedPenalty;if(!h)return false;
  if(this.puck.lastTeam!==h.p.team&&this.elapsed<h.until)return false;
  this.delayedPenalty=null;this.pendingHit=null;const p=h.p;this.stats.penalties[p.team]++;this.penalties.push({id:p.id,team:p.team,time:30});this.whistle('INTERFERENCE · 30 SECOND MINOR',h.zone);this.emit('penalty',{team:p.team,player:p.id,playerName:p.name});return true;}
 check(p=this.players[this.selected]){return super.check(p);}

 move(p,ax,az,dt,speed=16){
  if(p.active===false)return;const profile=p.custom?p.style:null;super.move(p,ax,az,dt,speed*(profile==='speedster'?1.1:profile==='power'?.96:1));
 }
 ai(p,dt){if(p.active===false||this.training)return;if(this.drill?.type==='passing'||this.drill?.type==='goaliePractice'&&!p.goalie){this.move(p,0,0,dt,0);return;}super.ai(p,dt);}
 shoot(power=.45,p=this.players[this.selected]){return super.shoot(power,p);}
 pass(p=this.players[this.selected],input={}){if(this.mode==='faceoff')return this.drawFaceoff();return super.pass(p,input);}
 gainPuck(p){return super.gainPuck(p);}
 freezePuck(p=this.players[5]){return super.freezePuck(p);}
 freezeContact(p){if(this.training){this.puck.vx=this.puck.vz=this.puck.vy=0;return true;}if(this.drill?.type==='goaliePractice'){this.finishAttempt(false);return true;}return super.freezeContact(p);}
 goalieAction(action){if(action==='dive'&&this.mode==='play'&&this.settings.playerMode==='goalie'&&this.stamina>.4){const p=this.players[5];p.slide=.45;p.diving=true;p.vz=(this.lastInput?.x<0?-1:1)*17;this.stamina-=.4;this.diveTime=.45;this.emit('slide');return true;}return super.goalieAction(action);}
 manualGoalie(p,dt,input){super.manualGoalie(p,dt,input);if(this.diveTime>0){this.diveTime-=dt;p.butterfly=false;p.diving=this.diveTime>0;}}
 updatePuck(dt){const saves=this.stats.saves[0]+this.stats.saves[1];const old={x:this.puck.x,z:this.puck.z,lastOwner:this.puck.lastOwner};super.updatePuck(dt);if(!this.training&&!this.drill&&this.settings.replays!==false&&this.mode==='play'&&this.stats.saves[0]+this.stats.saves[1]>saves&&this.replayFrames.length>15&&this.elapsed-(this.lastSaveReplay??-Infinity)>15){this.lastSaveReplay=this.elapsed;this.saveClip=[...this.replayFrames.slice(-80),this.capture()];this.savePending=true;}if(this.puck.lastOwner!==old.lastOwner&&this.icing?.team!==this.puck.lastTeam)this.icing=null;if(this.mode!=='play')return;
  const k=this.puck;
  if(this.settings.rules&&!this.drill){const team=k.owner!==null?this.players[k.owner].team:k.lastTeam;if(team!==null&&team!==undefined){const dir=team===0?1:-1;
   if(old.x*dir<=22&&k.x*dir>22&&this.players.some(p=>p.active!==false&&p.team===team&&!p.goalie&&p.id!==k.lastOwner&&p.x*dir>23)){this.whistle('OFFSIDE',{x:18*dir,z:Math.sign(k.z||1)*12});return;}
   if(this.icing&&this.icing.team===team&&this.icing.startX*dir<0&&old.x*dir<52&&k.x*dir>=52&&Math.abs(k.z)>ICE.goalHalf+.4&&!this.penalties.some(p=>p.team===team)){this.whistle('ICING',{x:-36*dir,z:Math.sign(k.z||1)*12});return;}
  }}
 }
 goal(team){
  if(this.training){this.training.goal=team;this.puck.owner=null;this.puck.vx=this.puck.vz=this.puck.vy=0;this.puck.lock=1;this.emit('trainingGoal',{team});return;}
  if(this.drill){if(this.drill.stage!=='live')return;this.drill.goals[team]++;this.score[team]++;if(this.drill.type==='shooting'&&team===0&&Math.abs(this.puck.z-this.target.z)<1.65)this.drill.success++;this.finishAttempt(team===0);this.emit('goal',{team,score:[...this.score]});return;}
  if(this.mode!=='play')return;
  // A power-play goal releases the oldest opposing minor.
  const own=this.penalties.filter(n=>n.team===team).length,other=this.penalties.filter(n=>n.team!==team);if(other.length>own){this.penalties.splice(this.penalties.indexOf(other[0]),1);this.applyPenalties();}
  const frames=this.replayFrames?.slice(-180)??[];super.goal(team);if(this.settings.replays!==false&&frames.length>12){this.replay={frames,time:0,live:this.capture()};this.mode='replay';this.emit('replay');}
 }
 capture(){return{players:this.players.map(p=>({x:p.x,z:p.z,vx:p.vx,vz:p.vz,fx:p.fx,fz:p.fz,skate:p.skate,butterfly:p.butterfly,stun:p.stun,action:p.action,blade:p.blade?{...p.blade}:null,brokenStick:!!p.brokenStick,stickFlex:p.stickFlex||0,glove:p.glove,blocker:p.blocker})),puck:{...this.puck}};}
 pose(frame){this.players.forEach((p,i)=>Object.assign(p,frame.players[i]));Object.assign(this.puck,frame.puck);}
 skipReplay(){if(!this.replay)return;const resume=this.replay.resume;this.pose(this.replay.live);this.replay=null;this.replayFrames=[];if(resume){this.mode='play';return;}this.mode='goal';this.phaseTimer=1.3;}
 beginAttempt(){
  const d=this.drill;if(!d)return;this.shiftTime=0;this.lastPass=null;d.shotTaken=false;d.attempt++;d.time=0;d.stage='ready';this.mode='faceoff';this.phaseTimer=1.5;this.charge=0;this.stamina=1;this.setupPlayers();
  const keeper=d.type==='goaliePractice',away=d.type==='shootout'&&d.turn===1;
  const active=keeper||away?[5,6]:d.type==='passing'?[0,1,2,3,4]:d.type==='skating'?[0]:[0,11];
  for(const p of this.players){p.active=active.includes(p.id);p.x=p.goalie?(p.team===0?-49:49):p.team===0?-20:20;p.z=0;p.cooldown=0;}
  this.selected=keeper?5:0;const carrier=this.players[keeper||away?6:0];
  if(keeper){carrier.x=-8;carrier.z=(this.random()-.5)*(this.settings.practiceTheme==='storm'?46:34);}
  if(d.type==='passing')this.players.filter(p=>p.team===0&&!p.goalie).forEach((p,i)=>{p.x=-20+i*9;p.z=i%2?14:-12;});
  if(d.type==='skating'){this.gates=[[-20,-15],[0,15],[20,-15],[38,10],[25,20],[0,-20],[-25,12],[-40,0]];this.selected=0;}
  this.puck.owner=null;this.puck.lastOwner=null;this.puck.lastTeam=null;this.puck.x=carrier.x+(carrier.team===0?2.55:-2.55);this.puck.z=carrier.z;d.fired=false;this.puck.y=.23;this.puck.vx=this.puck.vz=this.puck.vy=0;this.puck.lock=0;this.puck.shot=false;this.target={z:(d.attempt%2?1:-1)*(ICE.goalHalf-.85)};if(this.settings.practiceTheme==='aurora')this.gates=[[-25,-18],[-12,18],[0,-18],[12,18],[28,-18],[40,18],[15,0],[-35,0]];if(this.settings.practiceTheme==='ocean')this.players.filter(p=>p.team===0&&!p.goalie).forEach((p,i)=>{p.x=-32+i*15;p.z=i%2?20:-20;});this.rosterVersion++;
 }
 finishAttempt(scored=false){const d=this.drill;if(!d||d.stage==='pause'||d.stage==='done')return;
  if(d.type==='goaliePractice'&&!scored&&this.score[1]===d.conceded&&this.stats.saves[0]>(d.savedAtStart??0))d.success++;d.stage='pause';this.phaseTimer=1.4;this.mode='frozen';
  if(d.type==='shootout'){d.attempts[d.turn]++;d.turn=1-d.turn;}
 }
 updateDrill(dt,input){const d=this.drill;
  if(d.stage==='pause'){
   this.phaseTimer-=dt;if(this.phaseTimer>0)return;
   const finished=d.type==='shootout'?d.attempts[0]>=3&&d.attempts[0]===d.attempts[1]&&d.goals[0]!==d.goals[1]:d.type==='skating'?d.gate>=8||d.time>=60:d.type==='passing'?d.success>=10||d.time>=60:d.attempt>=d.total;
   if(finished){d.stage='done';this.mode='final';this.emit('final');return;}if(d.type==='passing'){d.stage='live';this.mode='play';return;}this.beginAttempt();return;
  }
  if(this.mode==='faceoff'){this.phaseTimer-=dt;if(this.phaseTimer<=0){this.mode='play';d.stage='live';d.conceded=this.score[1];d.savedAtStart=this.stats.saves[0];this.emit('puckdrop');}return;}
  if(this.mode!=='play')return;d.time+=dt;this.clock=Math.max(0,(d.type==='skating'||d.type==='passing'?60:this.settings.practiceTheme==='inferno'?8:12)-d.time);
  // Keep base regulation/intermission logic out of drills.
  const clock=this.clock;this.clock=999;this.shiftTime=0;if(d.type==='shootout'){this.selected=0;if(d.turn===1)input={};}super.update(dt,input);this.clock=clock;
  if(d.stage==='pause')return;
  if(d.type==='goaliePractice'){
   const shooter=this.players[6];if(!d.fired&&d.time>.8){d.fired=true;const k=this.puck,g=this.players[5],target=(this.random()-.5)*6.1,t=.54;Object.assign(k,{owner:null,x:shooter.x-2,z:shooter.z,y:.23,vx:(g.x-shooter.x+2)/t,vz:(target-shooter.z)/t,vy:(.9+16.1*t*t)/t,lastOwner:6,lastTeam:1,shot:true});this.stats.shots[1]++;this.emit('shot',{team:1,player:6,playerName:shooter.name});}
   if(d.time>5||(d.fired&&this.puck.vx>3)){this.finishAttempt(false);}
  }else if(d.type==='skating'){
   const gate=this.gates[d.gate];if(gate&&Math.hypot(this.players[0].x-gate[0],this.players[0].z-gate[1])<4){d.gate++;d.success++;this.emit('gate');}
   if(d.gate>=8||d.time>=60)this.finishAttempt();
  }else if(d.type==='passing'){if(d.time>=60||d.success>=10)this.finishAttempt();}
  else if(d.type==='shootout'&&d.shotTaken&&this.puck.owner===null&&((d.turn===0&&this.puck.vx<0)||(d.turn===1&&this.puck.vx>0)||Math.abs(this.puck.x)>55)){this.finishAttempt();}
  else if(d.time>=(this.settings.practiceTheme==='inferno'?8:12)||(this.puck.owner!==null&&this.players[this.puck.owner].goalie))this.finishAttempt();
 }
 update(dt,input={}){
  if(this.mode==='play'&&this.savePending){this.savePending=false;this.replay={frames:this.saveClip,time:0,live:this.capture(),resume:true};this.mode='replay';}
  if(this.mode==='replay'){this.replay.time+=dt*(this.replay.rate??1);const i=Math.floor(this.replay.time*30);if(i>=this.replay.frames.length)this.skipReplay();else this.pose(this.replay.frames[i]);return;}
  if(['menu','intro','paused','intermission','final'].includes(this.mode))return;
  if(this.training){this.aimZ=Number.isFinite(input.mouseAimZ)?clamp(input.mouseAimZ,-4.35,4.35):this.aimZ;this.aimHeight=Number.isFinite(input.mouseAimHeight)?input.mouseAimHeight:this.aimHeight;this.clock=999;this.shiftTime=0;super.update(dt,{...input,aim:this.aimZ});return;}
  if(this.drill){this.aimZ=Number.isFinite(input.mouseAimZ)?clamp(input.mouseAimZ,-4,4):clamp(this.aimZ+(input.aimDirection??0)*dt*6,-4,4);this.aimHeight=Number.isFinite(input.mouseAimHeight)?clamp(input.mouseAimHeight,.35,3.2):clamp(this.aimHeight+(input.aimVertical??0)*dt*3,.35,3.2);this.updateDrill(dt,{...input,aim:this.aimZ});return;}
  if(this.mode==='play'){
   for(const n of this.penalties??[])n.time-=dt;this.penalties=(this.penalties??[]).filter(n=>n.time>0);this.applyPenalties();
   this.aimZ=Number.isFinite(input.mouseAimZ)?clamp(input.mouseAimZ,-4,4):clamp(this.aimZ+(input.aimDirection??0)*dt*6,-4,4);this.aimHeight=Number.isFinite(input.mouseAimHeight)?clamp(input.mouseAimHeight,.35,3.2):clamp(this.aimHeight+(input.aimVertical??0)*dt*3,.35,3.2);
  }
  const prev=this.mode;super.update(dt,{...input,aim:this.aimZ});
  if(prev==='faceoff'&&this.mode==='play'){
   this.drawSide=0;// The first actual blade touch wins the timed faceoff contest.
   this.puck.owner=null;this.ruleMessage='';
  }
  if(this.mode==='play'){this.recordTime=(this.recordTime??0)+dt;if(this.recordTime>=1/60){this.recordTime=0;this.replayFrames.push(this.capture());if(this.replayFrames.length>180)this.replayFrames.shift();}}
 }
}




