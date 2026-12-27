'use strict';
// Surgical replacement of entire named tracks. The old offsets remain
// stable, including unused Shaker samples. No layout or port data is input.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../Source/FactoryIndustry/Private'),write=process.argv.includes('--write');
const read=f=>fs.readFileSync(path.join(root,f+'.inl'),'utf8');
const clip=x=>Math.min(1,Math.max(0,x)),smooth=x=>{const y=clip(x);return y*y*(3-2*y)};
const packed=read('WorksTracks'),rows=packed.split('\n'),active=[];
let motion=read('WorksMotion');
const line=rows.findIndex(x=>x.startsWith('{'));
function replace(name,origin,f){
    const re=new RegExp('TEXT\\("Drive_'+name+'"\\), FVector\\(([^)]+)\\), (\\d+), (\\d+), (\\d+),');
    const found=motion.match(re);assert(found,name);
    const [,old,kind,start,count]=found;
    motion=motion.replace(found[0],found[0].replace('FVector('+old+')','FVector('+origin+')'));
    for(let i=0;i<+count;i++){
        const idx=line+Number(start)+i,t=i/(count-(kind==='40'?1:0));
        const {p=[0,0,0],a=0}=f(t);
        const pose=[...p.map(q=>Math.round(q*32)),0,Math.round(Math.sin(a*.5)*32767),0,Math.round(Math.cos(a*.5)*32767),4096,4096,4096,0];
        assert(pose.every(q=>Number.isInteger(q)&&Math.abs(q)<32768));
        rows[idx]='{'+pose+'},'+(rows[idx].endsWith('\r')?'\r':'');
    }
    active.push(name);
}
motion=motion.replace(/(TEXT\("Drive_DPClinkerCooler_5"\), FVector\()(-243|-12),0,846/,(_,p)=>p+'-12,0,846');
assert(motion.includes('TEXT("Drive_DPClinkerCooler_5"), FVector(-12,0,846)'));
// Bottom lip of the clinker chute measures 749 cm. Keep the upper
// face of the shuttle at 746.5 cm throughout the throw.
motion=motion.replace(/(TEXT\("Drive_DPClinkerCooler_4"\), FVector\()(-?\d+),0,747/,(_,p,x)=>p+x+',0,739');
assert(motion.match(/TEXT\("Drive_DPClinkerCooler_4"\), FVector\(-?\d+,0,739\)/));
// Frame gussets begin at |Y|=130.5. A 251.5 cm shuttle fits between
// them, and its underside runs on the roller crests at 571 cm.
// Preserve the authored X velocity curve and all non-width channels.
motion=motion.replace(/(TEXT\("Drive_DPClinkerCooler_7"\), FVector\(-380,0,)608/,(_,prefix)=>prefix+'610');
const carrier=motion.match(/TEXT\("Drive_DPClinkerCooler_7"\), FVector\(-380,0,610\), 40, (\d+), (\d+),/);
assert(carrier);
for(let j=0;j<+carrier[2];j++){
    const idx=line+Number(carrier[1])+j;
    const values=rows[idx].split(',');
    assert(['4096','3482','3344'].includes(values[8]));
    values[8]='3344';rows[idx]=values.join(',');
}
replace('DPCoolingTower_4',[0,0,2243],()=>({}));
replace('DPTimberSplitter_4',[10,0,757],t=>({a:-32*Math.PI*t}));
// The lead edge enters the teeth first. By the time the last fibres
// leave the teeth the two pieces can diverge against the riving knife.
for(const side of [-1,1])replace('DPTimberSplitter_'+(side<0?5:6),[-312,0,649],t=>{
    const dx=628*smooth((t-.025)/.95);
    const kerf=3.92*smooth((dx-57)/22);
    const split=10*smooth((dx-528)/96);
    return {p:[dx,side*(kerf+split),0]};
});
for(const [file,value] of [['WorksMotion',motion],['WorksTracks',rows.join('\n')]]){
    if(read(file)===value)continue;
    assert(write,'Stale '+file);
    fs.writeFileSync(path.join(root,file+'.inl'),value);
}
console.log('Verified clinker fan relocation and '+active.join(', '));
