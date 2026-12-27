'use strict';
// All dimensions in cm. Local Z is up. Split each rotating or sliding
// assembly at the journal, with its pivot at the local origin.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const pilot=process.argv.includes('--pilot');
const out=path.resolve(__dirname,pilot?'../.qa/pilot':'../.qa/foundry');
process.env.HW_ART6=out;
const art=path.resolve(__dirname,'../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const {X,Y,Z,O,T,PI,add,sub,mul,dot,cross,len,unit,xy,around,place,face,box,beam,turn,cyl,rod,pipe,ring,extract,save}=require(path.join(art,'mesh.cjs'));
const pair=[-1,1], index=[];
function asset(key,build,drive=null,recovered=false) {
    const mesh=typeof build==='function'?extract(build):build;
    // EarlyPaint samples cells 6 and 8. Only enamel panels receive a
    // swatch. The polished shaft stock, cables and emitters keep their finish.
    if(!drive && key.startsWith('FI_') && !/^FI_(Generator(Coal|Fuel|Nuclear)|Mount)/.test(key))for(const uv of mesh.uv){
        const tile=Math.floor(uv[0]*8)+Math.floor(uv[1]*8)*8;
        if(tile===2)uv[0]+=4/8;
    }
    if(recovered){
        // Preserve the authored secondary channel and the exact imported normals.
        const file=path.join(out,'Raw','SM_'+key+'.json');
        const bytes=JSON.stringify(mesh);
        if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==bytes)fs.writeFileSync(file,bytes);
    }else save(key,mesh);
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
// The early production line also uses the journal and service dimensions.
// Requiring the library must never regenerate unrelated packages.
if (require.main !== module) {
    module.exports={M:require(path.join(art,'mesh.cjs')),art,access,joint,line,drum,bed,terminal,hoops,cage,rail,impeller};
    return;
}
asset('Drive_Hearth_3',()=>impeller(115,24,10));
require('./casting.cjs')({M:require(path.join(art,'mesh.cjs')),asset});
// Coordinates measured from the native blueprint components. Direction is
// expressed in actor space. In the fitting frame +X always faces the player.
const supply=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../Developer/native-ports.json')));
const stands={
    GeneratorCoal:[364,849,54],
    GeneratorFuel:[-537,232,55], GeneratorNuclear:[441,1581,108],
    WaterPump:[374,-123,400], OilPump:[284,583,97],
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
                    const foot=k==='OilPump'?20:0;
                    box(-mid,0,-h/2-12+foot/2,58,56,h-35-foot,3,5);
                    box(-mid,0,10-h+foot,105,156,20,8,4);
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
    asset('FI_'+k,()=>{body();services(k);});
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
const fabrication={M:require(path.join(art,'mesh.cjs')),drum,joint,access,terminal,hoops,rail,line,cage,impeller};
const power=require('./power-stations.cjs')(fabrication);
const extraction=require('./extraction.cjs')(fabrication);
for(const [name,station] of Object.entries({...power,...extraction}))native(name,...station);
if(pilot&&process.argv.includes('--native-only')){
    fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2));
    require('./native-volumes.cjs');
    process.exit(0);
}
// Reuse verified pivots and socket positions. Axial coordinates are local
// to the named track. Preserve every timing key and attachment identity.
for(const [machine,first,count,radius,blades] of [
    ['DPClinkerCooler',5,2,121,10],['DPAnnealingLehr',7,1,71,9],
    ['DPAirCondenser',4,4,143,8]]){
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
if(!pilot&&process.argv.includes('--write'))fs.writeFileSync(fittings,labels);
if(!pilot)assert.equal(fs.readFileSync(fittings,'utf8').replaceAll('\r',''),labels);
assert.equal(index.length,84);
const filter=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const M=require(path.join(art,'mesh.cjs'));
const api={M,art,asset,access,joint,line,drum,bed,terminal,hoops,cage,rail,impeller};
require('./refit.cjs')(api,filter);
if(!filter.length)assert.equal(index.length,84+14+75);
const drives=index.filter(i=>i.drive);
const include=drives.map(({key,drive:d})=>'{TEXT("Native.'+key.slice(3,-6)+'"),TEXT("SM_'+key.slice(0,-6)+'"),FVector('+d.origin+'),FVector('+d.axis+'),'+d.rpm+','+d.stroke+',FVector('+d.lens+')},').join('\n')+'\n';
const target=path.resolve(__dirname,'../Source/FactoryIndustry/Private/IndustryNativeDrives.inl');
if(!pilot&&process.argv.includes('--write'))fs.writeFileSync(target,include);
if(!pilot)assert.equal(fs.readFileSync(target,'utf8').replaceAll('\r',''),include);
if(!filter.length||pilot)fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2));
console.log(index.map(i=>i.key+' '+i.triangles).join('\n'));
// Optional CPU inspection of regenerated LOD0, independent of the SDK.
if(process.argv.includes('--preview')){
    const {draw}=require(path.join(art,'studio.cjs'));
    const {merge}=require(path.join(art,'mesh.cjs'));
    const load=key=>JSON.parse(fs.readFileSync(path.join(out,'Raw','SM_'+key+'.json')));
    for(const {key,drive} of index.filter(i=>!i.drive&&(!filter.length||filter.some(f=>i.key.endsWith(f))))){
        const mesh=load(key), moving=index.find(i=>i.key===key+'_Drive');
        if(moving)merge(mesh,load(moving.key),moving.drive.origin);
        for(const sign of [-1,1])fs.writeFileSync(path.join(out,key+(sign<0?'-front':'-rear')+'.png'),
            draw(mesh,532,[sign*1.48,sign*1.25,.86],2,.91));
    }
}
