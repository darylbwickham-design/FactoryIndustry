'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa'),dev=path.join(root,'Developer/Verification');
const targets=require('../Developer/Verification/uv-targets.json'),audit=require('../Developer/Verification/surfaces.json');
const prec=JSON.parse(fs.readFileSync(path.join(qa,'foundry/precision-repair.json')));
const accept=process.argv.includes('--accept');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.equal(targets.length,54);
assert.equal(prec.length,54);
const jobs=[];
function surfaces(file){
    const b=fs.readFileSync(file),v=b.readUInt32LE(),n=b.readUInt32LE(4);
    const data=8+v*32;
    assert.equal(b.length,data+n*4);
    const keys=[];
    for(let i=0;i<v;i++)keys.push(b.toString('base64',8+i*32,32+i*32));
    const tris=[];
    for(let i=0;i<n;i+=3){
        const a=keys[b.readUInt32LE(data+i*4)],c=keys[b.readUInt32LE(data+i*4+4)],d=keys[b.readUInt32LE(data+i*4+8)];
        tris.push([a+c+d,c+d+a,d+a+c].sort()[0]);
    }
    return sha(tris.sort().join(''));
}
for(const {name,base,pointUV,lineUV} of targets){
    assert(/^SM_(Drive|Feed0|Goods0)_\w+_\d+$/.test(name));
    const record=prec.find(x=>x.name===name);
    assert.equal(record.original,base);
    const earlier=JSON.parse(fs.readFileSync(path.join(qa,'foundry/precision.json'))).find(x=>x.name===name);
    assert.equal(record.material,earlier.material);
    const source=path.join(qa,'Author/Mods/FactoryIndustry/Content/Works',name+'.uasset');
    const dst=path.join(root,'Content/Works',name+'.uasset');
    assert.equal(sha(fs.readFileSync(source)),record.asset);
    for(const p of [source,dst])assert(fs.lstatSync(p).isFile()&&fs.statSync(p).nlink===1);
    assert([base,record.asset].includes(sha(fs.readFileSync(dst))),name);
    const original=surfaces(path.join(qa,'uv-backup',name+'.bin'));
    assert.equal(original,surfaces(path.join(qa,'Author/Saved/IndustryInspection',name+'.bin')),name);
    const match=audit.report.find(x=>x.name===name);
    const count=match.lineUV+match.pointUV;
    const before=lineUV+pointUV;
    assert(count<=before,name);
    jobs.push({...record,before,after:count,geometry:original,source,dst});
}
const fixed=jobs.filter(x=>x.after<x.before);
console.log(fixed.length,'improved,',fixed.reduce((n,r)=>n+r.before-r.after,0),'collapsed faces corrected. XYZ, normal and oriented triangle matches',jobs.length);
if(accept){
    assert(fixed.length);
    for(const job of fixed){
        fs.copyFileSync(job.source,job.dst);
        assert.equal(sha(fs.readFileSync(job.dst)),job.asset);
    }
    fs.writeFileSync(path.join(dev,'uv-precision.json'),JSON.stringify(fixed.map(({source,dst,...r})=>r),null,2)+'\n');
}
