const {ids,load,M,ref,old,art}=require('./util.cjs'),fs=require('fs');
const {render}=require(art+'/studio.cjs'),{png}=require(art+'/finish.cjs'),pose=require('../../../Tools/inspect-pose.cjs');
const ranges=[[-203,-446,691,274,.69],[ -349,0,649,296,.29],[88,-341,616,412,.637],[80,-40,731,412,.644],[200,-284,633,423,.639],[68,-73,736,415,.647],[0,-275,691,513,.34],[-51,-14,777,529,.38],[-54,-140,731,390,.43],[-362,-33,2440,325,.38],[-381,-31,1470,250,.38],[-398,-30,790,280,.38],[-55,0,790,330,.24],[-203,-446,505,310,.81]];
for(let j of process.argv.slice(2).map(Number)){
const id=ids[[0,1,2,3,4,5,6,7,8,2,4,7,3,0][j]],d=load(id,'early/preview'),m=M.blank();
const [x,y,z,r,t]=ranges[j];
for(let part of d.group){
 const p=pose(part,id==='Castingwheel'&&part.track?.keys?.length===2765?t/12:t,d.job);
 if(!p||Math.min(...p.s)<.001)continue;
 const a=old(d,part.mesh),rot=v=>M.add(v,M.mul(M.cross(p.q,M.add(M.cross(p.q,v),M.mul(v,p.q[3]))),2));
 for(let i=0;i<a.v.length;i++)a.v[i]=M.add(p.p,rot(a.v[i].map((v,k)=>v*p.s[k])));
 a.tri=a.tri.filter(f=>f.every(i=>Math.max(...M.sub(a.v[i],[x,y,z]).map(Math.abs))<=r));
 if(!a.tri.length)continue;
 const c=ref.compact(a);c.n=c.n.map(rot);M.merge(m,c);
}
const w=680,dir=j>=9&&j<=11?[-.75,-1.5,.84]:j===1?[.55,-1.2,1.37]:[.94,-1.65,1.05];
fs.writeFileSync(__dirname+'/'+j+'.png',png(w,w,render(m,w,dir,1,.95)));
console.log(j,id,m.tri.length);
}

