const assert=require('node:assert/strict'),fs=require('fs'),pose=require('../../Tools/inspect-pose.cjs');
const {M,api,d}=require('./common.cjs'),edit=require('../../Tools/rolling-line.cjs')(api);
const rows=require('../early/Rollstand.tracks.json'),mesh=edit.drives(),hash=JSON.stringify(rows);
edit.tracks(rows);assert.equal(JSON.stringify(rows)===hash,true);
const item=i=>d.group.find(o=>o.name==='Drive_Rollstand_'+i);
let count=0;
for(const r of rows){
 const p=d.group.find(o=>o.name===r.part),t=p.track;
 assert.deepEqual(t.pivot,r.pivot);assert.equal(t.keys.length,r.keys.length);
 t.keys=r.keys;
 for(let k of t.keys){count++;assert(k.every(x=>Number.isInteger(x)&&Math.abs(x)<32768));assert(Math.abs(Math.hypot(...k.slice(3,7))/32767-1)<.001);}
}
let error=0,clearance=1000,gap=0,press=100;
for(let j=0;j<=2232;j++){
 const t=j/2232,get=i=>pose(item(i),t,item(i).track.jobs[0]);
 for(const i of [12,35]){
  const {p,s}=get(i);error=Math.max(error,Math.abs(p[2]-76*s[2]-488.5));
  assert(p[2]+76*s[2]<649);
 }
 const a=get(67),b=get(6),c=get(73),q=get(33),u=get(34);
 const v=mesh.SM_Drive_Rollstand_67.v;
 for(let i=0;i<9;i++)for(let k=0;k<=10;k++){
  const l=v[i*16],r=v[i*16+1],f=k/10;
  clearance=Math.min(clearance,Math.hypot((l[0]*(1-f)+r[0]*f)*a.s[0],67.5-l[2]*(1-f)-r[2]*f)-67.5);
 }
 assert(Math.abs(get(2).q[1]+get(3).q[1])<.00001);
 if(t<.45)gap=Math.max(gap,Math.abs(b.p[0]+400*b.s[0]-c.p[0]+120*c.s[0]));
 if(q.p[2]<489){assert(u&&Math.abs(u.p[0]-514)<.1);press=Math.min(press,q.p[2]-488.5);}
}
console.log({rows:rows.length,count,steps:2233,tangentError:error,slabClearance:clearance,bridgeError:gap,stampGap:press});
assert(error<.04&&clearance>=0&&gap<.2&&press===0);
