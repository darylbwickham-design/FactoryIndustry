'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const frame=process.argv.includes('--frame'),walk=frame||process.argv.includes('--walk'),processPass=walk||process.argv.includes('--early');
const links=process.argv.includes('--links');
const out=path.resolve(__dirname,links?'../.qa/links/preview':frame?'../.qa/frame/preview':walk?'../.qa/walk/preview':processPass?'../.qa/early/preview':'../.qa/inspection');
process.env.HW_ART6=out;
const {make,png}=require(path.resolve(__dirname,'../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art/finish.cjs'));
const {N,finish}=make(false);
const atlas=png(N,N,finish).toString('base64');
const text=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const list=JSON.parse(fs.readFileSync(path.join(out,'catalogue.json'),'utf8'));
const driveMap=path.join(__dirname,'../.qa/early/finishes/mapping.json');
const baseline=path.join(out,links?'../before/catalogue.json':walk?'../../early/preview/catalogue.json':processPass?'../before/catalogue.json':'../before-ultra/inspection/catalogue.json');
const older=new Map((fs.existsSync(baseline)?JSON.parse(fs.readFileSync(baseline)):[]).map(p=>[p.id,p]));
for(const item of list){
    const prev=older.get(item.id);
    if(!prev)continue;
    item.comparison=item.bounds.map((a,i)=>(i<3?Math.min:Math.max)(a,prev.bounds[i]));
}
assert.equal(list.length,108);
for(const row of list){
    assert(/^[A-Za-z0-9_.]+$/.test(row.id));
    for(const ext of ['-front.png','-rear.png','.js'])assert(fs.statSync(path.join(out,row.id+ext)).size>300);
}
const pins={},envelopes={};
if(walk){
    const native=fs.readFileSync(path.resolve(out,'../../Author/Saved/IndustryNativeVolumes.txt'));
    for(const line of native.toString(native[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/)){
        const [key,...box]=line.split('|');
        (envelopes[key]??=[]).push(box.map(Number));
    }
    const file=fs.readFileSync(path.resolve(out,'../../Author/Saved/IndustryWalkways.txt'));
    for(const line of file.toString(file[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/)){
        const [key,name,...coords]=line.split('|');
        if(name.startsWith('Walkway'))(pins[key]??=[]).push([name==='Walkway',...coords.map(Number)]);
    }
    for(const [,desc,id] of text('../Source/FactoryIndustry/Private/IndustryNativeRoles.inl').matchAll(/\{TEXT\("Desc_(\w+)_C"\),TEXT\("(\w+)"\)/g))
        if(envelopes[id]){
          if(pins[id])pins['Stock.'+desc]=pins[id];
          envelopes['Stock.'+desc]=envelopes[id];
        }
}
const html=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Factory Industry | Mechanism inspection</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#10161c;color:#eef2f5;font:15px/1.5 system-ui;display:grid;height:100dvh;grid-template-rows:auto 1fr auto}header,footer{padding:14px max(2vw,18px);background:#1a232c}
header,nav,.time{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
b{font-size:17px;letter-spacing:.04em}a{color:#93d8e8}span{color:#acbeca}main{min-height:0;position:relative;background:radial-gradient(ellipse at 50% 63%,#3a4b57,#12191f 83%)}
canvas{position:absolute;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
button,select{font:inherit;color:#edf2f5;border:1px solid #516572;background:#25333e;padding:7px 12px;border-radius:4px;max-width:100%}button{cursor:pointer}
.time{margin-bottom:.6em}#play{background:#ffb549;color:#151a1f;font-weight:700;min-width:96px}#phase{flex:1;accent-color:#ffb549}#pct{min-width:58px}
#message{margin-left:auto}#recipe{max-width:min(95%,27em)}label{white-space:nowrap}
p{font-size:13px;color:#a9bcc6;max-width:104ch;margin:10px 0 0}input{accent-color:#ffb549}button:disabled{opacity:.5}
#versions{position:absolute;inset:0;pointer-events:none}#versions:before{content:'';position:absolute;left:50%;inset-block:0;width:1px;background:#68869855}#versions span{position:absolute;top:14px;left:18px;background:#13212a;padding:4px 12px;border-radius:3px;color:#d9e5eb}#versions span+span{left:calc(50% + 18px);color:#ffc571}</style>
<header><a href="../review.html">Register</a><b>Mechanism inspection</b><select aria-label="Machine" id="machine"></select><span id="message">Loading</span></header>
<main><canvas id="view" aria-label="Machine model. Drag to orbit, shift and drag to pan, scroll to zoom."></canvas><div id="versions" hidden><span>Before</span><span>Current</span></div></main>
<footer>
<div class="time"><button id="play">Play</button><input type="range" aria-label="Normalized cycle" id="phase" min="0" max="1000" value="510"><span id="pct"></span><select id="recipe" aria-label="Workpiece filter"></select></div>
<nav><label><input type="checkbox" id="dual"> Compare</label><label><input type="checkbox" id="before"> Before refit</label><button id="front">Front</button><button id="rear">Rear</button><label><input type="checkbox" id="cut"> Hide housing</label><a id="stills">Front still</a><a id="back">Rear still</a><span>Drag to orbit · Shift-drag to pan · Scroll to zoom</span></nav>
<p>Offline LOD0 inspection. Both versions share scale, view and phase. Earlier hardware runs without a workpiece if a job was absent. Each track plays one normalized period. Filters select recorded workpieces independently of game unlocks. Preview lighting, field tool motion and heat are approximate. Gameplay timing, material shaders, recipe-specific overrides, collision and replication require in-game checks.</p>
</footer>
<script>
const catalogue=${JSON.stringify(list)},finish="data:image/png;base64,${atlas}";
const closeViews=${processPass?JSON.stringify(require('./process-cameras.cjs')):'{}'};
const driveFinishes=${fs.existsSync(driveMap)?fs.readFileSync(driveMap,'utf8'):'{}'};
${text('inspect-pose.cjs')}
${processPass?'const processReplacements=new Set('+JSON.stringify(JSON.parse(text('../.qa/early/index.json')).map(x=>x.name))+');':''}
${walk?'const walkwayPoints='+JSON.stringify(pins)+',nativeHulls='+JSON.stringify(envelopes)+';'+text('walk-view.js'):''}
${text('viewer.js')}
</script></html>`;
const page=processPass?html.replaceAll('../before-ultra/inspection/','../before/').replaceAll('../early/finishes/','../finishes/').replace('../review.html','../index.html').replace('>Register<','>Review gallery<').replace('Mechanism inspection</b>','Process revision</b>').replace('Offline LOD0 inspection.', 'Offline process study. Left shows the previous Industry asset, right shows the new version. Stock variants show Industry with vanilla lanes.'):html;
fs.writeFileSync(path.join(out,'index.html'),walk?page.replaceAll('../before/','../../early/preview/').replaceAll('../finishes/','../../early/finishes/')
  .replace('Process revision</b>','Catwalk review</b>').replace('Before refit','Before catwalks')
  .replace(/const historic=.*?;/,'const historic=false;').replace("left||el('before').checked?0:shine","shine")
  .replace('id="dual"','id="dual" checked').replace("location.hash.slice(1):'Hearth'","location.hash.slice(1):'Mixer'")
  .replace('</main>','<canvas id="pinOverlay" style="pointer-events:none;position:absolute;inset:0;width:100%;height:100%"></canvas></main>')
  .replace('<a id="stills">','<button id="leftView">Left</button><button id="rightView">Right</button><button id="planView">Overhead</button><label><input type="checkbox" id="showPins"> Snap points</label><label><input type="checkbox" id="nativeHulls"> Vanilla clearance</label><a id="stills">')
  .replace('Offline process study.', 'Grey arrows mark the original snap. Cyan arrows mark the additions. Gold outlines trace measured vanilla placement bounds only where a stock class exists. The SDK mesh placeholders cannot show the native art.'):page);
if(links)require('./link-review.cjs').adapt(out);
console.log(list.length+' inspection packages, '+list.filter(r=>r.moving).length+' with motion.');
