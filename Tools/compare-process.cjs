'use strict';
// Render directly from the same two buffer sets as the interactive
// player. All comparisons share the camera, recipe and clock.
const fs=require('fs'),path=require('path');
const walk=process.argv.includes('--walk');
const home=path.resolve(__dirname,walk?'../.qa/walk/preview':'../.qa/early/preview');
const html=fs.readFileSync(path.join(home,'index.html'),'utf8');
const review={
 saw:[.245,.497,.735].map((p,i)=>['DPTimberSplitter',['Saw  /  infeed','Saw  /  kerf and teeth','Saw  /  outfeed'][i],p,i===2?139:-50,0,698,646,i===0?-1.20:i===1?-1.85:-.68,i===0?.31:i===1?.65:.52]),
 feed:[
  ['DPClinkerCooler','Clinker cooler  /  feed section',.32,-405,0,217,624,-1.82,.28,'',[0,-1,0,-105]],
  ['DPBlastFurnace','Blast furnace  /  discharge section',.44,425,-196,244,706,-1.42,.24,'',[0,-1,0,-313]],
  ['DPPrecisionAssembler','Precision assembly  /  transfer section',.41,-322,-501,233,1352,-1.26,1.36,'',[0,0,1,-321]]],
 extraction:[
  ['DPGasScrubber','Scrubber  /  mist separation',.43,-20,40,1130,815,-2.08,.43],
  ['DPSurfaceCondenser','Condenser  /  water box',.6,210,-14,713,659,-.53,.4],
  ['DPPulpDigester','Digester  /  chip elevator',.48,-235,-75,1501,811,-2.36,.27]],
 workshop:[
  ['Toolbench','Machining Center  /  bridge and fixture',.433,0,0,475,935,-2.18,.41,'HWMakeGear'],
  ['Rollstand','Rolling Mill  /  winding the strip',.48,314,0,551,807,-1.28,.36,'HWMakeSheet'],
  ['DPWorkshopBench','Workshop  /  tool magazine',.51,0,0,718,734,-1.09,.32]],
 casting:[.243,.51,.681].map((p,i)=>['Hearth',['Stream and mould','Cooling from the mould walls','Gate and pusher'][i],p,162,-293,473,274,-1.17,.45]),
 heat:[
  ['DPSteelConverter','Converter  /  tipping and runner',.61,46,-79,741,827,-1.07,.35],
  ['DPContinuousCaster','Continuous caster  /  chill and strand',.58,0,0,772,951,-1.4,.34],
  ['DPClinkerCooler','Clinker cooler  /  feed and forced draft',.451,-50,0,724,976,-1.54,.66]],
 process:[
  ['DPSettlingTank','Settling tank  /  rake and weir',.178,-28,-35,643,768,-1.29,.68],
  ['DPPrecastBed','Precast bed  /  spreading concrete',.394,0,0,676,794,-.82,.48],
  ['DPPropagationNursery','Nursery  /  overhead spray carriage',.602,0,-55,742,705,-1.78,.27]],
 forming:[
  ['DPForgingHammer','Forging hammer  /  die contact',.452,0,0,711,571,-1.38,.245],
  ['DPWheelLathe','Wheel lathe  /  tool and spindle',.47,0,0,710,732,-.88,.4],
  ['DPCoilWinder','Coil winder  /  payoff and guide',.597,0,0,711,855,-.91,.62]],
 handling:[
  ['DPFibreGrader','Fibre grader  /  screen bed',.411,0,0,683,901,-2.05,.6],
  ['DPAnnealingLehr','Annealing lehr  /  insulated zones',.49,0,0,698,1006,-2.16,.5],
  ['DPRubberCalender','Rubber calender  /  web path',.432,0,0,702,955,-.74,.41]],
 alloy:[.37,.682,.793].map((p,i)=>['Alloypot',['Alloy furnace  /  dual feed','Alloy furnace  /  cooling','Alloy furnace  /  ejection'][i],p,0,-305,i?521:598,i?296:574,-1.37,i?.88:.55,'Recipe_IngotSteel_C']),
 ports:[
  ['Mixer','Mixer  /  pipe manifold',.34,-352,170,342,1080,-2.99,.34],
  ['Toolbench','Machining Center  /  incoming stock',.356,-423,0,287,834,-2.77,.35,'HWMakeGear'],
  ['Hearth','Smelting furnace  /  feed housing',.33,-378,0,367,792,-2.42,.39]],
 mill:[.248,.68,.831].map((p,i)=>['Rollstand',['Plate  /  uncoiling','Plate  /  press closed','Plate  /  transfer'][i],p,i?455:-410,0,586,661,-1.08,.34,'Recipe_IronPlate_C'])
};
const cameras=require('./process-cameras.cjs');
const ids=JSON.parse(fs.readFileSync(path.join(home,'catalogue.json'))).filter(r=>cameras[r.id]).map(r=>r.id);
require('node:assert/strict').equal(ids.length,80);
for(let i=0;i<80;i+=4)review['set'+i]=ids.slice(i,i+4).map(id=>[id,id,...cameras[id]]);
if(walk){
 const roster=JSON.parse(fs.readFileSync(path.join(home,'../index.json')));
 const plans=require('./grid_layout.json').plans;
 const rows=roster.map(({id,routes,docks,ladders})=>{
   const {length,width}=plans.find(r=>r.id===id);
   const {s,t,h,U,V,b,join,start=0}=routes[0],depth=V||b;
   const x=join?0:s*(length-start-U)/2,y=t*(width-depth)/2;
   const a=join?1.57:Math.atan2(t,s*.74);
   return [id,id+'    /    '+docks.length+' new snap'+(docks.length===1?'':'s')+(ladders.length?'    +    '+ladders.length+' ladder'+(ladders.length>1?'s':''):''),.51,x,y,h+45,
     join?Math.max(length*.72,depth+480):Math.max(915,Math.max(depth,U-start)*1.18+270),a,.84];
 });
 for(let i=0;i<rows.length;i+=4)review['access'+i]=rows.slice(i,i+4);
 review.walk=[
   ['Mixer','Mixer    /    side return and ladder',.51,380,700,310,1290,.56,.76],
   ['Fractionator','Fractionator    /    power terminal bypass',.51,0,486,385,1530,1.57,.91],
   ['DPClinkerCooler','Clinker Cooler    /    feed-end access',.51,-398,435,335,1125,2.22,.65]
 ];
 review.directions=[
   ['Mixer','Mixer    /    rear and side',.51,0,0,320,2780,-1.5708,1.57],
   ['Fractionator','Fractionator    /    rear crosswalk',.51,0,0,320,2000,-1.5708,1.57],
   ['DPClinkerCooler','Clinker Cooler    /    front and return',.51,0,0,320,1920,-1.5708,1.57]
 ];
}
const body=html.slice(0,html.lastIndexOf('for(const row of catalogue)')).replace('function error(e){','function error(e){document.body.textContent=String(e);').replace('async function inspect(input){','async function accept(input){');
fs.writeFileSync(path.join(home,'compare.html'),body+`
const cases=${JSON.stringify(review)},selected=cases[location.hash.slice(1)];
const board=document.createElement('canvas'),gc=board.getContext('2d');
const W=1320,H=Math.floor(1305/selected.length);
board.width=W;board.height=H*selected.length;
document.body.style='display:block;padding:0;margin:0;overflow:hidden';
for(const n of document.querySelectorAll('header,footer'))n.style.display='none';
const main=document.querySelector('main');
main.style='position:fixed;top:-2200px;left:0;display:block;width:'+W+'px;height:'+(H-34)+'px';
canvas.style='width:100%;height:100%';
document.body.append(board);board.style='display:block';
gc.fillStyle='#1b222a';gc.fillRect(0,0,W,H*3);
let i=0;
for(const row of catalogue)select.add(new Option(row.id,row.id));
el('dual').checked=true;
async function inspect(input){
 const pair=loadingPair;
 await accept(input);
 if(!pair)return;
 const [id,title,clock,x,y,z,span,a,b,job,cut]=selected[i];
 gl.uniform4fv(param.section,cut||[0,0,0,0]);
 if(job&&Array.from(recipe.options).some(o=>o.value===job))recipe.value=job;
 const pins=selected===cases.directions;
 if(pins)el('showPins').checked=true;
 centre=[x,y,z];yaw=a;pitch=b;zoom=extent*1.265/span;phase.value=clock*1000;
 draw();
 const y0=i*H;
 gc.drawImage(canvas,0,y0+34,W,H-34);
 if(pins)gc.drawImage(el('pinOverlay'),0,y0+34,W,H-34);
 gc.fillStyle='#11191f';gc.fillRect(0,y0,W,34);
 gc.font='bold 15px Segoe UI';gc.fillStyle='#a4b4bf';gc.fillText('BEFORE',16,y0+23);
 gc.font='17px Segoe UI';gc.fillStyle='#e2e9ec';gc.fillText(title,118,y0+23);
 gc.font='bold 15px Segoe UI';gc.fillStyle='#ffb655';gc.fillText('REVISION',W/2+16,y0+23);
 gc.fillStyle=pins?'#58ebef':'#bbcbd5';gc.fillText(pins?'New snaps':'Cycle   '+(clock*100).toFixed(1)+'%',W-142,y0+23);
 gc.fillStyle='#455861';gc.fillRect(W/2-1,y0,2,H);
 if(++i<selected.length)next();
}
function next(){select.value=selected[i][0];load()}
sheet.decode().then(next);
</script></html>`);
console.log(Object.keys(review).join(' '));
