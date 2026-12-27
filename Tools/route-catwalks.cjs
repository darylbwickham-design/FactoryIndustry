'use strict';
// Keep each handrail, gusset and post within the existing stepped hull.
// Local coordinates measure in from the selected corner. Both outer edges
// are potential 4 m walkway interfaces. The inboard cut follows the plant.
const fs=require('node:fs'),path=require('node:path');
const {plans,load,landing}=require('./catwalk-space.cjs');
const hull=fs.readFileSync(path.join(__dirname,'../Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
function route(p){
 if(!landing(p))return [];
 const {X,Y,get}=load(p),candidates=[];
 const [,upper]=[...hull.split('TEXT("'+p.id+'")')[1].split('return;')[0].matchAll(/Add\(([-\d,]+)\)/g)].map(m=>m[1].split(',').map(Number));
 const vessel=/Mixer|Reactor|Tower|Still|Pot|Alloypot|Fractionat|Scrubber|Digester|Furnace|Slaker|Condenser|Settler|Settling|Granulator|Washdeck|Converter|Mast|Separator|Melttower|Filler|Transmuter/.test(p.id);
 for(const s of [-1,1])for(const t of [1,-1])for(const [h,k,legs] of [[400,0,12],[300,6,13],[200,9,14]]){
  const a0=h===400?Math.max(18,14+X+(s<0?upper[0]:-upper[3])):18;
  const b0=h===400?Math.max(18,14+Y+(t<0?upper[1]:-upper[4])):18;
  if(Math.max(a0,b0)>98)continue;
  const cell=(i,u,v)=>get(i,s*(X-u),t*(Y-v));
  const clear=(i,l,b,r,d)=>{
    for(let v=5+Math.floor(b/10)*10;v<d+5;v+=10)
      for(let u=5+Math.floor(l/10)*10;u<r+5;u+=10)if(cell(i,u,v))return false;
    return true;
  };
  const bound=t===1?X-100:X-220;
  const ladder=(lateral,U,V,a,b)=>{
    const length=lateral?V:U,reach=lateral?a:b,inset=lateral?a0:b0;
    if(inset>24||reach<150)return;
    for(let q=length-80;q>=465;q-=10){
      if(lateral?clear(legs,1,q-64,90,q+64):clear(legs,q-64,1,q+64,90))return q;
    }
  };
  // Use a wide servicing bay against the drive and a narrower return
  // around the flank. Stop each arm before the next occupied cell.
  const reach=(swap,width,limit)=>{
    let i=0;
    for(;i+10<=limit;i+=10)if(!(swap?clear(k,0,i,width,i+10):clear(k,i,0,i+10,width)))break;
    return i;
  };
  const range=[280,250,220,200,180,160,150];
  const Umax=range.map(b=>reach(false,b,bound)),Vmax=range.map(a=>reach(true,a,Math.min(2*Y-160,1440)));
  for(const [i,a] of range.entries())for(const [j,b] of range.entries()){
    let U=Umax[j],V=Vmax[i];
    if(U<400||V<400||a-a0<133||b-b0<133)continue;
    let r=Math.min(U-a-50,V-b-50,vessel?230:100);
    for(;r>=30;r-=10){
      let ok=true;
      for(let u=5;u<r;u+=10){
        const inner=vessel?r-Math.sqrt(r*r-(r-u)**2):r-u;
        if(!clear(k,a+u-5,b,a+u+5,b+inner+12)){ok=false;break;}
      }
      if(ok)break;
    }
    if(r<30)r=0;
    const side=ladder(true,U,V,a,b),rear=side?undefined:ladder(false,U,V,a,b);
    const score=(U+V)+.32*(a+b)+.24*r+(side||rear?340:0)+(h===400?285:h===200?-230:0)+(t>0?135:0);
    candidates.push({s,t,h,U,V,a,b,r,vessel,a0,b0,side,rear,score});
  }
 }
 return candidates.sort((a,b)=>b.score-a.score);
}
const bays={
 // Handed inspection landings where a corner would cross the moving line.
 Shaker:[-1,1,300,0,700,230,200,610],
 Cylindermill:[-1,1,300,0,1100,230,600,180],
 MineHead:[1,1,400,500,1100,290,800],
 DPCokeOvenBattery:[-1,1,400,60,700,210,400],
 DPProcessReactor:[1,-1,300,0,400,270,200],
 Ropeway:[-1,1,300,0,700,240,200,610]
};
function layout(p){
 const [s,t,h,start,U,b,gate,rear]=bays[p.id]||[];
 if(s)return [{s,t,h,start,U,b,gate,rear,straight:true,a0:18,b0:h===400?60:18}];
 const opts=route(p),best=opts[0];
 if(!best)return [];
 // Cross the rear face on the five lines with a clear lane inboard
 // of the power terminal. Keep the outgoing wire corridor open.
 if(['HighMast','Settler','Fractionator','Filler','Accelerator'].includes(p.id)){
   const other=opts.find(q=>q.t===1&&q.s===-best.s&&q.h===300&&q.b>=250);
   if(!other||best.b<250)throw Error(p.id);
   const {X,Y,get}=load(p);
   return [best,other].map(w=>{
     let r=Math.min(w.r,w.V-410);
     while(r>0){
       let ok=true;
       for(let u=5;u<r;u+=10)for(let v=5;v<r;v+=10)if(get(6,w.s*(X-w.a-u),Y-360-v))ok=false;
       if(ok)break;
       r-=10;
     }
     return {...w,U:X-100,join:true,b:360,r:r<30?0:r,rear:undefined};
   });
 }
 return [best];
}
module.exports=layout;
if(require.main===module){
 let n=0,l=0;
 for(const p of plans.filter(p=>landing(p))){
  const w=route(p)[0];
  if(w){n++;if(w.side||w.rear)l++;}
  console.log(p.id,w?[w.s,w.t,w.h,w.U,w.V,w.a,w.b,w.r,w.side||w.rear||'-'].join(' '):'--');
 }
 console.log(n,l);
}
