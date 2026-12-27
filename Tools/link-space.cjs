'use strict';
// A topographic survey in machine space. Use the frozen two-gallery editor
// readback, including the actual lane fittings and moving envelopes.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),pose=require('./inspect-pose.cjs');
const {plans,landing}=require('./catwalk-space.cjs'),{M,art}=require('./foundry.cjs');
const layout=require(path.join(art,'access.cjs')).layout;
const root=path.resolve(__dirname,'../.qa'),work=path.join(root,'links');
const before=path.join(work,'before'),pitch=5;
const hull=fs.readFileSync(path.resolve(__dirname,'../Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
function ends(p){
 const plan=layout(landing(p));let ends;
 const frame=(i,o)=>{ends=[0,i.length-1].map(j=>[o[j][0],o[j][1],i[j][1]])};
 frame.depot=p.id==='DPRailServiceDepot';
 M.extract(()=>require('./decks.cjs')({M,frame})(p,plan));
 return ends;
}
function volume(p){
 return [...hull.split('TEXT("'+p.id+'")')[1].split('return;')[0].matchAll(/Add\(([-\d,]+)\)/g)].map(m=>m[1].split(',').map(Number));
}
function points(buf,state){
 const n=buf.readUInt32LE(),nt=buf.readUInt32LE(4),src=new Float32Array(buf.buffer,buf.byteOffset+8,n*8);
 const tri=new Uint32Array(buf.buffer,buf.byteOffset+8+n*32,nt),v=new Float32Array(n*3);
 const {p,q,s}=state,[a,b,c,d]=q;
 for(let i=0;i<n;i++){
   const x=src[i*8]*s[0],y=src[i*8+1]*s[1],z=src[i*8+2]*s[2];
   const u=2*(b*z-c*y),t=2*(c*x-a*z),w=2*(a*y-b*x);
   v[i*3]=x+d*u+b*w-c*t+p[0];
   v[i*3+1]=y+d*t+c*u-a*w+p[1];
   v[i*3+2]=z+d*w+a*t-b*u+p[2];
 }
 return {v,tri};
}
// Conservative triangle / cell overlap on both grid axes and three edge normals.
function project(v,tri,X,Y,mark,minZ=0,maxZ=850,step=pitch){
 const W=2*X/step,H=2*Y/step;
 for(let i=0;i<tri.length;i+=3){
   const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
   const bottom=Math.min(v[a+2],v[b+2],v[c+2]),top=Math.max(v[a+2],v[b+2],v[c+2]);
   if(top<minZ||bottom>maxZ)continue;
   const ax=(v[a]+X)/step,ay=(v[a+1]+Y)/step,bx=(v[b]+X)/step,by=(v[b+1]+Y)/step,cx=(v[c]+X)/step,cy=(v[c+1]+Y)/step;
   const l=Math.max(0,Math.floor(Math.min(ax,bx,cx))),r=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)));
   const d=Math.max(0,Math.floor(Math.min(ay,by,cy))),t=Math.min(H-1,Math.floor(Math.max(ay,by,cy)));
   const outside=(x,y,i,j,u,w,a,b)=>{
      const dx=u-i,dy=w-j,pad=.5*(Math.abs(dx)+Math.abs(dy));
      const off=dx*(y+.5-j)-dy*(x+.5-i),far=dx*(b-j)-dy*(a-i);
      return off+pad<Math.min(0,far)||off-pad>Math.max(0,far);
   };
   for(let y=d;y<=t;y++)for(let x=l;x<=r;x++){
     if(outside(x,y,ax,ay,bx,by,cx,cy)||outside(x,y,bx,by,cx,cy,ax,ay)||outside(x,y,cx,cy,ax,ay,bx,by))continue;
     mark(y*W+x,bottom,top,a,b,c,x+.5,y+.5,ax,ay,bx,by,cx,cy);
   }
 }
}
function survey(p){
 const {id}=p,X=p.length/2,Y=p.width/2,W=2*X/pitch,H=2*Y/pitch;
 const {group,buffers}=JSON.parse(fs.readFileSync(path.join(before,id+'.js'),'utf8').slice(8,-2));
 const env=new Uint16Array(W*H*3),fixed=(k,lo,hi)=>{env[k]=Math.max(env[k],Math.ceil(hi))};
 for(const part of group){
    if(part.name==='AccessExtension')continue;
    const buf=zlib.gunzipSync(Buffer.from(buffers[part.mesh],'base64'));
    if(!part.track&&!part.drive){
       const {v,tri}=points(buf,part);
       project(v,tri,X,Y,fixed);
       continue;
    }
    const jobs=new Set([part.track?.jobs[0]||'']);
    if(part.heading){jobs.add(part.heading.header[0]);jobs.add('')}
    for(const job of jobs)for(let i=0;i<=96;i++){
       const state=pose(part,i/96,job);if(!state)continue;
       const {v}=points(buf,state);
       let l=Infinity,d=Infinity,r=-Infinity,t=-Infinity,top=0,bot=Infinity;
       for(let j=0;j<v.length;j+=3){
         l=Math.min(l,v[j]);r=Math.max(r,v[j]);d=Math.min(d,v[j+1]);t=Math.max(t,v[j+1]);top=Math.max(top,v[j+2]);bot=Math.min(bot,v[j+2]);
       }
       if(bot>850||top<1)continue;
       for(let y=Math.max(0,Math.floor((Y+d)/pitch));y<=Math.min(H-1,(Y+t)/pitch);y++)
         for(let x=Math.max(0,Math.floor((X+l)/pitch));x<=Math.min(W-1,(X+r)/pitch);x++){
            const k=(H+y)*W+x;env[k]=Math.max(env[k],Math.ceil(top));env[k+W*H]=Math.max(env[k+W*H],Math.ceil(4096-bot));
         }
    }
 }
 fs.writeFileSync(path.join(work,id+'.bin'),Buffer.from(env.buffer));
}
function read(p){
 const b=fs.readFileSync(path.join(work,p.id+'.bin')),env=new Uint16Array(b.buffer,b.byteOffset,b.byteLength/2);
 const X=p.length/2,Y=p.width/2,W=2*X/pitch,H=2*Y/pitch;
 const get=(x,y,k=0)=>{
   if(Math.abs(x)>=X||Math.abs(y)>=Y)return 9999;
   const i=Math.floor((x+X)/pitch)+Math.floor((y+Y)/pitch)*W;
   return k===1?env[i]:k===2?env[W*H+i]:Math.max(env[i],env[W*H+i]);
 };
 return {X,Y,W,H,get,env};
}
if(require.main===module){
 fs.mkdirSync(before,{recursive:true});
 if(process.argv.includes('--freeze')){
   for(const f of fs.readdirSync(path.join(root,'frame/preview')).filter(f=>/\.(js|json)$/.test(f)))
     fs.copyFileSync(path.join(root,'frame/preview',f),path.join(before,f),fs.constants.COPYFILE_EXCL);
   for(const f of fs.readdirSync(path.join(root,'frame/preview')).filter(f=>f.endsWith('.png')))
     fs.copyFileSync(path.join(root,'frame/preview',f),path.join(before,f),fs.constants.COPYFILE_EXCL);
   for(const f of ['frame/index.json','walk/index.json','walk/import.json','frame/import.json'])
     fs.copyFileSync(path.join(root,f),path.join(work,f.replace('/','-')),fs.constants.COPYFILE_EXCL);
 }
 const ids=process.argv.slice(2).filter(a=>!a.startsWith('--'));
 for(const p of plans)if(!ids.length||ids.includes(p.id)){
    survey(p);console.log(p.id);
 }
}
module.exports={work,root,before,plans,landing,ends,volume,read,project,points,pitch};
