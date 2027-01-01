// Original air-horn effects. Each entry specifies the bell frequencies, blast
// lengths and air pressure falloff. No recorded audio or goal songs.
export const horns={
 EDM:[[114,145,171],[1.52,.78,.94],.973],CGY:[[128,160,194],[1.15,.7,1.1],.982],
 TOR:[[123,155,182],[1.9,.84],.981],VAN:[[97,122,148],[2.65],.95],
 MTL:[[135,162,201],[1.41,.67,.72],.985],BOS:[[118,141,181],[1.86,1.18],.964],
 NYR:[[159,198,238],[.79,.81,1.03],.99],WPG:[[100,126,152],[1.16,1.88],.958],
 ANA:[[137,174,209],[1.45,1.22],.978],BUF:[[124,147,184],[1.63,.9],.963],
 CAR:[[102,133,159],[2.26,.62],.95],CHI:[[125,157,189],[1.26,.87,1.32],.974],
 COL:[[152,185,223],[1.08,.87,.9],.961],CBJ:[[115,138,170],[.9,1.67],.977],
 DAL:[[131,166,195],[1.75,.65,.91],.96],DET:[[110,139,165],[2.4,.76],.972],
 FLA:[[141,172,216],[1.17,1.26],.986],LAK:[[104,130,158],[1.65,1.62],.963],
 MIN:[[111,136,169],[1.26,.67,1.05],.98],NSH:[[121,153,180],[1.8,.96,.66],.956],
 NJD:[[146,179,219],[1.12,1.55],.97],NYI:[[134,161,203],[.86,.86,1.4],.967],
 OTT:[[139,168,208],[1.48,.85,.85],.97],PHI:[[151,188,228],[1.6,.72],.959],
 PIT:[[116,149,178],[1.25,.85,1.4],.97],SJS:[[99,119,151],[2.84],.963],
 SEA:[[85,104,129],[2.47,1.03],.935],STL:[[120,142,183],[1.22,1.46],.966],
 TBL:[[147,187,225],[1.51,.84,1.04],.987],UTA:[[108,131,161],[1.38,1.02],.965],
 VGK:[[106,134,162],[1.7,.62,1.19],.957],WSH:[[154,197,231],[1.33,.75,1.08],.983]
};
export function volume(code){
 try{const raw=localStorage.getItem('horn.'+code);if(raw!==null)return Math.min(100,Math.max(0,Number(raw)||0));}catch{}
 return 65;
}
export function blast(audio,code,custom){
 const c=audio.ctx;if(!c||audio.muted)return;
 const [hz,lengths,fall]=custom?[[1,1.243,1.501].map(v=>v*custom.pitch),Array.from({length:custom.bursts},(_,i)=>i?.82:1.48),.966]:horns[code]||horns.EDM;
 const level=(custom?.volume??volume(code))*.001;
 audio.hornStop?.();
 const mix=c.createGain(),cut=c.createBiquadFilter(),delay=c.createDelay(),echo=c.createGain();
 cut.frequency.value=1360;mix.connect(cut).connect(audio.effects);
 delay.delayTime.value=.178;echo.gain.value=.31;cut.connect(delay).connect(echo).connect(audio.effects);echo.connect(delay);
 let t=c.currentTime+.015;
 for(const seconds of lengths){
  for(const f of hz){
   const osc=c.createOscillator(),gain=c.createGain();osc.type='sawtooth';
   osc.frequency.setValueAtTime(f*.92,t);osc.frequency.linearRampToValueAtTime(f,t+.06);
   osc.frequency.linearRampToValueAtTime(f*fall,t+seconds);
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+.055);
   gain.gain.linearRampToValueAtTime(level*.87,t+seconds-.08);gain.gain.linearRampToValueAtTime(0,t+seconds);
   osc.connect(gain).connect(mix);osc.start(t);osc.stop(t+seconds+.02);
  }
  t+=seconds+.18;
 }
 const stop=()=>{mix.disconnect();cut.disconnect();delay.disconnect();echo.disconnect();};
 audio.hornStop=stop;setTimeout(stop,1000*(t-c.currentTime+1.6));
}
