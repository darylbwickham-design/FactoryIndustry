'use strict';

// Process tools in the original Works coordinate frames. Distances are cm.
// Only the die, moving stock and its dedicated process hardware are re-keyed.
// The two logistics tracks, part origins, job masks and services stay native.
module.exports=function(api,plan){
    const {M}=api,{id}=plan;
    const {O,X,Y,Z,T,PI,cos,sin,cyl,rod,turn,beam,box,place,plate,around,ring,pipe}=M;
    const both=[-1,1],graphite=1,iron=2,steel=3,bright=4,paint=6,trim=8,copper=10,heat=14;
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
    const hidden=()=>pose(0,0,0,[0,0,0]);
    function cap(p,a,r=5){cyl(p,r,5,steel,a,6)}
    function floorRoll(x,y,z,r,length){
        cyl([x,y,z],r,length,steel,Y,24,0,1.6);
        for(const s of both)cyl([x,y+s*length/2,z],r*.53,17,graphite,Y,16);
    }

    if(id==='DPForgingHammer'){
        // Both dies and the hot upsetting blank use one contact curve. A
        // volume-preserving radial spread replaces the mismatched XY squash.
        const blows=[.25,.45,.65];
        const height=t=>98-blows.reduce((h,b)=>h+settle(t,b-.028,b)*61/3,0);
        const lift=t=>244*(1-blows.reduce((h,b)=>h+pulse(t,b-.085,b-.028,b+.021,b+.102),0));
        // Return to the incoming billet height only once the flattened
        // stock is moving clear of the die. Keep the piston locked to it.
        const face=t=>height(t)+lift(t)+61*settle(t,.802,.982);
        build=()=>{
            // Feed and discharge lands finish flush with the fixed bolster.
            box(0,0,580,342,428,10,steel,3);
            for(const s of both){
                box(0,s*183,552,312,67,47,iron,6);
                for(const x of [-128,128]){
                    box(x,s*173,587,20,78,17,graphite,3);
                    for(const y of [151,195])cap([x,s*y,596],Z);
                }
                for(const z of [612,1234]){
                    cyl([s*225,0,z],36,47,graphite,Z,36,19.4,3);
                    cyl([s*225,0,z],38,12,paint,Z,36,20,2);
                }
                for(const a of both){
                    const x=s*296,y=a*172;
                    box(x,y,621,75,80,100,paint,7);
                    beam([x,y,1268],[x-s*70,y,1184],41,38,paint,4);
                }
            }
            turn(O,Z,[[1120,44],[1120,62],[1128,71],[1156,71],[1160,63],
                [1246,63],[1252,88],[1279,88],[1279,44],[1120,44]],iron,48);
            cyl([0,0,1139],74,13,paint,Z,48,59,2);
            around(10,a=>cap([77*cos(a),77*sin(a),1251],Z,6));
        };
        part(4,()=>{
            turn(O,Z,[[0,0],[0,113],[4,119],[21,119],[29,127],[43,127],[43,0]],steel,56);
            box(0,0,65,342,235,62,iron,9);
            box(0,0,92,312,217,21,paint,4);
            cyl([0,0,105],73,29,graphite,Z,44,0,4);
            around(8,a=>cap([59*cos(a),59*sin(a),120],Z));
            for(const s of both){
                box(s*175,0,72,59,47,48,iron,5);
                cyl([s*225,0,74],36,88,iron,Z,36,20.5,4);
                for(const z of [39,109])cyl([s*225,0,z],37,12,trim,Z,36,20,2);
                box(0,s*117,67,225,9,34,graphite,2);
                plate([0,s*122,67],[-s,0,0],Z,172,19,24);
            }
        },t=>pose(0,0,face(t)));
        part(5,()=>{
            turn(O,Z,[[0,0],[0,50],[2,56],[12,58],[24,58],[34,56],[36,50],[36,0]],heat,48);
            for(const z of [3.2,31.3])cyl([0,0,z],57.45,1.1,18,Z,44,54,.25);
        },t=>{
            if(t<.02||t>.99)return hidden();
            const h=height(t),r=Math.sqrt(98/h);
            return pose(0,129*(settle(t,.79,.985)+settle(t,.022,.15)-1),0,[r,r,h/36]);
        });
        part(6,()=>cyl([0,0,-150],41,300,bright,Z,44),t=>pose(0,0,0,[1,1,(1307-585-face(t)-117)/300]));
        blows.forEach((b,i)=>part(7+i,()=>{
            around(11,(a,k)=>place(O,Z,a+.17*i,()=>box(93+i*13+k%3*3,0,0,8,4,3,k%3?18:heat,.7,.7*k)));
        },t=>{
            const f=(t-b)/.092;
            if(f<0||f>1)return hidden();
            const r=1+.42*f;
            return pose(0,0,-9+24*sin(f*PI),[r,r,1]);
        }));
    }

    if(id==='DPWheelLathe'){
        // Remove the long stand-off pipe and the conveyor rollers that ran
        // straight through the wheel rim. The existing lead screw is at Y -297.
        remove=(l,y,z,r,v,h)=>z>765&&l< -330&&r>40&&v>250 ||
            z===520&&h===562&&y===-180&&v===180;
        build=()=>{
            for(const s of both){
                box(0,s*175,514,545,34,43,graphite,5);
                box(0,s*171,540,518,26,16,bright,3);
            }
            // Recessed pan below the flange and a pair of apron ways.
            box(5,0,491,438,319,22,iron,7);
            for(let i=-4;i<=4;i++)box(i*42,0,504,12,301,5,graphite,1);
            for(const y of [-241,-189]){
                box(-12,y,555,389,24,18,graphite,3);
                box(-12,y,568,396,20,9,bright,1.6);
            }
            box(324,0,766,107,235,31,iron,5);
            cyl([-212,0,689],76,22,iron,X,44,39,3);
            cyl([265,0,689],53,31,paint,X,40,35,3);
        };
        // Put both profile breaks on whole samples. Interpolating between
        // those keys then follows the straight taper between the two lands.
        const x=t=>-41+20*settle(96*t,20,32)+14*settle(96*t,32,42)
            +44*settle(96*t,42,66)-78*settle(96*t,80,94);
        const radius=t=>147-12*Math.max(0,Math.min(1,(x(t)+21)/14));
        const y=t=>-164+(164-radius(t))*pulse(t,.095,.2,.695,.81);
        part(4,()=>{
            turn(O,X,[[-212,0],[-212,37],[-197,37],[-197,117],[-185,131],[-124,131],
                [-115,122],[-115,58],[-89,58],[-89,0]],iron,56);
            for(const xx of [-182,-126])cyl([xx,0,0],133,8,steel,X,52,120,1);
            around(6,t=>place(O,X,t,()=>{
                box(-93,89,0,53,51,32,steel,4);
                box(-73,76,0,31,34,24,graphite,3);
                cap([-65,102,0],X,6);
            }));
            turn(O,X,[[-91,0],[-91,58],[-56,58],[-56,137],[-50,147],[-24,147,4],
                [-10,135,4],[41,135,4],[46,130],[46,110],[31,103],[23,96],[23,55],
                [32,49],[77,44,4],[81,40],[81,0]],steel,72);
            around(10,t=>cyl([24,76*cos(t),76*sin(t)],10,5,graphite,X,16,0,1));
        },t=>pose(0,0,0,[1,1,1],X,T*8*settle(t,.085,.86)));
        part(5,()=>{
            turn(O,X,[[-131,0],[-131,10],[-108,25],[-81,25],[-70,33],[102,33],[102,0]],bright,36);
            cyl([-85,0,0],29,17,iron,X,32,0,3);
        },t=>pose(-55*pulse(t,.01,.081,.87,.99)));
        part(6,()=>{
            // A translating saddle, insert and copper coolant lance. The
            // discharge tip travels with the cutting edge, clear of the OD.
            box(0,13,-103,91,46,27,iron,5);
            box(0,12,-83,81,44,14,steel,3);
            box(0,11,-39,62,42,80,paint,7);
            cyl([0,5,10],27,14,graphite,Z,28,0,3);
            box(0,36,0,17,72,16,steel,2);
            box(0,74,0,9,9,10,steel,1);
            box(0,81,0,6,10,6,11,1);
            for(const s of both)cap([s*19,0,15],Z);
            pipe([[23,0,6],[23,0,62],[6,43,62],[2,62,32]],5,copper,2,14);
            rod([2,60,35],[1,68,23],6,bright,16);
            cyl([23,0,16],8,11,steel,Z,8);
        },t=>pose(x(t),y(t)+133,0));
        part(7,()=>{
            const curl=Array.from({length:42},(_,i)=>[5*sin(.48*i),-8-i*.19+5*cos(.48*i),-4-i*1.41]);
            M.sweep(curl,1.27,bright,8);
        },t=>t<.21||t>.695?hidden():pose(x(t)+19,y(t)+133,-3,[1,1,.77+.22*sin(53*t)]));
    }

    if(id==='DPTunnelKiln'){
        // Remove the aggregate hopper, its through-roof braces, dead pipe
        // and five square roof slabs. Retain the burner bank and chimney.
        remove=(l,y,z,r,v,h)=>l< -300&&r< -150&&h>780&&z<900&&v<=174&&y>=-174 ||
            (z===755.5&&h===906.5)||(z===898.5&&h===925.5)||
            (y>180&&v<230&&z>880&&r<130);
        function vault(x,width,inner,outer,c){
            // Individual tapered voussoirs with a shallow elliptical intrados.
            const P=(u,r,t)=>[x+u*width/2,r*sin(t),752+.69*r*cos(t)];
            for(let i=-6;i<=6;i++){
                const a=(i-.5)*PI/13+.002,b=(i+.5)*PI/13-.002;
                const mid=(a+b)/2;
                for(const s of both){
                    M.face([P(s,inner,a),P(s,inner,b),P(s,outer,b),P(s,outer,a)],c,[s,0,0]);
                    const r=s>0?outer:inner,t=s>0?b:a;
                    M.face([P(-1,r,a),P(-1,r,b),P(1,r,b),P(1,r,a)],s<0?18:c,
                        M.unit([0,s*sin(mid),s*cos(mid)/.69]));
                    M.face([P(-1,inner,t),P(-1,outer,t),P(1,outer,t),P(1,inner,t)],18,
                        M.unit([0,s*cos(t),-s*sin(t)/.69]));
                }
            }
        }
        build=()=>{
            for(let j=-2;j<=2;j++){
                const x=j*144;
                vault(x,142,179,226,j===0?18:iron);
                vault(x,22,226,241,steel);
                for(const s of both){
                    box(x,s*218,749,142,66,25,graphite,4);
                    box(x,s*231,778,27,25,76,paint,3);
                    box(x,s*176,715,129,7,28,Math.abs(j)===2?10:heat,2);
                }
            }
            // The flue saddle seats the existing stack on the curved vault.
            box(236,116,889,127,128,39,iron,8);
            cyl([236,116,914],70,19,steel,Z,36,47,3);
            for(const x of [-479,-540,479])floorRoll(x,0,550,21,348);
            for(const s of both){
                box(-481,s*179,516,167,28,82,iron,4);
                box(460,s*179,516,82,28,82,iron,4);
                box(-374,s*185,761,47,44,415,graphite,6);
                box(-389,s*163,763,14,11,394,bright,2);
                cyl([-374,s*182,937],36,61,steel,Y,32,0,3);
                box(-374,s*185,590,65,56,63,paint,5);
                box(0,s*164,582,894,14,39,iron,3);
            }
            // Fixed arch infill behind the lift door stops above the ware.
            box(-343,0,792,20,347,110,18,4);
            box(-343,0,856,20,222,37,18,3);
            box(-344,0,747,23,345,21,steel,3);
            cyl([-374,0,937],16,346,steel,Y,24);
            box(-373,0,968,59,414,36,paint,5);
            plate([-403,0,967],[0,-1,0],Z,219,20,24);
        };
        part(4,()=>{
            box(0,0,0,26,314,168,iron,5);
            for(const y of [-105,0,105])box(-14,y,0,13,93,125,18,3);
            for(const z of [-75,75])box(-16,0,z,20,316,17,steel,2);
            for(const s of both)box(0,s*148,0,34,17,163,paint,3);
            plate([-27,0,0],[0,-1,0],Z,90,36,43);
        },t=>pose(-52,0,-88+159*pulse(t,0,.09,.39,.49)));
        // Firebrick setters ride on the existing roller crowns at 571 cm.
        part(5,()=>{
            box(0,0,-27,145,297,20,graphite,4);
            box(0,0,-9,151,303,16,18,2);
            for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
                const x=46*i,y=91*j;
                for(let k=0;k<3;k++){
                    box(x,y,12+k*25,41,83,24,19,2);
                    for(const s of both)box(x+21,y+s*20,12+k*25,1.5,22,10,17,.6);
                }
            }
        },t=>pose(-107+915*settle(t,.1,.96),0,0));
    }

    if(id==='DPClinkerCooler'){
        // Use the revised two impeller positions and gate, including the
        // calibrated 3344/4096 width. The cooler is a forced-draught air bed.
        remove=(l,y,z,r,v,h)=>l===-481&&h===952||l===-416&&h===879;
        function grain(x,y,z,r,j,c){
            // Fractured nodules, three offset cross-sections. Their oxidised
            // rind leaves small fissures showing the incandescent core.
            const n=6+j%3;
            const loop=(scale,h,shift)=>Array.from({length:n},(_,k)=>{
                const a=T*k/n+.72*j,f=r*scale*(.91+.085*sin(17*k+3*j));
                return [x+f*cos(a)+shift*r,y+1.12*f*sin(a),z+h*r];
            });
            const rings=[loop(.69,0,0),loop(1,.48,.06),loop(.81,1.07,-.02),loop(.49,1.31,.05)];
            M.face(rings[0],18,[0,0,-1]);M.face(rings.at(-1),c,Z);
            for(let k=0;k<n;k++)for(let b=0;b<3;b++){
                const l=(k+1)%n,a=rings[b],d=rings[b+1];
                const A=a[k],B=a[l],C=d[l],D=d[k];
                const tile=(k+j)%5===0&&b===1?heat:b===0?18:c;
                M.face([A,B,C],tile);M.face([A,C,D],tile);
            }
        }
        build=()=>{
            turn([-322,0,749],Z,[[0,42],[0,52],[19,52],[108,124],[135,141],
                [152,141],[152,130],[132,129,steel],[108,112,iron],[22,42,iron],[0,42,graphite]],paint,40);
            for(const z of [774,886])cyl([-322,0,z],z===774?61:145,12,iron,Z,44,z===774?52:138,2);
            cyl([-322,0,858],111,10,18,Z,40);
            for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
                if(i*i+j*j<=5)grain(-322+i*37,j*38,863,14+2*cos(j+6*i),i*5+j+14,17);
            }
            for(const s of both){
                box(-362,s*73,738,264,18,25,steel,4);
                beam([-322,s*151,761],[-322,s*72,738],17,19,graphite,2);
                beam([-322,s*152,861],[-322,s*130,882],20,23,iron,2);
                for(let j=-3;j<=3;j++){
                    box(j*118,s*208,651,80,9,35,graphite,2);
                    for(let i=-2;i<=2;i++)box(j*118+14*i,s*214,651,5,5,28,steel,1);
                }
            }
            // A hot inlet beneath the open slats gives way to the dark air
            // plenum downstream; no material scaling on individual nodules.
            box(0,0,489,882,288,33,graphite,5);
            for(let i=0;i<13;i++)box(-396+66*i,0,510,60,212,10,i<4?heat:i<7?10:iron,2);
        };
        part(7,()=>{
            for(const s of both)box(0,s*142,-27,154,20,24,graphite,3);
            for(let i=-4;i<=4;i++)box(i*17,0,-30,13,266,18,steel,2);
            let n=0;
            for(let i=-2;i<=2;i++)for(let j=-4;j<=4;j++){
                const r=12.3+1.9*sin(51*i+9*j);
                grain(i*30+2*cos(j*8),j*29+2*sin(i+j),-21,r,n++,i+j>2?17:i<0?10:18);
            }
            for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
                grain(41*i+8,40*j-8,-8,13+2*sin(i+j),n++,i<0?10:17);
            }
        });
    }

    if(id==='DPContinuousCaster'){
        // Horizontal withdrawal. Retain the original spray manifold, level
        // indicator, pinch journals and deck. Strip the old ingot ejector,
        // closed pot and conflicting rolls. The shear works at X=128.
        remove=(l,y,z,r,v,h)=>(
            (z>=548&&l>=-138&&r<=218&&y>=-83&&v<=83&&h<=655)||
            (z>=439&&l>=-373&&r<=-51&&y>=-125&&v<=196&&h>=780)||
            (z>=711&&r<30&&r>0&&l>=-213&&v<=37)||
            (l===192.5&&h===606)||(z===520&&h===562&&v===108)
        );
        const pitch=130;
        const draw=t=>pitch*settle(t,.28,.92);
        build=()=>{
            // Refractory-lined holding furnace feeds a short covered launder.
            turn([-234,0,0],Z,[[478,0],[478,97],[492,110],[731,110],[745,116],
                [800,116],[811,107],[811,91],[792,86,18],[792,0,heat]],iron,48);
            for(const z of [512,750,797])cyl([-234,0,z],121,16,paint,Z,48,107,3);
            for(const s of both)box(-226,s*110,487,180,41,74,graphite,6);
            box(-221,-114,594,53,32,221,iron,5);
            box(-119,0,779,274,74,37,iron,7);
            for(const s of both)box(-117,s*34,792,277,14,15,paint,3);
            cyl([-12,0,757],28,24,18,Z,36,12,2);
            cyl([-12,0,746],30,9,steel,Z,36,13,1);
            // Open mould at the top, unobstructed rectangular die at the exit.
            box(-26,0,577,163,177,70,graphite,7);
            for(const s of both){
                box(-26,s*66,654,163,35,91,copper,4);
                box(-26,s*83,641,154,9,21,steel,2);
                for(let i=0;i<5;i++)cap([-90+32*i,s*89,641],Y);
                box(128,s*67,660,32,26,213,iron,4);
                cyl([128,s*67,707],8,102,bright,Z,18);
                box(204,s*69,574,390,29,57,iron,4);
                box(371,s*64,638,108,22,69,graphite,4);
            }
            box(-98,0,654,16,125,90,copper,3);
            box(38,0,681,32,108,35,copper,3);
            box(-34,0,668,103,96,12,heat,3);
            for(const x of [76,111,149,192,235,283,330,376])floorRoll(x,0,594,19,114);
            box(128,0,763,55,164,39,paint,6);
            cyl([128,0,767],20,66,graphite,Z,24,10,2);
            box(371,0,680,108,151,29,paint,4);
            for(let i=0;i<5;i++)box(332+i*19,0,697,9,112,10,iron,1.5);
            // Mould bolsters sit on the two original rails at Z=552.
            for(const s of both)box(-29,s*95,553,155,61,23,iron,4);
        };
        part(4,()=>{
            turn(O,Z,[[-11,0],[-11,18],[-7,13],[4,9],[54,11],[68,12],[68,0]],heat,24);
            around(9,(a,i)=>rod([8*cos(a),8*sin(a),-10],[21*cos(a),21*sin(a),i%4*3-6],2.2,heat,8));
        },t=>pose(0,0,0,[.95+.05*sin(t*T*5),.97+.03*cos(t*T*7),1]));
        // No normalised scaling of a textured bar. The trailing end starts
        // inside the copper die. One cut length takes its place every cycle.
        part(5,()=>{
            box(32,0,49,214,85,48,10,2);
            for(let i=0;i<5;i++)box(28*i-54,0,49,6,86,46,18,1);
        },t=>pose(draw(t)));
        part(6,()=>{
            box(0,0,0,2,105,57,bright,.45);
            box(0,0,40,28,107,26,iron,3);
            cyl([0,0,74],9,45,steel,Z,20);
            plate([14.5,0,40],Y,Z,82,12,32);
        },t=>pose(140,0,114-60*pulse(t,.02,.12,.16,.265)));
        part(7,()=>box(64,0,49,128,85,48,18,2),t=>pose(141+draw(t)));
        part(8,null,t=>pose(0,0,0,[1,1,1],Y,-draw(t)/32));
    }

    if(id==='DPFibreGrader'){
        // Three different comb pitches and a reciprocating spiked feed drum
        // replace the stone bin. Long fibres stay in the coarsest lane.
        remove=(l,y,z,r,v,h)=>l< -300&&r< -150&&h>780&&y>=-174&&v<=174||
            (z===529&&h===571&&v===210)||
            (z>=474&&h<=636&&Math.abs(l+r)===514&&Math.abs(y+v)===336)||
            (l>230&&h<=618&&h>=573&&Math.abs(y)<152&&Math.abs(v)<152);
        const shake=t=>sin(T*9*t);
        build=()=>{
            for(const s of both){
                box(-322,s*163,653,62,29,191,iron,5);
                cyl([-322,s*160,747],32,40,paint,Y,32,12,3);
                box(-322,s*164,724,81,33,31,graphite,4);
                beam([-411,s*163,560],[-322,s*163,708],19,28,steel,2);
                beam([-448,s*137,843],[-354,s*137,771],24,37,paint,3);
                for(const x of [-249,231]){
                    const top=624-x*.078;
                    cyl([x,s*129,(top+501)/2],14,top-501,graphite,Z,24);
                    for(let k=0;k<4;k++)cyl([x,s*129,527+k*16],20,8,steel,Z,20,10,1);
                }
            }
            beam([-443,0,826],[-376,0,772],252,12,iron,2);
            for(let i=-8;i<=8;i++)beam([-443,14*i,841],[-374,14*i,785],6,8,19,1);
            for(const y of [-101,0,101]){
                beam([299,y,592],[437,y,561],85,10,iron,2);
                for(const s of both)beam([299,y+42*s,612],[437,y+42*s,580],7,44,steel,1.5);
                box(393,y,517,57,67,85,iron,4);
            }
        };
        part(4,()=>{
            cyl(O,36,270,trim,Y,40,0,3);
            cyl(O,11,365,steel,Y,20);
            for(let i=-8;i<=8;i++){
                cyl([0,i*15,0],40,6,steel,Y,28,35,1);
                around(10,a=>place([0,i*15,0],Y,a+i*.15,()=>box(43,0,0,12,5,7,11,1)));
            }
        },t=>pose(0,0,0,[1,1,1],Y,-T*3*t));
        part(5,()=>{
            for(const y of [-101,0,101]){
                const pitch=y===0?17:y<0?12:25;
                for(let x=-338;x<304;x+=pitch)box(x,y,-x*.078-6,pitch*.61,87,12,steel,1);
                for(const s of both)beam([-348,y+s*44,30],[301,y+s*44,-21],7,31,iron,2);
            }
            for(const x of [-324,-248,0,232,295])box(x,0,-x*.078-19,21,292,15,paint,3);
        },t=>pose(7*shake(t),0,3*shake(t)));
        for(let i=0;i<3;i++)part(6+i,()=>{
            // Undulating, tapered strands, increasingly long and loosely
            // carded across the width. Deterministic fibre lay per fraction.
            for(let j=0;j<22-i*3;j++){
                const len=23+i*19+7*sin(17*j),yy=(j%8-3.5)*7,xx=(Math.floor(j/8)-1)*(23-i*7);
                const path=Array.from({length:6},(_,k)=>{
                    const x=xx+len*(k/5-.5);
                    return [x,yy+3*sin(k*.9+j),3+6*Math.floor(j/8)+1.4*sin(k+j)-x*.078];
                });
                M.sweep(path,1.95+i*.36,j%4?19:17,6);
            }
        },t=>{
            const f=settle(t,.04+.06*i,.8+.07*i);
            if(f<=0||f>=1)return hidden();
            const x=-291+681*f;
            const drop=settle(x,299,328);
            const z=(647-x*.078+3.55*shake(t)+4*Math.abs(sin(T*9*t)))*(1-drop)+(599-(x-302)*.224)*drop;
            return pose(x+302,0,z-705);
        });
    }
    return {
        body(m){
            if(remove){api.shells(m,remove);Object.assign(m,api.compact(m));}
            if(!build)throw Error('No hot-line process for '+id);
            M.merge(m,M.extract(build));
        },
        drives(){
            return Object.fromEntries(Object.entries(tools).map(([name,draw])=>[name,M.extract(draw)]));
        },
        tracks(rows){
            for(const [part,sample] of Object.entries(motion)){
                const {keys}=rows.find(r=>r.part===part);
                keys.forEach((k,i)=>{
                    const a=sample(i/(keys.length-1));
                    for(let j=0;j<10;j++)k[j]=a[j];
                });
            }
        }
    };
};

