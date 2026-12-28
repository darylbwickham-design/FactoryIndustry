const {M,d,art,old}=require('./common.cjs'),fs=require('fs'),path=require('path');
const {render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
const pose=require('../../Tools/inspect-pose.cjs');
const edit=require('../../Tools/rolling-line.cjs')(require('./common.cjs').api);
const changes=edit.drives(),body=require('./common.cjs').body;edit.body(body);
const rows=d.group.filter(x=>x.track).map(x=>({part:x.name,keys:x.track.keys}));
edit.tracks(rows);
const parts=i=>d.group.find(v=>v.name==='Drive_Rollstand_'+i).track;
const orig=i=>parts(i).jobs;
const coil=[...new Set([...orig(35),'HWMakeSheet','HWMakeDPMI03','FactoryIndustry.Motion.Rollstand.Roll'])];
const cut=orig(34).filter(x=>!coil.includes(x));
for(const i of [12,33])parts(i).jobs=[...cut,...orig(36)];
parts(34).jobs=cut;
for(const i of [35,67,73])parts(i).jobs=coil;
const src={SM_DPRefitRollstand:body,...changes};
function draw(job,t,eye,w,file,section=false){
 const m=M.blank();
 for(let part of d.group){
 let p=pose(part,t,job);if(!p)continue;
 const obj=src[part.mesh]??=old(part.mesh);
 const rot=v=>M.add(v,M.mul(M.cross(p.q,M.add(M.cross(p.q,v),M.mul(v,p.q[3]))),2));
 const off=m.v.length;
 for(let i=0;i<obj.v.length;i++){
   m.v.push(M.add(p.p,rot(obj.v[i].map((v,i)=>v*p.s[i]))));m.n.push(rot(obj.n[i]));m.uv.push(obj.uv[i]);
 }
 for(let a of obj.tri)if(!section||a.every(k=>m.v[k+off][1]>-108&&m.v[k+off][2]>320))m.tri.push(a.map(k=>k+off));
 }
 const q=section?require('./common.cjs').api.compact(m):m;
 fs.writeFileSync(path.join(__dirname,file+'.png'),png(w,w,render(q,w,eye,1,.955)));
}
if(require.main===module){
 draw('HWMakeSheet',.34,[.4,-2,.72],1030,'forming');
 draw('Recipe_IronPlate_C',.65,[.85,-2,.64],1030,'stamping');
 draw('HWMakeSheet',.58,[0,-2,.02],1000,'section',true);
}
module.exports={parts,draw,src,rows,d};
