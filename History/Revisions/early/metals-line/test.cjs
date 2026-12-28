const u=require('./util.cjs'),{ids,load,M,old,ref}=u,pose=require('../../../Tools/inspect-pose.cjs'),assert=require('assert').strict;
const fs=require('fs'),plans=require('../../../Tools/grid_layout.json').plans;
const vol=fs.readFileSync('Source/FactoryIndustry/Private/WorksVolumes.inl','utf8');
for(const id of ids){
 const limits=vol.split('TEXT("'+id+'")')[1].split('return;')[0].split('\n').filter(s=>s.includes(' Add(')).map(s=>s.split('(')[1].split(')')[0].split(',').map(Number));
 const model=load(id,'early/preview'),orig=load(id),src=JSON.parse(fs.readFileSync('.qa/early/Raw/'+plans.find(p=>p.id===id).name+'.json'));
 const base=u.getBody(id),prior=new Set(base.v.map(v=>v.join())),extra=src.v.filter(v=>!prior.has(v.join()));
 const parts=model.group.filter(p=>p.track&&p.track.keys.length),get=(i,t)=>pose(parts.find(x=>x.name==='Drive_'+id+'_'+i),id==='Castingwheel'&&i<=8?t/12:t,model.job);
 let total=0,bad=[];
 const inside=([x,y,z])=>limits.some(([l,b,c,h,u,m])=>x>=l&&x<=h&&y>=b&&y<=u&&z>=c&&z<=m);
 for(let p of parts){
  const a=orig.group.find(o=>o.name===p.name).track;
  assert.deepEqual(p.track.pivot,a.pivot);assert.equal(a.keys.length,p.track.keys.length);total+=a.keys.length;
  if(!p.name.startsWith('Drive'))assert.deepEqual(a.keys,p.track.keys);
  for(let k of p.track.keys)assert(Math.abs(Math.hypot(...k.slice(3,7))/32767-1)<.001);
  const file='.qa/early/Raw/SM_'+p.name+'.json';
  if(!p.name.startsWith('Drive')||!fs.existsSync(file))continue;
  const m=JSON.parse(fs.readFileSync(file)),unique=Array.from(new Set(m.v.map(v=>v.join()))).map(v=>v.split(',').map(Number));
  let out=0;
  for(let i=0;i<=96;i++){
   const P=get(+p.name.split('_').pop(),i/96);if(!P||Math.min(...P.s)<.001)continue;
   const q=P.q;
   for(let v of unique){
    const a=v.map((x,k)=>x*P.s[k]);
    const t=M.add(P.p,M.add(a,M.mul(M.cross(q,M.add(M.cross(q,a),M.mul(a,q[3]))),2)));
    if(!inside(t)){if(!out++)bad.push([p.name,t.map(Math.round)]);}
   }
  }
 }
 const outside=extra.filter(v=>!inside(v));
 for(let j=0;j<960;j++){
  const t=j/960;
  if(/Converter/.test(id)){
   const a=get(8,t),b=get(4,t);
   assert.deepEqual(a.q,[0,0,0,1]);assert(Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1])<.01);
   if(get(6,t))assert(Math.abs(b.q[1]-Math.sin(.912/2))<.0001);
  }
  if(id==='Melttower'){
   const pour=get(11,t),pool=get(13,t);
   if(pour)assert(Math.abs(pour.p[2]-264*pour.s[2]-pool.p[2]-68*pool.s[2])<.05);
  }
  if(id==='Castingwheel'){
   const pour=get(11,t),gate=get(3,t);
   if(pour)assert(Math.abs(gate.q[1]-Math.sin(.31/2))<.001);
  }
 }
 console.log(id,total,'keys, extra static outside',outside.length,outside[0]||'',bad);
}
