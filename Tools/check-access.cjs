'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,process.argv.includes('--pilot')?'.qa/pilot':'.qa/foundry');
const volumes=fs.readFileSync(path.join(root,'Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
let bad=0,count=0;
for(const {key} of JSON.parse(fs.readFileSync(path.join(out,'index.json')))){
    if(!key.startsWith('FI_Service_'))continue;
    const id=key.slice(11);
    const blocks=[...volumes.split('if(FCString::Strcmp(Key,TEXT("'+id+'"))==0){')[1].split('return;')[0].matchAll(/Add\(([^)]+)\)/g)].map(x=>x[1].split(',').map(Number));
    const current=path.join(root,'.qa/early/Raw/SM_'+key+'.json');
    const {v,tri}=JSON.parse(fs.readFileSync(process.argv.includes('--early')&&fs.existsSync(current)?current:path.join(out,'Raw/SM_'+key+'.json')));
    const valid=p=>blocks.some(b=>p.every((t,j)=>t>=b[j]&&t<=b[j+3]));
    const outside=v.filter(p=>!valid(p));
    for(const [a,b,c] of tri){
        const p=v[a].map((x,i)=>(x+v[b][i]+v[c][i])/3);
        if(!valid(p))outside.push(p);
    }
    count++;
    if(outside.length){
        bad++;
        console.log(id,'outside',Array.from({length:6},(_,i)=>Math.round(outside.reduce((r,p)=>i<3?Math.min(r,p[i]):Math.max(r,p[i-3]),i<3?Infinity:-Infinity))).join(),blocks.slice(1).map(b=>b.join()).join(' '));
    }
}
assert.equal(count,46);
assert.equal(bad,0);
console.log(count+' accessory sets inside unchanged clearance at vertices and triangle centroids.');
