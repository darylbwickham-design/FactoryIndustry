'use strict';

// Process tools in the original Works coordinate frames. Distances are cm.
// Refit process tooling in place. Retain the original packing and cycle lengths.
// The two logistics tracks, part origins, job masks and services stay native.
module.exports=function(api,plan){
    const {M}=api,{id}=plan;
    const {O,X,Y,Z,T,PI,cos,sin,cyl,rod,turn,beam,box,place,plate,around,ring,pipe}=M;
    const both=[-1,1],graphite=1,iron=2,steel=3,bright=4,paint=6,trim=8,copper=10;
    const settle=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
    const pulse=(t,a,b,c,d)=>settle(t,a,b)-settle(t,c,d);
    const tools={},motion={};
    let remove,build;
    function part(n,draw,keys){
        if(draw)tools['SM_Drive_'+id+'_'+n]=draw;
        if(keys)motion['Drive_'+id+'_'+n]=keys;
    }
    function pose(x=0,y=0,z=0,scale=[1,1,1],axis=Z,theta=0){
        return [x,y,z].map(a=>Math.round(32*a)).concat(
            [...axis.map(a=>a*sin(theta/2)),cos(theta/2)].map(a=>Math.round(32767*a)),
            scale.map(a=>Math.round(a*4096)));
    }

    function cap(p,a,r=5){cyl(p,r,5,steel,a,6)}

    const disk=(x,y,z,r,h,c,a=Z,hole=0)=>cyl([x,y,z],r,h,c,a,24,hole,Math.min(h*.18,r*.085));
    function fasteners(x,y,z,r,n=6){
        around(n,a=>cyl([x+r*cos(a),y+r*sin(a),z],2.6,3,steel,Z,6));
    }
    if(id==='DPTransportWorkshop'||id==='DPRailServiceDepot'){
        // Bare chassis on trestles at left. The four magnets lower the
        // spring seats onto the axle boxes in the right-hand fixture.
        const rail=id==='DPRailServiceDepot',reach=(rail?520:420)*.49,b=rail?109:85;
        remove=(l,a,z,r,h,H)=>l>-430&&r<430&&a>-165&&h<165&&z>529&&H<630;
        build=()=>{
            for(const s of both){
                const x=reach+s*b;
                disk(x,0,583,11,260,iron,Y);
                if(!rail){
                    disk(x,0,583,26,49,iron,Y);
                    disk(x,0,583,22,55,steel,Y);
                    disk(x-s*22,0,583,12,25,graphite,X);
                }
                for(const d of both){
                    const y=d*119;
                    box(-reach+s*b,d*65,536,64,63,16,iron,3);
                    box(-reach+s*b,d*65,572,35,42,59,trim,5);
                    box(-reach+s*b,d*65,606,48,51,14,steel,2);
                    box(x,d*65,585,43,34,43,iron,6);
                    box(x,d*65,609,46,38,8,bright,1);
                    disk(x,d*87,583,21,11,steel,Y);
                    if(rail){
                        box(reach,d*123,535,348,27,14,iron,2);
                        box(reach,d*123,546,348,18,8,bright,1);
                        // Rail tread runs at z550. Flange clears inner rail edge.
                        disk(x,d*123,583,33,25,bright,Y);
                        disk(x,d*105,583,39,7,steel,Y);
                        disk(x,d*137,583,28,6,iron,Y,18);
                    }else{
                        box(x,y,532,118,48,8,steel,1);
                        disk(x,y,583,46,48,0,Y,29);
                        for(let j=-2;j<=2;j++)disk(x,y+j*9,583,47,7,graphite,Y,44);
                        disk(x,y,583,30,50,steel,Y);
                        disk(x,145*d,583,24,5,graphite,Y);
                    }
                    disk(x,d*146,583,13,14,rail?iron:paint,Y);
                    around(8,a=>cap([x+19*cos(a),d*148,583+19*sin(a)],Y,2.5));
                }
            }
            if(!rail)disk(reach,0,583,7,140,steel,X);
        };
        part(9,()=>{
            box(0,0,0,37,174,26,iron,4);
            for(const s of both){
                const y=s*65;
                box(0,y,0,b*2+48,29,23,paint,4);
                disk(0,y,15,15,17,steel,Z,5.1);
                for(const d of both){
                    const x=d*b;
                    beam([x*.8,y,3],[0,y,16],11,11,paint,2);
                    disk(x,y,-14,11,22,bright);
                    disk(x,y,-27,18,12,graphite);
                    disk(x,y,-28,18.7,5,7);
                    cap([x,y,13],Z,6);
                }
            }
            plate([0,-87.4,0],X,Z,29,18,24);
        });
        part(10,()=>{
            for(const d of both){
                const y=d*65;
                for(const s of both){
                    const x=b*s;
                    box(x,y,29.5,44,35,35,iron,6);
                    box(x,y,44,42,35,6,bright,1);
                    disk(x,y+17*d,28,10,6,steel,Y);
                    if(rail){
                        beam([x*.9,y,34],[s*39,y,14],21,21,trim,3);
                        beam([x*.9,y,39],[s*31,y,39],11,19,trim,2);
                        for(let i=0;i<5;i++)disk(s*24,y,16+i*5,12,4,steel,Z,7);
                    }else{
                        for(let j=0;j<3;j++)box(x*.78,y,15+j*4,49+j*10,41,4,steel,1);
                        box(s*119,0,33,15,125,18,steel,2);
                    }
                }
                if(rail){
                    box(0,y,10,86,29,10,iron,2);
                    box(0,y,42,87,32,10,trim,2);
                    box(0,y,26,10,26,28,iron,2);
                }else{
                    box(0,y,34,278,17,22,paint,3);
                    for(let j=-3;j<=3;j++)disk(j*22,y+9*d,34,5,2,graphite,Y);
                }
            }
            if(rail){
                box(0,0,26,51,114,24,iron,4);
                disk(0,0,40,39,12,steel);
                disk(0,0,48,28,8,bright,Z,13);fasteners(0,0,47,34,8);
            }else{
                for(const s of both)beam([s*70,-60,31],[-s*70,60,31],10,12,iron,2);
                disk(0,0,37,24,14,trim,Z,9);
                for(let j=-2;j<=2;j++)disk(72,9*j,32,21,7,steel,Y);
                disk(72,0,32,13,116,graphite,Y);
            }
        });
    }

    if(id==='DPPrecisionAssembler'||id==='DPCalibrationBench'){
        // The carrier is 166 wide. Both wear shoes travel exactly to its
        // edge before either operation starts and retract before indexing.
        const cal=id==='DPCalibrationBench';
        const index=t=>-306+306*settle(t,.01,.161)+312*settle(t,.838,.991);
        const grip=t=>pulse(t,.164,.208,.79,.835);
        remove=(l,a,z,r,h,H)=>a<-147&&h<=-147&&a>=-211&&Math.abs(l+r)===546&&z>=544&&H<=653;
        build=()=>{
            for(const s of both){
                for(const x of [-54,54]){
                    const y=-35+s*166;
                    box(x,y,555,30,89,36,iron,4);
                    disk(x,y,597,10,85,steel,Y);
                    disk(x,y+s*32,597,16,38,trim,Y);
                    box(x,y+s*28,579,35,30,28,iron,3);
                }
                // Underslung ball ways for the X bridge.
                box(134*s,0,887,34,88,17,steel,3);
                box(134*s,16,875,36,187,18,graphite,3);
                disk(134*s,16,864,10,181,bright,Y);
            }
            if(!cal){
                // Indexed component tape at the back of the nest. Return
                // rollers support the pocket strip above the rear vise.
                box(0,65,654,446,60,18,iron,4);
                box(0,65,664,422,48,2,copper);
                for(let j=-4;j<=4;j++){
                    const x=j*48;
                    for(const s of both)disk(x,65+s*20,665.3,2,1,graphite);
                    if(Math.abs(j)>1)chip(x,65,665);
                }
                for(const s of both){
                    box(205*s,65,611,29,48,78,paint,4);
                    disk(212*s,65,648,16,66,steel,Y);
                    disk(212*s,29,648,8,9,graphite,Y);
                    beam([223*s,65,652],[301*s,65,711],38,9,copper,1);
                }
            }else{
                // Insulated instrument umbilical bulkheads beside test head.
                for(const s of both){
                    box(s*174,2,867,38,62,59,trim,5);
                    disk(s*174,-32,870,13,11,iron,Y);
                    disk(s*174,-39,870,10,4,13,Y);
                    for(let i=-1;i<=1;i++)box(s*174+i*8,-30,849,4,3,8,steel,1);
                }
            }
        };
        for(const s of both)part(s<0?10:11,()=>{
            box(0,0,-4,156,29,53,iron,6);
            box(0,-18*s,-6,138,13,32,paint,2);
            for(const x of [-54,54]){
                box(x,-26*s,-6,30,8,25,steel,1);
                disk(x,11*s,-6,12,12,bright,Y);
                cap([x,0,23],Z,6);
            }
        },t=>pose(0,-26*s*grip(t)));
        function chip(x,y,z){
            box(x,y,z+6,32,31,11,graphite,2);
            for(const d of both)for(let j=-2;j<=2;j++)
                box(x+j*6,y+d*16,z+3,3,7,6,11,1);
            disk(x,y,z+12,13,6,steel);
            disk(x,y,z+18.5,10,7,trim);
            disk(x,y,z+22,7,1,bright);
        }
        part(4,()=>{
            box(0,0,10,212,166,25,iron,5);
            box(0,0,24,195,145,6,steel,2);
            for(const s of both)for(const d of both)cap([s*91,d*66,28],Z,4);
            if(cal){
                // Face-up movement with a graduated sector, two live studs
                // and a pair of isolated reference pads on the outer case.
                disk(0,0,34,66,15,graphite);
                disk(0,0,42,64,9,11,Z,57);
                disk(0,0,42,57,5,5);
                for(let i=-10;i<=10;i++)place([0,0,45],Z,i*.214,()=>{
                    box(0,48,0,i%5?1.55:3,i%5?6:13,1,graphite);
                });
                for(const s of both){
                    box(s*78,0,32,27,68,10,trim,2);
                    disk(s*78,0,44,12,15,5);
                    disk(s*78,0,55,8,10,11);
                    for(const d of both)cap([s*78,d*24,38],Z,4);
                }
            }else{
                box(0,0,28,176,131,4,trim,1);
                for(const x of [-48,0,48])for(const s of both){
                    for(let j=-2;j<=2;j++){
                        box(x+j*6,s*31,30.6,2,32,1,copper);
                        disk(x+j*6,s*48,31,2.3,2,11);
                    }
                    box(x,s*58,33,38,9,6,graphite,1);
                }
            }
        },t=>pose(index(t)));
        // Keyframes lie on the 96 sample grid so the suction cup meets
        // each package at both hand-offs, even between packed keys.
        function pick(t){
            const f=t*96,i=Math.min(2,Math.max(0,Math.floor((f-18)/19))),u=f-18-i*19;
            const x=(i-1)*48+(i<2?48*settle(u,16,19):0);
            const y=100*(1-settle(u,5,9)+ (i<2?settle(u,16,19):0));
            const tip=710-22.5*pulse(u,0,3,5,7)-83.5*pulse(u,9,12,14,16);
            // Clear the last placement before returning to the first pick.
            const home=settle(f,73,94);
            return {x:x-96*home,y:y+100*home,tip};
        }
        if(!cal){
            for(let i=0;i<3;i++)part(i+5,()=>chip(0,0,0),t=>{
                const u=t*96-18-i*19,{y,tip}=pick(t);
                if(u<5)return pose(0,100,31);
                if(u<=14)return pose(0,y,tip-22.5-634);
                return pose(index(t),0,-30);
            });
        }else{
            const sweep=t=>pulse(t,.29,.453,.485,.58)+.55*pulse(t,.59,.657,.675,.728);
            part(6,()=>{
                disk(0,0,0,8,7,iron);
                box(0,15,0,3,67,2,15,.6);
                disk(0,0,5,4,4,11);
            },t=>pose(index(t),0,-11,undefined,Z,2.14-4.28*sweep(t)));
            for(const s of both)part(s<0?5:7,()=>{
                disk(0,0,0,6,13,steel);disk(0,0,6,7,3,copper);
            },t=>pose(index(t)+s*30,0,6-4*pulse(t,.26,.29,.725,.76)));
        }
        part(8,()=>{
            for(const s of both){
                box(0,s*25,0,299,16,30,iron,3);
                box(134*s,0,8,35,66,31,steel,4);
                box(0,s*21,-39,159,16,69,cal?trim:paint,3);
                disk(0,s*21,-71,7,164,bright,X);
            }
            for(const s of both)box(s*73,0,-42,15,55,68,steel,3);
            plate([0,-29.4,-39],X,Z,91,22,43);
        },t=>cal?pose():pose(0,pick(t).y));
        part(9,()=>{
            if(cal){
                box(0,0,45,185,29,21,iron,5);
                box(0,0,55,139,32,15,trim,3);
                for(const s of both){
                    disk(78*s,0,30,15,42,5);
                    for(let i=0;i<3;i++)disk(s*78,0,16+i*8,18,4,steel);
                    disk(78*s,0,6,7,12,copper);
                    beam([s*73,0,55],[s*12,0,78],9,13,steel,2);
                }
            }else{
                turn(O,Z,[[0,0],[0,7],[3,10],[6,6],[14,6],[15,14],[23,14],[27,18],[54,18],[63,13],[63,0]],iron,24);
                disk(0,0,32,19,20,paint);
                disk(0,0,14,12,4,11);
                for(let j=0;j<3;j++)disk(0,0,46+5*j,19,2,bright);
            }
            disk(0,0,115,13,101,bright);
            disk(0,0,63,17,8,graphite);
        },t=>cal?pose(0,0,-53-62.5*pulse(t,.213,.26,.76,.785)-4*pulse(t,.26,.29,.725,.76))
                  :pose(pick(t).x,pick(t).y,pick(t).tip-763));
    }

    if(id==='DPEtchingLine'||id==='DPElectrolyticRecoveryCell'){
        const etch=id==='DPEtchingLine';
        // Keep the drain and service frame. Remove the original filled
        // tank surface, solid crossheads and legacy internal riser.
        remove=(l,a,z,r,h,H)=>(z===634.5&&r===306)||(z===677&&r===312)||
            (z===899&&H===963)||(z===953&&H===1011)||(z===443&&H===744&&l===-356);
        const dip=t=>etch?pulse(t,.04,.159,.302,.413)+pulse(t,.583,.685,.795,.88):pulse(t,.048,.204,.659,.842);
        const travel=t=>etch?-145+290*pulse(t,.421,.572,.89,1):0;
        const dz=t=>(etch?-159:-125)*dip(t);
        build=()=>{
            for(const s of both){
                box(0,s*140,686,648,46,16,steel,3);
                box(0,s*149,697,608,24,9,graphite,2);
                box(0,s*105,906,595,30,32,iron,4);
                disk(0,s*105,888,10,592,bright,X);
                if(etch){
                    box(155*s,0,644,294,249,19,s<0?11:21,2);
                    disk(s*155,113,710,10,250,copper,X);
                    for(let x=-3;x<=3;x++){
                        disk(s*155+32*x,100,710,6,21,steel,Y);
                        disk(s*155+32*x,89,710,4,3,graphite,Y);
                    }
                    for(const x of [50,258])box(x*s,119,698,19,26,36,trim,3);
                }else{
                    // Alternate fixed anodes and removable starter sheets.
                    box(0,s*62.5,644,603,125,19,21,2);
                    for(let j=-2;j<=2;j++){
                        const x=j*106;
                        box(x,83*s,590,81,11,174,iron,2);
                        box(x,s*112,676,19,69,12,copper,2);
                        box(x,s*145,710,16,13,63,copper,2);
                    }
                    box(0,s*145,746,522,22,18,copper,3);
                    for(const x of [-244,244]){
                        disk(x,s*145,719,11,36,5);
                        for(let j=0;j<3;j++)disk(x,s*145,708+j*10,15,4,5);
                        cap([x,145*s,758],Z);
                    }
                }
            }
            if(etch){
                box(0,0,567,16,253,231,steel,2);
                box(0,0,685,23,253,10,trim,2);
                pipe([[260,113,710],[290,113,710],[290,195,710],[290,195,485]],9,iron,16,12);
            }else{
                // Starter rack touches the negative return shoes at z672
                // while the separate anode supply stays dry on its standoffs.
                for(const s of both){
                    box(s*288,0,646,23,48,50,5,4);
                    box(s*275,0,669,46,32,6,copper,1);
                    box(s*296,62,665,9,114,8,copper,2);
                    box(s*296,116,673,9,9,22,copper,1);
                }
                pipe([[-260,-145,746],[-338,-145,746],[-338,-145,560],[-372,-145,560]],8,copper,12,12);
            }
        };
        // Separate hoist carriage and variable-length fall. A third track
        // carries the process rack with its workpieces.
        const span=etch?110:217;
        part(4,()=>{
            for(const s of both){
                box(0,s*105,0,etch?107:470,33,31,paint,5);
                box(s*span*.84,0,-11,28,229,26,iron,4);
                for(const d of both){
                    disk(s*span*.84,d*87,-8,17,12,steel,Y);
                    disk(s*span*.84,d*79,-8,8,6,11,Y);
                }
            }
            box(0,0,-13,2*span+30,49,23,trim,4);
            for(const s of both)disk(span*s,0,-25,13,18,steel);
        },t=>pose(travel(t)));
        part(5,()=>{
            for(const s of both)disk(span*s,9,-50,5,100,bright);
        },t=>pose(travel(t),0,94,[1,1,(18.5-dz(t))/100]));
        // The masked panels clear the divider before the rinse stroke.
        // Cathode starter sheets instead descend between fixed anodes.
        part(6,()=>{
            const w=etch?242:534;
            box(0,-9,64,w,30,22,etch?iron:copper,4);
            for(const s of both){
                disk(s*span,-9,68,13,15,steel);
                if(etch){
                    const x=s*57;
                    box(x,-9,0,105,8,104,trim,2);
                    for(const d of both){
                        box(x+d*34,-9,55,15,18,33,11,2);
                        disk(x+d*34,-21,55,5,8,steel,Y);
                        for(let j=-2;j<=2;j++){
                            const a=x+18*j,y=-9+d*4.6;
                            box(a,y,0,4,1.5,82-8*Math.abs(j),copper);
                            for(const u of both){
                                const z=u*(41-4*Math.abs(j));
                                disk(a,y,z,7,2,11,Y,3);
                            }
                        }
                        box(x,-9+d*5,0,52,3,37,graphite,1);
                        box(x,-9+d*7,0,39,3,25,steel,1);
                    }
                }else{
                    for(let j=-2;j<=2;j++){
                        const x=j*106;
                        box(x,s*34-9,0,94,6,119,steel,2);
                        box(x,s*37.5-9,-5,89,3,102,copper,1);
                        box(x,s*24-9,58,21,41,18,11,2);
                        for(const d of both)box(x+30*d,s*39-9,-6,5,2,92,11);
                    }
                }
            }
        },t=>pose(travel(t),0,dz(t)));
    }

    if(id==='Gantry'){
        // The lift cleats on all six stock variants are 229 x 112,
        // underside 74.4 above the pallet, with the motor at radius 79.
        // Load bottom is 198 below the jaw pivots. Use short inward toes
        // flanking the motor instead of swinging through the casting.
        build=()=>{
            for(const side of both){
                for(const d of both){
                    box(side*753,d*290,494,292,24,58,iron,5);
                    box(side*753,d*290,526,286,30,9,steel,2);
                    for(const x of [635,755,875]){
                        disk(x*side,d*263,495,21,43,graphite);
                        disk(x*side,d*263,518,11,9,steel);
                        cap([x*side,d*263,524],Z,6);
                        box(x*side,d*278,477,29,53,11,paint,2);
                    }
                }
            }
        };
        part(3,()=>{
            for(const s of both){
                // Four open bushes, concentric with the original carriage
                // pins at (+/-155,+/-177). Pins can pass under the yoke.
                box(0,121*s,-51,385,44,85,paint,8);
                box(0,121*s,-90,416,58,17,iron,3);
                box(0,145*s,-51,332,8,36,iron,2);
                plate([0,150*s,-51],[s<0?1:-1,0,0],Z,201,26,24);
                box(s*127,0,-45,44,217,75,iron,6);
                for(const d of both){
                    const x=155*d,y=177*s;
                    disk(x,y,-42,44,77,iron,Z,14);
                    disk(x,y,2,47,14,steel,Z,14);
                    disk(x,y,151,23,304,bright,Z,13.6);
                    for(const h of [22,283,305])disk(x,y,h,29,10,graphite,Z,13.6);
                    fasteners(x,y,10,36);
                    beam([x,120*s,-20],[x,177*s,44],16,19,paint,3);
                }
                disk(0,51*s,-123,11,430,bright,X);
                for(const x of [-213,213])box(x,s*51,-104,21,42,74,iron,4);
                box(203*s,0,-89,20,238,37,paint,4);
            }
            box(0,0,-65,119,188,54,trim,9);
            disk(0,0,-31,46,21,iron);
            for(const s of both)disk(0,51*s,-119,19,172,iron,X);
            disk(0,0,-152,21,119,steel);
        });
        for(const s of both)part(s<0?4:5,()=>{
            box(0,0,18,44,152,41,paint,6);
            for(const d of both){
                const y=35*d;
                disk(0,d*51,21,19,47,iron,X,11.3);
                box(0,y,-52,25,26,114,steel,4);
                box(0,y,-102,29,32,66,iron,4);
                box(-s*20,y,-133,67,32,20,paint,3);
                box(-s*38,y,-125,30,30,2.8,bright,.7);
                cap([0,y,-110],Y);
            }
        },(t,k,rows)=>{
            // Always derive both jaws from the untouched hoist frame. The
            // input jaw rows can already contain a previous refit pass.
            const hoist=rows.find(r=>r.part==='Drive_Gantry_3');
            const frame=hoist.keys[Math.round(t*hoist.keys.length)];
            return pose(frame[0]/32+s*(13-45*pulse(t,.067,.099,.482,.527)),0,frame[2]/32);
        });
    }
    if(id==='Wetassembly'){
        // Preserve the four forming recipes. Contact at -113.9 follows the
        // original deformation law, with a ribbed bed under three cylinders.
        build=()=>{
            for(const x of [-302,0,302]){
                disk(x,0,1112,103,19,iron,Z,70);
                disk(x,0,1099,87,8,11,Z,70);
                fasteners(x,0,1102,92,10);
            }
            for(const d of both)for(const s of both){
                const x=d*342,y=s*206;
                box(x,y,708,42,36,53,iron,5);
                disk(x,y,733,16,6,steel);
            }
        };
        part(4,()=>{
            box(0,0,-102.95,634,384,21.9,bright,4);
            box(0,0,-82,756,457,34,iron,5);
            box(0,0,-55,833,506,28,paint,6);
            box(0,0,10,852,487,33,paint,6);
            for(const x of [-302,0,302]){
                box(x,0,-18,147,461,74,iron,6);
                disk(x,0,19,109,18,iron);
                disk(x,0,30,93,6,steel);
                disk(x,0,152,65,244,bright);
                disk(x,0,35,72,4,graphite);
                fasteners(x,0,34,81,12);
            }
            for(const s of both){
                box(0,s*233,-24,790,17,56,iron,3);
                for(let j=-4;j<=4;j++){
                    box(j*91,s*245,-25,15,27,65,paint,2);
                    cap([j*91,s*246,-38],Y,7);
                }
                box(0,260*s,-20,208,11,52,paint,3);
                plate([0,s*266,-20],s<0?X:[-1,0,0],Z,177,35,24);
                for(const d of both){
                    const x=d*520,y=s*341;
                    beam([d*326,s*182,-28],[d*494,s*324,-28],95,97,paint,8);
                    disk(x,y,-24,92,126,iron,Z,65);
                    for(const h of [-82,34])disk(x,y,h,96,18,steel,Z,65);
                    disk(x,y,-24,94,34,trim,Z,89);
                }
            }
        });
    }
    if(id==='Cleanbench'){
        // Follow the tape's settling dwell with three individually sprung
        // pads at 86 pitch. The two heads use a half period per batch.
        const shoe=t=>109-163*settle(t,.13,.268)+108*settle(t,.446,.714)+55*settle(t,.85,.936);
        // Read vertical travel from the product sample so the vacuum pad
        // stays on the lens/IC for the entire 2.5 cm settling stroke.
        const down=(t,rows)=>{
            const batch=t<.55?17:15, frame=Math.round(t*221);
            const z=rows.find(r=>r.part==='Drive_Cleanbench_'+batch).keys[frame][2]/32;
            return (4.5-z)*(batch===17?pulse(t,.28,.298,.327,.355):pulse(t,.778,.794,.823,.852));
        };
    
        build=()=>{
            for(const s of both){
                box(209,s*169,512,372,22,18,iron,2);
                for(let i=0;i<=5;i++)disk(58+i*60,s*169,520,7,8,steel);
                box(209,s*181,516,378,7,21,trim,2);
            }
        };
        part(3,()=>{
            box(0,0,29,106,594,71,iron,8);
            for(const s of both){
                box(0,298*s,33,92,38,80,paint,6);
                disk(0,s*298,28,21,52,steel,Y);
                box(0,s*164,-6,95,73,20,steel,4);
                disk(0,s*152,-50,20,84,trim);
                disk(0,s*152,-97,23,18,iron);
                beam([0,145*s,-93],[0,s*88,-113],16,21,steel,3);
            }
            for(const y of [-86,0,86]){
                disk(0,y,-48,29,96,5);
                for(let j=0;j<4;j++)disk(0,y,-37-12*j,31,6,steel);
                disk(0,y,-100,22,24,iron,Z,9);
                disk(0,y,-114,16,9,11,Z,9);
            }
        },t=>pose(shoe(t)));
        part(5,()=>{
            for(const y of [-86,0,86])disk(0,y,12,14,3,13,Z,10);
        },(t,k,rows)=>pose(shoe(t),0,-down(t,rows)));
        part(13,()=>{
            box(0,0,0,24,234,11,steel,2);
            for(const y of [-86,0,86]){
                disk(0,y,18,8,35,bright);
                disk(0,y,-13,13,18,iron);
                disk(0,y,-23,10,8,steel);
                disk(0,y,-27.5,15,4,graphite,Z,5);
            }
        },(t,k,rows)=>pose(shoe(t),0,-down(t,rows)));
        for(let i=15;i<=18;i++){
            const glass=i%2===1;
            part(i,()=>{
                for(const y of [-86,0,86]){
                    if(glass){
                        disk(0,y,5,35,9,iron);
                        disk(0,y,11,32,9,steel,Z,25);
                        disk(0,y,13,24,12,21);
                        fasteners(0,y,16,29);
                    }else{
                        box(0,y,5.5,61,54,10,iron,3);
                        box(0,y,14,41,38,10,trim,2);
                        for(const s of both)for(let j=-2;j<=2;j++)box(s*30,y+9*j,6,11,4,8,11,1);
                    }
                }
            });
        }
    }

    if(id==='Filler'){
        // Tank, bottom valve and concentric return lance. The nozzle lands
        // on the neck, not on a cap. The two jaws have unequal strokes.
        build=()=>{
            disk(0,0,725,44,19,iron,Z,27);
            fasteners(0,0,715,36,8);
            for(const s of both){
                disk(0,173*s,580,28,15,steel,Y,15);
                for(const x of [-37,37])disk(x,175*s,580,11,24,iron,Y,7);
                for(const x of [-295,295]){
                    box(x,s*117,549,346,13,20,trim,4);
                    for(let j=-1;j<=1;j++){
                        disk(x+145*j,s*108,556,10,27,steel);
                        cap([x+145*j,s*108,571],Z);
                    }
                }
            }
        };
        part(2,()=>{
            disk(0,0,31,25,87,bright,Z,11);
            disk(0,0,-13,34,14,iron,Z,10);
            disk(0,0,-27,37,16,paint,Z,9);
            disk(0,0,-39,25,11,steel,Z,8);
            disk(0,0,-47,23,6,graphite,Z,11);
            disk(0,0,-50,18,3.25,5,Z,10);
            disk(0,0,-52,9,36,bright,Z,6);
            fasteners(0,0,-5,29,8);
            for(const s of both)disk(30*s,0,-25,5,17,11);
        });
        for(const s of both)part(s<0?3:4,()=>{
            const stop=s<0?34.125:31.625;
            box(0,0,-1,108,27,63,trim,5);
            disk(0,79*s,0,14,143,bright,Y);
            for(const d of both){
                disk(d*37,76*s,0,6,138,steel,Y);
                box(d*31,-s*(stop-13),-1,27,20,46,steel,3);
                box(d*31,-s*(stop-3),-1,25,6,39,graphite,1);
            }
        });
        part(5,()=>{
            box(0,0,36,104,108,74,steel,12);
            for(const z of [5,69])box(0,0,z,108,110,12,iron,5);
            box(0,0,74,94,92,12,trim,5);
            disk(0,0,81,31,11,iron,Z,13);
            disk(0,0,89,19,13,bright,Z,13);
            disk(0,0,95,23,4,11,Z,12);
            disk(0,0,79,12,1,0);
            for(const s of both){
                box(s*36,0,87,10,59,9,steel,2);
                for(const d of both)box(s*36,24*d,81,10,10,14,steel,2);
                box(52*s,0,37,3,73,43,trim,1);
            }
            plate([0,-54.4,36],X,Z,35,24,43);
        });
    }
    if(id==='OilMill'){
        // Replace the broad cutter and intersecting coolant with a face
        // mill carrying tangential indexable inserts. Bottom = z635. The
        // two fan jets bracket the cutter, outside its swept radius.
        build=()=>{
            for(const s of both){
                box(0,s*205,571,1158,39,19,iron,3);
                box(0,s*205,581,1133,27,4,0);
                for(let j=-10;j<=10;j++)box(j*52,s*205,584,11,32,6,steel,1);
                for(const x of [-455,455])box(x,179*s,566,26,96,17,steel,2);
            }
        };
        part(3,()=>{
            disk(0,0,56,84,232,paint);
            disk(0,0,-64,90,25,iron,Z,39);
            disk(0,0,-85,62,23,steel,Z,39);
            disk(0,0,204,72,75,trim);
            for(let i=0;i<5;i++)disk(0,0,170+14*i,80,6,iron);
            disk(0,0,246,66,16,steel);
            disk(0,0,255,48,6,graphite);
            around(8,a=>place([0,0,260],Z,a,()=>box(30,0,0,32,7,4,steel,1)));
            for(const s of both){
                pipe([[42,68*s,-38],[72,109*s,-38],[72,109*s,-105],[64,87*s,-127]],7,11,13,16);
                disk(72,s*109,-86,10,13,steel);
                rod([66,s*92,-122],[64,s*87,-127],9,iron,16);
            }
        });
        part(4,()=>{
            disk(0,0,26,38,73,bright);
            disk(0,0,-9,48,17,iron);
            disk(0,0,-25,64,23,steel);
            disk(0,0,-36,42,6,graphite);
            around(10,a=>place(O,Z,a,()=>{
                box(57,0,-35,21,16,17,iron,2,.24);
                box(60,6,-43,16,8,11,11,1,.24);
                cap([58,0,-13],Z,3.5);
            }));
        });
        for(const s of both)part(s<0?5:6,()=>{
            for(const j of [-1,0,1])rod([64,0,0],[58+4*j,-36*s,-44.5],2,21,8);
        });
        part(7,()=>{
            box(0,0,22,860,185,46,iron,5);
            box(0,0,44,856,161,10,steel,3);
            for(const s of both){
                for(let i=-1;i<=1;i++)box(i*285,87*s,48,284,11,11,bright,2);
                for(let j=-5;j<=5;j++)disk(j*74,87*s,53,3,2,graphite);
            }
        });
    }
    if(id==='Imprinter'){
        // Each collimator projects onto its own substrate lane. Mask
        // tracks reveal interlocking bus fingers as the lens passes.
        build=()=>{
            for(const s of both)for(const x of [-335,335]){
                box(x,157*s,655,73,44,25,iron,5);
                disk(x,157*s,661,13,48,steel,Y);
                cap([x,181*s,661],Y);
            }
        };
        part(6,()=>{
            box(0,0,23,194,455,71,iron,9);
            box(0,0,-15,209,463,30,paint,4);
            for(const s of both)for(const d of both){
                const x=s*84,y=d*203;
                disk(x,y,138,15,190,bright);
                disk(x,y,58,23,14,steel);
                disk(x,y,-36,20,12,iron);
            }
            plate([0,-228,23],X,Z,133,39,43);
            for(const y of [-114,0,114]){
                disk(0,y,-49,50,47,steel);
                disk(0,y,-93,42,50,trim);
                for(const h of [-75,-89,-103])disk(0,y,h,47,6,iron);
                disk(0,y,-123,38,22,steel);
                box(0,y,-143,61,94,28,iron,6);
                box(0,y,-163,39,90,22,steel,3);
                box(0,y,-176,21,87,11,graphite,2);
                box(0,y,-183,10,84,4,13,1);
                for(const s of both){
                    disk(55*s,y,-80,6,113,bright);
                    box(43*s,y,-134,33,20,11,iron,2);
                    disk(s*55,y,-34,9,14,11);
                }
            }
        });
        part(7,()=>{
            for(const y of [-114,0,114]){
                box(0,y,18,3,81,34,13);
                box(0,y,1,6,82,2,13);
            }
        },(t,k,rows)=>{
            if(!k[7])return k;
            const head=rows.find(r=>r.part==='Drive_Imprinter_6').keys[Math.round(t*480)];
            // Keep the original shutter fade across X. Follow the actual
            // optical gap through focus adjustments during exposure.
            return pose(k[0]/32,0,0,[k[7]/4096,1,(100+head[2]/32)/35]);
        });
        for(let i=8;i<=13;i++)part(i,()=>{
            for(const y of [-114,0,114]){
                box(27,y,1,49,64,2,trim,2);
                box(26,y,2.5,22,35,2,graphite);
                box(26,y,3.9,14,24,1,21);
                for(const d of both){
                    for(let j=-2;j<=2;j++)box(26+d*18.5,y+6*j,2.6,15,2,1.8,copper);
                    box(27,y+d*28,2.5,54,3,2,11);
                    for(const x of [7,45])disk(x,y+21*d,2.5,3,2,copper);
                }
            }
        });
    }
    return {
        body(m){
            if(remove){api.shells(m,remove);Object.assign(m,api.compact(m));}
            if(!build)throw Error('No assembly-line process for '+id);
            M.merge(m,M.extract(build));
        },
        drives(){
            return Object.fromEntries(Object.entries(tools).map(([name,draw])=>[name,M.extract(draw)]));
        },
        tracks(rows){
            for(const [part,sample] of Object.entries(motion)){
                const {keys}=rows.find(r=>r.part===part);
                keys.forEach((k,i)=>{
                    const t=id==='Gantry'?i/keys.length:id==='Cleanbench'&&keys.length===442?(i%221)/221:i/(keys.length-1);
                    const a=sample(t,k,rows);
                    for(let j=0;j<10;j++)k[j]=a[j];
                });
            }
        }
    };
};

