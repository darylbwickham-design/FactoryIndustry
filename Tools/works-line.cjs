'use strict';
// Replacement actuators use the original component frames. All dimensions
// refer to the tool itself. No shared world-space kit or socket transforms.
module.exports=function(api,{id}){
 const {M,impeller}=api;
 const {X,Y,Z,O,T,PI,add,sub,cross,mul,unit,xy,cos,sin,face,box,beam,rod,turn,cyl,ring,extract,place,around,pipe,sweep}=M;
 const sides=[-1,1],parts={};
 const drive=(n,f)=>parts['SM_Drive_'+id+'_'+n]=extract(f);
 // Rolled helical sheet. Use cosine spacing at the leading and trailing
 // edges. The section has a round nose and a narrow folded trailing seam.
 function turbine(R,h,c,twist){
   for(const s of sides){
     turn([0,0,s*h],Z,[[-22,31],[-22,61],[-17,72],[-9,84],[9,84],[17,72],[22,61],[22,31],[-22,31]],2,72);
     cyl([0,0,s*(h+15)],78,9,6,Z,64,53,1);
     around(12,t=>cyl(xy(t,61,s*(h+20)),5,10,4,Z,6));
   }
   around(3,(t,blade)=>{
     function P(v,u){
       const theta=t+twist*v;
       const f=.5+.5*cos(u);
       const thick=c*.086*sin(u)*(.57+f*.86);
       return add(xy(theta,R+thick,h*(2*v-1)),xy(theta+PI/2,c*(f-.5)));
     }
     const N=(v,u)=>unit(cross(sub(P(v+.0001,u),P(v-.0001,u)),sub(P(v,u+.0001),P(v,u-.0001))));
     for(let i=0;i<72;i++)for(let j=0;j<32;j++){
       const coords=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([v,u])=>[v/72,T*u/32]);
       const band=i<4||i>67||i===8||i===63;
       const paint=band?6:j===0||j===31||j===15||j===16?3:j<16?blade===1?6:5:8;
       face(coords.map(p=>P(...p)),paint,coords.map(p=>N(...p)),coords.map(([v,u])=>[u/T,v]));
     }
     for(const s of sides){
       const v=(1+s)/2;
       for(let j=0;j<32;j++)face([P(v,T*j/32),P(v,T*(j+1)/32),xy(t+twist*v,R,s*h)],2,mul(Z,s));
       place([0,0,s*h],Z,t+twist*v,()=>{
          // Each airfoil bears on two clamp shoes. Taper from the
          // hub to the shoe, with tension rods to the two sides.
          beam([54,0,0],[R,0,0],25,24,2,4);
          for(const q of sides){
             const p=[R,q*c*.28,0];
             beam([59,q*26,-s*4],p,12,14,3,3);
             box(R,q*c*.23,0,27,c*.35,17,6,3);
             cyl(p,12,26,1,Z,24,0,2);
             cyl(add(p,[0,0,s*14]),8,9,4,Z,6);
             rod([83,0,0],[R,q*c*.27,0],4,1,16);
          }
       });
     }
   });
 }
 function wheel(radius,z,travel,r){
    const p=[0,0,z];
    cyl([0,0,(z+travel)*.5],r,z-travel,4,Z,28,0,1);
    for(let i=0;i<6;i++)cyl([0,0,travel+12+i*6],r+1.5,3,3,Z,24);
    cyl([0,0,z-18],r*1.65,11,2,Z,36,0,2);
    cyl(p,r*1.49,16,1,Z,40,0,2);
    ring(p,Z,radius-5,5,6,48,10);
    around(5,t=>{
       const a=xy(t-.22,r,z-6),b=xy(t,radius*.61,z-5),c=xy(t+.08,radius-4,z);
       beam(a,b,6,7,2,1);beam(b,c,7,6,2,1);
    });
    cyl([0,0,z+8],r*.89,8,4,Z,6);
 }
 function cap(r,z){
    turn(O,Z,[[z-8,0],[z-8,r*.70],[z-4,r],[z+3,r],[z+6,r*.78],[z+8,r*.28],[z+8,0]],6,48);
    around(6,t=>cyl(xy(t,r*.69,z+6),r*.1,5,3,Z,6));
 }
 function nozzle(w,n){
   for(let j=0;j<n;j++){
     const y=(j-(n-1)/2)*w;
     // A fan of staggered dosing threads intersects the material bed.
     // Taper the edge filaments. There is no square curtain between them.
     for(let i=-2;i<=2;i++){
       const x=i*1.18;
       const path=[[x,y,0],[x*.75,y,-22],[x*1.6,y+i*3,-81],[x*2.3,y+i*5,-125]];
       sweep(path,1.68-.145*Math.abs(i),4,8);
     }
   }
 }
 switch(id){
 case 'RidgeRotor':drive(2,()=>turbine(232,417.5,126,1.75));break;
 case 'HighMast':
   drive(2,()=>turbine(472,330,246,1.38));drive(3,()=>turbine(411,362,221,-1.38));break;
 case 'Still':{
   for(const n of [3,5,7])drive(n,()=>impeller(n===5?64:65,15,n===5?9:7));
   for(const n of [9,11,13])drive(n,()=>{
     ring(O,Y,40,4,6,48,10);
     cyl(O,12,21,3,Y,32,0,2);
     around(4,t=>place(O,Y,t,()=>beam([8,4,-5],[39,0,4],6,6,2,1)));
     cyl([0,-12,0],7,7,4,Y,6);
   });
   break;}
 case 'Washdeck':
    for(const n of [7,9])drive(n,()=>nozzle(48,5));
    for(const n of [4,5])drive(n,()=>{
       // Chevron brush rows on a smaller diameter core leave a central
       // split for drainage. The spindle still enters both end bearings.
       cyl(O,30,624,3,Y,48,0,3);cyl(O,49,428,1,Y,64,24,2);
       for(const s of sides){
         for(const d of [218,258,289])cyl([0,s*d,0],d===218?54:36,14,2,Y,40,26,2);
         around(12,t=>{for(let j=0;j<9;j++){
           const a=t+j*.062;
           place([0,s*(11+23*j),0],Y,a,()=>box(55,0,0,19,21,12,j%3?8:2,2));
         }});
       }
    });
    break;
 case 'Cylindermill':
   for(const n of [7,8])drive(n,()=>{
      cyl(O,11,605,3,Y,36,0,1);
      cyl(O,28,419,4,Y,64,9,2);
      for(const s of sides){
         cyl([0,s*212,0],26,14,1,Y,36,9,2);
         cyl([0,s*224,0],21,15,2,Y,32,9,2);
         for(let j=0;j<5;j++)cyl([0,s*(223+13*j),0],13,4,4,Y,24,10);
         for(const d of [71,146,199])cyl([0,s*d,0],28.33,2,3,Y,48,25);
      }
   });
   drive(10,()=>{
      // A raked shear meets the moving web progressively across its width.
      beam([3,-215,-1],[3,215,5],9,57,4,1);
      box(-2,0,49,31,475,34,1,4);
      for(let j=-4;j<=4;j++)cyl([16,50*j,48],5,10,3,X,6);
      for(const s of sides){
         cyl([-6,s*184,98],10,81,4,Z,20,0,1);
         cyl([-6,s*184,68],17,16,2,Z,24,7,1);
      }
   });
   break;
 case 'Settler':
   for(const n of [2,3])drive(n,()=>wheel(37,118,11,10));
   drive(6,()=>{
      cyl(O,9,9,3,Y,32,0,1);
      beam([0,-4,-7],[0,-4,36],5,3,6,1);
      cyl([0,-4,-5],4,6,1,Y,18);
   });
   break;
 case 'Preheater':
   for(let j=2;j<14;j++)drive(j,()=>{
     // Thin pressure-operated butterfly pads on the twin steam chests.
     box(0,0,-4,113,22,6,1,2);
     for(const s of sides)cyl([s*47,0,-1],8,9,3,Z,16,0,1);
     for(let i=-3;i<=3;i++)box(i*11,0,.5,8,24,7,j<8?6:2,1);
   });
   break;
 case 'Fractionator':
   for(let j=2;j<=8;j++)drive(j,()=>{
      // Individual side-draw locks. Steel stems slide with the spool,
      // and the amber witness marks can be seen above the access levels.
      cyl([0,5,0],12,23,3,Y,32,0,2);
      cyl([0,-5,0],15,9,1,Y,40,0,2);
      box(0,-6,0,57,7,19,2,2);
      for(const s of sides)cyl([22*s,-9,0],6,6,4,Y,6);
      box(0,-11,0,7,3,25,6,1);
   });
   for(const j of [9,10])drive(j,()=>wheel(37,118,11,10));
   break;
 case 'Reactor':
   drive(4,()=>{
      // Couple the stirrer reducer to its shaft through a flexible insert
      // retained by paired hubs. The old cage was open above the motor.
      cyl(O,37,100,1,Z,48,0,3);
      for(const s of sides){
        cyl([0,0,s*22],88,13,2,Z,64,31,3);
        cyl([0,0,s*38],64,14,3,Z,56,28,2);
        around(12,t=>cyl(xy(t,73,s*28),6,10,4,Z,6));
      }
      around(12,t=>place(O,Z,t,()=>box(65,0,0,19,17,36,6,3)));
      cap(34,42);
   });
   break;
 case 'Accelerator':
   for(let j=7;j<=10;j++)drive(j,()=>{
      // The beam travels on the existing rail. Four fading shells have
      // independent phase offsets in the existing beam-on interval.
      const r=80-(j-7)*5;
      for(const [x,w,k] of [[-27,4,-9],[-18,6,-6],[-7,9,-3],[3,10,0],[11,4,-1]])
        cyl([x,0,0],r+k,w,13,X,64,r+k-7,1);
   });
   break;
 case 'Transmuter':
   drive(6,()=>{
      // The lift is extensible. Only the polished ram barrel scales.
      // The gland and head are carried rigidly by the platen above it.
      cyl([0,0,29],91,58,4,Z,72);
      around(12,t=>place(O,Z,t,()=>box(91,0,29,2,7,58,3)));
   });
   drive(7,()=>{
      turn(O,Z,[[-48,0],[-48,103],[-43,112],[-31,112],[-26,129],[-15,131],[-9,120],[-9,0]],1,80);
      cyl([0,0,-30],114,8,6,Z,72,108,1);
      around(12,t=>cyl(xy(t,119,-12),5,9,4,Z,6));
      for(const r of [55,96])cyl([0,0,-9],r,5,4,Z,64,r-9,.8);
   });
   break;
 case 'Boiler':
    for(const j of [8,11])drive(j,()=>wheel(57,161,10,12));
    drive(9,()=>place([0,-5,0],X,PI/2,()=>impeller(108,22,11)));
    break;
 case 'SteamTurbine':
    drive(3,()=>place([7,0,0],Y,PI/2,()=>impeller(131,24,13)));
    drive(4,()=>wheel(57,161,10,12));
    for(const j of [5,6,7])drive(j,()=>{
       cyl([0,0,1],12,47,4,Z,28,0,1);
       for(let k=0;k<5;k++)cyl([0,0,-15+7*k],20,3,3,Z,28,10,.7);
       cap(32,29);
    });
    break;
 case 'Ropeway':{
    drive(3,()=>{
       // Grooved hoist, flanged cheeks and a single contiguous winding.
       cyl(O,47,92,1,X,64,0,3);
       for(const s of sides){
         cyl([s*44,0,0],73,11,2,X,56,0,3);
         cyl([s*49,0,0],31,4,3,X,32,0,1);
         around(8,t=>cyl([s*50,56*cos(t),56*sin(t)],4,5,4,X,6));
       }
       sweep(Array.from({length:321},(_,i)=>[-35+70*i/320,51*cos(T*i/32),51*sin(T*i/32)]),3.4,4,8);
    });
    drive(4,()=>{
       box(0,0,0,219,185,20,1,4);
       for(let j=-5;j<=5;j++)box(j*18,0,9,12,168,4,3,.8);
       for(const s of sides){
         box(0,s*86,13,219,15,21,6,2);
         box(s*109,0,25,19,83,92,2,4);
         for(const z of [-5,49]){
            cyl([s*110,0,z],17,112,1,Y,32,0,2);
            for(const q of sides)cyl([s*110,q*48,z],16,21,4,Y,24,0,2);
         }
       }
    });
    break;}
 default:throw Error(id);
 }
 return {drives(){return parts}};
};
