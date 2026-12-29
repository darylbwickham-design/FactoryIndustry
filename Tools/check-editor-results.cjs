'use strict';
// Verify what Unreal actually loaded, independently of the generated C++.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),work=path.join(root,'.qa');
function table(file){
    const raw=fs.readFileSync(path.join(work,'Author/Saved',file+'.txt'));
    return raw.toString(raw[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(Boolean);
}
const tests=table('IndustryAudit');
assert(tests.length>=792&&tests.includes('PASS no global production recipe catalogue')&&tests.every(x=>x.startsWith('PASS ')),tests.filter(x=>x.startsWith('FAIL ')).join('\n'));
const inventory=new Map();
for(const line of table('IndustryFittings')){
    const [unit,part,...numbers]=line.split('|');
    const id=unit+'.'+part;
    assert(!inventory.has(id),id);
    inventory.set(id,numbers.map(Number));
}
const plans=JSON.parse(fs.readFileSync(path.join(__dirname,'grid_layout.json'))).plans;
assert.equal(inventory.size,369);
for(const {id,slots} of plans){
    for(const s of slots||[]){
        const name=id+'.'+(s.fluid?'Pipe':'FactoryConnection')+(s.s>0?'Output':'Input')+(s.j+1);
        const found=inventory.get(name);
        assert(found,name+' not found');
        const [pipe,out,x,y,z,yaw]=found;
        assert.deepEqual([pipe,out,x,y,z],[+s.fluid,+(s.s>0),...s.pin],name);
        assert(Math.abs((yaw-s.yaw)%360)<.001,name+' orientation changed');
        inventory.delete(name);
    }
}
assert.equal(inventory.size,0);
const records=new Map(table('IndustryMeshes').map(line=>{
    const [key,part,mesh,...values]=line.split('|');
    return [key+'.'+part,{mesh,bounds:values.slice(0,6).map(Number),lods:Number(values[6])}];
}));
const motion=JSON.parse(fs.readFileSync(path.join(work,'motion-audit.json')));
let count=0;
for(const unit of motion)for(const t of unit.tracks){
    const asset=records.get(unit.id+'.'+t.part);
    assert(asset&&asset.lods>=1&&asset.bounds.every(Number.isFinite),t.part);
    if(unit.id==='DPAirCompressor'&&t.part.match(/_[567]$/)){
        assert(t.lo[2]+asset.bounds[5]>736,t.part+' loses upper anchor');
        assert(t.hi[2]+asset.bounds[2]<573.5,t.part+' loses lower anchor');
        assert(t.hi[2]+asset.bounds[5]<890&&t.lo[2]+asset.bounds[2]>450.5,t.part+' protrudes');
    }
    count++;
}
assert.equal(count,1129);
const services=table('IndustryNativePorts');
const roles=fs.readFileSync(path.join(root,'Source/FactoryIndustry/Private/IndustryNativeRoles.inl'),'utf8');
const plansByRole=JSON.parse(fs.readFileSync(path.join(root,'Developer/native-ports.json')));
const actual=new Map();
for(const line of services){
    const [name,part,kind,direction,parent,pos,rotation]=line.split('|');
    const pins=actual.get(name)||[];
    const lane=Number(direction)+Number(kind==='Pipe');
    const parse=value=>value.split(' ').map(field=>Number(field.slice(2)));
    pins.push({lane,pin:parse(pos),yaw:parse(rotation)[1],parent});
    actual.set(name,pins);
}
let verified=0;
for(const [,id,key,count] of roles.matchAll(/\{TEXT\("([^"]+)"\),TEXT\("([^"]+)"\).+?,\{([\d,]+)\}\}/g)){
    const ports=actual.get(id)||[];
    assert.deepEqual([0,1,2,3].map(j=>ports.filter(p=>p.lane===j).length),count.split(',').map(Number),id);
    if(key.startsWith('Native.')){
        const planned=plansByRole[key.slice(7)]||[];
        assert.equal(planned.length,ports.length,id);
        for(const {lane,pin,yaw} of planned){
            const p=ports.find(v=>v.lane===lane);
            assert(p&&p.parent==='RootComponent',id);
            assert(Math.abs(Math.sin((p.yaw-yaw)*Math.PI/360))<.00001,id);
            assert(pin.every((x,i)=>Math.abs(p.pin[i]-x)<.002),id);
        }
    }
    verified++;
    actual.delete(id);
}
assert.equal(actual.size,0);
assert.equal(verified,20);
assert.equal(services.length,53);
const refits=JSON.parse(fs.readFileSync(path.join(work,'foundry/index.json')));
const deviations=[];
const manifest=require('../Developer/asset-manifest.json');
const revision=path.join(root,'Developer/process-assets.json');
const overlay=new Map((fs.existsSync(revision)?JSON.parse(fs.readFileSync(revision)):[]).map(r=>[r.name,r]));
const comparison=overlay.size?new Map(JSON.parse(fs.readFileSync(path.join(work,'early/editor-comparison.json'))).map(r=>[r.name,r])):new Map();
const frame=path.join(root,'Developer/frame-assets.json');
if(fs.existsSync(frame)){
    const modules=JSON.parse(fs.readFileSync(frame));
    assert.equal(modules.length,75);
    for(const row of modules)overlay.set(row.name,row);
    for(const row of JSON.parse(fs.readFileSync(path.join(work,'frame/editor-comparison.json'))))comparison.set(row.name,row);
}
assert.equal(manifest.length,refits.length+10);
assert.equal(new Set(manifest.map(a=>a.name)).size,refits.length+10);
for(const {name,asset} of new Map([...manifest,...require('../Developer/Verification/uv-precision.json'),...overlay.values(),...require('../Developer/walk-assets.json')].map(r=>[r.name,r])).values()){
    const bytes=fs.readFileSync(path.join(root,'Content/Works',name+'.uasset'));
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),asset,name+' differs from stage');
}
assert.equal(new Set(refits.map(i=>i.key)).size,refits.length);
assert.equal(refits.filter(i=>i.drive).length,9);
assert(!refits.some(i=>i.key.includes('Biomass')));
for(const {key,bounds} of refits){
    const m=[...records.values()].find(r=>r.mesh==='SM_'+key);
    assert(m&&m.lods>=1,key);
    // For revised parts use the direct loaded vertex envelope. The component
    // AABB can include lower detail levels and their conservative extensions.
    const loaded=comparison.get('SM_'+key);
    if(overlay.has('SM_'+key))assert(loaded&&loaded.expect===loaded.actual,key);
    const delta=loaded?loaded.delta:Math.max(...m.bounds.map((value,i)=>Math.abs(value-bounds[i%3][+(i>=3)])));
    assert(delta<.001,key+' differs by '+delta+' cm');
    deviations.push([key,delta]);
}
console.log('Maximum difference between loaded and source bounds (cm)',deviations.sort((a,b)=>b[1]-a[1]).slice(0,4));
console.log(tests.length+' editor assertions, 369 exact socket poses, '+count+' motion meshes, '+services.length+' native blueprint port templates.');
