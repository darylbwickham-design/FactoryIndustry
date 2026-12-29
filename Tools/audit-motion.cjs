'use strict';
// Evaluate the actual packed samples for each linkage. This does not replace
// operating an assembled machine. Raw offsets are in 1/32 cm, scale in Q12.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),code=path.join(root,'Source/FactoryIndustry/Private');
const lines=f=>fs.readFileSync(path.join(code,f),'utf8').split(/\r?\n/).filter(l=>l.startsWith('{'));
const tracks=lines('WorksTracks.inl').map(l=>l.slice(1,l.indexOf('}')).split(',').map(Number));
const units=new Map(), visited=new Set();
for(const row of lines('WorksMotion.inl')){
    const match=row.match(/^\{TEXT\("([^"]+)"\), TEXT\("([^"]+)"\), FVector\(([^)]+)\), (.+?), (?:true|false), TEXT\(/);
    assert(match,row.slice(0,100));
    const [,id,part,origin,channels]=match;
    const [kind,start,count,period]=channels.split(',').map(Number);
    const pivot=origin.split(',').map(Number);
    assert(pivot.length===3&&pivot.every(Number.isFinite)&&Number.isInteger(count)&&period>0,part);
    assert(fs.existsSync(path.join(root,'Content/Works/SM_'+part+'.uasset')),part);
    const report=units.get(id)||{id,samples:0,tracks:[],drivers:0};
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
    const scaleMin=lo.slice(),scaleMax=hi.slice();
    let visible=0;
    for(let j=start;j<start+count;++j){
        const t=tracks[j]; assert(t&&t.length===11&&t.every(Number.isFinite),part+' '+j);
        visited.add(j);report.samples++;
        const norm=Math.hypot(...t.slice(3,7))/32767;
        assert(Math.abs(norm-1)<.001,part+' quaternion '+j);
        if(kind===40&&Math.min(...t.slice(7,10))<=8)continue;
        visible++;
        for(let n=0;n<3;n++){
            const value=pivot[n]+t[n]/32;
            const scale=t[n+7]/4096;
            lo[n]=Math.min(lo[n],value);hi[n]=Math.max(hi[n],value);
            scaleMin[n]=Math.min(scaleMin[n],scale);scaleMax[n]=Math.max(scaleMax[n],scale);
        }
    }
    if(kind===2) report.drivers++;
    report.tracks.push({part,kind,start,count,period,pivot,visible,lo,hi,scaleMin,scaleMax});
    units.set(id,report);
}
// The pinned Shaker excludes five legacy 289-sample workpieces. These
// offsets are retained so no downstream pose is renumbered.
const gaps=[];
for(let i=0;i<tracks.length;i++) if(!visited.has(i)){
    if(gaps.length && gaps.at(-1)[1]===i) gaps.at(-1)[1]++;
    else gaps.push([i,i+1]);
}
assert.deepEqual(gaps,[[100907,101196],[101485,102352],[103508,103797]]);
const roster=JSON.parse(fs.readFileSync(path.join(__dirname,'grid_layout.json'))).plans.filter(p=>p.slots?.length);
for(const {id,name} of roster){
    assert(units.has(id),id);
    assert(fs.existsSync(path.join(root,'Content/Works/'+name+'.uasset')),name);
}
assert.equal(units.size,80);
for(const unit of units.values())assert.equal(unit.drivers,1,unit.id);
if(!process.argv.includes('--check-only')){
    const output=path.join(root,'.qa');fs.mkdirSync(output,{recursive:true});
    fs.writeFileSync(path.join(output,'motion-audit.json'),JSON.stringify([...units.values()],null,2));
}
console.log(units.size+' plants, '+[...units.values()].reduce((sum,u)=>sum+u.tracks.length,0)+' parts, '+visited.size+' packed samples checked.');
