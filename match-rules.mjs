import {HockeyGame as Core,clamp} from './engine.mjs?v=dread1';
import {aiIntensity} from './team-ai.mjs?v=dread1';
import {ICE,bladeTarget} from './physics.mjs?v=dread1';
export const OT_SECONDS=180;
export function shootoutWinner(attempts,goals){
 if(attempts[0]<3||attempts[1]<3){for(const t of [0,1])if(goals[t]>goals[1-t]+Math.max(0,3-attempts[1-t]))return t;return null;}
 return attempts[0]===attempts[1]&&goals[0]!==goals[1]?(goals[0]>goals[1]?0:1):null;
}
export function withMatchRules(Base){return class extends Base{
 start(settings={},rosters){this.shootout=null;this.shootoutResult=null;this.outOfBoundsDraw=false;const difficulty=['rookie','pro','allstar','hell','nomercy','pleasedont'].includes(settings.difficulty)?settings.difficulty:'hell';const dread=difficulty==='pleasedont';super.start({...settings,difficulty,...(dread?{rules:false,replays:false}:{}),teamIntensity:settings.teamIntensity||[{},{}]},rosters);}
 get noRulesMode(){return this.settings?.difficulty==='pleasedont'&&!this.drill&&!this.training;}
 faceoff(announce=true,zone={x:0,z:0}){if(this.noRulesMode&&!this.outOfBoundsDraw){super.faceoff(false,zone);this.mode='play';this.phaseTimer=0;this.waitingDraw=false;this.draw=null;return;}super.faceoff(announce,zone);}
 whistle(message,zone){if(!this.noRulesMode)return super.whistle(message,zone);if(message!=='PUCK OUT OF PLAY')return;this.outOfBoundsDraw=true;try{return super.whistle(message,zone);}finally{this.outOfBoundsDraw=false;}}
 resolvePendingHit(){if(this.noRulesMode){this.pendingHit=this.delayedPenalty=null;return false;}return super.resolvePendingHit();}

 nextPeriod(){
  if(this.mode!=='intermission')return;
  if(this.period===4){if(this.score[0]===this.score[1])this.startShootout();else{this.mode='final';this.emit('final');}return;}
  super.nextPeriod();if(this.period===4){this.clock=OT_SECONDS;this.applyPenalties();this.emit('overtime');}
 }
 applyPenalties(){
  super.applyPenalties();if(this.period!==4||this.drill)return;
  const penalties=[0,1].map(t=>(this.penalties||[]).filter(n=>n.team===t&&n.time>0).length);
  for(const t of [0,1]){
   const available=this.players.filter(p=>p.team===t&&!p.goalie&&p.active);
   const pro=t===0&&this.settings.pro&&this.proId!==5?this.proId%6:null;
   const order=[0,1,3,2,4];if(pro!==null&&pro!==undefined&&!order.slice(0,3).includes(pro)){order[1]=pro;order[order.lastIndexOf(pro)]=1;}
   const target=Math.min(5,3+Math.max(0,penalties[1-t]-penalties[t]));
   const ids=order.map(slot=>available.find(p=>p.slot===slot)).filter(Boolean).slice(0,target).map(p=>p.id);
   for(const p of this.players.filter(p=>p.team===t))p.active=p.goalie||ids.includes(p.id);
  }
  if(!this.players[this.selected]?.active)this.selected=this.players.find(p=>p.team===0&&!p.goalie&&p.active)?.id??5;
 }
 goalie(p,dt){
  const k=this.puck,dir=p.team===0?1:-1,f=aiIntensity(this,p.team,'goalie')*({rookie:.53,pro:.72,allstar:.86,hell:1,nomercy:1.32,pleasedont:p.team===1?2.02:1.32}[this.settings.difficulty]||1),arrival=(p.x-k.x)/(k.vx||.001);
  const shot=k.vx*dir<0&&arrival>0&&arrival<1.1,screen=this.players.some(q=>q.active!==false&&!q.goalie&&q.team!==p.team&&Math.abs(q.x-p.x)<9&&Math.abs(q.z-p.z)<1.6);
  p.readTimer=(p.readTimer??0)-dt;
  if(p.readTimer<=0||!Number.isFinite(p.readZ)){p.readTimer=(this.shootout?.fired?.16:screen?.075:.025)/f;const depth=clamp(Math.min((k.x*-dir-10)*.12,(50+k.x*dir)*.30),0,3.3);p.readX=-dir*(this.shootout?49.7:shot?49.1:49.8-depth);p.readZ=shot?clamp(k.z+k.vz*arrival,-3.7,3.7):clamp(k.z*(.25+depth*.052)+(k.vz||0)*.065,-4,4);p.butterfly=shot&&arrival<.36&&k.y<1.7;}
  const top=14.2*f;p.vz+=clamp((p.readZ-p.z)*11*f-p.vz,-top*7*dt,top*7*dt);p.vz=clamp(p.vz,-top,top);p.z=clamp(p.z+p.vz*dt,-5,5);p.x+=clamp((p.readX-p.x)*5*f*dt,-7*f*dt,7*f*dt);p.fx=dir;p.fz=clamp((k.z-p.z)*.03,-.5,.5);
 }
 startShootout(){
  this.shootout={attempts:[0,0],goals:[0,0],history:[[],[]],turn:0,stage:'ready',time:0,originalRole:this.settings.playerMode,regulation:[...this.score],watch:false,fired:false};
  this.period=5;this.penalties=[];this.pendingHit=this.delayedPenalty=null;this.replay=null;this.savePending=false;this.benchRemaining=0;this.changing=false;
  this.drill={type:'shootout',matchShootout:true,attempts:this.shootout.attempts,goals:this.shootout.goals,turn:0,stage:'ready',shotTaken:false};
  this.beginShootoutAttempt();
 }
 beginShootoutAttempt(){
  const s=this.shootout,t=s.turn,dir=t===0?1:-1,skater=t*6,keeper=(1-t)*6+5;
  s.stage='ready';s.time=0;s.fired=false;s.watch=this.settings.manager||(s.originalRole==='goalie'?t===0:t===1);s.savedAtStart=this.stats.saves[1-t];s.progress=0;
  this.settings.playerMode=s.originalRole==='goalie'&&t===1?'goalie':'skater';
  this.drill.turn=t;this.drill.stage='ready';this.drill.shotTaken=false;this.setupPlayers();
  const cpu=t===1||s.watch,launchX=cpu?34+this.random()*3:20,launchZ=cpu?(this.random()<.5?-1:1)*(2.5+this.random()*2):0;
  const shooter=this.players[skater],candidates=(this.rosters[t]||[]).filter(p=>p.position!=='G');
  const choice=candidates[s.attempts[t]%Math.max(1,candidates.length)];if(choice)Object.assign(shooter,{nhlId:choice.id,name:choice.name,lastName:choice.lastName,number:choice.number,hand:choice.hand,ovr:choice.ovr??82});
  for(const p of this.players){p.active=p.id===skater||p.id===keeper;p.x=p.goalie?(p.team===0?-49:49):dir*launchX;p.z=p.goalie?0:launchZ;p.vx=p.vz=0;p.fx=p.team===0?1:-1;p.fz=0;p.blade=p.prevBlade=p.aiBlade=null;p.readTimer=0;}
  this.selected=t===0?0:5;this.stamina=1;this.charge=0;this.draw=null;this.waitingDraw=false;this.shiftTime=0;this.lastPass=null;
  Object.assign(this.puck,{x:dir*(launchX+2.45),z:launchZ,y:.23,vx:0,vz:0,vy:0,owner:null,lastOwner:null,lastTeam:t,shot:false,lock:0,passTarget:null});
  this.mode='faceoff';this.phaseTimer=1.7;this.clock=12;this.rosterVersion++;this.emit('shootoutattempt',{team:t,attempt:s.attempts[t]+1,watch:s.watch});
 }
 finishShootoutAttempt(scored){
  const s=this.shootout;if(!s||s.stage!=='live')return;
  const t=s.turn;s.attempts[t]++;s.history[t].push(!!scored);if(scored)s.goals[t]++;
  s.stage='pause';this.drill.stage='pause';this.mode='frozen';this.phaseTimer=1.35;this.charge=0;Object.assign(this.puck,{vx:0,vz:0,vy:0,owner:null,shot:false});this.emit('shootoutresult',{team:t,scored,goals:[...s.goals],attempts:[...s.attempts]});
 }
 finishShootout(winner){
  const s=this.shootout;this.shootoutResult={winner,goals:[...s.goals],attempts:[...s.attempts],history:s.history.map(x=>[...x])};
  this.score=[...s.regulation];this.score[winner]++;this.settings.playerMode=s.originalRole;this.drill=null;this.shootout=null;this.mode='final';this.emit('final');
 }
 goal(team){if(this.shootout){const s=this.shootout;if(s.stage==='live'){this.finishShootoutAttempt(team===s.turn);if(team===s.turn)this.emit('goal',{team,score:[...this.score],scorerName:this.players[team*6]?.name});}return;}return super.goal(team);}
 freezeContact(p){if(this.shootout){this.finishShootoutAttempt(false);return true;}if(this.noRulesMode)return false;return super.freezeContact(p);}
 shoot(power,p){if(this.shootout?.watch)return false;return super.shoot(power,p);}
 pass(p,input){if(this.shootout?.watch)return false;return super.pass(p,input);}
 goalieAction(action){if(this.shootout?.watch)return false;return super.goalieAction(action);}
 ai(p,dt){
  const s=this.shootout;if(!s||p.goalie||p.team!==s.turn)return super.ai(p,dt);
  const d=p.team===0?1:-1,k=this.puck;
  // CPU shooters execute a contact-range shot, then the normal puck and goalie
  // collision solver determines its result. Human shooters retain mouse physics.
  p.fx=d;p.fz=0;p.aiBlade=bladeTarget(p,0,.2,0,0);
  if(!s.fired&&s.time>.60&&Math.hypot(p.x-k.x,p.z-k.z)<3.5){s.fired=true;const f=aiIntensity(this,p.team,'offence'),speed=({rookie:35,pro:41,allstar:46,hell:49,nomercy:56,pleasedont:p.team===1?71:56}[this.settings.difficulty]||49)+13*f,goalX=(ICE.goalX+.25)*d,keeper=this.players[(1-p.team)*6+5],target=(keeper.z>0?-1:1)*(this.random()<.30?1.1+this.random()*.8:2.15+this.random()*.23),flight=Math.abs(goalX-k.x)/speed;keeper.readTimer=.20/aiIntensity(this,keeper.team,'goalie');Object.assign(k,{vx:speed*d,vz:(target-k.z)/flight,vy:(1.65+this.random()*.95+16.1*flight*flight)/flight,lastOwner:p.id,lastTeam:p.team,shot:true});this.drill.shotTaken=true;this.stats.shots[p.team]++;this.emit('shot',{team:p.team,player:p.id,playerName:p.name});}
 }
 update(dt,input={}){
  const s=this.shootout;if(!s)return super.update(dt,input);
  if(['paused','menu','final'].includes(this.mode))return;
  if(s.stage==='pause'){this.phaseTimer-=dt;if(this.phaseTimer<=0){const winner=shootoutWinner(s.attempts,s.goals);if(winner!==null)this.finishShootout(winner);else{s.turn=1-s.turn;this.beginShootoutAttempt();}}return;}
  if(s.stage==='ready'){this.phaseTimer-=dt;if(this.phaseTimer<=0){s.stage=this.drill.stage='live';this.mode='play';this.emit('puckdrop');}return;}
  s.time+=dt;this.clock=999;this.shiftTime=0;const pro=this.settings.pro;this.settings.pro=null;try{Core.prototype.update.call(this,dt,s.watch?{}:input);}finally{this.settings.pro=pro;this.clock=Math.max(0,12-s.time);}
  if(s.stage!=='live')return;const k=this.puck,d=s.turn===0?1:-1;const recorded=this.drill.shotTaken;
  if(s.time>=12||this.stats.saves[1-s.turn]>s.savedAtStart||recorded&&(k.vx*d<-2||Math.abs(k.x)>55||Math.hypot(k.vx,k.vz)<2&&s.time>1.5))this.finishShootoutAttempt(false);
 }
};}
