'use strict';
// Web processing equipment in the existing WorksMotion frames, centimetres.
// The fluid indicators and stock-item carriers are selected by the manufacturer.
// None of these local process meshes substitute for a recipe or a port.
module.exports=function(api,plan){
 const {M}=api,{id}=plan;
 const {X,Y,Z,O,T,PI,box,beam,rod,cyl,turn,face,plate,pipe,ring,place,around,
        add,mul,unit,dot,cos,sin}=M;
 const sides=[-1,1],steel=3,trim=8;
 const smooth=(v,a,b)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
 const nut=(x,y,z,r=6,axis=Y)=>cyl([x,y,z],r,r*.85,steel,axis,6);
 // Extruded cast cheeks with a return lip along each shoulder.
 function cheek(x,y,z,w,p,c,b=5){
  const N=p.length,n=p.map(([a,h],j)=>{
   const [u,v]=p[(j+1)%N];return unit([v-h,0,a-u]);
  });
  const rim=(s,d)=>p.map(([a,h],j)=>{
   const q=n[(j+N-1)%N],r=n[j],k=d/(1+dot(q,r));
   return [x+a-(q[0]+r[0])*k,y+s*(w/2-b+d),z+h-(q[2]+r[2])*k];
  });
  const l=rim(-1,0),r=rim(1,0);
  for(let j=0;j<N;j++){
   const k=(j+1)%N;
   face([l[j],l[k],r[k],r[j]],c,n[j]);
  }
  for(const s of sides){
   const a=s<0?l:r,v=rim(s,b);
   face(v,c,mul(Y,s),p.map(([a,h])=>[.5+a/950,.5-h/950]));
   for(let j=0;j<N;j++){
    const k=(j+1)%N;
    face([a[j],a[k],v[k],v[j]],c,unit(add(n[j],mul(Y,s))));
   }
  }
 }
 // Turned barrel, relieved shoulder and a witness key for reading rotation.
 function barrel(r,half,axle,paint,journal){
  const b=half,a=axle,R=r;
  turn(O,Y,[[-a,0],[-a,r*.27],[-a+4,r*.32],[-b-12,r*.32],[-b-12,R*.84,1],
   [-b-8,R*.91,3],[-b,R*.91,1],[-b,R-3],[-b+3,R],[b-3,R],[b,R-3],
   [b,R*.91],[b+8,R*.91,1],[b+12,R*.84,3],[b+12,r*.32,1],[a-4,r*.32,3],
   [a,r*.27,3],[a,0,3]],paint,56);
  for(const s of sides){
   cyl([0,(a-5)*s,0],journal,13,trim,Y,32,0,2);
   box(0,(a+3)*s,journal*.4,8,4,journal*.95,4,1);
   cyl([0,(a+5)*s,0],journal*.31,8,1,Y,8);
  }
 }
 function bearing(x,y,z,r){
  const s=Math.sign(y);
  cyl([x,y,z],r,24,1,Y,36,r*.52,3);
  cyl([x,y+s*13,z],r*.87,7,3,Y,36,r*.57,1);
  around(6,t=>nut(x+r*.72*cos(t),y+18*s,z+r*.72*sin(t),r*.088),PI/6);
 }
 // Sheet contacts are specified by a longitudinal section. Both skins and
 // the cut edges follow the same stations, including the reducing wedge.
 function sheet(stations,c,edge=c){
  for(let i=1;i<stations.length;i++){
   const [a,b,h,w]=stations[i-1],[x,z,k,v]=stations[i];
   const l=s=>[a,s*w,b],r=s=>[x,s*v,z],u=s=>[a,s*w,b+h],q=s=>[x,s*v,z+k];
   face([u(-1),q(-1),q(1),u(1)],c,unit([b+h-z-k,0,x-a]));
   face([l(-1),r(-1),r(1),l(1)],c,unit([z-b,0,a-x]));
   for(const s of sides)face([l(s),r(s),q(s),u(s)],edge,unit([w-v,s*(x-a),0]));
   if(i===1)face([l(-1),l(1),u(1),u(-1)],edge,[-1,0,0]);
   if(i===stations.length-1)face([r(-1),r(1),q(1),q(-1)],edge,X);
  }
 }
 function floatBath(){
  // Float line. The tin meniscus and the molten glass are separate faces.
  // Only the edge wheels touch the glass, leaving both optical faces free.
  cheek(-8,0,510,452,[[-433,-56],[433,-56],[423,14],[390,59],[-393,59],[-433,21]],1,12);
  box(0,0,568,792,433,34,18,6);
  box(0,0,588.5,782,419,7,4,2);
  for(const s of sides){
   box(0,s*222,582,791,25,42,2,4);
   box(-260,s*217,543,330,63,69,trim,8);
   // The moulded return below the bath picks up the existing side blocks.
   box(121,s*245,495,583,81,41,1,5);
   for(const x of [-375,-269,-148,-53,61,175,289,376]){
    box(x,s*192,578,81,31,41,18,3);
    box(x,s*192,600,80,26,5,11,1);
   }
   cheek(-181,s*228,627,69,[[-76,-89],[76,-89],[49,76],[31,100],[-32,100],[-61,73]],6,7);
   bearing(-181,273*s,682,48);
   // Controlled-atmosphere lid has open observation bays on both edges.
   for(const x of [-80,267]){
    beam([x,211*s,629],[x,176*s,844],33,40,1,5);
    box(x,0,849,52,400,37,6,6);
    box(x,s*210,684,65,40,71,6,7);
   }
  }
  // Forehearth, metering gate, and enclosed spout. The upper end of
  // the intake is kept inside the narrow 8 m clearance slice.
  cheek(-335,0,659,360,[[-68,-76],[76,-76],[73,58],[39,114],[-48,114],[-68,76]],18,9);
  box(-332,0,779,166,381,23,1,6);
  box(-406,0,668,8,302,122,1,3);
  for(let j=-4;j<=4;j++){
   box(-411,j*31,664,5,22,92,10,2);
   box(-415,j*31,664,3,6,60,14,1);
  }
  for(const s of sides){
   box(-325,s*189,695,123,23,141,6,6);
   for(const z of [647,742])nut(-327,s*203,z);
   rod([-277,s*155,732],[-258,s*155,901],12,3,20);
   cyl([-258,s*155,896],21,27,1,Z,24,0,2);
  }
  box(-259,0,871,41,362,32,8,6);
  box(-332,0,795,125,276,11,8,3);
  plate([-332,0,801],Y,[-1,0,0],233,90,26);
  box(94,0,835,411,228,38,8,9);
  for(let i=0;i<6;i++){
   const x=-58+i*61;
   box(x,0,862,56,202,26,2,4);
   box(x,0,811,34,204,14,11,3);
   box(x,0,803,18,184,3,14);
  }
  // Lift-out apron and refractory throat on the delivery end.
  for(const x of [325,370,410])cyl([x,0,575],17,396,3,Y,28,0,1);
  box(377,0,629,53,386,28,1,5);
  for(const s of sides)box(377,s*185,583,54,35,106,8,4);
  box(403,0,573,27,367,30,2,3);
  // Inspection wheel shaft and transfer-pipe saddle.
  cyl([302,-279,599],19,38,3,Y,24);
  box(300,245,492,67,60,96,1,8);
 }
 function bathParts(make){
  make(4,()=>{
   cyl(O,17,593,3,Y,40,0,3);
   for(const s of sides){
    cyl([0,143*s,0],76,28,3,Y,56,0,3);
    cyl([0,163*s,0],59,14,1,Y,36,0,2);
    cyl([0,179*s,0],32,29,10,Y,28,0,3);
    around(12,t=>place([0,143*s,0],Y,t,()=>box(0,0,75,19,22,2,11,1)));
    cyl([0,296*s,0],19,12,8,Y,12,0,2);
    box(0,s*303,7,7,4,15,4);
   }
  });
  make(5,()=>sheet([[0,0,42,108],[119,0,34,113],[174,0,24,145],
   [186,0,19,154],[201,0,15,158],[218,0,14,158]],14,11));
  make(6,()=>{
   sheet([[0,0,14,158],[475,0,14,158],[583,0,12,153]],11,14);
   for(const s of sides)box(292,s*150,14.2,580,6,.45,14);
  });
 }
 // Hollow segment of an insulated arch, with smooth inside and outside.
 function vault(x,length,y,z,r,thickness,c,rise){
  const arc=(t,h,u)=>[x+u*length/2,y+(r+h)*cos(t),z+rise*(r+h)*sin(t)];
  const N=30;
  for(let j=0;j<N;j++){
   const a=j*PI/N,b=(j+1)*PI/N;
   for(const s of sides){
    const h=s<0?0:thickness;
    const n=t=>unit([0,s*cos(t),s*sin(t)/rise]);
    face([arc(a,h,-1),arc(a,h,1),arc(b,h,1),arc(b,h,-1)],s<0?1:c,[n(a),n(a),n(b),n(b)]);
    face([arc(a,0,s),arc(b,0,s),arc(b,thickness,s),arc(a,thickness,s)],3,mul(X,s));
   }
  }
  for(const a of [0,PI])face([arc(a,0,-1),arc(a,0,1),arc(a,thickness,1),arc(a,thickness,-1)],1,[0,0,-1]);
 }
 function lehr(){
  // Roller hearth rather than a tin bath. Leave a continuous opening
  // beneath the three temperature zones for inspection of the panels.
  box(-7,0,485,884,440,71,1,11);
  for(const s of sides){
   box(-1,s*194,538,878,65,111,8,7);
   box(-1,s*193,594,874,54,13,3,2);
   for(const x of [-375,-256,-113,15,302,377]){
    box(x,s*186,659,31,55,161,1,5);
    box(x,s*186,668,38,60,30,6,4);
   }
   cheek(-181,s*194,654,57,[[-58,-61],[58,-61],[47,47],[25,72],[-25,72],[-47,47]],6);
   bearing(-181,s*234,677,44);
   box(161,s*228,524,450,84,64,1,7);
  }
  for(let j=-8;j<=8;j++){
   const x=j*50;
   cyl([x,0,571],21,339,3,Y,28,0,1);
   for(const s of sides)cyl([x,s*229,571],14,13,1,Y,16,0,1);
  }
  for(const [x,l,coat] of [[-330,137,18],[-180,145,6],[-39,115,6],[330,87,8]]){
   const low=x< -280;
   vault(x,l,0,690,166,25,coat,low?.53:1);
   for(const s of sides)vault(x+s*(l/2-9),11,0,690,191,6,1,low?.53:1);
   for(let j=-1;j<=1;j++)box(x+j*l*.27,0,low?732:778,12,low?304:292,14,x<0?11:4,2);
  }
  // Return duct connecting the two different crown heights.
  box(-261,0,785,23,286,30,1,5);
  // Low two-sided air chest steps down to the retained impeller. No
  // static triangle crosses the swept cylinder, including grille bars.
  box(157,0,745,275,407,83,8,10);
  box(157,0,789,242,345,18,1,5);
  cyl([157,0,816],91,48,1,Z,56,72,3);
  cyl([157,0,842],93,17,6,Z,56,73,3);
  for(let j=-4;j<=4;j++){
   const x=157+16*j;box(x,0,859,5,2*Math.sqrt(84*84-256*j*j),7,3,1);
  }
  for(const s of sides)box(157,s*43,853,146,6,6,1);
  for(const x of [-383,388]){
   box(x,0,630,39,364,34,1,4);
   box(x,0,612,31,301,3,x<0?14:31);
   for(const s of sides)box(x,s*166,651,43,31,118,8,5);
  }
 }
 function lehrParts(make){
  make(4,()=>barrel(76,149,256,18,26));
  // Two equal rigid panes. The cut edge advances one pitch each batch,
  // giving an identical joint position at the index transfer.
  for(const i of [5,6])make(i,()=>{
   box(0,0,4.5,251,288,9,30,2);
   for(const s of sides){
    box(0,s*142,8.45,247,3,.8,31);
    box(s*124,0,8.45,3,282,.8,4);
   }
  });
 }
 function paper(){
  // Tapered stock headbox and slice lip discharge onto the draining wire.
  cheek(-355,0,648,374,[[-48,-60],[68,-60],[68,-22],[30,98],[-42,98],[-48,80]],8,8);
  box(-350,0,748,109,391,15,1,4);
  box(-349,0,760,84,364,16,6,5);
  box(-405,0,669,12,292,88,1,4);
  for(let i=-4;i<=4;i++)box(-413,i*29,669,9,14,71,3,2);
  for(const s of sides){
   cyl([-355,s*213,698],30,51,1,Y,28,0,3);
   cyl([-355,s*242,698],21,14,3,Y,24,0,1);
  }
  for(let j=-3;j<=3;j++)box(-347,j*49,769,62,32,4,2,1);
  box(-288,0,612,37,354,15,4,3);
  // Couch suction beneath the felt and condensate return across the vat.
  box(-184,0,496,474,408,84,1,9);
  box(-238,0,565,349,371,49,8,6);
  box(-239,0,589,354,358,6,2,1);
  plate([-239,0,592.1],X,Y,349,353,25);
  for(const s of sides){
   box(-200,s*207,521,413,51,150,8,8);
   box(-189,s*207,587,423,67,19,3,3);
   cheek(-181,s*216,665,58,[[-94,-76],[89,-76],[53,84],[30,105],[-44,105]],6,8);
   bearing(-181,s*247,685,55);
   box(-333,s*201,648,91,51,118,1,7);
   for(const x of [-356,-311])nut(x,s*228,679);
   // Anchor both existing steam headers and their vertical spray takeoffs.
   box(-94,291*s,860,276,45,21,3,4);
   beam([-181,s*218,731],[-181,s*290,863],34,34,1,4);
   box(63,s*239,789,57,44,58,8,5);
   beam([63,s*239,791],[133,s*210,694],39,39,1,4);
   // A circular steam dryer in a split bearing, web tangent at z592.
   cheek(0,s*206,529,50,[[-83,-75],[83,-75],[66,39],[34,72],[-54,72]],1);
   bearing(0,s*237,529,49);
   box(136,s*211,663,73,57,400,6,8);
   box(136,s*181,724,45,9,146,4,2);
   for(const z of [533,818])nut(136,s*241,z,10);
   // Two telescoping stripper fingers withdraw to drop the sheet.
   box(312,s*236,537,243,48,153,8,9);
   for(const x of [222,384])cyl([x,s*230,576],15,67,1,Y,24,8,2);
  }
  cyl([0,0,529],63,351,4,Y,56,0,3);
  cyl([0,0,529],22,508,3,Y,28);
  // Felt doctor and a segmented metering bar for size/coating.
  box(63,0,782,46,477,35,8,5);
  // Dosing bank on the service deck tees into the metering bar.
  pipe([[63,-244,789],[63,-313,789],[63,-313,678],[370,-313,678]],12,3,1.7,20);
  for(const x of [140,255,370]){
   pipe([[x,-356,614],[x,-356,678],[x,-313,678]],9,3,1.7,16);
   cyl([x,-356,630],16,9,1,Z,20,0,1);
   cyl([x,-313,678],17,24,8,X,20,0,1);
  }
  for(const y of [-122,0,122])cyl([63,y,719],13,114,3,Z,20);
  box(63,0,650,38,372,28,1,4);
  for(let j=-7;j<=7;j++)cyl([63,j*21,627],6,22,11,Z,14,0,1);
  // Anchored hydraulic crop shear. The blade moves past the fixed edge.
  box(136,0,858,98,479,58,6,8);
  for(const y of [-103,103]){
   cyl([136,y,854],28,106,1,Z,28,16,3);
   cyl([136,y,905],32,14,8,Z,28,0,2);
  }
  box(116,0,554,37,381,67,2,4);
  box(121,0,588,30,367,8,4,1);
  box(312,0,473,286,409,43,1,6);
  box(312,0,499,276,358,18,3,3);
  for(let i=0;i<4;i++)box(312,0,511.5+i*7,246,325,7,5,1);
 }
 function paperParts(make){
  make(4,()=>{
   barrel(87,170,272,3,31);
   // Raised wire laid around the dandy cylinder. Lower edge meets wet mat.
   around(32,a=>place(O,Y,a,()=>box(0,0,86.8,3,331,.38,4)));
   for(let i=-7;i<=7;i++)cyl([0,22*i,0],87,2,2,Y,48,85);
  });
  make(5,()=>sheet([[0,0,13,147],[120,0,10,162],[183,0,9,162],[199,0,7,162],[218,0,6,162]],19,5));
  make(6,()=>sheet([[0,0,6,162],[317,0,6,162]],5,4));
  make(7,()=>{
   box(0,0,-1,66,353,61,1,6);
   box(0,0,-33,48,346,20,8,4);
   box(3,0,-71,6,334,58,4,1);
   for(const s of sides){
    cyl([0,103*s,73],14,111,4,Z,24);
    cyl([0,103*s,31],22,16,3,Z,24,0,2);
    plate([33.2*s,0,-1],mul(Y,s),Z,294,34,24);
   }
  });
  make(8,()=>box(122.5,0,3,245,325,6,5,.65));
  for(const s of sides)make(s<0?9:10,()=>{
   box(0,-16*s,1,253,37,14,3,2);
   for(const x of [-88,74])cyl([x,s*34,-8],7,78,4,Y,16);
  });
 }
 function rubber(){
  // Reduced width leaves the three cooling returns outboard. The return
  // ends land in the fixed trunnion housing instead of the running faces.
  for(const s of sides){
   cheek(-183,s*164,658,72,[[-138,-207],[139,-207],[113,147],[70,240],[-85,240],[-110,156]],6,11);
   box(-181,s*202,690,162,15,274,1,7);
   bearing(-181,s*220,709,53);
   bearing(-181,s*220,592,27);
   for(const x of [-272,-90]){
    box(x,s*204,702,17,18,287,3,3);
    for(const z of [592,769,826])nut(x,s*218,z);
   }
   cyl([-181,s*164,899],47,38,1,Z,32,0,4);
   cyl([-181,s*164,923],32,22,3,Z,12,0,2);
   cyl([-181,s*164,939],20,16,8,Z,8,0,1);
   // Separate arched bearing pedestal for the larger vulcanising roll.
   cheek(136,s*155,667,51,[[-123,-216],[123,-216],[87,119],[55,166],
    [0,189],[-55,166],[-87,119]],8,9);
   bearing(136,s*193,757,71);
   box(90,s*173,510,417,65,69,1,6);
   for(const x of [-48,270])cyl([x,s*168,587],22,48,1,Y,24,0,3);
   cheek(310,s*175,535,37,[[-62,-83],[92,-83],[51,91],[-30,91]],1);
   bearing(310,s*202,584,27);
  }
  box(-181,-138,849,203,49,49,1,4);
  // End reduction box links the outboard drive and the near trim arbor.
  cheek(310,-276,604,82,[[-45,-71],[45,-71],[45,64],[29,92],[-29,92],[-45,64]],8,7);
  cyl([310,-229,584],25,31,1,Y,28,17,2);
  cyl([310,-310,652],29,49,3,Y,24,0,3);
  box(-200,190,491,68,90,64,8,6);
  // Feed bank and throat. A softened bank of rubber is squeezed between
  // the driven chrome roll and the smaller lower transfer roll.
  cheek(-353,0,658,245,[[-58,-70],[76,-70],[47,19],[7,98],[-56,98]],1,8);
  box(-371,0,762,91,265,21,8,5);
  // Open gravity chute with an exposed bank of dark crumb rubber.
  box(-373,0,773,63,229,6,1,1);
  for(const side of sides)box(-373+side*37,0,779,10,248,21,3,2);
  for(let j=-5;j<=5;j++)cyl([-373,19*j,775],14,16,16,Y,12,0,3);
  box(-409,0,684,16,192,77,8,4);
  plate([-417.5,0,684],mul(Y,-1),Z,171,52,26);
  for(const s of sides)box(-353,s*129,627,104,27,119,6,5);
  box(-337,0,536,159,293,166,8,10);
  // Pressure band under the steam drum. Deliberately open over the top.
  box(126,0,559,385,270,62,1,8);
  for(let x=-44;x<=266;x+=31)cyl([x,0,610],15,266,3,Y,20);
  box(310,0,519,164,348,106,8,6);
  for(const s of sides){
   box(310,s*152,652,38,57,75,1,6);
   cyl([310,s*152,661],24,71,3,Y,24,0,2);
  }
  cyl([310,0,661],26,283,1,Y,32,0,2);
  for(const y of [-83,83])cyl([310,y,661],27,9,3,Y,32,0,1);
  cheek(397,0,567,274,[[-41,-115],[45,-115],[39,39],[5,55],[-41,55]],1,5);
  cyl([386,0,604],21,269,3,Y,24);
  box(386,0,657,60,294,29,6,5);
  for(const s of sides)box(397,s*128,625,42,36,67,8,4);
 }
 function rubberParts(make){
  make(4,()=>barrel(74,108,244,4,30));
  make(5,()=>{
   sheet([[0,33,58,87],[111,33,46,90],[143,33,36,94],
    [170,33,23,96],[192,33,13,99],[208,33,10.5,100],[218,33,10,100]],16,1);
  });
  make(6,()=>barrel(33,108,244,3,15));
  make(7,()=>{
   barrel(122,109,220,3,42);
   for(const s of sides){
    cyl([0,s*102,0],122,11,10,Y,56,119);
    around(8,t=>place([0,s*123,0],Y,t,()=>box(0,0,86,11,7,25,6,1)));
   }
   around(24,t=>place(O,Y,t,()=>box(0,0,121.8,5,192,.36,2)));
  });
  make(8,()=>{
   sheet([[-317,33,10,100],[174,33,10,100],[265,33,10,100]],16,1);
   for(const y of [-83,83])box(217,y,38,86,2,10.2,0);
  });
  // Cutting wheels engage only the two edges. Both turn with stock.
  for(const s of sides)make(s<0?9:10,()=>{
   cyl([0,s*18,0],12,126,3,Y,22);
   cyl([0,-61*s,0],50,4,4,Y,48,0,1);
   cyl([0,-53*s,0],27,15,1,Y,32,0,1);
   cyl([0,s*77,0],16,13,6,Y,12,0,2);
   box(0,s*85,7,5,4,13,3);
  });
 }
 function fibre(){
  // Two split pedestals carry the godet independently of the draw bridge.
  for(const s of sides){
   const x=s*211;
   box(x,0,466,120,337,37,1,6);
   for(const u of sides){
    beam([x,129*u,478],[x,41*u,678],64,63,8,8);
    nut(x,138*u,490,11,Z);
   }
   cyl([x,0,666],85,78,6,X,48,36,6);
   cyl([x+45*s,0,666],68,14,1,X,40,33,3);
   around(8,t=>nut(x+54*s,51*cos(t),666+51*sin(t),6,X));
   box(s*302,-164,703,52,76,535,1,8);
   box(s*302,-164,467,85,104,45,6,6);
   box(s*302,-164,958,74,94,96,8,7);
   // Catch pans meet both retained water risers below the draw package.
   box(s*200,186,497,93,95,69,8,7);
   cyl([s*200,216,500],30,52,1,Y,24,0,2);
   cyl([s*200,240,500],34,12,3,Y,28,0,2);
   // Paired ceramic spouts on the existing draw-head service circuit.
   box(s*227,-74,951,89,192,63,1,9);
   cyl([s*227,0,970],40,64,6,Z,32,0,4);
  }
  // Heated distribution forehearth. The dosing vessel feeds its left end.
  pipe([[-600,225,460],[-600,172,460],[-439,172,460]],22,3,1.45,24);
  cyl([-469,172,460],31,17,1,X,28,0,3);
  pipe([[-363,172,1039],[-363,172,1119],[-240,172,1119],[-240,-103,1119],[-240,-103,1059]],24,1,1.55,24);
  for(const y of [-19,85])cyl([-240,y,1119],32,12,6,Y,28,0,2);
  box(0,-137,1045,618,188,87,6,14);
  box(0,-137,1090,561,157,21,1,6);
  for(let j=-4;j<=4;j++){
   box(j*56,-137,1105,51,130,16,8,4);
   for(const s of sides)nut(j*56,-137+s*49,1116,5,Z);
  }
  box(0,-164,995,532,127,32,1,5);
  box(0,-164,978,443,68,13,11,2);
  box(0,-164,970,392,32,6,14);
  // Slide and return bar, parallel to the bobbin axis.
  for(const y of [-202,-126])cyl([0,y,931],11,601,4,X,24);
  box(0,-220,948,595,28,23,8,4);
  plate([0,-234.1,948],X,Z,426,15,24);
  box(0,186,489,329,79,59,1,6);
  for(let j=-6;j<=6;j++)box(j*23,188,524,15,65,16,3,2);
 }
 function fibreParts(make){
  make(4,()=>{
   cyl(O,28,569,4,X,36,0,3);
   cyl(O,65,300,1,X,48,0,2);
   for(const s of sides){
    cyl([s*150,0,0],153,18,8,X,64,121,4);
    cyl([s*150,0,0],65,24,1,X,36,0,3);
    around(6,t=>place([s*150,0,0],X,t,()=>{
     box(0,0,92,14,24,72,3,3);
     box(s*9,0,136,4,16,19,6,1);
    }));
    cyl([s*275,0,0],36,27,1,X,24,0,3);
    cyl([s*291,0,0],24,15,6,X,8,0,2);
   }
  });
  make(5,()=>{
   // Wound roving has alternating shallow helical courses, with conical
   // ends leaving the spokes clear throughout the build in radius.
   turn(O,X,[[-136,0],[-136,105],[-124,134],[124,134],[136,105],[136,0]],5,56);
   for(let j=-11;j<=11;j++)place([j*10,0,0],Y,.015*(j%2?1:-1),()=>{
    cyl(O,134.5,2.2,j%3?4:30,X,44,132);
   });
  });
  make(6,()=>{
   box(0,0,41,85,104,30,8,5);
   box(0,0,61,76,48,22,1,4);
   box(0,0,22,105,47,14,11,2);
   for(let j=-7;j<=7;j++){
    const x=j*6.3,y=j%2?8:-8;
    cyl([x,y,9],2.7,13,10,Z,12);
    rod([x,y,3],[x*.67,y*.67,-13],1.36,14,10);
    rod([x*.67,y*.67,-13],[x*.06,0,-43],1.03,5,10);
   }
   for(const s of sides)beam([s*53,14,20],[s*13,14,-45],7,9,1,1);
   box(0,13,-45,37,14,13,3,2);
   ring([0,0,-45],Z,9,3,4,28,8);
  });
  make(7,()=>{
   for(let j=-2;j<=2;j++)rod([j*1.7,0,0],[j*1.7,0,-200],1.05,j?5:31,10);
  });
 }
 const machines={
  DPFloatBath:[floatBath,bathParts],DPAnnealingLehr:[lehr,lehrParts],
  DPPaperMill:[paper,paperParts],DPRubberCalender:[rubber,rubberParts],
  DPFibreBushing:[fibre,fibreParts]
 };
 const [build,tooling]=machines[id];
 function body(m){
  // Retain complete port housings, placards, gauge windows, pipework to
  // the wet side, access geometry, drives below the platform and mast.
  api.shells(m,(a,b,c,x,y,z)=>{
   if(z<=458||b< -367||y>328||a< -461||x>459)return false;
   if(id==='DPFibreBushing'&&x< -253&&b>60)return false;
   if((id==='DPFloatBath'||id==='DPAnnealingLehr')&&
      ((b>=-164&&y<=-95&&z<=590&&(x< -260||a>260))||
       (id==='DPFloatBath'&&a>=40&&x<=104&&b>=-281&&y<=-240)))return false;
   return true;
  });
  Object.assign(m,api.compact(m));
  M.merge(m,M.extract(build));
 }
 function drives(){
  const out={};
  tooling((i,f)=>out['SM_Drive_'+id+'_'+i]=M.extract(f));
  return out;
 }
 function tracks(rows){
  function write(i,fn){
   const row=rows.find(r=>r.part==='Drive_'+id+'_'+i);
   if(!row)throw Error('Missing '+id+' '+i);
   row.keys.forEach((k,j)=>{
    const t=j/(row.keys.length-1);
    const {p=O,axis=Y,angle=0,s=[1,1,1]}=fn(t);
    const q=[...mul(p,32),...mul(axis,32767*sin(angle/2)),32767*cos(angle/2),...mul(s,4096),0];
    k.splice(0,11,...q.map(Math.round));
   });
  }
  const spin=(i,r,d)=>write(i,t=>({angle:d(t)/r}));
  if(id==='DPFloatBath'){
   const flow=t=>smooth(t,.035,.94);
   spin(4,-76,t=>583*flow(t));
   write(6,t=>({s:[.025+.975*flow(t),1,1]}));
  }
  if(id==='DPAnnealingLehr'){
   // Two pitches run between masked entry and discharge.
   const travel=t=>254*smooth(t,.012,.98);
   spin(4,-76,travel);
   write(5,t=>({p:[145+travel(t),0,0]}));
   write(6,t=>({p:[181+travel(t),0,0]}));
  }
  if(id==='DPPaperMill'){
   const stroke=t=>smooth(t,.085,.639);
   spin(4,-87,t=>245*stroke(t));
   write(8,t=>{
    const a=stroke(t),drop=smooth(t,.89,.961);
    return {p:[53*smooth(t,.75,.89),0,-56*drop],s:t>=.971?O:[a,1,1]};
   });
   for(const s of sides)write(s<0?9:10,t=>({p:[0,s*45*(smooth(t,.802,.89)-smooth(t,.96,1)),0]}));
  }
  if(id==='DPRubberCalender'){
   const travel=t=>T*74*smooth(t,.022,.978);
   spin(4,-74,travel);spin(6,33,travel);spin(7,-122,travel);
   spin(9,50,travel);spin(10,50,travel);
   write(8,()=>({}));
  }
  if(id==='DPFibreBushing'){
   // Pay out at constant surface speed. Package area grows linearly;
   // integrate angular velocity over the changing winding radius.
   const r=t=>Math.sqrt(67**2+(134**2-67**2)*t);
   const angle=t=>T*4*(r(t)-67)/67;
   const traverse=t=>-117*cos(2*T*t);
   write(4,t=>({axis:X,angle:angle(t)}));
   write(5,t=>({axis:X,angle:angle(t),s:[1,r(t)/134,r(t)/134]}));
   write(6,t=>({p:[traverse(t),0,0]}));
   write(7,t=>{
    const radius=r(t),dy=-164,dz=184,d2=dy*dy+dz*dz,L=Math.sqrt(d2-radius*radius);
    const y=radius*(dy*radius-dz*L)/d2,z=radius*(dz*radius+dy*L)/d2;
    return {p:[traverse(t),0,0],axis:X,angle:Math.atan2(y-dy,dz-z),s:[1,1,L/200]};
   });
  }
 }
 return {body,drives,tracks};
};
