'use strict';
// Cheap necessary condition for a connection, not collision proof. A gap
// in these closed bounds cannot be explained by normal or material seams.
const fs=require('fs'),path=require('path'),{shells}=require('./refit.cjs'),{plans}=require('./grid_layout.json');
const base=path.resolve(__dirname,'../.qa'),file=(stage,n)=>path.join(base,stage,'Raw',n+'.json');
const stock=require('./body-stock.cjs'),out={};
for(const {id,name} of plans){
 const arg=process.argv.slice(2).filter(s=>!s.startsWith('--'));
 if(arg.length&&!arg.includes(id))continue;
 const boxes=[];
 for(const key of [name,'SM_FI_Service_'+id]){
    const f=[process.argv.includes('--trial')?'early/trial':'early','foundry'].map(d=>file(d,key)).find(fs.existsSync);
    if(!f&&!fs.existsSync(path.join(stock.stock,key+'.json')))continue;
    const m=f?JSON.parse(fs.readFileSync(f)):stock.load(key);
    shells(m,(...b)=>{boxes.push(b);return false});
 }
 const groups=boxes.map((_,i)=>i);
 const find=i=>groups[i]===i?i:groups[i]=find(groups[i]);
 const gap=(p,q)=>Math.max(p[0]-q[3],q[0]-p[3],p[1]-q[4],q[1]-p[4],p[2]-q[5],q[2]-p[5]);
 for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++)if(gap(boxes[i],boxes[j])<=.12)groups[find(i)]=find(j);
 const islands=new Map();
 boxes.forEach((p,i)=>{
  const key=find(i),box=islands.get(key)??[...p,0];
  for(let j=0;j<6;j++)box[j]=(j<3?Math.min:Math.max)(p[j],box[j]);
  box[6]++;islands.set(key,box);
 });
 const order=Array.from(islands.values()).sort((a,b)=>b[6]-a[6]);
 out[id]=order.slice(1).filter(b=>b[2]>2&&Math.hypot(b[3]-b[0],b[4]-b[1],b[5]-b[2])>24).map(b=>b.map(Math.round));
 if(out[id].length)console.log(id,out[id].length,out[id].slice(0,2).map(x=>x.join(',')).join(' '));
}
if(!process.argv.slice(2).filter(s=>!s.startsWith('--')).length)fs.writeFileSync(path.join(base,process.argv.includes('--trial')?'early/trial/islands.json':'early/islands.json'),JSON.stringify(out,null,2));
