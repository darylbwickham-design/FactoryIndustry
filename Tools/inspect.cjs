'use strict';
// Read only modular LOD0s dumped by the private commandlet. The viewer and
// offline render never look up or export any base-game mesh.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),z=require('node:zlib');
const root=path.resolve(__dirname,'..'),scratch=path.join(root,'.qa');
const loaded=process.argv.includes('--loaded'),early=process.argv.includes('--early')&&!loaded,draft=process.argv.includes('--candidate');
const revision=process.argv.includes('--trial')?'early/trial':'early';
const walk=process.argv.includes('--walk'),frame=process.argv.includes('--frame');
const links=process.argv.includes('--links');
const dump=path.join(scratch,draft?'before-ultra/IndustryInspection':'Author/Saved/IndustryInspection'),out=path.join(scratch,links?'links/preview':frame?'frame/preview':walk?'walk/preview':early||loaded?'early/preview':draft?'candidate':'inspection');
const code=path.join(root,'Source/FactoryIndustry/Private');
const json=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const rows=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
const tracks=rows(path.join(code,'WorksTracks.inl')).filter(l=>l.startsWith('{')).map(l=>l.slice(1,l.indexOf('}')).split(',').map(Number));
const parts=rows(path.join(code,'WorksMotion.inl')).filter(l=>l.startsWith('{')).map(l=>l.match(/(true|false), TEXT\("([^"]*)"\)/));
const pose=require('./inspect-pose.cjs');
const machines={};
const component=(key,name,mesh,p,q=[0,0,0,1],s=[1,1,1])=>{
    (machines[key]??=[]).push({name,mesh,p,q,s});
};
for(const line of rows(path.join(dump,'Components.txt'))){
    const [key,part,mesh,...args]=line.split('|'),a=args.map(Number);
    if(key!=='Fitting')component(key,part,mesh,a.slice(0,3),a.slice(3,7),a.slice(7));
}
if(draft){
    delete machines['Native.GeneratorBiomass_Automated'];
    for(const [id,k] of [['SampleCrusher','Crusher'],['Crucible','Furnace'],['Press','Press']]){
        machines[id]=machines[id].filter(o=>!/(BenchRail|Inlet|Outlet)/.test(o.name));
        component(id,'TransferCase','SM_FI_Mount'+k,[0,0,0]);
        for(const s of [-1,1])component(id,s>0?'BeltOutletTrim':'BeltInletTrim','SM_Port5Belt'+(s>0?'Out':'In'),
            [s*74.6,0,71.0464],[0,0,s<0?1:0,s<0?0:1],[.4,.4,.4]);
    }
}
const processes=json('.qa/process-map.json');
let counter=0;
for(const {id,tracks:local} of json('.qa/motion-audit.json')){
    for(const {part,kind,pivot,start,count} of local){
        const match=machines[id].find(o=>o.name===part);
        assert(match,id+' '+part);
        const [,hardware,list]=parts[counter++];
        const names=new Set(list.split('|').filter(Boolean));
        if(names.size){
            for(const row of processes.lib)if(row.id===id&&row.parts.includes(part))names.add(row.token);
            for(const row of processes.map)if(row.id===id&&row.parts.includes(part))names.add(row.job);
        }
        match.track={kind,pivot,hardware:hardware==='true',jobs:[...names],keys:tracks.slice(start,start+count)};
    }
}
const header=machines.Toolbench.find(v=>v.name==='Drive_Toolbench_41').track.jobs;
const spindle=machines.Toolbench.find(v=>v.name==='Drive_Toolbench_4').track.pivot;
for(const p of machines.Toolbench){
    if(p.name==='HeadingPlaten'||/^Drive_Toolbench_(4|6|40|41)$/.test(p.name))p.heading={header,spindle};
}
const fittings=(id,pin,yaw,depth,pipe,output,native=false)=>{
    const a=yaw*Math.PI/180;
    const p=[pin[0]+depth*Math.cos(a),pin[1]+depth*Math.sin(a),pin[2]-(native&&!pipe?72.384:0)];
    const q=[0,0,Math.sin(a/2),Math.cos(a/2)];
    for(const part of [pipe?'FieldSeal':'FieldGuide',pipe?'Port5Collar':'Port5Lining','Port5'+(pipe?'Pipe':'Belt')+(output?'Out':'In')])
        if(!native||part!=='Port5Lining')component(id,part,'SM_'+part,p,q);
};
const roles=Object.fromEntries([...fs.readFileSync(path.join(code,'IndustryNativeRoles.inl'),'utf8')
    .matchAll(/\{TEXT\("Desc_(\w+)_C"\),TEXT\("([^"]+)"\).+?,\{([\d,]+)\}\}/g)]
    .map(([,desc,key,lanes])=>[key,{desc,lanes:lanes.split(',').map(Number)}]));
for(const {id,slots} of json('Tools/grid_layout.json').plans){
    if(!slots?.length)continue;
    const role=roles[id],alias=role?'Stock.'+role.desc:'';
    if(role)machines[alias]=machines[id].slice();
    for(const port of slots){
        const args=[port.pin,port.yaw,port.trim,port.fluid,port.s>0];
        fittings(id,...args);
        if(!role)continue;
        if(role.lanes[2*Number(port.fluid)+Number(port.s>0)]-->0)fittings(alias,...args);
        else{
            const a=port.yaw*Math.PI/360;
            component(alias,'Sealed','SM_FI_Blank'+(port.fluid?'Pipe':'Belt'),port.pin,[0,0,Math.sin(a),Math.cos(a)]);
        }
    }
}
const services=json('Developer/native-ports.json');
for(const {key,drive} of json('.qa/foundry/index.json').filter(r=>r.drive)){
    const name=key.slice(3,-6),id='Native.'+name;
    const target=machines[id].find(p=>p.name.endsWith('_Drive'));
    
    target.drive=drive;
    component(id,'Status','SM_FieldLens',[...drive.lens.slice(0,2),drive.lens[2]+68]);
    for(const {pin,yaw,lane} of services[name]||[])fittings(id,pin,yaw,lane>=2?-14:-63.5,lane>=2,lane%2,true);
}
assert.equal(Object.keys(machines).length,108);
assert.equal(counter,1129);
const art=path.resolve(__dirname,'../../../Reference/PreGrid/mods/OvertimeDev/Tools/Art');
process.env.HW_ART6=out;
const {X,Y,Z,O,add,mul,cross,dot,sub}=require(path.join(art,'mesh.cjs'));
const {render}=require(path.join(art,'studio.cjs')),{make,png}=require(path.join(art,'finish.cjs'));
const atlas=make(false);
fs.mkdirSync(out,{recursive:true});
function info(bytes){
    const n=bytes.readUInt32LE(),size=bytes.readUInt32LE(4),base=bytes.byteOffset;
    assert.equal(8+n*32+size*4,bytes.byteLength);
    const a=new Float32Array(bytes.buffer,base+8,n*8),idx=new Uint32Array(bytes.buffer,base+8+n*32,size);
    return {n,a,idx};
}
function view(item,data,t,job,m){
    const state=pose(item,t,job);
    if(!state)return;
    const {p,q,s}=state,vector=q.slice(0,3),w=q[3];
    const rotate=v=>add(v,mul(cross(vector,add(cross(vector,v),mul(v,w))),2));
    const {n,a,idx}=info(data),base=m.v.length;
    for(let i=0;i<n;i++){
        const j=i*8;
        m.v.push(add(p,rotate([a[j]*s[0],a[j+1]*s[1],a[j+2]*s[2]])));
        m.n.push(rotate([a[j+3],a[j+4],a[j+5]]));
        m.uv.push([a[j+6],a[j+7]]);
    }
    // Use the actual vertex normals to resolve Unreal's face winding.
    for(let j=0;j<idx.length;j+=3){
        const i=base+idx[j],u=base+idx[j+1],v=base+idx[j+2];
        m.tri.push(dot(cross(sub(m.v[u],m.v[i]),sub(m.v[v],m.v[i])),m.n[i])<0?[i,u,v]:[i,v,u]);
    }
}
// A candidate is assembled from CAD plus previously loaded parts. Only a
// commandlet rerun can produce a verified current assembly.
const newParts=new Set(json('.qa/foundry/index.json').map(p=>'SM_'+p.key));
function geometry(key){
    const override=path.join(scratch,links&&key.startsWith('SM_FI_Walk_')?'walk':frame?'frame':revision,'Raw',key+'.json');
    if(!((early||frame&&!loaded)&&fs.existsSync(override))&&(!draft||!newParts.has(key)))return fs.readFileSync(path.join(dump,key+'.bin'));
    const plant=/^SM_FI_Generator(Coal|Fuel|Nuclear)/.test(key);
    const {v,n,uv,tri}=early||frame?JSON.parse(fs.readFileSync(override)):json('.qa/'+(plant?'pilot':'foundry')+'/Raw/'+key+'.json');
    const b=Buffer.allocUnsafe(8+v.length*32+tri.length*12);
    b.writeUInt32LE(v.length);b.writeUInt32LE(tri.length*3,4);
    for(let i=0;i<v.length;++i){
        const row=[...v[i],...n[i],...uv[i]];
        for(let k=0;k<8;k++)b.writeFloatLE(row[k],8+i*32+4*k);
    }
    let j=8+v.length*32;
    for(const face of tri)for(const i of face){b.writeUInt32LE(i,j);j+=4;}
    return b;
}
const single=process.argv.slice(2).filter(a=>!a.startsWith('-'));
const inspect=json('Developer/machine-checks.json');
const catalogue=[];
for(const [id,group] of Object.entries(machines)){
    if(single.length&&!single.includes(id))continue;
    const base=id.startsWith('Stock.')?Object.keys(roles).find(k=>roles[k].desc===id.slice(6)):id;
    if(early&&fs.existsSync(path.join(scratch,'early',base+'.tracks.json'))){
        for(const r of json('.qa/early/'+base+'.tracks.json'))group.find(c=>c.name===r.part).track.keys=r.keys;
    }
    const native=processes.map.filter(r=>r.id===base).map(r=>r.job);
    const jobs=[...new Set(native.concat(id.startsWith('Stock.')?[]:group.flatMap(c=>c.track?.jobs||[])))];
    const v={v:[],tri:[],n:[],uv:[],atlas},buffers={},variants=jobs[0]||'';
    const moving=group.some(c=>c.track||c.drive||['JawA','PressDie','Trunnion','CuttingFlight'].includes(c.name));
    let total=0;
    for(const item of group){
        assert(/^SM_\w+$/.test(item.mesh));
        const bytes=geometry(item.mesh);
        const {a,idx,n}=info(bytes);
        assert(idx.every(i=>i<n)&&a.every(Number.isFinite),item.mesh);
        total+=idx.length/3;
        if(!buffers[item.mesh])buffers[item.mesh]=z.gzipSync(bytes,{level:1}).toString('base64');
        view(item,bytes,Number(process.env.FI_PHASE||.51),process.env.FI_JOB||variants,v);
    }
    const bounds=[...O,...O].map((_,j)=>v.v.reduce((r,b)=>j<3?Math.min(b[j],r):Math.max(b[j-3],r),j<3?Infinity:-Infinity));
    assert(bounds.every(Number.isFinite),id);
    for(let i=0;i<=120;i++)for(const item of group){
        const f=pose(item,i/120,variants);
        if(f)assert([...f.p,...f.q,...f.s].every(Number.isFinite),id);
    }
    if(!process.argv.includes('--no-render')){
        const W=624;
        for(const sign of [-1,1]){
            const target=path.join(out,id+(sign===1?'-rear':'-front')+'.png');
            fs.writeFileSync(target,png(W,W,render(v,W,[sign*1.65,sign*.99,.79],1,.925)));
        }
    }
    const entry={id,draft:draft||early,bounds,total,moving,job:variants,count:group.length,check:inspect[id]?.[1]||''};
    catalogue.push(entry);
    fs.writeFileSync(path.join(out,id+'.js'),'inspect('+JSON.stringify({...entry,group,jobs,buffers})+');');
    console.log(id,group.length,total);
}
if(!single.length)fs.writeFileSync(path.join(out,'catalogue.json'),JSON.stringify(catalogue,null,2));
