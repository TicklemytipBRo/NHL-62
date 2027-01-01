import {ICE} from './physics.mjs?v=rink27';
import {TEAMS} from './teams.mjs?v=rink27';
// Optional compatibility view for devices that cannot create a WebGL context.
export class CompatibilityRenderer {
 constructor(container,game){this.game=game;this.fallback=true;this.yaw=0;this.pitch=-.4;this.cameraMode='overhead';this.camera={aspect:1};this.cinematic=null;this.canvas=document.createElement('canvas');container.replaceChildren(this.canvas);this.renderer={domElement:this.canvas};this.ctx=this.canvas.getContext('2d');this.visualTime=0;this.flash=0;}
 setQuality(){} setCameraMode(){} rebuildPlayers(){}
 projectPuckIndicator(){const c=this.canvas,k=this.game.puck,s=Math.max(.1,Math.min((c.clientWidth-40)/124,(c.clientHeight-150)/66));return {x:c.clientWidth/2+k.x*s,y:c.clientHeight/2+12+k.z*s,off:false,angle:0};} goal(){this.flash=2;}
 render(dt){const c=this.canvas,ctx=this.ctx,g=this.game,w=c.clientWidth,h=c.clientHeight;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}this.camera.aspect=w/h;this.visualTime+=dt;this.flash=Math.max(0,this.flash-dt);ctx.fillStyle='#081421';ctx.fillRect(0,0,w,h);const scale=Math.max(.1,Math.min((w-40)/124,(h-150)/66));ctx.save();ctx.translate(w/2,h/2+12);ctx.scale(scale,scale);
 ctx.fillStyle='#d9e9ed';ctx.strokeStyle=this.flash?'#cefa54':'#658ba8';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(-60,-29,120,58,9);ctx.fill();ctx.stroke();
 for(const x of [-22,0,22]){ctx.strokeStyle=x===0?'#cf535e':'#599ac4';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(x,-28);ctx.lineTo(x,28);ctx.stroke();}
 ctx.strokeStyle='#cf535e';ctx.lineWidth=.25;for(const [x,z,r] of [[0,0,9],[-36,-12,8],[-36,12,8],[36,-12,8],[36,12,8]]){ctx.beginPath();ctx.arc(x,z,r,0,7);ctx.stroke();}
 for(const x of [-52,52]){ctx.fillStyle='#344e66';ctx.fillRect(x<0?x-ICE.goalDepth:x,-ICE.goalHalf,ICE.goalDepth,ICE.goalHalf*2);ctx.strokeStyle='#e3485d';ctx.lineWidth=.6;ctx.strokeRect(x<0?x-ICE.goalDepth:x,-ICE.goalHalf,ICE.goalDepth,ICE.goalHalf*2);}
 const d=g.drill;let marker=d?.type==='skating'?g.gates[d.gate]:d?.type==='shooting'?[51.5,g.target.z]:null;if(!marker&&g.training&&g.settings.playerMode==='goalie'&&g.puck.owner===null&&g.puck.vx<0){const t=(-49-g.puck.x)/g.puck.vx;if(t>0&&t<2)marker=[-49,Math.max(-12,Math.min(12,g.puck.z+g.puck.vz*t))];}if(marker){ctx.strokeStyle='#6a9600';ctx.lineWidth=.8;ctx.beginPath();ctx.arc(...marker,3,0,7);ctx.stroke();}
 for(const p of g.players){if(p.active===false)continue;ctx.save();ctx.translate(p.x,p.z);if(p.id===g.selected){ctx.strokeStyle='#79a900';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(0,0,2.5,0,7);ctx.stroke();}ctx.fillStyle=p.team===0?TEAMS[g.settings.home].color:'#ffffff';ctx.strokeStyle='#173047';ctx.lineWidth=.3;ctx.beginPath();ctx.ellipse(0,0,p.goalie&&p.butterfly?2.3:1.5,1.6,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle=p.custom?p.helmet:'#142435';ctx.beginPath();ctx.arc(p.fx*.45,p.fz*.45,.7,0,7);ctx.fill();ctx.strokeStyle=p.custom?p.stick:'#343c43';ctx.lineWidth=.35;ctx.beginPath();ctx.moveTo(p.fx,p.fz);ctx.lineTo(p.fx*3,p.fz*3);if(!p.blade)ctx.stroke();ctx.fillStyle=p.team===0?'white':'#102035';ctx.font='bold 1.4px Arial';ctx.textAlign='center';ctx.fillText(p.number,0,.6);ctx.restore();}
 for(const selected of g.players.filter(p=>p.active!==false)){if(selected?.blade&&g.mode!=='menu'){const blade=selected.blade;
 const hand=selected.id===g.selected?(this.hand||1):(selected.hand==='L'?-1:1);
 const lateral=(blade.z-selected.z)*selected.fx-(blade.x-selected.x)*selected.fz;
 const offset=.82*hand+.18*lateral;
 const dx=Math.cos(blade.yaw)*Math.cos(blade.roll||0),dz=Math.sin(blade.yaw)*Math.cos(blade.roll||0);
 ctx.strokeStyle='#111c29';ctx.lineWidth=.35;ctx.beginPath();ctx.moveTo(selected.x+selected.fx*.61-selected.fz*offset,selected.z+selected.fz*.61+selected.fx*offset);ctx.lineTo(blade.x+dx*.49*hand,blade.z+dz*.49*hand);ctx.stroke();ctx.fillStyle=blade.y>1?'#ff7c18':'#ffca55';ctx.beginPath();ctx.arc(blade.x,blade.z,.26+Math.max(0,blade.y-.23)*.07,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(blade.x-dx*.56,blade.z-dz*.56);ctx.lineTo(blade.x+dx*.56,blade.z+dz*.56);ctx.stroke();}}
 ctx.strokeStyle='#ffdd39';ctx.lineWidth=.42;ctx.beginPath();ctx.arc(g.puck.x,g.puck.z,1.3,0,7);ctx.stroke();ctx.fillStyle='#000';ctx.beginPath();ctx.arc(g.puck.x,g.puck.z,.55+g.puck.y*.09,0,7);ctx.fill();if(false){ctx.strokeStyle='#53790a';ctx.lineWidth=.3;ctx.setLineDash([1,1]);ctx.beginPath();ctx.moveTo(g.puck.x,g.puck.z);ctx.lineTo(52,g.aimZ);ctx.stroke();}ctx.restore();ctx.fillStyle='#9eb4c9';ctx.font='11px Arial';ctx.fillText('COMPATIBILITY VIEW · 2D',18,h-12);}
}

