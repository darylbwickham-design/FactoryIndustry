const fs=require('fs'),path=require('path'),z=require('zlib');
process.env.HW_ART6=__dirname;
const art=path.resolve('../../Reference/PreGrid/mods/OvertimeDev/Tools/Art'),M=require(art+'/mesh.cjs');
const ref=require('../../Tools/refit.cjs');
const ids=['DPFloatBath','DPAnnealingLehr','DPPaperMill','DPRubberCalender','DPFibreBushing'];
function load(id,dir='inspection'){let s=fs.readFileSync('.qa/'+dir+'/'+id+'.js','utf8');return JSON.parse(s.slice(8,s.lastIndexOf(')')))}
function raw(id){return JSON.parse(fs.readFileSync('.qa/foundry/Raw/SM_'+id+'.json'))}
function old(model,name){
 const b=z.gunzipSync(Buffer.from(model.buffers[name],'base64')), n=b.readUInt32LE(), count=b.readUInt32LE(4);
 const m=M.blank();for(let i=0;i<n;i++){
 let a=Array.from({length:8},(_,j)=>b.readFloatLE(8+32*i+j*4));m.v.push(a.slice(0,3));m.n.push(a.slice(3,6));m.uv.push(a.slice(6));
 }
 for(let i=0;i<count;i+=3){const [a,c,e]=[0,1,2].map(j=>b.readUInt32LE(8+32*n+4*(i+j))); m.tri.push(M.dot(M.cross(M.sub(m.v[c],m.v[a]),M.sub(m.v[e],m.v[a])),m.n[a])<0?[a,c,e]:[a,e,c]);}
 return m;
}
module.exports={ids,load,raw,M,ref,art,old};
if(require.main===module)for(const id of ids){
const d=load(id); console.log(id,d.group.filter(x=>!x.track).map(x=>x.mesh).slice(0,5));
for(const p of d.group.filter(x=>x.track&&x.name.startsWith('Drive')&&x.track.keys.length)){
 const a=M.bounds(old(d,p.mesh));console.log(p.name,a.lo,a.hi,p.track.keys[45].slice(3));
}
const m=raw(id),list=[];ref.shells(m,(...a)=>{list.push(a.map(q=>+q.toFixed(1)));return false});
fs.writeFileSync(path.join(__dirname,id+'.txt'),list.map(a=>a.join(' ')).join('\n'));
const l=list.filter(([a,b,c,x,y,z])=>z>417&&b>-407&&Math.max(x-a,y-b,z-c)>160);
console.log(l.map(a=>a.join(' ')).join('\n'));
}
