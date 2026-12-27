'use strict';
// Author landing steel separately from the process. One static mesh per
// building, including the two returns on a through gallery.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {plans,load,qa}=require('./catwalk-space.cjs'),layout=require('./route-catwalks.cjs');
const {M}=require('./foundry.cjs');
const {box,cyl,rod,beam,pipe,face,add,sub,mix,len,unit,mul,Z}=M;
const whole=process.argv.includes('--separate'),draft=process.argv.includes('--trial');
const home=draft?path.resolve(qa,'../links/trial'):qa;
const raw=path.join(home,'Raw'),results=[],data=[];
fs.mkdirSync(raw,{recursive:true});
function build(p,w,record){
 if(!w.straight){
   if(!w.join)w.U=Math.max(400,w.U-5);
   w.V=Math.max(400,w.V-5);
   w.a-=4;w.b-=4;
 }
 const {X,Y,get}=load(p),{s,t,h,U,V,a,b,r,join,straight,start=0,side,rear,a0,b0}=w;
 const level=h===400?0:h===300?6:9,below=h===400?12:h===300?13:14;
 const at=(u,v,z=0)=>[s*(X-u),t*(Y-v),h+z];
 const P=(pt,z=0)=>at(...pt,z);
 function rect(u,v,z,du,dv,dz,c,e=0){box(...at(u,v,z),du,dv,dz,c,e);}
 const vward=t>0?90:-90,uward=s>0?0:180;
 // Column shoes are placed only on free foundation cells inside the deck.
 // Three legs under the bend and independently braced stations on long runs.
 const feet=[];
 const open=(u,v,R)=>{
   for(let i=-R;i<=R;i+=5)for(let j=-R;j<=R;j+=5){
     if(get(below,...at(u+i,v+j)))return false;
   }
   return true;
 };
 const foot=(u,v,l,f,m,n)=>{
   let best=Infinity,q;
   for(let x=l;x<=m;x+=10)for(let y=f;y<=n;y+=10){
     const d=(x-u)**2+(y-v)**2;
     if(d>=best||feet.some(([a,b])=>(a-x)**2+(b-y)**2<110**2)||!open(x,y,21))continue;
     best=d;q=[x,y];
   }
   if(q)feet.push(q);
 };
 const end=straight?U-40:a-40;
 foot(start+52,50,start+40,40,end,b-40);
 foot(U-50,b-46,start+40,40,U-40,b-40);
 if(straight)foot(start+70,b-48,start+40,40,end,b-40);
 else foot(a-50,V-50,40,40,a-40,V-40);
 for(let u=U-370;u>(straight?start:a)+80;u-=330)foot(u,b*.55,u-90,40,u+90,b-40);
 if(!straight)for(let v=V-370;v>b+80;v-=330)foot(a*.55,v,40,v-90,a-40,v+90);
 if(!straight&&a>195)foot(a-38,b-38,40,40,a-40,b-40);
 w.feet=feet;
 for(const [u,v] of feet){
   // Leave a reveal against neighbouring skids, including the far edge
   // of the shoe on a cell boundary.
   const shoe=[-20,20].some(x=>[-20,20].some(y=>get(below,...at(u+x,v+y))))?38:40;
   rect(u,v,11-h,shoe,shoe,20,1,3);
   rect(u,v,24-h,33,33,8,3,1);
   rect(u,v,0.5*(-h+10),21,21,h-36,2,2);
   rect(u,v,48-h,28,28,40,3,2);
   rect(u,v,-35,30,30,34,6,2);
   rect(u,v,-19,38,38,9,3,1);
   for(const sign of [-1,1]){
     const axis=v>b-30?[0,1]:[1,0];
     let reach=110;
     for(let i=10;i<=reach;i+=10){
       const x=u+sign*axis[0]*i,y=v+sign*axis[1]*i;
       if(x<start+18||x>U-18||y<18||(y>b-18&&(straight||x>a-18||y>V-18))||!open(x,y,9)){reach=i-10;break;}
     }
     if(reach>=60)beam(at(u,v,-reach-16),at(u+sign*axis[0]*reach,v+sign*axis[1]*reach,-18),12,13,3,2);
   }
 }
 function panel(A,B,C,D){
   const pts=[A,B,C,D];
   const top=pts.map(v=>P(v)),bottom=pts.map(v=>P(v,-17));
   face(top,2,Z);face(bottom,1,[0,0,-1]);
   for(let j=0;j<4;j++){
     const k=(j+1)%4,a=top[j],b=top[k],edge=sub(b,a);
     face([a,b,bottom[k],bottom[j]],3,unit([s*t*edge[1],-s*t*edge[0],0]));
   }
   // Cut the same stock grating around vessels. Project onto a fixed
   // square grid so the diamonds never stretch or converge at the bend.
   const pitch=102;
   const clip=(poly,k,d,sign)=>poly.flatMap((q,i)=>{
     const p=poly[(i+1)%poly.length],f=sign*(q[k]-d),g=sign*(p[k]-d);
     const parts=f>=0?[q]:[];
     if(f*g<0)parts.push(mix(q,p,f/(f-g)));
     return parts;
   });
   for(let x=Math.floor(A[0]/pitch)*pitch;x<B[0];x+=pitch){
     for(let y=Math.floor(A[1]/pitch)*pitch;y<Math.max(C[1],D[1]);y+=pitch){
       let poly=pts.map(q=>[...q,.32]);
       for(const [axis,offset] of [[0,x],[1,y]]){
         poly=clip(clip(poly,axis,offset+1.6,1),axis,offset+pitch-1.6,-1);
       }
       poly=poly.filter((q,i)=>len(sub(q,poly[(i+1)%poly.length]))>.5);
       if(poly.length<3)continue;
       const uv=poly.map(([u,v])=>[(u-x)/pitch,(v-y)/pitch]);
       face(poly.map(([u,v,z])=>at(u,v,z)),25,Z,uv);
     }
   }
 }
 // Individual removable floor cassettes. Split at the root of the bend.
 function plates(x,y,e,f){
   const n=Math.ceil((e-x)/114),m=Math.ceil((f-y)/156);
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
     const u=x+(e-x)*i/n,v=y+(f-y)*j/m,r=u+(e-x)/n,d=v+(f-y)/m;
     panel([u,v],[r,v],[r,d],[u,d]);
   }
 }
 let inner=[];
 if(straight)plates(start+4,4,U,b);
 else{
   plates(4,4,a,b);plates(4,b,a,V);
   const relief=[[a,b+r]];
   if(r){
     const steps=w.vessel?8:1;
     for(let i=1;i<=steps;i++){
       const theta=Math.PI*i/(2*steps);
       relief.push([a+r*(1-Math.cos(theta)),b+r*(1-Math.sin(theta))]);
     }
   }
   for(let i=1;i<relief.length;i++){
     const [x,y]=relief[i-1],[u,v]=relief[i];
     panel([x,4],[u,4],[u,v],[x,y]);
   }
   plates(a+r,4,U,b);
   inner=relief;
   if(join&&s>0)plates(U,204,U+200,b);
 }
 // Boundary girders, rolled handrails and gate stanchions. Sweep corners
 // continuously, including the concave side of vessel galleries.
 const posts=new Set();
 function rail(points){
   if(points.length<2)return;
   const station=q=>{
     const id=q.map(Math.round).join(',');
     if(posts.has(id))return;
     posts.add(id);
     cyl(P(q,4),8,8,1,Z,8);
     rod(P(q,5),P(q,94),3.5,3,8);
     cyl(P(q,89),4.5,10,7,Z,8);
   };
   let run=0;
   for(let j=1;j<points.length;j++){
     const p0=points[j-1],p1=points[j],l=len(sub(P(p1),P(p0)));
     if(l<1)continue;
     beam(P(p0,4),P(p1,4),6,8,2);
     const count=Math.ceil(l/134);
     if(j===1||l>=55||run>86){station(p0);run=0;}
     for(let i=1;i<count;i++)station(mix([...p0,0],[...p1,0],i/count).slice(0,2));
     run+=l;
   }
   station(points.at(-1));
   for(const z of [48,94])pipe(points.map(q=>P(q,z)),z>50?3.7:2.7,z>50?7:3,3,8);
 }
 function edge(lateral,L,H,inset,gate,ladder){
   const loc=(x,y)=>lateral?[y,x]:[x,y];
   const xyz=(x,y,z)=>P(loc(x,y),z);
   const slat=(x,y,z,l,d,h,c,e=0)=>rect(...loc(x,y),z,...loc(l,d),h,c,e);
   const cuts=[];
   function dock(x){
     assert(x-200>=L&&x+200<=H,p.id+' dock lip');
     const pos=xyz(x,0,0);
     record.docks.push([...pos,lateral?uward:vward]);
     cuts.push([x-105,x+105]);
     // Four metre flush sill with an uninterrupted 2.1 m opening.
     slat(x,11,-7,392,14,16,3,1);
     slat(x,23,.5,207,6,.8,7);
     for(const k of [-1,1]){
       slat(x+153*k,11,.5,61,10,.8,7);
       slat(x+105*k,inset,16,14,14,29,6,1);
       slat(x+105*k,inset,52,9,9,10,7);
     }
   }
   dock(gate);
   if(gate===200&&H>=820&&(!ladder||ladder>867))dock(600);
   if(gate===200&&H>=1220&&(!ladder||ladder>1267))dock(1000);
   if(ladder){
     cuts.push([ladder-66,ladder+66]);
     const [x,y]=xyz(ladder,12,0);
     record.ladders.push([x,y,h,lateral?uward:vward]);
     for(const sign of [-1,1]){
       const m=ladder+sign*44;
       slat(m,12,-h/2+1,9,10,h-2,3,1);
       slat(m,51,-h/2,14,15,h-14,2,2);
       slat(m,51,10-h,36,54,18,1,2);
       for(let z=56;z<h-20;z+=108)slat(m,32,z-h,12,46,8,3,1);
       const grip=ladder+sign*58;
       const inset=lateral&&a<180?24:40;
       pipe([xyz(m,12,-21),xyz(grip,12,16),xyz(grip,12,91),xyz(grip,inset,91),xyz(grip,inset,0)],4,7,4,10);
       slat(grip,inset,6,14,10,12,2,1);
     }
     const n=Math.round(h/31);
     for(let j=1;j<n;j++)slat(ladder,12,-h+j*h/n,88,11,6,4,1);
   }
   let cursor=L+(lateral?b0:a0);
   for(const [l,r] of cuts.sort((a,b)=>a[0]-b[0])){
      if(l>cursor+10)rail([loc(cursor,inset),loc(l,inset)]);
      cursor=r;
   }
   if(cursor<H-20)rail([loc(cursor,inset),loc(H-12,inset)]);
 }
 edge(false,start,U,b0,w.gate||200,rear);
 const link=record.link?.s===s?record.link:null;
 // Split the existing rail in its own coordinate system. Both ends of
 // the opening get their own stanchion. No buried end bar or toe kick.
 function seam(points){
   if(!link)return rail(points);
   if(link.id==='MineHead'){
     rail([[start+a0,114],[start+a0,b0]]);
     rail([[start+a0,b-12],[U-12,b-12],[U-12,b0]]);
     return;
   }
   const {side,entry,gate}=link;
   const shift=({DPFractionatingColumn:67})[p.id]||0;
   const first=link.first+shift,last=link.last+shift;
   let path=[points[0]];
   for(let j=1;j<points.length;j++){
     const l=points[j-1],r=points[j];
     const axis=side?1:0;
     if(Math.abs(l[1-axis]-r[1-axis])>.01||Math.abs(l[1-axis]-(side?entry-12:Y-entry-12))>.01){path.push(r);continue;}
     const ordered=l[axis]<r[axis];
     let [m,n]=side?[Y-t*(t>0?last:first),Y-t*(t>0?first:last)]:gate;
     if(!ordered)[m,n]=[n,m];
     const A=l.slice(),B=r.slice();A[axis]=m;B[axis]=n;
     if((m-l[axis])*(ordered?1:-1)>12)path.push(A);
     rail(path);path=[];
     if((r[axis]-n)*(ordered?1:-1)>12)path.push(B);
     path.push(r);
   }
   rail(path);
 }
 if(straight)seam([[start+a0,b0],[start+a0,b-12],[U-12,b-12],[U-12,b0]]);
 else {
   edge(true,0,V,a0,200,side);
   const path=[[a0,V-12],[a-12,V-12],...inner.map(([x,y])=>[x-12,y-12]),[U-12,b-12]];
   if(join){
     if(s>0){
       path.push([U+212,b-12]);
       rail([[U-12,b0],[U-12,216],[U+212,216],[U+212,b0]]);
     }
   }else path.push([U-12,b0]);
   seam(path);
 }
 const stations=[];
 for(const [u,v] of feet){
    const lateral=!straight&&v>b-25;
    if(stations.some(([x,y,l])=>l===lateral&&Math.abs(l?v-y:u-x)<20))continue;
    stations.push([u,v,lateral]);
    if(lateral)rect(a/2,v,-18,a-18,17,7,3,1);
    else rect(u,b/2,-18,15,b-18,7,3,1);
 }
 w.level=level;
}
const ids=process.argv.slice(2).filter(q=>!q.startsWith('--'));
assert(draft||!ids.length);
for(const p of plans){
 if(ids.length&&!ids.includes(p.id))continue;
 const routes=layout(p);
 if(!routes.length)continue;
 const name='SM_FI_Walk_'+p.id,record={id:p.id,name,routes,docks:[],ladders:[]};
 const landingSizes=routes.map(w=>w.straight?w:{...w,a:w.a-4,b:w.b-4,V:Math.max(400,w.V-5),U:w.join?w.U:Math.max(400,w.U-5)});
 const link=whole?null:require('./link-plan.cjs').plan(p,landingSizes,require('./link-space.cjs').ends(p));
 if(link){
    const side=routes.find(r=>r.s===link.s);
    const ladder=require('./link-plan.cjs').ladderStations[p.id];
    if(ladder){assert(side.side&&ladder>=380&&ladder<side.side);side.side=ladder;}
    if(p.id==='DPSolventStill'){side.b=280;side.r=74;}
    if(p.id==='DPSurfaceCondenser'){side.b=276;side.r=112;}
    if(['DPAcidPlant','DPCoolingTower'].includes(p.id))side.V=1525;
 }
 if(link)record.link=require('./link-steel.cjs').prepare(p,link);
 const mesh=M.extract(()=>routes.forEach(w=>build(p,w,record)));
 const {v,n,tri,uv}=mesh;
 record.triangles=tri.length;
 const {get,X,Y}=load(p);
 let bad=0;
 for(const [x,y,z] of v){
    if(z>=routes[0].h-17&&get(routes[0].level,x,y)){if(!bad&&process.argv.includes('--debug'))console.log(x,y,z);bad++;}
    if(z<routes[0].h-22&&get(routes[0].h===400?12:routes[0].h===300?13:14,x,y))bad++;
 }
 assert(!bad&&routes.every(w=>w.feet.length>=3),p.id+' projected contact or missing supports');
 const hull=fs.readFileSync(path.join(__dirname,'../Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
 const body=hull.split('TEXT("'+p.id+'")')[1].split('return;')[0];
 const bounds=[...body.matchAll(/Add\(([-\d,]+)\)/g)].map(m=>m[1].split(',').map(Number));
 for(const [x,y,z] of v)assert(bounds.some(([l,d,u,r,t,h])=>x>=l-.01&&x<=r+.01&&y>=d-.01&&y<=t+.01&&z>=u-.01&&z<=h+.01),p.id+' outside clearance '+[x,y,z]);
 if(link){
    const span=M.extract(()=>require('./link-steel.cjs').fabricate(p,link,M));
    link.originalTriangles=tri.length;
    M.merge(mesh,span);
    record.triangles=tri.length;
 }
 fs.writeFileSync(path.join(raw,name+'.json'),JSON.stringify({v,n,tri,uv}));
 results.push(record);
 for(const [kind,list] of [['Dock',record.docks],['Ladder',record.ladders]])for(const point of list)
   data.push('{TEXT("'+p.id+'"), '+point.join(', ')+', '+(kind==='Ladder')+'},');
}
const include=path.join(__dirname,'../Source/FactoryIndustry/Private/IndustryCatwalks.inl');
const text='// Generated by Tools/catwalks.cjs. Key, local X Y Z, outward yaw, climb access.\n'+data.join('\n')+'\n';
if(!draft&&!whole){
   const docks=t=>t.split(/\r?\n/).filter(line=>line.includes('false'));
   assert.deepEqual(docks(text),docks(fs.readFileSync(include,'utf8')),'Walkway snap transforms changed');
   fs.writeFileSync(include,text);
 }
if(!draft&&whole)fs.writeFileSync(include,text);
fs.writeFileSync(path.join(home,'index.json'),JSON.stringify(results,null,2));
console.log(results.length,'meshes',results.flatMap(r=>r.docks).length,'docks',results.flatMap(r=>r.ladders).length,'ladders',results.reduce((v,r)=>v+r.triangles,0),'triangles');

