import { walkStart, walkNear, walkFar, walkLook, walkObstacles, walkFree, walkMove, walkFocus, walkBasis, walkProject } from './walk.js';
import { renderSize, newAdaptiveState, adaptiveStep, renderDeadline, renderAnimation } from './performance.js';
import { equipment, fmt } from './catalog.js';
import { liveAllowed, emptyReading, decodeSnapshot, demoReading, sessionHeaders } from './live.js';
import { historyMetrics, plantDay, historyQuery, decodeHistory, metricStats, demoHistory, nextRetry } from './history.js';
import { overviewGroups, overviewPath, decodeOverview, overviewRatio, demoOverview, demoPartition, overviewCurrent } from './overview.js';
const $=id=>document.getElementById(id), canvas=$('gl'), scene=$('scene');
const groups=[...new Set(equipment.map(e=>e.group))], labelMap=new Map(), itemMap=new Map();
const classes={active:'flow',off:'zero',none:'missing'};
const canLive=liveAllowed(location);
let dataMode=canLive&&document.body.dataset.defaultSource==='live'?'live':'demo';
let liveReadings=new Map();
const reading=e=>dataMode==='demo'?demoReading(e):(liveReadings.get(e.key)||emptyReading());
const status=e=>reading(e).state;
const statusText=e=>reading(e).label;
let selected=equipment[0], quality='medium', lighting='day', showNetwork=true, motionEnabled=true, paused=matchMedia('(prefers-reduced-motion: reduce)').matches, dark=document.body.classList.contains('dark');
let yaw=.34, pitch=.72, zoom=1, center=[0,.45,0], dirty=true, time=0, machineTime=0, engine=null;
let walking=false,walker=walkStart(),walkHeld=new Set();
let wakeScene=()=>{}, frameLimit=60, dynamicResolution=true, adaptive=newAdaptiveState();
function invalidateScene(){dirty=true;wakeScene();}
// Independent, fictional machine scenario: NEVER infer a real run signal from water flow.
// Linea 3 intentionally has positive demo flow but a resting conveyor.
const demoMotion=Object.freeze({pozo_1:'moving',pozo_2:'moving',linea_1:'moving',linea_3:'rest',linea_4:'rest',linea_5:'moving',lavadora_linea_2:'moving',lavadora_vidrio:'unknown',lavadora_ref_pet:'unknown',jarabes:'moving'});
const machineState=e=>demoMotion[e.key]??'unknown';
function syncMotion(){
  const software=!!engine?.software, state=machineState(selected), moving=state==='moving';
  $('motion-toggle').disabled=software||dataMode==='live';
  $('motion-toggle').setAttribute('aria-pressed',String(motionEnabled&&dataMode==='demo'));
  $('motion-state').textContent=dataMode==='live'?'No verificada':software?'Vista fija':!motionEnabled?'Pausada':paused?'En pausa':'Activa';
  $('motion-detail').textContent=dataMode==='live'?'Sin señal de marcha':state==='unknown'?'No simulada':state==='rest'?'En reposo':software?'Vista fija':!motionEnabled||paused?'En pausa':'En movimiento';
  $('motion-detail').dataset.state=dataMode==='demo'&&moving&&motionEnabled&&!paused&&!software?'moving':state==='unknown'?'unknown':'rest';
}
function syncLighting(){scene.dataset.light=lighting;document.body.dataset.light=lighting;}syncLighting();
function select(e){selected=e;$('name').textContent=e.name;$('group').textContent=e.group;$('status').textContent=statusText(e);$('status').className='state '+status(e);const r=reading(e);$('flow').textContent=fmt(r.flow);$('total').textContent=fmt(r.total);$('reading-note').textContent=dataMode==='demo'?'Lecturas de demostración, no operativas.':r.stamp?'Última lectura: '+r.stamp.replace('T',' '):'Sin fecha de lectura disponible.';for(const item of equipment){const yes=String(item===e);itemMap.get(item.key)?.setAttribute('aria-pressed',yes);labelMap.get(item.key)?.setAttribute('aria-pressed',yes);}syncMotion();for(const row of $('overview-ranking').children)row.setAttribute('aria-pressed',String(row.dataset.key===e.key));invalidateScene();}
for(const g of groups){const title=document.createElement('p');title.className='group-title';title.textContent=g.toUpperCase();$('items').append(title);for(const e of equipment.filter(e=>e.group===g)){const b=document.createElement('button');b.className='item';b.innerHTML=`<i class="${classes[status(e)]}"></i><span></span><small></small>`;b.querySelector('span').textContent=e.name;b.querySelector('small').textContent=reading(e).flow===null?'—':fmt(reading(e).flow)+' L/s';b.addEventListener('click',()=>select(e));$('items').append(b);itemMap.set(e.key,b);const label=document.createElement('button');label.className='label';label.innerHTML=`<i class="${classes[status(e)]}"></i><span></span>`;label.querySelector('span').textContent=e.name;label.addEventListener('click',()=>select(e));$('labels').append(label);labelMap.set(e.key,label);}}
select(selected);
function updateReadings(){refreshFlowSources();for(const e of equipment){const r=reading(e),b=itemMap.get(e.key),l=labelMap.get(e.key);b.querySelector('i').className=classes[r.state];l.querySelector('i').className=classes[r.state];b.querySelector('small').textContent=r.flow===null?'—':fmt(r.flow)+' L/s';b.title=r.label;l.title=r.label;}select(selected);updateCurrentKPIs();}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
function change(fn){fn();invalidateScene();}
$('theme').onclick=()=>change(()=>{dark=!dark;document.body.classList.toggle('dark',dark);$('theme').textContent=dark?'Modo claro':'Modo oscuro';});
$('quality').onchange=e=>change(()=>{quality=e.target.value;resetRenderPolicy();});
$('frame-limit').onchange=e=>change(()=>{frameLimit=Number(e.target.value);resetRenderPolicy();});
$('adaptive-resolution').onchange=e=>change(()=>{dynamicResolution=e.target.checked;resetRenderPolicy();});
$('lighting').onchange=e=>change(()=>{lighting=e.target.value;syncLighting();});
// A separate, hypothetical network layer, never part of operational data.
function syncNetwork(){
  $('network-toggle').setAttribute('aria-pressed',String(showNetwork));
  $('network-state').textContent=showNetwork?'Visible':'Oculta';
  $('network-legend').hidden=!showNetwork;
}
$('network-toggle').onclick=()=>change(()=>{showNetwork=!showNetwork;if(walking&&!walkFree(walker.x,walker.z,walkObstacles(equipment,showNetwork)))walker=walkStart();syncNetwork();});
syncNetwork();
const sceneSettings=$('scene-settings');document.addEventListener('pointerdown',e=>{if(sceneSettings.open&&!sceneSettings.contains(e.target))sceneSettings.open=false;});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sceneSettings.open){e.preventDefault();sceneSettings.open=false;sceneSettings.querySelector('summary').focus();}});
$('motion-toggle').onclick=()=>change(()=>{motionEnabled=!motionEnabled;syncMotion();});
function pause(){paused=!paused;syncPause();invalidateScene();}function syncPause(){$('pause').textContent=paused?'Reanudar':'Pausar';$('pause').setAttribute('aria-pressed',String(paused));syncMotion();}syncPause();$('pause').onclick=pause;
// Walking is a separate camera state: orbit orientation and zoom are kept on exit.
function clearWalkKeys(){walkHeld.clear();}
function setWalking(on){
  if(on&&(!engine||engine.software))return;
  if(on===walking)return;
  walking=on;clearWalkKeys();drag=null;
  if(on){walker=walkStart();sceneSettings.open=false;}
  scene.classList.toggle('walking',on);$('walk-controls').hidden=!on;$('orbit-controls').hidden=on;
  $('walk-toggle').textContent=on?'Vista general':'Recorrer planta';$('walk-toggle').setAttribute('aria-pressed',String(on));
  $('view-title').lastChild.textContent=on?' Recorrido a pie':' Vista general';
  canvas.setAttribute('aria-label',on?'Recorrido conceptual. WASD para desplazarte, flechas para mirar, Escape para regresar.':'Diorama 3D conceptual de Durango. Usa las flechas para girar y más o menos para acercar.');
  resetRenderTiming();invalidateScene();if(on)canvas.focus({preventScroll:true});else $('walk-toggle').focus({preventScroll:true});
}
$('walk-toggle').onclick=()=>setWalking(!walking);
function moveWalker(f,s,d){walker=walkMove(walker,f,s,d,walkObstacles(equipment,showNetwork));}
function turnWalker(dx,dy){walker=walkLook(walker,dx,dy);}
$('reset').onclick=()=>change(()=>{if(walking){walker=walkStart();clearWalkKeys();}else{yaw=.34;pitch=.72;zoom=1;center=[0,.45,0];}});
$('top').onclick=()=>change(()=>{yaw=0;pitch=1.49;zoom=1;center=[0,.45,0];});
$('focus').onclick=()=>change(()=>{if(walking){walker=walkFocus(selected);clearWalkKeys();}else{center=[selected.x,1.1,selected.z];zoom=4.2;}});
$('toggle-labels').onclick=()=>{const hidden=$('labels').classList.toggle('labels-hidden');$('toggle-labels').setAttribute('aria-pressed',String(hidden));$('toggle-labels').textContent=hidden?'Mostrar etiquetas':'Ocultar etiquetas';};
$('left').onclick=()=>change(()=>yaw-=.22);$('right').onclick=()=>change(()=>yaw+=.22);$('in').onclick=()=>change(()=>zoom=clamp(zoom*1.15,.65,5));$('out').onclick=()=>change(()=>zoom=clamp(zoom/1.15,.65,5));
const walkKeys=new Set(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown']);
canvas.addEventListener('keydown',e=>{if(walking){const k=e.key.toLowerCase();if(k==='escape'){e.preventDefault();setWalking(false);return;}if(walkKeys.has(k)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();walkHeld.add(k);wakeScene();}return;}const actions={ArrowLeft:()=>yaw-=.15,ArrowRight:()=>yaw+=.15,ArrowUp:()=>pitch=clamp(pitch+.12,.25,1.52),ArrowDown:()=>pitch=clamp(pitch-.12,.25,1.52),'+':()=>zoom=clamp(zoom*1.1,.65,5),'-':()=>zoom=clamp(zoom/1.1,.65,5)};if(actions[e.key]){e.preventDefault();change(actions[e.key]);}});
window.addEventListener('keyup',e=>walkHeld.delete(e.key.toLowerCase()));canvas.addEventListener('blur',clearWalkKeys);window.addEventListener('blur',clearWalkKeys);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&walking&&!$('history-dialog').open&&!sceneSettings.open&&e.target!==canvas&&!e.defaultPrevented){e.preventDefault();setWalking(false);}});
function updateWalk(dt){const has=k=>Number(walkHeld.has(k));moveWalker(has('w')-has('s'),has('d')-has('a'),dt*3.1);turnWalker((has('arrowleft')-has('arrowright'))*1.55*dt,(has('arrowup')-has('arrowdown'))*1.1*dt);}
for(const button of $('walk-controls').querySelectorAll('[data-walk]'))button.onclick=()=>change(()=>{if(!walking)return;const k=button.dataset.walk;if(k==='forward')moveWalker(1,0,.7);if(k==='back')moveWalker(-1,0,.7);if(k==='left')moveWalker(0,-1,.7);if(k==='right')moveWalker(0,1,.7);if(k==='turn-left')turnWalker(.22,0);if(k==='turn-right')turnWalker(-.22,0);});
let drag=null;canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};});canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);change(()=>{if(walking)turnWalker(-dx*.005,-dy*.005);else{yaw-=dx*.006;pitch=clamp(pitch+dy*.005,.25,1.52);}});});canvas.addEventListener('pointerup',e=>{if(drag&&drag.id===e.pointerId&&drag.moved<5&&engine){const r=canvas.getBoundingClientRect();let best=null,dist=Infinity;for(const item of equipment){if(walking&&(Math.hypot(item.x-walker.x,item.z-walker.z)>18||labelMap.get(item.key).style.visibility==='hidden'))continue;const [x,y]=engine.project([item.x,1.1,item.z]);const d=Math.hypot(x-(e.clientX-r.left),y-(e.clientY-r.top));if(d<dist){best=item;dist=d;}}if(best&&dist<55)select(best);}drag=null;});canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{if(walking)return;e.preventDefault();change(()=>zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.65,5));},{passive:false});
const vadd=(a,b)=>a.map((x,i)=>x+b[i]), vsub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
// Fit projected bounds to the viewport instead of reserving a fixed empty margin.
function overviewFrame(right,up,aspect){const x=18.5,z=11.6,y=3.8;let hw=0,hh=0;for(const a of [-x,x])for(const b of [-1,y])for(const c of [-z,z]){const p=[a,b-.45,c];hw=Math.max(hw,Math.abs(dot(p,right)));hh=Math.max(hh,Math.abs(dot(p,up)));}return Math.max(hh*1.10,hw*1.11/aspect);}
const rgb=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
// DGO-3D04: procedural industrial exhibit; NOT a physical site plan.
const col={base:'384a53',floor:'c4c3b9',edge:'a6aba8',concrete:'dbddd5',metal:'8b9da2',steel:'becacd',dark:'344d59',navy:'315b75',blue:'438cab',teal:'80a5a7',roof:'647680',white:'f2f1e8',glass:'597e88',yellow:'e4b54d',green:'7d9274',road:'69757a',red:'a94a40',rubber:'38454b',shadow:'9ea29a',shadowDeep:'878b84'};
let mesh=[];
function tri(a,b,c,color,normals=null){const n=norm(cross(vsub(b,a),vsub(c,a))),co=rgb(color);[a,b,c].forEach((p,i)=>mesh.push(...p,...(normals?normals[i]:n),...co));}
function quad(a,b,c,d,color,normals=null){tri(a,b,c,color,normals&&[normals[0],normals[1],normals[2]]);tri(a,c,d,color,normals&&[normals[0],normals[2],normals[3]]);}
function box(x,y,z,w,h,d,c){const X=x+w/2,A=x-w/2,Y=y+h/2,B=y-h/2,Z=z+d/2,C=z-d/2;const p=[[A,B,C],[X,B,C],[X,Y,C],[A,Y,C],[A,B,Z],[X,B,Z],[X,Y,Z],[A,Y,Z]];for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])quad(...f.map(i=>p[i]),c);}
function cyl(a,b,r1,r2,c,steps=12){const dir=norm(vsub(b,a)),ref=Math.abs(dir[1])>.95?[1,0,0]:[0,1,0],u=norm(cross(dir,ref)),v=norm(cross(dir,u)),slope=(r1-r2)/(Math.hypot(...vsub(b,a))||1);for(let i=0;i<steps;i++){const p=i*Math.PI*2/steps,q=(i+1)*Math.PI*2/steps;const off=t=>vadd(mul(u,Math.cos(t)),mul(v,Math.sin(t))),np=norm(vadd(off(p),mul(dir,slope))),nq=norm(vadd(off(q),mul(dir,slope)));const A=vadd(a,mul(off(p),r1)),B=vadd(a,mul(off(q),r1)),C=vadd(b,mul(off(q),r2)),D=vadd(b,mul(off(p),r2));quad(A,B,C,D,c,[np,nq,nq,np]);tri(a,B,A,c);tri(b,D,C,c);}}
function vertical(x,z,y,h,r,c,steps=16){cyl([x,y,z],[x,y+h,z],r,r,c,steps);}
function pipe(points,r=.075,c=col.metal){for(let i=1;i<points.length;i++)cyl(points[i-1],points[i],r,r,c,10);for(let i=1;i<points.length-1;i++)vertical(points[i][0],points[i][2],points[i][1]-r,r*2,r*1.02,c,10);}
function ring(x,z,y,r,c){vertical(x,z,y,.055,r,c);}
function slab(w,d,bottom,top,chamfer,c){const x=w/2,z=d/2,k=chamfer;const p=[[-x+k,-z],[-x,-z+k],[-x,z-k],[-x+k,z],[x-k,z],[x,z-k],[x,-z+k],[x-k,-z]];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];const A=[a[0],top,a[1]],B=[b[0],top,b[1]];tri([0,top,0],A,B,c);quad(B,A,[a[0],bottom,a[1]],[b[0],bottom,b[1]],c);}}
function shadow(x,z,w,d){box(x,-.019,z,w+.72,.015,d+.72,col.shadow);box(x,-.012,z,w+.36,.011,d+.36,col.shadowDeep);}
function pad(x,z,w,d){shadow(x,z,w,d);box(x,-.025,z,w,.14,d,'a5aaa4');box(x,.08,z,w-.14,.10,d-.14,col.concrete);box(x,.135,z,w-.28,.012,d-.28,'d2d5ce');for(const dz of [-d/2+.22,d/2-.22])box(x,.148,z+dz,w-.54,.012,.04,'b5bcb6');}
function foot(x,z,w,d){box(x,.157,z,w+.16,.016,d+.18,'adb7b5');box(x,.23,z,w,.14,d,col.dark);}
function cabinet(x,z,y=0,h=1.15,w=.65,d=.47){box(x,y+.16+h/2,z,w,h,d,col.white);box(x,y+.16+h/2,z+d/2+.012,w-.1,h-.12,.035,'aab9bc');box(x,y+.16+h*.68,z+d/2+.04,w*.45,.23,.03,col.dark);box(x,y+.16+h*.68,z+d/2+.065,w*.3,.13,.015,col.glass);box(x+w*.31,y+.16+h*.4,z+d/2+.04,.035,.17,.04,col.rubber);for(let i=0;i<4;i++)box(x-w*.2+i*.085,y+.16+h*.17,z+d/2+.035,.04,.075,.02,col.dark);}
function flange(x,y,z,r=.15){cyl([x-.035,y,z],[x+.035,y,z],r,r,col.dark,14);for(let i=0;i<4;i++){const a=i*Math.PI/2;box(x,y+Math.sin(a)*r*.77,z+Math.cos(a)*r*.77,.09,.035,.035,col.steel);}}
function bollard(x,z,h=.72){vertical(x,z,.15,h,.048,col.yellow,8);vertical(x,z,.15+h*.68,.07,.05,col.dark,8);}
function rail(x,z,w,y=.75){for(const dx of [-w/2,0,w/2])vertical(x+dx,z,.15,y-.15,.027,col.yellow,8);for(const yy of [y,y-.28])pipe([[x-w/2,yy,z],[x+w/2,yy,z]],.027,col.yellow);}
function localMeter(x,z){ // Standalone illustration of a measurement point; no inferred inter-unit pipes.
  const zz=z+1.25;pipe([[x-1.5,.45,zz],[x-.7,.45,zz],[x-.7,.8,zz],[x+.95,.8,zz],[x+.95,.45,zz],[x+1.5,.45,zz]],.09,col.steel);
  for(const xx of [x-.45,x+.65])flange(xx,.8,zz,.15);
  box(x+.08,1.03,zz,.32,.29,.31,col.navy);box(x+.08,1.18,zz,.24,.035,.22,col.glass);
  for(const xx of [x-1.3,x+1.3]){box(xx,.25,zz,.16,.22,.16,col.dark);box(xx,.15,zz,.29,.04,.26,col.metal);}
  vertical(x-.43,zz,.91,.15,.035,col.dark,8);ring(x-.43,zz,1.07,.11,col.red);
}
function motor(x,y,z,length=.82,r=.23){cyl([x-length/2,y,z],[x+length/2,y,z],r,r,col.navy,16);for(let k=0;k<6;k++)cyl([x-length*.36+k*length*.115-.018,y,z],[x-length*.36+k*length*.115+.018,y,z],r*1.11,r*1.11,col.navy,12);cyl([x+length/2,y,z],[x+length/2+.10,y,z],r*.87,r*.76,col.dark,12);box(x,y+r*.9,z,.26,.14,.29,col.dark);}
function well(e){const {x,z}=e;pad(x,z,4.5,4.55);foot(x-.42,z-.5,2.28,1.45);
  vertical(x-.64,z-.55,.3,.75,.35,col.steel);ring(x-.64,z-.55,.32,.43,col.dark);ring(x-.64,z-.55,.98,.41,col.navy);vertical(x-.64,z-.55,1.04,.8,.29,col.navy);for(let i=0;i<6;i++)ring(x-.64,z-.55,1.12+i*.095,.32,col.navy);cyl([x-.64,1.84,z-.55],[x-.64,1.96,z-.55],.29,.21,col.dark,16);
  pipe([[x-.64,.78,z-.55],[x-.64,.78,z+.33],[x-.64,.46,z+.33]],.13,col.steel);flange(x-.14,.78,z-.55,.15);cabinet(x+1.12,z-.48,0,1.4,.77,.63);for(const dx of [-1.87,1.87])for(const dz of [-1.72,1.72])bollard(x+dx,z+dz);rail(x,z-1.8,2.7,.78);
  // Stylized drive indicator on the model, not a telemetry point.
  vertical(x-.64,z-.55,1.955,.04,.225,col.dark,16);
  // Open canopy at rear, keeping pump visible from the normal camera.
  for(const dx of [-1.67,1.67]){box(x+dx,1.28,z-1.68,.10,2.26,.10,col.dark);box(x+dx,2.39,z-1.0,.12,.11,1.44,col.dark);}box(x,2.48,z-1.07,3.57,.12,1.55,col.roof);for(let i=0;i<8;i++)box(x-1.5+i*.43,2.56,z-1.07,.035,.04,1.55,col.steel);
  localMeter(x,z);
}
function bottle(x,y,z,c){vertical(x,z,y,.18,.057,c,8);cyl([x,y+.18,z],[x,y+.24,z],.057,.027,c,8);vertical(x,z,y+.24,.045,.029,col.white,8);}
function conveyor(x,z,w,bottleColor,animated=false){box(x,.61,z,w,.12,.39,col.dark);box(x,.683,z,w-.07,.025,.29,'738389');for(const dz of [-.205,.205])box(x,.74,z+dz,w,.05,.04,col.steel);for(const dx of [-w*.37,w*.37]){box(x+dx,.35,z,.10,.52,.1,col.metal);box(x+dx,.17,z,.26,.06,.25,col.dark);}if(!animated)for(let k=0;k<Math.floor(w/.28);k++)bottle(x-w/2+.16+k*.28,.71,z,bottleColor);}
function line(e){const {x,z}=e;pad(x,z,4.48,4.55);foot(x,z-.65,3.58,1.68);box(x,.48,z-.64,3.53,.42,1.64,col.dark);
  // Enclosed filling machine, clear separation from external measurement point.
  box(x,1.35,z-.68,3.43,1.29,1.43,col.steel);box(x,1.35,z+.052,3.25,.97,.045,'42616c');
  for(let i=0;i<4;i++){const xx=x-1.2+i*.8;box(xx,1.35,z+.085,.65,.79,.035,i===1?'72949c':col.glass);box(xx+.25,1.29,z+.12,.035,.18,.04,col.dark);}
  for(let i=0;i<5;i++)box(x-1.6+i*.8,1.35,z+.13,.055,1.13,.06,col.white);box(x,2.02,z-.68,3.57,.12,1.58,col.roof);for(const dx of [-1.08,0,1.08]){box(x+dx,2.12,z-.68,.75,.07,.65,col.steel);for(let i=0;i<4;i++)box(x+dx-.25+i*.16,2.165,z-.68,.035,.025,.5,col.dark);}
  cabinet(x-1.55,z+.43,.12,.85,.43,.34);conveyor(x+.15,z+.55,2.6,e.key==='linea_4'?'abb7a8':'8daaa4',machineState(e)==='moving');vertical(x+1.46,z-.73,2.09,.25,.04,col.dark,8);vertical(x+1.46,z-.73,2.34,.12,.065,'d8b45e',8);localMeter(x,z);
}
function washer(e){const {x,z}=e;pad(x,z,5.1,4.65);foot(x,z-.66,4.18,1.78);box(x,1.01,z-.68,4.04,1.42,1.7,col.steel);box(x,1.78,z-.68,4.14,.13,1.79,col.roof);
  // Industrial tunnel washer with service panels rather than domestic-style drums.
  const panelColor=e.key==='lavadora_vidrio'?'92a99a':e.key==='lavadora_ref_pet'?'a1b1bb':'7b929e';
  for(let i=0;i<4;i++){const xx=x-1.5+i;box(xx,1.03,z+.19,.87,1.12,.055,panelColor);box(xx,1.35,z+.23,.55,.43,.045,col.dark);box(xx,1.35,z+.258,.46,.35,.02,col.glass);box(xx+.34,.9,z+.255,.035,.23,.035,col.rubber);for(let k=0;k<3;k++)box(xx-.23+k*.16,.65,z+.24,.10,.045,.02,col.dark);}
  for(const dx of [-1.3,0,1.3]){box(x+dx,1.92,z-.72,.82,.12,.72,col.white);for(let j=0;j<5;j++)box(x+dx-.3+j*.15,1.99,z-.72,.035,.035,.6,col.metal);}
  motor(x+1.31,2.05,z-1.18,.55,.14);cabinet(x+1.65,z+.53,0,.9,.49,.41);conveyor(x-.25,z+.65,2.72,e.key==='lavadora_vidrio'?'749780':'a3bbc0',machineState(e)==='moving');localMeter(x,z);
}
function syrup(e){const {x,z}=e;pad(x,z,6.35,4.85);
  for(const dx of [-1.32,1.32]){const xx=x+dx,zz=z-.63;for(const sx of [-.49,.49])for(const sz of [-.49,.49]){vertical(xx+sx,zz+sz,.15,.64,.063,col.dark,10);box(xx+sx,.17,zz+sz,.24,.04,.23,col.metal);}cyl([xx,.71,zz],[xx,.96,zz],.35,.85,col.steel,24);vertical(xx,zz,.96,1.66,.85,col.steel,24);cyl([xx,2.62,zz],[xx,2.86,zz],.85,.55,col.steel,24);cyl([xx,2.86,zz],[xx,2.96,zz],.55,.19,col.white,24);for(const yy of [1.01,1.69,2.55])ring(xx,zz,yy,.862,col.metal);vertical(xx,zz,2.96,.12,.16,col.dark,12);box(xx,.99,zz+.862,.35,.18,.035,col.white);}
  // Ladder for access, not a hydraulic connection.
  for(const dx of [-.16,.16])pipe([[x+2.25+dx,.15,z-.1],[x+2.25+dx,2.96,z-.1]],.032,col.yellow);for(let yy=.32;yy<2.94;yy+=.23)pipe([[x+2.09,yy,z-.1],[x+2.41,yy,z-.1]],.025,col.yellow);
  cabinet(x,z-.75,0,1.18,.45,.44);localMeter(x,z);
}
function site(){slab(36.6,22.8,-.93,-.13,.76,col.base);slab(36.6,22.8,-.13,-.025,.76,col.floor);
  // Paved service lane and landscaped perimeter. Conceptual, not surveyed.
  box(0,-.012,0,35.2,.035,2.0,col.road);for(let x=-16;x<=16;x+=2.15)box(x,.009,0,.8,.01,.045,col.white);
  for(const z of [-1.08,1.08]){box(0,.018,z,35.2,.065,.13,col.edge);box(0,.055,z+Math.sign(z)*.12,35.15,.014,.042,col.yellow);}
  for(const x of [-5.25,6.7])for(let j=0;j<6;j++)box(x-.52+j*.21,.016,0,.12,.012,1.8,col.white);
  for(const z of [-10.17,10.17]){box(0,.005,z,34.6,.08,1.18,'8b9b84');box(0,.06,z+Math.sign(z)*.62,34.6,.08,.14,col.concrete);}
  for(const x of [-17.1,17.1])box(x,.01,0,.74,.08,18.4,'8b9b84');
  // perimeter fencing, no wall that occludes the view
  for(const z of [-10.88,10.88]){for(let x=-16.4;x<=16.5;x+=2.73)vertical(x,z,.06,.56,.032,col.dark,8);for(const y of [.27,.56])box(0,y,z,33.1,.025,.027,col.metal);}
  for(const x of [-17.45,17.45]){for(let z=-9.6;z<=9.7;z+=2.4)vertical(x,z,.06,.56,.032,col.dark,8);for(const y of [.27,.56])box(x,y,0,.027,.025,19.2,col.metal);}
  // Service lights and parking bays in the spare foreground area.
  for(const x of [-14,-7,0,7,14])for(const z of [-9.48,9.48]){vertical(x,z,.07,1.65,.038,col.dark,8);box(x,.11,z,.19,.13,.19,col.concrete);box(x,1.76,z+.13,.12,.09,.42,col.dark);box(x,1.705,z+.23,.09,.035,.21,col.white);}
  for(let i=0;i<4;i++)box(2.5+i*.85,.016,5,.035,.015,2.8,'a4ada8');for(const z of [3.6,6.4])box(3.78,.016,z,3.0,.015,.045,'a4ada8');
}
const labelHeight=e=>({well:2.9,line:2.74,washer:2.55,syrup:3.5})[e.type];
function makeWorld(){mesh=[];site();for(const e of equipment)({well,line,washer,syrup})[e.type](e);return new Float32Array(mesh);}

// DGO-3D04: schematic sample only. No hydraulic direction, sensor association,
// measured flows, balance, physical elevation or topology is inferred here.
// The routes are kept apart from makeWorld() so the user can disable them.
const networkStyle={body:'71818b',joint:'aeb8bb',support:'485861',base:'b0b3a9'};
const networkLayout=Object.freeze({northZ:-2.24,southZ:8.13,headerY:.62,bridgeX:16.63,bridgeY:2.93});
function roundedPath(points,radius=.21){
  const out=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const lenA=Math.hypot(...vsub(a,b)),lenC=Math.hypot(...vsub(c,b));
    const incoming=norm(vsub(b,a)),outgoing=norm(vsub(c,b));
    if(lenA<1e-5||lenC<1e-5||dot(incoming,outgoing)>.999){out.push(b);continue;}
    const d=Math.min(radius,lenA*.36,lenC*.36);
    const start=vsub(b,mul(incoming,d)),end=vadd(b,mul(outgoing,d));
    out.push(start);
    for(let j=1;j<=5;j++){
      const t=j/5,k=1-t;
      out.push(vadd(vadd(mul(start,k*k),mul(b,2*k*t)),mul(end,t*t)));
    }
  }
  out.push(points.at(-1));
  return out.filter((p,i)=>i===0||Math.hypot(...vsub(p,out[i-1]))>1e-5);
}
// Continuous tubes with smooth normals and rounded bends. Parallel transport
// avoids twisting the section when a pipe changes from horizontal to vertical.
function networkTube(points,r,color=networkStyle.body,bend=.23,steps=12){
  const path=roundedPath(points,bend);let u=null;
  const rings=path.map((p,i)=>{
    const t=norm(vsub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]));
    const projected=u&&vsub(u,mul(t,dot(u,t)));
    u=projected&&Math.hypot(...projected)>.001?norm(projected):norm(cross(t,Math.abs(t[1])>.95?[1,0,0]:[0,1,0]));
    const v=norm(cross(t,u));
    const normals=Array.from({length:steps},(_,j)=>vadd(mul(u,Math.cos(j*2*Math.PI/steps)),mul(v,Math.sin(j*2*Math.PI/steps))));
    return {p,t,normals,vertices:normals.map(n=>vadd(p,mul(n,r)))};
  });
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let j=0;j<steps;j++){
      const k=(j+1)%steps;
      quad(a.vertices[j],a.vertices[k],b.vertices[k],b.vertices[j],color,[a.normals[j],a.normals[k],b.normals[k],b.normals[j]]);
    }
  }
  const a=rings[0],b=rings.at(-1);
  for(let j=0;j<steps;j++){
    const k=(j+1)%steps,na=mul(a.t,-1),nb=b.t;
    tri(a.p,a.vertices[k],a.vertices[j],color,[na,na,na]);
    tri(b.p,b.vertices[j],b.vertices[k],color,[nb,nb,nb]);
  }
}
function coupling(p,axis,r=.19,len=.10){
  const t=norm(axis);cyl(vsub(p,mul(t,len/2)),vadd(p,mul(t,len/2)),r,r,networkStyle.joint,12);
}
function headerSupport(x,z,y,r){
  const low=Math.max(.14,y-r-.07);
  box(x,.055,z,.38,.16,.45,networkStyle.base);
  box(x,(.135+low)/2,z,.075,Math.max(.02,low-.135),.26,networkStyle.support);
  box(x,low+.025,z,.20,.05,.44,networkStyle.support);
  coupling([x,y,z],[1,0,0],r+.025,.065);
}
function bridgeSupport(x,z,y){
  for(const dx of [-.35,.35]){
    box(x+dx,.065,z,.31,.17,.34,networkStyle.base);
    box(x+dx,(y+.12)/2,z,.10,y-.12,.11,networkStyle.support);
  }
  box(x,y-.14,z,.91,.13,.19,networkStyle.support);
  box(x,y-.42,z,.91,.08,.10,networkStyle.support);
  for(const dx of [-.35,.35])box(x+dx,.64,z,.14,.20,.15,col.yellow);
}
function conceptualRoutes(){
  const {northZ,southZ,headerY,bridgeX,bridgeY}=networkLayout;
  const branch=e=>{
    const x=e.x+1.5,z=e.z+1.25,endX=x+.34,endZ=e.z<0?northZ:southZ;
    // All local outlet locations are coordinates of the existing DEMO model.
    return {key:e.key,points:[[x,.45,z],[endX,.45,z],[endX,headerY,z],[endX,headerY,endZ]]};
  };
  const branches=equipment.map(branch);
  const north=branches.filter(b=>b.points.at(-1)[2]===northZ);
  const south=branches.filter(b=>b.points.at(-1)[2]===southZ);
  const minX=bs=>Math.min(...bs.map(b=>b.points.at(-1)[0]))-.32;
  return {
    branches,
    headers:[[[minX(north),headerY,northZ],[bridgeX,headerY,northZ]],[[minX(south),headerY,southZ],[bridgeX,headerY,southZ]]],
    bridge:[[bridgeX,headerY,northZ],[bridgeX,headerY,-1.74],[bridgeX,bridgeY,-1.74],[bridgeX,bridgeY,1.74],[bridgeX,headerY,1.74],[bridgeX,headerY,southZ]]
  };
}
function makeNetwork(){
  mesh=[];
  const {northZ,southZ,headerY,bridgeX,bridgeY}=networkLayout, routes=conceptualRoutes();
  for(const pts of routes.headers){
    networkTube(pts,.155,networkStyle.body,.28,14);
    coupling(pts[0],[1,0,0],.193,.095);
    for(let x=pts[0][0]+.85;x<bridgeX-.55;x+=3.3)headerSupport(x,pts[0][2],headerY,.155);
  }
  networkTube(routes.bridge,.155,networkStyle.body,.26,14);
  for(const z of [-1.74,1.74])bridgeSupport(bridgeX,z,bridgeY);
  for(const z of [3.1,5.5,7.3]){
    box(bridgeX,.055,z,.48,.16,.34,networkStyle.base);
    box(bridgeX,.26,z,.27,.27,.10,networkStyle.support);
    box(bridgeX,.43,z,.44,.06,.18,networkStyle.support);
    coupling([bridgeX,headerY,z],[0,0,1],.18,.07);
  }
  for(const b of routes.branches){
    networkTube(b.points,.106,networkStyle.body,.15,12);
    const end=b.points.at(-1),start=b.points[0];
    coupling([start[0]+.05,start[1],start[2]],[1,0,0],.147,.085);
    // Junction sleeves share the schematic header, no measured values or arrows.
    coupling(end,[1,0,0],.183,.19);
  }
  return new Float32Array(mesh);
}

// DGO-3D05: independent local motion batches. Off/missing never emit flow pulses.
let flowSources=[],flowRevision=0;
function refreshFlowSources(){flowSources=equipment.flatMap(e=>{const r=reading(e);return r.state==='active'&&Number.isFinite(r.flow)&&r.flow>0?[{x:e.x,z:e.z,speed:.28+Math.min(1.1,Math.sqrt(r.flow)*.18)}]:[];});flowRevision++;}
refreshFlowSources();
const movingUnits=equipment.filter(e=>machineState(e)==='moving');
const beltUnits=movingUnits.filter(e=>e.type==='line'||e.type==='washer');
const rotorUnits=movingUnits.filter(e=>e.type==='well'||e.type==='syrup');
const beltSpec=e=>e.type==='line'?{x:e.x+.15,z:e.z+.55,w:2.6,speed:.44}:{x:e.x-.25,z:e.z+.65,w:2.72,speed:.32};
function fillFlowPoses(t,out){
  let k=0;
  for(const e of flowSources){const speed=e.speed;for(let i=0;i<4;i++){
    const p=(t*speed+i/4)%1;out[k++]=e.x-.65+p*1.55;out[k++]=.94;out[k++]=e.z+1.25;out[k++]=0;
  }}return k/4;
}
function fillBeltPoses(t,out){
  let k=0;for(const e of beltUnits){const b=beltSpec(e),len=b.w-.26,n=Math.floor(b.w/.28);for(let i=0;i<n;i++){
    const p=(t*b.speed/len+i/n)%1;out[k++]=b.x-len/2+p*len;out[k++]=.71;out[k++]=b.z;out[k++]=0;
  }}return out;
}
function fillRotorPoses(t,out){
  let k=0;for(const e of rotorUnits){if(e.type==='well'){
    out[k++]=e.x-.64;out[k++]=2.005;out[k++]=e.z-.55;out[k++]=(t*3.5)%(Math.PI*2);
  }else for(const dx of [-1.32,1.32]){
    out[k++]=e.x+dx;out[k++]=3.10;out[k++]=e.z-.63;out[k++]=(t*1.8+dx)%(Math.PI*2);
  }}return out;
}
function motionBatches(){
  const make=fn=>{mesh=[];fn();return new Float32Array(mesh);};
  return [
    {name:'flow',geometry:make(()=>{cyl([-.10,0,0],[.10,0,0],.052,.052,'12e5f4',8);}),poses:new Float32Array(equipment.length*4*4),fill:fillFlowPoses,clock:()=>time},
    {name:'bottles',geometry:make(()=>bottle(0,0,0,'8daaa4')),poses:new Float32Array(beltUnits.reduce((n,e)=>n+Math.floor(beltSpec(e).w/.28),0)*4),fill:fillBeltPoses,clock:()=>machineTime},
    {name:'rotors',geometry:make(()=>{vertical(0,0,-.012,.035,.175,col.dark,16);box(0,.027,0,.30,.025,.055,col.steel);box(0,.027,0,.055,.025,.30,col.steel);vertical(0,0,.04,.027,.055,col.navy,10);}),poses:new Float32Array(rotorUnits.reduce((n,e)=>n+(e.type==='syrup'?2:1),0)*4),fill:fillRotorPoses,clock:()=>machineTime}
  ];
}
// Fallback expands a single frozen snapshot of the same instanced geometry.
function frozenMotion(batches){
  const result=new Float32Array(batches.reduce((n,b)=>n+b.geometry.length*b.poses.length/4,0));let offset=0;
  for(const b of batches){b.fill(b.clock(),b.poses);for(let j=0;j<b.poses.length;j+=4){
    const [x,y,z,a]=b.poses.subarray(j,j+4),cs=Math.cos(a),sn=Math.sin(a),d=b.geometry;
    for(let i=0;i<d.length;i+=9){result.set([d[i]*cs+d[i+2]*sn+x,d[i+1]+y,-d[i]*sn+d[i+2]*cs+z,d[i+3]*cs+d[i+5]*sn,d[i+4],-d[i+3]*sn+d[i+5]*cs,d[i+6],d[i+7],d[i+8]],offset);offset+=9;}
  }}return result;
}

function createEngine(){const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL 2 no disponible');const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};const vs=shader(gl.VERTEX_SHADER,`#version 300 es
in vec3 p;in vec3 n;in vec3 c;in vec4 instancePose;uniform vec3 rightV,upV,camV;uniform vec2 halfV;uniform vec3 centerV;uniform float perspectiveV;uniform vec2 clipV;out vec3 color;out vec3 normal;out vec3 worldP;vec3 rotateY(vec3 v,float a){float cs=cos(a),sn=sin(a);return vec3(cs*v.x+sn*v.z,v.y,-sn*v.x+cs*v.z);}void main(){worldP=rotateY(p,instancePose.w)+instancePose.xyz;vec3 q=worldP-centerV;float depth=-dot(q,camV);if(perspectiveV>.5){float nn=clipV.x,ff=clipV.y;gl_Position=vec4(dot(q,rightV)/halfV.x,dot(q,upV)/halfV.y,(ff+nn)/(ff-nn)*depth-2.*ff*nn/(ff-nn),depth);}else gl_Position=vec4(dot(q,rightV)/halfV.x,dot(q,upV)/halfV.y,depth/60.,1.);normal=rotateY(n,instancePose.w);color=c;}`),fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 color;in vec3 normal;in vec3 worldP;uniform float themeDark;uniform float lightMode;uniform vec3 camV;uniform vec3 centerV;uniform float perspectiveV;out vec4 outColor;vec3 presetTint(float m){if(m<.5)return vec3(1.0);if(m<1.5)return vec3(1.08,.97,.87);return vec3(.82,.9,1.08);}vec3 presetKey(float m){if(m<.5)return normalize(vec3(-.55,1.,.65));if(m<1.5)return normalize(vec3(-.18,.82,.96));return normalize(vec3(-.72,.58,.28));}vec3 presetFill(float m){if(m<.5)return normalize(vec3(.48,.58,-.65));if(m<1.5)return normalize(vec3(.36,.46,-.8));return normalize(vec3(.25,.42,-.92));}float presetAmbient(float m){if(m<.5)return .56;if(m<1.5)return .48;return .42;}void main(){vec3 nrm=normalize(normal);vec3 key=presetKey(lightMode);vec3 fill=presetFill(lightMode);vec3 viewDir=normalize(perspectiveV>.5?centerV-worldP:camV);float diff=max(dot(nrm,key),0.0);float fillDiff=max(dot(nrm,fill),0.0);vec3 reflected=reflect(-key,nrm);float spec=pow(max(dot(reflected,viewDir),0.0),24.0);float rim=pow(1.0-max(dot(nrm,viewDir),0.0),2.0);float heightBoost=mix(.94,1.08,smoothstep(-.1,3.35,worldP.y));vec3 col=color*(presetAmbient(lightMode)+diff*.46+fillDiff*.14);col*=heightBoost;col*=mix(vec3(1.0),presetTint(lightMode),.18);col+=spec*mix(vec3(.08,.1,.11),vec3(.2,.17,.12),step(.5,lightMode));col+=rim*mix(vec3(.08,.11,.14),vec3(.14,.11,.1),step(.5,lightMode))*.32;if(themeDark>.5)col=mix(col,col*vec3(.78,.86,1.),.18);if(lightMode>1.5)col*=vec3(.88,.92,1.02);outColor=vec4(col,1.);}`);const prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);const uniforms=Object.fromEntries(['rightV','upV','camV','halfV','centerV','themeDark','lightMode','perspectiveV','clipV'].map(n=>[n,gl.getUniformLocation(prog,n)]));function buffer(data){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);for(const [i,n] of ['p','n','c'].entries()){const loc=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12);}return {vao,count:data.length/9};}const world=buffer(makeWorld()),network=buffer(makeNetwork());const instanceLoc=gl.getAttribLocation(prog,'instancePose');gl.vertexAttrib4f(instanceLoc,0,0,0,0);
const batches=motionBatches().map(b=>{const model=buffer(b.geometry),buf=gl.createBuffer();gl.bindVertexArray(model.vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,b.poses.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(instanceLoc);gl.vertexAttribPointer(instanceLoc,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(instanceLoc,1);return {...b,model,buf,lastClock:null,lastRevision:-1,count:0};});gl.enable(gl.DEPTH_TEST);
const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS),rb=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),maxWidth=Math.min(dims[0],rb),maxHeight=Math.min(dims[1],rb);
let R,U,C,halfW,halfH,cssW,cssH,viewKey='',lastLight='',stats=null,basis=null;
function draw(buf){gl.bindVertexArray(buf.vao);gl.drawArrays(gl.TRIANGLES,0,buf.count);}
function project(p){if(!R)return [Infinity,Infinity];if(walking)return basis?walkProject(p,basis,cssW,cssH):[Infinity,Infinity];const q=vsub(p,center);return [(dot(q,R)/halfW+1)*cssW/2,(1-dot(q,U)/halfH)*cssH/2];}
return {gl,project,get stats(){return stats;},render(){
  cssW=scene.clientWidth;cssH=scene.clientHeight;if(!cssW||!cssH)return;
  const size=renderSize(cssW,cssH,quality,dynamicResolution?adaptive.level:0,maxWidth,maxHeight),w=size.width,h=size.height;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const key=walking?['walk',walker.x,walker.z,walker.yaw,walker.pitch,cssW,cssH].join('/'):['orbit',yaw,pitch,zoom,...center,cssW,cssH].join('/');
  if(viewKey!==key){viewKey=key;const a=cssW/cssH;let origin=center;
    if(walking){basis=walkBasis(walker,a);R=basis.right;U=basis.up;C=basis.back;halfH=basis.halfH;halfW=basis.halfW;origin=basis.eye;}
    else{basis=null;C=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];R=norm(cross([0,1,0],C));U=norm(cross(C,R));halfH=overviewFrame(R,U,a)/zoom;halfW=halfH*a;}
    gl.uniform3fv(uniforms.rightV,R);gl.uniform3fv(uniforms.upV,U);gl.uniform3fv(uniforms.camV,C);gl.uniform2f(uniforms.halfV,halfW,halfH);gl.uniform3fv(uniforms.centerV,origin);gl.uniform1f(uniforms.perspectiveV,walking?1:0);gl.uniform2f(uniforms.clipV,walkNear,walkFar);
    for(const unit of equipment){const label=labelMap.get(unit.key),[x,y]=project([unit.x,labelHeight(unit),unit.z]);const visible=Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=cssW&&y>=14&&y<=cssH&&(!walking||Math.hypot(unit.x-walker.x,unit.z-walker.z)<=18);label.style.visibility=visible?'visible':'hidden';if(visible){label.style.left=`${x}px`;label.style.top=`${y}px`;}}
  }
  const lightKey=lighting+'/'+dark;if(lightKey!==lastLight){lastLight=lightKey;gl.uniform1f(uniforms.themeDark,dark?1:0);gl.uniform1f(uniforms.lightMode,({day:0,sunset:1,night:2}[lighting]??0));}
  draw(world);let calls=1,triangles=world.count/3;
  if(showNetwork){draw(network);calls++;triangles+=network.count/3;}
  for(const b of batches){if(!b.poses.length)continue;const clock=b.clock(),revision=b.name==='flow'?flowRevision:0;
    if(clock!==b.lastClock||revision!==b.lastRevision){b.lastClock=clock;b.lastRevision=revision;b.count=b.name==='flow'?b.fill(clock,b.poses):(b.fill(clock,b.poses),b.poses.length/4);
      if(b.count){gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,b.poses,0,b.count*4);}
    }
    if(!b.count)continue;gl.bindVertexArray(b.model.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,b.model.count,b.count);calls++;triangles+=b.model.count/3*b.count;
  }
  stats={width:w,height:h,scale:size.scale,calls,triangles};
},triangles:world.count/3,networkTriangles:network.count/3};}
// CPU rasterizer for an on-demand, non-animated fallback. Same model and camera;
// deliberately capped resolution. No FPS claim or continuous animation in this mode.
function createSoftwareEngine(){
  const backup=$('backup'),ctx=backup.getContext('2d',{alpha:true});if(!ctx)throw Error('Canvas 2D no disponible');
  const original=makeWorld(),pipes=makeNetwork(),snapshot=frozenMotion(motionBatches().filter(b=>b.name!=='flow')),base=new Float32Array(original.length+snapshot.length);base.set(original);base.set(snapshot,original.length);const combined=new Float32Array(base.length+pipes.length);combined.set(base);combined.set(pipes,base.length);let R,U,C,halfW,halfH,cssW,cssH;
  const lightSet=()=>lighting==='sunset'?{key:norm([-.18,.82,.96]),fill:norm([.36,.46,-.8]),ambient:.48,tint:[1.08,.97,.87]}:lighting==='night'?{key:norm([-.72,.58,.28]),fill:norm([.25,.42,-.92]),ambient:.42,tint:[.82,.9,1.08]}:{key:norm([-.55,1,.65]),fill:norm([.48,.58,-.65]),ambient:.56,tint:[1,1,1]};
  function project(p){if(!R)return [Infinity,Infinity];const q=vsub(p,center);return [(dot(q,R)/halfW+1)*cssW/2,(1-dot(q,U)/halfH)*cssH/2];}
  return {software:true,project,triangles:base.length/27,networkTriangles:pipes.length/27,render(){
    const data=showNetwork?combined:base;
    cssW=scene.clientWidth;cssH=scene.clientHeight;if(!cssW||!cssH)return;
    const scale=Math.min(1,900/cssW,620/cssH),w=Math.max(1,Math.round(cssW*scale)),h=Math.max(1,Math.round(cssH*scale));backup.width=w;backup.height=h;
    C=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];R=norm(cross([0,1,0],C));U=norm(cross(C,R));halfH=overviewFrame(R,U,cssW/cssH)/zoom;halfW=halfH*cssW/cssH;
    const im=ctx.createImageData(w,h),pixels=im.data,depth=new Float32Array(w*h);depth.fill(-Infinity);const L=lightSet(),view=norm(C),reflect=(i,n)=>vsub(i,mul(n,2*dot(i,n)));
    const point=i=>{const q=[data[i]-center[0],data[i+1]-center[1],data[i+2]-center[2]];return [(dot(q,R)/halfW+1)*w/2,(1-dot(q,U)/halfH)*h/2,dot(q,C)];};
    for(let i=0;i<data.length;i+=27){const a=point(i),b=point(i+9),c=point(i+18);const denom=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(denom)<.0001)continue;
      const xmin=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),xmax=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),ymin=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),ymax=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      const normal=norm([0,1,2].map(k=>(data[i+3+k]+data[i+12+k]+data[i+21+k])/3)),avgY=(data[i+1]+data[i+10]+data[i+19])/3,diff=Math.max(0,dot(normal,L.key)),fill=Math.max(0,dot(normal,L.fill)),spec=Math.pow(Math.max(0,dot(reflect(mul(L.key,-1),normal),view)),18),rim=Math.pow(1-Math.max(0,dot(normal,view)),2),heightBoost=.94+Math.min(1,Math.max(0,(avgY+.1)/3.35))*.14,shade=(L.ambient+diff*.46+fill*.14)*heightBoost;let red=data[i+6]*shade*L.tint[0]*255,green=data[i+7]*shade*L.tint[1]*255,blue=data[i+8]*shade*L.tint[2]*255;red+=spec*30+rim*8;green+=spec*24+rim*10;blue+=spec*18+rim*13;if(dark){red*=.92;green*=.96;blue*=1.02;}
      red=Math.max(0,Math.min(255,red));green=Math.max(0,Math.min(255,green));blue=Math.max(0,Math.min(255,blue));
      for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){const px=x+.5,py=y+.5,u=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/denom,v=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/denom,t=1-u-v;if(u<0||v<0||t<0)continue;const z=u*a[2]+v*b[2]+t*c[2],idx=y*w+x;if(z<=depth[idx])continue;depth[idx]=z;const k=idx*4;pixels[k]=red;pixels[k+1]=green;pixels[k+2]=blue;pixels[k+3]=255;}
    }
    ctx.putImageData(im,0,0);
    for(const unit of equipment){const label=labelMap.get(unit.key);const [x,y]=project([unit.x,labelHeight(unit),unit.z]);label.style.left=`${x}px`;label.style.top=`${y}px`;label.style.visibility=x<0||x>cssW||y<14||y>cssH?'hidden':'visible';}
  }};
}
// DGO-3D08C: render only when visible and when an animation or a change needs a frame.
let raf=0,sceneVisible=true,lastRendered=0,deadline=0,sampleStart=0,sampleFrames=0,lastFPS=null;
const historyModal=$('history-dialog');
const telemetryAnimation=()=>renderAnimation({paused,software:!engine||!!engine.software,flowCount:flowSources.length,demo:dataMode==='demo',motionEnabled,machineCount:movingUnits.length});
const needsAnimation=()=>telemetryAnimation()||(walking&&walkHeld.size>0);
const canRender=()=>!!engine&&!document.hidden&&sceneVisible&&!historyModal.open;
function resetRenderTiming(){lastRendered=0;deadline=0;sampleStart=0;sampleFrames=0;lastFPS=null;}
function resetRenderPolicy(){adaptive=newAdaptiveState();resetRenderTiming();}
function renderStatus(){
  const info=$('render-info'),fps=$('fps');let label;
  if(!engine)label='Vista no disponible';else if(engine.software)label='Vista estática';else if(!canRender())label='En espera';else if(paused&&!needsAnimation())label='Pausa';else if(!needsAnimation())label='En reposo';else label=lastFPS===null?'— FPS':lastFPS+' FPS';
  if(fps.textContent!==label)fps.textContent=label;
  const s=engine?.stats;
  const detail=engine?.software?'Respaldo estático · sin WebGL':s?`${s.width} × ${s.height} px · ${Math.round(s.scale*100)}% · ${s.calls} dibujos · ${s.triangles.toLocaleString('es-MX')} triángulos${lastFPS?` · ${(1000/lastFPS).toFixed(1)} ms/fotograma`:''}`:'Preparando vista…';
  if(info.textContent!==detail)info.textContent=detail;
}
wakeScene=()=>{
  if(!canRender()){if(raf){cancelAnimationFrame(raf);raf=0;}resetRenderTiming();renderStatus();return;}
  if(!raf&&(dirty||needsAnimation()))raf=requestAnimationFrame(frame);
  if(!dirty&&!needsAnimation())renderStatus();
};
function frame(now){
  raf=0;if(!canRender()){resetRenderTiming();renderStatus();return;}
  const animate=needsAnimation();
  // An interaction can request a frame immediately; otherwise respect the configured cadence.
  if(dirty||(animate&&(!deadline||now+1>=deadline))){
    if(animate){const dt=lastRendered?Math.min(.10,(now-lastRendered)/1000):0;if(walking&&walkHeld.size)updateWalk(dt);if(telemetryAnimation()){time+=dt;if(motionEnabled&&dataMode==='demo')machineTime+=dt;}}
    lastRendered=now;deadline=renderDeadline(now,deadline,frameLimit);dirty=false;engine.render();
    if(animate){
      if(!sampleStart){sampleStart=now;sampleFrames=0;}else sampleFrames++;
      if(now-sampleStart>=1000){lastFPS=Math.round(sampleFrames*1000/(now-sampleStart));sampleStart=now;sampleFrames=0;
        // A 120-FPS option is a ceiling, not a guarantee of a 120-Hz monitor.
        adaptive=adaptiveStep(adaptive,lastFPS,Math.min(frameLimit,60),dynamicResolution);renderStatus();
      }
    }else{resetRenderTiming();renderStatus();}
    if(lastFPS===null)renderStatus();
  }
  wakeScene();
}
function setRenderVisibility(){if(canRender())invalidateScene();else{clearWalkKeys();wakeScene();}}
function fallback(){if(walking)setWalking(false);$('walk-toggle').disabled=true;$('walk-toggle').title='El recorrido requiere WebGL 2.';try{engine=createSoftwareEngine();$('backup').hidden=false;canvas.style.opacity='0';$('view-title').lastChild.textContent=' Vista estática';$('pause').disabled=true;$('quality').disabled=true;$('frame-limit').disabled=true;$('adaptive-resolution').disabled=true;$('motion-toggle').disabled=true;syncMotion();$('fallback').hidden=true;resetRenderTiming();invalidateScene();}catch(e){console.warn(e);engine=null;$('fallback').hidden=false;$('labels').hidden=true;wakeScene();}}
try{engine=createEngine();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});canvas.addEventListener('webglcontextrestored',()=>location.reload());}catch(e){console.warn(e);fallback();}
new ResizeObserver(invalidateScene).observe(scene);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{sceneVisible=entries[0].isIntersecting;setRenderVisibility();},{threshold:0}).observe(scene);
document.addEventListener('visibilitychange',setRenderVisibility);
window.addEventListener('pageshow',setRenderVisibility);
window.addEventListener('pagehide',()=>{clearWalkKeys();if(raf)cancelAnimationFrame(raf);raf=0;resetRenderTiming();});
historyModal.addEventListener('close',setRenderVisibility);
$('scene-settings').addEventListener('toggle',renderStatus);
invalidateScene();

// DGO-3D07: read-only polling, bounded retry and same-origin existing login.
let requestController=null, pollTimer=0, generation=0, recoveredBinding='', humanAt=0, lastSuccessfulAt=0, failures=0, authRequired=false, nextPollAt=0;
const storageRead=key=>{for(const kind of ['localStorage','sessionStorage']){try{const v=window[kind].getItem(key);if(v)return v;}catch{}}return '';};
for(const name of ['pointerdown','keydown','touchstart'])window.addEventListener(name,e=>{if(e.isTrusted)humanAt=Date.now();},{passive:true,capture:true});
function setConnection(state,title,note){$('connection-status').textContent=title;$('connection-note').textContent=note;$('connection-status').parentElement.dataset.state=state;$('source-pill').dataset.state=state;$('login-link').hidden=!(canLive&&dataMode==='live'&&authRequired);}
function clearLive(label='Sin datos'){liveReadings=new Map(equipment.map(e=>[e.key,emptyReading(label)]));lastSuccessfulAt=0;updateReadings();}
function stopPolling(){generation++;clearTimeout(pollTimer);pollTimer=0;nextPollAt=0;requestController?.abort();requestController=null;$('refresh-live').disabled=false;}
function schedulePoll(ms=60000){clearTimeout(pollTimer);nextPollAt=Date.now()+ms;if(dataMode==='live'&&!document.hidden&&!authRequired)pollTimer=setTimeout(pollLive,ms);}
async function apiGet(path,signal){const h=sessionHeaders(location,storageRead,recoveredBinding,humanAt>0&&Date.now()-humanAt<30000);const r=await fetch('/api/v1'+path,{method:'GET',credentials:'same-origin',headers:h,cache:'no-store',redirect:'error',signal});if(!r.ok){const err=new Error('HTTP '+r.status);err.http=r.status;throw err;}return r.json();}
async function ensureBinding(signal){if(!storageRead('arca_dgo_browser_session')&&!recoveredBinding){const session=await apiGet('/auth/me',signal);if(signal.aborted)throw new DOMException('Cancelada','AbortError');if(typeof session?.browser_session==='string')recoveredBinding=session.browser_session;}}
function sessionNeeded(http=401){authRequired=http===401;recoveredBinding='';stopPolling();clearLive();clearOverview('La sesión no está disponible.');clearHistory('La sesión no está disponible.');$('history-login').hidden=!(authRequired&&canLive);setConnection('error',authRequired?'Sesión requerida':'Acceso no autorizado',authRequired?'Inicia sesión y regresa a esta pestaña.':'La sesión no tiene acceso a la consulta.');}
async function pollLive(){
 if(!canLive||dataMode!=='live'||document.hidden||requestController)return;
 clearTimeout(pollTimer);const version=generation,controller=new AbortController();requestController=controller;const started=performance.now(),timeout=setTimeout(()=>controller.abort(),25000);$('refresh-live').disabled=true;
 const isAuthRetry=authRequired;authRequired=false;
 if(!lastSuccessfulAt)setConnection('loading',isAuthRetry?'Comprobando sesión…':'Consultando planta…','Esperando respuesta de Durango.');
 let delay=60000;
 try{
  await ensureBinding(controller.signal);if(version!==generation)return;
  const payload=await apiGet('/water/dashboard/dashboard?include_history=false&include_energy_water=false',controller.signal);if(version!==generation||dataMode!=='live')return;
  liveReadings=decodeSnapshot(payload,equipment);lastSuccessfulAt=Date.now();failures=0;updateReadings();
  const available=[...liveReadings.values()].filter(r=>r.flow!==null||r.total!==null).length,seconds=((performance.now()-started)/1000).toFixed(1);
  setConnection(available?'ok':'error',available?'Conectado a planta':'Sin lecturas disponibles',`Consulta ${new Date(lastSuccessfulAt).toLocaleTimeString('es-MX',{timeZone:'America/Mexico_City'})} · ${seconds} s`);
  if(available)queueOverview();
 }catch(err){
  if(version!==generation||dataMode!=='live')return;
  if(err.http===401||err.http===403){sessionNeeded(err.http);return;}
  clearLive();clearOverview('Volúmenes no disponibles.');delay=nextRetry(++failures);setConnection('error','Datos no disponibles',`Reintento en ${delay/1000} s · ${((performance.now()-started)/1000).toFixed(1)} s de consulta.`);
 }finally{clearTimeout(timeout);if(version===generation&&requestController===controller){requestController=null;$('refresh-live').disabled=false;schedulePoll(delay);}}
}
// History is a single-equipment, on-demand request. No background history polling.
let historyController=null, historyVersion=0, historyData=null, historyEquipment=null, historyMode=null;
const dialog=$('history-dialog');
function historyStatus(message,state=''){ $('history-status').textContent=message;$('history-status').dataset.state=state; }
function clearHistory(message='Selecciona un periodo y consulta.'){
 historyVersion++;historyController?.abort();historyController=null;historyData=null;$('history-result').hidden=true;$('history-chart').replaceChildren();$('history-rows').replaceChildren();$('history-tooltip').textContent='—';$('history-load').disabled=false;$('history-login').hidden=true;historyStatus(message);
}
const svgNS='http://www.w3.org/2000/svg';
function svgElement(name,attrs={},text=''){const el=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text)el.textContent=text;return el;}
const shortStamp=(stamp,dayOnly=false)=>dayOnly?stamp.slice(0,10):stamp.slice(0,10)+' '+stamp.slice(11,16);
function drawHistory(){
 if(!historyData)return;const {points}=historyData.series,metric=$('history-metric').value,info=historyMetrics[metric],stats=metricStats(points,metric),svg=$('history-chart');svg.replaceChildren();
 for(const [id,key] of [['history-min','min'],['history-max','max'],['history-last','last']])$(id).textContent=stats[key]===null?'—':`${fmt(stats[key])} ${info.unit}`;
 svg.setAttribute('aria-label',`${info.label}, ${historyEquipment.name}, ${stats.count} intervalos con lectura`);
 if(!stats.count){svg.append(svgElement('text',{x:380,y:120,'text-anchor':'middle',class:'empty'},'Sin lecturas para esta métrica'));return;}
 const left=78,right=738,top=20,bottom=198,span=Math.max(1,points.length-1),x=i=>left+(right-left)*i/span;
 let lo=metric==='total'?stats.min:0,hi=stats.max;if(hi===lo){const d=Math.max(1,Math.abs(hi)*.01);lo=Math.max(0,lo-d);hi+=d;}else hi+=(hi-lo)*.08;
 const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
 for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=y(v);svg.append(svgElement('line',{x1:left,x2:right,y1:yy,y2:yy,class:'grid'}),svgElement('text',{x:left-8,y:yy+4,'text-anchor':'end',class:'axis'},fmt(v)));}
 for(const i of new Set([0,Math.round((points.length-1)/2),points.length-1])){const p=points[i];if(!p)continue;svg.append(svgElement('text',{x:x(i),y:221,class:'axis','text-anchor':i===0?'start':i===points.length-1?'end':'middle'},shortStamp(p.stamp,historyData.query.aggregation==='daily').slice(5)));}
 let path='',started=false;for(const [i,p] of points.entries()){const v=p[metric];if(v===null){started=false;continue;}path+=`${started?'L':'M'}${x(i).toFixed(2)},${y(v).toFixed(2)} `;started=true;}
 if(metric==='volume'){const bw=Math.min(38,Math.max(1,(right-left)/Math.max(1,points.length)*.70));for(const [i,p] of points.entries()){const v=p[metric];if(v===null)continue;svg.append(svgElement('rect',{x:x(i)-bw/2,y:y(v)-(v===0?1:0),width:bw,height:Math.max(1,bottom-y(v)),rx:1.5,class:'hist-bar'+(i===Number($('history-point').value)?' is-selected':'')}));}}else{svg.append(svgElement('path',{d:path,class:'series'}));for(const [i,p] of points.entries()){if(p[metric]!==null&&(points.length<=100||points[i-1]?.[metric]==null&&points[i+1]?.[metric]==null))svg.append(svgElement('circle',{cx:x(i),cy:y(p[metric]),r:2.6,class:'sample'}));}}
 const i=Number($('history-point').value),p=points[i];if(p){svg.append(svgElement('line',{x1:x(i),x2:x(i),y1:top,y2:bottom,class:'cursor'}));if(p[metric]!==null)svg.append(svgElement('circle',{cx:x(i),cy:y(p[metric]),r:5,class:'selected'}));}
}
function updateHistoryPoint(){if(!historyData)return;const i=Number($('history-point').value),p=historyData.series.points[i],metric=$('history-metric').value,info=historyMetrics[metric];$('history-tooltip').textContent=p?`${shortStamp(p.stamp,historyData.query.aggregation==='daily')} · ${p[metric]===null?'Sin datos':fmt(p[metric])+' '+info.unit}`:'Sin intervalos';for(const row of $('history-rows').children)row.dataset.selected=String(Number(row.dataset.index)===i);drawHistory();}
function presentHistory(series,query){historyData={series,query};const points=series.points;$('history-result').hidden=false;$('history-period').textContent=`${query.start} al ${query.end}`;$('history-notice').hidden=!(series.notice||series.future);$('history-notice').textContent=[series.notice,series.future?'El día actual incluye únicamente intervalos disponibles.':''].filter(Boolean).join(' · ');const range=$('history-point');range.max=String(Math.max(0,points.length-1));range.value=String(Math.max(0,points.length-1));range.disabled=!points.length;const fragment=document.createDocumentFragment();for(const [i,p] of points.entries()){const row=document.createElement('tr');row.dataset.index=String(i);for(const [j,v] of [shortStamp(p.stamp,query.aggregation==='daily'),fmt(p.flow),fmt(p.total),fmt(p.volume)].entries()){const cell=document.createElement(j===0?'th':'td');if(j===0)cell.scope='row';cell.textContent=v;row.append(cell);}fragment.append(row);}$('history-rows').replaceChildren(fragment);historyStatus(points.some(p=>p.flow!==null||p.total!==null||p.volume!==null)?'Consulta completada.':'No hay lecturas disponibles en este periodo.');updateHistoryPoint();}
async function loadHistory(){
 if(!dialog.open||!historyEquipment)return;clearHistory('Consultando histórico…');const version=historyVersion,e=historyEquipment,mode=historyMode;
 let query;try{query=historyQuery(e,$('history-start').value,$('history-end').value,$('history-aggregation').value);}catch(err){historyStatus(err.message,'error');return;}
 if(mode==='demo'){presentHistory(demoHistory(e,query),query);return;}
 if(!canLive||mode!==dataMode)return;
 const controller=new AbortController();historyController=controller;$('history-load').disabled=true;const timeout=setTimeout(()=>controller.abort(),45000);
 try{await ensureBinding(controller.signal);const result=await apiGet(query.path,controller.signal);if(version!==historyVersion||!dialog.open||mode!==dataMode)return;presentHistory(decodeHistory(result,e,query),query);}
 catch(err){if(version!==historyVersion||!dialog.open)return;if(err.http===401||err.http===403){sessionNeeded(err.http);historyStatus(err.http===401?'Inicia sesión para consultar el histórico.':'Acceso no autorizado.','error');}else historyStatus(err.name==='AbortError'?'La consulta tardó demasiado. Intenta un periodo menor.':'No fue posible obtener el histórico. Comprueba el periodo o vuelve a consultar.','error');}
 finally{clearTimeout(timeout);if(version===historyVersion){historyController=null;$('history-load').disabled=false;}}
}
$('history-open').onclick=()=>{historyEquipment=selected;historyMode=dataMode;clearHistory();const today=plantDay();$('history-title').textContent=selected.name;$('history-origin').textContent=dataMode==='live'?'HISTÓRICO · PLANTA':'HISTÓRICO · SIMULACIÓN';$('history-start').value=today;$('history-end').value=today;$('history-start').max=today;$('history-end').max=today;$('history-aggregation').value='hourly';$('history-metric').value='flow';dialog.showModal();setRenderVisibility();loadHistory();};
$('history-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>clearHistory());$('history-form').addEventListener('submit',e=>{e.preventDefault();loadHistory();});$('history-metric').onchange=updateHistoryPoint;$('history-point').oninput=updateHistoryPoint;
function historyPointer(event){if(!historyData||!historyData.series.points.length)return;const svg=$('history-chart'),r=svg.getBoundingClientRect();if(!r.width)return;const local=(event.clientX-r.left)*760/r.width;const i=clamp(Math.round((local-78)/660*(historyData.series.points.length-1)),0,historyData.series.points.length-1);if(String(i)!==$('history-point').value){$('history-point').value=String(i);updateHistoryPoint();}}
$('history-chart').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')historyPointer(e);});$('history-chart').addEventListener('click',historyPointer);
for(const id of ['history-start','history-end','history-aggregation'])$(id).addEventListener('change',()=>clearHistory('Periodo modificado. Pulsa Consultar.'));
function changeSource(mode){stopPolling();clearOverview();if(dialog.open)dialog.close();clearHistory();dataMode=mode==='live'&&canLive?'live':'demo';document.body.dataset.source=dataMode;$('data-source').value=dataMode;recoveredBinding='';lastSuccessfulAt=0;failures=0;authRequired=false;liveReadings=new Map();$('source-label').textContent=dataMode==='live'?'Planta en vivo':'Simulación';$('refresh-live').hidden=dataMode!=='live';$('dashboard-link').hidden=!canLive;$('flow-legend').textContent=dataMode==='live'?'Flujo local medido':'Flujo local simulado';$('motion-note').textContent=dataMode==='live'?'Sin telemetría de marcha. La maquinaria permanece fija.':'Movimiento ilustrativo, independiente del caudal.';updateReadings();resetOverviewSource();if(dataMode==='live'){setConnection('loading','Consultando planta…','Esperando respuesta de Durango.');pollLive();}else setConnection('demo','Modo de simulación','Lecturas de demostración.');}
$('data-source').querySelector('option[value="live"]').disabled=!canLive;
$('data-source').addEventListener('change',e=>changeSource(e.target.value));$('refresh-live').addEventListener('click',()=>pollLive());
function invalidateSession(updated=false){if(dataMode!=='live')return;sessionNeeded();if(updated&&!document.hidden)pollLive();}
window.addEventListener('storage',e=>{if(e.key==='arca_dgo_browser_session'||e.key===null)invalidateSession(Boolean(e.newValue));});
try{const channel=new BroadcastChannel('arca-dgo-auth');channel.addEventListener('message',e=>{if(['session-cleared','session-updated'].includes(e.data?.type))invalidateSession(e.data.type==='session-updated');});}catch{}
// Keep an in-flight request when a tab is temporarily hidden. Resume only when due or authentication is needed.
function resumeLive(){if(dataMode!=='live'||document.hidden||requestController)return;if(authRequired||!nextPollAt||Date.now()>=nextPollAt){if(lastSuccessfulAt&&Date.now()-lastSuccessfulAt>120000)clearLive();pollLive();}else schedulePoll(Math.max(0,nextPollAt-Date.now()));}
document.addEventListener('visibilitychange',()=>{if(dataMode!=='live')return;if(document.hidden){clearTimeout(pollTimer);pollTimer=0;}else resumeLive();});window.addEventListener('focus',()=>{if(authRequired)resumeLive();});
window.addEventListener('pagehide',()=>{stopPolling();clearHistory();clearOverview();if(dataMode==='live')clearLive();});window.addEventListener('pageshow',e=>{if(e.persisted&&dataMode==='live')resumeLive();});
window.addEventListener('offline',()=>{if(dataMode==='live'){stopPolling();clearLive();clearOverview('Sin conexión.');clearHistory('Sin conexión.');setConnection('error','Sin conexión','Esperando recuperar la conexión.');}});window.addEventListener('online',()=>{if(dataMode==='live')resumeLive();});

// DGO-3D08: period volumes are fetched only after a successful current snapshot.
// One cached, day-bounded GET; no extra SQL formula, no ten concurrent history requests.
let overviewData=null,overviewController=null,overviewGeneration=0,overviewTimer=0,overviewLast=0,overviewDateDirty=false;
const overviewColor=k=>`var(--group-${k})`;
const ovFormat=v=>v===null||v===undefined?'—':fmt(v);
const ovPercent=v=>v===null?'—':v.toLocaleString('es-MX',{maximumFractionDigits:1})+'%';
function updateCurrentKPIs(){const k=overviewCurrent(equipment,reading);$('kpi-flow').textContent=ovFormat(k.flow);$('kpi-flow-note').textContent=k.flow===null?'Sin lectura · L/s':`L/s · actual${k.wellsAvailable<k.wellsCount?` · parcial ${k.wellsAvailable}/${k.wellsCount}`:''}`;$('kpi-available').textContent=`${k.available}/${k.count}`;$('kpi-available-note').textContent=k.wellsAvailable?`${k.wellsWithFlow} ${k.wellsWithFlow===1?'pozo':'pozos'} con flujo`:'Sin lectura de pozos';}
function overviewStatus(text,state=''){$('overview-status').textContent=text;$('overview-status').dataset.state=state;}
function clearOverview(text='Volúmenes pendientes de consulta.'){
 overviewGeneration++;overviewController?.abort();overviewController=null;clearTimeout(overviewTimer);overviewTimer=0;overviewLast=0;overviewData=null;$('overview-load').disabled=false;overviewStatus(text);renderOverview();
}
function overviewRing(svg,r,percent,color,offset=0,width=11){if(percent===null||percent<=0)return;const circ=2*Math.PI*r,arc=Math.min(100,percent)/100*circ;svg.append(svgElement('circle',{cx:125,cy:114,r,fill:'none',stroke:color,'stroke-width':width,'stroke-dasharray':`${arc} ${Math.max(0,circ-arc)}`,'stroke-dashoffset':-offset/100*circ,transform:'rotate(-90 125 114)'}));}
function overviewTrack(svg,r,width=11){svg.append(svgElement('circle',{cx:125,cy:114,r,fill:'none',class:'ov-track','stroke-width':width}));}
function renderOverview(){
 const d=overviewData,summary=d?.groups??overviewGroups.map(g=>({...g,value:null,complete:false,available:0,count:equipment.filter(e=>e.group===g.group).length})),[base,...down]=summary,partition=demoPartition(d),canRatio=base.complete&&base.value>0;
 for(const g of summary){const kpi=$('kpi-'+g.key);if(!kpi)continue;kpi.textContent=ovFormat(g.value);$('kpi-'+g.key+'-note').textContent=g.value===null?'Sin datos · m³':`m³ · ${d?.day.slice(5).split('-').reverse().join('/')??''}${g.complete?'':` · parcial ${g.available}/${g.count}`}`;}
 $('overview-center').textContent=ovFormat(base.value);const svg=$('overview-donut');svg.replaceChildren();
 const ratios=down.map(g=>overviewRatio(g.value,base.value,canRatio&&g.complete));
 if(partition){overviewTrack(svg,88,24);let offset=0;for(const g of [...down,{key:'remainder',value:partition.remainder,complete:true}]){const pct=overviewRatio(g.value,base.value,true);overviewRing(svg,88,pct,overviewColor(g.key),offset,24);offset+=pct;}svg.setAttribute('aria-label','Dona de reparto ilustrativo: '+down.map((g,i)=>g.label+' '+ovPercent(ratios[i])).join(', ')+', diferencia '+ovPercent(overviewRatio(partition.remainder,base.value,true)));}
 else{[96,79,62].forEach((r,i)=>{overviewTrack(svg,r,10);overviewRing(svg,r,ratios[i],overviewColor(down[i].key),0,10);});svg.setAttribute('aria-label','Comparaciones independientes respecto a los pozos: '+down.map((g,i)=>g.label+' '+ovPercent(ratios[i])).join(', '));}
 const groupRows=[...down,...(partition?[{key:'remainder',label:'Diferencia ilustrativa',value:partition.remainder,complete:true}]:[])];const container=$('overview-groups');container.replaceChildren();
 for(const g of groupRows){const pct=overviewRatio(g.value,base.value,canRatio&&g.complete);const row=document.createElement('div');row.className='ov-row';row.style.setProperty('--group-color',overviewColor(g.key));const name=document.createElement('span');name.className='ov-name';const dot=document.createElement('i');dot.className='ov-dot';name.append(dot,document.createTextNode(g.label));const val=document.createElement('span');val.className='ov-value';val.textContent=g.value===null?'—':fmt(g.value)+' m³';const sub=document.createElement('span');sub.className='ov-sub';sub.textContent=(pct!==null?ovPercent(pct)+' del bombeo':g.value===null?'Sin datos':!g.complete?`Parcial · ${g.available}/${g.count}`:'Sin base válida');const bar=document.createElement('div');bar.className='ov-bar';const fill=document.createElement('i');fill.style.width=`${Math.min(100,pct??0)}%`;bar.append(fill);row.append(name,val,sub,bar);container.append(row);}
 $('overview-cut').textContent=d?.stamp?'Corte: '+d.stamp.replace('T',' ').slice(0,16):d?.demo?'Ejemplo de reparto · 100 m³':'Sin corte disponible';
 $('overview-note').textContent=d?.demo?d.notice:'Anillos independientes; no suman un balance.'+(d?.notice?' '+d.notice:'');
 $('ranking-note').textContent=d?`${d.day} · ${d.demo?'Simulación':d.partialDay?'Hasta el corte disponible':'Volúmenes observados'} · ${canRatio?'Barras respecto a pozos':'Barras respecto al mayor volumen'} · selecciona un equipo`:'Selecciona un equipo para ver su detalle.';
 const rows=d?.rows??equipment.map(e=>({key:e.key,name:e.name,group:e.group,value:null,complete:false,partial:false}));const sorted=[...rows].sort((a,b)=>(b.value??-1)-(a.value??-1));const max=canRatio?base.value:Math.max(1,...rows.map(r=>r.value??0));const rank=$('overview-ranking'),fragment=document.createDocumentFragment();
 for(const r of sorted){const btn=document.createElement('button');btn.type='button';btn.className='rank-row';btn.dataset.key=r.key;btn.setAttribute('aria-pressed',String(selected.key===r.key));const g=overviewGroups.find(g=>g.group===r.group);btn.style.setProperty('--group-color',overviewColor(g.key));const name=document.createElement('span');name.className='rank-name';const dot=document.createElement('i');dot.className='ov-dot';name.append(dot,document.createTextNode(r.name));const meter=document.createElement('span');meter.className='rank-meter';const fill=document.createElement('i');fill.style.width=`${Math.min(100,(r.value??0)/max*100)}%`;meter.append(fill);const value=document.createElement('span');value.className='rank-value';value.textContent=r.value===null?'—':fmt(r.value)+' m³';const small=document.createElement('small');const rp=overviewRatio(r.value,base.value,canRatio&&r.complete);small.textContent=r.value===null?'Sin datos':r.partial?'Parcial':rp!==null?`${ovPercent(rp)} del bombeo` :g.label;value.append(small);btn.append(name,meter,value);btn.onclick=()=>{select(equipment.find(e=>e.key===r.key));if(matchMedia('(max-width: 760px)').matches)$('name').scrollIntoView({block:'nearest'});};fragment.append(btn);}
 rank.replaceChildren(fragment);
}
function resetOverviewSource(){const day=plantDay();$('overview-date').max=day;$('overview-date').value=day;overviewDateDirty=false;overviewLast=0;if(dataMode==='demo'){overviewData=demoOverview(equipment,day);overviewStatus('Escenario ilustrativo · no operativo');renderOverview();}else{overviewStatus('Esperando conexión con planta…');renderOverview();}}
function queueOverview(){if(dataMode!=='live'||document.hidden||overviewController||authRequired||!lastSuccessfulAt)return;const day=plantDay();$('overview-date').max=day;if(!overviewDateDirty&&$('overview-date').value!==day){$('overview-date').value=day;clearOverview();}if(overviewDateDirty||overviewLast&&Date.now()-overviewLast<120000)return;clearTimeout(overviewTimer);overviewTimer=setTimeout(()=>loadOverview(),100);}
async function loadOverview(manual=false){
 const day=$('overview-date').value,today=plantDay();if(!day||day>today){overviewStatus('Selecciona una fecha válida.','error');return;}
 if(dataMode==='demo'){overviewData=demoOverview(equipment,day);overviewStatus('Escenario ilustrativo · no operativo');renderOverview();return;}
 if(!canLive||authRequired||!lastSuccessfulAt){overviewStatus('Conéctate a planta para consultar.','error');return;}
 if(overviewController)return;if(document.hidden)return;
 const generation=overviewGeneration,controller=new AbortController();overviewController=controller;const timeout=setTimeout(()=>controller.abort(),45000);$('overview-load').disabled=true;overviewLast=Date.now();overviewStatus('Consultando volúmenes…');
 try{await ensureBinding(controller.signal);const payload=await apiGet(overviewPath(day),controller.signal);if(generation!==overviewGeneration||dataMode!=='live'||$('overview-date').value!==day)return;overviewData=decodeOverview(payload,equipment,day);overviewStatus(overviewData.rows.some(r=>r.value!==null)?(overviewData.partialDay?'Día en curso':'Día seleccionado'):'Sin volúmenes disponibles');renderOverview();}
 catch(err){if(generation!==overviewGeneration)return;if(err.http===401||err.http===403){sessionNeeded(err.http);return;}overviewData=null;overviewStatus(err.name==='AbortError'?'La consulta tardó demasiado. Pulsa Consultar.':'Volúmenes no disponibles. Pulsa Consultar.','error');renderOverview();}
 finally{clearTimeout(timeout);if(generation===overviewGeneration&&overviewController===controller){overviewController=null;$('overview-load').disabled=false;}}
}
$('overview-date').addEventListener('change',()=>{overviewDateDirty=$('overview-date').value!==plantDay();clearOverview('Fecha modificada. Pulsa Consultar.');});
$('overview-form').addEventListener('submit',e=>{e.preventDefault();loadOverview(true);});
changeSource(dataMode);
