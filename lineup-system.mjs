// Free NHL roster selection, independent from Dynasty X collection storage.
export const LINEUP_SLOTS=[
 ...Array.from({length:4},(_,i)=>['C','LW','RW'].map(pos=>({id:'L'+(i+1)+'-'+pos,pos,group:'Forward line '+(i+1)}))).flat(),
 ...Array.from({length:3},(_,i)=>['LD','RD'].map(pos=>({id:'D'+(i+1)+'-'+pos,pos,group:'Defense pair '+(i+1)}))).flat(),
 {id:'G1',pos:'G',group:'Goaltenders'},{id:'G2',pos:'G',group:'Goaltenders'}
];
export const LINEUP_KEY='rink26.standalone.lineup.v1';
export const posLabel=p=>({L:'LW',R:'RW',C:'C',D:'D',G:'G'}[p]||p);
export function fitsSlot(slot,p){return !!p&&({C:['C'],LW:['L','R'],RW:['L','R'],LD:['D'],RD:['D'],G:['G']}[slot.pos]||[]).includes(p.position);}
export function playerPool(rosters){const seen=new Set();return Object.entries(rosters||{}).flatMap(([team,r])=>(r.players||[]).map(p=>({...p,team}))).filter(p=>Number.isFinite(p.id)&&!seen.has(p.id)&&seen.add(p.id)).sort((a,b)=>a.name.localeCompare(b.name));}
export function cleanLineup(draft,pool){const byId=new Map(pool.map(p=>[String(p.id),p])),used=new Set(),out={};for(const slot of LINEUP_SLOTS){const p=byId.get(String(draft?.[slot.id]));if(fitsSlot(slot,p)&&!used.has(p.id)){out[slot.id]=p.id;used.add(p.id);}}return out;}
export function fillLineup(draft,pool,home){const out=cleanLineup(draft,pool);const used=new Set(Object.values(out));for(const slot of LINEUP_SLOTS){if(out[slot.id])continue;const preferred=slot.pos==='LW'?'L':slot.pos==='RW'?'R':null;const candidates=pool.filter(p=>fitsSlot(slot,p)&&!used.has(p.id));candidates.sort((a,b)=>Number(b.team===home)-Number(a.team===home)||Number(b.position===preferred)-Number(a.position===preferred)||a.name.localeCompare(b.name));if(candidates[0]){out[slot.id]=candidates[0].id;used.add(candidates[0].id);}}return out;}
export function resolveLineup(draft,pool){const clean=cleanLineup(draft,pool),byId=new Map(pool.map(p=>[p.id,p]));if(Object.keys(clean).length!==LINEUP_SLOTS.length)return null;return LINEUP_SLOTS.map(s=>({...byId.get(clean[s.id]),lineupSlot:s.id}));}
export function loadLineup(storage=globalThis.localStorage){try{const saved=JSON.parse(storage.getItem(LINEUP_KEY)||'{}');return {enabled:saved.enabled===true,slots:saved.slots&&typeof saved.slots==='object'?saved.slots:{}};}catch{return {enabled:false,slots:{}};}}
export function saveLineup(state,storage=globalThis.localStorage){try{storage.setItem(LINEUP_KEY,JSON.stringify(state));return true;}catch{return false;}}
export function headshot(p){const url=String(p?.headshot||'');return /^https:\/\/assets\.nhle\.com\/mugs\/nhl\/[0-9]+\/[A-Z]+\/[0-9]+\.png$/.test(url)?url:'';}
export function withLineup(Base){return class extends Base{
 assignLine(team){
  super.assignLine(team);
  const roster=this.rosters[team]||[],bySlot=new Map(roster.filter(p=>p.lineupSlot).map(p=>[p.lineupSlot,p]));
  if(bySlot.size!==20)return;
  const li=this.lineIndex[team]||0, f=li%4+1,d=li%3+1;
  const starter=team===0?this.settings.homeGoalie:this.settings.awayGoalie;
  const goalie=[bySlot.get('G1'),bySlot.get('G2')].find(p=>p.id===starter)||bySlot.get('G1');
  const players=[bySlot.get('L'+f+'-C'),bySlot.get('L'+f+'-LW'),bySlot.get('L'+f+'-RW'),bySlot.get('D'+d+'-LD'),bySlot.get('D'+d+'-RD'),goalie];
  for(let i=0;i<players.length;i++){const p=this.players[team*6+i],data=players[i];Object.assign(p,{nhlId:data.id,name:data.name,lastName:data.lastName,number:data.number??'–',hand:data.hand,height:data.height,weight:data.weight,rosterPosition:data.position,ovr:data.ovr??82,cardSlot:null,cardId:null,lineupSlot:data.lineupSlot});}
 }
};}
