const {ids,M,load,old}=require('./common.cjs'),pose=require('../../Tools/inspect-pose.cjs');
const fs=require('fs'),assert=require('node:assert/strict');
const vol=fs.readFileSync('Source/FactoryIndustry/Private/WorksVolumes.inl','utf8');
for(const id of ids){
 const limits=vol.split('TEXT("'+id+'")')[1].split('return;')[0].split('\n').filter(s=>s.includes(' Add(')).map(s=>s.split('(')[1].split(')')[0].split(',').map(Number));
 const d=load(id,'early/preview');
 let count=0;
 for(const p of d.group.filter(p=>/^Drive_/.test(p.name)&&p.track?.keys?.length)){
 const m=old(d,p.mesh),out=[];
 for(let j=0;j<=96;j++){
  const f=pose(p,j/96);if(!f)continue;
  const {q,s,p:b}=f;
  const k=M.mul(q,q[3]),rot=v=>M.add(v,M.mul(M.cross(q,M.add(M.cross(q,v),M.mul(v,q[3]))),2));
  for(let i=0;i<m.v.length;i+=7){
   let [x,y,z]=M.add(b,rot(m.v[i].map((v,l)=>v*s[l])));count++;
   if(!limits.some(([l,a,c,h,u,g])=>x>=l&&x<=h&&y>=a&&y<=u&&z>=c&&z<=g))out.push([x,y,z]);
  }
 }
 assert.equal(out.length,0,p.name);
 }
 console.log(id,count,'moving vertices sampled across 97 poses, zero out of volume');
}

