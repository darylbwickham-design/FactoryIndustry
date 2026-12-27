'use strict';
// Compare the physical states at either side of a packed cycle boundary.
// A hidden part can be reset invisibly. Report visible teleports separately
// from indexing rotations and incoming workpieces.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const dir=path.join(__dirname,'../.qa/early');
const rows=id=>JSON.parse(fs.readFileSync(path.join(dir,id+'.tracks.json')));
const items=JSON.parse(fs.readFileSync(path.join(dir,'index.json')));
const plants=new Set(items.map(t=>t.id)),report=[];
assert.equal(plants.size,80);
const motion=JSON.parse(fs.readFileSync(path.join(dir,'../motion-audit.json')));
const lines=fs.readFileSync(path.join(__dirname,'../Source/FactoryIndustry/Private/WorksTracks.inl'),'utf8').split(/\r?\n/).filter(l=>l.startsWith('{'));
const visible=x=>Math.min(...x.slice(7,10))>8;
const step=(a,b)=>Math.hypot(...a.slice(0,3).map((x,i)=>(x-b[i])/32));
let keys=0,tracks=0;
const drift=[];
for(const id of plants){
 const data=rows(id),tracksInfo=motion.find(t=>t.id===id).tracks;
 for(const r of data){
    const seq=r.keys;
    for(const [i,k] of seq.entries()){
       if(!lines[i+r.start].startsWith('{'+k+'}')){drift.push(r.part);break}
    }
    const kind=tracksInfo.find(t=>t.part===r.part).kind;
    keys+=seq.length;tracks++;
    if(kind!==40)continue;
    const a=seq.at(-1),b=seq[0];
    if(!visible(a)||!visible(b))continue;
    const d=step(a,b),ratios=a.slice(7,10).map((x,i)=>Math.abs(x-b[i+7])/4096);
    if(d>=1||Math.max(...ratios)>.04)report.push({part:r.part,step:d,scale:ratios});
 }
}
console.log(plants.size,'machines,',tracks,'tracks,',keys,'packed samples,',drift.length,'source disagreements');
console.log(report.length,'visible position/scale loop transitions',report.slice(0,30).map(t=>t.part+'='+Math.round(t.step)).join(' '));
const key=(id,n)=>rows(id).find(t=>t.part.endsWith('_'+n)).keys;
for(const [id,ids] of [['Toolbench',[31,35,36,38,39]],['DPRecoveryBoiler',[4,5]]]){
    for(const n of ids){
        const seq=key(id,n);
        assert.deepEqual(seq[0],seq.at(-1),id+' return stroke '+n);
        if(id==='Toolbench'){
            for(let i=1;i<seq.length;i++){
                if((n===31?i>seq.length*.87:i<seq.length*.11))
                    assert(step(seq[i-1],seq[i])<.85,'abrupt tool return '+n+' '+i);
            }
        }
    }
}
const [jet,gate,bath,solid,coke,ram,lift]=[6,7,8,9,14,16,17].map(n=>key('Hearth',n));
for(let i=0;i<=368;i++){
   if(visible(jet[i])&&visible(bath[i])){
     const end=549+jet[i][2]/32-134.5*jet[i][9]/4096;
     const surface=414.5+35*bath[i][9]/4096;
     assert(end<=surface+.1&&end>=surface-2.3,'Jet contact '+i);
   }
   assert(!(visible(bath[i])&&visible(solid[i])),'Dual phase '+i);
   if(i>=51&&i<159)assert(visible(bath[i]));
   if(i>=159&&i<=340)assert(visible(solid[i]));
   if(i>=225&&i<=292)assert.equal(solid[i][0],ram[i][0]);
   if(i>=225&&i<=340){
     assert.equal(solid[i][2],lift[i][2]);
     assert.equal(coke[i][2]+134.5*32,lift[i][2]);
     assert.equal(coke[i][0]+6*32,solid[i][0]);
     assert(gate[i][2]/32+40<0);
   }
}
assert.equal(lift[0][2],lift.at(-1)[2]);
for(const id of ['DPSettlingTank','DPLimeSlaker','DPProcessReactor']){
  const [top,h]=id==='DPSettlingTank'?[795,212]:id==='DPLimeSlaker'?[849,266]:[882,299];
  const level=key(id,4),dose=key(id,5);
  for(let i=Math.ceil(level.length*.046);i<dose.length;i++)if(visible(dose[i])){
    const distance=top-100*dose[i][9]/4096-491-h*level[i][9]/4096;
    assert(Math.abs(distance+2)<.02,id+' jet at '+i);
  }
}
const left=key('DPPressureSwingSeparator',4),right=key('DPPressureSwingSeparator',6);
for(let j=0;j<left.length;j++)assert(Math.abs(left[j][9]+right[j][9]-4096*1.04)<1);
const same=rows('DPPrecastBed').filter(t=>/_([45])$/.test(t.part));
same[0].keys.forEach((k,i)=>{const b=same[1].keys[i];if(visible(b))assert.equal(k[0],b[0]);});
console.log('Verified Hearth phases, lift, three dose endpoints, paired vessels and moving spreader');
fs.writeFileSync(path.join(dir,'continuity.json'),JSON.stringify({tracks,keys,drift,report},null,2));
assert.deepEqual(drift,[]);
