'use strict';
// Copy only reviewed, loaded Industry packages. Fail the entire preflight
// on a changed source, external link, unrelated package, or stale stage.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
const frame=process.argv.includes('--frame');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa'),work=path.join(qa,frame?'frame':'early');
const stage=path.join(qa,'Author/Mods/FactoryIndustry/Content/Works'),target=path.join(root,'Content/Works');
const proof=path.join(qa,'Author/Saved/IndustryInspection'),manifest=path.join(root,frame?'Developer/frame-assets.json':'Developer/process-assets.json');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const digest=f=>fs.existsSync(f)?crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'):null;
const previous=new Map((fs.existsSync(manifest)?read(manifest):[]).map(x=>[x.name,x]));
const save=process.argv.includes('--accept'),loaded=save||process.argv.includes('--loaded');
const backup=path.join(work,'original-packages');
const parts=read(path.join(work,'index.json')),index=new Map(parts.map(r=>[r.name,r]));
const rows=read(path.join(work,'import.json')),approved=[];
assert.equal(index.size,parts.length);assert.equal(new Set(parts.map(p=>p.id)).size,frame?75:80);
assert.equal(rows.length,index.size+(frame?0:7));
if(frame){
 const roster=require('./grid_layout.json').plans.filter(p=>require('./refit.cjs').landing(p));
 assert.deepEqual(roster.map(p=>p.name).sort(),[...index.keys()].sort());
 if(save){
   const proof=read(path.join(work,'editor-topology.json'));
   assert.equal(proof.length,parts.length);
   for(const r of proof)assert(r.triangles===index.get(r.name).triangles&&!r.missing&&!r.reverse&&!r.extra&&!r.otherPositions,r.name);
 }
}
assert.equal(new Set(rows.map(p=>p.name)).size,rows.length);
assert.equal(fs.realpathSync(target).toLowerCase(),target.toLowerCase());
const checked=[],samples=[];
for(const r of rows){
 const {name,asset,source,original,material}=r,file=name+'.uasset',from=path.join(stage,file),to=path.join(target,file);
 const expected=index.get(name);
 assert(expected||/^M_FI_(TapStream|Bath|AlloyPool|Chill(9|10|11|12))$/.test(name),name);
 assert(/^[a-zA-Z0-9_]+$/.test(name)&&asset?.length===64&&material,name);
 const current=digest(to);
 assert([original,asset,previous.get(name)?.asset].includes(current),'Edited outside stage '+name);
 for(const f of [from,to])if(fs.existsSync(f)){
   assert(fs.lstatSync(f).isFile()&&fs.statSync(f).nlink===1,name);
   assert.equal(fs.realpathSync(f).toLowerCase(),f.toLowerCase());
 }
 assert.equal(digest(from),asset,name+' is stale');
 if(expected){
    const raw=path.join(work,'Raw',name+'.json');
    assert.equal(digest(raw),expected.sha256,name);
    assert.equal(expected.sha256,source,name);
    assert.equal(expected.triangles,r.triangles,name);
    assert(r.lods>=1,name);
    if(loaded){
       const f=path.join(proof,name+'.bin');
       assert(fs.existsSync(f),name+' absent from editor dump');
       assert(fs.statSync(f).mtimeMs+1000>=fs.statSync(from).mtimeMs,name+' stale dump');
       const b=fs.readFileSync(f),nv=b.readUInt32LE(0),nt=b.readUInt32LE(4)/3;
       const v=new Float32Array(b.buffer,b.byteOffset+8,nv*8);
       const bounds=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
       const actual=bounds(),desired=bounds();
       for(let i=0;i<nv;i++)for(let j=0;j<3;j++){const a=v[i*8+j];actual[j]=Math.min(actual[j],a);actual[j+3]=Math.max(actual[j+3],a)}
       const spec=read(raw);
       for(const p of spec.v)for(let j=0;j<3;j++){desired[j]=Math.min(desired[j],p[j]);desired[j+3]=Math.max(desired[j+3],p[j])}
       const delta=Math.max(...actual.map((a,j)=>Math.abs(a-desired[j])));
       if(delta>.01||nt!==expected.triangles)samples.push([name,nt-expected.triangles,delta]);
       checked.push({name,expect:expected.triangles,actual:nt,delta,desired,bounds:actual});
    }
 }
 if(current!==asset)approved.push({name,file,current,from,to});
}
if(loaded){
   fs.writeFileSync(path.join(work,'editor-comparison.json'),JSON.stringify(checked,null,2));
   console.log('Loaded LOD0 deviations',samples.length,samples.slice(0,12));
   assert(checked.every(x=>x.delta<.01&&x.actual>0&&x.actual===x.expect),'Check actual saved LOD0s');
}
if(save){
   fs.mkdirSync(backup,{recursive:true});
   for(const {current,to,file} of approved)if(current){
      const dest=path.join(backup,file+'.'+current);
      if(!fs.existsSync(dest))fs.copyFileSync(to,dest,fs.constants.COPYFILE_EXCL);
      assert.equal(digest(dest),current);
   }
   for(const {name,current,from,to} of approved){
      assert.equal(digest(to),current);
      fs.copyFileSync(from,to);
      assert.equal(digest(to),digest(from),name);
   }
   fs.writeFileSync(manifest,JSON.stringify(rows,null,2)+'\n');
}
console.log(rows.length,'verified packages,',approved.length,save?'copied':'pending');
