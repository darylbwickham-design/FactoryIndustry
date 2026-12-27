'use strict';
// Join both manifests to the 80-machine comparison set and prove the
// physical bridge, paint, motion assembly and receiver transforms survived.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {work,root,plans,before,landing}=require('./link-space.cjs');
const {ladderStations}=require('./link-plan.cjs');
const staged=process.argv.includes('--staged'),dry=process.argv.includes('--draft');
assert(!(staged&&dry));
const routes=require(path.join(work,dry?'test.json':'checked.json'));
const old=require(path.join(work,'walk-index.json')),rows=require('../.qa/walk/index.json');
const bodies=require('../.qa/frame/index.json'),result=[];
const digest=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const assets=staged?path.join(root,'Author/Mods/FactoryIndustry/Content/Works'):path.resolve(__dirname,'../Content/Works');
const loaded=path.join(root,'Author/Saved/IndustryInspection');
const view=f=>JSON.parse(fs.readFileSync(f,'utf8').slice(8,-2));
let projectedClearance=Infinity;
const walkManifest=staged?require('../.qa/walk/import.json'):require('../Developer/walk-assets.json');
const frameManifest=staged?require('../.qa/frame/import.json'):require('../Developer/frame-assets.json');
const planned=new Set(Object.keys(ladderStations)),changes=[];
const topology=()=>require('../.qa/walk/editor-topology.json');
function metal(row){
 const {name,id}=row;
 const data=fs.readFileSync(path.join(loaded,name+'.bin'));
 const n=data.readUInt32LE(),size=data.readUInt32LE(4);
 assert.equal(size,3*row.triangles);
 const v=new Float32Array(data.buffer,data.byteOffset+8,n*8),tri=new Uint32Array(data.buffer,data.byteOffset+8+n*32,size);
 let tiles=0,collapsed=0,skewed=0;
 for(let i=0;i<size;i+=3){
    const a=8*tri[i],b=8*tri[i+1],c=8*tri[i+2];
    if(Math.floor(8*v[a+6])+8*Math.floor(8*v[a+7])!==25)continue;
    const dx=k=>v[b+k]-v[a+k],dy=k=>v[c+k]-v[a+k];
    if(Math.abs(dx(2))>.01||Math.abs(dy(2))>.01)continue;
    const area=dx(0)*dy(1)-dx(1)*dy(0);
    if(Math.abs(area)<1.5)continue;
    const uv=dx(6)*dy(7)-dx(7)*dy(6);
    if(uv===0)collapsed++;
    if(Math.abs(area)>48&&Math.abs(Math.abs(uv/area)*(102*8/.9)**2-1)>.2)skewed++;
    tiles++;
 }
 assert(tiles>0&&collapsed===0&&skewed===0,[id,tiles,collapsed,skewed].join(' '));
 return tiles;
}
assert.equal(routes.length,80);
for(const p of plans){
 const id=p.id,prior=old.find(t=>t.id===id),row=rows.find(t=>t.id===id),model=bodies.find(t=>t.id===id),route=routes.find(t=>t.id===id);
 const snaps=(landing(p)?1:0)+(row?.docks.length||0);
 assert.deepEqual(prior?.docks,row?.docks,id);
 assert.equal(!!row?.link,!!model?.exit,id);
 assert.equal(!!row?.link,!!route.connected,id);
 let changed=false,tiles;
 if(row){
    assert.equal(prior.ladders.length,row.ladders.length,id);
    row.ladders.forEach(([x,y,h,yaw],i)=>{
       const [px,py,ph,pYaw]=prior.ladders[i];
       assert.deepEqual([x,h,yaw],[px,ph,pYaw],id);
       if(y===py)return;
       assert.equal(y,p.width/2-ladderStations[id],id);
       assert(planned.delete(id),id);
       changes.push(id);changed=true;
    });
    if(row.link){
       assert.equal(route.points,row.docks.length+row.ladders.length+1,id);
       assert.equal(route.bounds+route.overlap+route.goals.length,0,id);
       for(const {poly,height,depth} of row.link.floors){
          const x=poly.map(v=>v[0]),y=poly.map(v=>v[1]);
          for(const {pin:[a,b,c]} of p.slots){
             if(Math.min(...x)>a+112||Math.max(...x)<a-112||Math.min(...y)>b+112||Math.max(...y)<b-112)continue;
             assert(height-depth>c+128,id+' port approach');
             projectedClearance=Math.min(projectedClearance,height-depth-c-128);
          }
       }
       const path=route.route;
       assert.equal(path[0][2],400,id);
       assert.equal(path.at(-1)[2],row.link.h,id);
       assert.equal(Math.max(...path.map(p=>p[2])),row.link.peak,id);
       for(let j=1;j<path.length;j++){
          const delta=path[j].map((v,k)=>Math.abs(v-path[j-1][k]));
          assert(delta[0]+delta[1]===5&&delta[2]<=20,id);
       }
    }
    if(!dry){
       const t=topology().find(q=>q.name===row.name);
       assert(t&&!(t.missing+t.reverse+t.extra+t.otherPositions),id);
       tiles=metal(row);
    }
 }
 if(!dry){
   const initial=view(path.join(before,id+'.js')),current=view(path.join(work,'preview',id+'.js'));
   assert.deepEqual(initial.group,current.group,id+' component transform or track edit');
   for(const part of initial.group){
      if(row?.link&&(part.name==='HighwaterBody'||part.name==='AccessExtension'))continue;
      assert(initial.buffers[part.mesh]===current.buffers[part.mesh],id+' unexpected change '+part.name);
   }
   for(const [part,manifest] of [[model,frameManifest],[row,walkManifest]])if(part){
      const item=manifest.find(q=>q.name===part.name);
      assert(item&&item.lods===4&&item.material.endsWith('/MI_EarlyPaint.MI_EarlyPaint'),part.name);
      assert.equal(item.asset,digest(path.join(assets,part.name+'.uasset')),part.name);
   }
 }
 result.push({id,snaps,linked:!!row?.link,ladderMoved:changed,tiles,distances:route.distance});
}
assert.equal(planned.size,0);
const joined=result.filter(r=>r.linked);
const report={minimumTreadMarginCm:projectedClearance,checked:result.length,connected:joined.length,walkwayPoses:result.reduce((n,r)=>n+r.snaps,0),connectedPoses:joined.reduce((n,r)=>n+r.snaps,0),ladderMoves:changes.length,grateFaces:dry?undefined:result.reduce((n,r)=>n+(r.tiles||0),0)};
assert.equal(report.walkwayPoses,273);
console.log(report);
if(!dry){
 const proof=JSON.stringify({report,result},null,2);
 const candidate=path.join(work,'staged-geometry.json');
 if(!staged&&fs.existsSync(candidate))assert.deepEqual(JSON.parse(fs.readFileSync(candidate)),JSON.parse(proof),'Accepted meshes differ from stage');
 fs.writeFileSync(staged?candidate:path.join(work,'verified.json'),proof);
}
