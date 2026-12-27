'use strict';
const {M,source,hash,plans,base,work:stage}=require('./frame-source.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const frame=require('./frame-steel.cjs'),routes=require('../.qa/walk/index.json');
const work=process.argv.includes('--trial')?path.join(stage,'trial'):stage;
fs.mkdirSync(path.join(work,'Raw'),{recursive:true});
const select=process.argv.slice(2).filter(x=>!x.startsWith('--')),rows=[];
const hull=fs.readFileSync(path.join(__dirname,'../Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
const inspect=process.argv.includes('--inspect');
for(const p of plans){
 if(select.length&&!select.includes(p.id)||!require('./refit.cjs').landing(p))continue;
 const {plan,body,count}=source(p);
 if(p.id==='DPRailServiceDepot'){
   // The original return idler protruded through the ladder exit. Bring
   // its paired bearing blocks back five roller pitches on the same bed.
   // The belt mouth and its actual factory socket remain stationary.
   require('./refit.cjs').shells(body,(x,y,z,r,t,h)=>
      x>=-627&&r<=-557&&y>=-897&&t<=-702&&z>=380.5&&h<=489,
      (shifted,total)=>{
         assert.equal(total,10,'The complete idler assembly is required');
         for(const i of shifted)body.v[i][0]-=155;
      });
 }
 const {main,stats}=frame(p,body,routes.find(x=>x.id===p.id)?.routes||[]);
 main.depot=p.id==='DPRailServiceDepot';
 if(!process.argv.includes('--separate')){
   main.link=require('./link-plan.cjs').plan(p,routes.find(x=>x.id===p.id)?.routes||[],require('./link-space.cjs').ends(p));
   if(main.link)stats.exit=main.link.s;
 }
 const f=M.extract(()=>require('./decks.cjs')({M,frame:main})(p,plan));
 const bounds=[...hull.split('TEXT("'+p.id+'")')[1].split('return;')[0].matchAll(/Add\(([-\d,]+)\)/g)].map(m=>m[1].split(',').map(Number));
 const out=f.v.filter(([x,y,z])=>!bounds.some(([l,d,u,r,t,h])=>x>=l-.01&&x<=r+.01&&y>=d-.01&&y<=t+.01&&z>=u-.01&&z<=h+.01));
 const outside=out.filter(([x,y,z])=>z>2&&Math.abs(y)<p.width/2-4&&Math.abs(x)<p.length/2-4);
 const metrics=[stats.front.length,stats.returns.length,stats.saddles,outside.length];
 if(inspect||outside.length||!stats.returns.length||!stats.front.length)console.log(p.id,...metrics,outside.length?outside[0]:'');
 if(inspect)continue;
 const old=body.tri.length;
 M.merge(body,f);
 for(const v of f.uv)body.uv1.push(v);
 const {v,n,tri,uv,uv1}=body;
 assert(v.length===uv1.length&&v.length===n.length&&v.length===uv.length,p.id);
 const bytes=JSON.stringify({v,n,tri,uv,uv1});
 fs.writeFileSync(path.join(work,'Raw',p.name+'.json'),bytes);
 rows.push({id:p.id,name:p.name,sha256:hash(bytes),triangles:tri.length,removed:count-old,...stats});
}
if(!inspect){
 const dest=path.join(work,'index.json');
 const previous=select.length&&fs.existsSync(dest)?JSON.parse(fs.readFileSync(dest)):[];
 const records=[...previous.filter(q=>!rows.some(r=>r.id===q.id)),...rows];
 fs.writeFileSync(dest,JSON.stringify(records,null,2));
 console.log('Wrote',rows.length,'bodies');
}
