'use strict';
// Read the exact local-space normal and UV0 stream saved by the editor.
// Flag possible bad shading or UV collapse for review. A constant atlas
// coordinate can be deliberate. Geometry thresholds are in centimetres.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),source=path.join(root,'.qa/Author/Saved/IndustryInspection');
const out=path.join(root,'Developer/Verification');
const rows=fs.readFileSync(path.join(source,'Components.txt'),'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);
const owners=new Map(),report=[];
for(const row of rows){
    const [id,component,mesh]=row.split('|');
    if(!owners.has(mesh))owners.set(mesh,new Set());
    owners.get(mesh).add(id);
}
for(const file of fs.readdirSync(source).filter(f=>f.endsWith('.bin'))){
    const name=file.slice(0,-4);
    const b=fs.readFileSync(path.join(source,file)),nv=b.readUInt32LE(0),ni=b.readUInt32LE(4);
    assert(nv&&ni&&ni%3===0&&b.length===8+32*nv+4*ni,file);
    const xyz=new Float32Array(b.buffer,b.byteOffset+8,8*nv),ii=new Uint32Array(b.buffer,b.byteOffset+8+nv*32,ni);
    let nonUnit=0,flat=0,split=0,pointUV=0,lineUV=0,thin=0,area=0,thinArea=0;
    for(let i=0;i<8*nv;i+=8){
        for(let j=0;j<8;j++)assert(Number.isFinite(xyz[i+j]),file);
        const len2=xyz[i+3]**2+xyz[i+4]**2+xyz[i+5]**2;
        if(Math.abs(len2-1)>.05)nonUnit++;
    }
    for(let i=0;i<ni;i+=3){
        const a=ii[i]*8,d=ii[i+1]*8,e=ii[i+2]*8;
        assert(Math.max(a,d,e)<xyz.length,file);
        const x=xyz[d]-xyz[a],y=xyz[d+1]-xyz[a+1],z=xyz[d+2]-xyz[a+2];
        const p=xyz[e]-xyz[a],q=xyz[e+1]-xyz[a+1],r=xyz[e+2]-xyz[a+2];
        const nx=y*r-z*q,ny=z*p-x*r,nz=x*q-y*p;
        const magnitude=Math.sqrt(nx*nx+ny*ny+nz*nz);
        if(magnitude<1e-6){++flat;continue;}
        const longest=Math.max(x*x+y*y+z*z,p*p+q*q+r*r,(x-p)**2+(y-q)**2+(z-r)**2);
        area+=magnitude;
        if(longest/magnitude>300){thin++;thinArea+=magnitude;}
        const da=nx*xyz[a+3]+ny*xyz[a+4]+nz*xyz[a+5];
        const dd=nx*xyz[d+3]+ny*xyz[d+4]+nz*xyz[d+5];
        const de=nx*xyz[e+3]+ny*xyz[e+4]+nz*xyz[e+5];
        if(Math.min(da,dd,de)<-.05*magnitude&&Math.max(da,dd,de)>.05*magnitude)split++;
        const u=xyz[d+6]-xyz[a+6],v=xyz[d+7]-xyz[a+7],s=xyz[e+6]-xyz[a+6],t=xyz[e+7]-xyz[a+7];
        if(!u&&!v&&!s&&!t)pointUV++;
        else if(Math.abs(u*t-s*v)<1e-12)lineUV++;
    }
    report.push({name,owners:[...(owners.get(name)||[])],vertices:nv,triangles:ni/3,nonUnit,flat,split,pointUV,lineUV,thin,
        thinPercentArea:+(100*thinArea/area).toFixed(5)});
}
const sum=key=>report.reduce((x,r)=>x+r[key],0);
const counts=Object.fromEntries(['vertices','triangles','nonUnit','flat','split','pointUV','lineUV','thin'].map(k=>[k,sum(k)]));
console.log(report.length,counts);
for(const metric of ['flat','nonUnit','split','thinPercentArea','lineUV'])console.log(metric,
    report.filter(v=>v[metric]).sort((a,b)=>b[metric]-a[metric]).slice(0,3).map(r=>r.name+' '+r[metric]).join(', '));
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'surfaces.json'),JSON.stringify({counts,report},null,2)+'\n');
