// The same evaluation state persists across seasons and browser sessions.
import {TEAMS} from './teams.mjs?v=rink27';
const limit=(n,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
const goalie=p=>p.profile.position==='G';
export function prepare(p){
 p.line??=p.trust>=75?1:p.trust>=40?2:3;
 p.morale??=60;p.history??={};p.health??=0;p.milestones??=[];
 p.season??={points:0,saves:0,wins:0,goals:0};
 if(p.phase==='league'&&!p.assignment&&!p.minors){
  const n=p.trust<50||p.level<4?14:7;
  const count=n/7;
  const targets=goalie(p)?{saves:10*count,starts:5*count,wins:2*count}:
   p.profile.style==='power'?{hits:3*count,shots:4*count,points:count}:
   p.profile.style==='sniper'?{goals:count,shots:7*count,passes:count}:
   {points:count,passes:2*count,shots:5*count};
  p.assignment={n,played:0,targets,progress:{}};
 }
 return p;
}
export function evaluate(p,f,s,win,rng){
 prepare(p);
 if(p.phase!=='league')return;
 const a=p.assignment,points=s.goals+s.assists;
 const old=p.line;
 const h=p.history[f.opponent]??={games:0,losses:0,hits:0,against:0};
 h.games++;h.losses+=Number(!win);h.hits+=s.hits;h.against+=s.conceded||0;
 const rivalry=h.games>1||h.hits>=3;
 p.chemistry=limit(p.chemistry+Math.min(4,Math.floor((s.ice||0)/45)+s.passes+s.assists+(goalie(p)&&win?1:0)));
 p.morale=limit(p.morale+(win?4:-3)*(rivalry?2:1)+(points?2:0));
 const metrics={...s,points,wins:Number(win),starts:1};
 for(const k in p.season)p.season[k]+=metrics[k]||0;
 a.played++;
 for(const k in a.targets)a.progress[k]=(a.progress[k]||0)+(metrics[k]||0);
 const missing=Object.keys(a.targets).filter(k=>a.progress[k]<a.targets[k]);
 const rate=Object.keys(a.targets).reduce((sum,k)=>sum+Math.min(1,a.progress[k]/a.targets[k]),0)/3;
 const grade=rate-a.played/a.n;
 if(a.played%3===0)p.line=limit(p.line+(grade>.08?-1:grade<-.18?1:0),1,4);
 p.feedback=missing.length?'Coach · '+(grade>=0?'On pace. ':'Pick up the pace. ')+missing.map(k=>(a.targets[k]-a.progress[k])+' more '+k).join(' · ')+'. '+(a.n-a.played)+' games left.':'Coach · All goals met. Keep it up through the review.';
 if(a.played===a.n){
  if(missing.length){
   p.minors={games:0,points:0,target:5};p.line=4;p.trust=limit(p.trust-10);
   p.feedback='Assigned to the minors. Missed '+missing.join(', ')+'. Earn 5 points for a call-up.';
  }else{
   p.trust=limit(p.trust+10);p.line=Math.max(1,p.line-1);
   p.feedback='Review passed. You earned 10 coach trust and a bigger role.';
  }
  p.assignment=null;
 }
 if(old!==p.line&&!goalie(p))p.feedback+=' Line '+old+' → '+p.line+'.';
 if(p.health)p.health--;
 else if(!p.minors&&rng()<.045+Math.min(.08,s.hits*.012))p.health=2;
 for(const [k,n] of [['goals',1],['assists',1],['gp',25],['goals',10],['saves',50],['gp',100]]){
  const label=n+' '+k;
  if(p.stats[k]>=n&&!p.milestones.includes(label)){p.milestones.push(label);p.awards.unshift('Milestone · '+label);}
 }
 p.log.unshift(p.feedback);
}
export function simulateFarm(p,rng=Math.random){
 if(!p.minors)return;
 const m=p.minors;m.games++;
 const gain=Number(rng()<.57+(p.attributes[goalie(p)?'goalie':'shooting']-65)/150)+Number(rng()<.27);
 m.points+=gain;p.morale=limit(p.morale+gain);p.health=Math.max(0,p.health-1);
 p.feedback='Minors game '+m.games+' · '+gain+' '+(goalie(p)?'performance':'scoring')+' points. '+m.points+' total.';
 if(m.points>=m.target){
  p.minors=null;p.trust=Math.max(45,p.trust);p.line=3;
  p.feedback+=' Called up! A new evaluation begins.';prepare(p);
 }
 p.log.unshift(p.feedback);
}
export function yearAwards(p){
 const s=p.season;
 if(s.saves>=40||s.points>=10)p.awards.unshift('Year '+p.year+' · Club MVP');
 if(s.wins>=16)p.awards.unshift('Year '+p.year+' · Winning season');
 if(s.goals>=10)p.awards.unshift('Year '+p.year+' · Scoring award');
 p.season=null;
}
export function report(p,f){
 prepare(p);
 const a=p.assignment,m=p.minors,h=p.history[f?.opponent];
 const opp=f&&TEAMS[f.opponent],rival=h&&(h.games>=1||h.hits>=3);
 const bar=(k,v,n)=>'<label>'+k+' <strong>'+v+' / '+n+'</strong><progress max="'+n+'" value="'+v+'"></progress></label>';
 return '<section class="report"><h3>Coach’s office</h3><p>'+(p.feedback||'Build trust by meeting your game objectives.')+'</p>'+
 '<div class="goals">'+bar('Morale',p.morale,100)+bar('Chemistry',p.chemistry,100)+bar('Trust',p.trust,100)+'</div>'+
 (m?'<h3>Minor league · '+m.games+' GP</h3>'+bar('Recall points',m.points,m.target)+'<button id="farm" class="primary">SIMULATE MINORS GAME</button>':
 a?'<h3>Review · '+a.played+' of '+a.n+' games</h3><div class="goals">'+Object.entries(a.targets).map(([k,v])=>bar(k,a.progress[k]||0,v)).join('')+'</div><p>Meet all three targets to stay up. Coach sets a 7 or 14 game window.</p>':'')+
 (p.health&&!m?'<h3>Minor strain · '+p.health+' games left</h3><p>Play at reduced speed or use a skill point for rehab.</p><button class="secondary" id="rehab" '+(p.points?'':'disabled')+'>REHAB · 1 POINT</button>':'')+
 (opp&&!m?'<h3>'+(rival?'Rivalry · ':'Scouting · ')+opp.fullName+'</h3><p>'+(h?h.games+' meetings · '+(h.against/h.games).toFixed(1)+' goals against per game. Rivalry games double morale swings. ':'First meeting. ')+tendency(f.opponent)[0]+'</p>':'')+'</section>';
}
export const tendency=id=>[
 ['Aggressive forecheck. Move the puck early.',1.08],
 ['Deep coverage. Look for space at the point.',.95],
 ['High pressure on the wings. Attack the middle.',1.04]
][id%3];
