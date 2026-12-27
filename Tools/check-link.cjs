'use strict';
// Test both platforms as one walkable surface. Inclines are physically
// modelled treads. Never infer connectivity from coincident bounding boxes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const zlib=require('node:zlib');
const {plans,work,root,volume,landing,project,read,pitch,points,before}=require('./link-space.cjs');
const draft=process.argv.includes('--draft'),trial=process.argv.includes('--trial');
const base=trial?path.join(work,'trial'):path.join(root,'walk');
const rows=require(path.join(base,'index.json')),result=[];
const primary=require('../.qa/frame/index.json'),selection=process.argv.slice(2).filter(a=>!a.startsWith('--'));
function geometry(f,key){
 if(draft){
    const t=JSON.parse(fs.readFileSync(path.join(f,'Raw',key+'.json')));
    const v=new Float32Array(t.v.length*3),tri=new Uint32Array(t.tri.length*3);
    t.v.forEach((p,i)=>v.set(p,i*3));t.tri.forEach((p,i)=>tri.set(p,i*3));
    return {v,tri};
 }
 const b=fs.readFileSync(path.join(root,'Author/Saved/IndustryInspection',key+'.bin'));
 const n=b.readUInt32LE(),v=new Float32Array(n*3),src=new Float32Array(b.buffer,b.byteOffset+8,n*8);
 for(let j=0;j<n;j++)v.set(src.subarray(j*8,j*8+3),j*3);
 return {v,tri:new Uint32Array(b.buffer,b.byteOffset+8+n*32,b.readUInt32LE(4))};
}
function route(p,row){
 const {id}=p,{X,Y,W,H,get,env}=read(p),N=W*H,lim=volume(p),{w,entry}=landing(p),g=row.link;
 const {s,h,D}=g;
 const index=(x,y)=>Math.floor((x+X)/pitch)+W*Math.floor((y+Y)/pitch);
 const pt=i=>[(i%W+.5)*pitch-X,(Math.floor(i/W)+.5)*pitch-Y];
 const extension=geometry(base,row.name),body=geometry(path.join(root,trial&&primary.find(r=>r.id===id)?.exit===undefined?'frame/trial':'frame'),p.name);
 const walk=new Uint16Array(N),wall=new Uint8Array(N),top=new Uint16Array(N);
 const bad=[],clash=[];
 assert(extension.tri.length===3*row.triangles,id);
 for(let j=0;j<extension.v.length;j+=3){
   const [x,y,z]=extension.v.subarray(j,j+3);
   if(!lim.some(([a,b,c,d,e,f])=>x>=a-.01&&x<=d+.01&&y>=b-.01&&y<=e+.01&&z>=c-.01&&z<=f+.01))bad.push([x,y,z].map(Math.round));
 }
 const mask=new Uint8Array(N);
 for(const m of [extension,body]){
    project(m.v,m.tri,X,Y,(k,lo,hi,a,b,c,x,y,ax,ay,bx,by,cx,cy)=>{
       if(hi-lo>.015||Math.abs(hi/20-Math.round(hi/20))>.001||m===body&&Math.abs(hi-400)>.02)return;
       const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
       if(Math.abs(det)<1e-6)return;
       const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det,v=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det;
       if(u<-.00001||v<-.00001||u+v>1.00001)return;
       const z=Math.round(hi);
       if(z>walk[k]){walk[k]=z;mask[k]=m===extension?1:2;}
    },h-.1,g.peak+.05);
 }
 for(const m of [extension,body]){
    project(m.v,m.tri,X,Y,(k,lo,hi)=>{
       if(!walk[k])return;
       if(hi>walk[k]+21&&lo<walk[k]+230)wall[k]=1;
       if(m===body&&mask[k]===1&&hi>walk[k]-11&&lo<walk[k]+230)top[k]=Math.max(top[k],Math.ceil(hi));
    },h-15,g.peak+230);
 }
 // Include the fixed secondary equipment and port dressing in the
 // headroom mask. Read them in assembly space. link-proof also checks
 // their poses and buffers match the freshly inspected editor version.
 const assembly=JSON.parse(fs.readFileSync(path.join(before,id+'.js'),'utf8').slice(8,-2));
 for(const part of assembly.group){
    if(part.name==='HighwaterBody'||part.name==='AccessExtension'||part.drive||part.track)continue;
    const {v,tri}=points(zlib.gunzipSync(Buffer.from(assembly.buffers[part.mesh],'base64')),part);
    project(v,tri,X,Y,(k,lo,hi)=>{
       if(!walk[k]||lo>=walk[k]+230)return;
       if(hi>walk[k]+21)wall[k]=1;
       if(mask[k]===1&&hi>walk[k]-11)top[k]=Math.max(top[k],Math.ceil(hi));
    },h-15,g.peak+230);
 }
 for(let i=0;i<N;i++)if(walk[i]&&env[N+i]>walk[i]+21&&4096-env[2*N+i]<walk[i]+230)wall[i]=1;
 // A deck is not allowed to hide the underlying machine. Check the entire
 // panel footprint including tread edges and the approach to each riser.
 for(let i=0;i<N;i++)if(walk[i]){
    const [x,y]=pt(i),u=X-s*x;
    if(mask[i]===1&&u<D-14){
       const swept=4096-env[2*N+i]<=walk[i]+230?env[N+i]:0;const v=Math.max(top[i],swept);
       if(v>walk[i]-8)clash.push([u,y,walk[i],v].map(Math.round));
       if(swept>walk[i]-8)wall[i]=1;
    }
 }
 const pass=new Uint8Array(N),rad=40/pitch;
 const kernel=[];
 for(let x=-rad;x<=rad;x++)for(let y=-rad;y<=rad;y++)if(x*x+y*y<=rad*rad)kernel.push(x+W*y);
 for(let i=0;i<N;i++)if(walk[i]&&!wall[i]){
    pass[i]=1;
    for(const offset of kernel){
       const j=i+offset;
       if(!walk[j]||wall[j]||Math.abs(walk[j]-walk[i])>40){pass[i]=0;break;}
    }
 }
 const starts=(x,y,n,m)=>{const a=[];for(let u=x-n;u<=x+n;u+=pitch)for(let v=y-m;v<=y+m;v+=pitch){
   const i=index(u,v);if(pass[i])a.push(i);
 }return a};
 const queue=starts(0,-w/2+75,65,12);
 const prev=new Int32Array(N).fill(-1);
 for(const i of queue)pass[i]=2;
 for(const i of queue)for(const j of [i-1,i+1,i-W,i+W]){
    if(pass[j]!==1||Math.abs(walk[i]-walk[j])>20)continue;
    prev[j]=i;pass[j]=2;queue.push(j);
 }
 const goals=[],targets=[];
 const check=(tag,x,y,dx,dy)=>{
   const goal=starts(x,y,dx,dy).find(i=>pass[i]===2);
   if(goal===undefined)goals.push(tag);
   else targets.push(goal);
 };
 check('front ladder',entry,-w/2+95,16,21);
 for(const [k,list] of [['dock',row.docks],['ladder',row.ladders]]){
   list.forEach(([x,y,z,yaw],i)=>{
      const a=yaw*Math.PI/180;
      check(k+(i+1),x-74*Math.cos(a),y-74*Math.sin(a),17,17);
   });
 }
 const pathTo=k=>{const path=[];while(k>=0){path.push([...pt(k),walk[k]]);k=prev[k];}return path.reverse()};
 if(process.argv.includes('--map='+id)){
   for(let y=Math.ceil(g.first/10)*10-30;y<Math.min(Y,(g.side?g.last+170:Math.max(g.entry+170,g.finish+110)));y+=10){
     let str='';for(let u=5;u<Math.min(id==='MineHead'?750:D+130,750);u+=10){let i=index((X-u)*s,y);
       str+=!walk[i]?' ':wall[i]?'#':pass[i]===2?'@':pass[i]?'o':walk[i]===400?'.':walk[i]===h?'_':'+';}
     console.log(y.toString().padStart(6),str);
   }
 }
 const connected=!goals.length;
 if(!connected||bad.length||clash.length)console.log(id,goals.join()||'ok',bad.length?'outside '+bad.length+' '+bad[0].join():'',clash.length?'blocked '+clash.length+' '+clash[0]+'..'+clash.at(-1):'',queue.length?Math.round(Math.max(...queue.map(i=>pt(i)[1]))):'');
 return {id,connected,goals,bounds:bad.length,overlap:clash.length,points:targets.length,
    route:connected?pathTo(targets[1]):[],peak:g.peak,level:g.h,flush:g.flush,
    distance:connected?targets.slice(1).map(i=>+(pitch*(pathTo(i).length-1)/100).toFixed(2)):[]};
}
for(const p of plans){
 if(selection.length&&!selection.includes(p.id))continue;
 const r=rows.find(r=>r.id===p.id);
 if(!r?.link){result.push({id:p.id,exception:!landing(p)?'No gallery':!r?'Single gallery':'Separate'});continue}
 result.push(route(p,r));
}
const pairs=result.filter(r=>!r.exception);
const failed=pairs.filter(r=>!r.connected||r.bounds||r.overlap);
console.log({roster:result.length,joined:pairs.length,walkable:pairs.filter(r=>r.connected).length,clear:pairs.length-failed.length});
if(!selection.length)fs.writeFileSync(path.join(work,draft?'test.json':'checked.json'),JSON.stringify(result));
if(failed.length)process.exitCode=1;
