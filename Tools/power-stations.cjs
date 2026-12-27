'use strict';
// Centimetres. Individual assemblies share fabrication standards, not a
// single plinth. Account for every external service in native-ports.json.
module.exports=({M,drum,joint,access,terminal,hoops,rail,line,cage,impeller})=>{
 const {X,Y,Z,O,T,PI,add,mul,xy,around,place,beam,box,cyl,turn,pipe,rod,plate,ring,face,cross,unit,sub}=M;
 const pair=[-1,1];
 function girder(a,b,w,h,c=2){
    beam(a,b,w*.29,h,c,3);
    for(const s of pair)beam(add(a,[0,0,s*h*.45]),add(b,[0,0,s*h*.45]),w,h*.21,3,2);
 }
 function skid(x,y,width,depth,n){
    const L=width/2-54,D=depth/2-34;
    for(const s of pair){
        girder([x+s*L,y-D,54],[x+s*L,y+D,54],83,54);
        for(let i=0;i<n;i++){
            const p=[x+s*L,y-D+45+(2*D-90)*i/(n-1),0];
            box(p[0],p[1],18,94,116,36,1,7);
            for(const t of pair)cyl(add(p,[0,42*t,36]),12,12,3,Z,6);
            if(s>0)girder([x-L,p[1],56],[x+L,p[1],56],72,53);
        }
    }
 }
 function exchanger(x,y,z,w,h,n){
    box(x,y,z,w,66,h,1,12);
    for(let j=0;j<n;j++){
        const a=x+(j-(n-1)/2)*(w-40)/n;
        cyl([a,y-39,z],(w-50)/n*.33,h-42,3,Z,24,0,3);
    }
    for(const s of pair){
        cyl([x,y-41,z+s*(h/2-38)],24,w-18,2,X,32,0,5);
        for(const q of pair)cyl([x+q*(w/2-31),y-41,z+s*(h/2-38)],28,15,6,X,24,0,2);
    }
 }
 function switchboard(x,y,z,w){
    box(x,y,z+114,w,106,221,2,9);
    for(const s of pair){
        box(x+s*w*.245,y-55,z+114,w*.46,15,196,6,6);
        box(x+s*21,y-67,z+114,8,13,46,1,2);
        for(let j=0;j<4;j++)box(x+s*w*.263,y-64,z+56+j*11,w*.29,7,4,3,1);
        plate([x+s*w*.255,y-63,z+174],X,Z,45,26,43);
    }
    box(x,y,z+226,w+13,117,23,1,5);
 }
 function smoke(x,y,z,r,h){
    turn([x,y,z],Z,[[0,r*1.28],[h*.22,r*1.3],[h*.29,r],[h*.82,r*.8],[h*.82,r*.85,1],
        [h*.87,r*.85,6],[h*.87,r*.8],[h*.97,r*.8],[h*.97,r*.89],[h,r*.89,3],[h,r*.72,1],[h*.56,r*.79]],2,72);
    for(let j=0;j<5;j++){
        const d=.3+j*.116;
        cyl([x,y,z+h*d],r*(1.15-.39*d)+4,19,3,Z,64,r*(1.15-.39*d)-10,2);
    }
    for(const s of pair)rod([x+21*s,y-r*1.36,z+12],[x+21*s,y-r,z+h-4],5,3,12);
    for(let j=0;j<h-52;j+=33)rod([x-24,y-r*(1.36-.36*j/h),z+j+31],[x+24,y-r*(1.36-.36*j/h),z+j+31],4,4,10);
 }
 function stair(x,y,z,h,sign=1){
    for(const s of pair){
        box(x+s*47,y,z+h/2,9,15,h,3,2);
        pipe([[x+s*47,y,z+h-21],[x+s*47,y,z+h+96],[x+s*47,y+sign*48,z+h+96],[x+s*47,y+sign*48,z+h]],5,7,4,12);
        for(let i=0;i<h;i+=178)box(x+s*47,y+sign*24,z+i+12,15,65,13,2,2);
    }
    const n=Math.ceil(h/32);
    for(let i=1;i<n;i++)box(x,y,z+h*i/n,96,13,8,4,2);
 }
 // Generator and turbine sit on independent concrete inertia blocks,
 // spanned by a short flexible shaft coupling.
 function pedestal(x,y,z,w,d){
    box(x,y,z*.5,w,d,z,2,15);
    box(x,y,z-8,w+19,d+21,27,1,6);
    for(const s of pair)for(const t of pair)cyl([x+s*(w/2-15),y+t*(d/2-18),z+10],13,18,4,Z,6);
 }
 function generator(x,y,z,r,length){
    const p=[x,y,z];
    drum(x,y,z,r*.92,length,2,Y);
    around(24,t=>place(p,Y,t,()=>{
        box(0,0,r*.925,20,length-67,r*.14,3,3);
    }));
    for(const q of pair){
        cyl([x,y+q*(length/2-37),z],r+8,43,6,Y,72,r*.82,6);
        for(const d of pair)box(x+d*r*.81,y+q*(length/2-66),z-r*.59,r*.45,88,r*.8,1,9);
    }
    box(x,y,z+r,172,length*.5,81,6,9);
    for(const u of [-1,0,1]){
        cyl([x+u*46,y,z+r+73],15,82,1,Z,32);
        for(let i=0;i<5;i++)cyl([x+u*46,y,z+r+48+12*i],19,6,5,Z,32,0,1);
    }
 }
 function coal(){
    // From +Y to -Y: coal bunker and stoker, radiant furnace, baffled
    // economizer, superheater, turbine and exciter. Leave the water inlet
    // on the opposite side of the furnace from the belt throat.
    skid(0,408,795,1278,4);
    pedestal(0,-850,117,542,451);pedestal(0,-253,126,561,424);
    generator(0,-864,305,177,417);
    turn([0,-253,305],Y,[[-213,0],[-213,121],[-146,162],[-102,162,6],[-85,193],[113,220],
        [147,216,1],[174,152,3],[204,112],[204,0]],2,80);
    for(const i of [-374,-322,-266,-207,-157])cyl([0,i,305],i< -330?198:224,21,3,Y,72,144,4);
    for(const s of pair){
        box(s*178,-243,303,134,401,23,1,4);
        for(let j=0;j<7;j++)cyl([s*228,-390+j*49,321],9,21,4,Z,6);
        line([[s*158,53,766],[s*323,53,766],[s*323,53,548],[s*323,-304,548],[s*127,-304,361]],42,3);
        for(const z of [611,682,739])cyl([s*323,53,z],49,16,1,Z,48,36,2);
        for(const y of [112,396,668]){
            box(s*259,y,445,47,69,766,1,6);
            box(s*259,y,153,86,112,158,3,9);
            for(let j=0;j<3;j++)beam([s*258,y-108,239+j*179],[s*258,y+88,407+j*179],28,22,3,2);
        }
        box(s*257,382,545,44,632,321,6,11);
        for(let j=0;j<13;j++)cyl([s*289,139+j*41,572],13,291,3,Z,20,0,3);
        for(const z of [466,585,698])box(s*304,382,z,37,637,29,1,4);
        box(s*363,398,405,167,744,31,3,4);
        for(let j=0;j<6;j++)plate([s*364,98+j*119,421],X,Y,149,112,25);
        if(s<0)rail(s*437,405,420,688,Y);
        else for(const offset of pair)rail(437,398+offset*278,420,146,Y);
        for(const y of [128,446,659])beam([s*234,y,214],[s*423,y,394],31,34,2,4);
    }
    stair(358,790,51,369,-1);
    box(0,384,392,468,612,529,1,17);
    for(const x of [-142,0,142]){
        box(x,69,485,124,44,271,6,10);
        for(let j=0;j<5;j++)box(x,41,411+45*j,107,21,44,2,3);
        cyl([x,44,312],56,98,2,Y,48,0,4);
        cyl([x,-9,312],42,14,1,Y,48,0,1);
        cyl([x,-17,312],31,6,14,Y,40);
    }
    drum(0,340,767,119,631,2,Y);
    for(let i=0;i<4;i++)cyl([0,97+153*i,767],124,29,6,Y,56,101,3);
    for(const x of [-119,119])for(let j=0;j<4;j++)
        pipe([[x,146+j*137,642],[x*1.6,146+j*137,751],[x*.72,146+j*137,807]],19,3,3,18);
    // Offset draught stack keeps the coal conveyor accessible.
    smoke(-279,879,383,88,2090);
    beam([-279,882,390],[-133,643,541],199,207,2,11);
    box(-279,881,286,237,241,164,1,11);
    for(const s of pair)box(-279+s*103,948,132,37,42,264,3,5);
    turn([200,743,238],Z,[[0,66],[82,70],[226,135,6],[338,135],[348,129,3],[348,0]],2,16);
    line([[-200,742,175],[-200,564,175],[-373,564,175],[-373,564,361],[-215,564,361]],33);
    box(-344,-756,34,223,107,68,1,7);
    box(-301,-608,54,119,259,39,3,5);
    switchboard(-345,-757,66,220);
    for(const s of pair){
        box(129*s,-859,152,136,384,81,2,7);
        box(147*s,-255,155,151,377,101,2,7);
        line([[s*168,-893,299],[s*301,-893,299],[s*301,-465,299],[s*183,-465,299]],17,4);
    }
    // Returning condensate goes back to the economiser under the mezzanine.
    line([[-171,-214,268],[-292,-214,268],[-292,264,268],[-292,264,533]],22,4);
    box(194,695,214,176,199,75,1,7);
    for(let i=0;i<5;i++)box(201,856,422+24*i,161,17,11,1,2);
    terminal(315,-972,58,0);
    box(315,-972,29,139,123,58,1,6);box(366,852,30,117,111,60,2,6);
 }
 function coupling(){
    cyl(O,52,316,4,Y,56,0,6);
    for(const s of pair){
        joint([0,s*54,0],Y,107,39,12);
        cyl([0,s*72,0],96,28,1,Y,56,0,4);
    }
    around(12,a=>place(O,Y,a,()=>box(0,0,81,26,81,17,6,3)));
 }
 function fuel(){
    // Axial gas turbine. Intake at -X, combustors on the central cone,
    // hot gas expansion at +X, take-off shaft under the elbow stack.
    skid(0,0,1290,746,3);
    for(const x of [-473,-158,238,503]){
        box(x,0,130,112,572,118,1,11);
        for(const s of pair){
            beam([x,252*s,128],[x,150*s,382],58,43,3,5);
            box(x,s*259,180,95,121,67,6,7);
        }
    }
    // Cold end, conical casing and exposed windmilling inlet guide vanes.
    turn([0,0,364],X,[[-698,236],[-698,254],[-678,273,6],[-618,273],[-594,247],[-545,234],
        [-243,157],[-208,154,1],[-208,60],[-574,189],[-671,223],[-698,236]],3,80);
    for(let j=0;j<6;j++)cyl([-558+53*j,0,364],253-13*j,21,j%3?2:6,X,72,205-13*j,3);
    around(10,t=>place([-675,0,364],X,t,()=>box(0,0,160,13,12,182,2,3)));
    cyl([-680,0,364],66,37,6,X,56,0,7);
    joint([-696,0,364],X,49,23,8);
    for(const s of pair){
        box(-388,s*217,365,351,96,35,1,7);
        for(let j=0;j<7;j++)cyl([-526+j*46,224*s,387],8,21,4,Z,6);
    }
    cyl([0,0,364],125,458,1,X,80,0,9);
    // Eight discrete cans with individual fuel nipples and crossover tubes.
    around(8,t=>place([0,0,364],X,t,()=>{
        beam([-179,0,148],[197,0,198],84,87,2,9);
        cyl([0,0,176],53,344,3,X,40,0,7);
        for(const x of [-151,62,162])cyl([x,0,176],60,19,1,X,36,0,3);
        cyl([-168,0,176],43,39,6,X,36,0,4);
        pipe([[-168,0,176],[-212,0,176],[-212,0,254]],13,10,3,16);
        for(const x of [-94,-68,-42])cyl([x,0,176],57,9,2,X,36,0,2);
    }),PI/8);
    ring([-213,0,364],X,254,19,10,96,16);
    line([[0,-297,175],[0,-424,175],[-213,-424,175],[-213,-424,364],[-213,-254,364]],26,4);
    for(const s of pair){
        cyl([0,-533+s*86,175],51,24,3,Y,44,0,4);
        box(0,-533+s*86,66,107,53,129,2,6);
        box(0,-533+s*86,12,191,79,24,1,4);
    }
    drum(301,0,364,214,228,2,X);
    for(const x of [216,258,339,394])cyl([x,0,364],223,18,6,X,72,201,4);
    box(498,0,357,235,394,398,2,37);
    access(519,-201,358,171,296,-1);access(519,201,358,171,296,1);
    turn([506,0,535],Z,[[0,135],[0,156],[53,172],[96,177],[284,177,6],[318,183,3],
        [398,183,2],[412,191,1],[433,191],[433,158,3],[389,151,1],[55,111]],2,72);
    for(const z of [677,795,874])cyl([506,0,z],185,16,3,Z,64,169,2);
    around(16,t=>place([506,0,0],Z,t,()=>box(177,0,699,11,17,165,2,3)));
    for(const s of pair){
        pipe([[258,s*143,442],[258,s*273,442],[387,s*273,442],[387,s*154,485],[387,s*154,655],[458,s*116,655]],20,3,3,20);
        for(const x of [-311,206,537])box(x,323*s,107,186,43,63,2,6);
    }
    // Plenum cheek carries a removable intercooler matrix.
    exchanger(394,252,307,219,299,9);
    for(const s of pair){
        box(0,s*311,98,1093,50,53,1,5);
        for(let i=0;i<7;i++)box(-443+i*144,s*312,131,116,46,16,i===4?6:2,2);
        beam([211,256*s,142],[300,133*s,340],46,49,3,5);
        box(0,s*155,240,214,84,34,1,5);
    }
    switchboard(-363,290,74,198);terminal(-537,-284,65,0);
 }
 function combustionRotor(){
    cyl(O,53,287,3,X,48,0,4);
    for(const x of [-4,57])place([x,0,0],Y,PI/2,()=>impeller(186,32,17));
 }
 function shell(x,y,r,h){
    // Natural draft. The shell sits on a ring of paired raking legs.
    // Continuous hyperbolic meridian and open throat, no rotating parts.
    cyl([x,y,42],r+32,81,2,Z,96,0,9);
    cyl([x,y,118],r,79,3,Z,96,r-38,4);
    around(24,t=>place([x,y,0],Z,t,()=>{
        for(const s of pair)beam([r-33,s*55,112],[r-18,0,350],19,22,3,2);
    }));
    const radius=f=>r*.598*Math.sqrt(1+3.97*(f-.645)**2);
    const pos=(t,f,k)=>add([x,y,334+f*h],xy(t,radius(f)-k));
    for(let i=0;i<84;i++){
        const a=T*i/84,b=T*(i+1)/84;
        for(let j=0;j<30;j++){
            const u=j/30,v=(j+1)/30;
            const uv=[[a,u],[b,u],[b,v],[a,v]];
            for(const k of [0,21])face(uv.map(([t,f])=>pos(t,f,k)),k?2:j===28?6:j===29?1:3,
                uv.map(([t,f])=>mul(unit(xy(t,1,(radius(f-.001)-radius(f+.001))/(.002*h))),k?-1:1)));
        }
    }
    for(const f of [0,1])cyl([x,y,334+f*h],radius(f)+13,41,2,Z,96,radius(f)-28,4);
    for(const f of [.1,.31,.72,.945])ring([x,y,334+f*h],Z,radius(f),7,2,96,8);
    around(10,t=>place([x,y,334+h],Z,t,()=>cyl([radius(1)-5,0,31],8,23,14,Z,16)));
 }
 function reactor(){
    // Isolated primary loop and steam generators inside containment.
    // The orange refuelling bridge travels over the front transfer hall.
    cyl([0,0,80],636,156,2,Z,112,0,13);
    cyl([0,0,741],510,1176,3,Z,128,0,12);
    for(let i=0;i<4;i++)cyl([0,0,251+i*317],529,53,1,Z,96,496,7);
    around(20,t=>place(O,Z,t,()=>{
        box(508,0,742,29,57,1084,2,8);
        box(501,0,219,129,97,206,1,8);
    }));
    turn([0,0,1314],Z,Array.from({length:25},(_,i)=>[Math.sin(i*PI/48)*417,510*Math.cos(i*PI/48)*(i===24?0:1)]),3,96);
    cyl([0,0,1311],542,83,6,Z,96,483,8);
    for(const z of [374,1215]){
        cyl([0,0,z],642,36,2,Z,100,499,5);
        if(z>400)cage(0,0,z+19,630,101,36);
        else { // An actual opening between the annulus and feed pump walkway.
            const first=PI+.068,last=PI+T-.32;
            for(const h of [393,445,494])M.sweep(Array.from({length:96},(_,i)=>xy(first+(last-first)*i/95,630,h)),5,6,10);
            for(let i=0;i<=33;i++){
                const a=first+(last-first)*i/33;
                rod(xy(a,630,387),xy(a,630,494),5,4,12);
            }
        }
        around(24,t=>place(O,Z,t,()=>beam([518,0,z-131],[624,0,z-19],26,36,3,4)));
    }
    around(12,t=>place(O,Z,t,()=>{
        const pts=Array.from({length:17},(_,i)=>[513*Math.cos(i*PI/32),0,1314+419*Math.sin(i*PI/32)]);
        M.sweep(pts,7,2,12);
    }));
    cyl([0,0,1737],82,34,1,Z,60,0,5);cyl([0,0,1762],46,27,6,Z,48,0,5);
    shell(654,-654,211,858);
    // Secondary side, a *separate* vertical separator and feedwater bank.
    skid(-1000,-412,573,1244,3);
    for(const x of [-1216,-862]){
        drum(x,-532,432,163,664,2);
        hoops(x,-532,170,163,528,7,3);
        line([[x,-532,716],[x,-532,907],[x,-1159,907],[x,-1159,294],[x,-951,294]],42);
        line([[x,-404,362],[x,-44,362],[-419,-44,362]],52,3);
        box(x,-1024,196,159,211,339,1,12);
        joint([x,-1159,546],Z,79,31,10);
    }
    pedestal(0,-1122,224,907,1106);
    generator(0,-1396,502,254,577);
    drum(0,-869,530,307,459,2,Y);
    for(const s of pair){
        for(let j=0;j<4;j++)line([[s*233,-804-j*74,522],[s*546,-804-j*74,522],
            [s*546,-804-j*74,819],[s*706,-804-j*74,819]],28,4);
        girder([s*405,-1633,222],[s*405,-551,222],87,111);
        rail(s*435,-1162,249,963,Y);
    }
    for(const q of [-1,1]){
        line([[q*276,298,824],[q*791,552,824],[q*791,552,453],[q*1416,552,453],[q*1416,-284,453]],75,2);
        for(const x of [779,1151,1416]){
            box(x*q,551,215,93,147,428,3,12);box(x*q,551,24,144,211,48,1,6);
        }
    }
    // Shielded fuel and spent rod paths, below and either side of inlet water.
    pedestal(0,1113,52,1029,1078);
    for(const s of pair){
        box(s*201,1064,223,259,1149,337,2,17);
        for(let j=0;j<6;j++){
            box(s*201,689+j*172,380,276,142,61,1,6);
            plate([s*201,689+j*172,411],X,Y,227,77,j%2?32:25);
        }
        box(s*201,1615,165,256,135,244,6,13);
        for(const y of [693,1121,1577]){
            box(s*421,y,461,83,105,843,2,9);
            beam([s*422,y,662],[s*265,y,871],43,32,6,4);
        }
        girder([s*421,579,868],[s*421,1724,868],95,85);
        box(s*420,1148,915,51,1159,19,4,3);
    }
    line([[0,1714,575],[0,1278,575],[0,1036,447],[0,762,447],[0,530,525]],47,4);
    for(const y of [785,1474])joint([0,y,y>1000?575:447],Y,63,21,10);
    // Hotwell below the turbine casing. Four extraction lines on either
    // side terminate at a boxed manifold instead of ending in mid-air.
    for(const q of pair){
        box(q*702,-924,808,143,403,126,3,9);
        for(const y of [-1074,-765]){
            box(q*703,y,405,76,65,744,1,7);
            box(q*703,y,45,198,173,89,2,8);
        }
    }
    line([[-1416,-268,453],[-1416,-571,453],[-1193,-571,453]],58,3);
    line([[1416,-271,453],[1416,-651,453],[801,-651,453]],49,3);
    for(const q of pair){
        drum(q*1263,600,337,119,458,8);
        cyl([q*1263,600,301],127,30,1,Z,48,109,5);
        box(q*1263,600,62,273,260,123,2,12);
        line([[q*1263,600,512],[q*1263,861,512],[q*929,861,512],[q*929,1231,512]],36,4);
    }
    box(842,1250,369,281,193,261,2,11);
    for(let i=0;i<6;i++)box(844,1140,282+i*32,233,36,18,3,3);
    box(842,1250,512,257,186,57,1,5);
    // Maintenance access from the west feed pump to the annular catwalk.
    box(-764,80,359,381,247,32,2,5);
    box(-1152,80,358,400,406,34,3,5);
    for(const s of pair){
        box(-1303,80+s*166,173,31,44,346,1,4);
        beam([-1303,80+s*166,178],[-1021,80+s*119,343],31,31,1,3);
        rail(-1152,80+s*196,376,399,X);
    }
    for(const s of pair){
        box(-769,81+s*103,180,42,39,360,3,4);
        rail(-785,81+s*108,376,298,X);
    }
    stair(-942,-74,23,352,1);
    box(-942,-73,12,126,118,24,2,3);
    switchboard(840,1243,69,464);
    exchanger(-926,1322,359,589,618,14);
    for(const x of [-1128,-741,746,960])box(x,1272,44,131,197,87,1,10);
    terminal(-407,-1688,119,0);box(-407,-1688,61,157,129,122,2,7);box(441,1581,57,142,116,114,1,9);
 }
 function bridge(){
    for(const s of pair){
        girder([-438,s*84,56],[438,s*84,56],45,88,6);
        box(s*420,0,29,115,241,57,2,6);
        for(const t of pair)cyl([s*420,t*77,21],32,49,3,X,32);
        for(let i=0;i<6;i++)beam([-392+132*i,s*86,14],[-316+132*i,s*86,103],16,12,6,2);
    }
    box(0,0,132,252,231,66,1,9);drum(0,0,207,67,247,6,X);
    for(const x of [-82,82])cyl([x,0,-61],17,172,4,Z,24,0,2);
    box(0,0,-143,223,112,42,6,8);
 }
 return {
   GeneratorCoal:[coal,coupling,[0,-531,305],Y,92],
   GeneratorFuel:[fuel,combustionRotor,[-609,0,364],X,118],
   GeneratorNuclear:[reactor,bridge,[0,1148,924],Y,3,405]
 };
};
