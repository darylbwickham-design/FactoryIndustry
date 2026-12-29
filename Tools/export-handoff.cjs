'use strict';
// Optional recovery of a historical table supplied on stdin. No file writes.
const fs=require('node:fs'),assert=require('node:assert/strict');
assert(process.argv.length===3 && process.argv[2]==='--stdin','Supply a historical IndustryRecipeValues.inl on stdin with --stdin');
const snapshot=fs.readFileSync(0,'utf8');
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
process.stdout.write(JSON.stringify(all)+'\n');
