'use strict';
const fs=require('node:fs'),path=require('node:path');
const {qa:walk,plans,landing}=require('./catwalk-space.cjs');
const frame=process.argv.includes('--frame'),qa=frame?path.resolve(walk,'../frame'):walk;
const rows=require('../.qa/walk/index.json');
const equipment=fs.readFileSync(path.resolve(__dirname,'../Source/FactoryIndustry/Private/IndustryEquipmentValues.inl'),'utf8');
const titles=Object.fromEntries([...equipment.matchAll(/\{TEXT\("(\w+)"\), TEXT\("([^"]+)"\)/g)].map(([,id,name])=>[id,name]));
const highlights=['Mixer','Fractionator','DPClinkerCooler','DPBlastFurnace'];
const rank=p=>highlights.includes(p.id)?highlights.indexOf(p.id):rows.some(r=>r.id===p.id)?4:5;
const blocks=plans.slice().sort((a,b)=>rank(a)-rank(b)).map(p=>{
 const id=p.id,row=rows.find(w=>w.id===id),w=row?.routes[0];
 const title=titles[id]||id.replace(/^DP/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
 const kind=!row?landing(p)?frame?'Renewed front deck':'Existing deck':'Unchanged':w.join?'Through route':w.straight?'Inspection bay':w.vessel?'Curved return':'Side return';
 const entry=!row?frame&&landing(p)?'renewed':'kept':row.ladders.length?'climb':'network';
 const href='preview/index.html?'+(frame?'':'plan&')+'compare#'+id;
 const detail=row?row.docks.length+' new snap'+(row.docks.length===1?'':'s')+' at '+w.h/100+' m · '+(row.ladders.length?row.ladders.length+' added ladder'+(row.ladders.length>1?'s':''):'external walkway access'):landing(p)?'Shallow strip above the ports':'No original gallery';
 const face=w?.t<0?'front':'rear';
 const views=frame?'<a href="preview/compare.html#'+id+'">Six views</a> · <a href="preview/compare.html#cycle-'+id+'">Cycle</a> · <a href="preview/compare.html#detail-'+id+'">Tooling</a> · <a href="preview/index.html?plan&compare#'+id+'">Snaps</a>':'';
 return '<article data-type="'+entry+'"><a href="'+href+'"><img loading="lazy" alt="" src="preview/'+id+'-'+face+'.png"><h2>'+title+'</h2></a><span>'+kind+'</span><p>'+detail+'</p>'+views+'</article>';
});
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Factory Industry · Catwalks</title>
<style>
body{max-width:1560px;margin:auto;padding:3vw;background:#12191f;color:#edf1f4;font:16px/1.5 system-ui}strong{color:#60d9df}
h1{font-size:clamp(28px,4vw,54px);margin:0;letter-spacing:-.04em}p{color:#bdcbd5;max-width:85ch}a{color:inherit;text-decoration:none}a:hover{color:#ffb847}
nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:1em 0}input,select{font:inherit;background:#26343e;color:#edf1f4;border:1px solid #47606e;border-radius:5px;padding:8px 12px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(298px,100%),1fr));gap:16px}
article{background:#1d2730;border-radius:8px;padding:0 16px 15px}img{width:100%;aspect-ratio:1}
h2{font-size:19px;margin:0 0 5px}span{color:#ffbb5a;font-size:14px}article p{font-size:14px;margin:.25em 0}</style>
<h1>Factory Industry · Catwalks</h1>
<p>73 extended buildings · 198 new snaps · 53 added ladders</p>
<p>Select a machine to compare it from above. <strong>Cyan arrows</strong> show new connections. Grey arrows mark the existing front dock. Rotate the view to check where each landing sits. These are offline views of editor-loaded meshes. Live placement and climbing are untested.</p>
<nav><input id="q" type="search" placeholder="Find a machine" aria-label="Find a machine"><select id="mode" aria-label="Access"><option value="">All 80 machines</option><option value="climb">Added ladders</option><option value="network">External walkway access</option><option value="kept">Unchanged</option></select><output></output></nav>
<main>${blocks.join('')}</main>
<script>
const q=document.querySelector('#q'),mode=document.querySelector('#mode'),cards=[...document.querySelectorAll('article')];
function filter(){
 let visible=0;
 for(const card of cards){
 const terms=card.querySelector('a').hash+' '+card.querySelector('h2').textContent+(card.querySelector('a').hash==='#DPTimberSplitter'?' sawmill':'');
   card.hidden=(mode.value&&mode.value!==card.dataset.type)||!terms.toLowerCase().replaceAll(' ','').includes(q.value.toLowerCase().replaceAll(' ',''));
   if(!card.hidden)visible++;
 }
 document.querySelector('output').value=visible+' machines';
}
q.oninput=mode.onchange=filter;filter();
</script></html>`;
fs.writeFileSync(path.join(qa,'index.html'),frame?page
 .replace('<option value="kept">','<option value="renewed">Renewed front only</option><option value="kept">')
 .replace('73 extended buildings','75 front decks rebuilt · 73 extended buildings')
 .replace('compare it from above','compare whole assemblies. Use Overhead to see the dock locations'):page);
