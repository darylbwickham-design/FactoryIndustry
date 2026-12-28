const fs=require('fs'),z=require('zlib'),path=require('path');
process.env.HW_ART6=__dirname;
const art=path.resolve(__dirname,'../../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const M=require(art+'/mesh.cjs'),{add,sub,mul,dot,cross,O}=M;
const code=fs.readFileSync('Tools/refit.cjs','utf8');
const api=Function(code.slice(code.indexOf('const key=v'),code.indexOf('module.exports=function'))+';return {shells,compact}')();
api.M=M;
const read=name=>JSON.parse(fs.readFileSync('.qa/inspection/'+name+'.js','utf8').slice(8,-2));
const {group,buffers}=read(process.argv.includes('stock')?'Stock.AssemblerMk1':'Toolbench');
const pose=require('../../Tools/inspect-pose.cjs');
const body=require('../foundry/Raw/SM_DPRefitToolbench.json');
const old=part=>{
 const b=z.gunzipSync(Buffer.from(buffers[part.mesh],'base64')),l=b.readUInt32LE(0);
 const m=M.blank();for(let j=0;j<l;j++){const a=Array.from({length:8},(_,i)=>b.readFloatLE(8+j*32+i*4));m.v.push(a.slice(0,3));m.n.push(a.slice(3,6));m.uv.push(a.slice(6))}
 for(let k=8+l*32;k<b.length;k+=12){const [a,c,d]=[0,4,8].map(i=>b.readUInt32LE(i+k));m.tri.push(dot(cross(sub(m.v[c],m.v[a]),sub(m.v[d],m.v[a])),m.n[a])<0?[a,c,d]:[a,d,c])}return m
};
const part=i=>group.find(v=>v.name==='Drive_Toolbench_'+i);
if(process.argv.includes('info')){
 console.log(M.bounds(body),body.tri.length);
 const boxes=[];api.shells(body,(...b)=>{boxes.push(b.map(a=>+a.toFixed(1)));return false});
 fs.writeFileSync(__dirname+'/shells.txt',boxes.map((v,i)=>i+' '+v.join(' ')).join('\n'));
 for(const p of group){
  if(p.name.endsWith('_8')||p.name.match(/_(9|1\d|2[0-3]|3[6-9])$/))continue;
  const b=M.bounds(old(p));const d=p.track; console.log(p.name,p.p.join(),b.lo.map(x=>+x.toFixed(1)).join(),b.hi.map(x=>+x.toFixed(1)).join(),d?.keys.length?d.keys[0].join():'')
 }
 for(let t=0;t<576;t+=24)console.log(t,[2,4,5,6,7,27,28,32,42].map(i=>{const d=part(i).track,k=d.keys[t];return d.pivot.map((v,j)=>v+k[j]/32).join()+':'+k.slice(3,6).join()}).join(' '));
 process.exit()
}
const rows=group.filter(p=>p.track).map(p=>({part:p.name,keys:p.track.keys}));
const shop=require('../../Tools/machine-shop.cjs')(api);
shop.body(body);const drives=shop.drives();shop.tracks?.(rows);
const meshes={SM_DPRefitToolbench:body,...drives};
for(const p of group)meshes[p.mesh]??=old(p);
function model(t,job){const out=M.blank();for(const item of group){
 const state=pose(item,t,job);if(!state)continue;
 const {p,q,s}=state,vector=q.slice(0,3),w=q[3];
 const rotate=v=>add(v,mul(cross(vector,add(cross(vector,v),mul(v,w))),2));
 const m=meshes[item.mesh],base=out.v.length;
 for(let i=0;i<m.v.length;i++){
 out.v.push(add(p,rotate(m.v[i].map((v,j)=>v*s[j]))));out.n.push(rotate(m.n[i]));out.uv.push(m.uv[i])}
 for(const tr of m.tri)out.tri.push(tr.map(j=>base+j))
 }return out}
const {render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
function shot(m,name,angle,W=800,ss=1,zoom=.92){
 fs.writeFileSync(__dirname+'/'+name+'.png',png(W,W,render(m,W,angle,ss,zoom)));
}
module.exports={M,part,pose,group,rows,body,drives,meshes,model,shot};
if(require.main===module){
console.log(M.bounds(body),body.tri.length,Object.entries(drives).map(([n,m])=>[n,m.tri.length]));
const m=model(.51,'HWMakeGear');
shot(m,'front',[-1.65,-.99,.79]);shot(m,'rear',[1.65,.99,.79]);shot(m,'side',[.05,-2,.32]);shot(m,'top',[.1,0,2]);
}
