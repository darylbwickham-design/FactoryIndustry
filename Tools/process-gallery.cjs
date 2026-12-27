'use strict';
// Self-contained, file:// friendly index. Each row links to the real pair
// of editor buffer dumps. No CDN, web server, install or game needed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const home=path.resolve(__dirname,'../.qa/early');
const get=n=>JSON.parse(fs.readFileSync(path.join(home,n+'.json'),'utf8'));
const names=new Map([...fs.readFileSync(path.join(__dirname,'../Source/FactoryIndustry/Private/IndustryEquipmentValues.inl'),'utf8')
    .matchAll(/\{TEXT\("(\w+)"\),\s*TEXT\("([^"]+)"\)/g)].map(x=>x.slice(1)));
const plans=require('./grid_layout.json').plans;
const src=get('index'), ids=new Set(src.map(r=>r.id));
const live=get('preview/catalogue').filter(p=>ids.has(p.id));
const last=get('before/catalogue').filter(p=>ids.has(p.id));
assert.equal(live.length,80);
assert.deepEqual(live.map(p=>p.id),last.map(p=>p.id));
const results=get('editor-comparison'),transitions=get('continuity').report;
assert.equal(results.length,src.length);
const materials=get('import');
for(const part of src){
   assert(materials.some(p=>p.name===part.name&&p.source===part.sha256));
   assert(results.some(p=>p.name===part.name&&p.actual===part.triangles&&p.delta<.01));
}
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function file(t){
   const min=/^(newCompare-|newfleet|newfinal|oldfinish)/.test(t)?66500:300;
   assert(fs.statSync(path.join(home,t)).size>min,t);
   return t;
}
const compare={
 heat:'Steel converter, continuous caster and clinker cooler',
 workshop:'Machining Center, Rolling Mill and Workshop Bench',
 casting:'Furnace pour, cooling and ejection',
 mill:'Uncoiling, stamping and transfer',
 ports:'Mixer pipework and belt housings',
 process:'Rake, concrete spreader and irrigation',
 alloy:'Alloy furnace cycle',
 forming:'Forging, turning and winding',
 handling:'Fibre, glass and rubber handling',
 feed:'Bulk charging and feed paths',
 extraction:'Double circuit and process vessels',
 saw:'Saw feed, cut and separation'
};
const detail={Hearth:'Furnace',DPTimberSplitter:'Timber saw',Mixer:'Mixer',Toolbench:'Machining Center',Rollstand:'Rolling Mill',DPClinkerCooler:'Clinker cooler',Alloypot:'Alloy furnace',Accelerator:'Pulse'};
const pairs=Object.entries(compare).map(([id,title])=>{
   const image=file('newCompare-'+id+'.png');
   return '<a href="'+image+'"><img loading="lazy" width="1320" height="1305" alt="" src="'+image+'"><b>'+esc(title)+'</b></a>';
});
const rows=[];
for(const [j,unit] of live.entries()){
    const {id}=unit,n=names.get(id);
    assert(n&&unit.draft===false&&last[j].draft===false,id);
    const assigned=src.filter(r=>r.id===id).map(r=>r.name);
    const sockets=plans.find(p=>p.id===id).slots;
    const jumps=transitions.filter(t=>t.part.startsWith('Drive_'+id+'_'));
    const group=4*Math.floor(j/4);
    const still=(folder,n)=>file(folder+'/'+id+'-'+n+'.png');
    const check=unit.check;
    file('preview/'+id+'.js');file('before/'+id+'.js');
    const full='<a class="button" href="preview/index.html?compare&amp;focus#'+id+'">Compare in 3D</a>';
    const pair=file('newCompare-set'+group+'.png');
    const sequence=detail[id]?'<a href="'+file('newfinal'+id+'.png')+'">12 frames</a>':'';
    rows.push('<article id="'+id+'"><div class="bar"><h3><span>'+String(j+1).padStart(2,'0')+'</span> '+esc(n)+'</h3>'+full+'</div>'+
       '<div class="suffix">'+id+' &nbsp; / &nbsp; '+sockets.filter(x=>!x.fluid).length+' belts &nbsp; · &nbsp; '+sockets.filter(x=>x.fluid).length+' pipes</div>'+
       '<a href="'+pair+'" style="display:block;aspect-ratio:1320/326;overflow:hidden;margin:0 -18px 14px"><img width="1320" height="1305" loading="lazy" style="transform:translateY(-'+(j%4)*32600/1305+'%)" src="'+pair+'" alt="'+esc(n)+' before and after"></a>'+
       '<div class="links"><a href="'+file('oldfinish'+group+'.png')+'">Before</a><a href="'+file('newfleet'+group+'.png')+'">Revised</a>'+sequence+
       '<a href="'+still('preview','front')+'">Front</a><a href="'+still('preview','rear')+'">Rear</a></div>'+
       '<p>'+esc(check)+'</p><details><summary>'+assigned.length+' edited meshes'+(jumps.length?' · '+jumps.length+' loop changes to inspect':'')+'</summary>'+
       '<code>'+assigned.join('<br>')+'</code>'+(jumps.length?'<p>Check these handoffs at the end of a batch. The position or scale changes on the first frame of the next cycle.</p><code>'+jumps.map(t=>t.part+' &nbsp; '+t.step.toFixed(1)+' cm · '+(100*Math.max(...t.scale)).toFixed(1)+'%').join('<br>')+'</code>':'')+'</details></article>');
}
const docs='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Factory Industry | Process inspection</title>'+
'<style>*{box-sizing:border-box}body{margin:0 auto;max-width:1520px;padding:28px 4% 70px;background:#10171d;color:#e5eef4;font:16px/1.5 system-ui}h1{font-size:clamp(32px,4vw,54px);letter-spacing:-.045em;margin:8px 0}h2{margin:32px 0 16px}h3{font-size:20px;margin:0;line-height:1.3}p{color:#c0cdd6;max-width:88ch}span,summary,a{color:#ffc06b}a{text-underline-offset:4px}b{display:block;padding:10px 12px}summary{cursor:pointer}.shots,.list{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr))}.shots a,article{background:#19242c;border:1px solid #36434e;overflow:hidden;border-radius:6px}.shots a{text-decoration:none}img{display:block;width:100%;height:auto}.bar,.links{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.bar{justify-content:space-between}article{padding:18px;scroll-margin-top:104px}article:target{border-color:#ffa630}a:hover{color:white}.suffix,code{display:block;color:#99adbb;font-size:14px;margin:9px 0 15px;overflow-wrap:anywhere}.button,input{background:#f5ac4e;color:#18232b;font-weight:650;border-radius:5px;text-decoration:none;padding:7px 12px}.button:hover{color:black;background:#ffe0af}input{width:min(580px,100%);background:#253743;color:#ebf1f3;font:inherit;border:1px solid #586c79}input::placeholder{color:#acc0cb}nav{position:sticky;top:0;z-index:2;background:#10171df5;padding:12px 0;margin:22px 0;display:flex;flex-wrap:wrap;align-items:center;gap:20px;border-bottom:1px solid #43505a}</style>'+
'<span>FACTORY INDUSTRY &nbsp; / &nbsp; OFFLINE REVIEW</span><h1>80 production machines</h1>'+
'<p>Compare the previous Industry meshes with the revised editor assets. Both sides share the camera, recipe filter and cycle time. Drag to orbit, Shift-drag to pan and scroll to zoom. Use Play or scrub across the end of a batch.</p>'+
'<p>Lighting and heat are approximations. These views do not show in-game shaders or vanilla models. Each machine has an inspection prompt. Before and Revised open four-machine sheets with three views per row.</p>'+
'<div class="links"><a href="preview/index.html?compare&amp;focus#Toolbench">Machining Center</a><a href="preview/index.html?compare&amp;focus#Hearth">Smelting Furnace</a><a href="preview/index.html?compare&amp;focus#DPTimberSplitter">Timber saw</a><a href="newCompare-feed.png">Belt cutaways</a></div>'+
'<details style="margin-top:18px"><summary style="font-size:19px;padding:8px 0">12 process comparisons and cutaways</summary><div class="shots">'+pairs.join('')+'</div></details>'+
'<nav id="machines"><input type="search" aria-label="Find a machine" placeholder="Search by machine or process"><span id="count">80 machines</span><a href="#">Top</a></nav>'+
'<div class="list">'+rows.join('')+'</div>'+
'<script>const q=document.querySelector("input"),list=[...document.querySelectorAll("article")];q.oninput=()=>{let n=0;for(const el of list){el.hidden=!el.textContent.toLowerCase().includes(q.value.toLowerCase().trim());n+=!el.hidden}document.querySelector("#count").textContent=n+" of 80"};</script></html>';
fs.writeFileSync(path.join(home,'index.html'),docs);
console.log('80 paired assemblies and '+pairs.length+' close comparisons');

