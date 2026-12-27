'use strict';
// Two-high tandem mill. Dimensions in cm in the existing Rollstand frame.
// Job selection belongs to WorksMotion, never infer an installed provider.
// Routing delta for integration (regenerate process-map afterwards):
//  12 = old 34 minus HWMakeSheet and HWMakeDPMI03, plus old 36
//  34 = old 34 minus HWMakeSheet and HWMakeDPMI03
//  35 = old 35 plus HWMakeSheet and HWMakeDPMI03
//  67 and 73 = new 35. 33 = new 12. 32 stays common to the flat tools.
// The fixed tube tooling formerly on 49/67/73 now shares its original
// transform on 49. No new mesh names, sample ranges or origins.
module.exports=function(api){
 const {M}=api;
 const {X,Y,Z,O,PI,T,box,cyl,beam,turn,plate,face,around,place,unit,mul}=M;
 const sides=[-1,1], bed=483.5, height=486, reelX=514;
 const iron=3,bright=4,graphite=1,orange=6,teal=8;
 const bolt=(x,y,z,r=6,axis=Y)=>cyl([x,y,z],r,r*.82,iron,axis,6);
 // Loft a closed cast section in XZ. The perimeter follows the mould
 // shoulder into the split line. Use convex profiles with positive winding.
 function casting(x,y,z,w,profile,c,bevel=5){
  const n=profile.length;
  const normals=profile.map(([a,b],i)=>{
   const [u,v]=profile[(i+1)%n];return unit([v-b,0,a-u]);
  });
  function rim(s,lip){
   return profile.map(([a,b],i)=>{
    const p=normals[(i+n-1)%n],q=normals[i],d=lip/(1+M.dot(p,q));
    return [x+a-(p[0]+q[0])*d,y+s*(w/2-bevel+lip),z+b-(p[2]+q[2])*d];
   });
  }
  const A=rim(-1,0),B=rim(1,0);
  for(let i=0;i<n;i++){
   const k=(i+1)%n;
   face([A[i],A[k],B[k],B[i]],c,normals[i]);
  }
  for(const s of sides){
   const a=s<0?A:B,b=rim(s,bevel);
   face(b,c,mul(Y,s),profile.map(([u,v])=>[.5+.001*u,.5+.001*v]));
   for(let i=0;i<n;i++){
    const k=(i+1)%n;
    face([a[i],a[k],b[k],b[i]],c,unit(M.add(normals[i],mul(Y,s))));
   }
  }
 }
 function roll(){
  turn(O,Y,[[-297,0],[-297,20],[-293,26],[-146,26],[-146,46],[-137,53],
   [-126,53],[-126,66,1],[-121,70,6],[-106,70,6],[-106,65,1],[-99,65],
   [-96,67.5,4],[96,67.5,4],[99,65],[106,65],[106,70,1],[121,70,6],
   [126,66,6],[126,53,1],[137,53],[146,46],[146,26],[293,26],[297,20],[297,0]],iron,56);
  for(const s of sides){
   around(4,t=>place([0,s*114,0],Y,t,()=>box(0,0,69.5,14,12,.95,1)));
   cyl([0,288*s,0],34,18,teal,Y,36,0,2);
   for(const u of sides)box(0,298*s,20*u,11,4,21,bright,1);
   cyl([0,s*299,0],11,9,iron,Y,8);
  }
 }
 function housing(x){
  for(const s of sides){
   const y=s*209;
   // One continuous window casting per side, with machined openings
   // for the two chocks. The crown takes the screw-down load.
   casting(x,y,350,131,[[-150,-30],[150,-30],[150,5],[109,278],[84,332],
    [58,347],[-58,347],[-84,332],[-109,278],[-150,5]],orange,12);
   for(const u of sides){
    const p=x+u*88;
    box(p,y+s*64,486,22,22,282,graphite,4);
    box(p,y+s*76,486,13,7,277,bright,1);
    for(const z of [373,603])bolt(p,y+s*81,z,5);
   }
   box(x,y+s*67,486,148,14,284,graphite,5);
   // Draw bolts through the sole, oil ways and pressed keeper plates.
   box(x,y,345,301,145,31,1,7);
   for(const u of sides){
    cyl([x+u*136,y,362],12,17,3,Z,8,0,1);
    const end=x+u*122;
    box(end,y,446,12,102,112,1,4);
    plate([end+u*6.2,y,446],mul(Y,u),Z,85,83,26);
   }
   box(x,s*277,646,108,12,30,1,3);
   plate([x,s*283.2,646],mul(X,-s),Z,95,21,32);
   for(const z of [416,556]){
    casting(x,y+s*73,z,18,[[-69,-42],[-48,-65],[48,-65],[69,-42],[69,42],[48,65],[-48,65],[-69,42]],2,4);
    cyl([x,s*293,z],58,18,graphite,Y,40,35,3);
    cyl([x,s*303,z],53,6,iron,Y,40,36,1);
    around(8,t=>bolt(x+45*Math.cos(t),s*307,z+45*Math.sin(t),4),PI/8);
   }
   // Polished spindle, anti-rotation guide and threaded adjusting gland.
   cyl([x,y,708],55,39,graphite,Z,40,0,4);
   cyl([x,y,754],39,71,bright,Z,40);
   cyl([x,y,779],49,21,iron,Z,40,0,3);
   cyl([x,y,838],49,40,graphite,Z,40,0,3);
   cyl([x,y,860],35,16,3,Z,12,0,2);
   cyl([x,y,872],21,12,8,Z,8,0,1);
   for(const u of sides){
    cyl([x+76*u,y,730],13,157,iron,Z,24);
    cyl([x+76*u,y,846],19,20,1,Z,8,0,2);
   }
  }
  casting(x,0,806,551,[[-108,-27],[108,-27],[108,8],[87,33],[-87,33],[-108,8]],orange,9);
  for(const s of sides){
   box(x+108*s,0,805,7,289,35,1,3);
   plate([x+112*s,0,805],mul(Y,s),Z,264,25,24);
   for(const u of sides)bolt(x+110*s,232*u,803,10,X);
  }
  box(x,0,840,153,249,9,teal,4);
  plate([x,0,845],Y,[-1,0,0],200,96,26);
 }
 function table(){
  // A clear tangent below each mandrel and a return channel for scale.
  for(const s of sides){
   const y=s*147;
   casting(-483,y,397,43,[[-176,-57],[147,-57],[147,68],[-132,68],[-176,24]],teal,7);
   casting(533,y,390,45,[[-188,-49],[211,-49],[211,46],[158,73],[-188,73]],teal,7);
   box(515,y,448,325,49,21,graphite,4);
   for(const x of [407,616]){
    cyl([x,y,463.5],24,54,graphite,Y,28,0,3);
    cyl([x,s*176,463.5],14,8,3,Y,16,0,1);
   }
   // Narrow shear cheeks leave a sight line through the die.
   box(363,s*132,513,42,38,202,graphite,6);
   box(363,s*111,547,15,8,116,bright,1);
   for(const z of [473,578])bolt(363,s*154,z);
   box(0,s*126,398,293,42,122,1,8);
   box(0,s*124,461,270,39,36,teal,5);
   for(const x of [-79,0,79])bolt(x,s*148,459);
   for(const x of [-605,-524,-443,-362]){
    cyl([x,y,463],25,52,1,Y,24,0,2);
    bolt(x,s*174,463,9);
   }
   // The feed end has a cropped, flared throat with sacrificial edge
   // guides. The new casting sits on the centre inlet housing alone.
   casting(-599,s*135,454,46,[[-70,-102],[72,-102],[72,46],[48,99],[-34,99],[-70,47]],graphite,7);
   casting(-597,s*158,452,14,[[-61,-73],[49,-73],[49,51],[30,82],[-28,82],[-61,43]],orange,4);
   for(const x of [-635,-573])for(const z of [406,488])bolt(x,s*167,z,5);
   box(-594,s*103,496,115,12,57,iron,4);
   // Diagonal tie-down shoes at the ends of the original sole plates.
   for(const u of sides){
    beam([u*325,s*257,318],[u*325,s*421,42],66,74,1,9);
    box(u*325,s*417,30,108,150,56,1,9);
    box(u*325,s*446,59,94,69,9,6,3);
    for(const v of sides)bolt(u*325+v*31,s*457,65,9,Z);
   }
  }
  casting(-639,0,545,313,[[-30,-12],[43,-12],[43,17],[-12,17]],orange,6);
  box(-626,0,565,58,265,11,1,4);
  plate([-626,0,571],Y,[-1,0,0],233,48,24);
  for(const x of [-605,-524,-443,-362,-79,0,79,309]){
   cyl([x,0,463],20.5,208,iron,Y,28,0,1);
   cyl([x,0,463],9,287,graphite,Y,16);
  }
  box(0,0,348,239,253,21,graphite,4);
  box(514,0,355,341,279,34,1,6);
  box(363,0,424,49,248,112,1,6);
  box(357,0,480,12,212,7,bright,1);
  casting(363,0,622,320,[[-40,-25],[40,-25],[40,8],[26,25],[-26,25],[-40,8]],orange,6);
  for(const y of [-63,63]){
   cyl([363,y,630],25,95,graphite,Z,24,0,2);
   cyl([363,y,681],21,11,teal,Z,24,0,2);
  }
  // Open-backed press. The same bore accepts the original brake, tube
  // seamer, flywheel punches and comb die. Clear the coiler on changeover.
  casting(514,157,571,58,[[-86,-143],[86,-143],[57,123],[42,144],[-42,144],[-57,123]],orange,9);
  box(514,54,698,95,235,53,orange,10);
  cyl([514,0,690],43,82,graphite,Z,40,15,4);
  cyl([514,0,734],34,15,teal,Z,36,0,3);
  for(const x of [-514,514]){
   // The back bearing takes the cantilevered arbor. The free end is
   // deliberately exposed for withdrawing the wound pack.
   if(x<0)casting(x,154,503,71,[[-111,-98],[111,-98],[69,87],[40,122],[-40,122],[-69,87]],orange,9);
   cyl([x,147,564],59,77,1,Y,40,0,5);
   cyl([x,195,564],49,29,teal,Y,36,0,4);
   cyl([x,211,564],36,11,2,Y,32,0,2);
   around(6,t=>bolt(x+27*Math.cos(t),218,564+27*Math.sin(t),4));
  }
  // Armoured transfer into the two delivery bins, above their original lids.
  casting(696,0,487,346,[[-58,70],[66,70],[66,87],[49,102],[-39,102],[-58,87]],teal,6);
  for(const s of sides){
   box(699,s*152,508,123,32,118,1,6);
   box(704,s*171,510,83,10,75,orange,4);
  }
  box(764,0,496,23,282,141,graphite,5);
  plate([697,0,589.5],Y,[-1,0,0],212,72,24);
 }
 function body(m){
  // The original port housings, insulator, gauge, feet, frame and lamp
  // mast remain intact. Cut only connected shells above the stool seats.
  api.shells(m,(a,b,c,x,y,z)=>z>342 && b>-360 && y<326);
  Object.assign(m,api.compact(m));
  M.merge(m,M.extract(()=>{
   housing(-213);housing(213);table();
  }));
 }
 // The end grain is a single spiral, not stacked discs. All courses share
 // the same axial edges. Keep a visible index on the expanding chuck.
 const R=76;
 function pack(){
  const bore=31,turns=9,n=turns*42;
  cyl(O,R,182,3,Y,88,bore,1.2);
  cyl(O,bore,195,1,Y,44,17,1);
  cyl([0,16,0],16.9,241,3,Y,36,0,2);
  cyl([0,-106,0],14,9,teal,Y,12,0,2);
  for(const s of sides){
   const p=(j,dr)=>{
    const a=T*j/42,r=bore+1+(R-bore-2)*j/n+dr;
    return [r*Math.sin(a),s*91.3,r*Math.cos(a)];
   };
   for(let j=0;j<n;j++){
    face([p(j,0),p(j,1.5),p(j+1,1.5),p(j+1,0)],bright,mul(Y,s));
   }
   around(4,a=>place([0,99*s,0],Y,a,()=>{
    box(0,0,24,17,6,10,iron,1);
    bolt(0,4*s,24,3.5);
   }));
  }
  // Mark the strip edge and the keyed jaw. Keep the running face smooth.
  for(const s of sides)box(0,94*s,53,6,4,42,7,1);
  box(0,-111,8,5,3,10,5,.5);
 }
 function drives(){
  const out={};
  const make=(id,fn)=>out['SM_Drive_Rollstand_'+id]=M.extract(fn);
  for(let i=2;i<=5;i++)make(i,roll);
  make(6,()=>box(0,0,0,800,184,5,4,.32));
  make(9,()=>{
   box(0,0,16,31,212,52,teal,4);
   box(0,0,-8,23,209,18,1,2);
   box(2,0,-21.5,4,202,9,4,.6);
   for(const y of [-63,63]){
    cyl([0,y,81],12,96,4,Z,24);
    cyl([0,y,42],18,10,1,Z,24,0,2);
   }
   for(const s of sides)plate([s*15.6,0,16],mul(Y,s),Z,182,24,32);
  });
  for(const id of [10,11])make(id,()=>{
   cyl(O,20,208,4,Y,36,0,1);
   cyl(O,10,285,1,Y,20);
   for(const s of sides){
    cyl([0,112*s,0],23,12,teal,Y,28,0,1);
    around(3,a=>place([0,s*112,0],Y,a,()=>box(0,0,23,5,9,1,4)));
   }
  });
  make(12,pack);
  make(32,()=>{
   box(514,0,237,127,189,80,2,7);
   box(514,0,285,148,199,32,teal,4);
   box(514,0,303.5,146,190,10,4,1);
   for(const s of sides)for(const x of [461,514,567])bolt(x,s*100,284,5);
  });
  make(33,()=>{
   box(0,0,5,141,181,10,4,1);
   box(0,0,20,144,192,20,1,3);
   casting(0,0,29,150,[[-65,0],[65,0],[25,39],[-25,39]],orange,4);
   cyl([0,0,65],26,16,graphite,Z,32,0,2);
   cyl([0,0,121],13,118,bright,Z,28);
   for(const s of sides)for(const x of [-55,0,55])bolt(x,97*s,19,4);
  });
  make(34,()=>{
   // Three standard blanks leave the transverse crop as a single nest.
   for(const y of [-61.333,0,61.333])box(0,y,0,146,60.9,5,4,.6);
  });
  make(35,pack);
  // Preserve the two mandrel seats and slitting guides as one rigid bed.
  make(49,()=>{
   for(const s of sides){
    box(514,s*46,244,145,21,93,2,4);
    box(514,s*46,296,144,12,21,1,3);
    box(514,s*46,307,140,6,3,4,.6);
    cyl([514+s*78,0,225],6,202,4,Y,16);
    box(514+s*78,0,207,29,210,21,2,2);
   }
  });
  // The slab rides on the common strip. Its upper face follows the
  // tangent of the first work roll into the five-centimetre throat.
  make(67,()=>{
   // The concave reduction profile is swept one station at a time.
   const stations=[[-266,22],[-263,25],[-56,25],[-46,17],[-36,10],[-28,5.8],[-20,2.8],[-12,.9],[-6,.18],[-3,.03]];
   for(let i=1;i<stations.length;i++){
    const [a,b]=stations[i-1],[x,z]=stations[i];
    const top=s=>[a,s*90,b],end=s=>[x,s*90,z];
    face([top(-1),end(-1),end(1),top(1)],3,unit([b-z,0,x-a]));
    face([[a,-90,0],[a,90,0],[x,90,0],[x,-90,0]],2,[0,0,-1]);
    for(const s of sides)face([[a,s*90,0],[x,s*90,0],end(s),top(s)],3,mul(Y,s));
   }
   for(const [x,z] of [stations[0],stations.at(-1)])
    face([[x,-90,0],[x,90,0],[x,90,z],[x,-90,z]],3,[x===stations[0][0]?-1:1,0,0]);
   for(const x of [-235,-160,-85]){
    box(x,0,25.08,3,167,.16,2);
    for(const s of sides)box(x,s*90.1,13,3,.25,19,2);
   }
  });
  make(73,()=>box(0,0,0,240,184,5,4,.35));
  return out;
 }
 function tracks(rows){
  const row=i=>rows.find(v=>v.part==='Drive_Rollstand_'+i)?.keys;
  const smooth=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
  const set=(i,f)=>{
   const keys=row(i);if(!keys)return;
   keys.forEach((k,j)=>{
    const t=j/(keys.length-(i<9?0:1));
    const [x=0,z=0,a=0,sx=1,sz=1]=f(t,j);
    const q=[x*32,0,z*32,0,32767*Math.sin(a/2),0,32767*Math.cos(a/2),4096*sx,4096,4096*sz,0];
    k.splice(0,11,...q.map(Math.round));
   });
  };
  // Use the existing channel web as master. Never derive motion from
  // a previous pass's edits. This also retains legacy hand-off timing.
  const web=row(15);
  const feed=t=>Math.max(0,Math.min(207,web[Math.min(Math.round(t*(web.length-1)),250)][0]/32-229));
  // A short reversing stand: once the blade separates the tail the
  // parent strip returns to the entry stop, clear of the outgoing load.
  const travel=t=>feed(t)*(1-smooth(t,.545,.946));
  const head=t=>156+travel(t);
  const width=t=>head(t)+reelX;
  set(6,t=>[(head(t)-reelX)/2,0,0,width(t)/800]);
  for(const i of [2,3,4,5])set(i,t=>[0,0,(i%2?-1:1)*travel(t)/67.5]);
  // Both reels run underneath. Preserve tangency and strip area:
  // pi * (r2^2 - r1^2) = thickness * length. Integrating dL/r gives
  // the spindle angle, not a fixed-speed rotation of the full pack.
  for(const id of [12,35])set(id,t=>{
   const s=id===12?-1:1,L=s<0?travel(t):feed(t)+151*smooth(t,.505,.836);
   const r=Math.sqrt(R*R+s*5*L/PI);
   return [s*reelX,bed+5+r-175,-2*L/(r+R),r/R,r/R];
  });
  set(33,t=>[514,313.5+66*(1-smooth(t,.59,.662)+smooth(t,.738,.795))]);
  set(67,t=>[-213,313.5,0,1+(207-travel(t))/(6*266)]);
  set(73,t=>{
   const tail=156+feed(t)+151*smooth(t,.505,.836);
   return [(tail+reelX)/2,311,0,(reelX-tail)/240];
  });
 }
 return {body,drives,tracks};
};
