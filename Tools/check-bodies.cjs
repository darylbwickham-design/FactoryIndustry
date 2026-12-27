'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const volumes=read('Source/FactoryIndustry/Private/WorksVolumes.inl');
const qa='.qa/early/';
const release=JSON.parse(read(qa+'index.json'));
const failed=[];
for(const {id,name} of release.filter(x=>!/^SM_(FI_Service|Drive|Feed|Goods)/.test(x.name))){
 const segment=volumes.split('if(FCString::Strcmp(Key,TEXT("'+id+'"))==0){')[1];
 if(!segment){console.log(id,'no stepped envelope');continue}
 const bb=[...segment.split('return;')[0].matchAll(/Add\(([^)]+)\)/g)].map(x=>x[1].split(',').map(Number));
 const f='.qa/foundry/Raw/'+name+'.json',base=fs.existsSync(path.join(root,f))?JSON.parse(read(f)):require('./body-stock.cjs').load(name);
 const allowed=p=>bb.some(b=>p.every((t,j)=>t>=b[j]&&t<=b[j+3]));
 function outside({v,tri},old){
    const issues=new Map();
    function check(p){if(!allowed(p)&&!old?.has(p.join()))issues.set(p.join(),p)}
    for(const p of v)check(p);
    for(const [a,b,c] of tri)check(v[a].map((q,i)=>(q+v[b][i]+v[c][i])/3));
    return issues;
 }
 const old=outside(base),fresh=outside(JSON.parse(read(qa+'Raw/'+name+'.json')),old);
 if(fresh.size){
    const points=[...fresh.values()];
    console.log(id,fresh.size,'new',Array.from({length:6},(_,i)=>Math.round(points.reduce((r,p)=>i<3?Math.min(r,p[i]):Math.max(r,p[i-3]),i<3?Infinity:-Infinity))).join(),bb.slice(1).map(b=>b.join()).join(' '));
    failed.push({id,bb,points});
 }
}
fs.writeFileSync(path.join(root,qa,'body-clearance.json'),JSON.stringify(failed));
assert.equal(failed.length,0);
console.log('No new static body excursions at vertices or triangle centroids.');

