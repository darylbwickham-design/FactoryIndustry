'use strict';
// Transfer shoes behind verified port cassettes. Coordinates begin at the
// inner casting, never in the 200 cm wide space used to join the belt.
// The table records the unsupported lane, its process-side seat, and the
// transport method. A positive first coordinate denotes a discharge.
const routes={
 DPBlastFurnace:[[1,-200,224,-148,'hot'],[1,200,224,101,'slag']],
 DPSteelConverter:[[1,400,211,141,'slag']],
 DPWheelLathe:[[-1,0,216,0,'pallet']],
 DPMatteSmelter:[[1,200,190,99,'hot']],
 DPCopperConverter:[[1,200,170,122,'slag']],
 DPLimeSlaker:[[1,0,174,0,'wet']],
 DPClinkerCooler:[[-1,0,216,0,'hot']],
 DPSlagGranulator:[[1,0,170,0,'wet']],
 DPGlassFurnace:[[-1,200,178,99,'dry'],[-1,600,194,248,'dry']],
 DPPropagationNursery:[[1,600,204,251,'pallet']],
 DPPaperMill:[[-1,0,191,0,'wet']],
 DPSettlingTank:[[1,-600,158,-247,'wet']],
 DPGasScrubber:[[-1,-200,194,-162,'dry']],
 DPRecoveryBoiler:[[1,-200,164,-142,'slag']],
 DPFibreGrader:[[1,0,194,0,'pallet'],[1,400,215,219,'pallet']],
 DPPulpDigester:[[1,0,137,0,'wet']],
 DPPrecisionAssembler:[[-1,-800,238,-237,'pallet'],[-1,800,238,237,'pallet']],
 DPCalibrationBench:[[-1,-600,229,-230,'pallet'],[-1,600,229,230,'pallet']],
 DPWorkshopBench:[[1,0,196,0,'pallet']],
 DPTransportWorkshop:[[-1,0,220,0,'pallet'],[-1,800,226,244,'pallet']],
 DPRailServiceDepot:[[-1,0,257,0,'pallet'],[-1,800,250,264,'pallet']]
};
function build(api,p){
 const {M}=api,{Z,X,Y,add,sub,mul,unit,cross,box,face,beam,cyl,rod,extract}=M;
 return extract(()=>{
   for(const [s,y,end,r,mode] of routes[p.id]){
     const slot=p.slots.find(t=>t.y===y&&t.s===s&&!t.fluid);
     if(!slot||slot.x!==s*p.length/2)throw Error('Cassette changed '+p.id+' '+y);
     const seat=p.length/2-408,large=Math.abs(y)>350;
     const hot=mode==='hot'||mode==='slag',wet=mode==='wet';
     const z=wet?228:hot?248:263,hw=mode==='pallet'?66:wet?54:61;
     // Use an orthogonal dogleg and a geared transfer table on outer
     // rows. No belt snakes around a corner or passes through the plinth.
     const x=s*(seat-82),a=[s*(seat+38),y,z],b=[x,y,z],c=[x,r,z],d=[s*end,r,z];
     function bed(p,q){
       const dir=unit(sub(q,p)),lateral=cross(Z,dir),span=M.len(sub(q,p));
       beam(add(p,[0,0,-24]),add(q,[0,0,-24]),2*hw+10,15,1,3);
       for(const sign of [-1,1]){
         const off=add(mul(lateral,sign*(hw+1)),[0,0,9]);
         beam(add(p,off),add(q,off),10,79,wet?8:2,3);
         beam(add(p,add(off,[0,0,38])),add(q,add(off,[0,0,38])),13,8,hot?18:3,1);
       }
       if(mode==='pallet'){
         const n=Math.max(2,Math.round(span/31));
         for(let i=0;i<n;i++)cyl(add(p,mul(dir,(i+.5)*span/n)),11,2*hw+5,4,lateral,16,0,2);
       }else{
         beam(add(p,[0,0,41]),add(q,[0,0,41]),2*hw,11,hot?18:3,2);
         const n=Math.max(1,Math.floor(span/69));
         for(let i=0;i<n;i++){
            const h=add(p,mul(dir,(i+.5)*span/n));
            beam(add(h,mul(lateral,-hw-4)),add(h,mul(lateral,hw+4)),11,102,1,2);
         }
       }
     }
     if(large){
       bed(a,b);bed(b,c);bed(c,d);
       for(const point of [b,c]){
          cyl(add(point,[0,0,-38]),hw+8,21,3,Z,36,0,3);
          cyl(add(point,[0,0,-53]),hw*.63,22,2,Z,32,0,3);
       }
     }else bed(a,d);
     // Load passes from the port foot through a lower stringer to the
     // seat. Keep the entire path under the walking and feed planes.
     const foot=[s*(seat+46),y,44],post=[x,y,44];
     beam(foot,post,111,22,3,3);
     for(const sign of [-1,1]){
        const h=[0,sign*42,0];
        beam(add(post,h),add([x,y,z-49],h),17,21,2,2);
        beam(add(foot,h),add([x,y,z-72],h),14,15,3,2);
     }
     cyl([d[0],d[1],z+45],hw+4,129,2,Z,36,hw-10,3);
     cyl([d[0],d[1],z+100],hw+11,16,3,Z,36,hw-9,2);
     const plate=z+119;
     // The receiving flange seats on the underside of the process bed.
     // Five open-frame plants lack the lower shroud fitted to the tanks.
     if(['DPClinkerCooler','DPPaperMill','DPFibreGrader','DPTransportWorkshop','DPRailServiceDepot'].includes(p.id)&&!y){
       cyl([d[0],d[1],(plate+401)/2],hw+5,405-plate,3,Z,36,hw-9,2);
       cyl([d[0],d[1],396],hw+12,16,2,Z,36,hw-12,2);
     }
     box(d[0],d[1],plate,2*hw+20,2*hw+18,31,1,4);
   }
 });
}
module.exports={routes,build};
