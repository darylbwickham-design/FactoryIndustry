const fs=require('fs'),path=require('path');
const {M,ids,art,old,load}=require('./common.cjs');
const pose=require('../../Tools/inspect-pose.cjs'),{render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
for(const id of ids){
 const d=load(id,'early/preview'),m=M.blank();
 for(let item of d.group){
  const p=pose(item,id==='DPFibreBushing'?.2:.72,d.job);if(!p)continue;
  const a=old(d,item.mesh),off=m.v.length,rot=v=>M.add(v,M.mul(M.cross(p.q,M.add(M.cross(p.q,v),M.mul(v,p.q[3]))),2));
  for(let j=0;j<a.v.length;j++){
   m.v.push(M.add(p.p,rot(a.v[j].map((v,i)=>v*p.s[i]))));m.n.push(rot(a.n[j]));m.uv.push(a.uv[j]);
  }
  for(let t of a.tri)m.tri.push(t.map(j=>j+off));
 }
 const w=850,rgba=render(m,w,[.43,-1.9,.7],1,.96);
 fs.writeFileSync(path.join(__dirname,id+'.png'),png(w,w,rgba));
}
