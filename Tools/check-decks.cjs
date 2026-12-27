'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const art=path.resolve(__dirname,'../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa');
process.env.HW_ART6=path.join(qa,'foundry');
const M=require(path.join(art,'mesh.cjs')),walk=require(path.join(art,'access.cjs'));
const decks=require('./decks.cjs')({M}),{landing}=require('./refit.cjs'),{plans}=require('./grid_layout.json');
const data=fs.readFileSync(path.join(root,'Source/FactoryIndustry/Private/WorksVolumes.inl'),'utf8');
const report=[];
for(const p of plans){
    const b=landing(p);
    if(!b||!p.slots.length)continue;
    const layout=walk.layout(b);
    const {v,tri}=M.extract(()=>decks(p,layout));
    const boxes=[...data.split('if(FCString::Strcmp(Key,TEXT("'+p.id+'"))==0){')[1].split('return;')[0].matchAll(/Add\(([^)]+)\)/g)].map(x=>x[1].split(',').map(Number));
    // Keep the recorded envelope. Treat the supporting sole at Z=0
    // separately since all lower clearance boxes start at Z=1 cm.
    // Original ladder hardware and snap lip deliberately end on the grid
    // face. The SDK inset is 4 cm. Exclude only this attached hardware
    // below the landing, never a tread, handrail or an entire side.
    const fits=pt=>boxes.some(box=>pt.every((f,i)=>{
        const lip=i===1&&pt[2]<=401&&box[1]===layout.platforms[0][1]-12&&
            (Math.abs(pt[0])<=200.01||Math.abs(pt[0]-layout.ladders[0][0])<=54);
        const min=i===2&&box[i]===1?0:box[i]-(lip?4:0);
        return f>=min-.01&&f<=box[i+3]+.01;
    }));
    const outside=v.filter(pt=>!fits(pt));
    for(const [a,b,c] of tri){
        const centre=v[a].map((x,i)=>(x+v[b][i]+v[c][i])/3);
        if(!fits(centre))outside.push(centre);
    }
    const limits=outside.length?Array.from({length:6},(_,i)=>Math.round(outside.reduce((r,p)=>i<3?Math.min(r,p[i]):Math.max(r,p[i-3]),i<3?Infinity:-Infinity))):[];
    if(outside.length)console.log(p.id,outside.length,limits.join(','));
    report.push({id:p.id,points:v.length+tri.length,outside:outside.length,limits});
}
console.log(report.length,'deck routes',report.filter(r=>r.outside).length,'overruns');
fs.writeFileSync(path.join(qa,'deck-check.json'),JSON.stringify(report,null,2));
assert.equal(report.length,74);assert(!report.some(e=>e.outside));
