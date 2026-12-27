'use strict';
// The process frame, not the envelope or the port count, determines bearing
// positions. A transverse ray finds the first solid chassis surface beneath
// each walkway. Reject pipe faces, narrow trim and the drive sweep.
const {M}=require('./frame-source.cjs'),{load}=require('./catwalk-space.cjs');
const {add,sub,mix,mul,len,unit,beam,rod,cyl,box,Z,X,Y}=M;
const thermal=/Furnace|Converter|Smelter|Heater|Boiler|Kiln|Cooler|Coke|Caster|Oven|Melttower|Alloypot|Castingwheel|Turbine/;
const rotating=/Reactor|Mixer|Still|Fraction|Cycl|Mill|Centrif|Condenser|Settler|Digester|Separator|Tower|Washdeck|HighMast/;
module.exports=function frameSteel(p,m,extensions){
 const {get,X:halfL,Y:halfW}=load(p),stats={front:[],returns:[],saddles:0};
 const hot=thermal.test(p.id),wet=rotating.test(p.id),rows=[new Map(),new Map()];
 // Record only intersections on the factory side of the mounting plate.
 for(const [a,b,c] of m.tri){
   const A=m.v[a],B=m.v[b],C=m.v[c],z0=Math.min(A[2],B[2],C[2]),z1=Math.max(A[2],B[2],C[2]);
   if(z1<4||z0>384||z1-z0<.1)continue;
   const tile=Math.floor(m.uv[a][0]*8)+8*Math.floor(m.uv[a][1]*8);
   for(let k=0;k<2;k++){
      const j=k^1,U=B[j]-A[j],V=C[j]-A[j],R=B[2]-A[2],S=C[2]-A[2],det=U*S-V*R;
      if(Math.abs(det)<.05)continue;
      const lo=Math.min(A[j],B[j],C[j]),hi=Math.max(A[j],B[j],C[j]);
      const record={A,B,C,lo,hi,U,V,R,S,det,tile};
      for(let z=Math.max(0,Math.floor(z0/50));z<=Math.min(7,Math.floor(z1/50));z++){
         if(!rows[k].has(z))rows[k].set(z,[]);
         rows[k].get(z).push(record);
      }
   }
 }
 function ray(k,q,z,sign,origin){
   let distance=Infinity,material=-1;
   for(const {A,B,C,lo,hi,U,V,R,S,det,tile} of rows[k].get(Math.floor(z/50))||[]){
     if(q<lo||q>hi)continue;
     const u=q-A[k^1],v=z-A[2],i=(u*S-v*V)/det,j=(U*v-R*u)/det;
     if(i<-.00001||j<-.00001||i+j>1.00001)continue;
     const d=sign*(A[k]+i*(B[k]-A[k])+j*(C[k]-A[k])-origin);
     if(d>=0&&d<distance){distance=d;material=tile;}
   }
   return {distance,material};
 }
 const loc=(k,q,x,z)=>k?[q,x,z]:[x,q,z];
 function tie(k,q,edge,sign,h,reach,seat=14){
   // A rigid seat must land on a flat patch at least as wide as its plate.
   for(const drop of seat===14?[62,99,141,183,221,266,313]:[56,78,100,121,149,165,187,210,229,255,277,294,315,345]){
     const z=h-drop;
     if(z<42)continue;
     const origin=edge-sign*44;
     const {distance:d,material}=ray(k,q,z,sign,origin);
     if(d<34||d>reach+44||![0,1,2,3,4,6,8,18,22].includes(material))continue;
     let fit=true;
     for(const t of [-seat,seat])for(const w of [1-seat,seat-1]){
       const hit=ray(k,q+t,z+w,sign,origin);
       if(Math.abs(hit.distance-d)>1.5)fit=false;
     }
     if(!fit)continue;
     for(let l=0;l<d&&fit;l+=7)for(const t of [-12,0,12]){
        const [x,y]=loc(k,q+t,origin+sign*l,z);
        if(get(h===400?12:h===300?13:14,x,y)&14)fit=false;
     }
     if(!fit)continue;
     return {k,q,edge,sign,h,z,target:origin+sign*d,seat};
   }
 }
 function anchor(o,rear){
   const {k,q,edge,sign,h,z,target,seat}=o;
   const offset=(r,t=0,d=0)=>loc(k,q+t,target-r*sign,z+d);
   const dir=k?Y:X,A=offset(7),B=loc(k,q,edge-44*sign,z);
   // Bolts secure the cheek plates, with collars on the exposed side.
   const span=seat*2+10;
   box(...offset(3),k?span:8,k?8:span,span-2,hot?3:2,2);
   for(const y of [2-seat,seat-2])for(const d of [3-seat,seat-3]){
      cyl(offset(8,y,d),3.2,3,1,dir,10);
      cyl(offset(10,y,d),2.4,4,4,dir,6);
   }
   const foot=[B[0],B[1],h-22];
   beam(A,B,14,16,2,1.5);
   beam(B,foot,16,19,3,1.4);
   const brace=mix(A,B,.66);
   beam(brace,foot,11,13,hot?6:3,1);
   box(...foot,k?28:37,k?37:28,12,3,2);
   (rear?stats.returns:stats.front).push(o);
 }
 function apron(a,b){
   const L=len(sub(b,a));
   if(L<6)return;
   beam(add(a,[0,0,-23]),add(b,[0,0,-23]),14,16,1);
   beam(add(a,[0,0,-32]),add(b,[0,0,-32]),20,5,hot?3:2);
 }
 function main(inside,outside){
   const first=inside[0][0],last=inside.at(-1)[0];
   const sample=(points,x)=>{
      const j=Math.max(1,points.findIndex(p=>p[0]>=x)),a=points[j-1],b=points[j];
      return mix(a,b,(x-a[0])/(b[0]-a[0]));
   };
   for(let i=1;i<inside.length;i++){
      apron(inside[i-1],inside[i]);apron(outside[i-1],outside[i]);
   }
   // Integral stringers under the inlet, console and ladder bays. Anchor
   // to structural faces where they exist. Open spans use paired knees.
   const count=Math.max(3,Math.ceil((last-first)/(hot?222:244)));
   for(let i=0;i<count;i++){
      const base=first+64+(last-first-128)*i/(count-1);
      let x=base,bearing=null;
      for(const offset of [0,28,-28,54,-54,80,-80]){
         const test=base+offset;
         if(test<first+32||test>last-32)continue;
         const inner=sample(inside,test);
         const seat=tie(1,test,inner[1],1,400,wet?320:252)||tie(1,test,inner[1],1,400,390,10);
         if(seat){x=test;bearing=seat;break;}
      }
      const f=sample(outside,x),g=sample(inside,x);
      const A=add(f,[0,10,-24]),B=add(g,[0,-10,-24]);
      beam(A,B,21,17,3,2);
      if(bearing){
        anchor(bearing,false);
        const top=[x,g[1]-44,375];
        beam([x,g[1]-44,bearing.z],mix(A,top,.15),13,12,2,1);
      }else{
        // This bay has no safe horizontal bearing. Use a vertical shoe
        // tucked under its own beam. Never place it in a moving envelope.
        let post;
        for(const t of [.76,.54,.32,.18]){
           const v=mix(A,B,t);
           if([-20,0,20].every(a=>[-20,0,20].every(b=>!(get(12,v[0]+a,v[1]+b)&14)))){post=v;break;}
        }
        if(!post)continue;
        const [a,b]=post;
        box(a,b,191,23,23,376,2,2);
        box(a,b,12,43,47,22,1,3);
        box(a,b,34,31,32,24,3,2);
        box(a,b,359,31,34,29,3,2);
        beam([a,b,249],mix(A,B,.12),14,14,hot?6:3,2);
        stats.saddles++;
      }
   }
   // The outside of a return is already carried on feet. Its transverse
   // beams terminate on the actual process skid, not on the electrical post.
   for(const r of extensions){
     const {s,t,h,U,V,a,b,start=0,straight}=r;
     const targets=[];
     function bay(k,l,u,e,small=false){
       const sign=k?-t:-s,edge=k?t*(halfW-e):s*(halfL-e);
       for(let q=l+44;q<=u-36;q+=small?17:36){
          const x=k?s*(halfL-q):t*(halfW-q);
          if(k&&Math.abs(x)<140)continue;
          const seat=tie(k,x,edge,sign,h,small?505:440,small?10:14);
          if(seat){
             const [X,Y]=loc(k,x,seat.target,0);
             if(Math.abs(X)<110&&Y>halfW-168)continue;
             targets.push(seat);
          }
       }
     }
     bay(1,straight?start:a,U,b);
     if(!straight)bay(0,b,V,a);
     if(targets.length<3){
        if(!straight)bay(1,0,a,V,true);
        bay(0,0,b,U,true);
        if(targets.length<2){
          bay(1,straight?start:a,U,b,true);
          if(!straight)bay(0,b,V,a,true);
        }
     }
     const fitted=[];
     for(const seat of targets.sort((u,v)=>Math.abs(u.edge-u.target)-Math.abs(v.edge-v.target))){
        if(fitted.length===4)break;
        if(fitted.some(v=>Math.hypot(...sub(loc(v.k,v.q,v.edge,0),loc(seat.k,seat.q,seat.edge,0)))<194))continue;
        anchor(seat,true);fitted.push(seat);
     }
   }
 }
 return {main,stats};
}
