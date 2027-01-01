// Manager sessions use the same physics and rules as playable matches.
// An on-ice call is provisional until accepted or the referee's review ends.
export function reviewDecision(random=Math.random){return random()>=.5;} // tails: yes; heads: no
export function withManagerRules(Base){
 return class ManagerGame extends Base{
  #verdict=false;
  get onBench(){return !!this.settings?.manager||super.onBench;}
  start(settings={},rosters){this.managerReview=null;this.managerLastReview=null;this.managerReviews=0;this.managerPenaltyAt=-Infinity;this.#verdict=false;super.start({...settings,manager:!!settings.manager},rosters);}
  beginReview(kind,team,detail){
   this.managerReview={kind,team,detail,phase:'offer',remaining:8};
   this.mode='review';this.charge=0;
   this.emit('reviewoffer',{team,kind,detail});
  }
  goal(team){
   if(!this.settings.manager||this.mode!=='play'||this.settings.difficulty==='pleasedont')return super.goal(team);
   this.beginReview('goal',team,this.players[this.puck.lastOwner]?.name||'Goal on ice');
  }
  resolvePendingHit(){
   if(!this.settings.manager||!this.pendingHit)return super.resolvePendingHit();
   const p=this.pendingHit.p;this.beginReview('penalty',p.team,p.name);return true;
  }
  physicalHit(p,victim,approach){
   super.physicalHit(p,victim,approach);
   // In the AI-only game, a real off-puck collision can also be called.
   if(this.settings.manager&&this.settings.difficulty!=='pleasedont'&&this.mode==='play'&&!this.pendingHit&&this.elapsed-this.managerPenaltyAt>12&&this.penalties.filter(n=>n.team===p.team).length<2&&Math.hypot(victim.x-this.puck.x,victim.z-this.puck.z)>5&&this.random()<.13){
    this.pendingHit={p,zone:{x:p.team===0?-36:36,z:p.z>=0?12:-12}};this.managerPenaltyAt=this.elapsed;
   }
  }
  challengeCall(){
   const r=this.managerReview;if(!r||r.phase!=='offer')return false;
   this.#verdict=reviewDecision(this.random); // never display the random draw
   r.phase='reviewing';r.remaining=3.5;this.managerReviews++;return true;
  }
  acceptCall(){if(this.managerReview?.phase!=='offer')return false;this.finishManagerReview(false,false);return true;}
  finishManagerReview(overturned,challenged){
   const r=this.managerReview;if(!r)return;
   this.managerReview=null;this.managerLastReview={kind:r.kind,team:r.team,detail:r.detail,overturned,challenged};
   this.mode='play';
   if(challenged)this.emit('reviewdecision',{team:r.team,kind:r.kind,overturned,playerName:r.detail,text:overturned?'Challenge successful — '+(r.kind==='goal'?'no goal.':'penalty rescinded.'):'Challenge denied — '+(r.kind==='goal'?'goal stands.':'penalty stands.')});
   if(overturned){const zone=r.kind==='penalty'?this.pendingHit?.zone:undefined;this.pendingHit=null;this.faceoff(true,zone);return;}
   if(r.kind==='goal')super.goal(r.team);else{this.managerPenaltyAt=this.elapsed;super.resolvePendingHit();}
  }
  update(dt,input={}){
   if(this.settings.manager&&this.managerReview){
    const r=this.managerReview;r.remaining-=dt;
    if(r.remaining<=0){
     if(r.phase==='offer')this.acceptCall();
     else if(r.phase==='reviewing'){r.phase='verdict';r.overturned=this.#verdict;r.remaining=2.7;}
     else this.finishManagerReview(r.overturned,true);
    }
    return;
   }
   super.update(dt,this.settings.manager?{}:input);
  }
 };
}

