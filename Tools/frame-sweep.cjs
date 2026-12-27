'use strict';
// Narrow-phase sweep for mechanisms whose rotating AABBs shadow the deck.
// Keep the full 97 samples. Clip each moving triangle to the player-height
// slab before projecting it to the 10 cm occupancy grid.
const path=require('node:path'),fs=require('node:fs'),zip=require('node:zlib');
const pose=require('./inspect-pose.cjs');
module.exports=function sweep(id,X,Y,plane,width,floor,rail){
 const js=fs.readFileSync(path.join(__dirname,'../.qa/early/preview',id+'.js'),'utf8');
 const {group,buffers}=JSON.parse(js.slice(8,-2));
 const max=plane+760;
 function clip(poly,z,sign){
    const out=[];
    for(let i=0;i<poly.length;i++){
       const p=poly[i],q=poly[(i+1)%poly.length],a=sign*(p[2]-z),b=sign*(q[2]-z);
       if(a>=0)out.push(p);
       if(a*b<0){const f=a/(a-b);out.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,z]);}
    }
    return out;
 }
 for(const part of group.filter(p=>p.track||p.drive)){
   const buf=zip.gunzipSync(Buffer.from(buffers[part.mesh],'base64'));
   const nv=buf.readUInt32LE(),ni=buf.readUInt32LE(4);
   const src=new Float32Array(buf.buffer,buf.byteOffset+8,nv*8),idx=new Uint32Array(buf.buffer,buf.byteOffset+8+nv*32,ni);
   const v=new Float32Array(nv*3);
   for(let m=0;m<=96;m++){
      const state=pose(part,m/96,part.track?.jobs[0]||'');
      if(!state)continue;
      const {p,q,s}=state,[a,b,c,d]=q;
      let minY=Infinity,minZ=Infinity,maxZ=-Infinity;
      for(let i=0;i<nv;i++){
        const x=src[i*8]*s[0],y=src[i*8+1]*s[1],z=src[i*8+2]*s[2];
        const u=2*(b*z-c*y),t=2*(c*x-a*z),w=2*(a*y-b*x);
        v[i*3]=x+d*u+b*w-c*t+p[0];
        v[i*3+1]=y+d*t+c*u-a*w+p[1];
        v[i*3+2]=z+d*w+a*t-b*u+p[2];
        minY=Math.min(minY,v[i*3+1]);minZ=Math.min(minZ,v[i*3+2]);maxZ=Math.max(maxZ,v[i*3+2]);
      }
      if(minY>max||maxZ<416||minZ>629)continue;
      for(let j=0;j<ni;j+=3){
        const i=3*idx[j],b=3*idx[j+1],c=3*idx[j+2];
        if(Math.min(v[i+1],v[b+1],v[c+1])>max||Math.max(v[i+2],v[b+2],v[c+2])<416||Math.min(v[i+2],v[b+2],v[c+2])>629)continue;
        const poly=clip(clip([i,b,c].map(k=>[v[k],v[k+1],v[k+2]]),416,1),629,-1);
        if(!poly.length)continue;
        const x=poly.map(q=>q[0]),y=poly.map(q=>q[1]);
        const l=Math.floor((Math.min(...x)+X)/10),r=Math.floor((Math.max(...x)+X)/10);
        const t=Math.floor((Math.max(...y)+Y)/10),f=Math.floor((Math.min(...y)+Y)/10);
        for(let j=f;j<=t;j++)for(let k=l;k<=r;k++){
            const n=width*j+k;
            if(floor[n])rail[n]=1;
        }
      }
   }
 }
};

