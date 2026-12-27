'use strict';
const {volume,read}=require('./link-space.cjs');
const grate=require('./deck-panel.cjs');
const assert=require('node:assert/strict');
function prepare(p,g){
 const {id,side,h,entry,arm,peak,l,r,first,last}=g;
 if(side){g.gate=[first,last];return g}
 const useLadder=['Preheater','Accelerator','Fittingtable','DPWheelLathe','DPCopperConverter',
    'DPContinuousCaster','DPClinkerCooler','DPLimeSlaker','DPPaperMill','DPFibreBushing'].includes(id);
 g.gate=useLadder?[140,265]:[l,Math.min(r,arm?arm-8:Infinity)];
 if(id==='DPSteelConverter')g.gate=[58,183];
 if(id==='Mixer')g.gate=[17,174];
 if(['DPTransportWorkshop','DPRailServiceDepot'].includes(id))g.gate=[104,218];
 if(id==='DPFibreGrader')g.gate=[48,187];
 if(id==='Castingwheel')g.gate=[39,155];
 if(['DPTransportWorkshop','DPRailServiceDepot','Castingwheel'].includes(id))g.shift=id==='Castingwheel'?18:42;
 if(peak===400&&h===300){
   // Set the first descending nosing just past the last port cover.
   g.fall=entry+4;
   if(['Still','SteamTurbine','Washdeck'].includes(id))g.fall=entry+5;
   if(id==='Cylindermill')g.fall=entry-32;
   if(id==='DPTarStill')g.fall=entry-111;
 }
 return g;
}
function fabricate(p,g,M){
 const {id,s,X,Y,D,y,z,first,last,l,r,peak,rise,fall,side,entry,h,gate}=g;
 const {face,rod,cyl,box,beam,add,mix,sub,len,Z}=M,limits=volume(p),{get}=read(p);
 const xyz=(u,v,z)=>[s*(X-u),v,z];
 const floor=[],supports=[],edges=[],open=[];
 // Drop the service path above low port shells. Use the spare depth for
 // a continuous lipped channel without adding to the placement volume.
 const grade=({Mixer:380,Fittingtable:380,Alloypot:380,Still:360,Wetassembly:380,
   Washdeck:380,Cylindermill:380,Settler:360,Preheater:360,Fractionator:360,Reactor:380,
   Accelerator:380,Boiler:380,DPTarStill:360})[id]||400;
 g.grade=grade;
 const inside=([x,y,z])=>limits.some(([a,b,c,d,e,f])=>x>=a&&x<=d&&y>=b&&y<=e&&z>=c&&z<=f);
 // Cut the steel at stair nosings. Use the same world-space grating as the front.
 function panel(a,b,c,d,height,depth=12){
    const poly=[a,b,c,d].map(([u,v])=>xyz(u,v,height));
    const underside=poly.map(q=>add(q,[0,0,-depth]));
    face(poly,2,Z);face(underside,1,[0,0,-1]);
    for(let k=0;k<4;k++){
       const n=(k+1)%4;
       const edge=sub(poly[n],poly[k]);
       face([poly[k],poly[n],underside[n],underside[k]],3,M.unit([-s*edge[1],s*edge[0],0]));
    }
    grate(M,poly);floor.push({poly,height,depth});
 }
 function rect(a,b,c,d,z,dep=12){
   if(c-a<.05||d-b<.05)return;
   panel([a,b],[c,b],[c,d],[a,d],z,dep);
 }
 
 const limitsAt=(p,d)=>[[-7,0],[7,0],[0,7],[0,-7]].every(([u,v])=>inside(add(p,[u,v,d])));
 function rail(A,B){
   const a=xyz(...A),b=xyz(...B),length=len(sub(a,b));
   if(length<8)return;
   // The upper placement hull is stepped. Where it ends, terminate the
   // handrail with a post and switch to flush yellow edge bands.
   const n=Math.ceil(length/6);
   let start=0;
   const tall=peak>500?76:92;
   const can=p=>limitsAt(p,tall+4)&&limitsAt(p,20);
   let guard=can(a);
   const run=(u,v,full)=>{
      const L=len(sub(v,u));
      if(L<2)return;
      if(!full||L<23){
         if(L>=16&&Math.abs(u[2]-v[2])<.01&&u[2]<=380){
            const border=399-u[2],cap=p=>[p[0],p[1],397];
            beam(add(u,[0,0,border/2-2]),add(v,[0,0,border/2-2]),6,border,2,1);
            beam(cap(u),cap(v),9,5,7,1);
            // Clamps hold the folded toe plate to the under-deck flange.
            const count=Math.ceil(L/109);
            for(let i=0;i<count;i++){
               const q=mix(u,v,(i+.5)/count);
               cyl(add(q,[0,0,border/2-1]),5.5,border-3,3,Z,8);
               cyl(add(q,[0,0,border]),2.4,2,1,Z,6);
            }
            return;
         }
         open.push(L);
         beam(add(u,[0,0,-1]),add(v,[0,0,-1]),3.5,3.5,7);
         const N=Math.ceil(L/55);
         for(let i=0;i<N;i++){
            const a=mix(u,v,(i+.05)/N),b=mix(u,v,(i+.7)/N);
            const dx=b[0]-a[0],dy=b[1]-a[1],mag=Math.hypot(dx,dy);
            const offset=[-dy*4/mag,dx*4/mag,0];
            const v0=add(a,[0,0,.85]),v1=add(b,[0,0,.85]);
            face([add(v0,offset),add(v1,offset),sub(v1,offset),sub(v0,offset)],7,Z);
         }
         return;
      }
      const chunks=Math.ceil(L/125);
      for(let k=0;k<=chunks;k++){
         const q=mix(u,v,k/chunks);
         if(edges.some(o=>len(sub(o,q))<9))continue;
         edges.push(q);
         const at=h=>add(q,[0,0,h]);
         cyl(at(2),6,6,1,Z,8);rod(at(3),at(tall),3.2,3,10);
         cyl(at(tall-6),4.1,8,7,Z,10);
      }
      for(const dz of [tall*.48,tall])rod(add(u,[0,0,dz]),add(v,[0,0,dz]),dz===tall?3.6:2.6,dz===tall?7:3,10);
      beam(add(u,[0,0,4]),add(v,[0,0,4]),6,8,2);
   };
   for(let i=1;i<=n;i++){
      const next=can(mix(a,b,i/n));
      if(next===guard)continue;
      const end=guard?(i-1)/n:i/n;
      run(mix(a,b,start),mix(a,b,end),guard);
      start=end;guard=next;
   }
   run(mix(a,b,start),b,guard);
 }
 // Level slabs are bolted into the two end decks. The two webs carry
 // the tread over the belt hood without driving posts through its lanes.
 function run(a,b,u,w,z0,z1,reverse=false){
   if(b-a<.05)return;
   const offset=y=>z1<z0&&g.shift?(y-a)/(b-a)*g.shift:0;
   const at=(x,y)=>reverse?[D-y,x]:[x-offset(y),y];
   const count=Math.round(Math.abs(z1-z0)/20);
   const plateau=count===0;
   const step=(z1-z0)/(count||1);
   const N=plateau?1:count-1;
   assert(N>=1,id+' invalid flight');
   const extent=(b-a)/N;
   for(let j=0;j<N;j++){
      const t=a+j*extent,f=t+extent,z=z0+step*(j+1);
      const pts=[at(u,t),at(w,t),at(w,f),at(u,f)];
      panel(...pts,z,plateau?12:8);
      if(plateau)continue;
      const lip=step<0?f-3:t+3;
      const K=at((u+w)*.5,lip);
      box(...xyz(...K,z+.58),reverse?5:w-u-13,reverse?w-u-13:5,.7,7);
   }
   if(!plateau){
     for(let j=0;j<count;j++){
       const v=a+extent*j,z=Math.max(z0+step*j,z0+step*(j+1)),K=at((u+w)/2,v);
       box(...xyz(...K,z-12),reverse?3:w-u-3,reverse?w-u-3:3,20,3);
     }
   }
   const edge=w-u<112?2:w-u<120?4:7;
   for(const x of [u+edge,w-edge]){
      const A=at(x,a),B=at(x,b);
      if(id==='MineHead'&&z1<z0&&x>w-20)rail([...A,z0],[B[0],b-34,z1+26],true);
      else rail([...A,z0],[...B,z1],!plateau);
      const df=plateau?10:13;
      beam(xyz(...A,z0-df),xyz(...B,z1-df),8,8,3);
   }
 }
 const tread=26;
 if(id==='DPGlassFurnace'){
    const u=460-71*102/199;
    panel([entry,first],[u,first],[460,-440],[entry,-440],400);
    rect(entry,-440,504,last,400);
    rail([entry,first+7,400],[u,first+7,400]);
    rail([entry,last-5,400],[498,last-5,400]);
    rail([498,last-5,400],[498,-440,400]);
    g.flush=0;g.floors=floor;return;
 }
 if(id==='MineHead'){
    // Return inboard above the drill-feed bridge, then pass between
    // the mast and drive. The original landing starts at u=504.
    rect(l,first,D,last,400);
    rail([l+7,first+7,400],[D,first+7,400]);
    rail([l+7,first+7,400],[l+7,last,400]);
    run(last,-554,l,r,400,400);
    run(-554,rise,l,r,400,peak);
    run(rise,289,l,r,peak,peak);
    rect(l,289,487,437,peak);
    rail([r-7,296,peak],[480,296,peak]);
    rail([l+7,289,peak],[l+7,430,peak]);
    rail([l+7,430,peak],[318,430,peak]);
    rail([480,296,peak],[480,437,peak]);
    run(437,494,311,487,peak,peak);
    run(494,546,311,487,peak,400);
    rect(311,546,487,619,400);
    rect(487,511,504,619,400);
    rect(413,619,504,691,400);
    rail([318,546,400],[318,615,400]);
    rail([318,615,400],[415,615,400]);
    rail([415,615,400],[415,684,400]);
    rail([415,684,400],[510,684,400]);
    g.flush=0;g.floors=floor;g.finish=546;
    return;
 }
 if(side){
    const length=D-entry;
    const ramp=h===400?0:4*tread;
    const top=Math.max(0,length-ramp);
    const shift=({DPFractionatingColumn:67})[id]||0;
    if(shift){
       panel([D-top,first+shift],[D,first],[D,last],[D-top,last+shift],400);
       for(const k of [first+5,last-5])rail([D,k,400],[D-top,k+shift,400]);
    }else run(0,top,first,last,400,400,true);
    if(ramp)run(top,top+ramp,first+shift,last+shift,400,h,true);
 }else{
    // At the turn, the outer leg and original deck share the full width
    // of the landing. Maintain the inboard notch around the status mast.
    const [a,b]=gate;
    const foot=peak>400?rise-((peak-400)/20-1)*tread:null;
    
    const change=Math.max(Math.abs(a-l),Math.abs(b-r));
    const pivot=peak===400?Math.min(entry,fall):rise;
    let start=pivot-Math.max(80,change*1.25);
    if(id==='Mixer')start=267;
    if(id==='DPTarStill')start=-659;
    if(id==='HighMast')start=last;
    if(id==='Accelerator')start=54;
    if(peak>400)start=foot;
    const x1=peak>400?a:l,x2=peak>400?Math.min(D,b):r;
    assert(D>x1&&last<=start+.01,id+' short corner '+[D,last,start]);
    const turn=grade<400?32:0;
    if(turn){
       const edge=D-(grade===360?28:0);
       // The folded corner is part of the landing, with a diagonal
       // outside edge, a banded step down and a clipped inside fillet.
       panel([x1+turn,first],[edge,first],[edge,first+turn],[x1,first+turn],grade);
       rect(x1,first+turn,edge,last,grade);
       rect(edge,first,D,last,380);
       for(const k of [D-4,...(grade===360?[edge-4]:[])]){
          const z=k>D-20?380:360;
          box(...xyz(k,(first+last)/2,z+.55),5,last-first-15,.7,7);
          box(...xyz(k+3,(first+last)/2,z+7),3,last-first,20,3);
       }
       rail([x1+7,first+turn+2,grade],[x1+turn+2,first+7,grade]);
    }else rect(x1,first,D,last,400);
    rail([x1+7+turn,first+7,grade],[D-(grade===360?28:0),first+7,grade]);
    const chamfer=turn&&D-r>45&&id!=='DPTarStill'?Math.min(84,D-r-20):0;
    if(chamfer){
       const dy=Math.min(115,start-last-40);
       panel([r,last],[r+chamfer,last],[r+11,last+dy],[r,last+dy],grade);
       rail([r+chamfer-3,last-4,grade],[r+5,last+dy,grade]);
       if(D-28>r+chamfer+5)rail([r+chamfer-3,last-4,grade],[D-22,last-4,grade]);
    }else if(D>x2)rail([x2-7,last-7,grade],[D-(grade===360?28:0),last-7,grade]);
    if(x2>D)throw Error(id+' reduce inner radius '+D);
    if(peak===400){
       if(chamfer){
          const dy=Math.min(115,start-last-40);
          rect(l,last,r,last+dy,grade);
          rail([l+7,last,grade],[l+7,last+dy,grade]);
          run(last+dy,start,l,r,grade,grade);
       }else run(last,start,l,r,grade,grade);
       if(pivot-start>.01){
          panel([l,start],[r,start],[b,pivot],[a,pivot],grade);
          for(const [j,k] of [[l+7,a+7],[r-7,b-7]])rail([j,start,grade],[k,pivot,grade]);
       }
    }else{
       run(last,foot,a,b,400,400);
       run(foot,rise,a,b,400,peak);
    }
    rail([x1+7,first+7+turn,grade],[x1+7,last,grade]);
    const crest=peak===400?grade:peak;
    run(pivot,fall,a,b,crest,crest);
    const finish=fall+((crest-h)/20-1)*tread;
    if(crest>h)run(fall,finish,a,b,crest,h);
    run(finish,entry,a,b,h,h);
    g.foot=foot;g.finish=finish;
    // A trestle is fitted only below clear spans, out of the service
    // corridor of the port faces. Do not pierce the process casing.
    for(let v=last-60;v<Math.min(start,entry)-30;v+=300){
       const mid=(x1+x2)/2,room=(a,b)=>{
         for(let j=-20;j<=20;j+=5)for(let k=-20;k<=20;k+=5){
            const [x,y]=xyz(a+j,b+k,0);
            if(get(x,y)>1||p.slots.some(({pin})=>Math.abs(pin[0]-x)<133&&Math.abs(pin[1]-y)<133))return false;
         }
         return true;
       };
       const offsets=[0,35,-35,70,-70].filter(d=>v+d>=first+27&&v+d<Math.min(start,entry)-24);
       const d=offsets.find(d=>room(mid,v+d));
       if(d===undefined)continue;
       const at=(x,z)=>xyz(x,v+d,z);
       box(...at(mid,9),38,38,16,1,2);
       box(...at(mid,grade/2-7),18,20,grade-40,2,2);
       box(...at(mid,34),27,28,28,3,1);
       beam(at(x1+6,grade-21),at(x2-6,grade-21),15,18,3,1);
       for(const k of [x1+12,x2-12])beam(at(mid,grade-105),at(k,grade-26),11,12,3,1);
       supports.push(at(mid,0));
    }
 }
 g.supports=supports.length;
 g.flush=Math.round(open.reduce((a,b)=>a+b,0));
 g.floors=floor;
}
module.exports={prepare,fabricate};
