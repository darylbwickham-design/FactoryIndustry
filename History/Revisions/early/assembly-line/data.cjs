const ids='Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ');
const fs=require('fs'),z=require('zlib'),refit=require('../../../Tools/refit.cjs'),stock=require('../../../Tools/body-stock.cjs');
const index=require('../../foundry/index.json');
for(const id of ids){
 const name=stock.plans.find(r=>r.id===id).name;
 const m=index.some(r=>'SM_'+r.key===name)?require('../../foundry/Raw/'+name+'.json'):stock.load(name);
 const parts=[];refit.shells(m,(...b)=>{if(b[5]>435)parts.push(b.map(v=>+v.toFixed(1)));return false});
 fs.writeFileSync(__dirname+'/'+id+'.txt',parts.map(v=>v.join(' ')).join('\n'));
 const g=JSON.parse(fs.readFileSync('.qa/inspection/'+id+'.js','utf8').slice(8,-2));
 console.log(id,parts.length);
 for(const p of g.group.filter(p=>p.track?.keys.length)){
 const b=z.gunzipSync(Buffer.from(g.buffers[p.mesh],'base64')),l=b.readUInt32LE();
 const lo=[1e5,1e5,1e5],hi=lo.map(v=>-v);
 for(let j=0;j<l;j++)for(let k=0;k<3;k++){const v=b.readFloatLE(8+j*32+k*4);lo[k]=Math.min(v,lo[k]);hi[k]=Math.max(v,hi[k])}
 console.log(p.name.split('_')[2],lo.concat(hi).map(v=>+v.toFixed(1)).join(),p.track.jobs.slice(0,2).join(),p.track.hardware?'h':'');
 }
}
