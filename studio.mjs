import {ICE} from './physics.mjs?v=winblade2';
import * as T from './vendor/three.module.js';
import {clubLogo} from './team-builder.mjs?v=rink27';
const $=id=>document.getElementById(id);
const defaults={seat:'#214469',orientation:0,glass:'#a2ddff',opacity:12,screen:'Scoreboard',frame:'#17d9df',ads:'FROST FUEL | APEX ATHLETICS | NORTHLINE | HOME ICE | GLASSWATER',center:'Home logo',rotation:0,photo:''};
let cfg={...defaults};try{Object.assign(cfg,JSON.parse(localStorage.getItem('ice.studio')))}catch{}
export function photoInput(file,img,done){
 file.onchange=async()=>{const f=file.files[0];if(!f)return;
 try{if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12000000)throw Error();
 const bitmap=await createImageBitmap(f),c=document.createElement('canvas');c.width=c.height=384;const scale=384/Math.max(bitmap.width,bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;c.getContext('2d').drawImage(bitmap,(384-w)/2,(384-h)/2,w,h);bitmap.close();img.src=c.toDataURL('image/webp',.88);done(img.src);}
 catch{alert('Choose a valid PNG, JPEG or WebP under 12 MB.');}};
}
export function arenaSettings(){return {...cfg};}
export function openArena(api){
 let draft={...cfg,...(api.club()?.enabled?api.club().studio:null)};
 api.showModal('<div class="eyebrow">HOME ICE</div><h2 id="modal-title">ARENA CUSTOMIZER</h2><div class="motion-settings" id="studio"></div><label>Board ads · separate with |<input style="display:block;width:100%;padding:10px" id="ads" maxlength="170"></label><p>Center ice image</p><input id="iceFile" type="file" accept="image/png,image/jpeg,image/webp"><img id="iceSample" width="72" height="72" style="object-fit:contain"><button class="primary" id="saveArena">SAVE ARENA</button><button class="secondary" id="defaultArena">RESTORE DEFAULTS</button><button class="secondary" id="closeArena">CANCEL</button>',api.hideModal);
 for(const [k,name,type] of [['seat','Seat color'],['orientation','Seat angle',[-35,35]],['glass','Glass tint'],['opacity','Glass opacity %',[0,45]],['screen','Jumbotron',['Scoreboard','Compact','Off']],['frame','Jumbotron trim'],['center','Center ice',['Home logo','Upload','Blank']],['rotation','Logo angle',[-180,180]]]){
 const l=document.createElement('label'),sel=type&&typeof type[0]==='string',el=document.createElement(sel?'select':'input');l.textContent=name+' ';if(sel)for(const o of type)el.add(new Option(o,o));else if(type){el.type='range';[el.min,el.max]=type;}else el.type='color';
 const out=document.createElement('output');l.append(out,el);$('studio').append(l);el.id='studio-'+k;el.value=draft[k];el.oninput=()=>{draft[k]=el.type==='range'?Number(el.value):el.value;if(el.type==='range')out.value=el.value+(k==='opacity'?'%':'°');};el.oninput();}
 $('ads').value=draft.ads;$('iceSample').src=draft.photo||clubLogo(api.club());photoInput($('iceFile'),$('iceSample'),url=>{draft.photo=url;draft.center=$('studio-center').value='Upload';});
 function save(next){try{localStorage.setItem('ice.studio',JSON.stringify(next));cfg=next;if(api.club()?.enabled)api.saveStudio?.(next);api.hideModal();api.refreshView();api.toast('Arena saved');}catch{api.toast('Unable to save. Check browser storage.');}}
 $('saveArena').onclick=()=>{if(draft.center==='Upload'&&!draft.photo)return api.toast('Choose a center ice image');draft.ads=$('ads').value;save(draft);};$('defaultArena').onclick=()=>save({...defaults});$('closeArena').onclick=api.hideModal;
}
export function decorate(v,home){
 const d=v.decor;if(!d)return;const cfg=v.activeArena={...arenaSettings(),...home.studio};
 const seat=v.seats;seat.material.color.set(cfg.seat);
 const temp=new T.Object3D(),matrix=new T.Matrix4();
 v.seatBase??=seat.instanceMatrix.array.slice();
 for(let i=0;i<seat.count;i++){matrix.fromArray(v.seatBase,i*16);matrix.decompose(temp.position,temp.quaternion,temp.scale);temp.rotateY(cfg.orientation*Math.PI/180);temp.updateMatrix();seat.setMatrixAt(i,temp.matrix);}seat.instanceMatrix.needsUpdate=true;
 for(const m of [v.glass,...d.glassPanels.map(x=>x.panel.material)]){m.color.set(cfg.glass);m.opacity=cfg.opacity/100;}
 const ads=cfg.ads.split('|').map(s=>s.trim());if(home.sponsor&&cfg.ads===defaults.ads)ads[2]=home.sponsor;d.sponsorSigns.forEach((m,i)=>{const map=m.material.map,c=map.image,x=c.getContext('2d');x.fillStyle='#eef5fa';x.fillRect(0,0,c.width,c.height);x.fillStyle='#142843';x.font='italic 900 68px Arial';x.textAlign='center';x.fillText(ads[(i%5)%ads.length],512,66,980);map.needsUpdate=true;});
 if(!v.centerMark){v.centerMark=new T.Mesh(new T.PlaneGeometry(15,15),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.85}));v.centerMark.position.y=.018;v.scene.add(v.centerMark);}
 const mark=v.centerMark;mark.rotation.set(-Math.PI/2,0,cfg.rotation*Math.PI/180);mark.visible=cfg.center!=='Blank';mark.material.map?.dispose();mark.material.map=new T.TextureLoader().load(cfg.center==='Upload'?cfg.photo:home.logo);mark.material.map.colorSpace=T.SRGBColorSpace;mark.material.needsUpdate=true;
 if(!v.jumbo){const j=v.jumbo=new T.Group();v.scene.add(j);j.position.y=22;const c=document.createElement('canvas');c.width=768;c.height=320;const tex=v.scoreTex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 v.trim=new T.MeshBasicMaterial();j.add(new T.Mesh(new T.BoxGeometry(15,7,15),v.trim));for(let i=0;i<4;i++){const face=new T.Mesh(new T.PlaneGeometry(14.6,6.5),new T.MeshBasicMaterial({map:tex}));face.rotation.y=i*Math.PI/2;face.translateZ(7.55);j.add(face);}}
 v.trim.color.set(cfg.frame);v.jumbo.scale.setScalar(cfg.screen==='Compact'?.65:1);v.homeName=home.short;v.scoreKey=null;
}
export function score(v){
 if(!v.jumbo)return;const cfg=v.activeArena||arenaSettings();v.jumbo.visible=cfg.screen!=='Off'&&v.camera.position.y<18;if(!v.jumbo.visible)return;
 const g=v.game,t=Math.max(0,Math.ceil(g.clock||0)),key=[t,g.period,...g.score].join();if(key===v.scoreKey)return;v.scoreKey=key;const c=v.scoreTex.image,x=c.getContext('2d');x.fillStyle='#051226';x.fillRect(0,0,768,320);x.textAlign='center';x.fillStyle=cfg.frame;x.font='bold 44px Arial';x.fillText(v.homeName+'     •     PERIOD '+g.period+'     •     AWAY',384,62);x.fillStyle='white';x.font='900 146px Arial';x.fillText(g.score.join('  –  '),384,207);x.fillStyle='#ffd67a';x.font='bold 70px monospace';x.fillText(Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),384,292);v.scoreTex.needsUpdate=true;
}
export function net(v,s){
 const point=(u,h)=>{const a=u*Math.PI;return [s*(ICE.goalX+(ICE.goalDepth-.80*h)*Math.sin(a)),.12+(ICE.goalHeight-.12)*h,-ICE.goalHalf*Math.cos(a)]};
 const lines=[],rod=(a,b,r=.09,c=0xe21832)=>v.rod(a,b,r,c);
 for(const u of [0,1])rod(point(u,0),point(u,1),.15);
 rod(point(0,1),point(1,1),.15);rod(point(.5,0),point(.5,1),.09,0xfafafa);
 for(let i=0;i<48;i++){const a=i/48,b=(i+1)/48;rod(point(a,0),point(b,0),.18,0xf7f8fc);rod(point(a,1),point(b,1),.075,0xf7f8fc);
 for(let j=0;j<13;j++){const h=j/13,k=(j+1)/13;lines.push(...point(a,h),...point(b,k),...point(b,h),...point(a,k));}
 const q=point(a,1);lines.push(...q,ICE.goalX*s,ICE.goalHeight,q[2]);}
 for(let i=1;i<12;i++){const x=i/12,z=ICE.goalHalf*Math.sqrt(1-x*x);lines.push(s*(ICE.goalX+(ICE.goalDepth-.8)*x),ICE.goalHeight,z,s*(ICE.goalX+(ICE.goalDepth-.8)*x),ICE.goalHeight,-z);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));v.scene.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.84})));
}

