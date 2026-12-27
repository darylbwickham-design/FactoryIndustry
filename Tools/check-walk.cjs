'use strict';
// Verify physical routes in *reloaded* LOD0. No game physics is simulated.
// 10 cm cells, 40 cm player radius, at least 230 cm of masked headroom.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {qa,load,plans,landing}=require('./catwalk-space.cjs');
const root=path.resolve(__dirname,'..'),saved=path.resolve(qa,'../Author/Saved');
const rows=require('../.qa/walk/index.json');
const imported=require('../.qa/walk/import.json');
const draft=process.argv.includes('--draft');
const linked=rows.some(r=>r.link);
if(linked&&!draft){
 // Re-indexing on import can interleave bridge and landing triangles.
 // Prove every oriented face matches before masking the stair overlay.
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'verify-process-geometry.cjs'),'--walk'],{stdio:'inherit'});
}
if(linked)require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'check-link.cjs'),...(draft?['--draft']:[])],{stdio:'inherit'});
assert(!(draft&&process.argv.includes('--accept')));
const table=id=>{
 const b=fs.readFileSync(path.join(saved,id+'.txt'));
 return b.toString(b[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);
};
const audit=table('IndustryAudit'),poses=new Map();
for(const line of table('IndustryWalkways')){
 const [id,name,...values]=line.split('|');
 assert(!poses.has(id+'/'+name));
 poses.set(id+'/'+name,values.map(Number));
}
function check(id,name,...expected){
 const label=id+'/'+name,actual=poses.get(label);
 if(draft&&name.startsWith('HWLadder')){assert(actual,label);poses.delete(label);return;}
 assert(actual,label);
 for(let i=0;i<4;i++)assert(Math.abs(i===3?Math.sin((actual[i]-expected[i])*Math.PI/360):actual[i]-expected[i])<.002,label+' '+expected+' vs '+actual);
 poses.delete(label);
}
let original=0,area=0;
for(const p of plans)if(landing(p)){check(p.id,'Walkway',0,-landing(p).w/2,400,-90);original++;}
const axis=a=>[Math.round(Math.cos(a*Math.PI/180)),Math.round(Math.sin(a*Math.PI/180))];
function traverse(row){
 const {id,name,docks,ladders}=row;
 const {X,Y,get}=load(plans.find(p=>p.id===id)),width=X/5,height=Y/5;
 const h=docks[0][2],plane=h===400?0:h===300?6:9;
 const b=draft||row.link?sourceLOD(name):fs.readFileSync(path.join(saved,'IndustryInspection',name+'.bin'));
 const n=b.readUInt32LE(),ni=b.readUInt32LE(4);
 assert.equal(ni,3*row.triangles,id);
 const v=new Float32Array(b.buffer,b.byteOffset+8,n*8);
 const idx=new Uint32Array(b.buffer,b.byteOffset+8+n*32,ni);
 assert(v.every(Number.isFinite)&&idx.every(i=>i<n),name);
 if(!draft&&!row.link){
   const points=JSON.parse(fs.readFileSync(path.join(qa,'Raw',name+'.json'))).v;
   const positions=new Set(points.map(q=>q.map(Math.fround).join(',')));
   const loaded=new Set();
   for(let i=0;i<n;i++)loaded.add(v.subarray(8*i,8*i+3).join(','));
   assert(loaded.size===positions.size&&[...loaded].every(p=>positions.has(p)),name+' stale LOD0');
 }
 const cells=width*height,floor=new Uint8Array(cells),rail=new Uint8Array(cells);
 const index=(x,y)=>Math.floor((x+X)/10)+width*Math.floor((y+Y)/10);
 const baseIndices=row.link?row.link.originalTriangles*3:ni;
 assert(baseIndices>0&&baseIndices<=ni,id);
 for(let i=0;i<baseIndices;i+=3){
    const a=8*idx[i],b=8*idx[i+1],c=8*idx[i+2];
    const top=Math.max(v[a+2],v[b+2],v[c+2]),bot=Math.min(v[a+2],v[b+2],v[c+2]);
    if(top<h-.01)continue;
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    const l=10*Math.floor(Math.min(ax,bx,cx)/10),r=Math.max(ax,bx,cx);
    const d=10*Math.floor(Math.min(ay,by,cy)/10),t=Math.max(ay,by,cy);
    for(let y=d;y<=t;y+=10)for(let x=l;x<=r;x+=10){
       const k=index(x+5,y+5);
       if(top>h+16){rail[k]=1;continue;}
       if(bot<h-.01||Math.abs(det)<.0001)continue;
       const u=((x+5-ax)*(cy-ay)-(y+5-ay)*(cx-ax))/det;
       const w=((bx-ax)*(y+5-ay)-(by-ay)*(x+5-ax))/det;
       if(u>=-1e-5&&w>=-1e-5&&u+w<=1.00001)floor[k]=1;
    }
 }
 const pass=new Uint8Array(cells),front=[];
 for(let i=0;i<cells;i++)if(floor[i]){
   const x=i%width*10-X+5,y=Math.floor(i/width)*10-Y+5;
   assert(!get(plane,x,y),id+' obstructed tread '+[x,y]);
   area++;
   pass[i]=1;
   for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
     if(j*j+k*k<=16&&(!floor[i+j+k*width]||rail[i+j+k*width]||Math.abs(x+j*10)>=X||Math.abs(y+k*10)>=Y))pass[i]=0;
   }
 }
 for(const [i,[x,y,z,yaw]] of docks.entries()){
   check(id,'Walkway'+(i+1),x,y,z,yaw);
   const [u,v]=axis(yaw);
   assert(z===h&&(u?x===u*X&&Math.abs(y)+200<=Y:y===v*Y&&Math.abs(x)+200<=X),id+' off edge');
   for(let a=-195;a<200;a+=10)assert(floor[index(x-5*u+a*v,y-5*v-a*u)],id+' short sill '+[x,y,a]);
   for(let a=-55;a<60;a+=10)for(let d=5;d<110;d+=10){
      const r=index(x-d*u+a*v,y-d*v-a*u);
      assert(floor[r]&&!rail[r],id+' blocked entry '+[x,y,a,d]);
   }
   front.push(index(x-75*u+5*v,y-75*v-5*u));
 }
 for(const [i,[x,y,z,yaw]] of ladders.entries()){
   const [u,v]=axis(yaw);
   check(id,'HWLadder'+(i+100),x+42*u,y+42*v,(z+10)/2,yaw+180);
   for(let d=45;d<70;d+=10)front.push(index(x-d*u+5*v,y-d*v-5*u));
 }
 const queue=[front[0]];
 assert(pass[queue[0]],id+' first arrival');
 pass[queue[0]]=2;
 for(const i of queue)for(const j of [i+1,i-1,i+width,i-width])if(pass[j]===1){pass[j]=2;queue.push(j);}
 if(process.argv.includes('--map='+id)){
    const k=front.at(-2);
    for(let y=22;y>=-10;y--){
       let line='';
       for(let x=-19;x<=19;x++){
          const i=k+y*width+x;
          line+=front.includes(i)?'@':rail[i]?'#':pass[i]===2?'O':pass[i]?'x':floor[i]?'.':' ';
       }
       console.log(line);
    }
 }
 for(const [i,k] of front.entries())assert(pass[k]===2,id+' disconnected arrival '+i);
}
function sourceLOD(name){
 const {v,tri}=JSON.parse(fs.readFileSync(path.join(qa,'Raw',name+'.json')));
 const data=Buffer.alloc(8+v.length*32+tri.length*12);
 data.writeUInt32LE(v.length);data.writeUInt32LE(tri.length*3,4);
 const f=new Float32Array(data.buffer,data.byteOffset+8,v.length*8);
 v.forEach((p,i)=>f.set(p,8*i));
 new Uint32Array(data.buffer,data.byteOffset+8+32*v.length,tri.length*3).set(tri.flat());
 return data;
}
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const manifest=path.join(root,'Developer/walk-assets.json');
const old=fs.existsSync(manifest)?require(manifest):[];
const changes=[];
let failures=0;
for(const r of rows){
 try{traverse(r);}catch(e){failures++;console.log(e.message);}
 if(draft)continue;
 const m=imported.find(m=>m.name===r.name);
 assert(m&&m.triangles===r.triangles&&m.lods>=3&&m.material.endsWith('.MI_EarlyPaint'),r.name);
 assert.equal(m.source,digest(path.join(qa,'Raw',r.name+'.json')));
 const target=path.join(root,'Content/Works',r.name+'.uasset');
 const stage=path.resolve(qa,'../Author/Mods/FactoryIndustry/Content/Works',r.name+'.uasset');
 assert.equal(m.asset,digest(stage));
 if(fs.existsSync(target)){
    if(digest(target)===m.asset)continue;
    assert(old.some(o=>o.name===r.name&&o.asset===digest(target)),target);
    assert(!fs.lstatSync(target).isSymbolicLink()&&fs.statSync(target).nlink===1,target);
 }
 changes.push([stage,target,m.asset]);
}
assert.equal(failures,0);assert.equal(poses.size,0);
if(draft){console.log('Draft routes clear');process.exit(0);}
assert.equal(rows.length,imported.length);
assert(audit.every(x=>x.startsWith('PASS ')), 'editor audit failed');
if(process.argv.includes('--accept')){
 for(const [from,to,sha] of changes){
   if(fs.existsSync(to)){
      const dir=path.resolve(qa,'../links/original-steel');
      fs.mkdirSync(dir,{recursive:true});
      const sig=digest(to),backup=path.join(dir,path.basename(to)+'.'+sig);
      assert(fs.realpathSync(to).toLowerCase()===to.toLowerCase()&&!fs.lstatSync(to).isSymbolicLink()&&fs.statSync(to).nlink===1);
      if(!fs.existsSync(backup))fs.copyFileSync(to,backup,fs.constants.COPYFILE_EXCL);
      assert.equal(digest(backup),sig);
   }
   fs.copyFileSync(from,to);
   assert.equal(digest(to),sha);
 }
 fs.writeFileSync(manifest,JSON.stringify(imported,null,2)+'\n');
}else if(changes.length)console.log(changes.length+' staged packages pending');
else assert.deepEqual(old,imported);
console.log({original,extensions:rows.length,snaps:rows.flatMap(w=>w.docks).length,ladders:rows.flatMap(w=>w.ladders).length,treadM2:area/100,through:rows.filter(r=>r.routes.length>1).length,tests:audit.length});

