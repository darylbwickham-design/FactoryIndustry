'use strict';
// Load the complete body including the renewed front platform. Check a
// walkable link from its dock to its ladder. The sweep mask includes only
// moving parts from the previous inspection, whose origins are unchanged.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {load,plans,landing}=require('./catwalk-space.cjs');
const {work:stage,base}=require('./frame-source.cjs');
const work=process.argv.includes('--trial')?path.join(stage,'trial'):stage;
const rows=require(path.join(work,'index.json')),draft=process.argv.includes('--draft');
const failures=[],preview=[];
const half=(x)=>{
 if(!x)return x;
 const exponent=Math.floor(Math.log2(Math.abs(x)));
 const factor=Math.pow(2,10-exponent);
 return Math.round(x*factor)/factor;
};
function processDeck(r){
 const id=r.id,p=plans.find(p=>p.id===id),{X,Y,get}=load(p);
 const {w,entry}=landing(p);
 const rows=Y/5,width=X/5;
 const index=(x,y)=>Math.floor((x+X)/10)+Math.floor((y+Y)/10)*width;
 const floor=new Uint8Array(width*rows),rail=new Uint8Array(width*rows),pass=new Uint8Array(width*rows);
 const raw=JSON.parse(fs.readFileSync(path.join(work,'Raw',r.name+'.json')));
 const b=draft?null:fs.readFileSync(path.join(base,'Author/Saved/IndustryInspection',r.name+'.bin'));
 const n=draft?raw.v.length:b.readUInt32LE(),count=draft?raw.tri.length*3:b.readUInt32LE(4);
 const v=draft?new Float32Array(n*8):new Float32Array(b.buffer,b.byteOffset+8,n*8);
 const idx=draft?Uint32Array.from(raw.tri.flat()):new Uint32Array(b.buffer,b.byteOffset+8+n*32,count);
 if(draft)for(let i=0;i<n;i++){v.set(raw.v[i],i*8);v.set(raw.n[i],i*8+3);v.set(raw.uv[i].map(half),i*8+6);}
 assert.equal(count,r.triangles*3,id);assert(v.every(Number.isFinite),id);
 let warped=0,measured=0,degenerate=0;
 const middle=[0,-w/2];let deckArea=0;
 for(let i=0;i<count;i+=3){
    const a=8*idx[i],b=8*idx[i+1],c=8*idx[i+2];
    const top=Math.max(v[a+2],v[b+2],v[c+2]),bot=Math.min(v[a+2],v[b+2],v[c+2]);
    if(top<399.9||bot>629)continue;
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(top-400.32)<.02&&Math.abs(top-bot)<.02&&Math.floor(8*v[a+6])+8*Math.floor(8*v[a+7])===25){
      measured++;
      const uv=(v[b+6]-v[a+6])*(v[c+7]-v[a+7])-(v[c+6]-v[a+6])*(v[b+7]-v[a+7]);
      if(!uv)degenerate++;
      const scale=Math.abs(uv/det)*(102*8/.9)**2;
      if(Math.abs(det)>48&&Math.abs(scale-1)>.2)warped++;
      deckArea+=Math.abs(det)*.5;
    }
    const l=10*Math.floor(Math.min(ax,bx,cx)/10),e=Math.max(ax,bx,cx);
    const d=10*Math.floor(Math.min(ay,by,cy)/10),t=Math.max(ay,by,cy);
    if(d>middle[1]+820||t<middle[1]-4)continue;
    for(let y=d;y<=t;y+=10)for(let x=l;x<=e;x+=10){
       const k=index(x+5,y+5);
       if(top>416){
          // A diagonal handrail is narrow. Test triangle/voxel overlap
          // on the three additional separating axes.
          const outside=(i,j,u,w,a,b)=>{
             const dx=u-i,dy=w-j;
             const off=dx*(y+5-j)-dy*(x+5-i),far=dx*(b-j)-dy*(a-i);
             const pad=5*(Math.abs(dx)+Math.abs(dy));
             return off+pad<Math.min(0,far)||off-pad>Math.max(0,far);
          };
          if(!outside(ax,ay,bx,by,cx,cy)&&!outside(bx,by,cx,cy,ax,ay)&&!outside(cx,cy,ax,ay,bx,by))rail[k]=1;
          continue;
       }
       if(bot<399.99||Math.abs(det)<.0001)continue;
       const u=((x+5-ax)*(cy-ay)-(y+5-ay)*(cx-ax))/det;
       const f=((bx-ax)*(y+5-ay)-(by-ay)*(x+5-ax))/det;
       if(u>=-1e-5&&f>=-1e-5&&u+f<=1.00001)floor[k]=1;
    }
 }
 if(['Castingwheel','Washdeck','DPRailServiceDepot'].includes(id))require('./frame-sweep.cjs')(id,X,Y,-w/2,width,floor,rail);
 else for(let i=0;i<pass.length;i++)if(floor[i]){
   const x=i%width*10-X+5,y=Math.floor(i/width)*10-Y+5;
   if(get(0,x,y)&2)rail[i]=1;
 }
 for(let i=0;i<pass.length;i++)if(floor[i]){
   pass[i]=1;
   for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++)if(j*j+k*k<=16&&(!floor[i+j+k*width]||rail[i+j+k*width]))pass[i]=0;
 }
 const opening=(x,y,dx,dy)=>{
   const arr=[];
   for(let a=x-dx;a<=x+dx;a+=5)for(let b=y-dy;b<=y+dy;b+=5)if(pass[index(a,b)])arr.push(index(a,b));
   return [...new Set(arr)];
 };
 const dock=opening(0,-w/2+79,65,15),ladder=opening(entry,-w/2+95,14,20);
 const queue=dock.slice();
 for(let i of queue)pass[i]=2;
 for(const i of queue)for(let j of [i-1,i+1,i+width,i-width])if(pass[j]===1){pass[j]=2;queue.push(j);}
 if(process.argv.includes('--map='+id)){
   let xs=Math.min(entry,0)-90,xe=Math.max(entry,0)+90;
   for(let y=middle[1]+365;y>middle[1];y-=10){
     let line='';
     for(let x=xs;x<=xe;x+=10){const i=index(x,y);line+=rail[i]?'#':ladder.includes(i)?'@':pass[i]===2?'o':pass[i]?'x':floor[i]?'.':' ';}
     console.log(line);
   }
 }
 const result={id,grateTriangles:measured,grateM2:deckArea/1e4,warped,degenerate,dock:dock.length,ladder:ladder.length,connected:ladder.some(i=>pass[i]===2)};
 if(!result.connected||!measured||warped||degenerate){console.log(id,measured,warped,degenerate,result.dock,result.ladder,result.connected);failures.push(id);}
 preview.push(result);
}
const pick=process.argv.slice(2).filter(t=>!t.startsWith('--'));
for(const r of rows)if(!pick.length||pick.includes(r.id))processDeck(r);
console.log(preview.length,'front decks',failures.length,'requiring inspection');
if(!pick.length)fs.writeFileSync(path.join(work,draft?'draft-floor.json':'floor.json'),JSON.stringify(preview,null,2));
if(failures.length)process.exitCode=1;

