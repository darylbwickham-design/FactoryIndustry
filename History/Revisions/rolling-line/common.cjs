const fs=require('fs'),path=require('path'),z=require('zlib');
process.env.HW_ART6=__dirname;
const art=path.resolve('../../Reference/PreGrid/mods/OvertimeDev/Tools/Art'),M=require(art+'/mesh.cjs');
const txt=fs.readFileSync('.qa/inspection/Rollstand.js','utf8'),d=JSON.parse(txt.slice(8,txt.lastIndexOf(')')));
let ref=fs.readFileSync('Tools/refit.cjs','utf8');
const api=new Function('M',ref.slice(ref.indexOf('const key=v'),ref.indexOf('module.exports=function'))+'return {M,shells,compact}')(M);
let body=require('../../Tools/body-stock.cjs').load('SM_DPRefitRollstand');
const old=name=>{
 const b=z.gunzipSync(Buffer.from(d.buffers[name],'base64')), n=b.readUInt32LE(), count=b.readUInt32LE(4);
 const m=M.blank();for(let i=0;i<n;i++){
 let a=Array.from({length:8},(_,j)=>b.readFloatLE(8+32*i+j*4));m.v.push(a.slice(0,3));m.n.push(a.slice(3,6));m.uv.push(a.slice(6));
 }
 for(let i=0;i<count;i+=3){const [a,c,e]=[0,1,2].map(j=>b.readUInt32LE(8+32*n+4*(i+j))); m.tri.push(M.dot(M.cross(M.sub(m.v[c],m.v[a]),M.sub(m.v[e],m.v[a])),m.n[a])<0?[a,c,e]:[a,e,c]);}
 return m;
};
module.exports={M,api,d,body,art,old};
if(require.main===module){
const list=[];api.shells(body,(...a)=>{list.push(a.map(q=>+q.toFixed(1)));return false});
const sorted=list.filter(([a,b,c,x,y,z])=>z>320 && (x-a>76||y-b>76||z-c>100) && (x>0||a<-470) && (y>0||b<-285));
console.log(list.length,sorted.map(row=>row.join(' ')).join('\n'));
for(let i of [6,9,10,12,32,33,34,49,67,73]){const n='SM_Drive_Rollstand_'+i,m=old(n);console.log(i,M.bounds(m),m.tri.length,d.group.find(v=>v.mesh===n).track.keys[0]);}
console.log(d.group.filter(v=>!v.track).map(x=>x.mesh))
}
