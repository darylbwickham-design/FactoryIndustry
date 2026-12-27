'use strict';
// A drop gate at the delivery end closes BEFORE the stream starts. The
// pusher is the upstream dam. The solid and melt share the same mould.
module.exports=({M})=>{
 const {X,Y,Z,O,box,face,cyl,turn,ring,rod,pipe,extract,unit,sub,cross,add,mul}=M;
 const ease=(v,a,b)=>{v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)};
 const floor=414.5,top=549,H=35;
 function fixed(){
    for(const s of [-1,1]){
      // Tool steel cheek liners and their water jackets.
      const y=-293+s*35.6;
      box(151,y,434.1,126,5.8,40,1,1);
      box(151,y+s*3.5,449,131,6,10,3,1);
      box(151,y+s*9,433,137,11,32,2,2);
      for(const x of [102,146,196])cyl([x,y+s*16,434],5,6,3,Y,8,0,.6);
      pipe([[92,y+s*12,430],[92,y+s*23,430],[92,y+s*23,408],[204,y+s*23,408],[204,y+s*23,429],[204,y+s*13,429]],3.5,10,2.25,16);
      for(const x of [92,204])cyl([x,y+s*16,429],6,10,3,Y,12);
      // Wear guides for the guillotine.
      box(218,y,411,19,10,83,2,2);
      box(218,y+s*5,407,10,7,69,4,1);
    }
    // Refractory taper ending in an actual annular outlet.
    turn([156,-293,549],Z,[[-1,10],[-1,13],[2,16],[8,16],[11,23],[16,24],[16,10],[-1,10]],18,48);
    cyl([156,-293,560],23.6,6,2,Z,48,12,1);
    cyl([156,-293,551],10,3,0,Z,40);
    // Side liners leave the entire lowering platform clear.
    for(const s of [-1,1])box(324,-293+s*45,347,139,11,88,2,3);
 }
 // Continuous contour shared by the last liquid sample and first solid.
 function billet(x){
   const loops=[[0,56,29,5],[2,59.7,31.9,6],[29,59.7,31.9,6],[32,58.5,31,5],[34.4,56,29,4],[35,54,27,4],[34.74,45,21,3]];
   const pts=loops.map(([z,a,b,r])=>Array.from({length:40},(_,i)=>{
       const j=Math.floor(i/10),t=(j+i%10/9)*Math.PI/2;
       return [x+(j===0||j===3?a-r:r-a)+r*Math.cos(t),(j<2?b-r:r-b)+r*Math.sin(t),z];
   }));
   const uv=p=>[(p[0]-x+60)/120,(p[1]+32)/64];
   for(const [row,dir] of [[pts[0],[0,0,-1]],[pts.at(-1),Z]]){
     for(let i=0;i<40;i++){
        const f=[row[i],row[(i+1)%40],[x,0,row[0][2]]];
        face(f,3,dir,f.map(uv));
     }
   }
   for(let j=1;j<pts.length;j++)for(let i=0;i<40;i++){
      const k=(i+1)%40,a=pts[j-1],b=pts[j];
      const n=t=>unit(cross(sub(a[(t+1)%40],a[(t+39)%40]),sub(b[t],a[t])));
      face([a[i],a[k],b[k],b[i]],3,[n(i),n(k),n(k),n(i)]);
   }
 }
 function drives(){
   const g={};
   function make(i,f){g['SM_Drive_Hearth_'+i]=extract(f)}
   make(6,()=>{
     // Free-falling metal. The neck contracts below the lip, with a
     // rounded leading edge instead of a flat ended cylinder.
     const p=[[-134.5,0],[-134,2],[-132.3,4],[-129,4.9]];
     for(let i=0;i<=44;i++){
       const z=-127+128*i/44;
       p.push([z,9.5/Math.pow(1-z/12,.25)+.14*Math.sin(i*.8)]);
     }
     turn(O,Z,[...p,[1,0]],3,40);
   });
   make(7,()=>{
     box(60,0,17,11,65,43,1,1.2);box(60,0,38,12,65,4,4,.7);
     box(67,0,17,7,49,40,2,1);
     for(const s of [-1,1])cyl([71,s*16,27],4,4,3,X,6);
   });
   make(8,()=>billet(0));
   for(let k=9;k<=12;k++)make(k,()=>billet(60));
   return g;
 }
 function tracks(rows){
   const get=i=>rows.find(r=>r.part==='Drive_Hearth_'+i).keys;
   const key=(x,z,a=1,b=1,c=1)=>[Math.round(x*32),0,Math.round(z*32),0,0,0,32767,...[a,b,c].map(v=>Math.round(v*4096)),0];
   const off=key(0,0,0,0,0);
   const push=get(16),lift=get(17);
   for(let i=0;i<369;i++){
     const spread=ease(i,51,78),fill=Math.max(0,Math.min(1,(i-51)/94));
     const depth=H*(.044+.956*fill);
     const fall=Math.min(1,Math.pow((i-31)/20,2));
     const tail=Math.pow(Math.max(0,(i-135)/11),1.5);
     const head=(top-floor-depth)*fall+2.1,trail=Math.min(tail*(top-floor-depth),head-3);
     const r=(.4+.6*ease(i,32,48))*(1-.63*ease(i,125,146));
     get(6)[i]=i<32||i>146?off:key(0,-trail,r,r,(head-trail)/134.5);
     get(7)[i]=key(0,-43*(1-ease(i,0,24)+ease(i,198,222)));
     get(8)[i]=i<51||i>=159?off:key(6*(1-spread),0,.092+.908*spread,.18+.82*ease(i,51,70),depth/H);
     // Lock the platen to the same displacement as the charge. The pallet
     // lowers only after the charge is clear, with no air gap to the billet.
     const x=174*ease(i,225,292),z=-123*ease(i,299,337);
     for(let j=9;j<=12;j++)get(j)[i]=i<159||i>340?off:key(x,z,.003+.997*ease(i,159,224),1,1);
     if(i<=299)push[i][0]=Math.round(32*x);
     else push[i][0]=Math.round(32*174*(1-ease(i,299,367)));
     lift[i][2]=Math.round(32*(z+123*ease(i,342,368)));
     if(i>=225&&i<=340)for(let j=13;j<=15;j++){
       get(j)[i][0]=Math.round(32*(x-39+33*(j-13)));
       get(j)[i][2]=Math.round(32*(z-134.5));
     }
   }
 }
 return {drives,tracks,fixed};
};
