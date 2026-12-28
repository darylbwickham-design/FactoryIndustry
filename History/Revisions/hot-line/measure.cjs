const ids='DPForgingHammer DPWheelLathe DPTunnelKiln DPClinkerCooler DPContinuousCaster DPFibreGrader'.split(' ');
const fs=require('fs'),api=require('../../Tools/refit.cjs'),stock=require('../../Tools/body-stock.cjs');
const index=require('../foundry/index.json');
for(const id of ids){
 const name='SM_'+id,p='.qa/foundry/Raw/'+name+'.json';
 const m=index.some(r=>r.key===id)?require('../foundry/Raw/'+name+'.json'):stock.load(name);
 const parts=[];api.shells(m,(...b)=>{if(b[5]>530&&b[0]<531&&b[3]>-535&&b[1]<350&&b[4]>-350)parts.push(b.map(v=>+v.toFixed(1)));return false});
 const q=parts.filter(([x,y,z,X,Y,Z])=>Math.max(X-x,Y-y,Z-z)>75||z>880);
 fs.writeFileSync(__dirname+'/'+id+'.txt',parts.map(v=>v.join(' ')).join('\n'));
 console.log(id,m.tri.length,parts.length,q.length);
 console.log(q.filter(([x,y,z,X,Y,Z])=>Z>=580&&!(x===X)&&!(y===Y)&&!(z===Z)&&!(x*y*z===0)).map(v=>v.join()).join(' '));
}
