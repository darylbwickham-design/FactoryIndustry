const fs=require('fs'),path=require('path');
const get=f=>fs.readFileSync(f,'utf8'),save=(file,data)=>fs.writeFileSync(path.join(__dirname,file),data);
const data=get('.qa/early/preview/Rollstand.js');
const model=JSON.parse(data.slice(8,data.lastIndexOf(')')));
let source=get('Source/FactoryIndustry/Private/WorksMotion.inl');
const filters={};for(const v of source.split(/\r?\n/)){
 const m=v.match(/Drive_Rollstand_(\d+).*TEXT\("([^"]*)"\)/);if(m)filters[m[1]]=m[2].split('|').filter(Boolean);
}
function routes(fn){
 const coil=[...new Set([...fn(35),'HWMakeSheet','HWMakeDPMI03'])];
 const cut=fn(34).filter(x=>!coil.includes(x));
 const stamp=[...new Set([...cut,...fn(36)])];
 return {12:stamp,33:stamp,34:cut,35:coil,67:coil,73:coil};
}
const delta=routes(i=>filters[i]);
save('job-filters.json',JSON.stringify(Object.fromEntries(Object.entries(delta).map(([i,a])=>['Drive_Rollstand_'+i,'|'+a.join('|')+'|'])),null,2));
const track=i=>model.group.find(p=>p.name==='Drive_Rollstand_'+i).track;
const playback=routes(i=>track(i).jobs.filter(n=>n!=='FactoryIndustry.Motion.Rollstand.Roll'));
for(const [id,names] of Object.entries(playback))track(id).jobs=names;
model.jobs=['HWMakeSheet','Recipe_IronPlate_C','HWMakeDPMI03','HWMakeSkelp','HWMakeChannel','HWMakeTube','HWMakeGauze','HWMakeFlywheel','HWMakeDPMI04','HWMakeDPMI12'];
model.check='Candidate tooling filters applied locally. Select Recipe_IronPlate_C for cut plate.';
save('Rollstand.js','inspect('+JSON.stringify(model)+');');
let html=get('.qa/inspection/index.html').replace(/const catalogue=\[.*?\],finish=/,'const catalogue=[{"id":"Rollstand"}],finish=').replace("location.hash.slice(1):'Hearth'","location.hash.slice(1):'Rollstand'").replaceAll('yaw=-2.605','yaw=-1.32');
if(!html.includes(',finish='))console.log('verify atlas');
save('index.html',html);
for(let p of ['front','rear'])save('Rollstand-'+p+'.png',fs.readFileSync('.qa/early/preview/Rollstand-'+p+'.png'));
console.log(html.length,html.includes('id="dual"'),html.includes("location.hash.slice(1):'Rollstand'"));

