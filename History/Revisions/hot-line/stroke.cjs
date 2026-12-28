const ids='DPForgingHammer DPWheelLathe DPTunnelKiln DPClinkerCooler DPContinuousCaster DPFibreGrader'.split(' ');
const fs=require('fs'),pose=require('../../Tools/inspect-pose.cjs'),assert=require('node:assert/strict');
let results={};for(const id of ids){
 const {group}=JSON.parse(fs.readFileSync('.qa/early/preview/'+id+'.js','utf8').slice(8,-2));
 const g=i=>group.find(p=>p.name==='Drive_'+id+'_'+i);
 const stats={},note=(n,x)=>{const v=stats[n]??=[Infinity,-Infinity];v[0]=Math.min(v[0],x);v[1]=Math.max(v[1],x)};
 const paths=JSON.parse(fs.readFileSync('.qa/early/'+id+'.tracks.json','utf8'));
 for(const r of paths)assert(r.keys.every(k=>k.length===11&&k.every(x=>Number.isInteger(x)&&Math.abs(x)<=32767)));
 for(let j=0;j<=384;j++){
  const t=j/384,a=pose(g(4),t),b=pose(g(5),t),c=g(6)&&pose(g(6),t),d=g(7)&&pose(g(7),t);
  if(id===ids[0]){
    if(b)note('die gap',a.p[2]-585-36*b.s[2]);note('rod overlap',a.p[2]+119.5-(1307-300*c.s[2]));
    if([96,173,250].includes(j))note('contact',a.p[2]-585-b.s[2]*36);
  }
  if(id===ids[1]){
    const r=147-12*Math.max(0,Math.min(1,(c.p[0]+21)/14));note('tread gap',-c.p[1]-86-r);
    note('centre gap',b.p[0]-131-81);if(d)note('cut',-c.p[1]-86-r);
  }
  if(id===ids[2]){
   if(Math.abs(b.p[0]-a.p[0])<102)note('door gap',a.p[2]-85-b.p[2]-74);
   note('side guides',157-151.5);
  }
  if(id===ids[3]){
   note('gate',749-a.p[2]-7.5);note('carrier',130.5-d.s[1]*152);
   note('roller',d.p[2]-39-571);
  }
  if(id===ids[4]){
   note('pinch',693-32-b.p[2]-73);
   note('parting gap',d.p[0]-b.p[0]-139);
   if(b.p[0]>-11.99)note('shear clearance',c.p[2]-28.5-b.p[2]-73);
  }
  if(id===ids[5]){
   note('comb',747-49-647-b.p[2]+647-30-15.5);
   for(let i=6;i<9;i++){const f=pose(g(i),t);if(f)note('channel '+i,f.p[0])}
  }
 }
 console.log(id,stats);results[id]=stats;
}
fs.writeFileSync(__dirname+'/stroke.json',JSON.stringify(results,null,2));
