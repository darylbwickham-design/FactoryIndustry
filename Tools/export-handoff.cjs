'use strict';
// Reads the currently compiled table only. Optional verification reads consumer declarations without changing them.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const moduleDir=path.resolve(__dirname,'..');
const snapshot=fs.readFileSync(path.join(moduleDir,'Source/FactoryIndustry/Private/IndustryRecipeValues.inl'),'utf8');
const all=[],ids=new Set();
function items(text){
    const rows=[...text.matchAll(/\{TEXT\("([^"]+)"\),(\d+)\}/g)].map(([,id,n])=>({id,amount:Number(n)}));
    assert.equal(rows.length,text.match(/TEXT\(/g)?.length||0);
    return rows;
}
for(const row of snapshot.split(/\r?\n/)){
    if(!row.includes('FactoryIndustry.Recipe.')) continue;
    const match=row.match(/^\s*\{TEXT\("([^"]+)"\),TEXT\(("(?:[^"\\]|\\.)*")\),\{((?:\{TEXT\("[^"]+"\),\d+\},?)*)\},\{((?:\{TEXT\("[^"]+"\),\d+\},?)*)\},([\d.]+)f,\{(.+?)\}\},?$/);
    assert(match,row);
    const [,alias,title,input,output,seconds,producer]=match;
    assert(!ids.has(alias),alias);ids.add(alias);
    const producers=[...producer.matchAll(/TEXT\("([^"]+)"\)/g)].map(m=>m[1]);
    assert(producers.length&&Number(seconds)>0&&items(output).length,alias);
    all.push({alias,title:JSON.parse(title),inputs:items(input),outputs:items(output),seconds:Number(seconds),
        manualMultiplier:0.5,producers});
}
assert.equal(all.length,838);
if(process.argv.includes('--verify-consumer')){
    const consumer=path.resolve(moduleDir,'../Overtime/Source/Highwater/Private');
    const source=f=>fs.readFileSync(path.join(consumer,f),'utf8');
    const targets=[...source('CampaignRecipeTargets.inl').matchAll(/Targets\.Add\(TEXT\("([^"]+)"\),GetMutableDefault<(\w+)>/g)];
    const bindings=new Set([...source('CampaignRecipeBindings.inl').matchAll(/IndustryBindings\.Add\(TEXT\("([^"]+)"/g)].map(m=>m[1]));
    assert.equal(targets.length,all.length);
    assert.equal(new Set(targets.map(t=>t[2])).size,all.length);
    assert.deepEqual(new Set(targets.map(t=>t[1])),ids);
    for(const job of all){
        for(const key of [...job.inputs.map(x=>x.id),...job.outputs.map(x=>x.id),...job.producers])
            assert(bindings.has(key),key);
    }
    console.log(targets.length+' target identities and '+bindings.size+' declared bindings checked.');
}
const folder=path.join(moduleDir,'.qa');fs.mkdirSync(folder,{recursive:true});
const file=path.join(folder,'legacy-recipe-handoff.json');
fs.writeFileSync(file,JSON.stringify(all,null,2));
assert.deepEqual(JSON.parse(fs.readFileSync(file)),all);
console.log(all.length+' unique records exported to '+file);
