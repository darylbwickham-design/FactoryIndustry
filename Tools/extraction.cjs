'use strict';
// Separate machinery on a common fabrication standard, dimensions in cm.
// The last section of each fluid path is supplied by native-ports.json.
module.exports=function({M,joint,line,access,terminal,cage,rail,impeller}){
 const {X,Y,Z,O,PI,T,unit,add,mul,xy,around,place,beam,box,cyl,rod,turn,ring,plate,pipe}=M;
 const pair=[-1,1];
 // Welded elliptical heads. The seam and saddle are separate from the shell.
 function receiver(p,r,length,c=6,axis=Z){
    const z=length*.5-r*.54,section=[];
    for(let i=0;i<=12;i++){
        const a=PI*i/24;
        section.push([-z-r*.54*Math.cos(a),r*Math.sin(a)]);
    }
    turn(p,axis,section.concat(section.slice().reverse().map(([h,r])=>[-h,r])),c,72);
    for(const s of pair)ring(add(p,mul(axis,s*z)),axis,r,2.3,3,72,8);
 }
 function bearing(v,d,r){
    cyl(v,r,r*.61,3,d,48,0,Math.min(r*.1,5));
    joint(add(v,mul(d,r*.23)),d,r*1.07,12,12);
    cyl(add(v,mul(d,r*.33)),r*.63,14,1,d,48,0,3);
 }
 function trunk(x,y,b,h,r,c){
    cyl([x,y,b+h/2],r,h,1,Z,56,0,7);
    around(30,t=>place([x,y,b],Z,t,()=>box(r,0,h/2,17,5,h-32,c,1.5)));
    for(const s of [10,h-10])cyl([x,y,b+s],r+12,20,3,Z,48,0,4);
    box(x+r,y,b+h*.56,61,r*.85,h*.44,c,6);
    cyl([x,y,b+h+14],r-7,31,c,Z,48,0,6);
    around(22,t=>place([x,y,b+h+29],Z,t,()=>box(r*.65,0,0,r*.35,6,3,1)));
 }
 function skid(x,y,w,l,z){
    for(const s of pair){
        const u=x+s*(w/2-28);
        box(u,y,z-34,23,l,56,3,4);
        for(const q of [-5,-57])box(u,y,z+q,56,l,10,1,2);
        for(const t of [-1,0,1]){
            const b=y+t*(l/2-45);
            box(u,b,(z-56)/2,88,90,z-56,8,4);
            for(const h of pair)cyl([u+h*30,b,z-53],9,17,4,Z,6);
            if(s===1)box(x,b,z-29,w-64,61,54,3,3);
        }
    }
 }
 function tread(x,y,z,w,l){
    box(x,y,z-13,w,l,20,1,3);
    for(let i=8;i<l-3;i+=13)box(x,y-l*.5+i,z-1.5,w-10,6,3,3,.9);
    for(const s of pair)box(x+s*(w*.5-7),y,z-10,14,l,20,6,2);
 }
 function wheel(p,axis,r){
    const a=axis===Z?X:Z,b=axis===Y?X:Y;
    ring(p,axis,r,5,6,48,10);
    cyl(p,13,19,3,axis,20);
    around(5,t=>rod(p,add(p,add(mul(a,Math.cos(t)*r),mul(b,Math.sin(t)*r))),4,4,12));
 }
 function water(){
    // Twin sealed flotation cells with transverse hold-down frames. One
    // continuous submerged bell, inlet screen, wet bowl and dry motor.
    for(const s of pair){
        const x=634*s;
        receiver([x,400,115],182,1480,3,Y);
        for(const y of [-181,129,676,981]){
            cyl([x,y,115],193,46,1,Y,72,180,3);
            for(const d of [-1,1]){
                beam([x+d*129,y,244],[x+d*117,y,325],22,26,3,3);
                box(x+d*128,y,273,39,62,20,6,3);
            }
            if(s===1)box(0,y,327,1538,58,51,3,6);
        }
        for(const y of [24,796]){
            joint([x,y,301],Z,67,12);
            cyl([x,y,310],38,10,6,Z,32,0,2);
        }
        // Fender, tow eye, rub strip and inspection rail on the pontoon.
        for(const y of [-281,1080])ring([x,y,240],X,41,12,6,32,10);
        box(x+s*177,400,150,25,1270,32,1,9);
        tread(s*358,394,400,218,1164);
        rail(s*434,201,400,754,Y);
        rail(s*342,-180,400,191,X);
        box(s*330,1074,383,264,31,33,6,4);
        for(const y of [-179,190,595,960]){
            box(s*359,y,357,226,26,42,8,3);
            const leg=Math.abs(y-400)>400?490:230;
            beam([s*365,y,327],[s*leg,y,leg===490?189:55],23,28,1,2);
        }
        // Pair of flush lines from the strainer cover to the discharge.
        line([[s*185,408,101],[s*287,408,101],[s*287,69,101],[s*87,69,101],[s*87,69,224]],18,4);
        pipe([[s*117,402,651],[s*182,402,651],[s*182,117,651],[s*182,117,350]],13,1,2,16);
    }
    tread(0,905,400,492,370);tread(0,-56,400,492,264);
    box(0,1058,351,882,63,48,3,3);
    turn([0,401,0],Z,[[-222,0],[-222,238],[-192,191],[-59,189],[1,232],[252,232],[353,206],[354,0]],3,80);
    cyl([0,401,-434],293,24,3,Z,80,257,4);
    for(const z of [-403,-233,-65,54,243])joint([0,401,z],Z,z<0?266:263,21,20);
    around(36,t=>place([0,401,0],Z,t,()=>{
        beam([279,0,-433],[223,0,-133],13,11,1,2);
        if(Math.cos(6*t)>.98)beam([239,0,87],[298,0,320],35,12,6,3);
    }));
    cyl([0,401,350],251,69,6,Z,72,0,14);
    joint([0,401,396],Z,196,23,16);
    // Upper drive stool with accessible split coupling.
    for(const s of pair)for(const t of pair)beam([s*133,401+t*104,385],[s*94,401+t*84,518],38,51,6,3);
    cyl([0,401,451],35,144,4,Z,44);bearing([0,401,453],Z,67);
    trunk(0,401,511,216,142,6);
    cyl([0,401,752],180,39,8,Z,64,0,8);
    for(let j=0;j<12;j++)box(0,401+18*(j-5.5),771,211,9,4,1,1);
    line([[0,234,240],[0,106,240]],59,4);
    joint([0,-194,240],Y,87,25,12);
    terminal(-357,-81,400,0);
 }
 function oil(){
    // Direct hydraulic lift. The crosshead slides between two fixed guide
    // rails. Twin cylinder rods pull the centre polished rod out of the tee.
    place([0,0,20],Z,0,()=>skid(0,72,602,1100,70));
    for(const s of pair){
        box(s*251,82,97,106,1096,18,8,4);
        // The rakers are outboard of both accumulator heads.
        beam([s*307,531,96],[s*307,150,921],32,32,3,4);
        box(s*249,150,918,145,43,48,1,5);
        box(s*272,531,99,132,85,24,3,3);
        box(s*196,127,669,48,84,1174,1,5);
        box(s*183,79,730,18,15,1010,4,1);
        for(const h of [307,682,1189])box(s*196,126,h,63,99,38,6,4);
        box(s*117,74,364,92,121,557,6,8);
        cyl([s*117,38,429],49,562,3,Z,48,0,4);
        for(const z of [179,588,695])joint([s*117,38,z],Z,64,21,8);
        // Gas-charged balance bottles on the back of the tower.
        receiver([s*216,319,424],76,637,s<0?8:6);
        for(const z of [228,542]){
            cyl([s*216,319,z],83,24,3,Z,40,74,2);
            box(s*216,227,z,52,146,25,1,3);
        }
        line([[s*216,319,693],[s*216,319,829],[s*117,319,829],[s*117,179,829],[s*117,179,582],[s*117,58,582]],13,4);
        line([[s*117,38,171],[s*117,-144,171],[s*110,-144,286],[s*110,-244,286]],17,3);
    }
    box(0,115,1234,472,184,82,6,9);
    box(0,17,1234,413,15,55,3,2);
    for(const s of pair){
        box(s*209,89,1261,76,196,55,1,5);
        ring([s*182,113,1301],Y,22,7,4,36,9);
    }
    // Christmas tree: casing hanger, production tee, side gate, stem seal.
    cyl([0,38,184],55,319,3,Z,48,0,4);
    for(const z of [37,98,269,327])joint([0,38,z],Z,73,19,10);
    cyl([0,70,175],67,184,1,Y,44,0,7);
    line([[0,121,175],[0,254,175]],43,4);
    bearing([0,-18,175],Y,47);wheel([0,-62,175],Y,48);
    cyl([0,38,394],37,145,3,Z,44,0,6);
    joint([0,38,465],Z,49,19,8);
    // Self-contained hydraulic power pack and oil cooler.
    box(0,-312,167,538,281,161,6,14);
    box(0,-312,254,552,289,25,3,4);
    trunk(-122,-310,259,179,72,8);
    box(118,-321,382,236,181,238,1,10);
    access(118,-414,387,219,198,-1);
    for(const s of pair)line([[118+76*s,-342,467],[118+76*s,-342,531],[118+76*s,-184,531],[118+76*s,-184,237]],11,4);
    terminal(11,-442,88,0);
    box(252,535,81,122,192,33,1,4);
 }
 function crosshead(){
    box(0,37,0,335,86,75,6,8);
    box(0,-11,0,284,16,48,1,4);
    for(const s of pair){
        box(s*154,88,0,35,118,97,3,6);
        cyl([s*117,0,-250],23,549,4,Z,40,0,2);
        joint([s*117,0,-31],Z,38,19,8);
        cyl([s*117,0,44],31,25,1,Z,6);
        cyl([s*162,40,0],28,34,4,X,32);
    }
    cyl([0,0,-371],19,787,4,Z,40,0,3);
    joint([0,0,29],Z,45,25,8);
 }
 function pressurizer(){
    // Six hydraulic intensifiers feed one guided ram. A protected high-
    // pressure ring main connects the base valves to the lower well seal.
    cyl([0,0,71],566,138,1,Z,96,162,13);
    joint([0,0,161],Z,344,72,20);
    turn(O,Z,[[0,122],[0,315],[236,315],[377,216],[528,214],[531,167],[355,167],[217,122],[0,122]],3,88);
    ring([0,0,206],Z,466,37,4,104,16);
    for(const z of [277,422,506])joint([0,0,z],Z,z<300?309:244,24,14);
    around(6,(t,i)=>place(O,Z,t,()=>{
        box(509,0,68,307,245,135,3,12);
        for(const s of pair)cyl([609,82*s,137],24,22,4,Z,6);
        beam([536,0,176],[335,0,1658],68,135,1,6);
        for(const s of pair)beam([562,s*73,117],[348,s*73,1698],32,29,6,4);
        // The outer cylinders are bolted to trunnions, clear of the ram.
        const x=524;
        bearing([x,0,231],Y,72);
        place([x,0,232],Y,-.132,()=>{
            cyl([0,0,451],68,893,6,Z,56,0,9);
            cyl([0,0,1114],42,519,4,Z,48,0,3);
            for(const z of [82,799,892])joint([0,0,z],Z,86,25,10);
            bearing([0,0,1358],Y,64);
            pipe([[57,0,74],[114,0,74],[114,0,831],[45,0,831]],10,3,2,16);
        });
        line([[469,0,213],[469,0,315],[310,0,315],[246,0,315]],23,4);
        box(353,0,1595,124,163,144,3,10);
    }));
    turn(O,Z,[[1102,166],[1102,226],[1158,240],[1528,238],[1691,412],[1790,412],[1843,338],[1843,165],[1102,166]],6,80);
    for(let j=0;j<7;j++)cyl([0,0,1162+j*47],249,17,1,Z,72,226,3);
    joint([0,0,1708],Z,436,48,24);
    cyl([0,0,1852],330,35,3,Z,80,0,4);
    trunk(0,0,1870,145,165,6);
    for(const s of pair){
        line([[s*152,0,1900],[s*152,239,1900],[s*281,239,1900],[s*281,239,1721]],27,4);
        box(s*288,-473,121,186,156,216,1,11);
        access(s*288,-550,119,161,192,-1);
    }
    box(426,-360,130,137,119,252,3,9);
    box(0,-523,116,223,202,232,8,8);
    terminal(0,-538,230,0);
 }
 function ram(){
    cyl(O,114,1289,4,Z,56,0,3);
    cyl([0,0,-136],226,193,6,Z,72,0,18);
    for(const h of [-216,-64])joint([0,0,h],Z,243,31,16);
    for(const h of [-11,36,83])cyl([0,0,h],141,26,1,Z,48,110,5);
 }
 function valve(){
    // Compact satellite valve tree: choke, wing lines and bypass. All
    // local metal behind the service flange stays below its outgoing pipe.
    cyl([0,0,56],211,105,1,Z,72,66,12);
    joint([0,0,107],Z,196,22,16);
    cyl([0,0,226],85,231,6,Z,56,0,11);
    for(const z of [153,292,332])joint([0,0,z],Z,108,18,10);
    cyl([0,0,373],46,139,3,Z,44,0,4);
    for(const s of pair){
        cyl([0,120*s,225],41,218,3,Z,40,0,5);
        joint([0,120*s,147],Z,51,17,8);
        joint([0,120*s,302],Z,49,13,8);
        line([[0,120*s,309],[0,120*s,372],[0,13*s,372]],18,4);
        line([[-36,120*s,219],[-101,120*s,219],[-101,0,219]],13,3);
    }
    bearing([-101,0,217],X,51);
    cyl([-137,0,217],40,13,8,X,44,0,4);
    beam([-146,-16,201],[-146,17,236],4,7,1);
    for(let j=0;j<=10;j++){
        const a=PI*(.8+j*.14);
        cyl([-145,Math.cos(a)*33,217+Math.sin(a)*33],2.1,4,j>7?6:3,X,10);
    }
    joint([0,0,422],Z,69,17,8);
 }
 function geo(){
    // Flash separation at left, condensing bundle at right. Steam travels
    // to a horizontal expansion turbine and returns through a low hotwell.
    skid(0,18,1270,1036,96);
    cyl([0,0,106],394,119,3,Z,72,114,11);
    joint([0,0,191],Z,214,49,18);
    for(const s of pair){
        box(s*482,38,126,389,873,68,1,8);
        for(const t of pair)beam([s*602,t*299,133],[s*551,t*82,815],43,57,3,4);
        for(const j of [-1,1])box(s*296,79+j*147,412,47,54,573,3,5);
        box(s*286,77,699,107,421,93,1,5);
        box(s*457,-549,96,312,297,192,3,11);
        access(s*455,-695,102,256,148,-1);
    }
    receiver([-493,131,1109],204,1970,6);
    for(const z of [317,817,1824])joint([-493,131,z],Z,229,33,18);
    for(const z of [382,1729]){
        cyl([-493,-67,z],99,127,3,Y,40,0,5);
        joint([-493,-132,z],Y,117,19,12);
        cyl([-493,-149,z],77,23,8,Y,40,0,3);
    }
    line([[0,0,160],[0,0,435],[-439,0,435]],49,4);
    line([[-493,131,2019],[-493,131,2305],[-65,131,2305],[-65,131,1041]],61,4);
    // Right-hand shell-and-tube condenser with an inspection side exposed.
    receiver([466,97,1522],164,887,3);
    for(const z of [314,989,1198,1776])joint([466,97,z],Z,206,39,16);
    for(const z of [282,1046])cyl([466,97,z],180,173,6,Z,64,0,13);
    around(24,t=>cyl(add([466,97,650],xy(t,135)),13,663,4,Z,16));
    cyl([466,97,637],94,682,1,Z,48);
    for(const h of [498,780])cyl([466,97,h],159,15,3,Z,60,85,2);
    line([[68,142,899],[68,540,899],[466,540,899],[466,215,899]],63,3);
    line([[466,97,1862],[466,97,2110],[466,-350,2110],[466,-350,244],[466,97,244]],46,1);
    for(const z of [418,1394,1920])beam([466,-351,z],[466,32,z],26,37,3,4);
    // Split casing has a sight opening on the governor side.
    for(const s of pair)cyl([s*177,69,919],221,122,3,X,72,196,8);
    // Support bands over the exposed inspection slot.
    for(let i=0;i<14;i++)place([0,69,919],X,i*PI/13,()=>box(0,213,0,283,22,61,6,4));
    for(let i=0;i<16;i++)place([0,69,919],X,PI+i*PI/15,()=>box(0,210,0,251,15,8,3,1));
    for(const s of pair){
        bearing([s*245,69,919],X,123);
        joint([s*176,69,919],X,237,31,18);
    }
    for(const y of [-91,250])box(0,y,736,654,105,82,6,6);
    for(const s of pair)beam([s*300,115,715],[s*300,-278,725],46,41,3,4);
    line([[-166,69,1033],[-166,-296,1033],[-166,-296,653],[0,-296,653]],39,3);
    for(const s of pair)box(s*127,-310,385,56,246,488,1,5);
    cyl([0,-310,529],151,306,6,Z,60,0,9);
    around(28,t=>place([0,-310,522],Z,t,()=>box(144,0,0,29,10,254,3,2)));
    tread(0,-499,400,462,202);
    tread(0,-708,400,418,219);
    for(const s of pair){
        rail(s*206,-635,399,360,Y);
        beam([s*192,-760,376],[s*184,-468,105],33,38,3,3);
        box(s*184,-473,228,42,52,317,3,4);
    }
    terminal(-149,-530,400,0);
 }
 function expander(){
    // Inclined rotor rows indexed on the turbine's X axis.
    cyl(O,62,653,4,X,44);
    for(const s of [-103,0,103])place([s,0,0],Y,PI/2,()=>impeller(179+s*.06,54,16));
 }
 function amplifier(){
    // Four magnetic return yokes and their own capacitor banks. Phase rings
    // run between the opposed pole shoes, over a shielded feed lock.
    // Clear the full 156 cm item throat, including the section formerly
    // hidden behind the front rim. Riser plates carry the inboard lip.
    cyl([0,0,247],1073,52,1,Z,112,417,9);
    for(const side of pair)box(side*172,609,156,102,627,166,3,6);
    cyl([0,0,134],212,266,3,Z,80,0,15);
    around(4,t=>place(O,Z,t+PI/4,()=>{
        box(871,0,88,835,328,162,3,12);
        for(const s of pair){
            box(1232,s*144,102,136,96,204,8,7);
            cyl([1232,s*144,215],29,26,4,Z,6);
            beam([1189,s*132,201],[633,s*132,1764],91,54,1,6);
            beam([617,s*124,1699],[466,s*92,1581],68,60,3,6);
            beam([1142,s*123,238],[697,s*123,884],52,56,6,5);
            pipe([[1103,s*153,127],[1103,s*216,419],[768,s*216,1381],[585,s*154,1381]],19,4,2.9,16);
            // Series jumper between the smoothing bank and upper windings.
            line([[1001,s*112,361],[1001,s*302,361],[802,s*302,863],[644,s*302,863],[644,s*124,863]],24,3);
        }
        place([1107,0,314],Y,-.345,()=>{
            box(0,0,718,182,220,1512,6,17);
            for(const h of [102,284,1068,1395])box(0,0,h,216,298,79,3,9);
            box(0,0,1441,211,337,94,8,8);
            for(let i=0;i<8;i++)box(98,0,457+62*i,38,217,23,1,3);
            plate([99,0,1198],Y,Z,125,103,43);
        });
        cyl([639,0,1385],136,455,3,X,64,0,7);
        for(let j=0;j<10;j++)cyl([513+j*27,0,1385],178,19,7,X,56,133,4);
        for(const d of [482,794])joint([d,0,1385],X,193,32,16);
        turn([0,0,1385],X,[[400,0],[400,87],[410,111],[441,111],[469,155],[489,155],[489,0]],1,64);
        cyl([398,0,1385],73,14,14,X,48,0,5);
        box(778,0,578,211,302,512,1,16);
        for(let i=0;i<7;i++)box(778,0,400+i*59,242,324,44,6,5);
    }));
    around(8,t=>place(O,Z,t+PI/8,()=>{
        box(741,0,287,563,106,47,3,4);
        box(946,0,323,115,113,42,6,3);
        for(const s of pair)cyl([947,31*s,346],12,9,4,Z,6);
    }));
    for(const r of [491,998])ring([0,0,282],Z,r,13,8,112,10);
    cyl([0,0,469],324,458,1,Z,80,0,12);
    for(let i=0;i<7;i++)joint([0,0,327+i*65],Z,358,32,20);
    cyl([0,0,782],365,150,6,Z,80,0,17);
    cyl([0,0,874],311,41,1,Z,80,0,7);
    cyl([0,0,1386],75,1083,14,Z,56,0,8);
    for(const z of [932,1818]){
        cyl([0,0,z],184,97,3,Z,64,0,9);
        joint([0,0,z+41],Z,204,36,20);
    }
    box(0,606,314,388,577,74,3,6);
    box(0,376,392,386,137,173,6,7);
    for(const s of pair){
        box(142*s,635,144,77,591,271,1,5);
        access(s*142,939,157,76,148,1);
    }
    terminal(0,-869,276,0);
 }
 function field(){
    for(let i=-1;i<=1;i++){
        const z=i*256;
        ring([0,0,z],Z,280,27,3,96,12);
        for(const s of pair)ring([0,0,z+s*24],Z,280,11,14,96,10);
        around(9,t=>place(O,Z,t+.09*i,()=>{
            box(284,0,z,83,86,116,6,12);
            box(322,0,z,21,61,72,1,6);
            cyl([334,0,z],21,11,4,X,6);
        }));
    }
    around(3,t=>place(O,Z,t,()=>{
        box(282,0,0,24,27,562,4,5);
        beam([284,0,-289],[123,0,-433],32,34,3,4);
        beam([284,0,285],[125,0,420],32,34,3,4);
    }));
 }
 return {
    WaterPump:[water,()=>{impeller(210,88,8);cyl([0,0,99],51,218,4,Z,40);},[0,401,-343],Z,51],
    OilPump:[oil,crosshead,[0,38,949],Z,13,153],
    FrackingSmasher:[pressurizer,ram,[0,0,952],Z,24,125],
    FrackingExtractor:[valve,()=>{cyl(O,23,141,4,Z,28);wheel([0,0,51],Z,107);},[0,0,439],Z,5],
    GeneratorGeoThermal:[geo,expander,[0,69,919],X,55],
    AlienPowerBuilding:[amplifier,field,[0,0,1385],Z,11]
 };
};
