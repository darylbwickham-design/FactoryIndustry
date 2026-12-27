'use strict';
// Link the review to actual loaded geometry in both the direct equipment
// and native presentation. Fail on an accidental candidate buffer.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),z=require('node:zlib');
const {work,base,plans,hash}=require('./frame-source.cjs');
const links=process.argv.includes('--links');
const review=links?path.join(base,'links'):work;
const read=f=>JSON.parse(fs.readFileSync(path.join(work,f),'utf8'));
const data=read('index.json'),topology=read('editor-topology.json'),bodies=read('import.json');
const returned=JSON.parse(fs.readFileSync(path.join(base,'walk/index.json'),'utf8'));
const packages=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../Developer/walk-assets.json'),'utf8'));
const floor=read('floor.json'),preview=require(path.join(review,'preview/catalogue.json')),sweeps=require(path.join(review,'sweep-check.json'));
assert.equal(data.length,75);assert.equal(returned.length,73);assert.equal(preview.length,108);
assert.equal(floor.length,75);assert(sweeps.tests.every(x=>x.result));
const actual=path.join(base,'Author/Saved/IndustryInspection');
const masks=read('sdk.json');
const report=[];
for(const p of preview){
 const source=fs.readFileSync(path.join(review,'preview',p.id+'.js'),'utf8');
 const {group,buffers,jobs}=JSON.parse(source.slice(8,-2));
 const primary=group.find(i=>i.name==='HighwaterBody');
 const body=data.find(x=>x.name===primary?.mesh);
 const attachment=group.find(i=>i.name==='AccessExtension');
 const deck=returned.find(x=>x.name===attachment?.mesh);
 if(deck)assert(body&&body.id===deck.id,p.id);
 const login=plans.find(x=>x.id===p.id);
 if(login)assert.equal(body?.id,data.find(x=>x.id===p.id)?.id,p.id);
 if(!body)continue;
 assert.equal(!!deck,!!body.returns.length,p.id);
 const loaded=topology.find(x=>x.name===body.name),check=floor.find(x=>x.id===body.id);
 assert.equal(loaded.triangles,body.triangles);
 assert(loaded.extra===0&&loaded.reverse===0&&loaded.missing===0&&loaded.otherPositions===0,p.id);
 assert(check.connected&&!check.degenerate&&!check.warped,p.id+' tread projection or traversal');
 const pieces=[body,...(deck?[deck]:[])];
 for(const part of pieces){
   const src=path.join(actual,part.name+'.bin');
   assert(z.gunzipSync(Buffer.from(buffers[part.name],'base64')).equals(fs.readFileSync(src)),part.name+' viewer did not load the editor mesh');
   const item=[...bodies,...packages].find(a=>a.name===part.name);
   assert(item.lods>=1&&item.triangles===part.triangles,p.id);
   assert.equal(hash(fs.readFileSync(path.join(base,'Author/Mods/FactoryIndustry/Content/Works',part.name+'.uasset'))),item.asset);
 }
 report.push({id:p.id,body:body.id,originalReceiver:true,frontSeats:body.front.length,otherSeats:body.returns.length,
    newSockets:deck?.docks||[],climbs:deck?.ladders||[],projectedGrateM2:+check.grateM2.toFixed(2),
    frontRoute:check.connected,jobCount:jobs.length,geometryLoaded:true});
}
assert.equal(report.filter(r=>!r.id.startsWith('Stock.')).length,75);
assert.equal(report.filter(r=>!r.id.startsWith('Stock.')&&r.newSockets.length).length,73);
assert.equal(report.filter(r=>r.id.startsWith('Stock.')).length,8);
fs.writeFileSync(path.join(review,'proof.json'),JSON.stringify(report,null,2));
console.log({matches:report.length,front:75,returns:73,SDKplaceholders:masks.filter(r=>r.verts===24).length,
 nativeProfiles:report.filter(r=>r.id.startsWith('Stock.')).length,sourceTriangles:topology.reduce((a,b)=>a+b.triangles,0)});

