import {DreadLoss} from './dread-loss.mjs?v=dread1';
import {withMatchRules} from './match-rules.mjs?v=dread1';
import {installTeamAI} from './team-ai-ui.mjs?v=dread1';
import {withLineup} from './lineup-system.mjs?v=freelineup1';
import {installLineup,photoMarkup} from './lineup-ui.mjs?v=freelineup1';
import {installStandalone} from './standalone-menu.mjs?v=dread1';
import {openArena} from './studio.mjs?v=dread1';
import {MouseStick,CAMERAS,wrapAngle,aimFromBlade,performStickGesture,followPuckPose} from './stick-control.mjs?v=rink27';
import {MouseAcademy} from './mouse-academy.mjs?v=dread1';
import {CompatibilityRenderer} from './fallback-render.mjs?v=dread1';
import {cameraInput} from './dynasty-engine.mjs?v=rink27';
import { TEAMS, clamp } from './engine.mjs?v=dread1';
import { EliteGame } from './elite-engine.mjs?v=dread1';
import {withManagerRules} from './manager-rules.mjs?v=dread1';
const HockeyGame=withMatchRules(withLineup(withManagerRules(EliteGame)));
import {installElite} from './elite-ui.mjs?v=rink27';
import {customizeRoster,teamPresentation,teamPack} from './team-builder.mjs?v=rink27';
import { installExpansion } from './expansion-ui.mjs?v=rink27';
const dreadLoss=new DreadLoss();
let teamAI=null,lineupUI=null,legends=null,expansion=null,academy=null;const mouse=new MouseStick();let track=false,rightLook=false,altLook=false,rightDistance=0,lastMouse=null,stickFacing=0,hadLock=false;
import { RinkRenderer } from './render.mjs?v=dread1';
import { ArenaAudio } from './audio.mjs?v=rink27';
import { Controls, LABELS, keyLabel, DEFAULTS } from './controls.mjs?v=rink27';
import { RosterStore } from './roster-store.mjs?v=rink27';
const $=id=>document.getElementById(id);
$('difficulty').addEventListener('change',()=>{$('dread-warning').hidden=$('difficulty').value!=='pleasedont';});
const audio=new ArenaAudio();let view=null,previousMode='menu',lastCountdown=0,modalClose=null,toastTimer=0,rafLast=0,accumulator=0,uiClock=0;
const prefs={pitch:0,hand:1,fov:92,speed:100,fps:0,quality:'high'};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('ice.motion.v1')||'{}'));}catch{}
function applyMotion(){mouse.sensitivity=prefs.speed/100;if(view){view.userFov=prefs.fov;view.tilt=prefs.pitch*Math.PI/180;view.hand=prefs.hand;view.setQuality(prefs.quality);}}
const controls=new Controls();const keys=new Set(),touch={x:0,z:0,shoot:false,sprint:false,butterfly:false,recenter:false};
let playerMode='skater',binding=null,controlTab='skater',intro=null,introPhase=-1,rosterSignature='',rosterDialogTeam=null;
const chosenSkaters={},chosenGoalies={};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let home=0,away=1;
// Standalone mode never reads card collections or receives franchise messages.
const dynastyEmbedded=false, dynasty=null, quickCards=null;
const quickHome=h=>h.players;
let dxEvents=[],dxLast=[{},{}],dxSent=false,dxAck=false,dxReady=false;
const dxPost=()=>{},dxCapture=()=>{},dxFinish=()=>{},dxSources=(h,a)=>[h.players,a.players];
const winter=new URLSearchParams(location.search).has('winter');let legacyComment='',legacyUntil=0,legacyGoals={},legacyFriendLogged=false;
function legacyBroadcast(e){if(e.type==='start'){legacyGoals={};legacyFriendLogged=false;legacyComment='';return;}if(game.training||game.drill)return;const p=e.playerName||e.scorerName||e.goalieName||'',rival=['EDM-CGY','CGY-EDM','BOS-MTL','MTL-BOS','TOR-MTL','MTL-TOR','NYR-NYI','NYI-NYR'].includes(TEAMS[game.settings.home].short+'-'+TEAMS[game.settings.away].short);let t='';if(e.type==='goal'){const n=e.scorerName||'The scorer';legacyGoals[n]=(legacyGoals[n]||0)+1;t=legacyGoals[n]===3?n+' completes the hat trick!':Math.abs(game.score[0]-game.score[1])===0?n+' ties the game!':n+' finds the back of the net!';if(rival)t+=' Big moment in this rivalry.';}else if(e.type==='save')t=p+' shuts the door'+(e.saveKind==='desperation'?' with a desperation stop!':'.');else if(e.type==='stickbreak')t=p+' breaks a stick! Skate to the bench for a replacement.';else if(e.type==='stickreplace')t=p+' has a fresh stick.';else if(e.type==='completepass'&&Math.random()<.22)t=p+' connects with '+(e.targetName||'a teammate')+'.';else if(e.type==='hit'&&Math.random()<.35)t=p+' finishes the check.';if(t){legacyComment=t;legacyUntil=performance.now()+4200;}}
const game=new HockeyGame({onEvent:event=>{
  legacyBroadcast(event);audio.event(event.type,event.team,TEAMS[game.settings.home].short,game.settings.club);if(!game.training)expansion?.onEvent(event);dxCapture(event);academy?.onEvent(event);
  if(event.type==='final'&&!game.training&&!game.drill&&['exhibition','club','season','pro'].includes(game.matchType))teamAI?.record(TEAMS[game.settings.home].short,TEAMS[game.settings.away].short,game.score);
  if(event.type==='shootoutattempt'){resetInput();refreshHints();document.body.classList.toggle('goalie-mode',game.settings.playerMode==='goalie');if(!view?.fallback)view?.setCameraMode(event.watch?'broadcast':'first');refreshCamera();}
  if(event.type==='shiftstart'){mouse.reset();toast('Your shift · back on the ice');}
  if(event.type==='bench')toast('On the bench · V view · R replay');
  if(event.type==='goal'){
    view?.goal(event.team);
    if(event.team===0&&game.settings.club?.enabled&&game.settings.club.mascot)toast(game.settings.club.mascot.name+' celebrates!');
  }
  if(['block','save','post'].includes(event.type)&&!game.training){audio.cheer();if(view)view.reaction=.6;}
  if(event.type==='hit'&&event.team===0)toast('BIG HIT');
  if(event.type==='post')toast('OFF THE POST');if(event.type==='stickcheck')toast('STICK CHECK · '+event.playerName);if(event.type==='delayedpenalty')toast('DELAYED PENALTY · offending team must touch the puck');
  if(event.type==='linechange'&&event.team===0)toast('FRESH LINE ON THE ICE');
  if(event.type==='lineblocked')toast('Release the puck before changing lines');
  if(event.type==='save'&&event.manual)toast(event.saveKind.toUpperCase()+' SAVE');if(event.type==='shot'&&event.player===game.selected)toast('SHOT · PHYSICAL CONTACT');
}});
const rosterStore=new RosterStore(onRosterChange);
for(const t of TEAMS){const i=TEAMS.indexOf(t);for(const id of ['home-team','away-team']){const o=document.createElement('option');o.value=i;o.textContent=t.fullName;$(id).appendChild(o);}}
$('home-team').value=home;$('away-team').value=away;
function updateTeams(changed){
  if(dynasty){$('home-team').value=TEAMS.findIndex(t=>t.short===dynasty.homeCode);$('away-team').value=TEAMS.findIndex(t=>t.short===dynasty.awayCode);}

  const isClub=$('home-team').value==='club';home=isClub?(expansion?.club().baseTeam||0):Number($('home-team').value);away=Number($('away-team').value);if(dynasty){game.settings.club=dynasty.club?.enabled?{...dynasty.club,enabled:true}:{enabled:false};}else if(expansion){expansion.setClubEnabled(isClub);game.settings.club={...expansion.club()};}
  if(home===away){if(changed==='away'){if(isClub){away=(home+1)%TEAMS.length;$('away-team').value=away;}else{home=(away+1)%TEAMS.length;$('home-team').value=home;}}else{away=(home+1)%TEAMS.length;$('away-team').value=away;}}
  const h=teamPresentation({...game.settings,home,away},0,TEAMS),a=TEAMS[away];document.documentElement.style.setProperty('--home',h.color);document.documentElement.style.setProperty('--away',a.color);
  $('home-badge').firstElementChild.src=h.logo;$('home-badge').firstElementChild.alt=h.fullName;$('away-badge').firstElementChild.src=a.logo;$('away-badge').firstElementChild.alt=a.fullName;$('home-name').textContent=h.name;$('away-name').textContent=a.name;
  $('home-abbr').textContent=h.short;$('away-abbr').textContent=a.short;game.settings.home=home;game.settings.away=away;refreshPlayerPicker();applyRosterPreview();view?.rebuildPlayers();
}
$('home-team').addEventListener('change',()=>updateTeams('home'));$('away-team').addEventListener('change',()=>updateTeams('away'));updateTeams();
const touchDevice=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0&&!matchMedia('(any-pointer: fine)').matches;
if(touchDevice)document.body.classList.add('touch-device');
function toast(text){$('toast').textContent=text;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),1500);}
function resetInput(){mouse.reset();rightLook=altLook=false;lastMouse=null;hadLock=!!document.pointerLockElement;keys.clear();touch.x=touch.z=0;touch.glove=touch.blocker=touch.shoot=touch.sprint=touch.butterfly=touch.recenter=touch.stop=touch.oneTimer=false;game.charge=0;$('joystick-knob').style.transform='';document.querySelectorAll('.touch-buttons button').forEach(b=>b.classList.remove('active'));}
function start(type="exhibition"){
  if(dynastyEmbedded){if(!dynasty||game.mode!=='menu'){toast('Wait for the scheduled matchup.');return;}if(dynasty.tutorial){startAcademy();return;}type='exhibition';updateTeams();$('difficulty').value=dynasty.difficulty;$('period-length').value=String(dynasty.periodLength);setMode(dynasty.role==='goalie'?'goalie':'skater');}
  if(typeof type!=="string")type="exhibition";if(type==='club')refreshClub();
  if(!view){toast('Enable graphics acceleration and reload to play in 3D.');return;}const h=rosterStore.get(TEAMS[home].short),a=rosterStore.get(TEAMS[away].short);if(!h||!a){toast('Wait for both team rosters to load');return;}
  dreadLoss.reset();if($('difficulty').value==='pleasedont')dreadLoss.prepare();
  audio.unlock().then(()=>audio.warmVoices(expansion.broadcast.desk)).catch(()=>{});resetInput();hideModal();
  const freeRoster=['exhibition','club'].includes(type)?lineupUI?.current():null;let matchOptions=expansion.options(type);if(freeRoster)matchOptions={...matchOptions,customPlayer:null};if(dynasty){dxEvents=[];dxLast=[{},{}];dxSent=false;dxAck=false;matchOptions={...matchOptions,club:dynasty.club?.enabled?{...dynasty.club,enabled:true}:{enabled:false},customPlayer:dynasty.career?{...dynasty.profile,enabled:true}:null,pro:dynasty.career&&!dynasty.training?dynasty.pro:null,matchType:dynasty.training?dynasty.drillType:'exhibition',rules:!dynasty.training,manager:dynasty.role==='manager',replays:!dynasty.training&&dynasty.role!=='manager'};}if(!freeRoster&&!dynasty&&!quickCards&&matchOptions.club.enabled){const roster=expansion.homeRoster(h.players,matchOptions.club);if(!roster.some(p=>p.id===chosenSkaters[TEAMS[home].short]&&p.position!=='G'))chosenSkaters[TEAMS[home].short]=roster.find(p=>p.position!=='G')?.id;if(!roster.some(p=>p.id===chosenGoalies[TEAMS[home].short]&&p.position==='G'))chosenGoalies[TEAMS[home].short]=roster.find(p=>p.position==='G')?.id;}game.start({...matchOptions,winter,home,away,difficulty:$('difficulty').value,teamIntensity:teamAI?.forMatch(TEAMS[home].short,TEAMS[away].short),periodLength:Number($('period-length').value),playerMode,homeSkater:chosenSkaters[TEAMS[home].short],homeGoalie:chosenGoalies[TEAMS[home].short],awaySkater:chosenSkaters[TEAMS[away].short],awayGoalie:chosenGoalies[TEAMS[away].short]},dynasty?dxSources(h,a):[freeRoster||customizeRoster(expansion.homeRoster(h.players,matchOptions.club),matchOptions.club),a.players]);
  view.yaw=0;view.pitch=-.40;stickFacing=0;track=false;if(!view.fallback)view.setCameraMode(dynasty?.role==='manager'?'broadcast':'first');view.rebuildPlayers();$('home-abbr').textContent=teamPresentation(game.settings,0,TEAMS).short;refreshCamera();$('menu').classList.add('hidden');$('hud').classList.add('hidden');$('pause').classList.add('hidden');document.body.classList.add('playing');document.body.classList.toggle('goalie-mode',playerMode==='goalie');$('touch-controls').classList.add('hidden');$('start').blur();previousMode='';refreshHints();if(game.drill){beginIntro('match');finishIntro();}else if(dynasty)beginIntro('match');else anthemPrelude();
}
let anthemPlayer=null;
function anthemPrelude(preview=false){
 game.mode='intro';const proceed=()=>{if(preview){game.mode='menu';hideModal();}else beginIntro('match');};
 showModal('<div class="eyebrow">PRE-GAME CEREMONY</div><h2 id="modal-title">THE ARENA IS READY.</h2><p>Enter the rink and meet the starting lineup.</p><button class="primary" id="anthem-skip">ENTER ARENA</button>',proceed);$('anthem-skip').onclick=proceed;
}
function beginIntro(kind='opening'){
  if(!view)return;hideModal();resetInput();intro={kind,time:0};introPhase=-1;game.mode='intro';view.cinematic={time:0};$('cinematic').classList.remove('hidden');document.body.classList.add('watching-intro');const homePresentation=teamPresentation(game.settings,0,TEAMS);$('cinema-home').src=homePresentation.logo;$('cinema-home').alt=homePresentation.fullName;$('cinema-away').src=TEAMS[away].logo;$('cinema-away').alt=TEAMS[away].fullName;
  if(kind==='match'&&!game.drill){audio.cinematic();expansion.intro();}$('skip-intro').focus();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finishIntro();
}
function finishIntro(){
  if(!intro)return;const kind=intro.kind;intro=null;view.cinematic=null;audio.stopCinematic?.();$('cinematic').classList.add('hidden');document.body.classList.remove('watching-intro');
  if(kind==='match'){if(game.drill){game.mode='faceoff';game.phaseTimer=1.5;}else game.faceoff();$('hud').classList.remove('hidden');$('pause').classList.remove('hidden');$('touch-controls').classList.toggle('hidden',!touchDevice);syncUI();}
  else{game.mode='menu';$('start').focus();}
}
function advanceIntro(dt){
  if(!intro)return;intro.time+=dt;view.cinematic.time=intro.time;const phase=Math.min(3,Math.floor(intro.time/4.5));$('cinema-progress').style.width=`${Math.min(100,intro.time/18*100)}%`;
  if(phase!==introPhase){introPhase=phase;const match=intro.kind==='match',goalie=playerMode==='goalie';const names=[['32 NHL TEAMS','THE LEAGUE.<br>YOUR ICE.','Every shift starts here.'],['OWN THE CREASE',goalie?'THIS IS<br>YOUR NET.':'BUILT FOR<br>THE MOMENT.',match?(game.players[goalie?5:game.selected].name):'Timing. Positioning. Instinct.'],['TONIGHT’S MATCHUP',`${esc(teamPresentation({...game.settings,home,away},0,TEAMS).name.toUpperCase())}<br><em>VS ${esc(TEAMS[away].name.toUpperCase())}</em>`,`${teamPresentation({...game.settings,home,away},0,TEAMS).fullName} · ${TEAMS[away].fullName}`],['RINK 26 PRESENTS','RINK <em>26.</em>',match?(goalie?'Protect the crease.':'Take the ice.'):'Your rink. Your rivalry.']];if(game.settings.club?.enabled){const club=game.settings.club;names[0]=[club.arena.toUpperCase(),esc(club.city.toUpperCase())+'<br>'+esc(club.name.toUpperCase()),teamPack(club).line];names[2]=['TONIGHT’S MATCHUP',esc(club.name.toUpperCase())+'<br><em>VS '+esc(TEAMS[away].name.toUpperCase())+'</em>',club.arena];}const [k,title,detail]=names[phase];$('cinema-kicker').textContent=k;$('cinema-title').innerHTML=title;$('cinema-detail').textContent=detail;$('cinema-teams').classList.toggle('hidden',phase!==2);$('cinema-copy').classList.remove('cinema-enter');void $('cinema-copy').offsetWidth;$('cinema-copy').classList.add('cinema-enter');}
  if(intro.time>=18&&!expansion.broadcast.introBusy)finishIntro();
}
function saveAndReturnMain(){
 if(dynastyEmbedded){
  if(!dynasty){toast('Wait for the franchise connection.');return;}
  if(game.mode==='final')dxFinish();
  dxPost('DX_SAVE_RETURN');return;
 }
 if(!['menu','final'].includes(game.mode)&&!confirm('Leave this unfinished match? Your saved club and arena settings are preserved, but the current unfinished match will not count.'))return;
 if(!window.dxSaveRinkSetup?.()){toast('Save failed. Check browser storage and try again.');return;}
 if(document.pointerLockElement)document.exitPointerLock?.();legends?.stop();returnToMenu();toast('Setup and local progress saved.');
}
$('save-return-main').onclick=saveAndReturnMain;
function returnToMenu(){dreadLoss.reset();legends?.stop();game.benchRemaining=0;game.changing=false;if(academy){exitAcademy();return;}if(dynasty){dxPost('DX_EXIT');return;}game.zamboni=null;if(game.shootout){game.settings.playerMode=game.shootout.originalRole;game.shootout=null;game.drill=null;game.period=1;}if(intro)finishIntro();hideModal();resetInput();game.mode='menu';$('menu').classList.remove('hidden');$('hud').classList.add('hidden');$('pause').classList.add('hidden');$('touch-controls').classList.add('hidden');document.body.classList.remove('playing','goalie-mode');applyRosterPreview();expansion?.broadcast.stop();audio.stopCrowdChant();audio.stopCinematic();if(anthemPlayer){anthemPlayer.onended=null;anthemPlayer.pause();anthemPlayer=null;}$('start').focus();}
function hideModal(){ expansion?.broadcast.stop();$('modal-layer').classList.add('hidden');$('modal').replaceChildren();modalClose=null;binding=null;rosterDialogTeam=null;$('modal').classList.remove('wide-modal','lineup-modal'); }
function showModal(html,close=null){if(game.mode==='final'&&!dynasty){html+=expansion?.rewardSummary?.()||'';if(!html.includes('save-return-modal'))html+='<button class="secondary" id="save-return-modal">SAVE &amp; RETURN TO MENU</button>';$('modal').innerHTML=html;}else $('modal').innerHTML=html;if($('save-return-modal'))$('save-return-modal').onclick=saveAndReturnMain;$('modal-layer').classList.remove('hidden');modalClose=close;$('modal').querySelector('button')?.focus({preventScroll:true});$('modal').scrollTop=0;resetInput();}
function showPause(){
  if(legends?.guest){if(confirm('Leave the online match?'))returnToMenu();return;}
  if(document.pointerLockElement)document.exitPointerLock?.();
  if(!['paused','play','faceoff','goal','frozen'].includes(game.mode))return;game.pause();
  if(academy){showModal('<h2 id="modal-title">PRACTICE PAUSED</h2><button class="primary" id="resume-match">RESUME ACADEMY</button><button class="secondary" id="exit-match">EXIT ACADEMY</button><button class="secondary" id="save-return-modal">SAVE &amp; RETURN TO MENU</button>',resume);$('resume-match').onclick=resume;$('exit-match').onclick=exitAcademy;return;}
  showModal('<div class="eyebrow">TIMEOUT</div><h2 id="modal-title">TAKE A BREATHER.</h2><p>The ice will be here.</p><button class="primary" id="resume-match">RESUME MATCH</button><button class="secondary" id="pause-controls">Customize controls</button><button class="secondary" id="pause-roster">Full team roster</button><button class="secondary" id="exit-match">Back to team selection</button><button class="secondary" id="save-return-modal">SAVE &amp; RETURN TO MENU</button>',resume);
  $('pause-roster').onclick=()=>showRoster(TEAMS[home].short,true);$('resume-match').onclick=resume;$('pause-controls').onclick=showControls;$('exit-match').onclick=returnToMenu;
}
function resume(){hideModal();resetInput();game.resume();$('pause').blur();}
function showControls(){
  const prior=game.mode;game.pause();controlTab=game.training?game.settings.playerMode:playerMode;
  const close=()=>{hideModal();refreshHints();if(prior==='paused')showPause();else if(['play','faceoff','goal','frozen'].includes(prior))game.resume();};
  showModal(`<button class="modal-close" id="close-controls" aria-label="Close controls">×</button><div class="eyebrow">YOUR KEYS. YOUR GAME.</div><h2 id="modal-title">CUSTOMIZE CONTROLS.</h2><p class="controls-tip">Move the mouse to position and sweep the blade. The puck is independent: only physical contact moves it. Pull back then flick through the puck for power. Hold middle mouse and move up/down to raise/lower the blade all the way above head height; left/right twists it through 360°. Hold Ctrl and drag to sweep sideways while raising/lowering. Scroll rotates the blade face; Ctrl + scroll rotates the toe vertically. Hold right mouse or Alt and move to turn your view and body. W A S D skates independently, S skates backward and B brakes. Goalies use Space for butterfly, Q/E to slide, G for glove and H for blocker. C changes camera, K toggles puck follow for both your camera and your character. You still skate and move the stick manually. Click the ice to lock the cursor.</p><div class="motion-settings"><label>Camera tilt <output id="pitch-value"></output><input type="range" id="motion-pitch" min="-30" max="30"></label><label>Shooting hand<select id="motion-hand"><option value="-1">Left</option><option value="1">Right</option></select></label><label>First-person FOV <output id="fov-value"></output><input type="range" id="motion-fov" min="65" max="115"></label><label>Mouse sensitivity <output id="speed-value"></output><input type="range" id="motion-speed" min="25" max="225" step="5"></label><label>Graphics<select id="motion-quality"><option value="performance">Performance</option><option value="high">High</option><option value="ultra">Ultra</option></select></label><label>FPS limit<select id="motion-fps"><option value="0">Display rate</option><option>30</option><option>60</option><option>90</option><option>120</option><option>144</option></select></label></div><div class="control-tabs"><button id="tab-skater">Skater</button><button id="tab-goalie">Goalie</button></div><p class="binding-note" id="binding-note">Click a binding, then press a key or mouse button. Conflicts swap automatically.</p><div id="binding-list"></div><p class="controls-tip" id="control-mode-tip"></p><div class="control-footer"><button class="secondary" id="reset-keys">Reset this layout</button><button class="primary" id="controls-done">DONE</button></div><small class="setting-note">Layouts are saved in this browser. Esc always pauses or cancels.</small>`,close);
  for(const key of Object.keys(prefs)){const el=$('motion-'+key);if(!el)continue;el.value=prefs[key];const update=()=>{if($(key+'-value'))$(key+'-value').textContent=el.value+(key==='speed'?'%':'°');};update();el.oninput=()=>{prefs[key]=key==='quality'?el.value:Number(el.value);update();applyMotion();try{localStorage.setItem('ice.motion.v1',JSON.stringify(prefs));}catch{}};}
  $('close-controls').onclick=close;$('controls-done').onclick=close;$('tab-skater').onclick=()=>{binding=null;controlTab='skater';drawBindings();};$('tab-goalie').onclick=()=>{binding=null;controlTab='goalie';drawBindings();};$('reset-keys').onclick=()=>{controls.reset(controlTab);binding=null;drawBindings();refreshHints();};drawBindings();
}
function drawBindings(){
  $('tab-skater').classList.toggle('active',controlTab==='skater');$('tab-goalie').classList.toggle('active',controlTab==='goalie');
  $('binding-list').innerHTML=Object.entries(controls.maps[controlTab]).map(([action,key])=>`<div class="bind-row"><span>${LABELS[action]}</span><button data-bind="${action}" aria-label="Change ${LABELS[action]} key">${keyLabel(key)}</button></div>`).join('');
  $('binding-list').querySelectorAll('[data-bind]').forEach(button=>button.onclick=()=>{binding={mode:controlTab,action:button.dataset.bind};$('binding-note').textContent='Press a key or mouse button. Esc cancels.';button.textContent='PRESS KEY…';button.classList.add('listening');});
  $('control-mode-tip').textContent=controlTab==='goalie'?'Move independently of the blade. Hold G/H to extend equipment (or the custom bindings). Freeze only a slow puck close to your pads.':'Mouse alone moves the stick; no target lock or possession assist. The optional keyboard swing moves your blade physically. Change players with Switch.' ;
}
function refreshHints(){
  const mode=game.mode==='menu'?playerMode:game.settings.playerMode,map=controls.maps[mode];const actions=mode==='goalie'?[['butterfly','Butterfly'],['slideLeft','Slide left'],['slideRight','Slide right'],['glove','Glove'],['blocker','Blocker'],['freeze','Freeze']]:[['stop','Brake'],['check','Body check'],['switch','Switch'],['sprint','Sprint'],['line','Next line']];
  $('key-hints').innerHTML=`<span><kbd>${keyLabel(map.up)} ${keyLabel(map.left)} ${keyLabel(map.down)} ${keyLabel(map.right)}</kbd> ${mode==='goalie'?'Position':'Skate'}</span>`+actions.map(([a,label])=>`<span><kbd>${keyLabel(map[a])}</kbd> ${label}</span>`).join('');$('shot-release-hint').textContent=`Release ${keyLabel(map.shoot)} to shoot`;$('attack-hint').textContent=mode==='goalie'?'PROTECT YOUR NET':'ATTACK RIGHT ›';
}
function setMode(mode){
  if(dynasty)mode=dynasty.role==='goalie'?'goalie':'skater';
  playerMode=mode;game.settings.playerMode=mode;$('mode-skater').classList.toggle('active',mode==='skater');$('mode-goalie').classList.toggle('active',mode==='goalie');$('mode-skater').setAttribute('aria-pressed',String(mode==='skater'));$('mode-goalie').setAttribute('aria-pressed',String(mode==='goalie'));$('mode-description').textContent=mode==='goalie'?'Lock into goal. Your skaters play as AI teammates.':'Control your skaters. Build the play.';$('mode-note').textContent=quickCards?'MY CARDS · QUICK MATCH ONLY':mode==='goalie'?'YOU DEFEND THE NET':'YOU ATTACK RIGHT';refreshPlayerPicker();refreshHints();configureTouch();
}
function refreshPlayerPicker(){
  const code=TEAMS[home].short,roster=rosterStore.get(code),keeper=playerMode==='goalie';$('player-select-label').textContent=keeper?'STARTING GOALIE':'STARTING SKATER';
  if(dynasty?.career){$('home-player').innerHTML='<option>'+esc(dynasty.profile.name)+' · '+esc(dynasty.profile.position)+'</option>';$('home-player').disabled=true;$('start').disabled=!view||!roster||!rosterStore.get(TEAMS[away].short);return;}
  const freeRoster=lineupUI?.current();const activeRoster=freeRoster||(dynasty?dxSources(roster||{players:[]},{players:[]})[0]:quickCards?quickHome(roster):expansion?.club().enabled?customizeRoster(expansion.homeRoster(roster?.players??[],expansion.club()),expansion.club()):roster?.players??[]);const players=activeRoster.filter(p=>keeper?p.position==='G':p.position!=='G'&&(!freeRoster||/^(L1-|D1-)/.test(p.lineupSlot)));const choices=keeper?chosenGoalies:chosenSkaters;$('home-player').disabled=!players.length;
  if(!players.some(p=>p.id===choices[code]))choices[code]=(freeRoster?players[0]:quickCards?players.find(p=>p.cardSlot===(keeper?'G1':'L1-C'))??players[0]:players.find(p=>p.lastName==='McDavid')??players[0])?.id;
  $('home-player').innerHTML=players.length?players.map(p=>`<option value="${p.id}">#${esc(p.number??'–')} ${esc(p.name)} · ${esc(p.position)}</option>`).join(''):'<option>Loading roster…</option>';
  if(choices[code]!=null)$('home-player').value=choices[code];const selected=players.find(p=>p.id===choices[code]);if($('starter-photo'))$('starter-photo').innerHTML=selected?photoMarkup(selected)+'<span>'+esc(selected.name)+' · #'+esc(selected.number??'–')+'</span>':'';lineupUI?.indicator();$('start').disabled=!view||!roster||!rosterStore.get(TEAMS[away].short)||(dynastyEmbedded&&!dynasty);$('academy-start').disabled=$('start').disabled;
  for(const side of ['home','away']){const team=TEAMS[side==='home'?home:away],r=rosterStore.get(team.short);$(side+'-roster').textContent=freeRoster&&side==='home'?'20 players · My lineup':r?`${r.count} players · Roster`:'View roster';}
}
function applyRosterPreview(){
  if(!['menu','intro'].includes(game.mode)||(intro&&intro.kind==='match'))return;const h=rosterStore.get(TEAMS[home].short),a=rosterStore.get(TEAMS[away].short);if(!h||!a)return;
  const freeRoster=lineupUI?.current();const signature=[freeRoster?.map(p=>p.id).join(','),dynasty?.token,quickCards?.map(p=>p._cid||p.slot).join(','),JSON.stringify(expansion?.club()),h.team,h.fetchedAt,a.team,a.fetchedAt,chosenSkaters[h.team],chosenGoalies[h.team]].join('|');if(signature===rosterSignature)return;rosterSignature=signature;const mode=game.mode;game.rosters=dynasty?dxSources(h,a):[freeRoster||(expansion?.club().enabled?customizeRoster(expansion.homeRoster(h.players,expansion.club()),expansion.club()):h.players),a.players];Object.assign(game.settings,{homeSkater:chosenSkaters[h.team],homeGoalie:chosenGoalies[h.team]});game.setupPlayers();game.faceoff(false);game.mode=mode;
}
function onRosterChange(status){
  $('roster-status').textContent=status.syncing?`Syncing ${status.done}/32 · ${status.players} players loaded`:status.failures.length?`${status.teams}/32 teams · ${status.players} players · ${status.failures.length} using saved rosters`:`${status.teams}/32 teams · ${status.players} players · Published roster ${status.oldest?new Date(status.oldest).toLocaleString():''}`;
  $('sync-now').disabled=status.syncing;$('sync-now').textContent=status.syncing?'SYNCING…':'SYNC';refreshPlayerPicker();applyRosterPreview();
}
function showRoster(teamCode=null,fromPause=false){
 const lineup=game.mode==='menu'?lineupUI?.current():game.rosters[0]?.some(p=>p.lineupSlot)?game.rosters[0]:null;if(lineup&&teamCode===TEAMS[home].short){lineupUI.showActive(lineup,()=>{hideModal();if(fromPause)showPause();},game.mode==='menu');return;}
 if(quickCards&&teamCode===TEAMS[home].short){const close=()=>{hideModal();if(fromPause)showPause();};showModal('<div class="eyebrow">QUICK 3D · MY CARDS</div><h2>YOUR EXHIBITION LINEUP</h2><ul>'+quickCards.map(p=>'<li>'+esc(p.slot)+' · '+esc(p.name)+' · '+p.ovr+' OVR</li>').join('')+'</ul><button class="primary" id="quick-roster-done">DONE</button>',close);$('quick-roster-done').onclick=close;return;}
 if(dynasty){const side=teamCode===dynasty.awayCode?1:0;const close=()=>{hideModal();if(fromPause)showPause();};const rows=dxSources(rosterStore.get(TEAMS[home].short)||{players:[]},rosterStore.get(TEAMS[away].short)||{players:[]})[side].map(p=>'<li>'+esc(p.name)+' · '+esc(p.position)+'</li>').join('');showModal('<div class="eyebrow">SCHEDULED LINEUP</div><h2>'+esc(dynasty.teams[side])+'</h2><ul>'+rows+'</ul><button id="dx-roster-done" class="primary">DONE</button>',close);$('dx-roster-done').onclick=close;return;}

  const close=()=>{hideModal();if(fromPause)showPause();};
  showModal(`<button class="modal-close" id="close-roster" aria-label="Close roster">×</button><div class="eyebrow">OFFICIAL NHL CURRENT ROSTERS</div><h2 id="modal-title">EVERY SHIFT STARTS HERE.</h2><div class="roster-filters"><label>TEAM<select id="roster-team"><option value="ALL">All 32 teams</option>${TEAMS.map(t=>`<option value="${t.short}">${esc(t.fullName)}</option>`).join('')}</select></label><label>FIND A PLAYER<input id="roster-search" type="search" placeholder="Player name, number, position…"></label></div><p class="roster-summary" id="roster-summary"></p><div id="roster-grid"></div><p class="setting-note">All players returned by the NHL’s current roster feeds are included. These feeds may include injured or reserve players; they do not cover every prospect or retired player. Selection changes apply to your next match.</p><button class="primary" id="roster-done">DONE</button>`,close);
  $('modal').classList.add('wide-modal');$('roster-team').value=teamCode??'ALL';rosterDialogTeam=teamCode??'ALL';$('close-roster').onclick=close;$('roster-done').onclick=close;$('roster-team').onchange=()=>{rosterDialogTeam=$('roster-team').value;drawRoster();};$('roster-search').oninput=drawRoster;drawRoster();
}
function drawRoster(){
  const filter=$('roster-team').value,q=$('roster-search').value.trim().toLocaleLowerCase();let count=0;
  const rows=[];for(const team of TEAMS){if(filter!=='ALL'&&filter!==team.short)continue;const roster=rosterStore.get(team.short);if(!roster){rows.push(`<p>${esc(team.fullName)} · Roster unavailable</p>`);continue;}const players=roster.players.filter(p=>`${p.name} ${p.number} ${p.position}`.toLocaleLowerCase().includes(q));count+=players.length;if(!players.length)continue;
    rows.push(`<div class="roster-team-heading"><img src="${team.logo}" alt=""><div><h3>${esc(team.fullName)}</h3><small>${roster.count} players · ${roster.localSource==='live'?'Synced':'Saved roster'} ${new Date(roster.fetchedAt).toLocaleString()}</small></div><a href="${roster.source}" target="_blank" rel="noopener">Source</a></div><div class="roster-players">`);
    for(const p of players){const chosen=(p.position==='G'?chosenGoalies:chosenSkaters)[team.short]===p.id;const label=p.position==='G'?'START IN GOAL':'START THIS SKATER';rows.push(`<article class="roster-player"><div class="roster-photo">${p.headshot?`<img src="${esc(p.headshot)}" loading="lazy" alt="${esc(p.name)}" onerror="this.style.display='none'">`:'<span>NHL</span>'}</div><div class="roster-player-copy"><small>${esc(p.position)} · #${esc(p.number??'–')} · ${esc(p.country)}</small><h4>${esc(p.name)}</h4><p>${p.height?`${p.height} cm`:''}${p.weight?` · ${p.weight} kg`:''}${p.hand?` · ${p.position==='G'?'Catches':'Shoots'} ${p.hand}`:''}</p><button data-player="${p.id}" data-team="${team.short}" class="${chosen?'chosen':''}">${chosen?'SELECTED':label}</button></div></article>`);}rows.push('</div>');
  }
  $('roster-summary').textContent=`${count} players shown · ${rosterStore.status().players} unique players across ${rosterStore.status().teams}/32 teams`;$('roster-grid').innerHTML=rows.join('')||'<p>No matching players.</p>';
  $('roster-grid').querySelectorAll('[data-player]').forEach(button=>button.onclick=()=>{const code=button.dataset.team,id=Number(button.dataset.player),p=rosterStore.get(code).players.find(p=>p.id===id);if(p.position==='G')chosenGoalies[code]=id;else chosenSkaters[code]=id;if(game.mode==='menu'){home=TEAMS.findIndex(t=>t.short===code);$('home-team').value=home;setMode(p.position==='G'?'goalie':'skater');updateTeams('home');}refreshPlayerPicker();applyRosterPreview();drawRoster();toast(`${p.name} selected for ${TEAMS.find(t=>t.short===code).city}`);});
}
function statTable(){return `<table class="stats"><thead><tr><th>${teamPresentation(game.settings,0,TEAMS).short}</th><th>MATCH STATS</th><th>${TEAMS[away].short}</th></tr></thead><tbody><tr><td>${game.stats.shots[0]}</td><td>Shots</td><td>${game.stats.shots[1]}</td></tr><tr><td>${game.stats.saves[0]}</td><td>Saves</td><td>${game.stats.saves[1]}</td></tr><tr><td>${game.stats.hits[0]}</td><td>Hits</td><td>${game.stats.hits[1]}</td></tr></tbody></table>`;}
function showIntermission(){const shootout=game.period===4,overtime=game.period===3;showModal(`<div class="eyebrow">${shootout?'OVERTIME COMPLETE':overtime?'TIED AT THE HORN':`END OF PERIOD ${game.period}`}</div><h2 id="modal-title">${shootout?'SHOOTOUT.':overtime?'3 ON 3 · NEXT GOAL WINS.':'BACK IN A MOMENT.'}</h2><div class="final-score">${game.score[0]}–${game.score[1]}</div>${statTable()}<p class="notice">Booth analysis: ${game.stats.shots[0]>game.stats.shots[1]?'Your team generated more pressure.':game.stats.shots[0]<game.stats.shots[1]?'The opposition has the shot advantage.':'Both clubs are trading chances.'} ${game.score[0]>game.score[1]?'Protect the lead without sitting back.':game.score[0]<game.score[1]?'Look for passing lanes and second chances.':'The next goal can change the game.'}</p><button class="primary" id="next-period">${shootout?'START SHOOTOUT':overtime?'START 3 ON 3 OVERTIME':`START PERIOD ${game.period+1}`}</button><button id="intermission-ice" class="secondary">DRIVE THE ZAMBONI</button>`);$('intermission-ice').onclick=()=>expansion.zamboni(true);$('next-period').onclick=()=>{hideModal();game.nextPeriod();};}
function showFinal(){if(game.settings.difficulty==='pleasedont'&&game.score[0]<game.score[1]&&!game.training&&!game.drill&&!dreadLoss.shown){hideModal();resetInput();if(document.pointerLockElement)document.exitPointerLock?.();audio.stopVoice();audio.stopCrowdChant();dreadLoss.run(()=>audio.muted,showFinal);return;}if(dynasty){dxFinish();showModal('<div class="eyebrow">'+(dynasty.career?'BE A PRO':'FRANCHISE MATCH')+' · FINAL</div><h2 id="modal-title">'+(dynasty.training?'DRILL COMPLETE':game.score[0]>game.score[1]?'VICTORY ON THE ICE.':'FINAL HORN.')+'</h2><div class="final-score">'+game.score[0]+'–'+game.score[1]+'</div>'+statTable()+(dynasty.training?'<p>Drill successes: '+game.drill.success+' / '+game.drill.total+'</p>':dynasty.career?'<p>YOUR NIGHT · '+game.proStats.goals+' G · '+game.proStats.assists+' A · '+game.proStats.shots+' shots · '+game.proStats.saves+' saves · '+game.proStats.hits+' hits</p>':'')+'<p id="dx-result-status">'+(dxAck?(dynasty?.career?'RECORDED · Career statistics and XP updated.':'RECORDED · Franchise standings and coins updated.'):'Submitting real match events to the franchise…')+'</p><button class="primary" id="dx-back">'+'SAVE &amp; RETURN TO MENU'+'</button>');$('dx-back').onclick=saveAndReturnMain;return;}if(expansion.final())return;const win=game.score[0]>game.score[1];showModal(`<div class="eyebrow">FINAL${game.shootoutResult?' / SHOOTOUT':game.period>3?' / OVERTIME':''}</div><h2 id="modal-title">${win?'THAT’S YOUR ICE.':'RUN IT BACK.'}</h2><p>${TEAMS[win?home:away].city} takes the win.</p><div class="final-score">${game.score[0]}–${game.score[1]}</div>${statTable()}${game.shootoutResult?'<p>Shootout: '+game.shootoutResult.goals.join('–')+'</p>':''}<button class="primary" id="rematch">PLAY AGAIN</button><button class="secondary" id="change-teams">Change teams</button>`);$('rematch').onclick=start;$('change-teams').onclick=returnToMenu;}
function refreshCamera(){if(!view)return;$('camera').querySelector('span').textContent=view.fallback?'2D overhead':CAMERAS.find(c=>c[0]===view.cameraMode)?.[1]||'Camera';$('camera-select').value=view.cameraMode;$('camera-select').disabled=!!view.fallback;$('camera').disabled=!!view.fallback;$('track-toggle').textContent=track?'PUCK FOLLOW: ON':'PUCK FOLLOW: OFF';$('track-toggle').setAttribute('aria-pressed',String(track));$('track-toggle').title='Turn your character and camera toward the puck (K)';}
function setCamera(mode){if(game.settings.manager&&!['broadcast','follow','overhead'].includes(mode))mode='broadcast';if(view&&!view.fallback){view.setCameraMode(mode);if(mode==='follow')track=true;refreshCamera();academy?.camera();}else if(view?.fallback)academy?.camera();}
function cameraToggle(){if(!view)return;const modes=game.settings.manager?['broadcast','follow','overhead']:CAMERAS.map(c=>c[0]);setCamera(modes[(modes.indexOf(view.cameraMode)+1)%modes.length]);}
function toggleTrack(){track=!track;refreshCamera();toast(track?'PUCK FOLLOW ON · CAMERA + PLAYER':'PUCK FOLLOW OFF');}
function showLesson(a){const [title,detail]=a.step;$('academy-counter').textContent='LESSON '+(a.index+1)+' / '+a.steps.length+' · '+a.role.toUpperCase();$('academy-title').textContent=title;$('academy-detail').textContent=a.step[2]==='free'?detail:a.complete?'✓ Skill mastered! Press Enter or Next to continue.':detail;$('academy-next').textContent=a.index===a.steps.length-1?'FINISH':'NEXT';$('academy-next').disabled=!a.complete;$('academy-panel').classList.toggle('mastered',a.complete);}
function startAcademy(){
 if(dynastyEmbedded&&!dynasty?.tutorial)return;
 const h=rosterStore.get(TEAMS[home].short),a=rosterStore.get(TEAMS[away].short);if(!view||!h||!a)return;
 hideModal();resetInput();audio.unlock().catch(()=>{});const choice=dynasty?.tutorial?dynasty.role:$('academy-role').value,role=choice.startsWith('goalie')?'goalie':'skater';
 game.start({home,away,difficulty:'rookie',periodLength:120,playerMode:role,matchType:'exhibition',rules:false,replays:false,customPlayer:null,pro:null,club:dynasty?.club?.enabled?{...dynasty.club,enabled:true}:{enabled:false}},dxSources(h,a));
 academy=new MouseAcademy(game,role,showLesson,choice.endsWith('-free'));stickFacing=0;view.yaw=0;view.pitch=-.5;track=false;if(!view.fallback)view.setCameraMode('first');refreshCamera();view.rebuildPlayers();$('menu').classList.add('hidden');$('hud').classList.remove('hidden');$('pause').classList.remove('hidden');$('academy-panel').classList.remove('hidden');document.body.classList.add('playing','academy-mode');document.body.classList.toggle('goalie-mode',role==='goalie');refreshHints();syncUI();
}
function exitAcademy(){if(dynasty?.tutorial){if(document.pointerLockElement)document.exitPointerLock?.();dxPost('DX_EXIT');return;}if(document.pointerLockElement)document.exitPointerLock?.();academy=null;game.training=null;game.mode='menu';game.settings.playerMode=playerMode;resetInput();hideModal();$('academy-panel').classList.add('hidden');$('menu').classList.remove('hidden');$('hud').classList.add('hidden');$('pause').classList.add('hidden');document.body.classList.remove('playing','goalie-mode','academy-mode');rosterSignature='';applyRosterPreview();view?.rebuildPlayers();refreshHints();}
function nextLesson(){if(!academy)return;resetInput();if(!academy.next()){if(dynasty?.tutorial){if(document.pointerLockElement)document.exitPointerLock?.();dxPost('DX_TUTORIAL_DONE');}else exitAcademy();}}
$('academy-start').onclick=startAcademy;$('academy-next').onclick=nextLesson;$('academy-skip').onclick=nextLesson;$('academy-retry').onclick=()=>{resetInput();academy?.prepare();};$('academy-exit').onclick=exitAcademy;
for(const [id,label] of CAMERAS){const option=document.createElement('option');option.value=id;option.textContent=label;$('camera-select').appendChild(option);}
$('camera-select').onchange=e=>setCamera(e.target.value);$('track-toggle').onclick=toggleTrack;

$('mode-skater').onclick=()=>setMode('skater');$('mode-goalie').onclick=()=>setMode('goalie');$('home-player').onchange=()=>{(playerMode==='goalie'?chosenGoalies:chosenSkaters)[TEAMS[home].short]=Number($('home-player').value);refreshPlayerPicker();applyRosterPreview();};$('home-roster').onclick=()=>showRoster(TEAMS[home].short);$('away-roster').onclick=()=>showRoster(TEAMS[away].short);$('all-rosters').onclick=()=>showRoster();$('sync-now').onclick=()=>rosterStore.sync();$('replay-intro').onclick=()=>beginIntro('opening');$('skip-intro').onclick=finishIntro;$('intro-sound').onclick=async()=>{await audio.unlock();if(audio.muted)audio.toggle();audio.cinematic();$('intro-sound').textContent='SOUND ENABLED';};
$('start').onclick=start;$('pause').onclick=showPause;$('how-to').onclick=showControls;$('help-game').onclick=showControls;$('camera').onclick=cameraToggle;
$('sound').addEventListener('click',()=>{if(anthemPlayer)queueMicrotask(()=>anthemPlayer.volume=audio.muted?0:.7);});
$('sound').onclick=()=>{const first=!audio.ctx;audio.unlock().catch(()=>{});const muted=first?audio.muted:audio.toggle();$('sound').classList.toggle('muted',muted);$('sound').setAttribute('aria-label',muted?'Unmute audio':'Mute audio');$('sound').title=muted?'Sound off':'Sound on';};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('Fullscreen is unavailable in this browser');}catch{toast('Fullscreen is unavailable in this browser');}};
function input(){
 if(game.settings.manager)return {};
 if(game.zamboni)return{x:(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),z:(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0),shoot:keys.has('Space')||keys.has('Mouse0'),stop:keys.has('KeyB')};
 const mode=game.settings.playerMode,held=a=>controls.held(mode,a,keys);let x=(held('right')?1:0)-(held('left')?1:0)+touch.x,z=(held('down')?1:0)-(held('up')?1:0)+touch.z;
 const n=Math.hypot(x,z);if(n>1){x/=n;z/=n;}
 const first=['first','chase'].includes(view?.cameraMode)&&!touchDevice,selected=game.players[game.selected];
 if(first&&mode!=='goalie'){const v=cameraInput(x,z,view.yaw);x=v.x;z=v.z;}
 const input={x,z,stop:held('stop')||touch.stop,oneTimer:held('oneTimer')||touch.oneTimer,aimDirection:(held('aimRight')?1:0)-(held('aimLeft')?1:0),aimVertical:(held('aimHigh')?1:0)-(held('aimLow')?1:0),shoot:held('shoot')||held('oneTimer')||touch.shoot,sprint:held('sprint')||touch.sprint,butterfly:held('butterfly')||touch.butterfly,recenter:false,glove:held('glove')||touch.glove,blocker:held('blocker')||touch.blocker};
 if(selected){const pose=mouse.pose();pose.hand=prefs.hand;pose.manualContact=true;
   Object.assign(input,{mouseStick:true,...pose,lookYaw:mode==='goalie'&&!track?0:stickFacing,puckFollow:track});
 }

 return input;
}

function performAction(action){
 if(game.settings.manager&&action!=='pause'&&action!=='camera')return;
  if(legends?.guest&&action!=='pause'&&action!=='camera'&&action!=='track')return;
  if(action==='track'){toggleTrack();return;}
  if(action==='pause'){if(game.mode==='paused'&&modalClose===resume)resume();else showPause();return;}
  if(game.mode==='paused')return;if(game.settings.pro&&game.benchRemaining>0)return;if(action==='camera'){cameraToggle();return;}
  if(game.settings.playerMode==='goalie'){game.goalieAction(action);return;}
  if(game.mode==='faceoff'&&action==='shoot'){game.drawFaceoff?.();return;}
  if(action==='shotType'){game.shotType=['wrist','slap','snap'][(['wrist','slap','snap'].indexOf(game.shotType)+1)%3];toast(game.shotType.toUpperCase()+' SHOT');}
  if(action==='pass')game.pass(undefined,input());if(action==='check')game.check();if(action==='switch')game.switchPlayer();if(action==='line')game.changeLine();
}
document.addEventListener('keydown',e=>{
  if(game.zamboni&&['KeyW','KeyA','KeyS','KeyD','Space','KeyB'].includes(e.code)&&$('modal-layer').classList.contains('hidden')){e.preventDefault();keys.add(e.code);return;}
  if(binding){e.preventDefault();e.stopPropagation();if(e.code==='Escape'){binding=null;drawBindings();$('binding-note').textContent='Binding cancelled.';return;}try{const other=controls.bind(binding.mode,binding.action,e.code);binding=null;drawBindings();refreshHints();$('binding-note').textContent=other?`Saved. Swapped the previous ${LABELS[other].toLowerCase()} key.`:'Saved in this browser.';}catch(error){$('binding-note').textContent=error.message;}return;}
  if(game.mode==='replay'&&['Escape','Space','Enter'].includes(e.code)){e.preventDefault();game.skipReplay();return;}
  if(intro){if(['Escape','Enter','Space'].includes(e.code)){e.preventDefault();finishIntro();}return;}
  if(e.code==='Tab'&&!$('modal-layer').classList.contains('hidden')){
    const focusable=[...$('modal').querySelectorAll('button,select,a,input,[tabindex="0"]')];const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}return;
  }
  if(legends?.guest&&e.code==='Escape'){e.preventDefault();showPause();return;}
  if(e.code==='Escape'){if(modalClose){e.preventDefault();modalClose();}else if(['play','faceoff','goal','frozen'].includes(game.mode)){e.preventDefault();showPause();}return;}
  if(!['play','faceoff','goal','frozen','paused'].includes(game.mode))return;
  if((legends?.mode==='local'||legends?.guest)&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyI','KeyJ','KeyK','KeyL','KeyU','KeyO','Numpad0','Numpad1'].includes(e.code)&&$('modal-layer').classList.contains('hidden')){e.preventDefault();keys.add(e.code);return;}
  if(!$('modal-layer').classList.contains('hidden')){if(controls.action(game.settings.playerMode,e.code)==='pause'&&modalClose===resume){e.preventDefault();resume();}return;}
  if(game.onBench&&game.mode==='play'&&!e.repeat){
   if(e.code==='KeyV'){game.benchWide=!game.benchWide;return;}
   if(e.code==='KeyR'){game.benchReplay();return;}
  }
  if(['AltLeft','AltRight'].includes(e.code)){e.preventDefault();altLook=true;return;}if(academy&&e.code==='Enter'&&academy.complete){e.preventDefault();if(!e.repeat)nextLesson();return;}const action=controls.action(game.settings.playerMode,e.code);if(!action)return;e.preventDefault();if(e.repeat)return;keys.add(e.code);performAction(action);
});
document.addEventListener('keyup',e=>{keys.delete(e.code);if(['AltLeft','AltRight'].includes(e.code))altLook=false;});
document.addEventListener('mousedown',e=>{
 if(game.settings.manager)return;
 const code='Mouse'+e.button;
 if(binding){e.preventDefault();e.stopPropagation();try{controls.bind(binding.mode,binding.action,code);binding=null;drawBindings();refreshHints();$('binding-note').textContent='Mouse binding saved.';}catch(error){$('binding-note').textContent=error.message;}return;}
 if(e.target.closest('button,input,select,textarea,a')||!$('modal-layer').classList.contains('hidden')||intro)return;
 if(game.zamboni){e.preventDefault();keys.add(code);return;}
 if(!['play','faceoff','goal','frozen'].includes(game.mode))return;
 e.preventDefault();const mode=game.settings.playerMode;
 if(e.button===2&&!controls.action(mode,code)){rightLook=true;rightDistance=0;return;}
 if(e.button===0&&!document.pointerLockElement&&!touchDevice&&!hadLock){hadLock=true;try{const p=view.renderer.domElement.requestPointerLock?.();p?.catch?.(()=>{});}catch{}return;}
 const action=controls.action(mode,code);keys.add(code);if(action)performAction(action);else if(e.button===0){if(mode==='goalie')touch.butterfly=true;else if(touchDevice)touch.shoot=true;}
});
document.addEventListener('wheel',e=>{
 if(!view||!['play','faceoff','frozen','goal','replay'].includes(game.mode)||!$('modal-layer').classList.contains('hidden')||e.target.closest('select,input'))return;
 e.preventDefault();mouse.tilt(-e.deltaY,e.ctrlKey);
},{passive:false});
document.addEventListener('auxclick',e=>{if(binding||document.body.classList.contains('playing'))e.preventDefault();});
document.addEventListener('mousemove',e=>{
 if(game.onBench&&game.mode!=='replay')return;
 if(game.mode==='replay'&&view){view.replayOrbit=(view.replayOrbit||0)+e.movementX*.008;return;}
 if(!view||game.zamboni||!['play','faceoff','goal'].includes(game.mode)||intro||!$('modal-layer').classList.contains('hidden'))return;
 const locked=document.pointerLockElement===view.renderer.domElement;if(!locked&&e.target.closest('button,select,input,#academy-panel')){lastMouse=null;return;}
 const dx=locked?e.movementX:lastMouse?e.clientX-lastMouse.x:0,dy=locked?e.movementY:lastMouse?e.clientY-lastMouse.y:0;lastMouse={x:e.clientX,y:e.clientY};
 if(rightLook||altLook){rightDistance+=Math.hypot(dx,dy);view.yaw=wrapAngle(view.yaw+dx*.0035);view.pitch=clamp(view.pitch-dy*.003,-1.25,.65);if(game.settings.playerMode!=='goalie'||track)stickFacing=view.yaw;return;}
 const precision=keys.has('Mouse1')&&!controls.action(game.settings.playerMode,'Mouse1');
 mouse.spatialMove(dx,dy,precision?'orient':e.ctrlKey?'height':'plane',performance.now());
});
let stickTouch=null;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&view&&e.target===view.renderer.domElement&&game.mode==='play'){stickTouch={id:e.pointerId,x:e.clientX,y:e.clientY};view.renderer.domElement.setPointerCapture?.(e.pointerId);}}, {passive:true});
document.addEventListener('pointermove',e=>{if(stickTouch?.id===e.pointerId){mouse.move(e.clientX-stickTouch.x,e.clientY-stickTouch.y);stickTouch.x=e.clientX;stickTouch.y=e.clientY;}});
document.addEventListener('pointerup',e=>{if(stickTouch?.id===e.pointerId)stickTouch=null;});document.addEventListener('pointercancel',()=>stickTouch=null);
document.addEventListener('pointerlockchange' ,()=>{lastMouse=null;hadLock=!!document.pointerLockElement;document.body.classList.toggle('dx-locked',hadLock);});
document.addEventListener('pointerlockerror',()=>{toast('Cursor lock unavailable · mouse gestures still work');});
document.addEventListener('mouseup',e=>{if(e.button>0&&document.body.classList.contains('playing'))e.preventDefault();keys.delete('Mouse'+e.button);if(e.button===2){rightLook=false;}if(e.button===0){touch.shoot=false;touch.butterfly=false;}});
document.addEventListener('contextmenu',e=>{if(binding||$('binding-list')||document.body.classList.contains('playing'))e.preventDefault();});

window.addEventListener('blur',()=>{resetInput();if(['play','faceoff','goal','frozen'].includes(game.mode))showPause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();if(['play','faceoff','goal','frozen'].includes(game.mode))showPause();}});
let joyPointer=null;
function moveStick(e){const r=$('joystick').getBoundingClientRect(),max=r.width*.34,dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2,n=Math.hypot(dx,dz);const scale=n>max?max/n:1;touch.x=dx*scale/max;touch.z=dz*scale/max;$('joystick-knob').style.transform=`translate(${dx*scale}px,${dz*scale}px)`;}
$('joystick').addEventListener('pointerdown',e=>{e.preventDefault();if(joyPointer!==null)return;joyPointer=e.pointerId;$('joystick').setPointerCapture(e.pointerId);moveStick(e);});
$('joystick').addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveStick(e);});
function endStick(e){if(e.pointerId!==joyPointer)return;joyPointer=null;touch.x=touch.z=0;$('joystick-knob').style.transform='';}
$('joystick').addEventListener('pointerup',endStick);$('joystick').addEventListener('pointercancel',endStick);$('joystick').addEventListener('lostpointercapture',endStick);
function configureTouch(){
  const goalie=playerMode==='goalie';const buttons=goalie?[['slideLeft','SLIDE L'],['butterfly','BUTTERFLY'],['slideRight','SLIDE R'],['shoot','SHOOT'],['poke','POKE'],['freeze','FREEZE'],['clear','CLEAR'],['glove','GLOVE'],['blocker','BLOCKER'],['dive','DIVE']]:[['switch','SWITCH'],['sprint','SPRINT'],['stop','STOP'],['oneTimer','WINDUP'],['check','CHECK'],['pass','PASS'],['shoot','SHOOT']];
  const box=document.querySelector('.touch-buttons');box.classList.toggle('goalie-touch',goalie);box.innerHTML=buttons.map(([a,label])=>`<button data-touch="${a}" class="${a==='shoot'?'touch-shot':['switch','sprint'].includes(a)?'touch-small':''}">${label}</button>`).join('');
  box.querySelectorAll('[data-touch]').forEach(button=>{const action=button.dataset.touch;const hold=['shoot','sprint','butterfly','glove','blocker','recenter','stop','oneTimer'].includes(action);button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('active');audio.unlock().catch(()=>{});if(hold)touch[action]=true;else performAction(action);});const end=()=>{button.classList.remove('active');if(hold)touch[action]=false;};button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',end);});
}
configureTouch();
// A compact live map keeps off-screen teammates visible when following the puck.
const map=document.createElement('canvas');map.id='minimap';map.width=256;map.height=132;map.setAttribute('aria-label','Live rink map with both teams and the puck');$('hud').appendChild(map);const mc=map.getContext('2d');
function drawMap(){
  const visible=true;map.classList.toggle('hidden',!visible);if(!visible)return;
  mc.clearRect(0,0,256,132);mc.fillStyle='#091928d9';mc.beginPath();mc.roundRect(2,2,252,128,20);mc.fill();mc.strokeStyle='#adc5d644';mc.lineWidth=2;mc.stroke();
  mc.strokeStyle='#92bfd33f';for(const x of [89,128,167]){mc.beginPath();mc.moveTo(x,3);mc.lineTo(x,129);mc.stroke();}
  mc.beginPath();mc.arc(128,66,17,0,Math.PI*2);mc.stroke();
  for(const p of game.players){if(p.active===false)continue;mc.fillStyle=p.id===game.selected?'#cefa54':p.team===0?TEAMS[home].color:'#ffffff';mc.beginPath();mc.arc(128+p.x*2.05,66+p.z*2.1,p.id===game.selected?5:3.4,0,Math.PI*2);mc.fill();}
  mc.strokeStyle='#020712';mc.lineWidth=3;mc.fillStyle='#ffee51';mc.beginPath();mc.arc(128+game.puck.x*2.05,66+game.puck.z*2.1,5,0,Math.PI*2);mc.stroke();mc.fill();
}
// Manager broadcast controls are independent from player input.
let managerSpeed=2,managerUI=null;
function managerPanel(){
 if(!game.settings.manager||intro||game.mode==='menu'||game.mode==='final'){if(managerUI)managerUI.hidden=true;return;}
 if(!managerUI){
  const style=document.createElement('style');style.textContent='.manager-game #key-hints,.manager-game .player-hud,.manager-game #stick-status,.manager-game #dxReticle,.manager-game .dx-mouse-hint,.manager-game #puck-beacon,.manager-game #touch-controls,.manager-game #track-toggle{display:none!important}.manager-desk{position:absolute;left:16px;bottom:20px;z-index:25;width:min(420px,90vw);background:#061321e8;border:1px solid #6dcaef80;border-radius:13px;padding:14px;color:#fff;pointer-events:auto;box-shadow:0 8px 25px #0009}.manager-desk[hidden]{display:none}.manager-desk h3{font-size:18px;margin:5px 0}.manager-desk small{color:#90e7ff;font-weight:bold;letter-spacing:.05em}.manager-desk p{font-size:12px;margin:7px 0;color:#cde5f8}.manager-desk button{background:#153755;color:white;border:1px solid #7ed6ff88;padding:9px 13px;border-radius:7px;cursor:pointer;font-weight:bold}.manager-desk button[disabled]{opacity:.5;cursor:default}.manager-desk #manager-challenge{background:#e4b85c;color:#101c26}.manager-desk .manager-buttons{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.manager-desk progress{width:100%;accent-color:#87e5ff}.manager-desk[data-review="true"]{left:50%;bottom:13%;transform:translateX(-50%);border-color:#f0be66}.manager-desk #manager-call[hidden]{display:none}';document.head.append(style);
  managerUI=document.createElement('section');managerUI.className='manager-desk';managerUI.setAttribute('aria-label','Manager broadcast desk');managerUI.innerHTML='<small>COACH · LIVE BROADCAST</small><h3 id="manager-title">Watch the action</h3><p id="manager-detail">Both teams play with AI.</p><div class="manager-buttons" id="manager-controls"><button id="manager-camera">CAMERA</button><button id="manager-speed">SPEED 2×</button><button id="manager-line">CHANGE LINE</button></div><div id="manager-call" hidden><progress id="manager-timer" max="8" value="8"></progress><div class="manager-buttons"><button id="manager-challenge">CHALLENGE CALL</button><button id="manager-accept">LET CALL STAND</button></div></div>';document.body.append(managerUI);
  $('manager-camera').onclick=()=>cameraToggle();$('manager-speed').onclick=()=>{managerSpeed=managerSpeed===1?2:managerSpeed===2?4:1;$('manager-speed').textContent='SPEED '+managerSpeed+'×';};$('manager-line').onclick=()=>{if(game.mode==='play'&&game.changeLine(0))toast('Coach: fresh line on the ice.');};$('manager-challenge').onclick=()=>game.challengeCall();$('manager-accept').onclick=()=>game.acceptCall();
 }
 managerUI.hidden=game.mode==='paused'||game.mode==='intermission';const r=game.managerReview;
 managerUI.dataset.review=String(!!r);$('manager-controls').hidden=!!r;$('manager-call').hidden=!r;
 if(!r){$('manager-title').textContent='Manager · '+game.managerReviews+' reviews';$('manager-detail').textContent='Watch both AI teams. Challenge the next goal or penalty when the referee stops play.';return;}
 $('manager-title').textContent=r.phase==='offer'?(r.kind==='goal'?'GOAL ON THE ICE':'PENALTY CALLED'):r.phase==='reviewing'?'REFEREE REVIEW':r.overturned?(r.kind==='goal'?'NO GOAL':'PENALTY RESCINDED'):(r.kind==='goal'?'GOAL STANDS':'PENALTY STANDS');
 $('manager-detail').textContent=r.phase==='offer'?r.detail+' · '+(r.team===0?'Your franchise':'Opposition')+' · Challenge this call?':r.phase==='reviewing'?'The referee is skating to center ice to announce the decision.':r.overturned?'Challenge successful. The call is overturned.':'Challenge denied. The original call stands.';
 $('manager-timer').max=r.phase==='offer'?8:r.phase==='reviewing'?3.5:2.7;$('manager-timer').value=Math.max(0,r.remaining);$('manager-challenge').disabled=r.phase!=='offer';$('manager-accept').disabled=r.phase!=='offer';
}
function syncUI(){
 managerPanel();
 const hud=$('legacy-commentary');if(hud){hud.hidden=performance.now()>legacyUntil||!legacyComment||!['play','goal','replay','faceoff'].includes(game.mode);hud.textContent=legacyComment;}
 if(game.mode==='final'&&!legacyFriendLogged&&['host','guest','local'].includes(legends?.mode)){legacyFriendLogged=true;try{const list=JSON.parse(localStorage.getItem('ice.friend.results.v1')||'[]');list.unshift({home:TEAMS[game.settings.home].short,away:TEAMS[game.settings.away].short,score:[...game.score],date:new Date().toLocaleDateString(),mode:legends.mode});localStorage.setItem('ice.friend.results.v1',JSON.stringify(list.slice(0,100)));}catch{}}
 if(game.mode==='menu')legacyFriendLogged=false;
  document.body.classList.toggle("bench-live",game.onBench&&!game.settings.manager);
  document.body.classList.toggle('dx-first',view?.cameraMode==='first'&&!game.onBench&&!intro&&['play','faceoff','goal'].includes(game.mode));
  if(game.zamboni){$('callout').classList.add('hidden');$('shot-hud').classList.add('hidden');return;}
  $('home-score').textContent=game.score[0];$('away-score').textContent=game.score[1];
  const secs=Math.ceil(game.clock);$('clock').textContent=game.period>3&&secs<=0?'SD':`${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`;
  $('period-label').textContent=game.shootout?'SO':academy?'PRACTICE':(['','1ST','2ND','3RD'][game.period]||'OT');if(academy)$('clock').textContent=(academy.index+1)+'/'+academy.steps.length;$('shot-count').textContent=`SHOTS ${game.stats.shots[0]} – ${game.stats.shots[1]}`;
  const p=game.players[game.selected];$('player-role').textContent=p.role;$('player-name').textContent=p.lastName||p.name;$('player-number').textContent=`#${p.number}`;$('possession').textContent=game.settings.playerMode==='goalie'?(p.glove>.7?'GLOVE EXTENDED':p.blocker>.7?'BLOCKER EXTENDED':p.butterfly?'BUTTERFLY':'PROTECT THE NET'):p.brokenStick?'BROKEN STICK · RETURN TO BENCH':'FREE PUCK · '+Math.round(Math.hypot(game.puck.vx,game.puck.vz)*.68)+' MPH';
  $('stamina-bar').style.width=`${game.stamina*100}%`;$('stamina-bar').style.background=game.stamina<.2?'#ff6a5a':'var(--lime)';
  $('shot-hud').classList.toggle('hidden',game.charge<=0);$('power-bar').style.width=`${game.charge*100}%`;
  if(game.mode==='faceoff'){
    const n=Math.max(1,Math.ceil(game.phaseTimer));$('callout').classList.remove('hidden');$('callout-kicker').textContent=game.period>3?'SUDDEN DEATH':`PERIOD ${game.period}`;$('callout-title').textContent=n===3?'FACE OFF':String(n);$('callout-detail').textContent=game.settings.playerMode==='goalie'?'Get set. Protect your net.':game.phaseTimer<=.32?'FLICK / SPACE NOW!':'Time a sweep as the puck drops. Aim left or right.';
    if(n!==lastCountdown){audio.tone(n===1?740:520,.11,'sine',.08);lastCountdown=n;}
  }else if(game.mode==='goal'){
    const team=teamPresentation(game.settings,game.lastGoal.team,TEAMS);$('callout').classList.remove('hidden');$('callout-kicker').textContent=`${team.city.toUpperCase()} SCORES`;$('callout-title').textContent='GOOOAL!';$('callout-detail').textContent=`${game.lastGoal.scorerName} · ${teamPresentation(game.settings,0,TEAMS).short} ${game.score[0]}  –  ${game.score[1]} ${TEAMS[away].short}`;
  }else if(game.mode==='frozen'){$('callout').classList.remove('hidden');$('callout-kicker').textContent='PLAY STOPPED';$('callout-title').textContent=game.drill?'ATTEMPT COMPLETE':'PUCK FROZEN';$('callout-detail').textContent=game.drill?'Next attempt coming up.':'Faceoff in the defensive zone.';}else{$('callout').classList.add('hidden');lastCountdown=0;}
  const so=game.shootout,soHud=$('shootout-hud');if(soHud){soHud.classList.toggle('hidden',!so);if(so){const marks=t=>Array.from({length:Math.max(3,so.attempts[t])},(_,i)=>so.history[t][i]===true?'●':so.history[t][i]===false?'×':'○').join(' ');soHud.innerHTML='<b>'+marks(0)+'</b> '+so.goals.join(' – ')+' <b>'+marks(1)+'</b> · '+(so.watch?'WATCH AI':so.turn===0?'YOUR SHOT':'MAKE THE SAVE');if(game.mode==='faceoff'){ $('callout-kicker').textContent='SHOOTOUT';$('callout-title').textContent='ATTEMPT '+(so.attempts[so.turn]+1);$('callout-detail').textContent=so.watch?'Watch the AI attempt.':so.turn===0?'Skate and shoot the puck.':'Protect the net.';}else if(game.mode==='frozen'){$('callout-kicker').textContent='SHOOTOUT';$('callout-title').textContent=so.history[so.turn].at(-1)?'GOAL!':'NO GOAL';}}}
  if(game.mode!==previousMode){const mode=game.mode;previousMode=mode;if(!legends?.guest){if(mode==='intermission')showIntermission();if(mode==='final')showFinal();}}
  drawMap();if(!game.training&&!legends?.guest)expansion?.tick();if(game.delayedPenalty&&game.mode==='play'){$('extra-hud').textContent='DELAYED PENALTY · Play continues until the offending team touches the puck';}
}
function updateMouseHUD(){
 if(game.settings.manager)return;
 const pose=mouse.pose(),p=game.players[game.selected];$('stick-label').textContent=rightLook||altLook?'FREE LOOK':pose.stickArmed?'WINDUP':pose.stickLift>.2?(p?.goalie?'HIGH COVERAGE':'BLADE RAISED'):p?.butterfly?'BUTTERFLY':'STICK CONTROL';$('blade-degrees').textContent='HEIGHT '+Math.round((p?.blade?.y??.23)*10)/10+' ft · TILT '+mouse.angle+'° · TURN '+Math.round(mouse.twist*180/Math.PI)+'° · TOE '+mouse.roll+'°';$('stick-status').classList.toggle('armed',pose.stickArmed);$('stick-point').style.transform='translate('+pose.stickX*21+'px,'+(-pose.stickReach*21)+'px)';
 const beacon=$('puck-beacon'),pos=view.projectPuckIndicator?.();beacon.classList.toggle('hidden',!pos||(!pos.off&&view.cameraMode==="first")||!['play','faceoff','goal','frozen'].includes(game.mode)||intro);
 if(pos){beacon.style.left=pos.x+'px';beacon.style.top=pos.y+'px';beacon.classList.toggle('offscreen',pos.off);beacon.querySelector('i').style.transform='rotate('+pos.angle+'deg)';beacon.querySelector('span').textContent=pos.off?(pos.behind?'PUCK BEHIND':'PUCK')+' '+Math.round(Math.hypot(game.puck.x-(p?.x||0),game.puck.z-(p?.z||0)))+' ft':'PUCK';}
}
let lastDraw=-Infinity;
function frame(t){const dt=Math.min((t-(rafLast||t))/1000,.05);rafLast=t;accumulator+=dt;
 legends?.tick(keys);if(!legends?.guest)advanceIntro(dt);const p=game.players[game.selected];if(p&&!game.settings.manager&&['play','faceoff','goal'].includes(game.mode)){
 const follow=followPuckPose(game,p,view,dt,track,rightLook||altLook);
 if(follow){view.yaw=stickFacing=follow.yaw;view.pitch=follow.pitch;}
 const held=a=>controls.held(game.settings.playerMode,a,keys);const x=(held('aimRight')?1:0)-(held('aimLeft')?1:0),y=(held('aimLow')?1:0)-(held('aimHigh')?1:0);
 if((x||y)&&legends?.mode!=='local'&&!legends?.guest)mouse.move(x*dt*120,y*dt*120,performance.now());
 const pose=mouse.pose();view.stickX=pose.stickX;view.stickReach=pose.stickReach;
 const gesture=mouse.consume();if(gesture&&game.mode==='faceoff')performStickGesture(game,gesture);

 }
 while(accumulator>=1/120){const i=input();if(!legends?.guest&&(academy||!expansion.updateMini(1/120,i))){const loops=game.settings.manager&&['play','faceoff','goal','frozen'].includes(game.mode)?managerSpeed:1;for(let n=0;n<loops;n++){game.update(1/120,i);if(game.managerReview)break;}}if(game.mode==='play')academy?.tick(1/120,i);accumulator-=1/120;}
 if(!prefs.fps||t-lastDraw>=1000/prefs.fps-1){view.render(dt);updateMouseHUD();lastDraw=t;}uiClock+=dt;if(uiClock>.06){syncUI();uiClock=0;}requestAnimationFrame(frame);
}
const expansionAPI={previewCeremony:()=>anthemPrelude(true),game,audio,rosterStore,refreshClub,controlLabel:(mode,action)=>keyLabel(controls.maps[mode][action]||action),showModal,hideModal,toast,start,setMode,returnToMenu,showIntermission,has3D:()=>!!view&&!view.fallback,refreshView:()=>view?.rebuildPlayers(),impact:(x,z)=>view?.decor?.impact(x,z),passKey:()=>keyLabel(controls.maps.skater.pass),setTeams:(h,a)=>{if(dynastyEmbedded)return;$('home-team').value=h;$('away-team').value=a;updateTeams();}};
$('arena-studio').onclick=()=>openArena({...expansionAPI,club:()=>expansion.club(),saveStudio:studio=>{const club=expansion.club();club.studio=studio;expansionAPI.onClubSaved(club);expansion.setClub(club);}});
teamAI=installTeamAI({...expansionAPI,teams:TEAMS,matchCodes:()=>[TEAMS[home].short,TEAMS[away].short]});expansionAPI.openTeamAI=()=>teamAI.open();
lineupUI=installLineup({...expansionAPI,teams:TEAMS,homeCode:()=>TEAMS[home].short,onLineupChange:()=>{rosterSignature='';const active=lineupUI?.current(),code=TEAMS[home].short;if(active){chosenSkaters[code]=active[0].id;chosenGoalies[code]=active.find(p=>p.lineupSlot==='G1').id;}refreshPlayerPicker();applyRosterPreview();view?.rebuildPlayers();}}); 
expansionAPI.openLineup=()=>lineupUI.open();
expansion=installStandalone(expansionAPI,installElite(expansionAPI,installExpansion(expansionAPI)));
refreshClub();teamAI.indicator();
document.querySelector('.topbar .wordmark').onclick=e=>{e.preventDefault();saveAndReturnMain();};
function refreshClub(){
 if(!expansion)return;if(dynastyEmbedded){updateTeams();return;}const club=expansion.club();let option=$('home-team').querySelector('option[value="club"]');if(!option){option=document.createElement('option');option.value='club';$('home-team').appendChild(option);}option.textContent='★ '+club.city+' '+club.name+' (Custom)';
 $('home-team').value=club.enabled?'club':String(home);game.settings.club={...club};rosterSignature='';updateTeams('home');
}
function runGame(){if(winter){document.body.classList.add('winter-classic');game.settings.winter=true;const label=document.querySelector('.card-header span');if(label)label.textContent='WINTER CLASSIC · OUTDOOR EXHIBITION';}if(!$('legacy-commentary')){const b=document.createElement('div');b.id='legacy-commentary';b.hidden=true;b.style.cssText='position:fixed;bottom:14%;left:50%;transform:translateX(-50%);max-width:min(85vw,620px);z-index:16;pointer-events:none;background:#071526d9;color:#d8f4ff;border:1px solid #72b7e1;border-radius:8px;padding:10px 16px;text-align:center;font-weight:bold';document.body.append(b);}if(quickCards){document.querySelector('.card-header span').textContent='MY CARD LINEUP · QUICK MATCH';$('mode-note').textContent='MY CARDS · QUICK MATCH ONLY';const note=document.createElement('p');note.className='setting-note';note.textContent='To edit cards or open packs, return to your original game tab and open Quick 3D again.';$('start').after(note);}applyMotion(); $('loading').classList.add('hidden');refreshPlayerPicker();refreshHints();if(!dynastyEmbedded)beginIntro('opening');void rosterStore.init().then(()=>{if(dynastyEmbedded){dxReady=true;dxPost('DX_READY');}});requestAnimationFrame(frame);}
try{view=new RinkRenderer($('rink'),game);runGame();}catch(error){
  console.error(error);$('loading').innerHTML='<div class="wordmark">RINK<span>26</span></div><h2>3D GRAPHICS NEED YOUR GPU</h2><p style="max-width:480px;padding:0 25px;text-align:center;color:#a8bacb">The original 3D characters are restored. In Chrome or Edge on Windows, open Settings → System, enable graphics acceleration, restart the browser, then return here.</p><button class="primary" style="width:200px" id="reload">RETRY 3D</button><button class="secondary" id="compat">PLAY 2D COMPATIBILITY MODE</button><button class="secondary" id="menus-only">TEAM & CAREER MENUS</button>';$('reload').onclick=()=>location.reload();$('compat').onclick=()=>{view=new CompatibilityRenderer($('rink'),game);refreshCamera();runGame();};$('menus-only').onclick=()=>{$('loading').classList.add('hidden');game.mode='menu';rosterStore.init();};
}
// WebMCP shares the same state and actions as the visible game controls.
if(document.modelContext?.registerTool){
  const lifetime=new AbortController();
  const register=tool=>{try{Promise.resolve(document.modelContext.registerTool(tool,{signal:lifetime.signal})).catch(()=>{});}catch{}};
  register({name:'read_hockey_match',title:'Read hockey match',description:'Read the current score, period, clock, teams, match phase, and match statistics.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:false},execute(input){if(input&&Object.keys(input).length)throw new Error('No inputs expected');return game.snapshot();}});
  register({name:'start_hockey_match',title:'Start hockey match',description:'Start a new match from the team selection screen with a team, opponent, and difficulty. Does not replace an active match.',inputSchema:{type:'object',properties:{home:{type:'string',enum:TEAMS.map(t=>t.fullName)},away:{type:'string',enum:TEAMS.map(t=>t.fullName)},difficulty:{type:'string',enum:['rookie','pro','allstar','hell','nomercy','pleasedont']}},required:['home','away','difficulty'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){if(dynastyEmbedded)throw new Error('This is a locked franchise game');if(!input||Object.keys(input).some(k=>!['home','away','difficulty'].includes(k)))throw new Error('Invalid match settings');const h=TEAMS.findIndex(t=>t.fullName===input.home),a=TEAMS.findIndex(t=>t.fullName===input.away);if(h<0||a<0||h===a||!['rookie','pro','allstar','hell','nomercy','pleasedont'].includes(input.difficulty))throw new Error('Choose two different listed teams and a valid difficulty');if(game.mode!=='menu')throw new Error('Return to team selection before starting another match');if(!view)throw new Error('3D graphics unavailable');$('home-team').value=h;$('away-team').value=a;$('difficulty').value=input.difficulty;updateTeams();start();return game.snapshot();}});
  window.addEventListener('pagehide',()=>lifetime.abort(),{once:true});
}

setInterval(()=>{if(!document.hidden)void rosterStore.sync();},15*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-Date.parse(rosterStore.lastAttempt??0)>15*60*1000)void rosterStore.sync();});






