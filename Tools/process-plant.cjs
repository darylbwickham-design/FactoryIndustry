'use strict';
// A second, process-specific pass in the local frames of each service
// casting and rotating group. Leave the building, access and port datums alone.
module.exports=function(api,{id}){
 const {M,line,joint}=api;
 const {X,Y,Z,O,T,add,mul,cos,sin,xy,around,place,beam,box,turn,ring,rod,cyl,pipe,extract,merge,face}=M;
 const both=[-1,1],moving={},changes=[];
 const drive=(n,draw)=>moving['SM_Drive_'+id+'_'+n]=extract(draw);
 const change=(n,fn)=>changes.push([n,fn]);
 function tube(p,q,r,c=3){rod(p,q,r,c,24)}
 function boss(p,axis,r,side=1){
   const at=h=>add(p,mul(axis,h*side));
   cyl(p,r,22,1,axis,36,0,3);
   cyl(at(11),.84*r,12,6,axis,36,0,2);
   cyl(at(17),.57*r,14,3,axis,32,0,3);
   const [u,v]=M.frame(axis);
   around(8,t=>cyl(add(at(18),add(mul(u,r*.71*cos(t)),mul(v,r*.71*sin(t)))),r*.067,7,4,axis,6));
 }
 function bends(path,r,c=3){pipe(path,r,c,2.5,24)}
 function mix(x,base,h,r,style){
   // Replace the two suspended paddles by a bottom-raking truss,
   // a dissolving cage or two pitched impellers. The drive journal and
   // coupler are common. There is no stationary arm through the shaft.
   drive(6,()=>{
     const low=502-base;
     cyl([0,0,(low+103)/2],19,103-low,3,Z,48,0,2);
     turn(O,Z,[[89,0],[89,34],[98,43],[98,63],[108,66],[129,66],[142,59],[142,0]],2,48);
     around(10,t=>cyl(xy(t,47,143),5,7,4,Z,6));
     for(const z of [13,59,85])cyl([0,0,z],z===13?39:31,13,6,Z,40,17,2);
     if(style==='settle'){
        // Scrapers lead toward the sump. The drive bridge stays over water.
        for(const s of both)place(O,Z,s>0?0:Math.PI,()=>{
          beam([11,0,-28],[r-16,0,-28],21,17,6,3);
          beam([13,0,1],[r-19,0,-30],11,10,3,2);
          for(const d of [95,196,302]){
            beam([d,0,-28],[d,0,low+12],9,13,2,2);
            beam([d,0,-29],[d-81,0,low+19],7,7,3,1);
          }
          for(let j=0;j<6;j++){
            beam([19+j*50,12,low+16],[73+j*50,-13,low+16],7,24,3,1);
            beam([19+j*50,12,low+6],[73+j*50,-13,low+6],8,6,4,1);
          }
          box(188,0,low+36,291,12,13,2,2);
          box(r-36,0,-49,42,7,46,4,2);
        });
     }else if(style==='lime'){
       for(const z of [low+29,-40]){
         cyl([0,0,z],37,31,2,Z,36,18,4);
         cyl([0,0,z],r-19,14,1,Z,64,r-30,2);
         around(4,t=>beam(xy(t,23,z),xy(t,r-24,z),18,19,6,3));
       }
       around(8,t=>{
          const a=xy(t,r-25,low+26),b=xy(t+.38,r-25,-41);
          beam(a,b,17,24,3,3);
          for(let j=1;j<=4;j++){
             const z=low+24+(-66-low)*j/5;
             beam(xy(t+.076*j,r-26,z),xy(t+.076*j-.20,r-56,z+21),10,19,4,2);
          }
       });
     }else{
       for(const [z,radius,dir] of [[low+58,r-39,1],[-100,r-75,-1]]){
         cyl([0,0,z],42,63,2,Z,40,18,5);
         for(const s of both)cyl([0,0,z+s*30],45,9,6,Z,36,19,1.5);
         around(4,a=>place([0,0,z],Z,a+dir*.27,()=>{
            cyl([51,0,0],12,54,3,X,24);
            // Vary pitch and sweep along the pumping surface.
            const P=(f,b,s)=>[58+(radius-58)*f,dir*31*f*f+32*b,(24-16*f)*b*dir+3*s];
            for(let j=0;j<12;j++){
               const f=j/12,g=(j+1)/12;
               for(const s of both){
                 face([P(f,-s,s),P(g,-s,s),P(g,s,s),P(f,s,s)],s>0?4:1);
                 face([P(f,s,s),P(g,s,s),P(g,s,-s),P(f,s,-s)],2);
               }
            }
            for(const f of [0,1])face([P(f,-1,1),P(f,-1,-1),P(f,1,-1),P(f,1,1)],3,f?X:mul(X,-1));
         }));
       }
     }
   });
   // Dosing shoe has a proper bottom bore. Use the live liquid level for
   // the reach of the dose. Let the end travel down to meet it on opening.
   const [u,v]=style==='lime'?[88,-132]:style==='settle'?[189,-232]:[148,-158];
   cyl([u,v,base+55],15,31,3,Z,36,10,2);
   cyl([u,v,base+72],24,9,6,Z,36,10,1);
   line([[u,v,base+65],[u,v,base+123],[u,0,base+123]],11);
   change(5,(k,t,i,tracks)=>{
     if(k[7]<=8)return;
     const a=tracks(4)[i][9]/4096,s=Math.min(1,t/.046);
     k[9]=Math.round(4096*s*(base+42-491-h*a+2)/100);
   });
   if(style==='settle'){
     // Retaining weir and teeth on the exposed half of the tank.
     for(let j=1;j<31;j++)place([x,0,0],Z,T*j/62,()=>box(r+6,0,693,12,20,36,3,2));
     for(const t of [.32,1.15,2.02,2.83])place([x,0,0],Z,t,()=>{
        beam([r+7,0,564],[r+60,0,604],12,17,3,2);
     });
   }else if(style==='lime'){
     line([[259,396,692],[259,396,775],[88,396,775],[88,158,775]],16);
     for(const s of both)beam([259+s*37,395,671],[259+s*37,395,776],11,13,2,2);
   }else{
     for(const t of [-1.25,-.91,-.57,.57,.91,1.25])place([x,0,0],Z,t,()=>{
        box(r+14,0,635,23,28,256,3,4);
        for(const z of [522,746])cyl([r+30,0,z],9,13,4,X,6);
     });
   }
 }
 function ports(x,r,z,n,size,offset=0){
   // Seated inspection covers facing the service side of the shell.
   for(let j=0;j<n;j++)place([x,0,z+j*size*2.41],Z,offset,()=>{
      cyl([0,-r,0],size*.71,47,2,Y,40,0,4);
      boss([0,-r-26,0],Y,size,-1);
      for(const sign of both)cyl([sign*size*.76,-r-35,0],.12*size,size*.86,1,Z,16);
   });
 }
 function stay(x,r,rx,ry,heights){
    for(const z of heights){
      const p=[rx,ry,z],d=M.unit([rx-x,ry,0]),from=add([x,0,z],mul(d,r-8));
      ring(p,Z,21,3,6,32,8);
      cyl(p,24,17,1,Z,32,18,2);
      beam(from,p,13,16,2,2);beam(add(from,[0,0,-69]),p,10,11,3,2);
    }
 }
 function fixed(){
   switch(id){
   case 'DPSettlingTank': mix(-28,753,212,361,'settle');break;
   case 'DPProcessReactor':mix(0,840,299,238,'process');break;
   case 'DPLimeSlaker':mix(-35,807,266,194,'lime');break;
   case 'DPPrecastBed':{
     // A screed on the delivery side just clears the concrete. The old
     // rectangular slug had a 37 cm interference with the poured surface.
     drive(5,()=>{
        for(let i=-5;i<=5;i++){
          const y=30*i;
          turn([0,y,0],Z,[[-61,0],[-60,5],[-56,8],[-14,10],[-2,13],[1,12],[1,0]],18,14);
        }
     });
     drive(4,()=>{
       box(0,0,18,85,401,46,2,6);
       for(const s of both){
         box(0,s*218,74,71,44,152,1,7);
         cyl([0,s*222,119],33,39,6,Y,32,0,3);
         cyl([0,s*242,119],16,11,3,Y,12,0,1);
         beam([0,s*148,25],[0,s*208,117],26,27,3,3);
         beam([-33,s*156,0],[-33,s*156,-222],12,13,1,2);
       }
       turn(O,Z,[[-151,0],[-151,25],[-60,31],[-35,74],[16,76],[16,65],[-30,63],[-54,19],[-135,16],[-135,0]],3,40);
       box(0,0,-161,42,344,36,6,5);
       for(let j=-5;j<=5;j++){
          const y=j*30;
          bends([[0,y*.15,-77],[0,y,-111],[0,y,-165]],8,2);
          cyl([0,y,-177],14,12,3,Z,20,8,1);
       }
       box(-33,0,-227,12,348,22,4,2);
     });
     change(6,(k,t,i,get)=>{
       if(k[7]<=8)return;
       k[7]=Math.round(4096*Math.min(1,(51+get(4)[i][0]/32)/705));
     });
     for(const s of both)box(0,s*181,567,747,10,80,1,2);
     for(let j=0;j<12;j++)cyl([-330+j*60,0,531],5,352,3,Y,12);
     break;}
   case 'DPFilterPress':{
     // Underflow trough, low cone and a solids screw. Seven separate
     // filter cakes fall through the opened pitch instead of one block.
     for(const s of both){
       beam([-315,s*165,504],[277,s*165,504],21,26,1,3);
       for(let j=0;j<7;j++){
         const x=-270+73*j;
         beam([x,s*164,498],[x,s*88,444],12,15,2,2);
       }
       box(-20,s*162,471,602,9,57,3,2);
     }
     cyl([-20,0,445],33,568,1,X,48,25,3);
     tube([-305,0,447],[278,0,447],13,3);
     for(let j=0;j<12;j++)cyl([-266+44*j,0,447],23,6,4,X,20,12,1);
     drive(13,()=>{
       for(let j=0;j<7;j++){
          const x=-247.5+73*j;
          for(let k=0;k<6;k++){
             const y=(k-2.5)*50;
             box(x,y,2*sin(3*j+k),14+2*sin(j+5*k),49,51+4*cos(k*j+1),18,4);
             cyl([x,y,-26],5+2*cos(j+k),12,18,Z,7);
          }
       }
     });
     change(13,(k,t)=>{
        const f=Math.max(0,(t-.82)/.135);
        if(t<.82||f>=1){k[7]=k[8]=k[9]=0;return}
        k[7]=k[8]=k[9]=4096;k[2]=Math.round((171-209*f*f)*32);
     });
     break;}
   case 'DPCementMill':{
     // Annular discharge grate with radial lifters. Keep the bore open.
     cyl([362,0,710],178,9,1,X,80,109,2);
     cyl([363,0,710],121,10,3,X,64,93,2);
     around(16,t=>place([366,0,710],X,t,()=>{
        box(0,146,0,4,57,12,2,.7);
        cyl([2,160,0],6,2,4,X,6);
     }));
     for(const s of both){
       beam([372,s*82,649],[409,s*63,468],11,26,6,2);
       beam([365,s*154,463],[398,s*66,585],17,14,3,3);
       box(405,s*56,460,82,36,18,2,2);
     }
     // A low discharge boot below the grate leaves the drum nose clear.
     turn([399,0,0],Z,[[471,34],[486,45],[561,74],[589,74],[589,65],[565,65],[485,29],[471,26],[471,34]],3,40);
     bends([[399,0,493],[399,0,447],[502,0,407]],30,3);
     break;}
   case 'DPPropagationNursery':{
     // The original carrier crossed right through growing stock at stem
     // height. Raise the spray rail above mature tips and wet each row.
     drive(18,()=>{
        cyl([0,0,192],11,468,3,Y,32,0,2);
        cyl([0,0,233],15,91,2,Z,28,0,2);
        box(0,0,266,64,77,24,6,4);
        for(const s of both){
           beam([0,0,251],[0,s*176,194],10,10,1,2);
           for(const y of [97,141,185]){
              cyl([0,s*y,189],16,24,2,Z,24,0,2);
              cyl([0,s*y,173],9,13,4,Z,18,0,1);
              around(5,t=>rod([3*cos(t),s*y+3*sin(t),168],[12*cos(t),s*y+12*sin(t),138],.72,4,6));
           }
        }
     });
     const smooth=t=>t*t*(3-2*t);
     change(18,(k,t)=>{k[0]=Math.round(32*748*smooth(t<=.69?t/.69:(1-t)/.31))});
     for(const s of both){
        for(let j=-3;j<=3;j++)cyl([102*j,141*s,611],44,9,1,Z,36,38,1);
        tube([-379,s*238,555],[379,s*238,555],11,3);
     }
     break;}
   default:secondary();
   }
 }

 function secondary(){
   switch(id){
   case 'DPGasScrubber':{
     // The two trays can be withdrawn separately from the recirculation
     // tower. Pipe return enters the spray disperser above each stage.
     for(const z of [1040,1305]){
       cyl([-97,0,z],153,35,2,Z,72,141,3);
       ports(-97,145,z,1,42,.84);
       const y=z===1040?89:49;
       const elbow=[[-277,217,z+36],[-277,y,z+36],[-212,y,z+36]];
       if(z===1305)elbow.unshift([-277,217,902]);
       bends(elbow,13,4);
       joint([-251,y,z+36],X,23,9,6);
     }
     for(const z of [919,1158])beam([-277,217,z],[-171,91,z],14,14,2,2);
     // Entrained droplets drain back from the horizontal disengager.
     cyl([302,111,1026],67,61,2,Z,48,23,4);
     for(const z of [998,1044])cyl([302,111,z],72,8,1,Z,48,32,1);
     break;}
   case 'DPTarStill':{
     // A fired pot below the stripping section. Low-level draw and a
     // refractory fire mouth to the front, opposite the condenser worm.
     turn([-162,0,0],Z,[[458,172],[458,216],[479,223],[638,223],[678,198],[695,177],[690,172],[458,172]],1,72);
     for(const z of [477,632])cyl([-162,0,z],228,14,3,Z,72,217,2);
     for(let j=0;j<25;j++)place([-162,0,558],Z,j*T/25,()=>box(225,0,0,11,33,138,18,4));
     ports(-162,224,550,1,65);
     bends([[-162,-123,1111],[-162,-183,1111],[84,-183,1111],[84,-183,618],[214,-183,618]],18);
     for(const z of [691,1012])beam([84,-183,z],[-80,-119,z],14,17,2,2);
     tube([214,-183,618],[214,-183,449],22);
     break;}
   case 'DPRecoveryBoiler':{
     // Independent draft fluctuations at the two sight glasses. Both
     // axes now wrap without a sudden change in apparent flame size.
     for(const n of [4,5])change(n,(k,t)=>{
       const a=T*t,p=n===4?0:2.16;
       k[7]=Math.round(4096*(.757+.139*sin(7*a+p)+.065*cos(11*a+2*p)));
       k[9]=Math.round(4096*(.773+.068*cos(3*a+p)+.026*sin(9*a-p)));
     });
     // Soot-blower rails and buckstays across the exposed rear waterwall.
     for(const z of [934,1252,1555]){
       for(const t of both)box(-70,261,z+t*23,549,38,12,3,2);
       box(-70,256,z,539,14,44,2,2);
       for(const x of [-290,-166,-42,82,152])cyl([x,274,z],8,28,4,Y,6);
     }
     for(const x of [-295,-150,-5,140]){
        tube([x,265,712],[x,265,1594],8);
        for(const z of [926,1244,1547])cyl([x,268,z],15,29,1,Z,18,6,1);
     }
     for(const z of [713,1041,1398]){
       cyl([198,0,z],51,61,1,X,40,0,4);
       boss([230,0,z],X,47);
     }
     break;}
   case 'DPAcidPlant':{
     // Catalyst converter beds and insulated expansion joints.
     for(const z of [906,1274,1644]){
       turn([114,0,z],Z,[[-49,159],[-41,174],[-32,178],[32,178],[41,174],[49,159],[-49,159]],2,64);
       ports(114,174,z,1,39,-.82);
       for(const sign of both)cyl([114,0,z+sign*28],182,9,4,Z,64,172,1);
     }
     stay(114,161,-305,111,[1227,1536,1776]);
     break;}
   case 'DPSolventStill':{
     // Joint between the reflux condenser and a graduated takeoff drum.
     ports(-119,142,1080,1,46,.81);
     bends([[302,112,958],[302,112,1071],[302,179,1071],[302,179,535],[222,179,535]],14,4);
     for(const z of [614,866]){
       beam([302,179,z],[302,98,z],12,14,1,2);
       cyl([302,179,z],21,14,6,Z,28,13,1);
     }
     for(let j=0;j<8;j++)cyl([302,179,973+j*9],19,4,1,Z,28,13);
     break;}
   case 'DPPulpDigester':{
     // A jacketed chip elevator with a curved crown feeding a chip lock.
     // Outer case and the return boot share a frame, clear of the deck.
     const x=-256;
     for(const y of [-164,-51]){
       cyl([x,y,1096],45,1212,3,Z,44,0,5);
       for(const z of [579,885,1238,1553])cyl([x,y,z],51,19,6,Z,36,39,3);
     }
     for(const z of [511,1695]){
       cyl([x,-107,z],105,91,2,X,56,0,10);
       boss([x-49,-107,z],X,64,-1);
     }
     for(const z of [614,989,1529]){
       beam([x,-107,z],[-164,-107,z],28,22,1,4);
       beam([x,-107,z],[-179,-107,z-104],16,16,3,3);
     }
     beam([x,-107,1721],[-115,-107,1612],78,83,3,7);
     for(const s of both)beam([x,-107+s*42,1742],[-121,-107+s*42,1633],10,86,6,2);
     ports(6,214,1631,1,56,-.61);
     break;}
   case 'DPFeedHeater':{
     // Saddle the two passes at their tangent lines. Add a capped return
     // and hinged tube-sheet plugs so the U-bend terminates in a waterbox.
     for(const [y,z,r] of [[-49,614,129],[199,876,111]]){
       for(const x of [-182,182]){
         cyl([x,y,z],r+7,31,3,X,64,r-3,2);
         beam([x,y-r*.6,z-r*.8],[x,y-r*.46,447],24,26,1,3);
       }
       boss([y<0?293:272,y,z],X,r*.78);
     }
     for(const y of [-331,254])for(const x of [-139,131]){
       beam([x,y,742],[x,y<0?-140:199,y<0?662:810],22,18,1,3);
       cyl([x,y,745],33,19,2,X,36,22,2);
     }
     break;}
   case 'DPFractionatingColumn':{
     // Reflux downcomer and side draws need radial shoes rather than one
     // unsupported riser, particularly above the upper circular landing.
     stay(-99,194,302,111,[1004,1710,1990,2360,2601]);
     for(const [z,a] of [[854,.9],[1305,-.83],[1842,.85],[2458,-.86]])ports(-99,194,z,1,37,a);
     for(const z of [1845,2520])for(let j=-4;j<=4;j++)cyl([302,111,z+9*j],29,5,3,Z,28,19,1);
     break;}
   case 'DPAirCompressor':{
     // The exposed crossheads travel 108 cm with 120 degree phasing.
     // Split bearing and slide rails leave the moving shoe visible.
     for(let j=-1;j<=1;j++){
       const x=j*192;
       for(const s of both){
         box(x+52*s,-85,640,12,94,192,1,3);
         box(x+51*s,-135,640,17,10,194,4,2);
         for(const z of [558,701])cyl([x+51*s,-142,z],7,10,3,Y,6);
       }
       cyl([x,-85,735],62,18,2,Z,48,31,3);
       cyl([x,-85,900],68,29,2,Z,48,18,4);
       around(8,t=>cyl(add([x,-85,914],xy(t,51)),6,11,4,Z,6));
       bends([[x,-141,837],[x,-209,837],[x,-209,673],[x,-333,673]],12,3);
       joint([x,-209,724],Z,21,9,6);
     }
     break;}
   case 'DPAirCondenser':{
     for(const x of [-221,191])for(const y of [-159,159]){
        // Pressed bellmouth, spoke guard and stand-offs on the fixed rim.
        turn([x,y,0],Z,[[777,141],[785,148],[839,148],[851,153],[856,153],[857,148],[842,141],[777,141]],1,72);
        for(const r of [44,81,115,144])ring([x,y,858],Z,r,2.25,3,56,6);
        around(6,t=>{
           const p=add([x,y,858],xy(t,144));
           tube([x,y,858],p,2.4,3);
           cyl(p,5,12,4,Z,6);
        });
     }
     for(const y of [-239,239])for(const x of [-328,317])
       beam([x,y,662],[x,y,775],23,27,3,3);
     break;}
   case 'DPSurfaceCondenser':{
     // Dished bolted bonnet, vent cock and bolted main split.
     turn([299,35,673],X,[[-3,0],[-3,147],[14,147],[20,137],[26,109],[30,69],[32,27],[32,0]],2,72);
     around(20,t=>cyl([321,35+137*cos(t),673+137*sin(t)],7,21,4,X,6));
     boss([331,35,673],X,39);
     bends([[316,35,788],[316,35,882],[213,35,882],[213,35,806]],13);
     for(const x of [-196,164]){
       cyl([x,35,673],166,17,1,X,64,156,1);
       for(const s of both)beam([x,35+137*s,606],[x,35+113*s,439],26,28,3,3);
     }
     break;}
   case 'DPCoolingTower':{
     // Natural draft. X-shaped piers bear on the intake basin and run
     // to the shell ring. Nothing rotates in the throat.
     for(let j=0;j<22;j++){
        const a=T*j/22;
        for(const s of both)beam(xy(a+s*.119,410,463),xy(a-s*.116,402,650),16,17,3,3);
        cyl(xy(a+.119,410,457),20,22,1,Z,20,0,3);
     }
     cyl([0,0,468],423,27,3,Z,112,393,4);
     cyl([0,0,647],418,25,1,Z,112,396,4);
     for(let j=-3;j<=3;j++){
       const x=j*86;
       cyl([x,-282,668],16,19,2,Z,24,8,2);
       bends([[x,-282,668],[x,-282,707],[x,-155,707]],9);
     }
     break;}
   case 'DPPressureSwingSeparator':{
     // A paired equalisation chest with moving indicators keyed to
     // opposite towers. The original gauges rose together.
     for(const s of both){
        const x=186*s;
        for(const z of [661,997])cyl([x,42,z],164,26,3,Z,64,155,3);
        bends([[x,-99,790],[x,-275,790],[s*75,-275,790],[s*75,-275,558]],17);
        cyl([s*75,-275,684],36,74,2,Z,32,0,6);
        cyl([s*75,-275,727],42,16,3,Z,32,0,3);
        for(const t of both)tube([x+98*t,-85,685],[x+98*t,-85,998],6,4);
        change(s<0?4:6,(k,t)=>{k[9]=Math.round(4096*(.52+s*.4*Math.tanh(3.6*sin(T*t))/Math.tanh(3.6)))});
        change(s<0?5:7,(k,t)=>{
           const a=s*.67*Math.tanh(3.6*sin(T*t));
           k.splice(3,4,0,Math.round(32767*sin(a)),0,Math.round(32767*cos(a)));
        });
     }
     tube([-75,-275,681],[75,-275,681],16);
     break;}
   default: throw Error(id);
   }
 }
 return {
    service:true,
    body(m){merge(m,extract(fixed))},
    drives(){return moving},
    tracks(rows){
       const get=n=>rows.find(r=>r.part.endsWith('_'+n)).keys;
       for(const [n,fn] of changes){
         const keys=get(n);
         keys.forEach((k,i)=>fn(k,i/(keys.length-1),i,get));
       }
    }
 };
};
