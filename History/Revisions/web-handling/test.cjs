const {ids,load,M,old,raw,ref}=require('./common.cjs'),pose=require('../../Tools/inspect-pose.cjs'),assert=require('assert').strict;
const fs=require('fs');
const vol=fs.readFileSync('Source/FactoryIndustry/Private/WorksVolumes.inl','utf8');
for(const id of ids){
 const limits=vol.split('TEXT("'+id+'")')[1].split('return;')[0].split('\n').filter(s=>s.includes(' Add(')).map(s=>s.split('(')[1].split(')')[0].split(',').map(Number));
 const model=load(id,'early/preview'),orig=load(id),src=JSON.parse(fs.readFileSync('.qa/early/Raw/SM_'+id+'.json'));
 const base=raw(id),prior=new Set(base.v.map(v=>v.join())),extra=src.v.filter(v=>!prior.has(v.join()));
 const parts=model.group.filter(p=>p.track&&p.track.keys.length),get=(i,t)=>pose(parts.find(x=>x.name==='Drive_'+id+'_'+i),t);
 let total=0;
 for(let p of parts){
  const a=orig.group.find(o=>o.name===p.name).track;
  assert.deepEqual(p.track.pivot,a.pivot);assert.equal(a.keys.length,p.track.keys.length);total+=a.keys.length;
  if(!p.name.startsWith('Drive')||p.name==='Drive_DPAnnealingLehr_7')assert.deepEqual(a.keys,p.track.keys);
  for(let k of p.track.keys)assert(Math.abs(Math.hypot(...k.slice(3,7))/32767-1)<.001);
 }
 const bad=extra.filter(([x,y,z])=>!limits.some(([l,b,c,h,u,m])=>x>=l&&x<=h&&y>=b&&y<=u&&z>=c&&z<=m));
 let max=0,fan=0,press=1000;
 for(let j=0;j<=960;j++){
  const t=j/960;
  for(const p of parts){
   const q=pose(p,t);if(q)assert([...q.p,...q.q,...q.s].every(Number.isFinite));
  }
  if(id==='DPFibreBushing'){
   const a=get(4,t),b=get(5,t),c=get(6,t),d=get(7,t),q=d.q,L=d.s[2]*200;
   const y=d.p[1]+2*q[0]*q[3]*L,z=d.p[2]-(1-2*q[0]*q[0])*L-666;
   max=Math.max(max,Math.abs(Math.hypot(y,z)-134*b.s[1]),Math.abs(d.p[0]-c.p[0]));
   assert.deepEqual(a.q,b.q);
  }
  if(id==='DPPaperMill'){
   const knife=get(7,t),sheet=get(8,t),shoe=get(9,t);
   if(sheet&&sheet.p[2]<591.8&&sheet.p[2]>571.9)assert(shoe.p[1]<-197);
   press=Math.min(press,knife.p[2]-100);
  }
 }
 if(id==='DPAnnealingLehr')fan=src.v.filter(([x,y,z])=>z>826.9&&z<847&&Math.hypot(x-157,y)<66).length;
 assert(!bad.length && !fan && max<.04 && (id!=='DPPaperMill'||press===590));console.log(id,total,'keys, 961 poses, new static vertices in volume',id==='DPFibreBushing'?{maxTangentError:max}:id==='DPPaperMill'?{knifeBottom:press}:id==='DPAnnealingLehr'?{fanIntrusions:fan}:'');
}


