'use strict';
// A fabricated sheet has constant weave, even where unequal panel ends
// run into a curved vessel. Cut each lattice on the same world-space pitch.
module.exports=function grating(M,P){
 const {mix,len,sub,face,Z}=M,pitch=102;
 const clip=(poly,k,d,sign)=>poly.flatMap((q,i)=>{
   const p=poly[(i+1)%poly.length],f=sign*(q[k]-d),g=sign*(p[k]-d),out=f>=0?[q]:[];
   if(f*g<0)out.push(mix(q,p,f/(f-g)));
   return out;
 });
 const lo=[0,1].map(i=>Math.floor(Math.min(...P.map(q=>q[i]))/pitch)*pitch);
 const hi=[0,1].map(i=>Math.max(...P.map(q=>q[i])));
 for(let x=lo[0];x<hi[0];x+=pitch)for(let y=lo[1];y<hi[1];y+=pitch){
   let poly=P.map(([u,v,z])=>[u,v,z+.32]);
   for(const [k,off] of [[0,x],[1,y]])poly=clip(clip(poly,k,off+1.6,1),k,off+pitch-1.6,-1);
   poly=poly.filter((q,i)=>len(sub(q,poly[(i+1)%poly.length]))>1.1);
   for(let j=2;j<poly.length;j++){
      const pts=[poly[0],poly[j-1],poly[j]];
      const area=M.cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))[2];
      if(Math.abs(area)<1.5)continue;
      face(pts,25,Z,pts.map(([u,v])=>[(u-x)/pitch,(v-y)/pitch]));
   }
 }
}
