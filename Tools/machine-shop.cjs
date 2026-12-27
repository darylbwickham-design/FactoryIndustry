'use strict';

// Toolbench / Machining Center. All dimensions in the original Works frame (cm).
// X is across the pallet lane; the work feeds from Y +246 to -246. The diagonal
// ram frame puts a clear sight line through the bed from either bank of belts.
module.exports=function(api){
    const {M}=api;
    const {X,Y,Z,O,PI,add,sub,mul,dot,cross,unit,box,cyl,turn,rod,face,plate,place,around,beam}=M;
    const pair=[-1,1];
    const iron=1,cast=2,steel=3,chrome=4,paint=6,trim=8;
    const yaw=Math.atan2(-4,3);

    // Closed pattern casting with a drafted edge. Draw a section in X,Z, then
    // sweep it in Y. The radius at each tangent is a setback on both edges.
    // Caps use planar UVs and concave triangulation so the arch stays open.
    function mould(outline,y,width,c,lip){
        const section=[];
        for(let i=0;i<outline.length;i++){
            const [x,z,r=0]=outline[i],p=[x,0,z];
            const side=j=>{
                const [u,v]=outline[(i+j+outline.length)%outline.length];
                return unit([u-x,0,v-z]);
            };
            const a=side(-1),b=side(1);
            const bend=dot(a,b);
            // Keep the draft inside the tightest quadratic fillet.
            lip=Math.min(lip,.85*r*(1-bend)/Math.sqrt(2+2*bend));
            const n=r>31?8:r>8?5:r?3:0;
            for(let k=0;k<=n;k++){
                const t=k/(n||1);
                const at=add(p,add(mul(a,r*(1-t)**2),mul(b,r*t*t)));
                const tangent=unit(sub(mul(b,t),mul(a,1-t)));
                section.push({at,tangent});
            }
        }
        const N=section.length;
        const area=(a,b,d)=>cross(sub(b,a),sub(d,a))[1];
        const signed=section.reduce((s,v,i)=>s+area(O,v.at,section[(i+1)%N].at),0);
        const dir=Math.sign(signed);
        const edge=(p,q)=>mul(cross(unit(sub(q,p)),Y),dir);
        const rim=section.map(({at,tangent},i)=>{
            const n=section[(i+1)%N].at,p=section[(i+N-1)%N].at;
            const before=edge(p,at),after=edge(at,n);
            const normal=mul(cross(tangent,Y),dir);
            const blend=dot(before,after)>.86;
            const inset=mul(add(before,after),-lip/(1+dot(before,after)));
            return {at,top:add(at,inset),a:blend?normal:before,b:blend?normal:after};
        });
        const ends=rim.map(e=>e.top),half=width/2;
        const move=(p,h)=>add(p,[0,y+h,0]);
        const range=j=>[Math.min(...ends.map(v=>v[j])),Math.max(...ends.map(v=>v[j]))];
        const [l,r]=range(0),[b,h]=range(2);
        const uv=v=>[(v[0]-l)/(r-l),(h-v[2])/(h-b)];
        for(let i=0;i<N;i++){
            const p=rim[i],q=rim[(i+1)%N],d=half-lip;
            face([move(p.at,-d),move(q.at,-d),move(q.at,d),move(p.at,d)],c,[p.b,q.a,q.a,p.b]);
            if(lip)for(const s of pair){
                const A=unit(add(p.b,mul(Y,s))),B=unit(add(q.a,mul(Y,s)));
                face([move(p.at,s*d),move(q.at,s*d),move(q.top,s*half),move(p.top,s*half)],c,[A,B,B,A]);
            }
        }
        const turn=(a,b,d)=>dir*area(a,b,d);
        const caps=[];
        while(ends.length>2){
            let best=-1,quality=-1;
            for(let i=0;i<ends.length;i++){
                const a=ends.at(i-1),b=ends[i],d=ends[(i+1)%ends.length],area2=turn(a,b,d);
                if(area2<1e-6)continue;
                const score=area2/(dot(sub(a,d),sub(a,d))+dot(sub(a,b),sub(a,b))+dot(sub(d,b),sub(d,b)));
                if(score<=quality)continue;
                if(ends.some(p=>p!==a&&p!==b&&p!==d&&turn(a,b,p)>=-1e-6&&turn(b,d,p)>=-1e-6&&turn(d,a,p)>=-1e-6))continue;
                best=i;quality=score;
            }
            if(best<0)throw Error('Toolbench casting contour crosses itself '+JSON.stringify(outline));
            const tri=[ends.at(best-1),ends[best],ends[(best+1)%ends.length]];
            caps.push(tri);
            ends.splice(best,1);
        }
        // Improve long diagonal fans across the flat caps. Only swap internal
        // edges of convex pairs, and only if the worse triangle improves.
        const quality=([a,b,c])=>{
            const ab=sub(a,b),bc=sub(b,c),ca=sub(c,a);
            return turn(a,b,c)/(dot(ab,ab)+dot(bc,bc)+dot(ca,ca));
        };
        const ids=new Map(rim.map((p,i)=>[p.top,i]));
        for(let pass=0;pass<16;pass++){
            const edges=new Map();
            let changes=0;
            for(const [i,f] of caps.entries()){
                for(let j=0;j<3;j++){
                    const a=f[j],b=f[(j+1)%3],p=f[(j+2)%3];
                    const key=ids.get(b)*N+ids.get(a),other=edges.get(key);
                    edges.set(ids.get(a)*N+ids.get(b),{f,i,p});
                    if(!other||caps[other.i]!==other.f)continue;
                    const q=other.p,left=[p,a,q],right=[q,b,p];
                    if(Math.min(quality(left),quality(right))<=Math.min(quality(f),quality(other.f))+1e-7)continue;
                    caps[other.i]=left;caps[i]=right;
                    changes++;
                    break;
                }
            }
            if(!changes)break;
        }
        for(const tri of caps)for(const s of pair)face(tri.map(v=>move(v,s*half)),c,mul(Y,s),tri.map(uv));
    }
    function bolt(p,axis,r=5){
        cyl(p,r,5,steel,axis,6);
    }
    function studs(x,y,z,r,n){
        around(n,t=>bolt([x+Math.cos(t)*r,y,z+Math.sin(t)*r],Y),PI/n);
    }
    function foundation(){
        // A lower sump and the open transfer race are carried by two continuous
        // rails. Enclose the old isolated dial stand in the discharge end.
        mould([[-430,35,14],[446,35,14],[446,251,21],[349,330,28],[-358,330,25],[-430,268,23]],0,291,iron,9);
        box(0,0,320,766,360,40,cast,8);
        place(O,Z,-PI/2,()=>{for(const s of pair){
            box(0,419*s,190,246,82,198,cast,14);
            box(0,459*s,188,208,10,151,iron,4);
            for(let i=-2;i<=2;i++)box(0,467*s,190+i*24,163,10,9,steel,2);
        }});
    }
    function base(){
        place(O,Z,PI/2,foundation);
        // Shoulder castings wrap the fixed five throat shells. Each bank has
        // one continuous header with a dark joint and its own bearing seats.
        for(const s of pair){
            const end=s<0?535:334;
            place(O,Z,s<0?PI/2:-PI/2,()=>{
                const roof=[[-end,291,8],[end,291,8],[end,321,10],[end-42,357,12],
                    [end-125,357,10],[end-148,344,8],[148-end,344,8],[125-end,357,10],
                    [42-end,357,12],[-end,321,10]];
                mould(roof,274,208,cast,5);
                mould([[-end+3,292,6],[end-3,292,6],[end-3,311,6],[end-40,337,7],
                    [40-end,337,7],[3-end,311,6]],376,18,paint,3);
                box(0,389,308,2*end-84,11,14,iron,3);
                for(const u of s<0?[-400,0,400]:[-200,200]){
                    box(u,382,318,227,19,39,iron,6);
                    plate([u,392,319],mul(X,-1),Z,113,12,24);
                    for(const t of pair){
                        bolt([u+t*93,392,318],Y);
                        // Return flange runs back over the mouth into the bed.
                        place([u+t*123,0,0],Z,PI/2,()=>mould([[166,325,6],[372,325,5],[372,346,6],[275,346,8],[222,371,9],[166,371,6]],
                            0,18,steel,3));
                    }
                }
            });
            // The port shoes stand outside the belt aperture, on the original grid feet.
            for(const t of pair){
                const q=t*(end+15);
                place([0,q,0],Z,s<0?PI:0,()=>{
                    mould([[126,9,7],[373,9,6],[373,44,6],[348,53,7],[297,258,24],[304,313,7],
                        [182,313,10],[198,226,18],[197,100,19],[126,69,10]],0,38,iron,5);
                    mould([[212,66,8],[308,66,7],[279,242,13],[221,259,10]],s*t*19,13,cast,3);
                    // Fitted keeper and two jack screws on the removable shoe.
                    mould([[225,77,6],[293,77,7],[265,228,8],[233,237,7]],s*t*26,9,paint,2);
                    for(const z of [96,206])bolt([248,s*t*31,z],Y,7);
                    box(250,0,15,267,68,21,cast,5);
                    for(const a of [146,356])bolt([a,0,27],Z,8);
                });
            }
        }
    }

    function bed(){
        // Leave the swarf return below the gear cutter and both chip tracks.
        box(0,0,348,309,747,37,iron,9);
        for(const s of pair){
            box(s*91,0,358,46,723,39,cast,5);
            for(const t of pair){
                box(s*72,t*205,371,54,237,13,steel,3);
                box(s*74,t*205,378,51,231,3,chrome,1);
            }
            for(let i=-4;i<=4;i++)bolt([s*103,76*i,379],Z,4);
            // Tapered covers over the two vertical pallet return pockets.
            place([0,325*s,0],Z,s<0?PI:0,()=>{
                mould([[-143,311,7],[143,311,7],[143,349,8],[108,389,11],
                    [76,389,6],[76,349,6],[-76,349,6],[-76,389,6],[-108,389,11],[-143,349,8]],34,85,paint,4);
                box(0,58,368,143,20,53,iron,4);
                plate([0,69,371],mul(X,-1),Z,117,14,32);
            });
        }
        cyl([0,0,378],54,25,cast,Z,48,0,3);
        cyl([0,0,389],51,5,chrome,Z,48,0,1);
        // Two cross slides, complete piston guides and the common index shaft.
        for(const s of pair){
            box(s*144,0,355,158,158,36,cast,7);
            for(const a of pair){
                const y=a*47;
                box(s*124,y,374,139,24,10,chrome,2);
                cyl([s*165,y,404],19,46,iron,X,24,10.4,3);
                cyl([s*148,y,404],16,10,steel,X,24,10.2,1.5);
                box(s*166,y,380,45,32,24,iron,3);
            }
        }
        // Outboard bearing behind the wheel on the original +X trunnion.
        cyl([207,0,398],54,49,iron,X,48,13,5);
        cyl([226,0,398],52,12,steel,X,48,13,2);
        box(206,0,362,42,111,39,cast,6);
        cyl([-213,0,399],49,63,iron,X,48,0,5);
        cyl([-241,0,399],45,19,trim,X,48,0,4);
        cyl([-251,0,399],25,7,steel,X,32,0,1);
        cyl([-256,0,399],19,7,iron,X,28,0,1);
        cyl([-261,0,399],11,7,steel,X,8,0,1);
        around(6,t=>bolt([-251,35*Math.cos(t),399+35*Math.sin(t)],X,4));
        box(-200,0,361,74,91,40,cast,7);
        for(const s of pair){
            // Converging guards above feed reducers; a clean way into each
            // aperture, clear of trim on both the stock and five-port builds.
            for(const y of (s<0?[-400,0,400]:[-200,200])){
                if(!y)continue;
                const f=y<0?-1:1;
                const target=y-56*f;
                for(const t of pair){
                    const a=[s*274,y+32*t,351],b=[s*120,target+32*t,369];
                    beam(a,b,11,16,steel,3);
                }
                beam([s*277,y,345],[s*114,target,361],65,17,iron,3);
            }
        }
    }
    function portal(){
        // One foundry pattern. Wide splayed feet straddle the roller bed,
        // generous radii at both throats, a much heavier crown at the feed end.
        mould([[-305,349,9],[-155,349,8],[-155,385,9],[-170,419,12],
            [-154,524,38],[-100,586,33],[139,586,40],[225,511,30],
            [316,415,22],[316,349,8],[419,349,9],[419,390,12],
            [328,493,37],[259,610,35],[251,692,30],[198,737,28],
            [41,755,34],[-194,755,41],[-274,682,40],[-274,471,42],[-305,397,16]],0,108,paint,9);
        for(const s of pair){
            // Ribbed cheek plates follow the taper of their own leg.
            mould([[-270,394,9],[-188,394,9],[-197,439,15],[-178,552,23],[-131,611,17],
                [-213,668,21],[-252,634,17],[-252,469,33]],s*54,14,iron,3);
            mould([[-252,413,7],[-209,413,7],[-217,448,9],[-201,533,18],
                [-231,565,10],[-235,471,14]],s*61,9,cast,2);
            mould([[326,393,9],[396,393,8],[309,486,25],[244,591,21],[231,669,16],
                [150,655,17],[167,590,11],[245,513,17]],s*54,14,iron,3);
            mould([[336,412,7],[362,412,6],[296,477,17],[235,571,12],[221,549,8]],s*61,9,cast,2);
            for(const [x,z] of [[-211,428],[-236,428],[-219,560],[342,428],[275,493],[204,596]])bolt([x,s*67,z],Y);
            // Split gear chest across the crown, with a bored shaft cap.
            mould([[-247,627,23],[-165,600,24],[116,604,20],[215,653,23],
                [174,713,27],[-151,737,25],[-213,720,21]],s*56,20,iron,4);
            mould([[-228,645,16],[-142,619,19],[112,620,13],[191,659,13],
                [164,697,16],[-151,720,18],[-206,707,12]],s*65,16,cast,4);
            cyl([-155,s*77,664],78,36,iron,Y,48,0,6);
            cyl([-155,s*96,664],69,18,steel,Y,48,0,4);
            cyl([-155,s*104,664],52,17,trim,Y,48,0,5);
            studs(-155,s*106,664,60,10);
            cyl([-155,s*116,664],29,14,iron,Y,36,0,3);
            cyl([-155,s*124,664],18,9,steel,Y,8,0,2);
            // The raised ribs terminate at the bearing land.
            for(let i=0;i<3;i++)beam([-96,s*75,642+i*25],[79,s*75,642+i*20],7,7,steel,1.5);
            if(s<0)plate([125,-73.5,660],X,Z,58,32,46);
            for(const [x,z] of [[-231,643],[-202,704],[156,684],[169,657]])bolt([x,s*76,z],Y);
        }
        for(const [x,w] of [[-230,150],[369,113]]){
            box(x,0,353,w,112,36,iron,6);
            box(x,0,372,w-10,110,15,steel,3);
            for(const s of pair)for(const t of pair)bolt([x+t*(w*.5-21),s*47,382],Z,7);
        }
        // Oil reservoir, lifting lugs, keeper bolts, inspection hatch.
        mould([[-187,752,6],[121,730,6],[109,763,9],[21,779,12],[-164,779,12]],0,92,iron,4);
        for(const x of [-143,-90,77]){
            cyl([x,0,779],20,24,cast,Y,28,10,2);
            box(x,0,769,46,38,12,steel,2);
        }
        for(const s of pair){
            // Captive work lamps point into the cut.
            place([s*99,0,584],Y,s*.32,()=>{
                box(0,0,0,37,87,20,iron,4);
                box(0,0,-10,26,74,7,12,2);
            });
        }
    }

    function head(){
        // Bored stationary guide. Even at full extension the ram has over
        // 15 cm of engagement above the gland. The lower lip clears the winder.
        turn(O,Z,[[524,32],[524,53],[528,58],[542,58],[550,72],[565,72],
            [580,87],[667,87],[682,76],[694,76],[702,64],[702,32],[524,32,iron]],paint,56);
        cyl([0,0,526],56,14,iron,Z,48,31,3);
        cyl([0,0,519],45,8,steel,Z,48,30,1.8);
        // Floating feed bush for the off-axis keyway and turning tools.
        box(0,-52,521,29,34,15,iron,3);
        box(0,-52,513,19,24,4,steel,1);
        for(const z of [565,674])cyl([0,0,z],89,13,iron,Z,56,67,3);
        // Motor bell and segmented heat sink, tucked into the gear chest.
        turn(O,Z,[[695,0],[695,63],[710,72],[771,72],[790,61],[796,49],[796,0]],iron,48);
        for(let i=0;i<4;i++)cyl([0,0,717+i*14],76,7,cast,Z,48,66,1);
        cyl([0,0,778],73,19,paint,Z,48,0,4);
        cyl([0,0,795],56,23,steel,Z,48,0,5);
        cyl([0,0,808],42,15,iron,Z,40,0,3);
        around(8,t=>bolt([48*Math.cos(t),48*Math.sin(t),807],Z,4));
        place(O,Z,yaw,()=>{
            // Casting on the operator side contains the quill travel indicator.
            mould([[-56,597,12],[56,597,12],[56,672,15],[34,704,10],
                [-34,704,10],[-56,672,15]],79,33,iron,5);
            plate([0,96,640],mul(X,-1),Z,80,44,46);
            for(const s of pair){
                cyl([s*65,52,587],15,117,cast,Z,24,0,2);
                cyl([s*65,52,532],12,30,steel,Z,20,0,2);
                rod([s*65,52,525],[s*51,39,474],6,10,16);
                rod([s*53,41,482],[s*48,37,464],7,steel,16);
            }
        });
    }
    function ram(){
        // Lower tenon also locates the separate four-up heading platen.
        turn(O,Z,[[-14,0],[-14,6],[-11,8],[3,8],[6,12],[9,12],[14,16],
            [24,16],[28,20],[34,20],[36,25],[42,27],[115,27],[115,0]],chrome,36);
        cyl([0,0,19],18,14,iron,Z,12,0,2);
        cyl([0,0,37],27,9,steel,Z,32,0,2);
        for(let i=0;i<3;i++)cyl([0,0,48+5*i],27.5,2,iron,Z,32);
        around(6,t=>place(O,Z,t,()=>box(23,0,36,7,5,10,iron,1)));
    }
    function jaw(s){
        // Clamp the rim of the indexing bearing below the work, leaving a
        // 103 cm clear passage at closure and a 163 cm transfer opening.
        place(O,Z,s<0?PI:0,()=>{
            mould([[-34,-26,3],[18,-26,4],[18,9,5],[-3,27,4],[-29,27,4],[-34,19,3]],0,114,cast,3);
            box(-35,0,-6,3,96,14,chrome,.7);
            box(-30,0,4,10,89,6,iron,1);
            for(const y of [-47,47]){
                cyl([39,y,-1],10,45,chrome,X,20,0,1);
                cyl([19,y,-1],14,8,iron,X,20,0,1);
                box(-10,y,-23,46,19,6,steel,1);
            }
            // Staggered rolls on interleaving fingers. They follow the
            // existing cross-slide travel without ever meeting on centre.
            for(const t of pair){
                box(-34,t*189,-15,12,273,20,cast,3);
                box(-34,t*194,-5,11,254,4,steel,1);
                for(let i=0;i<6;i++){
                    const y=t*(92+i*40+(s>0?20:0));
                    cyl([-65,y,-11.5],9.45,52,steel,X,16,0,.9);
                    cyl([-34,y,-11.5],4.7,15,iron,X,10);
                }
            }
            box(-15,0,26,27,103,9,paint,2);
            for(const d of pair)bolt([-15,d*38,31],Z,4);
        });
    }
    function cutter(turning){
        // Keep both job-specific cuts and their distinct offsets. Long tangs
        // stay in the feed bush even at the bottom of the gear slot.
        const y=turning?-5:-45;
        cyl([0,y,74],6,110,chrome,Z,20,0,1);
        cyl([0,y,39],10,23,cast,Z,24,0,2);
        cyl([0,y,42],10.5,5,paint,Z,24,0,1);
        if(turning){
            box(0,-6,15,11,12,35,steel,2);
            mould([[-6,-2,1],[6,-2,1],[4,5,1],[-4,5,1]],2,11,11,.45);
        }else{
            box(0,-45,16,12,11,32,steel,1);
            box(0,-44,3,14,12,6,11,1);
        }
    }
    function indexWheel(){
        // Keyed spoked intermittent drive, coaxial with the feed shaft.
        cyl([21,0,0],12.5,115,chrome,X,28,0,2);
        cyl([52,0,0],51,28,steel,X,48,44,2);
        cyl([57,0,0],52,12,paint,X,48,46,2);
        cyl([53,0,0],22,40,cast,X,32,0,3);
        around(5,t=>place(O,X,t,()=>{
            beam([52,13,0],[52,46,6],11,15,cast,2);
            bolt([67,49,0],X,3);
        }));
        cyl([78,0,0],14,13,steel,X,8,0,2);
        box(67,0,48,5,12,11,7,1);
    }
    return {
        body(m){
            // Keep complete original socket, lamp, gauge, power and base
            // shells, including their UV1 data. Remove the old C-frame and
            // upper port lids before uniting the two banks with the new bed.
            api.shells(m,(x,y,z,X1,Y1,Z1)=>{
                if(y>=-540&&Y1<=-480&&x>=-280&&X1<=-211&&Z1>335)return false;
                if(y>475&&x>=-70&&X1<=70)return false;
                if(Y1< -425&&x>=55&&X1<=300)return false;
                return Z1>337||z>=298||z>=289&&Z1>=302;
            });
            Object.assign(m,api.compact(m));
            M.merge(m,M.extract(()=>{
                base();bed();
                place([-55,0,0],Z,yaw,portal);
                head();
            }));
        },
        tracks(rows){
            // At the last station the slotting bit used to jump 14 cm.
            // Bring it home after the last cutting stroke. On coil jobs the
            // four collar pieces rise clear of the completed wind together,
            // then re-seat over the empty arbor as the next blank enters.
            const ramp=u=>{u=Math.max(0,Math.min(1,u));return u*u*u*(10+u*(6*u-15))};
            for(const n of [31,35,36,38,39]){
                const {keys}=rows.find(r=>r.part.endsWith('_'+n));
                keys.forEach((k,i)=>{
                    const t=i/(keys.length-1);
                    if(n===31&&t>=.87)k[2]=Math.round(704+448*ramp((t-.87)/.088));
                    if(n!==31&&t<=.107)k[2]=Math.round(1904-659*ramp((t-.008)/.095));
                });
            }
        },
        drives(){
            return {
                SM_Drive_Toolbench_2:M.extract(()=>jaw(-1)),
                SM_Drive_Toolbench_3:M.extract(()=>jaw(1)),
                SM_Drive_Toolbench_4:M.extract(ram),
                SM_Drive_Toolbench_5:M.extract(indexWheel),
                SM_Drive_Toolbench_24:M.extract(()=>cutter(false)),
                SM_Drive_Toolbench_31:M.extract(()=>cutter(true))
            };
        }
    };
};

