'use strict';
// The alloy line casts several shapes. Keep their markings and spacing.
// Each product is fully formed before it is pushed out of the split die.
module.exports=({M})=>{
 const {Z,O,box,cyl,turn,face,extract}=M;
 function drives(){
   const result={};
   const make=(n,fn)=>result['SM_Drive_Alloypot_'+n]=extract(fn);
   const jet=(h,r,reach)=>{
      const point=(j,k)=>{
         const u=j/26,v=2*Math.PI*k/22;
         const y=-reach*(1-(1-u)**2);
         const R=r*(1-.36*Math.sqrt(u))*(1+.022*Math.sin(j*.86+2*v));
         return [R*Math.cos(v),y+R*.79*Math.sin(v),-h*u];
      };
      for(let k=0;k<22;k++){
         for(let j=0;j<26;j++)face([point(j,k),point(j+1,k),point(j+1,k+1),point(j,k+1)],14);
         for(let j of [0,26])face([point(j,k),point(j,k+1),[0,j?-reach:0,j?-h:0]],14,j?[0,0,-1]:Z);
      }
   };
   for(const n of [0,11]){
     make(n+8,()=>jet(154,n?12.8:15.4,32));
     make(n+11,()=>jet(n?120:122,n?9.5:11.2,0));
     make(n+10,()=>{
        const flow=n?-1:1;
        // A dished film extends down the inclined channel. Do not put a
        // square beam of orange material over the steel side cheeks.
        const p=(i,j)=>{
          const a=Math.PI*2*j/24,d=i/24;
          return [flow*206*d,(22-2*d)*Math.cos(a),6+5.65*Math.sin(a)+.45*Math.sin(d*19+a)];
        };
        for(let i=0;i<24;i++)for(let j=0;j<24;j++){
           const v=[p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j)];
           face(n?v.reverse():v,14);
        }
        for(let i of [0,24])for(let j=0;j<24;j++)face([p(i,j),p(i,j+1),[flow*206*i/24,0,6]],14,[flow*(i?1:-1),0,0]);
     });
     for(const j of [9,12])make(j+n,()=>{
         const r=(j===9?25:17)*(n?.83:1);
         turn(O,Z,[[-1,0],[-1,r*.98],[1,r],[3,r*.77],[6,r*.49],[5,r*.27],[4,0]],14,36);
     });
   }
   make(24,()=>box(0,0,19,147.7,82.2,38,14,4));
   return result;
 }
 function tracks(rows){
   const get=n=>rows.find(r=>r.part.endsWith('_'+n)).keys;
   for(let i=631;i<750;i++){
      const wet=get(24)[i];
      wet[0]=0;wet[7]=wet[8]=wet[9]=4096;
      for(let j=25;j<=29;j++){
         const k=get(j)[i];k[7]=k[8]=k[9]=0;
      }
   }
 }
 return {tracks,drives};
};
