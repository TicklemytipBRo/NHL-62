import {TEAMS} from './teams.mjs?v=rink27';
import {defaultTeam,PACKS} from './team-builder.mjs?v=rink27';
import {arenaSettings,photoInput} from './studio.mjs?v=rink27';
import {species,mascotModel} from './mascot.mjs?v=rink27';
import {blast,volume} from './horns.mjs?v=rink27';
import * as T from './vendor/three.module.js';
const $=id=>document.getElementById(id);
const options=a=>a.map(x=>'<option>'+x+'</option>').join('');
const choose=(v,a)=>a.includes(v)?v:a[0];
const cap=(n,l,h)=>Math.min(h,Math.max(l,Number(n)||0));
const clean=(v,n=40)=>String(v??'').replace(/[<>"'&\x00-\x1f]/g,'').slice(0,n);
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d;
const photo=s=>typeof s==='string'&&s.length<550000&&/^data:image\/(png|webp|jpeg);base64,[\w+/=]+$/.test(s)?s:'';
const outfits=['Home','Away','Alternate'],moods=['Friendly','Hype','Chill'],screens=['Scoreboard','Compact','Off'];
function validArena(a){
 const d=arenaSettings();
 return {seat:color(a.seat,d.seat),frame:color(a.frame,d.frame),glass:color(a.glass,d.glass),
  orientation:cap(a.orientation,-35,35),rotation:cap(a.rotation,-180,180),opacity:cap(a.opacity,0,45),
  screen:choose(a.screen,screens),ads:clean(a.ads,170),center:choose(a.center,['Home logo','Upload','Blank']),photo:photo(a.photo)};
}
export function readClub(file){
 if(file?.format!=='DX1'||typeof file.club?.name!=='string')throw Error('Invalid club');
 const c=file.club,b=defaultTeam(),m=c.mascot||{},h=c.horn||{};
 for(const k of Object.keys(b))if(typeof b[k]==='string')b[k]=b[k].startsWith('#')?color(c[k],b[k]):clean(c[k])||b[k];
 b.short=b.short.toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,3)||'ICE';
 b.photo=photo(c.photo);b.pack=choose(c.pack,PACKS.map(p=>p.id));b.pattern=choose(c.pattern,['Solid','Racing bands','Split shaft']);
 b.baseTeam=Math.round(cap(c.baseTeam,0,31));b.iceGloss=cap(c.iceGloss,0,1);b.glass=cap(c.glass,0,2);
 if(Array.isArray(c.rosterNames))b.rosterNames=c.rosterNames.slice(0,50).map(x=>clean(x));
 for(const k of ['C','LW','RW','LD','RD','G'])if(Number.isSafeInteger(c.lineup?.[k]))b.lineup[k]=c.lineup[k];
 b.mascot={species:choose(m.species,species),name:clean(m.name,18),fur:color(m.fur,b.accent),outfit:choose(m.outfit,outfits),mood:choose(m.mood,moods)};
 b.horn={pitch:cap(h.pitch,75,190),bursts:Math.round(cap(h.bursts,1,4)),volume:cap(h.volume,0,100)};
 b.studio=validArena(c.studio||{});b.enabled=true;return b;
}
export function creatorFields(api,club){
 const m=club.mascot||{},h=club.horn||{},arena={...arenaSettings(),...club.studio};
 const wrap=document.createElement('section');wrap.id='creator';
 wrap.innerHTML=`<h3>03 &nbsp; Mascot studio</h3><div class="character"><div id="mascot-window"></div><div class="motion-settings">
 <label>Name<input id="pet-name" maxlength="18"></label><label>Species<select id="pet-type">${options(species)}</select></label>
 <label>Fur<input id="pet-fur" type="color"></label><label>Jersey<select id="pet-kit">${options(outfits)}</select></label>
 <label>Personality<select id="pet-mood">${options(moods)}</select></label><label>Turn model<input type="range" id="pet-turn" min="-180" max="180" value="0"></label></div></div>
 <h3>04 &nbsp; Home arena</h3><div class="motion-settings" id="venue-fields"></div>
 <h3>05 &nbsp; Custom goal horn</h3><div class="motion-settings">
 <label>Air horn pitch<input type="range" id="pitch" min="75" max="190"></label><label>Blasts<input type="range" id="bursts" min="1" max="4"></label>
 <label>Volume<input type="range" id="loud" min="0" max="100"></label><button class="secondary" id="hear">TEST HORN</button></div>`;
 $('club-save').before(wrap);
 document.querySelectorAll('[data-jump]').forEach(el=>el.onclick=()=>{if(el.dataset.jump==='roster-panel')$('roster-panel').open=true;(el.dataset.jump==='creator'?$('mascot-window'):$(el.dataset.jump)).scrollIntoView({block:'center'});});
 function field(k,label,type,lo,hi){
  const l=document.createElement('label');l.textContent=label;
  const el=document.createElement(type==='select'?'select':'input');
  if(type==='select')el.innerHTML=options(screens);
  else el.type=type;
  if(type==='range'){el.min=lo;el.max=hi;}
  el.maxLength=170;el.value=arena[k];el.oninput=()=>arena[k]=type==='range'?Number(el.value):el.value;
  l.append(el);$('venue-fields').append(l);
 }
 field('seat','Seating','color');field('orientation','Seat angle','range',-35,35);field('glass','Glass tint','color');field('opacity','Glass opacity','range',0,45);
 field('screen','Jumbotron','select');field('frame','Screen trim','color');field('ads','Board ads · separate with |','text');field('rotation','Centre logo angle','range',-180,180);
 $('venue-fields').insertAdjacentHTML('beforeend','<label>Centre ice<select id="ice-kind"><option>Home logo</option><option>Upload</option><option>Blank</option></select></label><label>Upload centre logo<input type="file" accept="image/png,image/webp,image/jpeg" id="ice-img"><img width="54" id="ice-view" alt=""></label>');
 // insertAdjacentHTML keeps the input listeners above intact.
 $('ice-kind').value=arena.center;$('ice-kind').onchange=e=>arena.center=e.target.value;
 if(arena.photo)$('ice-view').src=arena.photo;
 photoInput($('ice-img'),$('ice-view'),v=>{arena.photo=v;arena.center=$('ice-kind').value='Upload';});
 $('pet-name').value=m.name||'Frost';$('pet-type').value=m.species||species[0];$('pet-fur').value=m.fur||'#ee904b';$('pet-kit').value=m.outfit||outfits[0];$('pet-mood').value=m.mood||moods[0];
 $('pitch').value=h.pitch??121;$('bursts').value=h.bursts??3;$('loud').value=h.volume??65;
 const horn=()=>({pitch:+$('pitch').value,bursts:+$('bursts').value,volume:+$('loud').value});
 const mascot=()=>({name:clean($('pet-name').value,18)||'Frost',species:$('pet-type').value,fur:$('pet-fur').value,outfit:$('pet-kit').value,mood:$('pet-mood').value});
 $('hear').onclick=async()=>{const h=horn();await api.audio.unlock();blast(api.audio,'',h);};
 const host=$('mascot-window');
 try{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,0.1,60),renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(320,320);host.append(renderer.domElement);
  camera.position.set(0,2.73,10.7);scene.add(new T.HemisphereLight(0xffffff,0xbccbf7,1.9));
  const lamp=new T.DirectionalLight(0xfff5dc,2.3);lamp.position.set(4,6,3);scene.add(lamp);
  let figure;
  function paint(){figure?.dispose();figure=mascotModel(mascot(),{color:$('club-color').value,dark:$('club-dark').value,accent:$('club-accent').value});scene.add(figure.root);}
  paint();for(const k of ['pet-type','pet-fur','pet-kit','pet-mood','club-color','club-dark','club-accent'])$(k).addEventListener('input',paint);
  function tick(t){
   if(!host.isConnected){figure.dispose();renderer.dispose();renderer.forceContextLoss();return;}
   const r=host.getBoundingClientRect();
   if(r.bottom>0&&r.top<innerHeight){figure.pose(t/1000,false);figure.root.rotation.y=+$('pet-turn').value*Math.PI/180;renderer.render(scene,camera);}
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 }catch{host.textContent='3D preview requires WebGL.';}
 return ()=>({mascot:mascot(),horn:horn(),studio:validArena(arena)});
}
export function installSharing(api,expansion){
 const {showModal,hideModal,audio}=api;
 $('exchange').onclick=()=>{
  const club=expansion.club();
  showModal('<h2>Creator exchange</h2><p>Share the saved team, lineup, crest, arena, horn and mascot together. Imported teams become a new home club in this browser.</p><button id="export-club" class="primary">EXPORT CLUB FILE</button><label class="dx-file">Import club file<input type="file" id="import-club" accept=".json"></label><button class="secondary" id="back-ex">BACK</button>',hideModal);
  $('back-ex').onclick=hideModal;
  $('export-club').onclick=()=>{
   const a=document.createElement('a');a.download='Rink26-'+clean(club.short,3)+'.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'DX1',club:{...club,studio:club.studio||arenaSettings()}})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  $('import-club').onchange=async e=>{
   try{const f=e.target.files[0];if(!f||f.size>1300000)throw Error();
    const c=readClub(JSON.parse(await f.text()));api.onClubSaved(c);expansion.setClub(c);hideModal();api.toast('Club imported');
   }catch{api.toast('Select a valid RINK 26 club file');}
  };
 };
 $('horns').onclick=()=>{
  showModal('<h2>Goal horns</h2><p>Custom synthesised air horns for home goals. Adjust each team separately.</p><div class="motion-settings"><label>Home club<select id="which-horn">'+options(TEAMS.map(t=>t.short))+'</select></label><label>Volume <output id="db"></output><input type="range" id="volume" min="0" max="100"></label></div><button class="primary" id="test-horn">PREVIEW HORN</button><button class="secondary" id="back-horn">BACK</button>',hideModal);
  const sel=$('which-horn'),vol=$('volume');sel.value=TEAMS[api.game.settings.home].short;
  sel.onchange=()=>{vol.value=volume(sel.value);$('db').textContent=vol.value+'%';};sel.onchange();
  vol.oninput=()=>{try{localStorage.setItem('horn.'+sel.value,vol.value);}catch{}$('db').textContent=vol.value+'%';};
  $('test-horn').onclick=async()=>{const code=sel.value;await audio.unlock();blast(audio,code);};
  $('back-horn').onclick=hideModal;
 };
}
