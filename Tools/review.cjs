'use strict';
// Rebuild the local comparison directly from the two retained LOD0 dumps.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),scratch=path.join(root,'.qa');
const data=p=>JSON.parse(fs.readFileSync(path.join(scratch,p),'utf8'));
const old=new Map(data('before-ultra/inspection/catalogue.json').map(i=>[i.id,i]));
const current=data('inspection/catalogue.json'),jobs=data('process-map.json');
const matrix=data('../../../QA/factory-building-mappings-corrected.json');
const checks=data('../Developer/machine-checks.json');
const process=Object.fromEntries(matrix.filter(r=>r.machine_id).map(r=>['Stock.'+r.vanilla_id.slice(5,-2),r.machine_id]));
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
assert.equal(current.length,108);
assert.equal(old.size,109);
const decks=data('deck-check.json'),pose=data('sweep-check.json').units,jobSweeps=data('stock-cycles.json');
const utility=data('foundry/volume-sweep.json');
const record=[];
const group=current.map(({id,total,check,count,moving,draft})=>{
    assert(!draft&&old.has(id),id);
    const base=process[id]||id;
    const compare=checks[base]?.[0]||base.replace('Native.','');
    const detail=check||checks[base]?.[1]||'Verify the service path, drive, connection, support and usable clearance.';
    const paths=[];
    const cells=['before-ultra/inspection','inspection'].map((folder,i)=>{
        const images=['front','rear'].map(side=>{
            const file=folder+'/'+id+'-'+side+'.png';
            assert(fs.existsSync(path.join(scratch,file)),file);
            paths.push(file);
            return '<a href="'+file+'"><img loading="lazy" alt="'+html(id+' '+side)+'" src="'+file+'"></a>';
        });
        return '<div class="pair"><strong>'+(i?'Current':'Before')+'</strong>'+images.join('')+'</div>';
    });
    const operations=jobs.map.filter(a=>a.id===base).length;
    assert(checks[base],id+' lacks a dedicated inspection target');
    const viewer='inspection/index.html#'+id;
    const route=decks.find(row=>row.id===base);
    const movement=pose.find(r=>r.id===id);
    const stock=jobSweeps.filter(r=>r.id===id);
    const volume=utility.filter(r=>r.part==='FI_'+id.slice(7)||r.part==='FI_'+id.slice(7)+'_Drive');
    const measurements={samples:movement.samples,parts:movement.candidates,
        dockSamples:route?.points||0,stockSamples:stock.reduce((n,x)=>n+x.checks,0),utilitySamples:volume.reduce((n,x)=>n+x.samples,0)};
    const fields=['Motion · '+measurements.samples.toLocaleString('en-US')+' samples over '+measurements.parts+' tracks'];
    if(route)fields.push('Access · '+route.points.toLocaleString('en-US')+' tested points');
    if(stock.length)fields.push('Stock · '+stock.length+' jobs and '+measurements.stockSamples.toLocaleString('en-US')+' additional checks');
    if(volume.length)fields.push('Clearance · '+measurements.utilitySamples.toLocaleString('en-US')+' tested points');
    const evidence=fields.map(f=>'<li>'+html(f)+'</li>').join('');
    const selections=stock.length?'<details><summary>Tested stock recipes</summary><ul>'+stock.map(r=>'<li>'+html(r.job.replace(/^Recipe_|_C$/g,''))+' · '+r.visible.length+' selected tracks</li>').join('')+'</ul></details>':'';
    record.push({id,baseline:old.get(id).total,triangles:total,count,moving,operations,compare,detail,paths,viewer,measurements,
        source:'private editor LOD0',acceptance:'pending visual and gameplay review'});
    return '<article id="'+id+'"><div><h2>'+html(id)+'</h2><a class="cta" href="'+viewer+'">Orbit and compare'+(moving?' · play cycle':'')+' ↗</a></div>'+
        '<p>'+html(detail)+'</p><div class="grid">'+cells.join('')+'</div>'+
        '<div class="checks"><ul>'+evidence+'</ul>'+selections+'</div><small>'+html([total.toLocaleString('en-US')+' triangles',count+' components',operations?operations+' stock jobs':'','Compare with '+compare].filter(Boolean).join(' · '))+'</small></article>';
});
const result='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Industry inspection register</title><style>body{margin:3vw auto;max-width:1540px;padding:0 3vw;background:#151e23;color:#edf2f1;font:16px/1.5 system-ui}h1,h2{letter-spacing:-.03em;line-height:1.1}h1{font-size:2.4em}p{max-width:80ch;color:#c6d3d8}a{color:#ffb660}nav{position:sticky;top:0;padding:12px 0;background:#151e23;z-index:1}select{padding:7px;background:#27343b;color:white}article{scroll-margin-top:62px;border-top:1px solid #526269;padding:14px 0 32px}article>div:first-child{display:flex;justify-content:space-between;align-items:center}article img{width:100%}.grid,.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pair{padding:12px;background:#202b30}.pair strong{grid-column:1/3;color:#f3c378}small{color:#bfcbd3}.checks{font-size:.91em;color:#bbd5db;display:flex;gap:2em;align-items:baseline;flex-wrap:wrap}.checks ul{padding-left:1.2em}.checks details{max-width:100%}.checks details ul{max-height:11em;overflow:auto}.checks summary{color:#ffb660;cursor:pointer}@media(max-width:760px){.grid{display:block}}</style>'+
    '<h1>Industry · 108 configurations</h1><p>Front and rear views of the modular meshes loaded by Unreal. These thumbnails fit each assembly separately. Open the viewer for a synchronized side-by-side comparison. The notes under each title are inspection targets. Counts below the images measure offline coverage. Visual and gameplay approval remains open. The controls use normalized production time and approximate shading. Native actor names identify the requested comparison. The modular previews do not show the original game art.</p>'+
    '<nav><select aria-label="Find assembly" onchange="if(this.value)location.hash=this.value"><option value="">Jump to assembly</option>'+
    record.map(r=>'<option>'+html(r.id)+'</option>').join('')+'</select> &nbsp; <a href="inspection/index.html">Cycle viewer</a></nav>'+group.join('')+'</html>';
fs.writeFileSync(path.join(scratch,'review.html'),result);
fs.writeFileSync(path.join(root,'Developer/inspection-register.json'),JSON.stringify(record,null,2)+'\n');
console.log(record.length+' current assemblies and '+record.length*4+' comparison frames.');
