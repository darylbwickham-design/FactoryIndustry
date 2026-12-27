'use strict';
// Measure the occupied volume from the actual LOD0s. 10 cm cells include
// all intersected triangles, plus the moving assembly boxes at sampled poses.
const fs=require('node:fs'),path=require('node:path'),pose=require('./inspect-pose.cjs');
const root=path.join(__dirname,'../.qa'),qa=path.join(root,'walk'),{plans}=require('./grid_layout.json');
const dir=path.join(root,'Author/Saved/IndustryInspection');
const {landing}=require('./refit.cjs');
fs.mkdirSync(qa,{recursive:true});
const planes=[[380,631],[301,379.99],[2,300.99],[402,631],[401,509],[215,379.99],[280,534],[200,279.99],[1,199.99],[180,434],[420,631],[350,379.99],[1,379.99],[1,279.99],[1,179.99]];
function raster(p){
 const X=p.length/2,Y=p.width/2,w=X/5,h=Y/5,maps=planes.map(()=>Buffer.alloc(w*h));
 function mark(k,l,b,r,t,v){
    if(l>=X||b>=Y||r<=-X||t<=-Y)return;
    l=Math.max(0,Math.floor((X+l)/10));b=Math.max(0,Math.floor((Y+b)/10));
    r=Math.min(w-1,Math.floor((X+r)/10));t=Math.min(h-1,Math.floor((Y+t)/10));
    const m=maps[k];for(let y=b;y<=t;y++)for(let x=l;x<=r;x++)m[y*w+x]|=v;
 }
 function sweep(minx,miny,minz,maxx,maxy,maxz,v){
    for(let k=0;k<planes.length;k++)if(minz<=planes[k][1]&&maxz>=planes[k][0])mark(k,minx,miny,maxx,maxy,v);
 }
 const data=fs.readFileSync(path.join(root,'early/preview',p.id+'.js'),'utf8');
 const {group}=JSON.parse(data.slice(8,-2));
 const transform=(x,y,z,{p,q,s})=>{
    x*=s[0];y*=s[1];z*=s[2];
    const [a,b,c,d]=q,u=2*(b*z-c*y),v=2*(c*x-a*z),w=2*(a*y-b*x);
    return [x+d*u+b*w-c*v+p[0],y+d*v+c*u-a*w+p[1],z+d*w+a*v-b*u+p[2]];
 };
 for(const part of group){
    if(part.name==='AccessExtension')continue;
    const b=fs.readFileSync(path.join(dir,part.mesh+'.bin')),n=b.readUInt32LE(),nt=b.readUInt32LE(4);
    const source=new Float32Array(b.buffer,b.byteOffset+8,n*8),tri=new Uint32Array(b.buffer,b.byteOffset+8+n*32,nt);
    if(part.track||part.drive){
       const bb=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
       for(let i=0;i<n;i++)for(let j=0;j<3;j++){const x=source[8*i+j];bb[j]=Math.min(bb[j],x);bb[j+3]=Math.max(bb[j+3],x)}
       const jobs=new Set([part.track?.jobs[0]||'']);
       if(part.heading){jobs.add(part.heading.header[0]);jobs.add('');}
       for(const job of jobs)for(let i=0;i<=96;i++){
          const state=pose(part,i/96,job);if(!state)continue;
          const points=Array.from({length:8},(_,i)=>transform(bb[i&1?0:3],bb[i&2?1:4],bb[i&4?2:5],state));
          const bounds=Array.from({length:6},(_,j)=>(j<3?Math.min:Math.max)(...points.map(pt=>pt[j%3])));
          sweep(...bounds,2);
       }
       continue;
    }
    const pos=new Float32Array(n*3);
    for(let i=0;i<n;i++)pos.set(transform(source[8*i],source[8*i+1],source[8*i+2],part),3*i);
    for(let i=0;i<nt;i+=3){
      const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2],min=Math.min(pos[a+2],pos[b+2],pos[c+2]);if(min>631)continue;
      sweep(Math.min(pos[a],pos[b],pos[c]),Math.min(pos[a+1],pos[b+1],pos[c+1]),min,Math.max(pos[a],pos[b],pos[c]),Math.max(pos[a+1],pos[b+1],pos[c+1]),Math.max(pos[a+2],pos[b+2],pos[c+2]),1);
    }
 }
 // Leave a vertical service opening for the power socket, and protect
 // the belt and pipe approach corridors even below the walking surface.
 sweep(-68,Y-144,270,68,Y,640,4);
 for(const t of p.slots){
    const [x,y,z]=t.pin;
    sweep(x-112,y-112,1,x+112,y+112,z+128,4);
 }
 const out=Buffer.concat(maps);
 fs.writeFileSync(path.join(qa,p.id+'.bin'),out);
}
function load(p){
 const X=p.length/2,Y=p.width/2,w=X/5,h=Y/5,m=fs.readFileSync(path.join(qa,p.id+'.bin'));
 const get=(k,x,y)=>x< -X||y< -Y||x>=X||y>=Y?8:m[k*w*h+Math.floor((Y+y)/10)*w+Math.floor((X+x)/10)];
 const area=(k,l,b,r,t)=>{
   for(let y=b;y<t;y+=10)for(let x=l;x<r;x+=10)if(get(k,x,y))return false;
   return true;
 };
 return {X,Y,get,area};
}
if(require.main===module){
 const select=process.argv.slice(2).filter(x=>!x.startsWith('--'));let num=0;
 for(const p of plans){
   if(select.length&&!select.includes(p.id))continue;
   if(!process.argv.includes('--existing'))raster(p);
   const {X,Y,get,area}=load(p);
   if(process.argv.includes('--show')){
      console.log(p.id,X,Y);
      for(let y=Y-20;y> -Y;y-=50){
         let s='';
         for(let x=-X+20;x<X;x+=50){let v=get(0,x,y);s+=v&4?'P':v&2?'*':v?'#':get(1,x,y)?'+':get(2,x,y)?'.':' '}
         console.log(('    '+y).slice(-5),s);
      }
   }
   num++;
 }
 console.log(num,'building masks');
}
module.exports={load,qa,plans,landing};


