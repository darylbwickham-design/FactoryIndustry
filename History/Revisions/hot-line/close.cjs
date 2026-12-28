const ids='DPForgingHammer DPWheelLathe DPTunnelKiln DPClinkerCooler DPContinuousCaster DPFibreGrader'.split(' ');
const fs=require('fs'),z=require('zlib'),path=require('path'),pose=require('../../Tools/inspect-pose.cjs');
process.env.HW_ART6=__dirname;
const art=path.resolve(__dirname,'../../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const M=require(art+'/mesh.cjs'),{add,sub,mul,dot,cross}=M,{render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
const read=id=>JSON.parse(fs.readFileSync('.qa/early/preview/'+id+'.js','utf8').slice(8,-2));
const W=390;
for(const [j,id] of ids.entries()){
 const {group,buffers}=read(id);
 const A=Buffer.alloc(3*W*W*4);
 const [l,y,h,r,v,H]=[[-330,-220,550,330,220,1372],[-245,-360,460,390,185,888],[-597,-270,503,542,270,982],[-499,-223,550,465,225,910],[-275,-211,480,440,216,852],[-460,-194,490,455,192,871]][j];
 const shots=[[.1,.25,.657],[.235,.46,.675],[.15,.49,.84],[.18,.39,.72],[.12,.58,.87],[.23,.5,.77]][j];
 let last;
 for(let f=0;f<3;f++){
 const m=M.blank();
 for(const item of group){
  const state=pose(item,shots[f]);if(!state)continue;
  const b=z.gunzipSync(Buffer.from(buffers[item.mesh],'base64')),n=b.readUInt32LE(0),base=m.v.length;
  const {p,q,s}=state,vector=q.slice(0,3),w=q[3],rot=v=>add(v,mul(cross(vector,add(cross(vector,v),mul(v,w))),2));
  const pos=new Int32Array(n).fill(-1);
  for(let i=0;i<n;i++){
    const a=Array.from({length:8},(_,k)=>b.readFloatLE(8+i*32+k*4)),P=add(p,rot(a.slice(0,3).map((v,j)=>v*s[j])));
    if(P[0]<l||P[0]>r||P[1]<y||P[1]>v||P[2]<h||P[2]>H)continue;
    pos[i]=m.v.length;m.v.push(P);m.n.push(rot(a.slice(3,6)));m.uv.push(a.slice(6));
  }
  for(let k=8+n*32;k<b.length;k+=12){const [a,c,d]=[0,4,8].map(i=>pos[b.readUInt32LE(i+k)]);if(Math.min(a,c,d)<0)continue;m.tri.push(dot(cross(sub(m.v[c],m.v[a]),sub(m.v[d],m.v[a])),m.n[a])<0?[a,c,d]:[a,d,c])}
 }
 const eye=[[1,-2,.62],[1.24,-1.65,.91],[-2,.64,.39],[-.5,-1,1.4],[.58,-2,1.1],[.9,-1.3,1.45]][j];
 const buf=Buffer.from(render(m,W,eye,1,j===0?1.05:1.01));
 for(let i=0;i<W;i++)buf.copy(A,4*(i*3*W+f*W),4*W*i,4*W*(i+1));
 }
 fs.writeFileSync(__dirname+'/'+id+'.png',png(3*W,W,A));console.log(id);
}
