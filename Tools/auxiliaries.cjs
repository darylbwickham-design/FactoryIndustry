'use strict';
module.exports=function({X,Y,Z,O,add,xy,pair,around,place,box,cyl,beam,rod,ring,drum,joint,line,hoops,cage,access}){
// Machine-specific auxiliary equipment. Every point is in the existing
// housing frame. Keep flanges, grating, deck, fixed feet and travel lanes.
const aux={};
function steelPanel(x,y,z,w,h){
    box(x,y,z,w,23,h,8,7);
    access(x,y-15,z,w-24,h-13,-1);
}
function cabinet(x,y,z,w,h){
    box(x,y,z+h/2,w,117,h,2,11);
    steelPanel(x,y-52,z+h/2,w-12,h-29);
    for(const s of pair)box(x+s*(w*.5-19),y,z+14,22,129,28,3,4);
}
function valveWheel(x,y,z,r){
    ring([x,y,z],Y,r,6,6,40,10);
    cyl([x,y+15,z],10,64,4,Y,18);
    around(5,a=>rod([x,y,z],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],3,3,8));
}
function bottle(x,y,base,r,h){
    drum(x,y,base+h/2,r,h,8);
    hoops(x,y,base+h*.19,r,h*.62,2,3);
    joint([x,y,base+h+22],Z,r*.57,19,8);
    cyl([x,y,base+h+15],r*.29,50,3,Z,32);
}
function brace(x,y,z,to,r=13){
    cyl([x,y,(z+to)/2],r,Math.abs(z-to),3,Z,24);
    for(const h of [z,to])cyl([x,y,h],r*1.7,13,6,Z,24,0,2);
}
function rack(x,y,z,n,r){
    for(let i=0;i<n;i++){
        const a=x+(i-(n-1)/2)*(r*2+17);
        drum(a,y,z+106,r,186,3);
        joint([a,y,z+204],Z,r*.85,8,8);
    }
    box(x,y,z+12,n*(r*2+17),r*2+41,32,8,6);
}
aux.DPMechanicalAssembler=()=>{
    // Tool carousel on the service side of the spindle.
    brace(-318,-303,417,761,27);
    for(const z of [505,733])cyl([-318,-303,z],108,24,8,Z,48,29,3);
    around(9,t=>{
        const p=add([-318,-303,634],xy(t,77));
        cyl(p,19,228,4,Z,24,0,3);cyl(add(p,[0,0,44]),23,36,1,Z,24);
    });
    cabinet(223,-316,415,220,219);
    line([[223,-316,628],[223,-316,746],[351,-316,746],[351,152,746]],12);
};
aux.DPPrecisionAssembler=()=>{
    // Sealed clean-air cowl, twin delivery ducts and filter pack.
    for(const x of [-345,345])for(const y of [-241,235])brace(x,y,409,992,15);
    box(0,9,984,750,550,22,5,12);
    for(const x of [-192,192]){
        box(x,0,994,340,463,6,3,4);
        for(let j=0;j<18;j++)box(x,j*24-211,998,319,11,4,4,2);
    }
    for(const x of [-331,331])line([[x,62,949],[x,274,949],[x,274,417]],32);
};
aux.DPCalibrationBench=()=>{
    // Metrology light arch and separate graduated standards.
    for(const s of pair){
        brace(s*264,-274,414,983,15);
        joint([s*264,-274,693],Z,31,11,7);
        around(6,t=>rod([s*264+21*Math.cos(t),-274+21*Math.sin(t),694],
            [s*264+21*Math.cos(t),-274+21*Math.sin(t),942],3,4,8));
    }
    box(0,-274,979,623,94,39,8,6);
    for(let j=-9;j<=9;j++)box(j*29,-323,979,6,6,j%3?14:28,4,1);
    line([[263,-273,981],[263,-273,911],[263,148,911]],13);
    cabinet(-72,308,412,306,180);
};
aux.DPWorkshopBench=()=>{
    // Low manual vice, spare clamp rack, foot switch and leverage arm.
    cabinet(1,270,412,473,182);
    box(0,-327,628,643,133,31,8,4);
    for(const s of pair)brace(s*271,-327,421,622);
    for(let j=-3;j<=3;j++){
        box(57*j,-328,661,36,72,54,3,5);
        cyl([57*j,-328,691],13,56,4,Z,16);
    }
    cyl([-234,-361,667],31,139,1,Y,32);
    valveWheel(-234,-444,667,55);
};
aux.DPRailServiceDepot=()=>{
    // Wheel storage crib with five flanged wheels beside the bogie jig.
    for(const y of [-317,-473])box(0,y,451,912,43,55,3,7);
    for(let j=-2;j<=2;j++){
        const x=151*j;
        cyl([x,-392,547],101,56,3,Y,48,34,8);
        cyl([x,-390,547],56,93,4,Y,36,27,4);
        cyl([x,-369,547],112,16,1,Y,48,91,3);
        for(const s of pair)box(x+s*60,-399,478,28,109,76,6,4);
    }
    for(const s of pair)beam([s*475,-482,458],[s*475,-277,699],30,26,8,4);
};
aux.DPTransportWorkshop=()=>{
    // Inclined chassis work stands, split hydraulic distribution.
    for(const s of pair){
        box(s*256,-389,441,276,206,46,1,7);
        for(const i of pair)beam([s*256+i*109,-389,455],[s*256+i*28,-389,662],30,62,8,4);
        box(s*256,-389,667,148,114,33,6,5);
        cyl([s*256,-389,646],26,196,4,Y,26,0,3);
        rod([s*256,-389,463],[s*256,-389,646],16,3,22);
    }
    line([[-256,-420,468],[-256,-484,503],[256,-484,503],[256,-420,468]],12);
};
aux.DPRubberCalender=()=>{
    // Chilled roll supply headers and tensioner.
    for(let k=0;k<3;k++){
        const x=-263+k*77;
        bottle(x,-352,415,32,201+33*k);
        line([[x,-352,652+33*k],[x,-352,783+34*k],[x,-125,783+34*k]],11);
    }
    for(const x of [209,393])brace(x,-348,418,690);
    drum(301,-348,654,57,163,1,X);
};
aux.DPPaperMill=()=>{
    // Steam boxes and felt recovery return.
    for(const s of pair){
        line([[-252,s*143,483],[-252,s*291,483],[-252,s*291,942],[63,s*291,942],[63,s*242,790]],18);
        box(-94,s*291,904,269,52,54,8,8);
        for(let i=0;i<9;i++)cyl([-214+i*30,s*291,873],9,42,4,Z,14);
    }
    rack(255,-356,414,3,49);
};
aux.DPFloatBath=()=>{
    for(const s of pair){
        box(136,s*253,600,547,57,177,8,11);
        for(let i=0;i<8;i++)box(-84+68*i,s*282,595,46,14,125,1,4);
    }
    line([[222,253,685],[181,253,808],[300,253,808],[300,253,451]],15);
    valveWheel(302,-318,599,45);
};
aux.DPAnnealingLehr=()=>{
    for(const s of pair){
        box(168,s*251,664,402,64,233,2,9);
        for(let i=-1;i<=1;i++)joint([168+124*i,s*286,682],Y,52,21,8);
        line([[345,s*249,521],[345,s*249,827],[230,s*249,827],[230,0,786]],17);
    }
};
aux.DPEtchingLine=()=>{
    // Enclosed fume hood over the open acid bath.
    for(const s of pair)for(const t of pair)brace(332*s,t*216,416,948);
    box(0,0,949,736,504,24,8,11);
    for(const x of [-235,235]){
        box(x,0,967,241,357,15,1,4);
        for(let i=0;i<12;i++)box(x,-140+i*25,980,196,12,9,3,3);
        line([[x,78,955],[x,221,955],[x,221,447]],26);
    }
};
aux.DPElectrolyticRecoveryCell=()=>{
    // Low voltage DC bus, porcelain standoffs and a rectifier.
    cabinet(-199,-326,414,315,273);
    for(let i=0;i<3;i++){
        const x=81+i*96;
        brace(x,-316,421,756,24);
        for(let j=0;j<5;j++)cyl([x,-316,553+38*j],42,15,5,Z,32,0,3);
        box(x,-243,764,43,214,18,10,3);
    }
    box(53,-316,726,568,55,24,10,4);
};
aux.DPPrecastBed=()=>{
    for(const s of pair){
        box(0,s*220,584,761,51,164,2,9);
        for(let j=-3;j<=3;j++){
            box(102*j,s*253,583,22,18,175,3,3);
            cyl([102*j,s*267,591],13,21,4,Y,6);
        }
    }
    for(const x of [-277,277])drum(x,-335,557,61,147,6,X);
};
aux.DPCokeOvenBattery=()=>{
    for(const s of pair){
        for(let j=-2;j<=2;j++){
            const x=j*156;
            beam([x,s*221,432],[x,s*221,933],27,47,3,3);
            cyl([x,s*221,953],31,66,4,Z,18,0,3);
        }
        box(0,s*221,890,741,59,49,8,4);
    }
    line([[-377,0,956],[-377,-314,956],[-377,-314,516],[-166,-314,516]],24);
};
aux.DPFeedHeater=()=>{
    for(const y of [-331,254]){
        line([[-296,y,414],[-296,y,745],[292,y,745],[292,y,414]],24);
        for(const x of [-195,2,197])joint([x,y,745],X,46,20,8);
    }
    rack(113,-310,417,3,43);
};
aux.DPAirCondenser=()=>{
    for(const s of pair){
        // External fin stacks stay outside the swept discs.
        box(0,s*300,572,760,58,174,1,6);
        for(let j=-17;j<=17;j++)box(21*j,s*300,572,7,74,174,4,1);
        for(const t of pair)box(0,s*300,572+96*t,761,78,22,8,4);
        for(const x of [-335,335])brace(x,s*300,423,550);
    }
};
aux.DPFibreBushing=()=>{
    // Two calibrated draw heads feed the take-up spool.
    for(const x of [-227,227]){
        brace(x,-298,414,861,22);
        joint([x,-298,867],Z,58,22,8);
        cyl([x,-298,770],48,119,8,Z,32,0,4);
        line([[x,-298,852],[x,-298,930],[x,0,930]],13);
    }
    drum(0,-298,747,51,441,4,X);
};
aux.DPFibreGrader=()=>{
    for(const y of [-293,187]){
        box(39,y,617,529,62,164,1,7);
        for(let i=0;i<6;i++)joint([-170+81*i,y,632],Y,34,72,6);
        for(const x of [-192,274])brace(x,y,421,579);
    }
};
aux.DPCoolingTower=()=>{
    // Throat service gallery and restrained lower intake vanes.
    cage(0,0,1554,292,91,16);
    cyl([0,0,1551],305,21,8,Z,80,242,4);
    around(18,a=>place(O,Z,a,()=>{
        beam([289,0,1547],[213,0,1366],17,18,3,2);
    }));
};

Object.assign(aux,require('./plant-services.cjs')({X,Y,Z,O,add,xy,pair,around,place,box,cyl,beam,rod,ring,drum,joint,line,hoops,cage,access,
    steelPanel,cabinet,valveWheel,bottle,brace,rack}));
return aux;
};
