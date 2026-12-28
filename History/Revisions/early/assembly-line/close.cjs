const ids='Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ');
const fs=require('fs'),z=require('zlib'),path=require('path'),pose=require('../../../Tools/inspect-pose.cjs');
process.env.HW_ART6=__dirname;
const art=path.resolve(__dirname,'../../../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const M=require(art+'/mesh.cjs'),{add,sub,mul,dot,cross}=M,{render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
const read=id=>JSON.parse(fs.readFileSync('.qa/early/preview/'+id+'.js','utf8').slice(8,-2));
const W=390;
for(const [j,id] of ids.entries()){
 if(process.argv.length>2&&!process.argv.includes(id))continue;
 const {group,buffers,job}=read(id);
 const A=Buffer.alloc(3*W*W*4);
 const [l,y,h,r,v,H,shots,eye]=[
 [-850,-289,455,850,289,1150,[.119,.286,.456],[.44,-2,.6]],
 [28,-200,505,475,200,628,[.175,.322,.806],[-.55,-1,.84]],
 [-645,-454,690,645,454,1330,[.18,.30,.405],[.6,-2,.41]],
 [-427,-275,650,427,273,1116,[.24,.5,.702],[-.73,-2,.68]],
 [-243,-165,509,253,165,822,[.17,.44,.73],[-.72,-2,.9]],
 [-608,-254,552,608,254,968,[.29,.5,.708],[.62,-2,.83]],
 [-247,-221,530,247,135,904,[.23,.29,.52],[.71,-2,1.07]],
 [-247,-221,530,247,135,904,[.21,.46,.651],[-.46,-1,1.5]],
 [-364,-177,540,364,177,946,[.19,.5,.915],[.65,-2,1.1]],
 [-364,-177,540,364,177,946,[.019,.52,.874],[-.65,-2,1.25]],
 [-406,-199,482,406,199,874,[.11,.361,.64],[.72,-2,1.08]],
 [-460,-199,482,460,199,874,[.11,.361,.64],[-.72,-2,1.08]]
 ][j];
 let last;
 for(let f=0;f<3;f++){
 const m=M.blank();
 for(const item of group){
  const state=pose(item,((id==="Wetassembly"||id==="Cleanbench")&&item.track?.kind!==40)?.5*shots[f]:shots[f],job);if(!state)continue;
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
 const buf=Buffer.from(render(m,W,eye,1,j===0?1.05:1.01));
 for(let i=0;i<W;i++)buf.copy(A,4*(i*3*W+f*W),4*W*i,4*W*(i+1));
 }
 fs.writeFileSync(__dirname+'/'+id+'.png',png(3*W,W,A));console.log(id);
}


