import {aiIntensity,attacking} from './team-ai.mjs?v=dread1';
import {resetTactics,updateTactics,tacticalAI,beginDraw,drawBlade} from './tactics.mjs?v=dread1';
import {ICE,bladeTarget,setBlade,skating,bodyContacts,stepPuck,stickContacts} from './physics.mjs?v=dread1';
import {cardFactor} from './dynasty-engine.mjs?v=rink27';
import { TEAMS } from './teams.mjs?v=rink27';
export { TEAMS };
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const norm=(x,z)=>{const m=Math.hypot(x,z);return m>.001?{x:x/m,z:z/m}:{x:0,z:0}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class HockeyGame {
  constructor({random=Math.random,onEvent=()=>{}}={}) {
    this.random=random; this.onEvent=onEvent; this.mode='menu'; this.elapsed=0;
    this.players=[];this.puck={x:0,z:0,y:.23,vx:0,vz:0,vy:0,owner:null,spin:0,lock:0,lastTeam:null};
    this.settings={home:0,away:1,difficulty:'hell',periodLength:60,playerMode:'skater'};
    this.rosters=[[],[]];this.lineIndex=[0,0];this.rosterVersion=0;this.shiftTime=0;this.lastInput={};this.freezeZone={x:-36,z:12};
    this.stats={shots:[0,0],hits:[0,0],saves:[0,0],penalties:[0,0]};this.score=[0,0];this.period=1;this.clock=60;
    this.selected=0;this.phaseTimer=0;this.charge=0;this.stamina=1;this.message='';this.lastGoal=null;
    this.setupPlayers();this.faceoff(false);this.mode='menu';
  }
  emit(type,data={}) { this.onEvent({type,...data}); }
  start(settings={},rosters=null) {
    this.settings={...this.settings,...settings};if(rosters)this.rosters=rosters.map(r=>structuredClone(r));this.lineIndex=[0,0];this.shiftTime=0; this.clock=this.settings.periodLength;
    this.score=[0,0];this.period=1;this.stats={shots:[0,0],hits:[0,0],saves:[0,0],penalties:[0,0]};
    this.elapsed=0;this.opponentRead={left:0,right:0,rush:0,shot:0,pass:0};this.stamina=1;this.charge=0;this.remotePlayer=6;this.remoteInput=null;this.setupPlayers();this.faceoff();this.emit('start');
  }
  setupPlayers() {
    this.players=[];
    for(let t=0;t<2;t++)for(let i=0;i<6;i++)this.players.push({id:t*6+i,team:t,role:i===5?'G':['C','LW','RW','LD','RD'][i],slot:i,goalie:i===5,x:0,z:0,vx:0,vz:0,fx:t===0?1:-1,fz:0,stun:0,cooldown:0,decision:.2+i*.1,skate:0,action:0,number:i+1,name:i===5?'Goalie':'Skater',lastName:'',nhlId:null,butterfly:false,slide:0,glove:0,holdTime:0});
    this.assignLine(0);this.assignLine(1);
  }
  assignLine(team) {
    const roster=this.rosters[team]??[];if(!roster.length)return;
    let forwards=roster.filter(p=>!['D','G'].includes(p.position)),defense=roster.filter(p=>p.position==='D'),goalies=roster.filter(p=>p.position==='G');
    const preferred=this.settings[team===0?'homeSkater':'awaySkater'],keeper=this.settings[team===0?'homeGoalie':'awayGoalie'];
    const promote=(arr,id)=>{const i=arr.findIndex(p=>p.id===id);return i>0?[arr[i],...arr.slice(0,i),...arr.slice(i+1)]:arr;};
    forwards=promote(forwards,preferred);defense=promote(defense,preferred);goalies=promote(goalies,keeper);
    const skaters=roster.filter(p=>p.position!=='G');if(!forwards.length)forwards=skaters;if(!defense.length)defense=skaters;
    for(let i=0;i<6;i++){
      const pool=i<3?forwards:i<5?defense:goalies;
      const offset=i<3?this.lineIndex[team]*3+i:i<5?this.lineIndex[team]*2+i-3:0;
      const data=pool[offset%pool.length];if(!data)continue;const p=this.players[team*6+i];
      Object.assign(p,{nhlId:data.id,name:data.name,lastName:data.lastName,number:data.number??'–',hand:data.hand,height:data.height,weight:data.weight,rosterPosition:data.position,ovr:data.ovr??82,cardSlot:data.cardSlot??null,cardId:data.cardId??null});
    }
    this.rosterVersion++;
  }
  changeLine(team=0){
    if(!['play','faceoff','paused'].includes(this.mode))return false;
    if(this.puck.owner!==null&&this.players[this.puck.owner].team===team){this.emit('lineblocked');return false;}
    this.lineIndex[team]++;this.assignLine(team);for(const p of this.players.filter(q=>q.team===team)){p.aiPlay=p.aiStroke=p.aiCatch=null;p.aiKind=null;p.brokenStick=false;p.stickWear=0;if(this.mode==='play'&&!p.goalie&&p.active!==false&&!this.settings.pro){p.x=-9+p.slot*1.9;p.z=team===0?-25:25;p.vx=0;p.vz=team===0?5:-5;p.blade=p.prevBlade=null;p.lineEntering=.65;}}this.shiftTime=0;this.emit('linechange',{team,line:this.lineIndex[team]+1});return true;
  }
  initialSelected(){if(this.settings.playerMode==='goalie')return 5;return this.players.find(p=>p.team===0&&!p.goalie&&p.nhlId===this.settings.homeSkater)?.id??0;}
  faceoff(announce=true,zone={x:0,z:0}) {
    const slots=[[-2.65,0],[-9,-10.5],[-9,10.5],[-19,-6.5],[-19,6.5],[-49,0]];
    const variation=announce?(this.random()-.5)*1.8:0;
    for(const p of this.players){const d=p.team===0?1:-1;p.x=p.goalie?slots[p.slot][0]*d:clamp(slots[p.slot][0]*d+zone.x,-44,44);p.z=p.goalie?0:clamp(slots[p.slot][1]+zone.z+(p.slot?variation*(p.slot%2?1:-1):0),-23,23);p.vx=p.vz=0;p.fx=d;p.fz=0;p.stun=0;p.cooldown=0;p.slide=0;p.diving=false;p.butterfly=false;p.holdTime=0;p.blade=p.prevBlade=p.aiBlade=p.strike=null;p.aiSwing=0;p.glove=p.blocker=0;p.strikeLock=0;p.hitLock=0;p.brokenStick=false;p.stickWear=0;p.stickFlex=0;p.lineEntering=0;p.blockEventUntil=0;p.checkIntent=0;}
    Object.assign(this.puck,{x:zone.x,z:zone.z,y:.24,vx:0,vz:0,vy:0,owner:null,spin:0,lock:0,lastTeam:null,lastOwner:null,shot:false,passTarget:null});
    this.selected=this.initialSelected();this.charge=0;this.waitingDraw=false;this.draw=null;this.lastPass=null;resetTactics(this);this.mode='faceoff';this.phaseTimer=2.5;
    if(announce)this.emit('faceoff');
  }
  pause(){ if(['play','faceoff','goal','frozen'].includes(this.mode)){this.resumeMode=this.mode;this.mode='paused';this.charge=0;this.emit('pause');} }
  resume(){ if(this.mode==='paused'){this.mode=this.resumeMode;this.emit('resume');} }
  nextPeriod(){ if(this.mode!=='intermission')return;this.period++;this.clock=this.period>3?180:this.settings.periodLength;this.stamina=1;this.faceoff(); }
  switchPlayer() {
    if(this.settings.playerMode==='goalie'){this.selected=5;return;}
    if(this.puck.owner!==null&&this.players[this.puck.owner].team===0){this.selected=this.puck.owner;return;}
    const skaters=this.players.filter(p=>p.active!==false&&p.team===0&&!p.goalie&&p.id!==this.selected);
    skaters.sort((a,b)=>distance(a,this.puck)-distance(b,this.puck)); if(skaters[0]){this.selected=skaters[0].id;skaters[0].aiPlay=skaters[0].aiStroke=skaters[0].aiCatch=null;skaters[0].aiReceive=false;}
    this.charge=0;this.emit('switch');
  }
  // Key/controller shortcuts move the actual stick through a swing. Mouse play
  // uses continuous motion directly. Neither can launch a puck from a distance.
  shoot(power=.5,p=this.players[this.selected]) {
    if(this.mode!=='play'||!p||p.stun>0||p.strike)return false;
    p.strike={time:0,duration:.25,side:0,power:clamp(power,0,1)};
    return true;
  }
  pass(p=this.players[this.selected],input={}) {
    if(this.mode!=='play'||!p||p.stun>0||p.strike)return false;
    p.strike={time:0,duration:.28,side:input.z<0?-1:1,power:.48};return true;
  }
  release(p){this.puck.owner=null;return false;}
  stickPoke(p=this.players[this.selected]){return this.shoot(.25,p);}
  check(p=this.players[this.selected]) {
    if(this.mode!=='play'||!p||p.cooldown>0||p.stun>0)return false;
    const nightmare=this.settings.difficulty==='pleasedont'&&p.team===1;const relentless=['nomercy','pleasedont'].includes(this.settings.difficulty)&&p.team===1&&!(this.remoteInput&&p.id===this.remotePlayer);const intensity=p.id===this.selected&&!this.onBench&&!this.shootout?.watch?1:aiIntensity(this,p.team,'defence');p.cooldown=(nightmare?.14:relentless?.32:.7)/intensity;p.action=.27;p.checkIntent=.42;p.vx+=p.fx*(nightmare?10:relentless?6.5:4.8)*intensity;p.vz+=p.fz*(nightmare?10:relentless?6.5:4.8)*intensity;
    // Any hit is resolved by contact and relative velocity.
    return false;
  }
  gainPuck(p){this.puck.owner=null;return false;}
  physicalTouch(p,hit,bladeVelocity,kind){
    const k=this.puck,previous=k.lastOwner,changed=previous!==p.id,prevTeam=k.lastTeam;
    if(kind==='stick'&&p.goalie&&k.shot&&prevTeam!==p.team){this.stats.saves[p.team]++;this.emit('save',{team:p.team,manual:p.id===this.selected,shot:true,saveKind:'stick',goalieName:p.name,player:p.id,shooterName:this.players[previous]?.name});k.shot=false;}
    // Deflections must retain the shooter unless they create a new stick play.
    if(kind!=='stick'){
      if(p.goalie){k.shot=false;k.passTarget=null;}
      else if(hit.impulse>3){k.shot=false;if(!(p.blockEventUntil>this.elapsed)){p.blockEventUntil=this.elapsed+.55;this.emit('block',{team:p.team,player:p.id,playerName:p.name});}}
      return;
    }
    k.lastOwner=p.id;k.lastTeam=p.team;k.owner=null;
    const speed=Math.hypot(k.vx,k.vz),swing=Math.hypot(bladeVelocity.x,bladeVelocity.y,bladeVelocity.z);
    if(changed){
      if(this.waitingDraw){this.waitingDraw=false;if(this.draw){this.draw.winner=p.id;this.draw.contactAt=this.draw.age;}this.emit('faceoffwin',{team:p.team,player:p.id,playerName:p.name});}
      if(this.lastPass&&this.lastPass.team===p.team&&this.lastPass.from!==p.id&&this.elapsed-this.lastPass.time<6){
        const from=this.lastPass.from;this.emit('completepass',{team:p.team,player:from,playerName:this.players[from]?.name,target:p.id,targetName:p.name});
        if(this.drill?.type==='passing'&&p.team===0){this.drill.success++;this.drill.stage='pause';this.phaseTimer=.6;this.mode='frozen';}
        if(this.settings.pro&&!this.onBench&&from===this.proId){this.proStats.passes++;this.assistTouch={time:this.elapsed};}
      }
      this.lastPass=null;k.passTarget=null;this.emit('pickup',{team:p.team,player:p.id,playerName:p.name});
      if(prevTeam!==p.team)k.shot=false;
    }
    if(this.draw&&this.draw.age<.62)return;
    if(p.strikeLock>0||hit.impulse<3||swing<5)return;
    const dir=p.team===0?1:-1,travel=(ICE.goalX*dir-k.x)/(k.vx||.0001),cross=k.z+k.vz*travel;
    const intendedShot=(this.settings.manager||p.id!==this.selected)&&p.aiStroke?.kind==='shot';
    const shot=travel>0&&travel<(intendedShot?3.1:2.5)&&Math.abs(cross)<ICE.goalHalf+(intendedShot?6:5)&&speed>(intendedShot?18:23);
    if(shot){
      k.shot=true;k.passTarget=null;p.strikeLock=.40;p.action=.26;this.stats.shots[p.team]++;
      if(this.drill)this.drill.shotTaken=true;
      if(this.settings.pro&&!this.onBench&&p.id===this.proId)this.proStats.shots++;
      this.icing={team:p.team,startX:p.x};
      if(p.team===0&&this.opponentRead){this.opponentRead.shot++;this.opponentRead[k.z<0?'left':'right']++;}this.emit('shot',{team:p.team,power:clamp(speed/90,0,1),player:p.id,playerName:p.name});
    }else if(speed>12){
      p.strikeLock=.30;k.shot=false;
      const mates=this.players.filter(q=>q.active!==false&&q.team===p.team&&q.id!==p.id&&!q.goalie);
      const target=mates.map(q=>{const t=((q.x-k.x)*k.vx+(q.z-k.z)*k.vz)/(speed*speed);return {q,t,gap:Math.hypot(q.x-k.x-k.vx*t,q.z-k.z-k.vz*t)};}).filter(o=>o.t>0&&o.t<3&&o.gap<5.5).sort((a,b)=>a.gap-b.gap)[0];
      const intended=(this.settings.manager||p.id!==this.selected)&&p.aiStroke?.kind==='pass'?mates.find(q=>q.id===p.aiStroke.to):null;
      const mate=target?.q||intended;
      if(mate){this.lastPass={team:p.team,from:p.id,to:mate.id,time:this.elapsed};k.passTarget=mate.id;if(p.team===0&&this.opponentRead)this.opponentRead.pass++;this.emit('pass',{team:p.team,player:p.id,playerName:p.name,target:mate.id,targetName:mate.name});}
      else if(!this.lastPass||this.lastPass.from!==p.id){this.lastPass=null;k.passTarget=null;}
      this.icing={team:p.team,startX:p.x};
    }
    this.emit('stickcontact',{team:p.team,player:p.id,impulse:hit.impulse,speed,loft:k.vy,shot});
  }
  goal(team){
    this.score[team]++;this.lastGoal={team,scorer:this.puck.lastOwner,scorerName:this.players[this.puck.lastOwner]?.name??'',period:this.period};
    this.puck.owner=null;this.puck.vx=0;this.puck.vz=0;this.puck.vy=0;this.mode='goal';this.phaseTimer=3.2;this.charge=0;
    this.emit('goal',{team,score:[...this.score],scorerName:this.lastGoal.scorerName});
  }
  move(p,ax,az,dt,speed=16){
    speed*=cardFactor(p.ovr)*(1+(p.ovrBoost||0));const manual=p.id===this.selected&&!this.onBench,face=manual&&Number.isFinite(this.lastInput.lookYaw)?this.lastInput.lookYaw:null;
    if(face!==null&&ax*Math.cos(face)+az*Math.sin(face)<-.2)speed*=.73;
    const eliteOpponent=['nomercy','pleasedont'].includes(this.settings.difficulty)&&p.team===1&&!(this.remoteInput&&p.id===this.remotePlayer);
    skating(p,ax,az,dt,speed,manual&&this.lastInput.stop,face,eliteOpponent?(this.settings.difficulty==='pleasedont'?2.9:1.8):1);
    this.bounds(p,.92,.17);
    const x=Math.abs(p.x),z=Math.abs(p.z);
    if(x>ICE.goalX-.65&&x<ICE.goalX+ICE.goalDepth+.6&&z<ICE.goalHalf+.65){
      const front=x-(ICE.goalX-.65),back=ICE.goalX+ICE.goalDepth+.6-x,side=ICE.goalHalf+.65-z;
      if(front<Math.min(back,side)){p.x=Math.sign(p.x)*(ICE.goalX-.65);p.vx*=-.15;}
      else if(back<side){p.x=Math.sign(p.x)*(ICE.goalX+ICE.goalDepth+.6);p.vx*=-.15;}
      else{p.z=(Math.sign(p.z)||1)*(ICE.goalHalf+.65);p.vz*=-.15;}
    }
  }
  bounds(o,r,bounce){
    const X=59-r,Z=28-r,corner=9;
    if(o.x>X){o.x=X;o.vx=-Math.abs(o.vx)*bounce;}if(o.x<-X){o.x=-X;o.vx=Math.abs(o.vx)*bounce;}
    if(o.z>Z){o.z=Z;o.vz=-Math.abs(o.vz)*bounce;}if(o.z<-Z){o.z=-Z;o.vz=Math.abs(o.vz)*bounce;}
    const cx=X-corner,cz=Z-corner;
    if(Math.abs(o.x)>cx&&Math.abs(o.z)>cz){const dx=Math.abs(o.x)-cx,dz=Math.abs(o.z)-cz,m=Math.hypot(dx,dz);
      if(m>corner){const nx=dx/m*Math.sign(o.x),nz=dz/m*Math.sign(o.z);o.x=Math.sign(o.x)*cx+nx*corner;o.z=Math.sign(o.z)*cz+nz*corner;const dot=o.vx*nx+o.vz*nz;if(dot>0){o.vx-=(1+bounce)*dot*nx;o.vz-=(1+bounce)*dot*nz;}}
    }
  }
  ai(p,dt){
    const dir=p.team===0?1:-1,k=this.puck,skill=({rookie:.78,pro:1,allstar:1.18,hell:1.34,nomercy:2.05,pleasedont:p.team===1?3.2:2.05}[this.settings.difficulty]||1)*aiIntensity(this,p.team,p.goalie?'goalie':attacking(this,p.team)?'offence':'defence');
    if(p.goalie){this.goalie(p,dt,skill);return;}
    if(tacticalAI(this,p,dt))return;
    const mates=this.players.filter(q=>q.active!==false&&q.team===p.team&&!q.goalie).sort((a,b)=>distance(a,k)-distance(b,k));
    const attack=k.lastTeam===p.team?1:0,rank=mates.indexOf(p);
    if(rank===0){
      // Approach from the side opposite the intended play. The computer uses
      // the same moving blade collision as the player; contact can be missed.
      let tx=ICE.goalX*dir,tz=0;
      if(Math.abs(k.x)>44&&k.x*dir>0){tz=clamp(-k.z*.18,-2,2);}
      else if(k.x*dir<10){const option=mates.find(q=>q!==p&&(q.x-k.x)*dir>5&&distance(q,k)<24);if(option&&Math.abs(k.z)>10){tx=option.x;tz=option.z;}}
      let n=norm(tx-k.x,tz-k.z);
      // On the boards, play along the wall or bank, keeping the approach on ice.
      if(Math.abs(k.x)>54&&Math.sign(k.x)*n.x<0)n=norm(n.x*.25,Math.sign(-k.z||1));
      if(Math.abs(k.z)>23&&Math.sign(k.z)*n.z<0)n=norm(dir,n.z*.14);
      const ahead=clamp(distance(p,k)/22,0,.45);
      const targetX=clamp(k.x+k.vx*ahead-n.x*2.5,-56.9,56.9),targetZ=clamp(k.z+k.vz*ahead-n.z*2.5,-25.9,25.9);
      const near=Math.hypot(p.x-targetX,p.z-targetZ);
      this.move(p,targetX-p.x,targetZ-p.z,dt,Math.min(15.5*skill,near*3.6+.5));
      const yaw=Math.atan2(n.z,n.x);p.fx=Math.cos(yaw);p.fz=Math.sin(yaw);
      p.aiSwing=Math.max(0,(p.aiSwing||0)-dt);
      const reach=distance(p,k),front=(k.x-p.x)*p.fx+(k.z-p.z)*p.fz;
      if(p.aiSwing<=0&&reach<4.1&&k.y<.75){p.aiSwing=.32;p.aiAim=Math.atan2(k.z-p.z,k.x-p.x);}
      if(p.aiSwing>0){p.fx=Math.cos(p.aiAim);p.fz=Math.sin(p.aiAim);}
      if(p.aiSwing>0){const progress=1-p.aiSwing/.32;
        if(progress<.38){p.aiBlade=bladeTarget(p,0,-.42,0,8);}
        else p.aiBlade=bladeTarget(p,0,.94,0,reach<3.4&&Math.abs(ICE.goalX*dir-k.x)<30?22:5);
      }else p.aiBlade=bladeTarget(p,0,.15,0,0);
    }else{
      const lanes=[0,-13,13,-9,9],offset=p.slot<3?(attack?8:-7):-14;
      const tx=clamp(k.x+dir*offset,-44,44),tz=clamp(lanes[p.slot]+k.z*.20,-23,23);
      this.move(p,tx-p.x,tz-p.z,dt,Math.min(13.5*skill,Math.hypot(tx-p.x,tz-p.z)*2.4));p.aiBlade=bladeTarget(p,p.slot%2?.24:-.24,.10,0,0);
    }
  }
  goalie(p,dt,skill){
    const dir=p.team===0?1:-1;let target=clamp(this.puck.z*.62,-3.6,3.6);
    if(this.puck.owner===null&&this.puck.vx*dir<0){
      const arrival=(p.x-this.puck.x)/this.puck.vx;
      if(arrival>0&&arrival<.8)target=clamp(this.puck.z+this.puck.vz*arrival,-4,4);
    }
    const maxMove=({rookie:7,pro:10,allstar:13,hell:13,nomercy:13}[this.settings.difficulty]??10)*(p.team===0?1:skill)*dt;
    const next=p.z+clamp(target-p.z,-maxMove,maxMove);p.vz=(next-p.z)/dt;p.z=next;p.x=-49.2*dir;p.fx=dir;p.fz=clamp(this.puck.z*.03,-.5,.5);
  }
  goalieAction(action){
    if(this.settings.playerMode!=='goalie'||this.mode!=='play')return false;const p=this.players[5];
    if(action==='freeze')return this.freezePuck(p);
    if(action==='clear'||action==='pass')return this.pass(p,{z:1});
    if(action==='poke')return this.shoot(.25,p);
    if(action==='slideLeft'||action==='slideRight'){
      if(p.slide>0||this.stamina<.23)return false;p.slide=.40;p.vz=(action==='slideLeft'?-1:1)*15;this.stamina-=.23;p.butterfly=true;this.emit('slide');return true;
    }
    return false;
  }
  freezeContact(p){
    const k=this.puck;this.freezeZone={x:p.team===0?-36:36,z:p.z>=0?12:-12};Object.assign(k,{owner:null,vx:0,vz:0,vy:0,shot:false});this.mode='frozen';this.phaseTimer=1.35;this.emit('freeze',{team:p.team});return true;
  }
  freezePuck(p=this.players[5]){
    const k=this.puck;if(this.mode!=='play'||!p.goalie||distance(p,k)>1.7||k.y>.75||Math.hypot(k.vx,k.vz)>9)return false;return this.freezeContact(p);
  }
  manualGoalie(p,dt,input){
    p.butterfly=!!input.butterfly||p.slide>0;p.slide=Math.max(0,p.slide-dt);
    const ax=-(input.z??0),az=input.x??0,speed=p.butterfly?5.8:11.3;
    p.vx+=(ax*speed-p.vx)*Math.min(1,dt*(Math.abs(ax)>.05?10:3));
    if(p.slide<=0)p.vz+=(az*speed-p.vz)*Math.min(1,dt*(Math.abs(az)>.05?9:3));
    p.x=clamp(p.x+p.vx*dt,-51.0,-37.5);p.z=clamp(p.z+p.vz*dt,-12,12);const yaw=input.puckFollow&&Number.isFinite(input.lookYaw)?input.lookYaw:0;p.fx=Math.cos(yaw);p.fz=Math.sin(yaw);p.skate+=Math.hypot(p.vx,p.vz)*dt;
    p.glove=clamp((p.glove||0)+dt*(input.glove?7:-5),0,1);p.blocker=clamp((p.blocker||0)+dt*(input.blocker?7:-5),0,1);p.shootingHand=input.hand||1;
  }
  updateBlades(dt,input){
    for(const p of this.players){if(p.active===false)continue;let target;
      const drawTarget=drawBlade(this,p,input);
      if(drawTarget)target=drawTarget;
      else if(p.id===this.selected&&!this.onBench&&!this.shootout?.watch||this.remoteInput&&p.id===this.remotePlayer){
        const command=p.id===this.remotePlayer&&this.remoteInput?this.remoteInput:input;
        let side=command.stickX||0,reach=command.stickReach||0,lift=command.stickLift||0,angle=command.bladeAngle||0;
        const manual=command.mouseStick&&!p.strike;
        if(p.strike){const s=p.strike;s.time+=dt;const t=s.time/s.duration;
          if(t<.42){reach=-.45;side=-s.side*.5;}else{reach=clamp((t-.42)*3,-.45,1);side=s.side*.9;}if(t>=1)p.strike=null;
        }
        target=bladeTarget(p,side,reach,lift,angle,command.bladeTwist||0,manual,command.bladeRoll||0);
      }else if(p.goalie){
        const side=clamp((this.puck.z-p.z)*(p.team===0?1:-1)*.22,-.8,.8);
        target=bladeTarget(p,side,-.16,0,0);p.shootingHand=p.hand==='L'?-1:1;
        const approaching=this.puck.vx*(p.team===0?1:-1)<-6&&distance(p,this.puck)<16;
        const high=approaching&&this.puck.y>1.25,sideOfPuck=(this.puck.z-p.z)*p.fx;
        p.glove=clamp((p.glove||0)+dt*(high&&sideOfPuck*p.shootingHand<0?5:-4),0,1);p.blocker=clamp((p.blocker||0)+dt*(high&&sideOfPuck*p.shootingHand>0?5:-4),0,1);
      }else target=p.aiBlade||bladeTarget(p);
      const drawPlan=this.draw?.plans.find(q=>q.id===p.id);
      setBlade(p,target,dt,drawPlan?drawPlan.speed:!this.settings.manager&&p.id===this.selected&&!this.shootout?.watch||this.remoteInput&&p.id===this.remotePlayer?58:(p.aiSpeed||29));
    }
  }
  update(dt,input={}){
    dt=clamp(dt,0,1/30);this.elapsed+=dt;
    if(['menu','intro','paused','intermission','final'].includes(this.mode))return;
    this.lastInput=input;
    for(const p of this.players){p.cooldown=Math.max(0,p.cooldown-dt);p.stun=Math.max(0,p.stun-dt);p.action=Math.max(0,p.action-dt);p.strikeLock=Math.max(0,(p.strikeLock||0)-dt);p.hitLock=Math.max(0,(p.hitLock||0)-dt);p.checkIntent=Math.max(0,(p.checkIntent||0)-dt);p.stickFlex=Math.max(0,(p.stickFlex||0)-dt*5);p.lineEntering=Math.max(0,(p.lineEntering||0)-dt);if(p.brokenStick&&Math.abs(p.z)>24&&Math.abs(p.x)<15){p.brokenStick=false;p.stickWear=0;this.emit('stickreplace',{team:p.team,player:p.id,playerName:p.name});}}
    if(this.mode==='faceoff'){this.phaseTimer-=dt;if(this.phaseTimer<=0){this.mode='play';this.waitingDraw=true;beginDraw(this,input);this.emit('puckdrop');}return;}
    if(this.mode==='frozen'){this.phaseTimer-=dt;if(this.phaseTimer<=0)this.faceoff(true,this.freezeZone);return;}
    if(this.mode==='goal'){
      this.phaseTimer-=dt;if(this.phaseTimer<=0){if(this.period>3){this.mode='final';this.emit('final');}else{this.lineIndex=this.lineIndex.map((i,t)=>this.settings.pro&&t===0?i:i+1);this.assignLine(0);this.assignLine(1);this.faceoff();}}return;
    }
    if(this.clock>0)this.clock=Math.max(0,this.clock-dt);
    if(this.clock<=0&&this.period<=4){
      this.charge=0;
      if(this.period<3||this.score[0]===this.score[1]){this.mode='intermission';this.emit('intermission');}else{this.mode='final';this.emit('final');}return;
    }
    this.puck.lock=Math.max(0,this.puck.lock-dt);
    if(this.settings.playerMode==='goalie')this.selected=5;
    const controlled=this.players[this.selected];this.shiftTime+=dt;
    if(this.draw){this.draw.age+=dt;if(this.draw.age>.59)this.draw=null;}
    updateTactics(this,dt);
    if(!this.settings.pro&&this.shiftTime>32&&this.puck.owner===null){this.changeLine(0);this.changeLine(1);}
    const sprint=this.settings.playerMode!=='goalie'&&!!input.sprint&&this.stamina>.04&&Math.hypot(input.x??0,input.z??0)>.2;
    const moving=Math.hypot(input.x||0,input.z||0)>.05||controlled.slide>0||input.recenter||Math.hypot(controlled.vx,controlled.vz)>.6;
    this.stamina=clamp(this.stamina+(sprint?-.27:moving?(controlled.goalie?-.055:0):.31)*dt,0,1);
    if(['hell','nomercy','pleasedont'].includes(this.settings.difficulty)&&this.opponentRead&&Math.abs(controlled.vx)>8&&controlled.team===0){this.opponentRead.rush+=dt;this.opponentRead[controlled.z<0?'left':'right']+=dt*.17;}
    if(this.draw)this.charge=0;
    else if(input.shoot)this.charge=clamp(this.charge+dt*.95,0,1);
    else if(this.charge>0){this.shoot(this.charge,controlled);this.charge=0;}
    for(const p of this.players){
      if(p.active===false)continue;
      if(this.draw&&!p.goalie&&(this.draw.plans.some(q=>q.id===p.id)||p.id!==this.selected&&this.draw.age<.30)){p.vx=p.vz=0;continue;}
      if(p.lineEntering>0&&!p.goalie){this.move(p,0,p.team===0?1:-1,dt,10);continue;}
      if(p.id===this.selected&&p.goalie&&!this.shootout?.watch){this.manualGoalie(p,dt,input);}
      else if(this.remoteInput&&p.id===this.remotePlayer){const r=this.remoteInput;this.move(p,r.x||0,r.z||0,dt,r.sprint?21:16);if(Number.isFinite(r.lookYaw)){p.fx=Math.cos(r.lookYaw);p.fz=Math.sin(r.lookYaw);}p.shootingHand=r.hand||1;if(r.check&&p.cooldown<=0)this.check(p);}
      else if(p.id===this.selected&&!this.onBench&&!this.shootout?.watch){if(p.stun>0)this.move(p,0,0,dt,0);else {this.move(p,input.x??0,input.z??0,dt,sprint?23:16.8);}}
      else this.ai(p,dt);
    }
    bodyContacts(this);
    if(this.resolvePendingHit?.())return;
    this.updateBlades(dt,input);
    stickContacts(this,dt);this.updatePuck(dt);
  }
  updatePuck(dt){stepPuck(this,dt);}
  snapshot(){return {mode:this.mode,period:this.period,secondsRemaining:Math.ceil(this.clock),score:[...this.score],teams:[TEAMS[this.settings.home].fullName,TEAMS[this.settings.away].fullName],playerMode:this.settings.playerMode,playerName:this.players[this.selected]?.name,selectedPlayer:this.selected,puckOwner:this.puck.owner,stats:structuredClone(this.stats)};}
}




