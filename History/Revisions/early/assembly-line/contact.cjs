const ids='Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ');
const fs=require('fs'),assert=require('assert'),pose=require('../../../Tools/inspect-pose.cjs');
const results={};
for(const id of ids){
 const g=JSON.parse(fs.readFileSync('.qa/inspection/'+id+'.js','utf8').slice(8,-2));
 const rows=require('../'+id+'.tracks.json');
 let parts={}; for(const r of rows){
 const p=g.group.find(e=>e.name===r.part);assert(p);
 assert.equal(p.track.keys.length,r.keys.length);assert.deepEqual(p.track.pivot,r.pivot);
 p.track.keys=r.keys; parts[r.part.split('_').at(-1)]=p;
 }
 const ranges={};
 for(let k=0;k<=2000;k++){
  const t=k/2000;
  function p(n){const a=parts[n];return pose(a,(a.track.kind!==40&&['Cleanbench','Wetassembly'].includes(id))?t*.5:t,g.job)}
  function test(n,d){
   let r=ranges[n]||[1e5,-1e5]; ranges[n]=[Math.min(r[0],d),Math.max(r[1],d)];
  }
  if(id==='Cleanbench'){
   for(let i of [15,17])if(Math.abs(p(13).p[0]-p(i).p[0])<35)test('pad'+i,p(13).p[2]-29.5-p(i).p[2]-19);
   test('alignment',p(13).p[0]-p(3).p[0]);
  }
  if(id==='Gantry'&&t>.103&&t<.477){
    test('lift',p(5).p[2]-123.6-p(19).p[2]-74.4);test('jaw',p(5).p[0]-134-p(19).p[0]);
  }
  if(id==='Wetassembly'&&Math.abs(p(9).p[1])<183*p(9).s[1]+192)test('press',p(4).p[2]-113.9-p(9).p[2]-32.5*p(9).s[2]);
  if(id==='Imprinter'&&p(7))test('light',p(6).p[2]-185-p(7).p[2]-35*p(7).s[2]);
  if(id==='Filler'&&p(5)&&Math.abs(p(5).p[0])<15)test('valve',p(2).p[2]-51.625-p(5).p[2]-97);
  if(id==='OilMill'&&p(7))test('mill',p(4).p[2]-48.5-p(7).p[2]-49);
  if(id==='DPPrecisionAssembler')for(const i of [5,6,7])if(Math.abs(p(9).p[0]-p(i).p[0])<9&&Math.abs(p(9).p[1]-p(i).p[1])<9)test('vacuum'+i,p(9).p[2]-p(i).p[2]-22.5);
  if(id==='DPCalibrationBench'&&t>.205&&t<.79)test('probe',p(9).p[2]-p(5).p[2]-7.5);
  if(/Etching|Recovery/.test(id)){
   test('fall',p(5).p[2]-p(5).s[2]*100-p(6).p[2]-75.5);
   if(id.includes('Etching')&&Math.abs(p(6).p[0])<=122)test('divider',p(6).p[2]-52-690);
   if(id.includes('Recovery'))test('contact',p(6).p[2]+53-672);
  }
  if(/Transport|Rail/.test(id)&&p(10)){
   test('yoke',p(9).p[2]-p(10).p[2]-80);
   if(p(10).p[2]>601.1)test('offset',p(9).p[0]-p(10).p[0]);
  }
 }
 console.log(id,ranges);results[id]=ranges;
}
fs.writeFileSync(__dirname+'/contacts.json',JSON.stringify(results,null,2));
