'use strict';
// Offline paired view. The green line follows actual visited cells on the
// reloaded metal. The 3D pair can also be inspected with the line hidden.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {plans,work,before,root}=require('./link-space.cjs');
const {ladderStations}=require('./link-plan.cjs');
const profiles=require('../.qa/walk/index.json');
const titleText=fs.readFileSync(path.resolve(__dirname,'../Source/FactoryIndustry/Private/IndustryEquipmentValues.inl'),'utf8');
const titles=Object.fromEntries([...titleText.matchAll(/\{TEXT\("(\w+)"\), TEXT\("([^"]+)"\)/g)].map(m=>[m[1],m[2]]));
const reasons={
 Shaker:'The vibrating screen and its bearings occupy the service side at crossing height.',
 Kiln:'The drum drive and end frame close off the return beside the rotating shell.',
 Gantry:'A crossing would pass through the gantry supports or the moving carriage.',
 Cleanbench:'The tool enclosure runs to the outer frame over the port bank.',
 Ropeway:'The side clearance narrows between the sheave housing and the edge. The tower braces interrupt the inside path.',
 DPMechanicalAssembler:'The flat strip under the moving bridge lies in the working area of the assembly line.',
 DPTimberSplitter:'The saw feed guard leaves only a narrow strip above the inlet. No clear path with room for both edge rails was found.',
 DPSettlingTank:'The clarifier piping pinches the crossing near the second connection.',
 DPCokeOvenBattery:'The oven end frame and discharge equipment occupy the side of the battery.',
 DPGasScrubber:'The scrubber branch passes through the space between the pipe housing and the vessel.',
 DPRecoveryBoiler:'The side header crosses the route at the pipe bank. The outer strip is too narrow for a guarded walk.',
 DPForgingHammer:'Only the original front gallery fits clear of the hammer and port bank.',
 DPTunnelKiln:'Only the front gallery fits within the tunnel and connection clearances.'
};
const notes={
 Mixer:'The outlet side links the front platform to the lower rear landing. The clipped corner and low curb fit under the existing clearance limit.',
 DPClinkerCooler:'The stairs rise over the feed end. The high span clears the grate entry and leaves the fan intakes open.',
 Fractionator:'The rear deck wraps the power terminal. A stepped return over the outlet bank joins it to the vessel gallery.',
 DPGlassFurnace:'A side opening behind the first belt reaches the long gallery without crossing the belt housing.',
 MineHead:'Two turns carry the deck above the feed and inboard of the mast.',
 DPCoolingTower:'The connection is at the foot of the tower. The natural-draft throat stays open.'
};
function records(){
 const checked=JSON.parse(fs.readFileSync(path.join(work,process.argv.includes('--draft')?'test.json':'checked.json')));
 assert.equal(checked.length,80);
 return plans.map(p=>{
    const id=p.id,result=checked.find(t=>t.id===id),row=profiles.find(r=>r.id===id);
    const link=row?.link,connected=!!link;
    assert(result&&!!result.connected===connected&&!(result.bounds||result.overlap),id);
    const type=connected?'joined':row?'split':result.exception==='Single gallery'?'single':'none';
    const reason=notes[id]||reasons[id]||(!connected?'No existing pair of decks on this machine.':
       link.side?'A side opening links the front gallery directly to the existing return.':
       link.peak>400?'A stepped crossing rises over the '+(link.s<0?'inlet':'outlet')+' side.':
       'The '+(link.s<0?'inlet':'outlet')+' side connects the original front landing and the rear platform.');
    const path=result.route||[];
    const turn=path.filter((v,i)=>i===0||i===path.length-1||v.some((a,j)=>path[i-1][j]+path[i+1][j]!==2*a));
    return {id,title:titles[id],type,reason,docks:(row?.docks.length||0)+(type!=='none'?1:0),
        change:!!ladderStations[id],level:link?.h,high:link?.peak,grade:link?.grade,
        ladder:!!row?.ladders.length,edge:link?.flush,route:turn};
 });
}
function adapt(out){
 const routes=Object.fromEntries(records().filter(r=>r.type==='joined').map(r=>[r.id,r.route]));
 const f=path.join(out,'index.html');
 let src=fs.readFileSync(f,'utf8').replaceAll('../../early/preview/','../before/')
   .replace('Catwalk review</b>','Connected catwalks</b>').replace('Before catwalks','Before joining')
   .replace('if(!old&&(left||el(\'before\').checked))continue;','')
   .replace(' Snap points</label>',' Snap points</label><label><input type="checkbox" id="trace"> Walking route</label>')
   .replace(/<p>Grey arrows.*?<\/p>/,'<p>Grey and cyan arrows indicate the original dock and the additional snaps. Both versions have the same snap positions. Walking route traces one offline clearance check on the revised model. It ignores visual occlusion. Inspect the steps from the side with the line hidden. The two models use the same camera and cycle. Gameplay traversal remains untested.</p>')
   .replace('function paintSnaps(', 'const routes='+JSON.stringify(routes)+';\nfunction paintSnaps(')
   .replace("if(!el('showPins').checked&&!el('nativeHulls').checked)return;",`
    const line=routes[currentId];
    el('trace').disabled=!line||el('before').checked;
    if(line&&el('trace').checked&&!el('before').checked){
      const x0=w-width;
      g.save();g.beginPath();g.rect(x0,0,width,h);g.clip();
      g.lineWidth=7;g.lineJoin='round';g.lineCap='round';
      g.strokeStyle='#071721';g.beginPath();
      for(const [x,y,z] of line){
        const i=x-centre[0],j=y-centre[1],l=z+3-centre[2];
        g.lineTo(x0+(1+pan[0])*width/2+(-b*i+a*j)*k/2,(1-pan[1])*h/2+(a*d*i+b*d*j-c*l)*k/2);
      }
      g.stroke();g.lineWidth=3.5;g.strokeStyle='#93ffc9';g.stroke();g.restore();
    }
    if(!el('showPins').checked&&!el('nativeHulls').checked)return;`)
   .replace("el('showPins').onchange=()=>draw();",`el('trace').onchange=()=>draw();
    el('trace').checked=new URLSearchParams(location.search).has('route');
    el('showPins').onchange=()=>draw();`);
 assert(src.includes('const routes=')&&src.includes('Walking route')&&src.includes('el(\'trace\').onchange'));
 fs.writeFileSync(f,src);
 for(const file of fs.readdirSync(path.join(root,'frame/preview')).filter(f=>f.endsWith('.png'))){
    if(!fs.existsSync(path.join(before,file)))fs.copyFileSync(path.join(root,'frame/preview',file),path.join(before,file));
 }
}
function gallery(){
 const rows=records();
 const order=['Mixer','Fractionator','DPClinkerCooler','DPGlassFurnace','MineHead','Still'];
 const rank=r=>order.includes(r.id)?order.indexOf(r.id):({joined:10,split:20,single:25,none:30})[r.type];
 rows.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title));
 const counts={};for(const r of rows)counts[r.type]=(counts[r.type]||0)+1;
 const tags={joined:'Connected',split:'Separate',single:'Front deck only',none:'No deck pair'};
 const filters=Object.entries(tags).map(([k,t])=>'<option value="'+k+'">'+t+' · '+counts[k]+'</option>').join('');
 const cards=rows.map(r=>{
   const {type,title,id,reason,docks,change,level,high,edge,grade}=r;
   const url='preview/index.html?plan&compare#'+id;
   const extra=(type==='joined'?'4 m front · '+(high>400||grade<400?(high>400?high:grade)/100+' m crossing · ':'')+level/100+' m landing · ':'')+(docks?docks+' snap'+(docks===1?'':'s'):'No existing snap');
   const detail=type==='split'?(r.ladder?'The second deck has its own ladder.':'The second deck needs an external connection.'):
     type==='joined'?[grade<400?'A low curb fits the stepped clearance.':'',edge>0?'Some edges have flush markings only.':'',change?'The secondary ladder moved along the same edge.':''].filter(Boolean).join(' '):'';
   return '<article data-type="'+type+'" data-id="'+id+'"><a href="'+url+'"><img loading="lazy" alt="" src="preview/'+id+'-rear.png"><small>'+tags[type].toUpperCase()+'</small><h2>'+title+'</h2></a><p class="numbers">'+extra+'</p><p>'+reason+' '+detail+'</p><div><a href="'+url+'">Compare</a>'+(type==='joined'?' · <a href="preview/index.html?plan&route&compare#'+id+'">Trace route</a>':'')+' · <a href="preview/compare.html#'+id+'">Six views</a> · <a href="preview/compare.html#cycle-'+id+'">Cycle</a></div></article>';
 }).join('');
 const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Factory Industry | Service access</title>
 <style>*{box-sizing:border-box}body{margin:0 auto;max-width:1560px;padding:32px 3vw 12vh;background:#10171e;color:#edf2f6;font:16px/1.5 system-ui}h1{font-size:clamp(30px,4vw,52px);line-height:1.1;letter-spacing:-.04em;margin:12px 0}p{max-width:88ch;color:#c3d0dc}a{color:#8fe0fb;text-decoration:none}a:hover{text-decoration:underline}header,nav{display:flex;align-items:center;gap:1em;flex-wrap:wrap}nav{padding:15px 0;position:sticky;top:0;background:#10171ef7}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(306px,100%),1fr));gap:16px}article{padding:16px 18px 21px;background:#1b2731;border-top:3px solid #677786;display:flex;flex-direction:column}article[hidden]{display:none}article[data-type=joined]{border-color:#70d7b3}article[data-type=split]{border-color:#ffb24f}article div{margin-top:auto;font-size:14px}article p{font-size:15px;margin:2px 0 18px}.numbers{margin-bottom:8px;color:#e9c28b;font-size:14px}small{color:#9bb2c1;letter-spacing:.12em}img{width:100%;aspect-ratio:1.2;object-fit:contain;display:block}h2{font-size:21px;color:#fff;margin:2px 0 6px}input,select{font:inherit;background:#1c2b38;color:#fff;border:1px solid #587184;border-radius:6px;padding:7px 12px}</style>
 <small>FACTORY INDUSTRY / SERVICE ACCESS</small>
 <h1>${counts.joined} connected walkways</h1>
 <p>Inspect all ${rows.length} machines. Compare opens the previous split platforms on the left and the revised assembly on the right. Drag to orbit. Trace route shows a measured path from the original front dock to one extension snap. For connected layouts, the offline check tests all snap and ladder approaches. Live movement and snapping are untested.</p>
 <header><a href="preview/index.html?plan&compare#Mixer">Open Mixer</a><a href="preview/compare.html#decks">Overheads</a><a href="preview/compare.html#mixer">Mixer detail</a><a href="preview/compare.html#elbows">Other crossings</a><a href="preview/compare.html#split">Separate decks</a></header>
 <nav><input type="search" placeholder="Find a machine" aria-label="Machine name"><select aria-label="Layout"><option value="">All layouts</option>${filters}</select><output></output></nav><main>${cards}</main>
 <script>const input=document.querySelector('input'),mode=document.querySelector('select');function filter(){let count=0;for(const item of document.querySelectorAll('article')){let key=item.dataset.id+' '+item.querySelector('h2').textContent+(item.dataset.id==='DPTimberSplitter'?' sawmill':'');item.hidden=!!mode.value&&mode.value!==item.dataset.type||!key.toLowerCase().replaceAll(' ','').includes(input.value.toLowerCase().replaceAll(' ',''));if(!item.hidden)count++}document.querySelector('output').value=count+' machines'}input.oninput=mode.onchange=filter;filter();</script></html>`;
 const missing=[...page.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1].split(/[?#]/)[0]).filter(f=>!fs.existsSync(path.join(work,f)));
 assert(!missing.length,missing.join());
 fs.writeFileSync(path.join(work,'index.html'),page);
 const report=rows.map(({route,...metadata})=>metadata);
 fs.writeFileSync(path.resolve(__dirname,'../Developer/catwalk-routes.json'),JSON.stringify(report,null,2)+'\n');
 console.log(counts);
}
module.exports={adapt,records};
if(require.main===module)gallery();
