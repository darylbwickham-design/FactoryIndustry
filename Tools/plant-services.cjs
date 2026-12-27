'use strict';
// Process circuits are dimensioned on the original casting, in cm. Mount
// fixed ancillaries separately from the rotating, tilting or sliding stock.
module.exports=function({X,Y,Z,O,add,xy,pair,around,place,box,cyl,beam,rod,ring,drum,joint,line,hoops,cage,access,
    steelPanel,cabinet,valveWheel,bottle,brace,rack}){
 const a={};
 function runner(p,q,r,c=3){
    const dx=q.map((x,i)=>x-p[i]),l=Math.hypot(...dx),axis=dx.map(x=>x/l);
    rod(p,q,r,c,28);
    for(const s of [.08,.92]){
        const P=add(p,dx.map(x=>x*s));
        cyl(P,r+6,11,1,axis,28,r*.7,2);
        ring(P,axis,r+6,2,6,28,8);
    }
 }
 function cradle(x,y,z,w,bottom=416){
    for(const s of pair) {
        const u=x+s*(w/2-18);
        box(u,y,bottom+10,57,88,20,3,3);
        box(u,y,(z+bottom)*.5,22,32,z-bottom,1,3);
        beam([u,y-38,bottom+11],[u,y,z-3],13,15,3,2);
    }
    box(x,y,z,w,62,21,6,3);
 }
 function tap(x,y,z,r){
    cyl([x,y,z],r,88,3,Y,44,0,5);joint([x,y-44,z],Y,r+12,14,10);
    valveWheel(x,y-79,z,r*.87);
 }
 function jacket(x,y,b,w,h,count){
    // Cooling bank: inlet and return manifolds clamped to the same plate.
    for(const z of [b,b+h])runner([x-w/2,y,z],[x+w/2,y,z],19,1);
    for(let i=0;i<count;i++){
        const u=x-w*.42+w*.84*i/(count-1);
        rod([u,y,b],[u,y,b+h],9,4,16);
    }
    for(const q of [.2,.8])box(x,y,b+h*q,w,38,14,3,3);
    for(const s of pair)box(x+s*w*.46,y,b+h*.5,16,42,h,6,2);
 }
 a.DPBlastFurnace=()=>{
    // A wind belt delivers hot blast through individually valved tuyeres.
    const p=[-39,0,728];
    ring(p,Z,297,25,3,88,12);
    around(12,t=>place(p,Z,t,()=>{
        runner([299,0,-9],[238,0,-131],18,4);
        cyl([299,0,0],35,63,1,Y,28,24,4);
        cyl([331,0,0],18,31,6,X,8,0,2);
    }));
    line([[186,0,604],[345,0,604],[345,-190,604],[181,-190,725]],32,3);
    brace(345,-94,418,602,25);
 };
 a.DPSteelConverter=()=>{
    // Hydraulic tipping drive on the trunnion side.
    cradle(-297,-290,676,232);
    for(const x of [-366,-244]){
        cyl([x,-290,566],41,248,3,Z,44,0,6);
        joint([x,-290,672],Z,51,14,8);
        rod([x,-290,684],[x,-290,886],21,4,36);
        joint([x,-290,867],Z,38,19,8);
    }
    box(-305,-290,897,223,76,63,6,7);
    line([[-306,-278,906],[-306,-73,906],[-306,-73,791],[-228,-73,791]],21,3);
 };
 a.DPForgingHammer=()=>{
    // Gas accumulators feed the ram above the die. The isolation stop
    // and supply go up the outside of the hammer frame.
    for(const x of [-363,-228])bottle(x,-340,419,49,339);
    runner([-363,-340,779],[-226,-340,779],16);
    line([[-293,-340,776],[-293,-340,970],[-173,-340,970],[-173,-185,970]],22,4);
    for(const z of [521,694])box(-293,-340,z,266,24,31,1,4);
    tap(-299,-367,688,31);
 };
 a.DPWheelLathe=()=>{
    // Twin apron rails, lead screw and oil trough behind the toolpost.
    box(0,-326,465,688,145,89,3,8);
    for(const x of [-318,318]){
        box(x,-323,565,66,131,245,6,5);
        bearingBlock(x,-297,625);
    }
    runner([-315,-297,625],[315,-297,625],14,4);
    for(let j=0;j<66;j++)cyl([-285+j*8.7,-297,625],18,3,3,X,18,12);
    box(122,-314,623,128,106,157,1,7);
    tap(122,-376,641,39);
    for(let j=0;j<9;j++)box(-216+j*29,-352,516,18,63,18,3,3);
 };
 function bearingBlock(x,y,z){
    cyl([x,y,z],49,67,3,X,40,0,6);
    joint([x-32,y,z],X,53,12,8);
 }
 a.DPMatteSmelter=()=>{
    // Slag notch and refractory-lined launders.
    for(const s of pair){
        beam([132,-138+s*46,698],[362,-260+s*46,554],23,73,3,4);
        beam([127,-142+s*34,697],[352,-262+s*34,561],13,42,18,2);
        brace(357,-260+s*43,420,550);
    }
    beam([132,-138,680],[362,-260,535],106,31,1,4);
    box(358,-259,498,162,173,136,1,9);access(359,-345,491,139,102,-1);
    runner([249,-116,527],[337,-233,527],16,4);
 };
 a.DPCopperConverter=()=>{
    // Blow pipe and trimming air drum, outside the pot's tipping envelope.
    cradle(18,-307,538,334);
    drum(18,-307,611,68,315,1,X);
    for(const x of [-96,129]){
        cyl([x,-307,611],73,19,6,X,40,65,3);
        line([[x,-293,611],[x,-198,611],[x,-198,502]],19,4);
    }
    tap(-16,-352,612,37);
 };
 a.DPContinuousCaster=()=>{
    // Tundish lip, primary copper chill and four pairs of spray nozzles.
    for(const s of pair){
        const y=s*152;
        for(const x of [-308,-116])brace(x,y,419,895,19);
        box(-207,y,878,286,43,69,1,6);
        for(let i=0;i<6;i++)box(-318+i*44,y,887,39,57,46,6,6);
        runner([-103,y,726],[342,y,726],16,4);
        for(const x of [-68,45,158,271]){
            rod([x,y,726],[x,y*.59,682],10,4,16);
            cyl([x,y*.61,685],16,26,1,Y,16);
        }
        brace(327,y,417,722);
        line([[326,y,721],[383,y,721],[383,y,508],[262,y,508]],13,3);
    }
    box(-211,0,941,248,392,61,3,8);
    for(const s of pair)box(-211,s*181,968,263,24,61,6,4);
    joint([-210,0,965],Z,112,26,12);
 };
 a.DPLimeSlaker=()=>{
    // Metering hopper over the slurry recirculation pump.
    cradle(259,396,535,194);
    cyl([261,396,605],61,185,3,Z,44,0,7);
    joint([261,396,682],Z,72,18,10);
    line([[260,396,678],[260,396,759],[260,141,759],[88,141,759]],19,4);
    runner([257,443,591],[257,581,591],31);
    brace(257,562,416,590);
 };
 a.DPCementMill=()=>{
    // Dust takeoff at the feed head and a supported row of fabric bags.
    box(-69,-325,476,531,154,96,3,7);
    for(let j=0;j<7;j++){
        const x=-293+j*73;
        cyl([x,-326,648],33,265,2,Z,32,0,3);
        for(const z of [547,738])cyl([x,-326,z],36,17,1,Z,32,31,2);
    }
    box(-67,-325,798,538,164,61,8,8);
    line([[-255,-320,807],[-255,-320,913],[-255,-42,913],[-255,-42,787]],29);
 };
 a.DPSlagGranulator=()=>{
    // Quench water distributor, no moving blades in the feed lane.
    for(const x of [-229,122]){
        runner([x,162,563],[x,531,563],22,4);
        for(let j=0;j<4;j++)joint([x,275+j*63,562],Y,32,13,6);
        brace(x,481,416,560);
    }
    drum(-52,537,556,55,453,6,X);
    for(const x of [-199,93])brace(x,537,419,517,18);
 };
 a.DPTunnelKiln=()=>{
    runner([-344,-286,663],[337,-286,663],19,4);
    for(let j=0;j<6;j++){
        const x=-309+125*j;
        box(x,-269,562,92,82,263,1,7);
        runner([x,-294,617],[x,-179,617],21,3);
        joint([x,-309,617],Y,34,23,6);
        cyl([x,-327,617],19,7,14,Y,24);
    }
    line([[303,-286,661],[303,-286,850],[303,-82,850]],22);
 };
 a.DPGlassFurnace=()=>{
    // Regenerative checker chamber with a gas reversing flap.
    for(const x of [-306,11]){
        box(x,119,485,261,263,137,1,8);
        for(let i=0;i<8;i++)box(x+106-30*i,248,492,18,29,103,18,3);
        line([[x,189,501],[x,315,501],[x+182,315,501]],23);
        brace(x+169,316,420,508,15);
    }
    runner([-361,-316,546],[274,-316,546],26,3);
    for(const x of [-292,-129,34,197])runner([x,-309,546],[x,-208,546],21,4);
 };
 a.DPPropagationNursery=()=>{
    // Perforated irrigation header and a twin light bar under the truss.
    for(const y of [-278,269]){
        runner([-374,y,908],[373,y,908],12,4);
        for(const x of [-369,369])brace(x,y,421,909,11);
        for(let j=0;j<7;j++){
            const x=-300+j*100;
            rod([x,y,907],[x,y*.53,905],7,3,12);
            cyl([x,y*.54,894],14,25,6,Z,18,0,2);
        }
        box(0,y*.41,940,737,37,24,3,5);box(0,y*.41,925,709,31,9,12,3);
        for(const x of [-355,355])beam([x,y*.41,940],[x,y,901],17,13,1,2);
    }
 };
 a.DPFilterPress=()=>{
    // High-pressure service cylinder with a low oil circuit and tie bars.
    cradle(460,0,659,166);
    cyl([454,0,693],84,176,6,X,52,0,9);
    bearingBlock(534,0,693);
    for(const y of [-198,198]){
        for(const z of [598,788])runner([-360,y,z],[474,y,z],11,4);
        box(466,y,682,47,38,272,1,4);
        box(-336,y,682,49,38,272,1,4);
    }
    box(466,0,785,47,416,23,1,3);
    line([[496,-54,694],[496,-309,694],[496,-309,501],[296,-309,501]],18,3);
    brace(410,-309,421,500);
 };
 a.DPSettlingTank=()=>{
    // Launder collecting clarified liquid around the back half.
    const p=[-28,0,616];
    for(const r of [324,387])for(let i=0;i<18;i++){
        const from=add(p,xy(Math.PI*i/18,r)),to=add(p,xy(Math.PI*(i+1)/18,r));
        beam(from,to,11,61,r<350?3:6,2);
        if(r>350)beam(add(p,xy(Math.PI*i/18,356,-31)),add(p,xy(Math.PI*(i+1)/18,356,-31)),72,13,3,2);
    }
    for(let j=1;j<6;j++){
        const [x,y]=add(p,xy(Math.PI*j/6,356));brace(x,y,417,595,16);
    }
    runner([-28,372,590],[-28,685,590],28);brace(-28,666,418,592,18);
 };
 a.DPGasScrubber=()=>{
    // Dedicated wash liquor recirculation train.
    drum(-348,254,546,94,214,6);
    for(const s of pair)brace(-348+s*62,254,417,477,12);
    line([[-348,254,595],[-348,254,902],[-208,254,902],[-208,105,902]],23,3);
    line([[-348,254,504],[-511,254,504],[-511,49,504],[-343,49,504]],29,4);
    for(const z of [608,773])joint([-348,254,z],Z,39,19,8);
    brace(-511,197,417,499,15);
 };
 a.DPTarStill=()=>{
    // Sloped vapour take-off and a water-cooled worm on the lee side.
    const p=[344,376,433];
    for(const y of [308,443])for(const x of [238,448])brace(x,y,417,937,11);
    for(const z of [483,884])box(344,376,z,269,225,23,1,4);
    const at=t=>add(p,xy(t,91,87+7.3*t));
    const n=176;
    for(let j=0;j<n;j++)rod(at(j*.25),at((j+1)*.25),12,7,12);
    line([at(44),[435,376,934],[90,376,934],[90,126,934]],16,4);
    runner(at(0),[436,376,425],18);
 };
 a.DPRecoveryBoiler=()=>{
    // Two separate economizer circuits share a lower blowdown tank.
    drum(51,407,533,83,493,8,X);
    for(const x of [-134,236]){
        brace(x,407,422,486,23);
        runner([x,407,586],[x,407,859],26,3);
        line([[x,407,853],[x,407,983],[x,198,983]],21,4);
        joint([x,407,743],Z,39,18,8);
    }
    jacket(51,407,644,283,192,11);
    for(const x of [-79,181])runner([x,412,644],[x,404,553],14);
 };
 a.DPProcessReactor=()=>{
    // Main feed, metered reagent and a separate recirculating return.
    // Connect the long pipe gallery to the reaction vessel rather than
    // placing an unconnected block along the outside of the deck.
    for(const [x,y,r] of [[-463,446,22],[-182,446,27],[144,446,19],[422,446,26]]){
        runner([x,208,508],[x,759,508],r);
        for(const v of [298,639])brace(x,v,421,504,12);
        cyl([x,465,511],r+24,133,6,Y,36,0,6);
        joint([x,511,511],Y,r+27,13,8);
    }
    for(const s of pair){
        runner([s*137,615,529],[s*596,615,529],17,4);
        runner([s*584,615,528],[s*584,615,420],21);
        cradle(336*s,-251,657,173);
        drum(s*336,-251,723,62,101,3,Y);
        tap(336*s,-302,727,34);
        line([[s*336,-229,712],[s*336,-66,712],[s*184,-66,712]],17,4);
    }
 };
 a.DPAcidPlant=()=>{
    // Two feed valves and a falling-film absorber cooler.
    jacket(222,-261,562,273,302,12);
    for(const x of [98,348]){
        brace(x,-261,415,568,13);
        tap(x,-283,538,27);
        line([[x,-267,857],[x,-114,857],[191,-114,857]],12,3);
    }
    line([[198,-261,563],[198,-417,563],[-102,-417,563],[-102,-164,563]],16,4);
    brace(13,-417,421,557,19);
 };
 a.DPSolventStill=()=>{
    // Horizontal reflux drum with a decant leg below each end.
    drum(37,398,535,54,499,3,X);
    for(const x of [-143,206]){
        brace(x,398,417,501,19);
        cyl([x,398,535],61,19,6,X,44,49,3);
        runner([x,397,521],[x,214,521],24,4);
        joint([x,274,521],Y,39,19,8);
    }
 };
 a.DPPulpDigester=()=>{
    // White liquor heater, screened circulation and blow pipe.
    for(const y of [-203,84]){
        brace(257,y,416,881,21);
        joint([257,y,641],Z,49,21,10);
    }
    for(let i=0;i<6;i++){
        const x=214+22*i;
        rod([x,-204,644],[x,-204,902],9,4,16);
        rod([x,-204,901],[x,85,901],9,4,16);
    }
    for(const z of [639,905])box(260,-203,z,167,47,23,3,4);
    line([[258,85,884],[258,85,1059],[134,85,1059]],27);
    line([[254,-205,653],[254,-353,653],[114,-353,653],[114,-153,653]],21);
 };
 a.DPFractionatingColumn=()=>{
    // Three side draws and their separate shell condensers.
    for(let j=0;j<3;j++){
        const y=-297+235*j,h=620+104*j;
        brace(423,y,422,h-9,16);
        cyl([423,y,h],49,234,3,X,44,0,6);
        for(const x of [338,503])joint([x,y,h],X,59,13,8);
        line([[332,y,h],[201,y,h],[201,y,h+217],[53,y*.42,h+217]],18,4);
        runner([529,y,h],[529,y,416],19,3);
    }
 };
 a.DPCoilWinder=()=>{
    // Tensioner, insulated guide eyes and threading path.
    box(-111,-307,515,539,77,49,1,4);
    for(const x of [-363,123])brace(x,-307,417,524,18);
    for(let j=0;j<4;j++){
        const x=-306+j*121,z=661+86*(j%2);
        box(x,-301,(z+510)/2,41,45,z-487,6,4);
        cyl([x,-339,z],59,61,3,Y,48,0,4);
        for(const s of pair)cyl([x,-337+s*21,z],63,11,6,Y,44,39,2);
        cyl([x,-379,z],17,17,4,Y,6);
        if(j)rod([x-121,-339,661+86*((j-1)%2)],[x,-339,z],6,7,12);
    }
    runner([48,-326,743],[48,-142,839],11,4);
 };
 a.DPAirCompressor=()=>{
    // Finned aftercooler fed from both ends of the head bank.
    jacket(-37,-335,501,521,176,17);
    for(const x of [-273,202]){
        brace(x,-335,417,506,16);
        line([[x,-327,670],[x,-327,783],[x,-187,783]],20,4);
        joint([x,-334,524],Z,32,12,8);
    }
 };
 a.DPSurfaceCondenser=()=>{
    // Return waterbox and bolted end bonnet behind the tube sheet.
    for(const x of [-292,212]){
        drum(x,233,551,83,161,6,Y);joint([x,316,551],Y,97,16,14);
        brace(x,241,418,496,17);
    }
    runner([-297,275,575],[208,275,575],22,4);
    for(const x of [-180,-72,36,144])runner([x,273,575],[x,182,575],14);
 };
 a.DPPressureSwingSeparator=()=>{
    // Dedicated high/low-pressure equalisation headers and pilot valve bank.
    for(const x of [-193,188]){
        runner([x,245,491],[x,245,841],21,4);
        line([[x,245,839],[x,109,839],[x,109,721]],15,3);
        brace(x,245,418,499,16);
    }
    for(const z of [546,754])runner([-183,245,z],[188,245,z],19,4);
    for(const x of [-98,0,98]){
        cyl([x,245,648],38,171,6,Z,36,0,5);
        joint([x,245,584],Z,43,14,8);
        joint([x,245,712],Z,43,14,8);
    }
 };
 return a;
};
