'use strict';
// Hot metal, batch and quench. Coordinates are cm in the existing Works pivots.
// A machine owns only its visible process, never its recipe or connector data.
module.exports=function(api,{id}){
 const {M}=api;
 const {X,Y,Z,O,T,add,sub,mul,spin,unit,cross,box,beam,rod,turn,cyl,ring,around,place,pipe}=M;
 const {sin,cos,sqrt,round,PI}=Math,pair=[-1,1],one=[1,1,1];
 const moving={},keys={},cuts=[],fixed=[];
 const addPart=(n,fn,track)=>{moving['SM_Drive_'+id+'_'+n]=M.extract(fn);if(track)keys[n]=track};
 const step=(t,a,b)=>{let v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v)};
 const hold=(t,a,b,c,d)=>step(t,a,b)-step(t,c,d);
 const key=(p=O,a=0,s=one,axis=Y)=>[...p.map(v=>round(v*32)),...axis.map(v=>round(v*sin(a/2)*32767)),round(cos(a/2)*32767),...s.map(v=>round(4096*v)),0];
 const hide=()=>key(O,0,O);
 const lug=(p,axis,r,h,c=3)=>cyl(p,r,h,c,axis,24,0,Math.min(3,h*.19));
 function studs(p,axis,r,n,s=4){
  around(n,a=>cyl(add(p,spin([r,0,0],axis,a)),s,s,4,axis,6));
 }
 // Refractory channel with a recessed bed and separate structural cheeks.
 function chute(a,b,w,h,metal=false){
  const lateral=unit(cross(Z,sub(b,a)));
  beam(a,b,w+16,13,1,2);
  beam(add(a,[0,0,7]),add(b,[0,0,7]),w,6,18,1);
  for(const s of pair){
   let d=add(mul(lateral,s*(w*.5+1)),[0,0,h*.5+2]);
   beam(add(a,d),add(b,d),10,h,3,2);
  }
  if(metal)beam(add(a,[0,0,11]),add(b,[0,0,11]),w-10,4,14,1);
 }
 function stream(h,r){
  turn(O,Z,[[-h,0],[-h,.88*r],[-h*.92,.71*r],[-h*.2,.92*r],[-h*.05,r],[1,1.08*r],[1,0]],14,16);
  for(let i=0;i<3;i++)rod(spin([r*.89,0,-h*.11],Z,i*2),spin([r*.68,0,-h*.9],Z,i*2+.08),r*.085,11,6);
 }
 function skip(n,x,y,lo,hi,glass=false){
  const rise=hi-lo,mid=rise*.5,tip=t=>1.13*hold(t,.281,.344,.392,.46);
  const lift=t=>rise*(hold(t,.038,.285,.469,.794)-.5);
  const travel=t=>[0,0,lift(t)];
  // Cut back the old solid roof shelf and the projecting edge of the galleries.
  cuts.push((a,b,c,d,e,f)=>Math.abs(d-a-219)<.1&&e===91&&c>hi);
  fixed.push(()=>{
   for(const s of pair){
    lug([x,y+87*s,hi+67],Y,22,28,1);
    beam([x+83,y+s*58,hi-155],[x+135,y+s*58,hi-40],12,13,2,1);
    beam([x+5,y+s*84,hi-168],[x+83,y+s*58,hi-155],13,15,2,1);
    beam([x-13,y+s*84,lo-34],[x-13,y+s*84,lo+5],34,38,6,4);
   }
   chute([x+79,y,hi-115],[x+190,y,hi-151],108,57);
   box(x+172,y,hi-155,62,155,101,1,8);
   box(x+167,y,hi-107,60,143,17,6,3);
   // An enclosed feed throat from the foundation, with a loading lip behind the skip.
   box(x-21,y+141,lo+14,101,80,149,2,7);
   chute([x-21,y+119,lo+91],[x-21,y+70,lo+68],76,19);
   for(const i of [-1,0,1])box(x-21+24*i,y+140,lo+90,18,54,6,1,1);
  });
  addPart(n,()=>{
   box(-8,0,0,112,116,12,1,2);
   box(-58,0,30,11,112,62,3,2);
   for(const s of pair){
    box(-7,s*56,30,111,9,69,6,4);
    beam([-55,s*61,50],[44,s*61,5],8,6,2,1);
    lug([0,s*66,0],Y,16,11);
    cyl([0,s*69,0],8,8,4,Y,6);
    box(-7,s*56,62,115,12,5,4,1);
   }
   box(43,0,9,10,106,9,3,2);
  },t=>key(travel(t),tip(t)));
  addPart(n+1,()=>{
   for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const k=i*4+j;
    place([-39+i*21,23*j-35,17+3*sin(k)],Y,.31*sin(k),()=>cyl(O,12,21+6*cos(k),glass?5:k%3?16:18,Z,6,0,3));
   }
   for(let i=-1;i<=1;i++)lug([-14,24*i,39],Z,13,19,glass?3:2);
  },t=>{
   if(t>.422&&t<.928)return hide();
   const f=t>.9?0:step(t,.303,.408),load=step(t,.928,1);
   const off=spin([67*f,0,0],Y,tip(t));
   return key(add(travel(t),add(off,[65*f*f,0,-79*f*f+(t>.9?55*(1-load):0)])),tip(t),t>.9?[load,load,load]:one);
  });
 }
 const steel=id==='DPSteelConverter',cu=id==='DPCopperConverter',bf=id==='DPBlastFurnace',matte=id==='DPMatteSmelter';
 if(bf||matte||steel||cu){
  const converter=steel||cu,x=steel||bf?-51:cu?-41:-81,r=steel?194:cu?170:bf?223:187;
  const tx=bf?59:x+r+82,y=matte?-450:bf?-367:-173,dy=y+173;
  const back=cu?120:0,down=matte?15:0;
  const dx=tx-(x+r+82),tap=bf?626:685,original=x+r+82;
  const source=bf?[14,-199,663]:[38,-143,757];
  const bathR=steel?174:150,lip=.865,angle=lip+.047;
  const gutter=[x+bathR+63,0,721],nose=[tx,y,tap+12];
  cuts.push((a,b,c,d,e,f)=>{
   if(c>=688&&f<771&&a>=x+22&&d<=original+35&&b>=-209&&e<=-60)return true;
   if(converter&&b>62&&a<x&&d>=174&&c>=614&&c<680&&e>=292)return true;
   return a>=original-118&&d<=original+206&&b>=-260&&e<=-86&&c>=428&&f<=576&&[428,468,503,547].includes(c);
  });
  if(converter){
   // The lining is spherical about the trunnions. A horizontal, independently
   // translated free surface stays inscribed throughout tipping, including dwell.
   const L=bathR*sin(lip),B=bathR*cos(lip),finish=cu?10:3;
   addPart(4,()=>{
    const profile=[[-r-13,0],[-r-13,r*.39],[-r+5,r*.62,1],[-r*.68,r*.87,finish],[-r*.33,r*.985,finish],[-31,r,2],[32,r,2],[r*.39,r*.96,finish],[L-19,B+38,finish],[L-10,B+33,1],[L,B+32,4],[L,B,18]];
    for(let i=1;i<=19;i++){let a=lip-(lip+PI/2)*i/19;profile.push([bathR*sin(a),i===19?0:bathR*cos(a),i<4?18:16])}
    turn(O,Z,profile,2,56);
    for(let s of pair){
     cyl([0,0,31*s],r+5,13,1,Z,56,r-5,2);
     lug([0,s*(r+7),0],Y,39,32,4);
     lug([0,s*(r+137),0],Y,39,13,2);
     box(0,s*(r+145),18,9,5,32,7,1);
    }
    around(cu?12:16,a=>place(O,Z,a,()=>{
     beam([r-4,0,-39],[r*.815,0,-r*.72],12,13,cu?2:3,2);
     box(r,0,0,9,11,46,3,2);
     cyl([B+22,0,L+2],4,6,2,Z,6);
    }));
    // Short ceramic tongue leads outboard of the retaining band at full tilt.
    for(let s of pair)box(B+16,16*s,L+7,38,7,21,18,1);
    box(B+16,0,L+3,39,30,7,18,1);
   },t=>key(O,angle*hold(t,.414,.54,.763,.93)));
   addPart(8,()=>{
    turn(O,Z,[[-4,0],[-4,bathR-3],[-1,bathR],[0,bathR-2],[0,0]],14,56);
    for(let j=0;j<9;j++){
     const a=j*2.4;
     box(95*cos(a),95*sin(a),.4,22+11*sin(j),5,1,j%2?29:11,.3,a+1.3);
    }
   },t=>{
    const h=5-15*step(t,.542,.749)+15*step(t,.93,1),s=sqrt(1-(h/bathR)**2);
    return key([x-tx,173,272.8+h],0,[s,s,1]);
   });
   const len=steel?1030:230;
   addPart(5,()=>{
    turn(O,Z,[[-len,0],[-len,15],[-len+7,19,10],[-len+41,19,10],[-len+44,16],[-74,16,4],[-65,29,1],[-7,29,3],[0,23,6],[0,0]],2,32);
    for(let j=1;j<=(steel?5:1);j++)lug([0,0,-74-j*151],Z,20,9,2);
    around(6,a=>cyl([10*cos(a),10*sin(a),-len],3,3,0,Z,8));
   },t=>key([0,0,-184*hold(t,.02,.159,.285,.399)]));
   fixed.push(()=>{
    // Keep the lance inside a guide even at the bottom of its stroke.
    const top=steel?2045:1245;
    cyl([x,0,top-99],40,199,1,Z,36,32,3);
    for(let j=0;j<3;j++)cyl([x,0,top-13-j*88],46,13,j===1?6:3,Z,36,34,2);
    pipe([[x,293,596],[87,293,596],[174,293,620]],21,2);
    chute(gutter,nose,43,28);
    lug(gutter,Z,35,15,2);
    cyl(add(gutter,[0,0,15]),34,24,18,Z,36,28);
    for(const s of pair)beam([x+r+51,s*29,476],add(gutter,[0,s*29,-4]),18,19,2,2);
   });
  }else{
   skip(4,-417,-31,505,bf?2495:1551);
   fixed.push(()=>{
    const spout=source;
    chute(spout,nose,46,31);
    for(let j=0;j<3;j++){
     const p=add(spout,mul(sub(nose,spout),.25+.24*j));
     beam(add(p,[0,0,-6]),add(p,[0,0,-17]),70,23,j===1?6:2,2);
    }
    if(matte)chute([30,-86,738],[144,-141,679],65,28,true);
   });
  }
  // Die base, slide gate, insulated pour spout, outfeed rollers and roll-in hood.
  fixed.push(()=>{
   box(tx,y,463,197,157,86,1,8);
   box(tx,y,496,174,135,21,3,4);
   for(const s of pair){
    box(tx,y+51*s,530,150,19,54,3,3);
    box(tx+68*s,y,530,12,85,54,2,2);
    for(let i=-1;i<=1;i++)cyl([tx+53*i,y+51*s,557],5,6,1,Z,6);
    box(tx+174-back*.5,y+55*s,547,208-back,13,42,1,3);
    beam([tx-50,y+s*64,474],[tx-50,y+s*50,tap+4],14,15,2,2);
    beam([tx-50,y+s*50,tap+1],[tx,y+s*18,tap+9],10,13,3,1);
    box(tx+232-back,y+62*s,510-down,36,32,198,2,3);
    box(tx+277-back,y+54*s,600-down,154,16,92,6,4);
    box(tx+299-back,y+52*s,498,111,15,168,2,4);
   }
   for(let i=0;i<(cu?4:6);i++){
    let u=tx+92+30*i;
    lug([u,y,561],Y,14,94,4);
    lug([u,y,561],Y,7,126,2);
   }
   box(tx+277-back,y,639-down,154,119,matte?11:21,6,4);
   box(tx+350-back,y,601-down,16,91,62,0,2);
   turn([tx,y,tap],Z,[[0,10],[0,19],[8,26,18],[12,32,2],[22,32,6],[27,25,4],[27,15,18],[0,10]],2,32);
  });
  const fill=t=>step(t,.551,.737),rise=t=>68*step(t,.803,.881);
  addPart(6,()=>{
   stream(tap-508,11);
   if(converter){
    const a=[x-tx+bathR+23,173,81],b=sub(add(gutter,[0,0,11]),[tx,y,685]);
    rod([x-tx+bathR-6,173,91],a,10,14,16);
    rod(a,b,11,14,16);
    beam(b,[0,0,23],22,5,14,2);
    lug(b,Z,26,6,14);
   }else{
    
    beam(sub(add(source,[0,0,12]),[tx,y,tap]),[0,0,24],27,5,14,1);
   }
  },t=>t<.543||t>.755?hide():key([dx,dy,tap-685]));
  const billet=c=>box(0,0,20,119,80,40,c,4);
  // The converter uses its fourth work channel for the level bath. Use
  // the fill channel as a follower under the solid skin after freeze-off.
  if(converter)addPart(7,()=>{
   box(0,0,-2,117,79,4,14,1);
   box(0,0,-8,118,79,8,1,2);
   lug([0,0,-47],Z,21,74,4);
  },t=>{
   if(t<.549||t>.995)return hide();
   const h=t<.803?40*fill(t):rise(t)-68*step(t,.959,.995)-.4;
   return key([dx,dy,h]);
  });
  else addPart(7,()=>billet(14),t=>t<.549||t>=.803?hide():key([dx,dy,0],0,[1,1,.035+.965*fill(t)]));
  if(!converter)addPart(8,()=>{
   box(0,0,-4,121,81,8,2,1);lug([0,0,-43],Z,21,80,4);
  },t=>key([dx,dy,rise(t)-68*step(t,.959,1)]));
  addPart(9,()=>{billet(cu||matte?10:4);for(const s of pair)box(0,s*40,19,85,1,6,3,.3)},
   t=>t<.803||t>=.998?hide():key([dx+(275-back)*step(t,.883,.995),dy,rise(t)]));
 }

 if(id==='Melttower'){
  const x=-203,y=-446;
  const height=t=>4+64*hold(t,.59,.815,.861,.995);
  fixed.push(()=>{
   // Hot-face ferrule, keeper dogs and the two return bends actually reach the tap.
   for(let s of pair){
    beam([x+s*57,-295,935],[x+s*47,-439,870],12,18,3,2);
    box(x+s*53,-439,860,15,27,44,2,3);
    pipe([[x+s*70,y,583],[x+s*104,y,583],[x+s*104,-314,583]],7,10);
    for(const z of [566,590])lug([x+104*s,y,z],Z,12,9,1);
   }
   cyl([x,y,817],31,17,18,Z,32,19,2);
   cyl([x,y,831],36,12,3,Z,32,20,2);
   cyl([x,y,618],88,9,18,Z,48,72,2);
   around(10,a=>place([x,y,0],Z,a,()=>{
    beam([73,0,504],[84,0,606],9,12,2,1);
    cyl([80,0,624],4,6,3,Z,6);
   }));
   // Siphon to the existing lower iron return, with a refractory foot.
   pipe([[x,y+67,564],[x,y+125,564],[x,y+125,521]],18,2);
   lug([x,y+88,564],Y,23,11,6);
  });
  addPart(11,()=>stream(264,16),t=>{
   const f=hold(t,.544,.587,.783,.82);
   return f<.006?hide():key(O,0,[f*(.95+.05*sin(56*t)),f,(267-height(t))/264]);
  });
  addPart(12,()=>{
   ring(O,Z,22,2.7,11,32,7);
   around(9,(a,j)=>rod([16*cos(a),16*sin(a),0],[21*cos(a),21*sin(a),5+j%3*2],1.8,14,6));
  },t=>t<.58||t>.814?hide():key([0,0,height(t)-3],0,[1,1,.69+.26*sin(107*t)]));
  addPart(13,()=>{
   turn(O,Z,[[0,0],[0,56],[62,68,29],[68,69,14],[68,0,14]],14,44);
   for(let j=0;j<9;j++){
    const a=2.4*j;box(47*cos(a),47*sin(a),68,11+j,3,1.1,11,.3,a+1.4);
   }
  },t=>{const h=height(t),s=(56+h*.189)/69;return key(O,0,[s,s,h/68])});
 }
 if(id==='Castingwheel'){
  // Each cast, feeder and extraction shoe is indexed about the unmodified
  // 307 cm pitch circle. Open the shoe end and recess the sprue breakout.
  addPart(2,()=>{
   turn(O,Z,[[-8,0],[-8,469],[0,485,2],[33,485,1],[39,479,6],[44,466,3],[44,0,2]],2,96);
   cyl([0,0,33],486,6,3,Z,96,470);
   turn(O,Z,[[40,0],[40,157],[54,160,6],[84,160,2],[98,146,3],[103,128,1],[129,128,3],[137,119,5],[137,0,4]],2,64);
   lug([0,0,141],Z,48,12,2);lug([0,0,151],Z,25,14,4);
   studs([0,0,141],Z,91,12,9);
   around(12,a=>place(O,Z,a,()=>{
    box(330,0,63,257,124,41,1,7);
    box(336,0,86,216,103,17,3,3);
    box(338,0,96,196,84,10.5,16,2);
    // Liner faces leave the 59.5 cm solidification skin and jaws free.
    for(const s of pair){
     box(309,s*39,110,139,11,25,2,2);
     box(309,s*34.5,111,133,6,21,18,1);
     box(397,s*26,107,48,33,12,1,2);
     box(391,s*9,105,38,7,11,3,1);
     for(let i=0;i<2;i++){
      const u=255+105*i;
      box(u,53*s,88,23,14,29,6,2);
      cyl([u,54*s,104],5,6,3,Z,6);
     }
    }
    // Raised lips stay outside the pusher and billet path at the pick-off.
    box(454,0,63,44,87,40,2,5);
    box(182,0,52,39,57,14,8,3);
    for(let s of pair)cyl([182,s*16,62],6,7,4,Z,6);
   }));
  });
  cuts.push((a,b,c,d)=>a===-522.5&&c===753||a===-570&&c===744.5||a===-592&&c===658);
  fixed.push(()=>{
   box(-468,0,678,248,240,50,1,10);
   for(const s of pair){
    box(-468,s*111,720,251,25,72,6,4);
    box(-468,s*96,727,222,11,62,18,2);
    box(-349,s*76,725,30,65,74,2,3);
    lug([-339,s*66,702],Y,21,43,3);
    lug([-339,s*89,702],Y,13,9,6);
    beam([-508,s*106,659],[-364,s*102,704],18,14,2,2);
    box(-464,s*108,758,258,32,9,3,2);
   }
   box(-581,0,722,22,203,72,2,4);
   box(-354,0,738,17,95,42,18,3);
   box(-354,0,701,20,95,14,2,2);
   for(let x of [-535,-446,-383])box(x,0,755,16,213,11,2,2);
   // Nozzle stand and runner breast. The old downspout stays in its exact seat.
   for(let s of pair)beam([-357,s*94,688],[-222,s*22,643],9,10,2,1);
   cyl([-220,0,651],23,8,18,Z,32,17);
  });
  const tilt=t=>.31*hold(t,.043,.136,.428,.563);
  addPart(3,()=>{
   box(56,0,-1,132,79,12,1,2);
   for(let s of pair){
    box(58,s*35,8,133,12,29,6,2);
    box(57,s*28,12,131,7,19,18,1);
    lug([0,s*44,0],Y,14,20,4);
   }
   box(56,0,5,130,48,5,18,1);
   box(120,0,3,10,59,9,3,1);
  },t=>key(O,tilt((12*t)%1)));
  // Stationary head of iron feeds the rocking launder through the slot.
  // Its RUNNING film is attached to the stream, not painted on the gate.
  const flow=t=>t>=.147&&t<.411;
  addPart(11,()=>{
   stream(25,7);
   place(O,Y,.31,()=>box(-62,0,-.5,129,41,4,14,1));
  },(t,p)=>{
   if(!flow(t))return hide();
   return key(sub(add([-339,0,702],spin([124,0,10],Y,.31)),p));
  });
  addPart(12,()=>{
   box(0,0,-6,216,180,12,14,3);
   for(let i=0;i<7;i++)box(-73+i*23,33*sin(i*2),.4,13,3,1,11,.3,i);
  },(t,p)=>key(sub([-461,0,722-9*hold(t,.145,.408,.5,.9)],p)));
  const fill=t=>step(t,.181,.434),z=33.75;
  addPart(13,()=>stream(z,7),t=>{
   const g=hold(t,.163,.192,.402,.434);
   return g<.006?hide():key(O,0,[g,g,1-25*fill(t)/z]);
  });
  addPart(14,()=>ring(O,Z,10,1.5,11,20,6),t=>t<.184||t>.422?hide():key([0,0,25*fill(t)],0,[1,1,1+.24*cos(t*121)]));
  // Keep the strike directly under the nozzle as the wetting front spreads.
  // Reuse the indexed wheel transform in the original fill keys after dwell.
  addPart(15,()=>box(-64,0,12.5,128,59,25,14,3),(t,p,k)=>{
   if(t>=.56)return k;
   const f=fill(t);if(f<.0002)return hide();
   return key(O,0,[Math.min(1,.23+1.65*f),Math.min(1,.52+2*f),f]);
  });
 }
 if(id==='DPGlassFurnace'){
  skip(5,-431,-12,492,883,true);
  cuts.push((a,b,c,d)=>a< -400&&d>211&&c>=440&&c<850&&b<=-234&&b>=-295);
  fixed.push(()=>{
   box(13,0,475,745,580,95,1,11);
   for(let j=0;j<5;j++)box(-51+j%2*5,0,562+60*j,587,463,58,j===2?17:18,4);
   box(-44,0,870,605,520,79,2,10);
   for(let s of pair){
    beam([-387,s*235,555],[-318,s*235,540],26,31,2,3);
    beam([-387,s*235,875],[-318,s*235,873],31,44,2,3);
    for(let j=0;j<4;j++){
     const a=-308+j*149;
     box(a,s*233,646,105,15,33,1,2);
     for(let i=-1;i<=1;i++)box(a+31*i,s*243,646,22,8,23,29,2);
     box(a,s*239,807,105,22,15,3,2);
    }
   }
   for(let j=0;j<5;j++){
    const u=-306+122*j;
    box(u,0,912,102,414,14,1,3);
    box(u,-112,923,84,109,12,6,3);
    for(let i=0;i<3;i++)box(u,-146+i*28,931,62,11,5,2,1);
   }
   // Glass melt exits the tank into a narrow open forehearth, above the sight tube.
   chute([215,-102,792],[335,-102,767],56,29,true);
   turn([333,-111,735],Z,[[0,0],[0,28],[19,31,2],[32,45,3],[52,45,18],[52,36,1],[37,32,18],[37,0,14]],2,36);
   for(let s of pair)beam([333+s*35,-85,674],[333+s*35,-121,764],11,12,3,1);
  });
 }
 if(id==='DPCokeOvenBattery'){
  cuts.push((a,b,c)=>b===-288&&c===531.5);
  for(let i=0;i<5;i++){
   const x=(i-2)*168;
   fixed.push(()=>{
    // Five individually charged slots, with capped charging ports, lintels,
    // a buckstay at each jamb and a dark coke bed backlit by the chamber.
    box(x,-286,626,116,6,188,29,3);
    for(let j=-2;j<=2;j++){
     box(x+21*j,-290,628,11,6,175,14,2);
     for(let k=0;k<3;k++)box(x+j*21,-297,548+k*25+3*cos(j),19,13,24,16,3,.15*sin(j+k));
    }
    for(let s of pair){
     box(x+69*s,-317,739,12,35,437,3,2);
     box(x+74*s,265,705,16,20,447,2,2);
     for(const h of [551,729,908])box(x+68*s,-320,h,16,48,13,1,1);
    }
    box(x,-310,951,152,68,18,2,3);
    cyl([x,-139,968],57,21,1,Z,32,0,3);
    lug([x,-139,985],Z,46,13,6);
    studs([x,-139,993],Z,34,8,4);
    lug([x,245,961],Z,27,13,3);
    box(x,267,683,112,16,55,1,2);
    for(let k=-2;k<=2;k++)box(x+18*k,276,683,9,2,42,3);
    chute([x,-316,505],[x,-418,437],109,26);
   });
   addPart(4+i,()=>{
    box(0,-15,0,124,21,212,1,4);
    box(0,-29,0,105,11,186,2,4);
    for(const z of [-73,-26,26,73]){
     box(0,-39,z,115,13,17,3,3);
     for(let s of pair)cyl([s*45,-47,z],5,6,1,Y,6);
    }
    box(0,-49,0,19,11,171,i%2?8:6,3);
    lug([0,-56,0],Y,17,13,1);
    for(let s of pair)lug([s*53,-15,89],Y,9,24,3);
   });
  }
  fixed.push(()=>{
   box(0,-433,430,837,61,42,1,6);
   for(const s of pair)box(0,-433+29*s,455,841,10,34,3,2);
   box(0,259,872,853,25,34,3,2);
   for(let j=0;j<9;j++)box(-380+j*94,267,530,67,16,23,3,2);
  });
 }
 if(id==='DPSlagGranulator'){
  addPart(6,()=>{
   // Wet rotor below the minimum indicated level. The central drive and
   // paddles no longer sweep through the distributor or visible feed jet.
   lug([0,0,-70],Z,16,416,4);
   lug([0,0,-253],Z,39,44,2);
   lug([0,0,116],Z,51,42,6);
   studs([0,0,139],Z,38,8,5);
   around(6,a=>place([0,0,-252],Z,a,()=>{
    beam([28,0,0],[139,32,0],16,21,2,3);
    beam([129,30,0],[172,75,0],12,33,3,2);
   }));
  });
  fixed.push(()=>{
   // Opposed jets face into the falling slag, inside the open half of the vat.
   const center=[-72,0,0],polar=(a,r,z)=>add(center,[cos(a)*r,sin(a)*r,z]);
   const a=-.82;
   for(let s of pair){
    const u=a+s*.32;
    rod(polar(u,241,784),polar(u,207,812),9,10,16);
    rod(polar(u,207,812),[64+s*22,-146+s*20,794],7,4,16);
    lug(polar(u,232,790),Z,14,10,2);
   }
   for(let j=0;j<9;j++){
    const u=-2.75+j*.284;
    rod(polar(u,235,792),polar(u+.284,235,792),9,8,16);
    if(j%2===0)lug(polar(u,235,780),Z,15,29,3);
   }
   chute([-184,-292,884],[43,-162,850],47,27,true);
   for(let s of pair)beam([-161,-279+s*25,481],[-156,-276+s*25,867],14,18,2,2);
   turn([-178,-289,879],Z,[[0,0],[0,29],[75,65,3],[81,65,6],[81,53,18],[48,42,18],[48,0,14]],2,38);
   cyl([64,-146,822],21,13,18,Z,24,10,2);
  });
 }
 return {
  body(m){
   if(cuts.length){
    api.shells(m,(...a)=>cuts.some(fn=>fn(...a)));
    Object.assign(m,api.compact(m));
   }
   if(bf||matte){
    // Recess the inner lip of the gallery, leaving the skip mast fixed.
    for(let v of m.v)if(v[0]>-401&&v[0]<-343&&Math.abs(v[1]+31)<115&&v[2]>970&&v[2]<2000&&Math.abs(v[0]+380.5)>.01)v[0]=-343+(v[0]+343)*.12;
   }
   M.merge(m,M.extract(()=>fixed.forEach(f=>f())));
  },
  drives:()=>moving,
  tracks(rows){
   for(let r of rows)if(r.part.startsWith('Drive_'+id+'_')){
    const n=Number(r.part.split('_').pop()),fn=keys[n];
    if(!fn)continue;
    const count=r.keys.length-(id==='Castingwheel'&&n===3?0:1);
    r.keys.forEach((k,j)=>{r.keys[j]=fn(j/count,r.pivot,k)});
   }
  }
 };
};
