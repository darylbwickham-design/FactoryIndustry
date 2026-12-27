'use strict';
// Local service routes, measured in the same frame as the native dock.
// Curved entries follow the outside of the named vessel, not the port row.
// [vessel centre, outside maintenance radius, left/right arc limits]
const curves={
 Alloypot:[-65,5,491,-43,47],Castingwheel:[0,0,488,-44,46],
 Mixer:[-158,0,401,-33,65],Still:[-572,-88,306,-39,53],
 Fractionator:[-231,50,401,-52,58],Reactor:[-14,30,442,-42,38],
 Washdeck:[-54,0,635,-55,58],Settler:[0,0,435,-39,43],
 HighMast:[0,0,502,-39,36],MineHead:[-89,0,522,-53,54],
 DPBlastFurnace:[-39,0,425,-40,35],DPSteelConverter:[-58,0,417,-27,39],
 DPMatteSmelter:[-50,0,421,-38,32],DPCopperConverter:[-35,0,425,-29,39],
 DPLimeSlaker:[-35,0,372,-32,53],DPSlagGranulator:[-72,0,360,-51,31],
 DPSettlingTank:[-28,0,448,-33,34],DPGasScrubber:[-97,0,348,-20,55],
 DPTarStill:[-162,0,476,-33,53],DPRecoveryBoiler:[-44,0,407,-36,34],
 DPProcessReactor:[46,0,569,-42,30],DPSolventStill:[-63,0,411,-35,40],
 DPPulpDigester:[-42,0,395,-27,47],DPFractionatingColumn:[-93,0,394,-29,46],
 DPCoolingTower:[0,0,486,-25,41],DPAcidPlant:[38,0,415,-45,26],
 DPPressureSwingSeparator:[0,0,476,-19,38]
};
// [service side X, depth from dock, width of intervention bay, opposite
// end depth]. The landing reaches the specific drive, hatch or sample valve.
const galleries={
 Fittingtable:[-169,376,294,225],Shaker:[127,389,231,192],Kiln:[-780,217,235,194],
 Gantry:[-1082,217,252,185],Melttower:[-406,217,233,193],Cleanbench:[121,389,228,224],
 Wetassembly:[-335,217,253,195],Cylindermill:[146,356,427,213],Preheater:[-322,332,318,202],
 Filler:[-78,388,265,191],OilMill:[-394,356,342,198],Accelerator:[-915,424,460,236],
 Transmuter:[342,347,265,204],Imprinter:[-368,360,312,224],Boiler:[-262,362,302,204],
 SteamTurbine:[357,364,364,215],Ropeway:[-36,334,266,204],DPMechanicalAssembler:[134,418,293,232],
 DPForgingHammer:[-165,375,246,192],DPWheelLathe:[-243,364,277,204],
 DPContinuousCaster:[-138,379,251,266],DPClinkerCooler:[101,375,372,228],
 DPCementMill:[-162,339,306,212],DPPrecastBed:[188,368,334,264],
 DPTunnelKiln:[-133,338,288,193],DPGlassFurnace:[-217,360,246,209],
 DPFloatBath:[-87,334,381,246],DPAnnealingLehr:[156,345,262,245],
 DPFibreBushing:[-177,380,223,198],DPTimberSplitter:[52,386,291,208],
 DPPropagationNursery:[-146,382,318,224],DPPaperMill:[-186,378,288,248],
 DPFilterPress:[170,377,277,196],DPCokeOvenBattery:[-51,389,649,205],
 DPFibreGrader:[-120,351,386,209],DPFeedHeater:[-202,359,264,196],
 DPRubberCalender:[-174,384,302,218],DPCoilWinder:[128,360,243,254],
 DPPrecisionAssembler:[-132,398,246,223],DPCalibrationBench:[148,387,239,194],
 DPEtchingLine:[-87,363,412,246],DPElectrolyticRecoveryCell:[134,388,289,232],
 DPAirCompressor:[0,353,466,245],DPAirCondenser:[174,381,300,238],
 DPSurfaceCondenser:[113,347,383,225],DPWorkshopBench:[183,369,196,204],
 DPTransportWorkshop:[-248,449,328,231],DPRailServiceDepot:[-367,420,339,247]
};
module.exports=({M,frame})=>{
 const {X,Y,Z,PI,add,mul,xy,mix,face,plate,box,cyl,rod,beam,pipe,len,sub}=M;
 const signs=[-1,1];
 function rail(a,b,h=400,guard=true){
    const n=Math.ceil(len(sub(a,b))/132);
    if(len(sub(a,b))<14)return;
    const at=(p,z)=>[p[0],p[1],h+z];
    beam(at(a,6),at(b,6),6,13,2,1);
    if(!guard)return;
    for(const z of [47,102])rod(at(a,z),at(b,z),4,z>50?7:3,12);
    for(let j=0;j<=n;j++){
        const p=mix(a,b,j/n);
        cyl(at(p,5),9,15,1,Z,12,0,2);
        rod(at(p,0),at(p,102),4,3,12);
        cyl(at(p,97),5,10,7,Z,12);
    }
 }
 function ladder([x,y,start,end]){
    const n=Math.round((end-start)/31);
    for(const s of signs){
        const u=x+44*s;
        box(u,y,(start+end)/2+8,8,10,end-start-16,3,2);
        if(!start){
            box(u,y+42,190,13,16,380,2,2);
            box(u,y+42,9,38,57,18,1,4);
        }
        for(let j=start+64;j<end-33;j+=146){
            box(u,y+20,j,13,48,10,2,2);cyl([u,y-6,j],4,6,4,Y,6);
        }
        const short=frame?.depot&&start===0,reach=short?19:44;
        pipe([[u,y,end-15],[u,y,end+92],[u,y+reach,end+92],[u,y+reach,end]],4.2,7,4.7,14);
        box(u,y+reach,end+4,18,short?14:23,11,2,3);
    }
    for(let j=1;j<n;j++)box(x,y,start+j*(end-start)/n,87,11,6,4,1);
 }
 function panel(a,b,c,d,h){
    const P=[a,b,c,d].map(([x,y])=>[x,y,h]),bottom=P.map(v=>add(v,[0,0,-16]));
    face(P,2,Z);face(bottom,1,[0,0,-1]);
    for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([P[i],bottom[i],bottom[j],P[j]],3);
    }
    if(frame)return require('./deck-panel.cjs')(M,P);
    // Original layout retained for deterministic removal of baked faces.
    const depth=Math.ceil(Math.max(len(sub(a,d)),len(sub(b,c)))/116);
    for(let k=0;k<depth;k++){
        const f=(k+.032)/depth,g=(k+.968)/depth;
        const E=[mix(a,d,f),mix(b,c,f),mix(b,c,g),mix(a,d,g)];
        face(E.map((v,i)=>[...mix(v,E[i^1],.028).slice(0,2),h+.45]),25,Z);
    }
 }
 return function build(p,plan){
    const {id}=p,[lo,y,,endX]=plan.platforms[0],x=plan.ladders[0][0];
    // Reserve the 9 cm radius of the outer stanchion foot. The access
    // sockets and ladder transforms stay in the original machine frame.
    const narrow=['Fittingtable','Washdeck','Settler','Preheater','Fractionator','Reactor',
        'OilMill','Accelerator','Imprinter','Boiler','SteamTurbine'].includes(id);
    const hi=endX-(narrow||frame&&id==='HighMast'?8:0);
    const arc=curves[id],bay=galleries[id];
    if(!arc&&!bay)throw Error('Missing deck route '+id);
    const outside=[],inside=[];
    const at=(x,dy)=>[x,y+dy,400];
    const route=(xx,yy)=>{outside.push(at(xx,0));inside.push([xx,yy,400]);};
    if(arc){
        const [cx,cy,r,left,right]=arc;
        const z=t=>add([cx,cy,400],xy(t*PI/180-PI/2,r));
        const L=z(left),R=z(right);
        const a=Math.min(lo,L[0]-22),b=Math.max(hi,R[0]+22);
        route(a,y+147);
        for(let j=0;j<=12;j++){
            const [u,v]=z(left+(right-left)*j/12);
            route(u,Math.max(y+151,v));
        }
        route(b,y+166);
    }else{
        const [target,d,w,end]=bay;
        const a=Math.max(lo+68,target-w/2),b=Math.min(hi-68,target+w/2);
        const segments=[[lo,145],[a,d-16],[b,d-16],[hi,end-16]];
        for(let j=0;j<3;j++){
            const [u,v]=segments[j],[r,s]=segments[j+1],count=Math.ceil((r-u)/107);
            for(let k=0;k<count;k++)route(u+(r-u)*k/count,y+v+(s-v)*k/count);
        }
        route(hi,y+end-16);
    }
    // Keep the four metre snap lip and actual ladder axis, then draw the
    // outer rail back towards the hatch. Leave the space under the process
    // piping visible. Widths are measured perpendicular to the dock in cm.
    const paths={
        Mixer:[163,94],Reactor:[159,86],Still:[182,97],Fractionator:[151,90],
        DPBlastFurnace:[156,101],DPContinuousCaster:[166,80],DPClinkerCooler:[186,93],
        DPCokeOvenBattery:[153,104],DPGasScrubber:[167,90],DPRecoveryBoiler:[171,84],
        DPProcessReactor:[176,102],DPPulpDigester:[165,89],DPFractionatingColumn:[152,82],
        DPAcidPlant:[162,99],DPCoolingTower:[168,91],DPSolventStill:[152,94],
        DPTarStill:[158,91],DPSettlingTank:[168,101],Settler:[154,108],Washdeck:[180,88],
        DPMatteSmelter:[171,98]
    };
    const size=paths[id]||(frame?[arc?165:178,96]:null);
    const first=outside[0][0],last=outside.at(-1)[0];
    if(size){
        const [width,throat]=size;
        const fixed=[-200-throat,-200,200,200+throat,x-69,x+69].filter(u=>u>first&&u<last);
        const spine=inside.slice();
        const points=[...fixed,...spine.map(q=>q[0]).filter(u=>!fixed.some(k=>Math.abs(k-u)<6)||u===first||u===last)];
        inside.length=outside.length=0;
        for(const u of [...new Set(points)].sort((a,b)=>a-b)){
            if(inside.length&&u-inside.at(-1)[0]<.01)continue;
            const j=Math.max(1,spine.findIndex(p=>p[0]>=u));
            const a=spine[j-1],b=spine[j];
            const v=mix(a,b,(u-a[0])/(b[0]-a[0]))[1];
            const inner=Math.max(y+145,v);
            let setback=Math.max(0,inner-y-width);
            // Leave both landings fully open, including the extra climbing
            // path on machines with a second inspection level.
            if(plan.ladders.length>1)for(const [lx] of plan.ladders.slice(1))
                setback=Math.min(setback,Math.max(0,Math.abs(u-lx)-117));
            setback=Math.min(setback,Math.max(0,Math.abs(u)-200)*(frame ? .72 : 1.6),Math.max(0,Math.abs(u-x)-69)*(frame ? .82 : 1.45));
            if(frame?.depot)setback=Math.min(setback,Math.max(0,Math.abs(u-x)-160)*.5);
            outside.push(at(u,setback));inside.push([u,inner,400]);
        }
        // Full-size dock apron tapers into the service gallery. Stay inside
        // the original deck footprint, including the ladder feet.
        for(let j=1;j<outside.length;j++){
            const a=outside[j-1],b=outside[j];
            const l=a[0],r=b[0],mid=(l+r)/2;
            if(Math.abs(mid)<200)continue;
            if(Math.abs(mid-x)>68&&r-l>=8)rail(add(a,[0,6,0]),add(b,[0,6,0]));
        }
    }
    const link=frame?.link;
    // Open only the end which actually receives steel. Where the signal
    // mast sits beside this end, bring the turn inboard behind the mast.
    const widened=new Set();
    if(link&&id==='DPGlassFurnace'){
        // The hot-end belt occupies the end of the front apron. Take the
        // service lane through the *inside* elbow just behind that belt.
        const a=inside[1],b=inside[2],c=inside[3];
        if(a[0]!==-406||b[0]!==-340||c[0]!==-296)throw Error('Glass furnace elbow changed');
        widened.add(2);widened.add(3);
        rail(a,mix(a,b,(-511-a[1])/(b[1]-a[1])));
    }else if(link&&link.last>link.z+.01){
        const {s,last,z}=link;
        const start=s>0?inside.length-1:0,ex=inside[start][0],depth=last-z;
        let left=0;
        for(let j=start;j-s>=0&&j-s<inside.length;j-=s){
            widened.add(Math.max(j,j-s));
            const a=inside[j],b=inside[j-s];
            const d=(ex-b[0])*s;
            const end=d>=136||b[1]>=last;
            let fraction=1;
            if(d>=136)fraction=(136-left)/(d-left);
            if(b[1]>=last)fraction=Math.min(fraction,(last-a[1])/(b[1]-a[1]));
            const c=mix(a,b,fraction),o=[a[0],last,400],r=[c[0],last,400];
            if(Math.abs(c[1]-last)<.01){
                face([a,c,o],2,Z);
                face([a,c,o].map(q=>add(q,[0,0,-16])),1,[0,0,-1]);
                require('./deck-panel.cjs')(M,[a,c,o]);
                face([c,o,add(o,[0,0,-16]),add(c,[0,0,-16])],3,Y);
            }else panel(a,c,r,o,400);
            if(plan.ladders.length===1)rail(o,r);
            if(end){
                if(plan.ladders.length===1){rail(c,r);rail(c,b);}
                break;
            }
            left=d;
        }
    }
    for(let i=1;i<inside.length;i++){
        const a=outside[i-1],b=outside[i],d=inside[i-1],c=inside[i];
        panel(a,b,c,d,400);
        if(plan.ladders.length===1&&!widened.has(i))rail(d,c,400,true);
        // Each bulkhead has a transverse beam and a short diagonal knee.
        // The supporting post is socketed to a shoe, clear of the climb lane.
        if(!frame&&(i%3===1||i===inside.length-1)&&b[0]-a[0]>10){
            const f=mix(a,b,.5),g=mix(d,c,.5);
            const post=mix(f,g,.85);
            beam(add(f,[0,4,-25]),add(g,[0,0,-25]),20,19,2,3);
            box(post[0],post[1],189,21,25,378,2,3);
            box(post[0],post[1],12,52,69,24,1,5);
            beam(add(post,[0,0,-158]),add(f,[0,27,-33]),17,15,3,2);
        }
    }
    if(frame)frame(inside,outside);
    for(const i of [0,inside.length-1]){
        if(link&&id!=='DPGlassFurnace'&&link.s===(i?1:-1)){
            const atEnd=y=>[outside[i][0]-link.s*7,y,400];
            if(link.first>outside[i][1]+12)rail(atEnd(outside[i][1]+6),atEnd(link.first+3));
            if(link.last<inside[i][1]-12)rail(atEnd(link.last),atEnd(inside[i][1]));
        }else rail(mix(outside[i],outside[i?i-1:1],.12),mix(inside[i],inside[i?i-1:1],.12));
    }
    const gate=x<0?[[first+10,x-66],[x+66,-210],[210,last-10]]:[[first+10,-210],[210,x-66],[x+66,last-10]];
    if(!size)for(const [a,b] of gate)if(b-a>15)rail(at(a,8),at(b,8));
    box(0,y-8,390,398,16,20,2,1);
    for(const t of signs){
        plate([t*111,y-8,400.4],X,Y,145,11,32);
        box(t*185,y-2,390,23,10,13,6,2);
        box(t*185,y-8,390,16,4,7,13,1);
    }
    for(const rung of plan.ladders)ladder(rung);
    for(const [a,v,z,b,u,h] of plan.platforms.slice(1)){
        panel([a,v,h],[b,v,h],[b,u,h],[a,u,h],h);
        for(const k of [a+10,b-10]){
            rail([k,v+(id==='Gantry'?4:0),h],[k,u,h],h);
            beam([k,u-14,h-223],[k,v+14,h-18],21,30,3,4);
            if(id!=='Washdeck'&&id!=='Still')box(k,u-19,(h+367)/2,23,24,h-367,2,4);
        }
        rail([a+9,v+8,h],[(a+b)/2-61,v+8,h],h);
        rail([(a+b)/2+61,v+8,h],[b-9,v+8,h],h);
    }
 };
};
