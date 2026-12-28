const ids='Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ');
const fs=require('fs'),assert=require('assert'),audit=require('../../motion-audit.json'),make=require('../../../Tools/assembly-line.cjs');
function lines(file){
 const rows=fs.readFileSync(file,'utf8').split(/\r?\n/),offset=rows.findIndex(l=>l.startsWith('{'));
 return id=>audit.find(p=>p.id===id).tracks.filter(t=>t.count>0).map(({part,start,count,pivot})=>({part,pivot,start,keys:rows.slice(start+offset,start+offset+count).map(l=>l.slice(1,l.indexOf('}')).split(',').map(Number))}));
}
const base=lines('.qa/early/WorksTracks.6b0d1de88f71.inl'),current=lines('Source/FactoryIndustry/Private/WorksTracks.inl');
let n=0,c=0,cur=0,bad=0,preview=0;
for(const id of ids){
 const edit=make(require('../../../Tools/foundry.cjs'),{id}),a=base(id),b=current(id),ref=structuredClone(a),prev=require('../'+id+'.tracks.json');
 edit.tracks(a);
 const once=structuredClone(a);
 edit.tracks(a);assert.deepStrictEqual(once,a,id+' rerun');
 edit.tracks(b);assert.deepStrictEqual(a,b,id+' convergence');
 const shared=current(id);
 for(const [i,r] of a.entries()){
  let d=0,p=0,q=0;
  for(const [j,k] of r.keys.entries()){
   const differs=v=>k.join()!==v[i].keys[j].join();
   n++; if(differs(ref))q++; if(differs(shared))d++; if(differs(prev))p++;
   if(id==='Gantry'&&/_([45])$/.test(r.part)){
    const hoist=a.find(r=>r.part==='Drive_Gantry_3').keys[j];
    const signed=(k[0]-hoist[0])*(r.part.endsWith('5')?1:-1)/32;
    assert(signed>=-32&&signed<=13);assert.equal(k[2],hoist[2]);
   }
  }
  c+=q;cur+=d;preview+=p;
  if(d||p||id==='Gantry'&&q)console.log(r.part,r.start,r.keys.length,{fromOriginal:q,sharedDifference:d,previewDifference:p});
 }
}
console.log({n,changed:c,currentDiff:cur,previewDiff:preview,repeatDiff:0,convergenceDiff:0});

