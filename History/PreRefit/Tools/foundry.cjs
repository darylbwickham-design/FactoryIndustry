'use strict';
// All dimensions in cm. Local Z is up. Split each rotating or sliding
// assembly at the journal, with its pivot at the local origin.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=path.resolve(__dirname,'../.qa/foundry');
process.env.HW_ART6=out;
const art=path.resolve(__dirname,'../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const {X,Y,Z,O,T,PI,add,sub,mul,dot,cross,len,unit,xy,around,place,face,box,beam,turn,cyl,rod,pipe,ring,extract,save}=require(path.join(art,'mesh.cjs'));
const pair=[-1,1], index=[];
function asset(key,build,drive=null) {
    const mesh=extract(build);
    // EarlyPaint samples cells 6 and 8. Only enamel panels receive a
    // swatch. The polished shaft stock, cables and emitters keep their finish.
    if(!drive && key.startsWith('FI_'))for(const uv of mesh.uv){
        const tile=Math.floor(uv[0]*8)+Math.floor(uv[1]*8)*8;
        if(tile===2)uv[0]+=4/8;
    }
    save(key,mesh);
    const bounds=O.map((_,i)=>mesh.v.reduce(([a,b],v)=>[Math.min(a,v[i]),Math.max(b,v[i])],[Infinity,-Infinity]));
    index.push({key,bounds,triangles:mesh.tri.length,drive});
}
function joint(p,d,r,h=18,bolts=10){
    cyl(p,r,h,3,d,48,r*.56,2);
    const a=d===Z?X:Z,b=cross(d,a);
    around(bolts,t=>{
        const v=add(mul(a,Math.cos(t)*r*.8),mul(b,Math.sin(t)*r*.8));
        cyl(add(p,v),Math.min(6,r*.09),h+6,5,d,6);
    });
}
function drum(x,y,z,r,h,c=2,axis=Z) {
    const p=[x,y,z],b=Math.min(16,r*.1,h*.09);
    cyl(p,r,h,c,axis,64,0,b);
    for(const s of pair){
        const rim=add(p,mul(axis,s*(h/2-b)));
        cyl(rim,r+b*.5,b*1.5,1,axis,64,r*.84,b*.2);
        joint(add(rim,mul(axis,s*b*.7)),axis,r*.59,b,12);
    }
}
function bed(x,y,w,d,z=0){
    box(x,y,z+34,w,d,48,8,10);
    for(const s of pair) {
        box(x+s*(w/2-30),y,z+20,58,d-20,40,3,6);
        for(const t of pair) {
            const p=[x+s*(w/2-45),y+t*(d/2-48),z+56];
            cyl(p,30,14,3,Z,24,0,3);cyl(add(p,[0,0,10]),16,20,5,Z,6);
        }
    }
}
function access(x,y,z,w,h,sign=1){
    box(x,y,z,w,18,h,2,8);
    box(x,y+sign*10,z,w-18,6,h-20,1,2);
    const n=Math.floor((h-46)/15);
    for(let j=0;j<n;++j)box(x,y+sign*15,z+(j-(n-1)/2)*15,w-36,12,7,3,2);
    for(const s of pair)for(const t of pair)cyl([x+s*(w/2-10),y+sign*10,z+t*(h/2-10)],4,8,4,Y,6);
}
function line(nodes,r,c=3){
    pipe(nodes,r,c,2.3,24);
    for(const j of [0,nodes.length-1]){
        const d=unit(sub(nodes[j?j-1:1],nodes[j]));
        const p=add(nodes[j],mul(d,14));
        cyl(p,r*1.4,18,1,d,32,0,3);
        ring(add(p,mul(d,8)),d,r*1.43,3,6,32,8);
    }
}
// Constant-thickness backward-swept vanes. Smooth across the camber,
// hard along each rolled edge. The hub overlaps every blade root.
function impeller(r,h,count) {
    const vane=(u,v,s)=>{
        const radius=r*(.23+.73*u);
        const angle=-.39*u*u+(.66-.29*u)*(v-.5);
        const lift=h*((v-.5)*(.79-.3*u)+.19*Math.sin(v*PI)+.045*s);
        return xy(angle,radius,lift);
    };
    const surface=(u,v,s)=>mul(unit(cross(sub(vane(u+.001,v,s),vane(u-.001,v,s)),
        sub(vane(u,v+.001,s),vane(u,v-.001,s)))),s);
    around(count,t=>place(O,Z,t,()=>{
        const nu=13,nv=7;
        for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){
            const uv=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([u,v])=>[u/nu,v/nv]);
            for(const s of pair)face(uv.map(([u,v])=>vane(u,v,s)),s===1?3:1,uv.map(([u,v])=>surface(u,v,s)),uv);
            for(const [e,edge] of [j===0,i===nu-1,j===nv-1,i===0].entries()) if(edge){
                const a=uv[e],b=uv[(e+1)%4];
                face([vane(...a,1),vane(...a,-1),vane(...b,-1),vane(...b,1)],4);
            }
        }
    }));
    cyl(O,r*.30,h*.95,1,Z,56,0,3);
    cyl([0,0,h*.45],r*.245,h*.21,6,Z,56,0,2);
    cyl([0,0,h*.55],r*.105,h*.3,4,Z,12,0,2);
    around(8,t=>cyl(xy(t,r*.178,h*.55),r*.019,5,3,Z,6));
    cyl(O,r,h*.82,3,Z,96,r*.972,1);
}
asset('Drive_Hearth_3',()=>impeller(115,24,10));
// Coordinates measured from the native blueprint components. Direction is
// expressed in actor space. In the fitting frame +X always faces the player.
const supply=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../Developer/native-ports.json')));
const stands={
    GeneratorBiomass_Automated:[277,228,52], GeneratorCoal:[364,849,54],
    GeneratorFuel:[-537,232,55], GeneratorNuclear:[441,1581,108],
    WaterPump:[374,-123,364], OilPump:[284,583,79],
    FrackingSmasher:[438,-360,256], FrackingExtractor:[-151,77,114],
    GeneratorGeoThermal:[-383,-585,201], AlienPowerBuilding:[388,873,282]
};
function services(k){
    const [x,y,z]=stands[k];
    cyl([x,y,z+12],38,31,8,Z,32,0,4);
    cyl([x,y,z+126],11,226,4,Z,32);
    for(let i=0;i<3;++i)cyl([x,y,z+141+34*i],26,6,1,Z,40,0,1);
    cyl([x,y,z+240],26,8,1,Z,40,0,2);
    cyl([x,y,z+75],21,114,2,Z,40,0,4);
    for(const {pin,yaw,depth:d,lane} of supply[k]||[])place(pin,Z,yaw*PI/180,()=>{
        if(lane>=2){
            const r=d<125?31:43;
            cyl([-d/2,0,0],r,d,3,X,48,0,2);
            for(const s of pair){
                box(-14,s*76,0,27,54,78,1,5);
                beam([-40,s*29,0],[-15,s*82,0],15,19,3,3);
                for(const q of pair)cyl([-1,s*94,q*31],4,7,4,X,6);
            }
            for(const i of new Set([32,d-23]))joint([-i,0,0],X,r*1.39,14,8);
            if(d>360){
                const mid=d/2;
                cyl([-mid,0,0],r+12,78,8,X,44,0,6);
                for(const s of pair)cyl([-mid+29*s,0,0],r+16,11,1,X,40,0,2);
                if(k!=='WaterPump') {
                    const h=pin[2];
                    box(-mid,0,-h/2-12,58,56,h-35,3,5);
                    box(-mid,0,10-h,105,156,20,8,4);
                }
            }
        }else{
            // The belt centre and the incoming item volume stay clear.
            for(const s of pair){
                box(-d/2,s*87,24,d,17,153,8,4);
                box(-28,s*96,23,56,39,165,3,6);
                for(const t of pair)box(-21,s*96,t*47,42,45,9,6,2);
                for(const dz of [-42,87])cyl([-2,s*87,dz],6,8,5,X,6);
            }
            box(-d/2,0,105,d,198,23,2,5);
            box(-d/2,0,-55,d,188,17,3,4);
            box(-d+5,0,20,10,165,162,1);
            for(let i=68;i<d-38;i+=58)cyl([-i,0,-35],12,166,4,Y,18);
        }
    });
}
function native(k,body,drive,origin,axis,rpm,stroke=0){
    asset('FI_'+k,()=>{body();finishers[k]();services(k);});
    asset('FI_'+k+'_Drive',drive,{origin,axis,rpm,stroke,lens:add(stands[k],[0,0,158])});
}
function hoops(x,y,z,r,h,n,finish=8){
    for(let i=0;i<n;i++)cyl([x,y,z+h*i/(n-1)],r+6,18,finish,Z,64,r-5,3);
}
function cage(x,y,z,r,h,n){
    for(const dz of [0,h*.5,h])ring([x,y,z+dz],Z,r,4,6,64,8);
    around(n,t=>rod(add([x,y,z],xy(t,r,-6)),add([x,y,z+h],xy(t,r)),4,4,10));
}
function rail(x,y,z,w,axis){
    for(const q of [0,50,100])rod(add([x,y,z+q],mul(axis,-w/2)),add([x,y,z+q],mul(axis,w/2)),5,6,10);
    for(let i=0;i<=Math.ceil(w/128);i++){
        const p=add([x,y,z],mul(axis,w*(i/Math.ceil(w/128)-.5)));
        rod(p,add(p,[0,0,100]),5,4,12);
    }
}
function terminal(x,y,z,a){
    place([x,y,z],Z,a,()=>{
        box(0,0,61,83,58,122,8,7);
        box(0,0,141,105,72,46,2,6);
        box(0,-38,141,87,12,35,1,3);
        box(-14,-45,141,46,4,22,4,1);
        for(let i=0;i<3;i++)cyl([23,-46,132+9*i],3,5,i?5:14,Y,12);
        for(const s of pair)cyl([s*28,0,21],12,45,3,Z,18);
    });
}
const finishers={
    GeneratorBiomass_Automated(){
        hoops(-45,80,109,193,402,4);
        cyl([-45,80,681],78,15,1,Z,48,61,3);
        cyl([-45,80,690],59,2,0,Z,40);
        for(const s of pair)beam([-45+s*139,-238,214],[-45+s*139,-103,214],32,38,8,3);
        terminal(221,-255,58,0);
    },
    GeneratorCoal(){
        for(const x of [-369,369]){
            box(x,332,457,143,850,33,8,5);rail(x*1.15,332,473,825,Y);
        }
        hoops(0,933,167,113,601,5,6);
        for(const s of pair)line([[s*151,511,564],[s*151,511,734],[0,511,734]],18);
        terminal(315,-972,58,0);
    },
    GeneratorFuel(){
        for(const x of [-603,-278,265,595])joint([x,0,280],X,228,20,18);
        for(const s of pair){
            box(0,s*319,166,449,17,193,8,8);
            access(0,s*332,165,390,154,s);
        }
        terminal(-537,-282,58,0);
    },
    WaterPump(){
        for(const s of pair){
            box(s*343,135,359,157,684,19,8,5);rail(s*411,135,367,669,Y);
            rail(s*280,894,348,273,X);
        }
        hoops(0,401,394,188,220,3);
        terminal(-244,-92,352,0);
    },
    OilPump(){
        for(const s of pair){
            hoops(s*212,-186,157,126,338,3);
            joint([s*192,140,882],X,149,32);
        }
        hoops(0,140,1098,197,190,2,8);
        for(let j=0;j<9;j++)cyl([0,140,1026+42*j],201,6,3,Z,64,193);
        terminal(0,-335,80,0);
    },
    FrackingSmasher(){
        hoops(0,0,108,674,82,2);
        cage(0,0,1952,387,95,16);
        for(let j=0;j<8;j++)cyl([0,0,1142+55*j],248,17,8,Z,60,214,3);
        terminal(0,-491,260,0);
    },
    FrackingExtractor(){
        hoops(0,0,143,104,140,3);
        for(const s of pair)joint([0,s*143,271],Z,54,14,8);
        cyl([-105,0,213],48,21,8,X,48,0,3);
        cyl([-117,0,213],38,5,5,X,48);
        beam([-122,-12,206],[-122,26,231],5,4,1);
    },
    GeneratorGeoThermal(){
        hoops(0,0,303,286,805,6,6);
        for(const s of pair){
            hoops(s*522,0,346,189,1466,5,8);
            line([[s*531,0,906],[s*531,-461,906],[s*152,-461,906],[s*152,0,906]],49);
        }
        cyl([0,0,1248],348,32,8,Z,80,270,4);cage(0,0,1264,331,100,18);
        terminal(0,-654,204,0);
    },
    GeneratorNuclear(){
        for(const s of pair){
            hoops(s*1050,0,163,366,651,6);
            cage(s*1050,0,882,319,95,18);
            for(const y of [-882,882])joint([0,y,408],Y,318,42,24);
        }
        hoops(0,0,211,543,745,5,6);
        for(let i=-2;i<=2;i++)line([[913,i*63,606],[650,i*63,606],[650,i*63,916],[426,i*63,916]],18);
        box(0,-1725,90,1066,202,48,8,8);
        terminal(-385,-1685,114,0);
    },
    AlienPowerBuilding(){
        for(const r of [558,1079,1252])ring([0,0,296],Z,r,11,8,112,10);
        around(4,t=>place(O,Z,t+PI/4,()=>{
            joint([676,0,1390],X,151,21,14);joint([762,0,1390],X,151,21,14);
            for(const s of pair)beam([1065,s*92,306],[683,s*92,1465],30,32,8,5);
            box(876,0,462,207,299,159,2,13);
        }));
        hoops(0,0,401,362,320,5);
        terminal(0,-927,289,0);
    }
};
native('GeneratorBiomass_Automated',()=>{
    bed(0,0,670,630);
    drum(-45,80,310,193,502);
    for(const s of pair){
        box(205,s*120,202,128,145,300,2,10);
        access(205,s*196,212,110,228,s);
        beam([-255,s*190,55],[-100,s*142,430],42,52,3,6);
    }
    drum(-45,80,613,83,131,3);
    line([[-42,80,465],[190,80,465],[190,80,312]],34,4);
    box(-45,-148,210,284,104,192,1,10);
    for(const s of pair)box(-45+s*130,-228,212,21,92,186,2,5);
    box(-45,-228,293,270,80,17,2,5);
},()=>{
    rod([-137,0,0],[137,0,0],15,3,32);
    for(let i=-4;i<=4;i++)cyl([i*24,0,0],57,12,4,X,36,0,3);
    around(8,t=>place(O,X,t,()=>box(0,52,0,224,20,11,5,3)));
},[-45,-228,206],X,23);
native('GeneratorCoal',()=>{
    bed(0,-40,898,2280);
    for(const s of pair){
        box(s*286,361,353,72,865,592,1,9);
        for(let j=0;j<4;j++)box(s*321,80+190*j,360,25,173,466,2,9);
        line([[s*208,283,345],[s*390,283,345],[s*390,-416,345],[s*190,-416,345]],33,4);
        for(const y of [-960,-760,-320,-132])box(s*128,y,160,112,85,205,1,8);
    }
    box(0,353,355,540,848,592,2,16);drum(0,300,724,119,746,3,Y);
    drum(0,-861,303,209,429,2,Y);drum(0,-229,303,223,373,3,Y);
    for(const y of [-127,-277,-352])cyl([0,y,303],239,22,1,Y,64,199,5);
    access(0,780,405,248,330);
    drum(0,933,436,113,755,1);
},()=>{
    cyl(O,55,304,5,Y,48);
    for(const s of pair) joint([0,s*64,0],Y,115,43);
    around(10,t=>place(O,Y,t,()=>box(0,0,89,26,106,23,3,5)));
},[0,-531,303],Y,92);
native('GeneratorFuel',()=>{
    bed(0,0,1320,730);
    for(const x of [-451,393]){
        drum(x,0,280,202,399,2,X);
        for(const s of pair)box(x+s*130,0,119,75,465,167,1,10);
    }
    for(let j=0;j<6;j++)cyl([-605+56*j,0,280],215,21,3,X,64,192,4);
    around(9,t=>place([0,0,280],X,t,()=>{
        cyl([65,0,157],43,301,3,X,32,0,7);
        cyl([0,0,157],47,21,6,X,32);
    }));
    line([[500,0,388],[500,0,694],[-416,0,694],[-416,0,384]],61,1);
    for(const s of pair)line([[443,s*134,290],[443,s*301,290],[-362,s*301,290],[-362,s*144,290]],23);
},()=>{
    cyl(O,64,532,4,X,42);
    for(const x of [-181,-128])place([x,0,0],Y,PI/2,()=>impeller(178,41,13));
},[0,0,280],X,118);
native('WaterPump',()=>{
    for(const s of pair){
        drum(s*645,400,116,188,1486,1,Y);
        for(const y of [-255,119,662,1034])cyl([s*645,y,116],196,45,6,Y,48,169,6);
        for(const y of [-102,886])beam([s*688,y,297],[0,y,297],99,93,3,9);
        line([[s*391,505,-64],[s*391,505,498],[0,505,498]],54,3);
    }
    bed(0,392,862,1184,285);
    drum(0,401,68,254,552,2);drum(0,401,525,188,304,2);
    cyl([0,401,-268],284,134,1,Z,72,260,6);
    around(24,t=>place([0,401,-250],Z,t,()=>box(267,0,-118,15,13,309,3,3)));
    cyl([0,401,-408],284,28,4,Z,72,251,5);
    line([[0,348,521],[0,-101,521],[0,-101,240]],53,4);
},()=>impeller(237,95,8),[0,401,-360],Z,51);
native('OilPump',()=>{
    bed(0,101,694,1133,22);
    for(const s of pair){
        for(const y of [-259,553])beam([s*203,y,62],[s*91,140,922],69,78,1,8);
        drum(s*212,-186,347,126,441,2);
        line([[s*212,-186,520],[s*212,-186,682],[s*212,279,682],[s*212,279,96]],32);
    }
    drum(0,126,337,146,503,3);
    cyl([0,140,882],169,443,3,X,48,102,8);
    drum(0,140,1202,197,347,2);
    for(const s of pair)beam([s*148,140,895],[s*148,140,1110],45,45,1);
    cyl([0,140,999],193,65,1,Z,48);
    cyl([0,140,818],86,630,5,Z,44);
},()=>{
    cyl(O,94,480,3,X,56);
    for(const s of pair){
        cyl([s*232,0,0],211,41,1,X,64,171,7);
        around(6,t=>place([s*232,0,0],X,t,()=>box(0,0,104,33,35,172,2,4)));
        cyl([s*250,0,114],32,49,4,X,32);
    }
},[0,140,882],X,18);
native('FrackingSmasher',()=>{
    cyl([0,0,133],674,234,1,Z,96,129,14);
    joint([0,0,231],Z,618,57,20);
    cyl([0,0,393],362,304,3,Z,72,172,16);
    around(6,t=>place(O,Z,t,()=>{
        beam([532,0,194],[306,0,1370],97,132,2,14);
        cyl([313,0,1506],57,429,3,Z,36,0,6);
        box(302,0,1698,125,143,150,1,12);
        line([[398,0,248],[529,0,788],[388,0,1302]],33,4);
    }));
    drum(0,0,1830,431,249,2);
    cyl([0,0,1411],244,737,1,Z,72,173,9);
    cyl([0,0,2015],201,135,3,Z,48,0,10);
},()=>{
    cyl(O,157,1250,5,Z,64);
    drum(0,0,-146,264,212,6);
},[0,0,952],Z,24,125);
native('FrackingExtractor',()=>{
    cyl([0,0,60],219,106,1,Z,64,73,9);
    joint([0,0,111],Z,206,26);
    drum(0,0,217,104,218);
    for(const s of pair) {
        cyl([0,s*143,201],42,228,3,Z,32,0,4);
        line([[0,s*143,261],[0,s*143,362],[0,0,362]],19,4);
    }
    cyl([0,0,356],49,187,3,Z,40,0,7);
    joint([0,0,418],Z,79,20);
},()=>{
    cyl(O,25,139,4,Z,24);ring([0,0,51],Z,113,12,6,56,10);
    around(6,t=>rod([0,0,51],xy(t,113,51),8,3,10));
},[0,0,439],Z,5);
native('GeneratorGeoThermal',()=>{
    cyl([0,0,113],832,182,1,Z,96,311,10);
    drum(0,0,722,286,1208);
    for(const s of pair){
        drum(s*522,0,1143,189,1873,3);
        line([[0,0,1058],[0,0,2387],[s*522,0,2387],[s*522,0,1955]],94,4);
        for(const z of [432,950,1842])joint([s*522,0,z],Z,226,34);
        beam([s*745,-292,187],[s*513,0,1764],82,98,1,12);
    }
    cyl([0,0,1482],132,383,4,Z,48);
    drum(0,0,1933,252,608,2);
},()=>{
    for(const z of [-97,0,97])place([0,0,z],Z,0,()=>impeller(239,53,12));
},[0,0,1482],Z,55);
native('GeneratorNuclear',()=>{
    bed(0,0,3082,1410);bed(0,0,1066,3268,56);
    drum(0,0,582,543,949,1);
    joint([0,0,1059],Z,566,42,32);
    turn([0,0,1070],Z,[[0,0],[0,492],[44,490],[123,453],[186,379],[245,249],[258,107],[258,0]],2,96);
    for(const s of pair){
        drum(s*1050,0,471,366,821,2);
        for(const t of pair){
            line([[s*316,t*296,371],[s*693,t*527,371],[s*1050,t*527,371],[s*1050,t*172,371]],91,3);
            box(s*390,t*1190,334,112,511,437,1,16);
        }
        drum(0,s*1353,409,288,862,3,Y);
        access(0,s*1792,399,383,337,s);
        for(const y of [-802,802])beam([s*423,y,98],[s*423,y,718],92,119,6,11);
    }
    for(const y of [-802,802])box(0,y,717,984,167,104,3,12);
    for(const x of [-410,410])box(x,0,1411,75,1692,74,6,7);
    for(const x of [-410,410])for(const y of [-802,802])box(x,y,1066,54,54,690,3,7);
},()=>{
    box(0,0,0,896,152,77,2,12);drum(0,0,98,75,148,1);
    for(const x of [-413,413])box(x,0,-28,119,207,64,3,8);
},[0,0,1478],Y,3,485);
native('AlienPowerBuilding',()=>{
    cyl([0,0,248],1327,74,1,Z,112,411,14);
    cyl([0,0,164],372,225,1,Z,80,0,12);
    around(8,t=>place(O,Z,t+PI/8,()=>{
        box(924,0,114,710,224,217,3,16);
        box(924,0,20,775,260,39,8,6);
    }));
    joint([0,0,266],Z,1127,43,36);
    around(4,t=>place(O,Z,t+PI/4,()=>{
        beam([1025,0,270],[565,0,1761],150,208,2,15);
        beam([941,0,361],[566,0,842],108,178,3,13);
        drum(674,0,1390,118,380,3,X);
        cyl([465,0,1390],131,74,14,X,48,0,15);
        line([[1156,0,275],[1156,0,837],[664,0,1401]],37,4);
    }));
    drum(0,0,602,362,695,3);
    cyl([0,0,814],393,55,6,Z,72,322,9);
    cyl([0,0,1420],87,1171,14,Z,48);
},()=>{
    for(const z of [-281,0,281]){
        ring([0,0,z],Z,309,24,3,96,12);
        around(6,t=>place([0,0,z],Z,t,()=>box(311,0,0,63,96,94,6,11)));
    }
    around(3,t=>rod(xy(t,309,-281),xy(t,309,281),18,4,18));
},[0,0,1390],Z,11);
// Reuse verified pivots and socket positions. Axial coordinates are local
// to the named track. Preserve every timing key and attachment identity.
for(const [machine,first,count,radius,blades] of [
    ['DPClinkerCooler',5,2,121,10],['DPAnnealingLehr',7,1,71,9],
    ['DPAirCondenser',4,4,143,8],['DPCoolingTower',4,1,247,12]]){
    for(let i=0;i<count;i++)asset('Drive_'+machine+'_'+(first+i),()=>impeller(radius-5,17,blades));
}
for(let i=5;i<=7;i++)asset('Drive_DPAirCompressor_'+i,()=>{
    // Bore begins at 736, crankcase ends at 573.5. The track centre
    // moves between 608 and 716. Rod tips stay inside both housings.
    cyl([0,0,3.5],21,317,4,Z,40,0,3);
    box(0,0,-13,84,103,36,6,6);
    for(const s of pair){
        cyl([0,0,-13+s*20],34,9,3,Z,40,19,2);
        cyl([0,s*51,-13],16,13,3,Y,24,0,2);
        cyl([0,s*59,-13],10,7,4,Y,6);
    }
    for(const z of [11,17,-36,-42])cyl([0,0,z],25,5,1,Z,36,20,1);
    for(const t of [608,716])assert(t+162>=736+10 && t-155<=573.5-10 && t-155>450.5 && t+162<890);
});
for(const [id,part] of [['DPMechanicalAssembler',8],['DPPrecisionAssembler',9],['DPCalibrationBench',9],['DPWorkshopBench',8]]){
    asset('Drive_'+id+'_'+part,()=>{
        // The lowest spindle origin is 683. The underside of the carriage
        // is at 826.5. Engage the carriage by 23.5 at full extension.
        cyl([0,0,66],22,202,4,Z,40,0,3);
        cyl([0,0,5],33,51,1,Z,40,0,4);
        for(const z of [-14,-3,8,19])cyl([0,0,z],36,5,3,Z,40,28,1);
        if(id==='DPPrecisionAssembler'){
            cyl([0,0,-22],23,18,8,Z,40,0,2);
            cyl([0,0,-33],9,14,5,Z,32,0,2);
            around(6,t=>cyl(xy(t,17,-32),3,5,4,Z,10));
        }else if(id==='DPCalibrationBench'){
            cyl([0,0,-24],26,17,6,Z,44,0,3);
            cyl([0,0,-31],17,11,1,Z,40,0,1);
            cyl([0,0,-37],12,5,4,Z,32);
        }else{
            cyl([0,0,-21],19,28,3,Z,32,0,2);
            around(id==='DPWorkshopBench'?3:4,t=>place(O,Z,t,()=>box(18,0,-25,13,13,24,6,2)));
            cyl([0,0,-35],8,8,5,Z,16);
        }
    });
}
const auxiliary=require('./auxiliaries.cjs')({X,Y,Z,O,add,xy,pair,around,place,box,cyl,beam,rod,ring,drum,joint,line,hoops,cage,access});
for(const [id,build] of Object.entries(auxiliary))asset('FI_Service_'+id,build);
asset('FI_BlankBelt',()=>{
    box(93,0,68,17,215,181,8,7);
    for(let i=0;i<7;i++)box(102,0,8+20*i,5,169,11,3,2);
    for(const a of pair)for(const b of pair)cyl([103,a*96,68+b*78],6,9,4,X,6);
});
asset('FI_BlankPipe',()=>{
    cyl([-10,0,0],81,18,8,X,48,0,3);
    joint([-8,0,0],X,76,15,12);
    cyl([2,0,0],37,6,1,X,36,0,2);
});
const fittings=path.resolve(__dirname,'../Source/FactoryIndustry/Private/IndustryServices.inl');
const labels=Object.keys(auxiliary).map(id=>'TEXT("'+id+'"),').join('\n')+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(fittings,labels);
assert.equal(fs.readFileSync(fittings,'utf8').replaceAll('\r',''),labels);
assert.equal(index.length,57);
const drives=index.filter(i=>i.drive);
const include=drives.map(({key,drive:d})=>'{TEXT("Native.'+key.slice(3,-6)+'"),TEXT("SM_'+key.slice(0,-6)+'"),FVector('+d.origin+'),FVector('+d.axis+'),'+d.rpm+','+d.stroke+',FVector('+d.lens+')},').join('\n')+'\n';
const target=path.resolve(__dirname,'../Source/FactoryIndustry/Private/IndustryNativeDrives.inl');
if(process.argv.includes('--write'))fs.writeFileSync(target,include);
assert.equal(fs.readFileSync(target,'utf8').replaceAll('\r',''),include);
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2));
console.log(index.map(i=>i.key+' '+i.triangles).join('\n'));
// Optional CPU inspection of regenerated LOD0, independent of the SDK.
if(process.argv.includes('--preview')){
    const {draw}=require(path.join(art,'studio.cjs'));
    const {merge}=require(path.join(art,'mesh.cjs'));
    const load=key=>JSON.parse(fs.readFileSync(path.join(out,'Raw','SM_'+key+'.json')));
    for(const {key,drive} of index.filter(i=>!i.drive)){
        const mesh=load(key), moving=index.find(i=>i.key===key+'_Drive');
        if(moving)merge(mesh,load(moving.key),moving.drive.origin);
        for(const sign of [-1,1])fs.writeFileSync(path.join(out,key+(sign<0?'-front':'-rear')+'.png'),
            draw(mesh,532,[sign*1.48,sign*1.25,.86],2,.91));
    }
}
