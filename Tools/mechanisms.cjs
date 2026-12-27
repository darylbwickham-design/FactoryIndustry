'use strict';
const path=require('node:path');
module.exports=function({M,art,asset,access,joint,line,drum}){
 const {PI,T,O,X,Y,Z,add,mul,sub,cross,unit,xy,box,place,beam,rod,pipe,cyl,ring,plate,turn,face,around}=M;
 const H=require(path.join(art,'hardware.cjs')),both=[-1,1];
 // Old fan cassette. Match just the stationary faces of the factory casting.
 function fan(x,z,r){
    cyl([x,0,z],r+13,24,1,Z,24);ring([x,0,z+18],Z,r+6,9,6);
    for(const f of [.38,.68,1])ring([x,0,z+47],Z,r*f,3,2);
    around(5,t=>rod([x,0,z+46],[x+Math.cos(t)*r,Math.sin(t)*r,z+46],3,2));
 }
 const edits={
 Mixer:{
    body(){
        // Place the dry feeders under the access landing. A transverse
        // dosing screw feeds an enclosed bucket elevator on the blind cheek.
        for(const y of [-1000,-600,-200]){
            box(-416,y,270,201,217,158,2,14);
            for(const s of both)box(-407,y+s*99,263,189,24,137,3,4);
            cyl([-426,y,333],62,109,6,X,40,0,6);
            for(const x of [-475,-391])cyl([x,y,333],69,12,1,X,48,0,2);
        }
        cyl([-328,-623,262],77,928,2,Y,64,0,7);
        for(let j=0;j<5;j++)cyl([-328,-1040+j*199,262],82,19,6,Y,48,0,3);
        // Raised feed and return galleries bring the wet row into a common
        // metering rack. Separate isolators on the three solution lines.
        for(let j=0;j<3;j++){
            const y=200+j*400;
            line([[-487,y,180],[-487,y,304],[-369,y,304],[-369+j*93,y,336],[-369+j*93,251,336]],23,j===1?3:2);
            box(-497,y,248,95,113,138,2,9);
            cyl([-465,y,336],27,29,1,Z,28,0,3);ring([-465,y,363],Z,37,4,15,32);
            around(4,t=>rod([-465,y,363],add([-465,y,363],xy(t,37)),3,3));
        }
        box(-397,637,110,375,984,48,1,11);
        for(const y of [245,603,967]){
            box(-325,y,66,281,53,112,2,6);
            for(const s of both)box(-324+s*140,y,20,91,103,39,3,5);
        }
        for(const s of both){
            box(s*411,-604,220,79,351,239,2,12);
            beam([s*411,-749,188],[s*327,-319,329],66,67,6,7);
        }
        // Serviceable scavenge pump, washdown feed and local control manifold.
        drum(346,-464,233,78,224,6,Y);
        for(const y of [-514,-471,-428])cyl([346,y,233],82,12,3,Y,48,0,1);
        line([[341,-462,279],[341,-462,331],[231,-462,331],[231,-227,331]],18,4);
        box(532,-709,133,143,405,191,2,11);
        access(533,-920,154,141,135,-1);
        line([[567,-491,162],[567,-362,162],[446,-362,162],[446,-196,162]],31);
    }
 },
 DPClinkerCooler:{
    remove(cut){
        cut(()=>{fan(-243,823,121);fan(243,823,121);
          for(const s of both){
            box(s*307,0,574,108,431,123,2,6);
            for(const t of both)box(s*243,t*193,708,41,40,222,3,5);
            box(s*243,0,808,291,434,32,2,5);
          }
        });
    },
    body(){
        // The near blower shifts downstream of the diverter. Both cassettes
        // have open bores. The grate car sweeps +/-154 at z 569..642.
        for(const s of both){
            box(0,s*184,585,900,42,66,1,6);
            box(0,s*186,648,901,29,82,6,6);
            for(let j=-3;j<=3;j++)box(j*118,s*202,648,97,8,58,2,3);
            for(const x of [-137,111,362]){
                box(x,s*193,712,32,39,194,3,4);
                beam([x,s*187,673],[x+(x>0?-76:76),s*187,785],18,24,2,3);
            }
            box(111,s*183,800,543,48,54,1,5);
            for(let j=0;j<6;j++)box(-115+j*91,s*203,803,66,15,21,6,3);
        }
        for(const x of [-12,243]){
            cyl([x,0,805],126,77,2,Z,80,120,2);
            cyl([x,0,846],127,29,6,Z,80,120,2);
            for(const s of both)box(x,s*141,809,126,73,41,2,5);
            for(const r of [40,76,111,124])ring([x,0,871],Z,r,2,3,64,8);
            around(8,t=>rod([x,0,872],add([x,0,872],xy(t,125)),3,1,10));
            cyl([x,0,872],26,10,1,Z,32,0,2);
            for(const t of [0,PI])rod([x+124*Math.cos(t),0,872],[x+124*Math.cos(t),0,851],3,3);
        }
        // Two air returns below the travelling grate.
        for(const x of [12,269])access(x,-203,520,184,92,-1);
    }
 },
 DPCoolingTower:{
    remove(cut){cut(()=>fan(0,2220,247))},
    body(){
        // Hollow lip, downwind service beacon and internal drift eliminators.
        cyl([0,0,2236],300,34,3,Z,112,287,3);
        around(24,t=>place(O,Z,t,()=>{
            box(292,0,2244,20,23,46,2,4);cyl([292,0,2269],6,6,4,Z,8);
        }));
        for(let j=-8;j<=8;j++){
            const x=25*j,h=2*Math.sqrt(222**2-x*x);
            beam([x,-h/2,2067],[x,h/2,2067],8,27,1,2);
        }
    }
 },
 DPTimberSplitter:{
    remove(cut){
        cut(()=>{
            H.extrusion([0,0,774],X,Y,[[0,0],[129,-35],[129,35]],188,3,4);
            box(-332,0,653,192,202,139,2,6);cyl([-332,0,651],64,246,6,X,16);
        });
    },
    body(){
        // Feed bed z593. Split into two outfeed fences at the riving knife.
        for(const s of both){
            box(10,s*153,688,77,42,236,2,7);
            box(10,s*154,757,109,66,87,6,8);
            joint([10,s*189,757],Y,51,16,8);
            for(const x of [-325,-211,215,335]){
                box(x,s*(x>0?102:96),643,37,36,99,3,5);
                cyl([x,s*(x>0?86:72),651],20,89,1,Z,32,0,4);
                cyl([x,s*(x>0?86:72),699],11,9,4,Z,6);
            }
            for(let j=0;j<13;j++)cyl([-362+60*j,s*58,587],12,103,3,Y,20);
        }
        // Rolled guard leaves the working arc open. Arbor mounted in
        // bearings beyond both fences, a belt case at the motor side.
        for(let j=0;j<32;j++){
            const u=Math.PI*j/32,v=Math.PI*(j+1)/32;
            const p=(a,y,r)=>[10+r*Math.cos(a),y,757+r*Math.sin(a)];
            for(const s of both)face([p(u,s*18,37),p(v,s*18,37),p(v,s*18,170),p(u,s*18,170)],6,mul(Y,s));
            face([p(u,-18,170),p(v,-18,170),p(v,18,170),p(u,18,170)],2,[Math.cos((u+v)/2),0,Math.sin((u+v)/2)]);
        }
        cyl([10,0,757],38,47,1,Y,56,26,2);
        H.extrusion([10,217,757],X,Z,[[-183,-221],[-103,-231],[33,-22],[24,31],[-29,33],[-185,-142]],26,6,2);
        for(const [x,z] of [[10,757],[-129,565]])cyl([x,218,z],29,16,1,Y,38,0,4);
        // Dust collection manifold, blade guide and low splitter.
        pipe([[10,0,921],[10,0,963],[10,142,963],[-289,142,963],[-289,142,582]],24,3,2,32);
        for(const z of [613,718,823,891])cyl([-289,142,z],29,14,1,Z,32,0,3);
        box(248,0,641,146,4,97,4,1);
        for(const s of both)beam([319,s*1.3,639],[415,s*10.9,639],2.8,43,3,1);
        box(-337,0,767,133,278,29,6,9);
        for(const s of both)box(-337,s*127,682,112,27,181,2,5);
        cyl([-338,0,731],30,217,1,Y,40,0,2);
    }
 },
 Toolbench:{
    remove(cut,remove){
        // Retain the base casting, T slots, service drawer and lamp spindle.
        // Strip the old overhead press, closed shutter and unrelated gantry.
        remove((l,y,z,r,v,h)=>h>368&&v>-389&&y<350&&z>263);
    },
    body(){
        // C-frame machining centre. One back casting carries the overhung
        // quill, with removable way covers and an eight-pocket changer on the left.
        H.extrusion([-123,0,0],Y,Z,[[148,349],[267,349],[267,735],[227,785],[91,785],[91,568],[148,487]],149,2,6);
        // Cast-in service ribs and hose brackets for the return side.
        for(let j=0;j<4;j++)box(-267,189,422+j*68,16,151,18,3,3);
        box(-263,188,683,32,143,124,6,7);
        for(let j=-3;j<=3;j++)box(-281,187+15*j,685,7,9,87,1,2);
        for(const x of [-229,-163,-101]){
            box(x,197,552,23,174,410,1,6);
            beam([x,115,462],[x,54,620],28,33,3,4);
        }
        for(const s of both)box(s*83,0,367,28,421,17,3,3);
        // An open chip channel and central pallet rail keep the full
        // +/-246 cm transfer stroke clear of the oil circuit.
        for(const y of [-238,238]){
            box(0,y,359,177,107,36,2,5);
            for(let j=0;j<4;j++)cyl([0,y-36+j*24,374],11,137,3,X,24);
        }
        box(-59,127,676,389,243,149,6,19);
        box(-59,135,757,384,214,27,3,8);
        for(let i=-3;i<=3;i++)box(-59+i*42,145,775,29,144,11,1,3);
        // The collet passes through a bored nose. Its shank remains
        // engaged throughout the cutting stroke and heading cycle.
        cyl([0,0,654],101,214,2,Z,72,49,8);
        for(const [z,r,h,c] of [[762,97,22,6],[789,73,35,1],[812,54,18,3],[753,99,15,1],[564,109,29,6],[538,76,29,1],[521,62,14,4]])
            cyl([0,0,z],r,h,c,Z,72,z>755?0:40,3);
        for(const s of both){
            box(s*85,-84,646,63,81,143,6,9);
            box(s*85,-125,658,49,6,89,2,2);
            for(let k=-2;k<=2;k++)box(s*85,-131,658+k*14,41,9,6,1,1);
            pipe([[s*87,-84,590],[s*87,-84,536],[s*46,-60,473]],8,3,3,16);
            rod([s*50,-63,480],[s*42,-55,463],10,10,20);
            box(s*87,-128,591,52,21,13,12,3);
            box(s*151,-155,380,162,49,49,2,8);
            for(let k=-3;k<=3;k++)box(s*151+k*21,-159,406,16,39,6,1,2);
        }
        // Carousel shaft faces the operator across the transverse chip trough.
        const c=[-190,-124,584];
        cyl(c,88,69,1,Y,64,29,4);
        cyl([-190,-84,584],82,33,6,Y,64,0,6);
        cyl([-190,-145,584],31,59,4,Y,48,0,3);
        around(8,t=>place(c,Y,t,()=>{
            cyl([66,-25,0],18,49,2,Y,28,0,3);
            cyl([66,-58,0],11,26,4,Y,24,0,2);
            cyl([66,-77,0],6,18,3,Y,16);
        }));
        box(-193,13,600,111,174,84,2,8);
        box(-187,-54,690,144,83,24,6,5);
        for(const x of [-236,-136])rod([x,-54,696],[x,-54,620],8,3,14);
        cyl([202,0,398],88,155,1,X,72,75,5);
        // Split shaft boot on the output side, access to the indexing drive.
        cyl([277,0,399],85,24,6,X,52,69,4);
        for(const s of both){
            box(197,s*106,409,166,29,123,6,9);
            for(let i=0;i<4;i++)box(160+29*i,s*123,408,17,6,70,1,2);
        }
        // Rear coolant separator, oil return and chip chute terminate in
        // the existing side bays, leaving all five ports on the grid.
        drum(185,223,459,66,205,8);
        line([[185,223,548],[185,223,589],[85,223,589],[85,99,589]],12,4);
        pipe([[-228,33,541],[-228,-228,541],[-228,-228,365],[28,-228,365],[28,-143,365]],14,1,2,18);
        for(let s of both){
            box(s*203,-263,336,149,207,42,2,7);
            box(s*202,-257,360,110,146,16,3,4);
            for(let j=0;j<5;j++)box(s*202,-302+21*j,370,84,9,5,1,2);
        }
    }
 }
 };

 // One continuous symmetric section, not alternating flat triangles. Sample
 // the true gradient at both ends of each span, including the helical skew.
 function sail(R,h,chord,twist){
    for(const s of both){
        cyl([0,0,s*h],84,45,2,Z,64,29,5);
        cyl([0,0,s*h+s*14],87,10,6,Z,64,57,2);
        around(12,t=>cyl(xy(t,71,s*(h+22)),5,11,4,Z,6));
    }
    around(3,(t,blade)=>{
        const point=(f,u)=>{
            const a=t+twist*f;
            const r=R+chord*.087*Math.sin(u)*(1-.31*Math.cos(u));
            return add(xy(a,r,h*(2*f-1)),xy(a+PI/2,chord*.5*Math.cos(u)));
        };
        const section=(f,u)=>{
            const d=.0001;
            const du=sub(point(f,u+d),point(f,u-d)),df=sub(point(f+d,u),point(f-d,u));
            return unit(cross(df,du));
        };
        const nu=24,nz=56;
        for(let j=0;j<nz;j++)for(let i=0;i<nu;i++){
            const st=[[j,i],[j,i+1],[j+1,i+1],[j+1,i]];
            const tile=(j<3||j>=nz-3)?6:(j===3||j===nz-4)?1:i===0||i===nu-1?3:i<nu/2?(blade===1?6:5):8;
            face(st.map(([k,b])=>point(k/nz,T*b/nu)),tile,
                st.map(([k,b])=>section(k/nz,T*b/nu)),st.map(([k,b])=>[b/nu,k/nz]));
        }
        for(const f of [0,1]){
            const s=f?1:-1;
            face(Array.from({length:nu},(_,i)=>point(f,T*i/nu)),2,mul(Z,s));
            place([0,0,s*h],Z,t+twist*f,()=>{
                beam([56,0,0],[R,0,0],23,32,2,4);
                for(const q of both){
                    beam([62,q*26,-s*6],[R,q*chord*.27,0],13,15,3,3);
                    cyl([R,q*chord*.27,0],11,28,1,Z,20,0,2);
                    cyl([R,q*chord*.27,s*16],8,10,4,Z,6);
                }
                box(R,0,0,26,chord*.75,17,6,4);
            });
        }
    });
 }
 function saw(){
    cyl(O,147,6,4,Y,120,29,1);
    for(const r of [61,121,139])cyl(O,r,6.6,3,Y,112,r-2);
    around(48,(a,i)=>place(O,Y,a,()=>{
        H.extrusion([0,-3.3,0],X,Z,[[-9,145],[4,144],[9,158],[3,158]],6.6,3,4);
        box(6,0,157,8,7.4,4,5,.8);
        if(i%6===0)box(0,0,124,2,6.9,41,1,.2);
    }));
    cyl(O,15,407,3,Y,40,0,2);
    cyl(O,32,35,1,Y,52,0,4);
    for(const s of both)cyl([0,s*17,0],24,10,4,Y,8,0,2);
 }
 function log(s){
    // Two waney half-logs meet on a 2 mm seam before the cut. Grain
    // runs down the bed and the rings lie on both crosscut ends.
    const r=50;
    const point=(x,t,d)=>[x,s*(.1+Math.sin(t)*d),Math.cos(t)*d];
    for(let j=0;j<24;j++){
        const a=j*PI/24,b=(j+1)*PI/24;
        face([point(-94,a,r),point(94,a,r),point(94,b,r),point(-94,b,r)],j%4?17:18,
            [0,s*Math.sin((a+b)/2),Math.cos((a+b)/2)]);
        for(const q of both)for(const d of [7,16,24,34,43,50]){
            const x=q*94,inner=({7:0,16:7,24:16,34:24,43:34,50:43})[d];
            face([point(x,a,inner),point(x,a,d),point(x,b,d),...(inner?[point(x,b,inner)]:[])],d===50?17:d%2?18:19,mul(X,q));
        }
    }
    for(let j=0;j<8;j++)box(0,s*.17,-43.75+j*12.5,188,.3,12.5,j%3?19:18);
 }
 function mount(type){
    // Side transfer castings are cantilevered straight from the original
    // chassis. Keep the hand-fed tools and the midline of both mouths clear.
    for(const s of both){
        const z=type==='Crusher'?(s<0?139:64):type==='Furnace'?(s<0?143:71):67;
        const y=type==='Press'?-s*29:type==='Furnace'?(s<0?17:-31):0;
        for(const t of both){
            box(s*85,t*40,106,32,9,54,2,2);
            box(s*93,t*41,109,12,11,37,6,2);
            beam([s*93,t*39,79],[s*42,t*31,48],8,8,3,1);
            beam([s*89,t*33,96],[s*53,y+t*23,z],6,10,3,1);
            cyl([s*100,t*41,124],2.2,5,4,X,6);
        }
        box(s*84,0,92,35,79,9,1,2);
        box(s*89,0,135,27,87,8,6,2);
        beam([s*78,0,90],[s*54,y,z-4],45,6,2,1);
        if(type==='Crusher'&&s<0){
            box(-58,0,120,15,49,64,1,4);
            cyl([-59,0,144],10,65,3,Y,20,0,2);
            for(let j=0;j<4;j++)box(-69,0,107+9*j,6,42,4,4,1);
        }else if(type==='Furnace'){
            cyl([s*65,y,96],9,Math.abs(100-z)+29,2,Z,24,0,1);
            for(const h of [86,106])cyl([s*65,y,h],11,5,8,Z,24,0,1);
        }else if(type==='Press'){
            cyl([s*63,0,75],22,14,3,Z,32,0,2);
            cyl([s*63,0,84],8,6,4,Z,6);
            beam([s*56,y,68],[s*38,y,68],27,4,1,1);
        }
    }
    cyl([0,60,109],9,23,3,Z,24,0,1);
    for(const z of [105,112,119])cyl([0,60,z],12,4,1,Z,24,0,1);
    pipe([[0,60,102],[0,60,44],[0,31,44]],5,1,2,14);
 }
 edits.drives=()=>{
    asset('Drive_RidgeRotor_2',()=>sail(232,417.5,126,1.75));
    asset('Drive_HighMast_2',()=>sail(472,330,246,1.38));
    asset('Drive_HighMast_3',()=>sail(411,362,221,-1.38));
    asset('Drive_DPTimberSplitter_4',saw);
    for(const s of both)asset('Drive_DPTimberSplitter_'+(s<0?5:6),()=>log(s));
    // Retain the old track identity for saves. It now carries a stationary
    // annular throat liner without any blades or shaft.
    asset('Drive_DPCoolingTower_4',()=>turn(O,Z,[[-116,224],[-84,225],[-30,236],[2,248],[15,252],[15,244],[-30,230],[-95,217],[-116,224]],2,96));
    for(let i=7;i<=10;i++)asset('Drive_Accelerator_'+i,()=>{
        const r=80-(i-7)*5;
        for(const [x,d,w] of [[-12,-3,7],[0,0,12],[10,-2,5]])cyl([x,0,0],r+d,w,13,X,56,r+d-9,2);
    });
    for(const type of ['Crusher','Furnace','Press'])asset('FI_Mount'+type,()=>mount(type));
 };
 return edits;
};
