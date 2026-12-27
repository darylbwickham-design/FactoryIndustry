'use strict';
// Compare the recovered 400 cm grid CAD to actual uncooked body buffers,
// before using a single triangle as a source for the refit.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {plans}=require('./grid_layout.json');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa');
const stock=path.resolve(root,'../../IndustryGrid/ModelQA/Raw');
const original=path.join(qa,'before-ultra/IndustryInspection');
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function load(name){
    return JSON.parse(fs.readFileSync(path.join(stock,name+'.json')));
}
function check(name,id){
    const file=path.join(stock,name+'.json'),bytes=fs.readFileSync(path.join(original,name+'.bin'));
    const n=bytes.readUInt32LE(),count=bytes.readUInt32LE(4);
    const m=load(name),a=new Float32Array(bytes.buffer,bytes.byteOffset+8,n*8);
    const v=new Set(),key=(x,y,z)=>[x,y,z].map(q=>Math.fround(q)).join(',');
    for(let i=0;i<n;++i)v.add(key(a[i*8],a[i*8+1],a[i*8+2]));
    const missing=m.v.filter(p=>!v.has(key(...p)));
    let miss=0;
    if(missing.length){
        const near=new Set();
        for(let i=0;i<n;i++)near.add([0,1,2].map(k=>Math.round(a[i*8+k]*100)).join());
        miss=missing.filter(p=>!near.has(p.map(q=>Math.round(q*100)).join())).length;
    }
    const result={id,name,sha256:digest(file),raw:m.tri.length,stored:count/3,vertices:m.v.length,unmatched:miss};
    if(miss||result.raw!==result.stored)console.log(id,miss+'/'+m.v.length,result.raw,result.stored);
    return result;
}
if(require.main===module){
    const report=plans.filter(p=>p.slots.length).map(p=>check(p.name,p.id));
    assert.equal(report.length,78);
    fs.writeFileSync(path.join(qa,'before-ultra/bodies.json'),JSON.stringify(report,null,2));
    console.log('Compared',report.length,'bodies to the pre-refit LOD0s');
}
module.exports={plans,load,stock,digest};
