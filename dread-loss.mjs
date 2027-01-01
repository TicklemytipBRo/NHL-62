// A verified Myinstants sound-effect URL (no music). Browser audio settings still apply.
export const SCREAM_URL='https://www.myinstants.com/media/sounds/man-screaming-bass-boosted.mp3';
export class DreadLoss{
 constructor(){this.shown=false;this.timers=[];this.sound=null;this.overlay=null;this.onEscape=null;this.scaring=false;}
 prepare(prime=true){const sound=new Audio(SCREAM_URL);this.sound=sound;sound.preload='auto';sound.volume=.40;sound.load();if(prime){sound.muted=true;sound.play().then(()=>{if(this.sound===sound&&!this.scaring){sound.pause();sound.currentTime=0;sound.muted=false;}}).catch(()=>{sound.muted=false;});}}
 reset(){for(const id of this.timers)clearTimeout(id);this.timers=[];if(this.sound){this.sound.pause();this.sound=null;}this.overlay?.remove();this.overlay=null;if(this.onEscape)document.removeEventListener('keydown',this.onEscape,true);this.onEscape=null;this.shown=false;this.scaring=false;}
 run(isMuted,done){
  if(this.shown)return;this.shown=true;
  const el=document.createElement('div');el.className='dread-loss';el.setAttribute('role','dialog');el.setAttribute('aria-label','Defeat sequence');
  el.innerHTML='<div class="dread-message">I told you not to play this mode</div><div class="dread-mask" aria-hidden="true"><div class="dread-head"><i class="dread-eye left"></i><i class="dread-eye right"></i><i class="dread-nose"></i><i class="dread-mouth"></i><i class="dread-vent v1"></i><i class="dread-vent v2"></i></div></div><button class="dread-skip" type="button">Skip sequence (Esc)</button>';
  document.body.append(el);this.overlay=el;const after=(ms,fn)=>this.timers.push(setTimeout(fn,ms));
  let ended=false;const finish=()=>{if(ended)return;ended=true;for(const id of this.timers)clearTimeout(id);this.timers=[];this.sound?.pause();el.remove();this.overlay=null;document.removeEventListener('keydown',this.onEscape,true);this.onEscape=null;done();};
  this.onEscape=e=>{if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish();}};document.addEventListener('keydown',this.onEscape,true);el.querySelector('button').onclick=finish;el.querySelector('button').focus({preventScroll:true});
  requestAnimationFrame(()=>el.classList.add('black'));
  after(2600,()=>el.classList.add('message'));
  after(5900,()=>{el.classList.remove('message');el.classList.add('scare');if(!isMuted()){this.scaring=true;if(!this.sound)this.prepare(false);this.sound.muted=false;this.sound.currentTime=0;this.sound.play().catch(()=>{ /* Autoplay or network may block the external clip. */ });}});
  after(8800,finish);
 }
}
