import {readProfiles,profile,saveProfiles,recordVictory,clampIntensity,BASE} from './team-ai.mjs?v=winblade2';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function installTeamAI(api){
 let data=readProfiles(),codes=[];
 const get=code=>profile(data,code);
 function record(home,away,score){recordVictory(data,home,away,score);saveProfiles(data);indicator();}
 function indicator(){const b=$('team-ai');if(b)b.querySelector('small').textContent=Object.values(data).filter(x=>x?.played).length+' / 32 teams defeated · AI unlocked';}
 function open(){
  codes=api.matchCodes();api.showModal('<button id="ai-close" class="modal-close" aria-label="Close AI settings">×</button><div class="eyebrow">TEAM INTENSITY</div><h2 id="modal-title">Tune the AI.</h2><p>Beat an opponent to unlock that team’s sliders. Wins on any difficulty count; losses do not unlock teams. Tune defeated teams independently from 50% to 150% of the chosen difficulty. Only AI-controlled players are affected.</p><div id="ai-panels" class="ai-panels"></div><p id="ai-status" aria-live="polite"></p><button class="primary" id="ai-done">DONE</button>',api.hideModal);$('modal').classList.add('wide-modal');$('ai-close').onclick=$('ai-done').onclick=api.hideModal;render();
 }
 function render(){
  $('ai-panels').innerHTML=codes.map((code,i)=>{const p=get(code);return '<section class="ai-team"><label>'+ (i===0?'TEAM A':'TEAM B')+'<select data-ai-team="'+i+'">'+api.teams.map(t=>'<option value="'+esc(t.short)+'" '+(code===t.short?'selected':'')+'>'+esc(t.fullName)+(get(t.short).played?'':' · Locked')+'</option>').join('')+'</select></label><div class="ai-team-title"><img src="'+esc(api.teams.find(t=>t.short===code)?.logo||'')+'"><b>'+esc(code)+'</b><span>'+ (p.played?'UNLOCKED':'LOCKED UNTIL DEFEATED')+'</span></div>'+[['offence','Offence'],['defence','Defence'],['goalie','Goaltending']].map(([key,label])=>'<label class="ai-range"><span>'+label+' <output id="ai-value-'+i+'-'+key+'">'+p[key]+'%</output></span><input type="range" min="50" max="150" step="5" value="'+p[key]+'" data-ai-side="'+i+'" data-ai-key="'+key+'" '+(p.played?'':'disabled')+'></label>').join('')+'<button class="secondary" data-ai-reset="'+i+'" '+(p.played?'':'disabled')+'>RESET TO DEFAULT</button></section>';}).join('');
  $('ai-panels').querySelectorAll('[data-ai-team]').forEach(el=>el.onchange=()=>{codes[Number(el.dataset.aiTeam)]=el.value;render();});
  $('ai-panels').querySelectorAll('[data-ai-key]').forEach(el=>el.oninput=()=>{const i=Number(el.dataset.aiSide),code=codes[i];if(!get(code).played)return;data[code]={...get(code),[el.dataset.aiKey]:clampIntensity(el.value)};$('ai-value-'+i+'-'+el.dataset.aiKey).textContent=el.value+'%';$('ai-status').textContent=saveProfiles(data)?'Saved for future matches.':'Saved for this session only.';for(const other of $('ai-panels').querySelectorAll('[data-ai-key]'))if(other!==el&&codes[Number(other.dataset.aiSide)]===code&&other.dataset.aiKey===el.dataset.aiKey){other.value=el.value;$('ai-value-'+other.dataset.aiSide+'-'+other.dataset.aiKey).textContent=el.value+'%';}});
  $('ai-panels').querySelectorAll('[data-ai-reset]').forEach(b=>b.onclick=()=>{const code=codes[Number(b.dataset.aiReset)];if(get(code).played){data[code]={played:true,...BASE};saveProfiles(data);render();$('ai-status').textContent='Reset to 100%.';}});
 }
 return {record,open,indicator,forMatch:(h,a)=>[get(h),get(a)]};
}
