// The card rating is a gameplay attribute, not merely cosmetic. This module
// remains independent from the DOM so it can be exercised by Node tests.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const cardFactor=(ovr)=>1+clamp((Number.isFinite(ovr)?ovr:82)-82,-82,19)*.008;
export const normalizePosition=p=>({LW:'L',RW:'R',LD:'D',RD:'D'}[p]||p);
export function cardRoster(cards,officialPlayers=[]){
 const byId=new Map(officialPlayers.map(p=>[p.id,p])),seen=new Set();
 return cards.map((p,i)=>{
  const base=byId.get(Number(p.id))||{};
  let id=Number(p.id);if(!Number.isFinite(id)||id<=0||seen.has(id))id=-1000-i;seen.add(id);
  return {...base,id,name:String(p.name),lastName:String(p.name).split(' ').at(-1),
   number:p.number??base.number??(i+1),position:normalizePosition(p.pos),hand:base.hand||'L',
   height:base.height||185,weight:base.weight||90,ovr:clamp(Number(p.ovr)||0,0,101),
   cardSlot:p.slot,reserve:!!p.reserve,cardId:p._cid??null,edition:p.editionId??null};
 });
}
export function cameraInput(x,z,yaw){
 return {x:-z*Math.cos(yaw)-x*Math.sin(yaw),z:-z*Math.sin(yaw)+x*Math.cos(yaw)};
}
export function bladePosition(p,side=0,reach=0,lift=0){
 const n=Math.hypot(p.fx,p.fz)||1,fx=p.fx/n,fz=p.fz/n;
 // Mouse coordinates describe a disk around the skates, including the backhand behind the body.
 const x=clamp(side,-1,1),z=clamp(reach,-1,1)+.55,norm=Math.hypot(x,z);
 const radius=Math.min(3.35,1.1+norm*1.65),a=Math.atan2(x,z);
 const forward=radius*Math.cos(a),lateral=radius*Math.sin(a);
 return {x:p.x+fx*forward-fz*lateral,z:p.z+fz*forward+fx*lateral,y:.25+clamp(lift,0,1)*1.03};
}
export function sweptDistance(a,b,target){
 const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,len2=dx*dx+dz*dz+dy*dy;
 const t=len2?clamp(((target.x-a.x)*dx+(target.z-a.z)*dz+(target.y-a.y)*dy)/len2,0,1):0;
 return Math.hypot(a.x+dx*t-target.x,a.z+dz*t-target.z,a.y+dy*t-target.y);
}
export function mapMatchEvent(e,game,previous){
 const t=Number(e.team);if(![0,1].includes(t))return null;
 const at=Math.max(0,(game.period-1)*1200+(1-game.clock/(game.period>3?180:game.settings.periodLength))*1200);
 const sec=Math.round(Math.min(game.period>3?3780:3599,at));
 const player=id=>game.players[id]?.name||null;
 const goalie=game.players[(1-t)*6+5]?.name;
 const base={sec,team:t,primary:e.playerName||player(e.player),secondary:e.targetName||player(e.target),type:e.type};
 switch(e.type){
  case 'goal':return {...base,primary:e.scorerName||game.lastGoal?.scorerName||previous[t]?.shooter||null,goalie,assists:e.assists||[],text:'Goal!'};
  case 'save':return e.shot===false?null:{...base,primary:e.goalieName||game.players[t*6+5]?.name,secondary:e.shooterName||previous[1-t]?.shooter||null,text:'Save by the goaltender.'};
  case 'hit':return {...base,text:'Body check.'};
  case 'pass':return {...base,text:'Pass attempted.'};
  case 'completepass':return {...base,type:'pass',text:'Pass completed.'};
  case 'penalty':return {...base,penaltyMinutes:2,text:'Interference minor.'};
  case 'faceoffwin':return {...base,type:'faceoff',primary:e.playerName||player(e.player)||game.players[t*6]?.name,text:'Faceoff won.'};
  case 'shot':return {...base,type:'shot',text:'Shot attempt.'};
  default:return null;
 }
}
