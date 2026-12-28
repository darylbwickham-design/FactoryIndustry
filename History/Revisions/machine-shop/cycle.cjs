const {M,model,shot}=require('./preview.cjs');
const fs=require('fs'),path=require('path'),art=path.resolve(__dirname,'../../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
const {render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs');
const W=320,S=4*W,result=Buffer.alloc(S*S*4);
const jobs=['HWMakeGear','HWMakeSpindle','HWMakeRivets','HWMakeSpring'];
for(let j=0;j<4;j++)for(let t=0;t<4;t++){
 const m=model([.09,.36,.65,.92][t],jobs[j]);
 const canSee=([x,y,z])=>Math.abs(x)<125&&Math.abs(y)<172&&z>=353&&z<531;
 m.tri=m.tri.filter(row=>row.some(i=>canSee(m.v[i])));
 m.v=m.v.map(v=>v.map((a,i)=>Math.min([135,205,530][i],Math.max(a,[-135,-205,350][i]))));
 const buf=Buffer.from(render(m,W,[-1.65,-.86,.84],1,1.26));
 for(let i=0;i<W;i++)buf.copy(result,4*((W*j+i)*S+t*W),i*W*4,(i+1)*W*4)
}
fs.writeFileSync(__dirname+'/cycle.png',png(S,S,result));
