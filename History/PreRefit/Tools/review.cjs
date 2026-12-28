'use strict';
// Static, offline index. Input source and evidence limitations stay visible.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),scratch=path.join(root,'.qa');
const data=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const inspections=data('Developer/machine-checks.json');
const motion=data('.qa/motion-audit.json');
const foundry=data('.qa/foundry/index.json');
const jobs=data('.qa/native-jobs.json');
const matrix=data('../../QA/factory-building-mappings-corrected.json');
const links=new Map(matrix.filter(r=>r.machine_id).map(r=>[r.machine_id,r]));
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const body=(id,prefix,first,last,kind,stats,check)=>'<article><header><h2>'+html(id)+'</h2><span>'+html(kind)+'</span></header><div class="views">'+[first,last].map((side,i)=>{
    const file=prefix+side+'.png';
    if(!fs.existsSync(path.resolve(scratch,file)))throw Error(file);
    return '<a href="'+file+'"><img loading="lazy" src="'+file+'" alt="'+html(id)+(i?' rear':' front')+'"></a>';
}).join('')+'</div><p class="stats">'+html(stats)+'</p><p>'+html(check)+'</p></article>';
const current=data('.qa/inspection/catalogue.json').map(r=>body(r.id,'inspection/'+r.id,'-front','-rear','Loaded LOD0',
    r.total.toLocaleString('en-US')+' triangles · '+r.count+' components',r.check||'Review supports, clearance and finish in game.')
    .replace('</article>','<p><a href="inspection/index.html#'+r.id+'">Open 3D inspection</a></p></article>'));
const newViews=foundry.filter(r=>!r.drive&&foundry.some(d=>d.key===r.key+'_Drive')).map(r=>{
    const row=matrix.find(v=>v.vanilla_id==='Desc_'+r.key.slice(3)+'_C');
    const d=foundry.find(i=>i.key===r.key+'_Drive');
    return body(row.vanilla_name,'foundry/'+r.key,'-front','-rear','Generated LOD0',
        (r.triangles+d.triangles).toLocaleString('en-US')+' triangles · drive pivot '+d.drive.origin.join(', ')+' cm',
        'Check native connections, moving assembly, effects, clearance and finish in game.');
});
const legacy=motion.filter(r=>inspections[r.id]).map(r=>{
    const [comparator,check]=inspections[r.id],role=links.get(r.id);
    const n=role?jobs.filter(j=>j.native===role.vanilla_id.replace('Desc_', 'Build_')).length:0;
    return body(r.id,'../../../IndustryGrid/ModelQA/'+r.id,'-assembled','-rear','Archived baseline',
        r.tracks.length+' tracks · '+r.samples.toLocaleString('en-US')+' samples · compare with '+comparator+
        (n?' · '+n+' stock jobs':''),check);
});
const parts=foundry.filter(r=>r.key.startsWith('Drive_')).map(r=>body(r.key,'foundry/'+r.key,
    '-front','-rear','Generated part',r.triangles+' triangles','Check the assembled mechanism through a full cycle.'));
const result='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Industry inspection register</title><style>body{margin:3vw auto;max-width:1580px;padding:0 3vw;background:#11181c;color:#edf2f1;font:16px/1.5 system-ui}h1,h2{letter-spacing:-.03em;line-height:1.18}h1{font-size:40px}h2{font-size:21px;overflow-wrap:anywhere}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,550px),1fr));gap:1.3rem}article{border-top:3px solid #edab4f;background:#1d292e;padding:0 1rem .8rem}header,.views{display:flex;align-items:center;justify-content:space-between;gap:.6rem}img{width:100%;height:auto}a{color:#7ed6d0}span,.stats{font-size:14px;color:#91d8d5}span{white-space:nowrap}p{max-width:90ch}nav{position:sticky;top:0;background:#11181cf5;padding:1rem 0}section{scroll-margin-top:5rem}</style>'+
    '<h1>Factory Industry inspection register</h1><p>Front and rear views open at their source resolution. Each view is framed independently. Archived images predate this pass. Current stills use loaded mesh buffers and offline lighting. Stock entries show the intended 11 lane subsets and covers. Native entries show the ten power and extraction designs. Click Open 3D inspection to orbit and scrub motion. None of these images establishes same-scale vanilla parity or gameplay acceptance.</p>'+
    '<nav><a href="#current">Current meshes</a> &nbsp; <a href="#new">New assemblies</a> &nbsp; <a href="#parts">Reworked parts</a> &nbsp; <a href="#grid">Archived grid</a></nav>'+
    [['current','Current assemblies',current],['new','New assemblies',newViews],['parts','Reworked parts',parts],['grid','Archived grid',legacy]].map(([id,title,group])=>
        '<section id="'+id+'"><h2>'+title+' · '+group.length+'</h2><main>'+group.join('')+'</main></section>').join('')+'</html>';
fs.writeFileSync(path.join(scratch,'review.html'),result);
console.log(current.length+' current assemblies, '+newViews.length+' new assemblies, '+parts.length+' refitted components, '+legacy.length+' archived pairs.');
