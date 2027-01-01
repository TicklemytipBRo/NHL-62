export const AI_PROFILE_KEY='rink26.standalone.ai-profiles.v2';
export const BASE={offence:100,defence:100,goalie:100};
export const clampIntensity=n=>Number.isFinite(Number(n))?Math.max(50,Math.min(150,Math.round(Number(n)))):100;
export function readProfiles(storage=globalThis.localStorage){try{const o=JSON.parse(storage.getItem(AI_PROFILE_KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch{return {};}}
export function profile(data,code){const p=data?.[code];return {played:!!p?.played,offence:clampIntensity(p?.offence),defence:clampIntensity(p?.defence),goalie:clampIntensity(p?.goalie)};}
export function saveProfiles(data,storage=globalThis.localStorage){try{storage.setItem(AI_PROFILE_KEY,JSON.stringify(data));return true;}catch{return false;}}
export function recordVictory(data,home,away,score){if(home&&away&&home!==away&&Array.isArray(score)&&score[0]>score[1])data[away]={...profile(data,away),played:true};return data;}
export function aiIntensity(g,team,part){return clampIntensity(g.settings?.teamIntensity?.[team]?.[part])/100;}
export function attacking(g,team){return g.puck.lastTeam===team||(g.puck.lastTeam==null&&g.puck.vx*(team===0?1:-1)>3);}
export function intensityFor(g,p){return aiIntensity(g,p.team,p.goalie?'goalie':attacking(g,p.team)?'offence':'defence');}
