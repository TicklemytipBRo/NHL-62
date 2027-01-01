import {defaultTeam} from './team-builder.mjs?v=rink27';
import {installSharing} from './creator.mjs?v=rink27';
const $=id=>document.getElementById(id),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function installStandalone(api,elite){
 let clubs=[];try{clubs=JSON.parse(localStorage.getItem('rink26.clubs')||'[]');if(!Array.isArray(clubs))clubs=[];}catch{}
 const persist=club=>{club.id??='club-'+Date.now();const i=clubs.findIndex(x=>x.id===club.id);if(i<0)clubs.push(structuredClone(club));else clubs[i]=structuredClone(club);try{localStorage.setItem('rink26.clubs',JSON.stringify(clubs));localStorage.setItem('rink26.club',JSON.stringify(club));}catch{api.toast('Browser storage unavailable.');}};
 api.onClubSaved=persist;api.currentClub=()=>elite.club();api.activateClub=c=>elite.setClub({...c,enabled:true});
 const menu=$('menu'),heading=menu.querySelector('.menu-heading'),hub=document.createElement('div');hub.className='home-hub';menu.prepend(hub);hub.append(heading);heading.innerHTML='<div class="eyebrow"><span class="live-dash"></span> RINK 26 / STANDALONE HOCKEY</div><h1>OWN THE <em>ICE.</em></h1><p>Pick your team. Master the stick. Play the game.</p>';
 const grid=document.createElement('div');grid.className='game-grid';hub.append(grid);
 const controls=[['practice-hub','Practice drills','Shooting, skating, passing and goalie practice'],['season-hub','Season & Cup','Play an independent 3D season'],['pro-hub','Be a Pro','Build a career on the ice'],['team-builder','Team builder','Create jerseys, sticks, logos and names'],['arena-studio','Arena customizer','Seats, boards, glass and center ice'],['ice-crew','Ice crew','Drive the Zamboni'],['create-player','Create player','Customize your skater or goalie'],['match-options','Match settings','Rules, replays and commentary']];
 for(const [id,label,desc] of controls){const b=$(id);b.innerHTML=safe(label)+'<small>'+safe(desc)+'</small>';b.removeAttribute('style');grid.append(b);}
 const add=(id,label,desc,fn)=>{const b=document.createElement('button');b.id=id;b.innerHTML=safe(label)+'<small>'+safe(desc)+'</small>';grid.append(b);if(fn)b.onclick=fn;return b;};
 const lineupButton=add('lineup-builder','Lineup builder','All NHL players unlocked · 20 roster slots',api.openLineup);grid.prepend(lineupButton);const aiButton=add('team-ai','Team AI intensity','Beat a team to unlock AI sliders',api.openTeamAI);grid.prepend(aiButton);
 add('my-clubs','Saved teams','Load or create your own clubs',()=>{const current=elite.club();api.showModal('<h2>Saved teams</h2><label>Club<select id="saved-club">'+(clubs.length?clubs.map(c=>'<option value="'+safe(c.id)+'" '+(current.id===c.id?'selected':'')+'>'+safe(c.city)+' '+safe(c.name)+'</option>').join(''):'<option value="">Current club</option>')+'</select></label><button id="saved-load" class="primary">LOAD TEAM</button><button id="saved-new" class="secondary">CREATE NEW TEAM</button><button id="saved-back" class="secondary">BACK</button>',api.hideModal);$('saved-load').onclick=()=>{const c=clubs.find(x=>x.id===$('saved-club').value)||current;elite.setClub({...c,enabled:true});api.hideModal();};$('saved-new').onclick=()=>{elite.setClub({...defaultTeam(),id:'club-'+Date.now(),enabled:true});elite.teamBuilder();};$('saved-back').onclick=api.hideModal;});
 add('horns','Goal horns','Preview and set team horn volumes');
 add('exchange','Team import / export','Share custom team files');
 installSharing(api,elite);
 const settings=menu.querySelector('.menu-links');settings.className='hub-foot';hub.append(settings);hub.append(menu.querySelector('.menu-footer'));
 for(const panel of [...menu.querySelectorAll('.expansion-menu')])panel.remove();
 const baseVoice=elite.broadcast;try{const v=JSON.parse(localStorage.getItem('rink26.voice')||'null');if(v){Object.assign(baseVoice,v);baseVoice.setEnabled(v.enabled!==false);api.audio.crowdVolume=v.crowdVolume??1.5;}}catch{}
 return {...elite,homeRoster:base=>base,rewardSummary:()=>''};
}

