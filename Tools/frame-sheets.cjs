'use strict';
// The comparison and contact sheets deliberately use the same asset loader,
// packed transforms, projection, lighting and frame time as the scrubber.
const fs=require('node:fs'),path=require('node:path');
const home=path.resolve(__dirname,process.argv.includes('--links')?'../.qa/links/preview':'../.qa/frame/preview');
const walkRoutes=process.argv.includes('--links')?JSON.parse(fs.readFileSync(path.join(home,'..',process.argv.includes('--draft')?'test.json':'checked.json'))):[];
const access=walkRoutes.length?Object.fromEntries(require('./link-review.cjs').records().map(r=>[r.id,[r.title,r.ladder]])):{};
const order=['Mixer','Fractionator','DPClinkerCooler','MineHead','Still','HighMast','DPTransportWorkshop','DPCoolingTower'];
walkRoutes.sort((a,b)=>(a.exception?100:order.includes(a.id)?order.indexOf(a.id):20)-(b.exception?100:order.includes(b.id)?order.indexOf(b.id):20));
const html=fs.readFileSync(path.join(home,'index.html'),'utf8');
const body=html.slice(0,html.lastIndexOf('for(const row of catalogue)'))
 .replace('function error(e){','function error(e){document.body.textContent=String(e);')
 .replace('async function inspect(input){','async function accept(input){');
fs.writeFileSync(path.join(home,'compare.html'),body+`
const request=location.hash.slice(1);
const board=document.createElement('canvas'),gc=board.getContext('2d');
const W=1320,H=1305;
board.width=W;board.height=H;
document.body.style='display:block;padding:0;margin:0;overflow:hidden';
for(const n of document.querySelectorAll('header,footer'))n.style.display='none';
const main=document.querySelector('main');
main.style='position:fixed;top:-2200px;left:0;display:block';
canvas.style='width:100%;height:100%';
document.body.append(board);board.style='display:block';
gc.fillStyle='#19232b';gc.fillRect(0,0,W,H);
let i=0;
for(const row of catalogue)select.add(new Option(row.id,row.id));
const pairs={
 mixer:[['Mixer','Mixer • deck layout',.51,0,0,350,2720,-1.5708,1.5708],['Mixer','Outlet crossing',.51,472,-262,364,1620,.32,.80],['Mixer','Rear stair and ladder',.51,575,558,326,1090,-.32,.46]],
 elbows:[['DPGlassFurnace','Glass Furnace • inside opening',.51,-321,-435,440,1020,-2.20,1.15],['MineHead','Mine Head • inboard turn',.51,747,385,440,1330,.67,1.03],['DPClinkerCooler','Clinker Cooler • overpass',.51,-620,92,414,1290,3.30,.51]],
 join:[['Mixer','Mixer • approach',.51,515,-624,370,1520,.02,.94],['Mixer','Mixer • rear stairs',.51,610,432,395,960,.35,.67],['DPClinkerCooler','Clinker Cooler • overpass',.51,-620,92,414,1290,3.30,.51]],
 decks:[['Mixer','Mixer',.51,0,0,350,2900,-1.5708,1.57],['Fractionator','Fractionator',.51,0,0,310,2020,-1.5708,1.57],['DPClinkerCooler','Clinker Cooler',.51,0,0,300,1900,-1.5708,1.57]],
 angles:[['Mixer','Mixer',.51,0,0,392,2340,-2.77,.50],['Fractionator','Fractionator',.51,0,0,824,2490,-1.18,.42],['DPClinkerCooler','Clinker Cooler',.51,0,0,414,2010,-2.05,.58]],
 steel:[['Mixer','Mixer • front grating',.51,0,-690,370,1120,-1.36,.85],['Fractionator','Fractionator • service deck',.51,0,-520,364,1340,-1.24,.74],['DPClinkerCooler','Clinker Cooler • handrail',.51,0,-590,373,1090,-2.02,.68]]
};
const walkRows=${JSON.stringify(walkRoutes.map(r=>[r.id,!!r.connected]))};
const access=${JSON.stringify(access)};
const batch=request.match(/^routes-(\\d+)$/);
const montage=batch?walkRows.slice(8*(+batch[1]-1),8*+batch[1]):request==='split'?walkRows.filter(row=>!row[1]&&walkwayPoints[row[0]]?.length>1):null;
const detail=request.startsWith('detail-');
const group=pairs[request],cycle=detail||request.startsWith('cycle-'),unit=cycle?request.slice(detail?7:6):request;
el('dual').checked=!!group;
function tile(x,y,w,h,title,accent){
 main.style.width=w+'px';main.style.height=(h-33)+'px';
 draw();gc.drawImage(canvas,x,y+33,w,h-33);
 if(el('showPins').checked||el('nativeHulls').checked)gc.drawImage(el('pinOverlay'),x,y+33,w,h-33);
 gc.fillStyle='#0e171e';gc.fillRect(x,y,w,33);
 gc.font='bold 16px Segoe UI';gc.fillStyle='#c6d2db';gc.fillText(title,x+15,y+22,accent?w/2-20:w-30);
 if(accent){gc.fillStyle='#ffba45';gc.fillText(accent,x+w/2+16,y+22);}
 gc.fillStyle='#475661';gc.fillRect(x+w-1,y,1,h);
}
async function inspect(input){
 const pair=loadingPair;
 await accept(input);
 if(montage){
   const [id,joined]=montage[i],p=input.bounds;
   const angle=0.51;
   const cols=montage.length===8?2:3,w=W/cols,h=H/4;
   centre=p.slice(0,3).map((x,j)=>(x+p[j+3])/2);
   const spanX=p[3]-p[0],spanY=p[4]-p[1];
   yaw=-Math.PI*.5;pitch=Math.PI*.5;phase.value=angle*1000;
   el('showPins').checked=true;
   zoom=extent*1.265*Math.min(w/(spanX+160),(h-33)/(spanY+160))*.89/Math.min(w,h-33);
   const [name,ladder]=access[id];
   tile(w*(i%cols),Math.floor(i/cols)*h,w,h,name,joined?'Joined':walkwayPoints[id]?.length>1?(ladder?'Second ladder':'External walkway'):'No second deck');
   if(++i<montage.length)next();
   else if(request==='split'&&montage.length===11){
     const x=2*w+26,y=3*h;
     gc.fillStyle='#0e171e';gc.fillRect(2*w,y,w,h);
     gc.font='bold 23px Segoe UI';gc.fillStyle='#ffba45';gc.fillText('Separate landings',x,y+58);
     gc.font='18px Segoe UI';gc.fillStyle='#edf2f6';
     ['Six have a second ladder.','Five need a player-built walkway.','','Grey arrows mark the original dock.','Cyan arrows mark the extra snaps.','','See the gallery for each obstruction.'].forEach((t,j)=>gc.fillText(t,x,y+98+28*j));
   }
   return;
 }
 if(group){
   if(!pair)return;
   const [id,title,t,x,y,z,span,a,b]=group[i];
   centre=[x,y,z];yaw=a;pitch=b;zoom=extent*1.265/span;phase.value=t*1000;
   el('showPins').checked=request==='decks'||request==='mixer'&&i===0;
   if(el('trace'))el('trace').checked=request==='mixer'&&i===0;
   tile(0,435*i,W,435,'BEFORE     /     '+title,'REVISED');
   if(++i<group.length)next();
   return;
 }
 const box=input.bounds;
 const dx=box[3]-box[0],dy=box[4]-box[1],dz=box[5]-box[2];
 centre=box.slice(0,3).map((x,i)=>(x+box[i+3])/2);
 const views=cycle?Array.from({length:12},(_,i)=>[(100*i/12).toFixed(1)+'%',-2.28,.62,i/12]):
   [['Front',-1.571,.13],['Rear',1.571,.13],['Inlet',3.14159,.12],['Outlet',0,.12],['Overhead',-1.571,1.571],['Service side',.68,.54]];
 const cols=cycle?4:2,w=W/cols,h=H/3;
 for(let j=0;j<views.length;j++){
   const [label,a,b,t]=views[j];yaw=a;pitch=b;phase.value=Math.round((t??.51)*1000);
   el('showPins').checked=label==='Overhead';
   const sx=Math.abs(dx*Math.sin(a))+Math.abs(dy*Math.cos(a));
   const sy=dz*Math.abs(Math.cos(b))+Math.sin(b)*(Math.abs(dx*Math.cos(a))+Math.abs(dy*Math.sin(a)));
   zoom=extent*1.265*Math.min(w/(sx+110),(h-33)/(sy+110))*.90/Math.min(w,h-33);
   if(detail&&closeViews[unit]){
      const [,x,y,z,span,azimuth,elevation,job]=closeViews[unit];
      if(job&&Array.from(recipe.options).some(o=>o.value===job))recipe.value=job;
      centre=[x,y,z];yaw=azimuth;pitch=elevation;zoom=extent*1.265/span;
   }
   tile(w*(j%cols),Math.floor(j/cols)*h,w,h,label+'    /    '+(access[unit]?.[0]||unit));
 }
}
function next(){select.value=montage?montage[i][0]:group?group[i][0]:unit;load()}
sheet.decode().then(next);
</script></html>`);
