const ids='Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ');
const fs=require('fs'),assert=require('assert'),pose=require('../../../Tools/inspect-pose.cjs');
process.env.HW_ART6=__dirname;
const M=require('../../../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art/mesh.cjs');
const vol=fs.readFileSync('Source/FactoryIndustry/Private/WorksVolumes.inl','utf8');
let report={};
for(const id of ids){
 const boxes=Array.from(vol.split('TEXT("'+id+'")')[1].split('return;')[0].matchAll(/Add\((.*?)\)/g),m=>m[1].split(',').map(Number));
 const out=([x,y,z])=>z>401&&!boxes.some(([l,a,z0,r,b,z1])=>z>=z0&&z<=z1&&x>=l&&x<=r&&y>=a&&y<=b);
 if(process.argv.length>2&&!process.argv.includes(id))continue;const bodyFile=require('../../../Tools/grid_layout.json').plans.find(p=>p.id===id).name+'.json';const files=fs.readdirSync('.qa/early/Raw').filter(n=>n===bodyFile||n.startsWith('SM_Drive_'+id+'_'));
 const group=JSON.parse(fs.readFileSync('.qa/early/preview/'+id+'.js','utf8').slice(8,-2)).group;
 let total=0;
 for(const file of files){
 const m=JSON.parse(fs.readFileSync('.qa/early/Raw/'+file,'utf8')),body=file===bodyFile,part=group.find(p=>p.mesh+'.json'===file);
 let thin=0,rev=0,bad=0,uv=0;
 const last=body?m.uv1.findLastIndex((v,i)=>v[0]!==m.uv[i][0]||v[1]!==m.uv[i][1]):-1;
 for(const tr of m.tri){
 const [a,b,c]=tr.map(i=>m.v[i].map(Math.fround)),[e,f,g]=tr.map(i=>m.uv[i].map(Math.fround)),[u,v]=[M.sub(b,a),M.sub(c,a)],n=M.cross(u,v),l=M.len(n),d=tr.map(i=>M.dot(n,m.n[i]));
 if(l<1e-6)bad++;
 if(d.reduce((a,b)=>a+b,0)>=0)rev++;
 if(Math.abs((f[0]-e[0])*(g[1]-e[1])-(f[1]-e[1])*(g[0]-e[0]))<1e-12)uv++;
 if(Math.max(M.dot(u,u),M.dot(v,v),M.len(M.sub(b,c))**2)/l>300)thin++;
 }
 if(bad||uv||rev||thin)console.log(file,{bad,uv,rev,thin});
 const outside=[];if(!part)throw Error(file);
 for(let i=0;i<=(body?0:96);i++){
 let state=pose(part,i/96,part.track?.jobs[0]);if(!state)continue;
 const {p,q,s}=state;
 assert([...p,...q,...s].every(Number.isFinite));
 let v=q.slice(0,3),w=q[3];
 for(let j=last+1;j<m.v.length;j++){
 const pt=m.v[j],x=pt[0]*s[0],y=pt[1]*s[1],z=pt[2]*s[2],a=v[1]*z-v[2]*y+w*x,b=v[2]*x-v[0]*z+w*y,c=v[0]*y-v[1]*x+w*z;
 const r=body?pt:[p[0]+x+2*(v[1]*c-v[2]*b),p[1]+y+2*(v[2]*a-v[0]*c),p[2]+z+2*(v[0]*b-v[1]*a)];if(out(r))outside.push(r);
 }
 }
 if(outside.length)console.log(file,outside.length,M.bounds({v:outside}));
 report[file]={triangles:m.tri.length,bad,rev,uv,thin,outside:outside.length};total+=m.tri.length;
 if(body&&id.startsWith("DP"))for(const port of require('../../../Tools/grid_layout.json').plans.find(p=>p.id===id).slots)if(!port.fluid)for(const a of [-1,1])assert(m.v.some(([x,y,z])=>Math.abs(x-(port.x-port.s*5))<.01&&Math.abs(y-port.y-a*95.677)<.01&&Math.abs(z-259.384)<.01));
 }
 console.log(id,total);
}
fs.writeFileSync(__dirname+'/report.json',JSON.stringify(report,null,2));


