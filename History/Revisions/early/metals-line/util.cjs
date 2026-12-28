const fs=require('fs'),path=require('path'),z=require('zlib');
process.env.HW_ART6=__dirname;
const art=path.resolve('../../Reference/PreGrid/mods/OvertimeDev/Tools/Art'),M=require(art+'/mesh.cjs'),ref=require('../../../Tools/refit.cjs');
const ids='Melttower Castingwheel DPBlastFurnace DPSteelConverter DPMatteSmelter DPCopperConverter DPCokeOvenBattery DPGlassFurnace DPSlagGranulator'.split(' ');
const load=(id,dir='inspection')=>{let s=fs.readFileSync('.qa/'+dir+'/'+id+'.js','utf8');return JSON.parse(s.slice(8,s.lastIndexOf(')')))};
function old(model,name){
 const b=z.gunzipSync(Buffer.from(model.buffers[name],'base64')), n=b.readUInt32LE(), count=b.readUInt32LE(4);
 const m=M.blank();for(let i=0;i<n;i++){
 let a=Array.from({length:8},(_,j)=>b.readFloatLE(8+32*i+j*4));m.v.push(a.slice(0,3));m.n.push(a.slice(3,6));m.uv.push(a.slice(6));
 }
 for(let i=0;i<count;i+=3){const [a,c,e]=[0,1,2].map(j=>b.readUInt32LE(8+32*n+4*(i+j))); m.tri.push(M.dot(M.cross(M.sub(m.v[c],m.v[a]),M.sub(m.v[e],m.v[a])),m.n[a])<0?[a,c,e]:[a,e,c]);}
 return m;
}
function shells(m){let l=[];ref.shells(m,(...a)=>{l.push(a.map(v=>+v.toFixed(2)));return false});return l}
const getBody=id=>{const name=require('../../../Tools/grid_layout.json').plans.find(p=>p.id===id).name;let p='.qa/foundry/Raw/'+name+'.json';return fs.existsSync(p)?JSON.parse(fs.readFileSync(p)):require('../../../Tools/body-stock.cjs').load(name)};
module.exports={ids,load,old,art,ref,M,shells,getBody};
if(require.main===module)for(let id of ids){
const d=load(id);console.log(id,d.job);
let boxes=shells(getBody(id));
fs.writeFileSync(path.join(__dirname,id+'.txt'),boxes.map(a=>a.join(' ')).join('\n'));
for(const p of d.group.filter(p=>p.track&&p.track.keys.length&&!/Feed|Goods/.test(p.name))){
 const m=old(d,p.mesh),{lo,hi}=M.bounds(m),t=p.track;
 console.log(p.name.replace(id,''),t.pivot.map(Math.round).join(),lo.map(Math.round).join(),hi.map(Math.round).join(),t.keys[0].slice(7,10).join(),t.hardware,t.jobs[0]||'');
 if(id==='Castingwheel'||id==='DPSteelConverter')fs.writeFileSync(path.join(__dirname,p.name+'.txt'),shells(m).map(a=>a.join(' ')).join('\n'));
}
}
