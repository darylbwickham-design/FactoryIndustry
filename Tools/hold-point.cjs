'use strict';
// Repeatable receipt for local QA. It deliberately rejects console warnings
// about missing construction assets even when the editor returned success.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa'),folder=path.join(root,'Developer/Verification');
const raw=p=>fs.readFileSync(path.join(qa,p)),json=p=>JSON.parse(raw(p));
const {execFileSync}=require('node:child_process');
const verified=JSON.parse(execFileSync('py',['-3','-B',path.join(__dirname,'package-local.py'),'verify-handoff'],
    {encoding:'utf8',windowsHide:true}));
const {editor,...offline}=verified;
const summary={offline,editor};
function readText(name){const b=raw(name);return b.toString(b[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'');}
function save(file,obj){fs.writeFileSync(path.join(folder,file),JSON.stringify(obj,null,2)+'\n');}
const audit=readText('Author/audit.log');
assert(!/CDO Constructor \(Industry.*Failed to find|LogIndustryEquipment: Error:/.test(audit));
const assertions=readText('Author/Saved/IndustryAudit.txt').trim().split(/\r?\n/);
assert(assertions.length===editor.assertions&&assertions.every(x=>x.startsWith('PASS ')));
assert.equal(crypto.createHash('sha256').update(raw('Author/Saved/IndustryAudit.txt')).digest('hex'),editor.sha256);
const proof=json('sweep-check.json'),drives=json('foundry/volume-sweep.json');
assert(proof.tests.every(t=>t.result)&&proof.units.length===108);
assert(drives.length===18&&drives.every(r=>r.outside===0));
const inspection=json('inspection/catalogue.json');
assert(inspection.length===108&&!inspection.some(r=>r.draft));

const surface=json('../Developer/Verification/surfaces.json').counts;

for(const key of ['flat','lineUV','pointUV','split','nonUnit'])assert.equal(surface[key],0,key);
summary.surfaces=surface;
const stock=json('stock-cycles.json'),decks=json('deck-check.json');
assert(stock.length===291&&stock.every(r=>r.checks>0&&r.visible.length));
assert(decks.length===74&&decks.every(r=>!r.outside));
summary.deckSamples=decks.reduce((n,r)=>n+r.points,0);
summary.stockSamples=stock.reduce((n,r)=>n+r.checks,0);
summary.assertions=assertions.length;
summary.builds=json('handoff/build.json');
summary.imports=offline.layeredAssets;
summary.poses=proof.units.reduce((s,t)=>s+t.samples,0);
summary.jobs=proof.units.reduce((s,t)=>s+t.stockJobs,0);
summary.volumes=drives.reduce((s,t)=>s+t.samples,0);
summary.frames=[];
for(const {id} of inspection)for(const when of ['before-ultra/inspection','inspection'])for(const side of ['front','rear']){
    const key=when+'/'+id+'-'+side+'.png';
    summary.frames.push({key,sha256:crypto.createHash('sha256').update(raw(key)).digest('hex')});
}
fs.mkdirSync(folder,{recursive:true});
for(const file of ['IndustryAudit','IndustryFittings','IndustryMeshes','IndustryNativePorts','IndustryNativeVolumes']){
    fs.copyFileSync(path.join(qa,'Author/Saved/'+file+'.txt'),path.join(folder,file+'.txt'));
}
for(const filename of ['sweep-check.json','stock-cycles.json','deck-check.json','foundry/volume-sweep.json','handoff/cook.json','handoff/FactoryIndustry-0.4.5-dev-Steam.json'])save(path.basename(filename),json(filename));
save('evidence.json',summary);
console.log(summary.assertions+' editor assertions, '+summary.imports+' checked imports, '+summary.frames.length+' hashed frames.');
