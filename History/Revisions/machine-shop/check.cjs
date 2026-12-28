const {M,part,pose,group,rows,body,drives,meshes,model,shot}=require('./preview.cjs');
const fs=require('fs'),assert=require('node:assert/strict');
const report={};
const volumes=[[296,297,-534,313,401,601],[285,153,-551,271,601,801],[210,103,-138,138,801,850]];
const outside=([x,y,z])=>volumes.some(([l,r,a,b,u,v])=>z>u&&z<=v&&(x< -l||x>r||y<a||y>b));
for(const [k,m] of Object.entries({body,...drives})){
 const surfaces={bad:0,flat:0,uv:0,split:0,thin:0,reverse:0,dupes:0};const seen=new Set();
 let sample;
 const test=([x,y,z])=>{if(Math.abs(x)<51&&Math.abs(y)<300&&z>=393&&z<422&&k==='body')throw Error('pallet '+[x,y,z])};
 for(let i=0;i<m.v.length;i++){
  if(![...m.v[i],...m.n[i],...m.uv[i]].every(Number.isFinite)||Math.abs(M.len(m.n[i])-1)>.002||!m.uv[i].every(v=>v>0&&v<1))surfaces.bad++;
  test(m.v[i])
 }
 for(const tr of m.tri){
 const [a,b,c]=tr.map(i=>m.v[i].map(Math.fround)),[e,f,g]=tr.map(i=>m.uv[i].map(Math.fround)),[u,v]=[M.sub(b,a),M.sub(c,a)],n=M.cross(u,v),l=M.len(n),d=tr.map(i=>M.dot(n,m.n[i]));
 if(l<1e-6)surfaces.flat++;
 if(Math.max(...d)>l*.05&&Math.min(...d)<-l*.05)surfaces.split++;
 if(d.reduce((a,b)=>a+b,0)>=0){surfaces.reverse++;sample??=[a,b,c];}
 if(Math.abs((f[0]-e[0])*(g[1]-e[1])-(f[1]-e[1])*(g[0]-e[0]))<1e-12)surfaces.uv++;
 if(Math.max(M.dot(u,u),M.dot(v,v),M.len(M.sub(b,c))**2)/l>300)surfaces.thin++;
 test(M.mul(M.add(a,M.add(b,c)),1/3));
 const key=[a,b,c].map(v=>v.join()).sort().join('/');if(seen.has(key))surfaces.dupes++;seen.add(key);
 }
 let o=m.v.filter(outside);console.log(k,m.tri.length,surfaces,sample,'outside',o.length,o.length&&M.bounds({v:o}));report[k]={tri:m.tri.length,surfaces,outside:o.length};
}
let pts=new Set(body.v.map(v=>v.map(x=>Math.round(x*100)).join()));
for(let s of [-1,1])for(let y of (s<0?[-400,0]:[-200,200]))for(let d of [-1,1])assert(pts.has([s*395,y+d*95.677,259.384].map(x=>Math.round(x*100)).join()));
let stock=JSON.parse(fs.readFileSync('.qa/inspection/Stock.AssemblerMk1.js','utf8').slice(8,-2)).jobs;
let jobs=new Set(group.flatMap(p=>p.track?.jobs||[]).concat(stock)),types=new Map();
for(let job of jobs){let key=group.filter(p=>p.track?.jobs.includes(job)).map(p=>p.name).join();types.set(key,job)}
const z=m=>M.bounds(m);
for(let job of types.values()){
 for(let j=0;j<=576;j++){
 let t=j/576;
 for(let p of group.filter(p=>p.track||p.heading)){
 const f=pose(p,t,job);if(!f)continue;
 assert([...f.p,...f.s,...f.q].every(Number.isFinite));
 if(p===part(4))assert(f.p[2]+167>524&&f.p[2]+58<=522.1);
 if(p===part(2)||p===part(3))assert(Math.abs(f.p[0])>=88&&Math.abs(f.p[0])<=118);
 }
 }
}
console.log({jobs:jobs.size,stock:stock.length,types:types.size});report.jobs=[jobs.size,stock.length,types.size];fs.writeFileSync(__dirname+'/tests.json',JSON.stringify(report,null,2));
