'use strict';
// Rebuild the visible body in place. Socket components, track origins, grid
// envelopes and the model-to-building transform come from the existing plan.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {plans,load}=require('./body-stock.cjs');
const code=path.resolve(__dirname,'../Source/FactoryIndustry/Private');
const access=fs.readFileSync(path.join(code,'WorksAccess.inl'),'utf8');
function landing(p){
    const key=access.split('TEXT("'+p.id+'")')[1]?.split('return;')[0];
    if(!key)return;
    const [,entry,plane]=key.match(/Frame,0,(-?\d+),(-?\d+),0,400/).map(Number);
    return {id:p.id,l:p.length,w:2*(11-plane),ports:[],entry};
}
const key=v=>v.map(x=>Math.round(x*100+.0001)).join(',');
const triangle=(a,b,c)=>[a,b,c].sort().join(';');
function cut(m,f){
    const target=new Set(),keys=f.v.map(key),min=[Infinity,Infinity,Infinity],max=min.map(v=>-v);
    for(const p of f.v)for(let i=0;i<3;++i){min[i]=Math.min(min[i],p[i]-.01);max[i]=Math.max(max[i],p[i]+.01);}
    for(const [i,j,k] of f.tri)target.add(triangle(keys[i],keys[j],keys[k]));
    const ids=m.v.map(p=>p.every((q,i)=>q>=min[i]&&q<=max[i])?key(p):null);
    const before=m.tri.length;
    m.tri=m.tri.filter(([a,b,c])=>!(ids[a]&&ids[b]&&ids[c]&&target.has(triangle(ids[a],ids[b],ids[c]))));
    return [before-m.tri.length,target.size];
}
// Connected shells, including seams split by a hard normal or UV boundary.
// A cut always removes complete solids. Never clip a triangle at a plane.
function shells(m,reject,onSelected){
    const ids=new Map(),parents=Int32Array.from(m.v,(_,i)=>i);
    function find(i){while(parents[i]!==i)i=parents[i]=parents[parents[i]];return i;}
    for(const [i,v] of m.v.entries()){
        const k=key(v);
        if(ids.has(k))parents[i]=ids.get(k);else ids.set(k,i);
    }
    for(const [a,b,c] of m.tri)parents[find(a)]=parents[find(b)]=find(c);
    const boxes=new Map();
    for(const t of m.tri){
        const root=find(t[0]);
        if(!boxes.has(root))boxes.set(root,[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
        const q=boxes.get(root);
        for(const i of t)for(let j=0;j<3;j++){q[j]=Math.min(q[j],m.v[i][j]);q[j+3]=Math.max(q[j+3],m.v[i][j]);}
    }
    const gone=new Set([...boxes].filter(([,b])=>reject(...b)).map(([i])=>i));
    if(onSelected){
        const vertices=new Set();
        for(const t of m.tri)if(gone.has(find(t[0])))for(const i of t)vertices.add(i);
        onSelected(vertices,gone.size);
        return;
    }
    m.tri=m.tri.filter(t=>!gone.has(find(t[0])));
}
function compact(m){
    const keep={v:[],n:[],uv:[],uv1:[],tri:[]},map=new Int32Array(m.v.length).fill(-1);
    for(const t of m.tri)keep.tri.push(t.map(i=>{
        if(map[i]<0){
            map[i]=keep.v.length;
            keep.v.push(m.v[i]);keep.n.push(m.n[i]);keep.uv.push(m.uv[i]);keep.uv1.push(m.uv1?.[i]||m.uv[i]);
        }
        return map[i];
    }));
    return keep;
}
module.exports=function refit(api,filter){
    const {M,art,asset}=api,walk=require(path.join(art,'access.cjs'));
    const stages=path.resolve(__dirname,'../.qa/foundry');
    const geometry=require('./mechanisms.cjs')(api);
    const decks=require('./decks.cjs')(api);
    for(const p of plans){
        if(filter?.length&&!filter.includes(p.id)||!p.slots.length)continue;
        const b=landing(p),plan=b?walk.layout(b):null;
        const body=load(p.name),count=body.tri.length;
        if(plan){
            assert.equal(plan.ladders[0][0],b.entry,p.id);
            const [n,total]=cut(body,M.extract(()=>walk.build(b)));
            if(n/total<.97)console.warn('deck',p.id,n,total);
        }
        const edits=geometry[p.id];
        function remove(fn){
            const [n,total]=cut(body,M.extract(fn));
            if(n/total<.97)console.warn('mechanism',p.id,n,total);
        }
        if(edits?.remove)edits.remove(remove,reject=>shells(body,reject));
        const result=compact(body);
        const extras=M.extract(()=>{
            if(plan)decks(p,plan);
            if(edits?.body)edits.body();
        });
        if(!extras.tri.length)continue;
        M.merge(result,extras);
        for(const v of extras.uv)result.uv1.push(v);
        asset(p.name.slice(3),result,null,true);
        console.log(p.id,'replaced',count-body.tri.length,'with',extras.tri.length);
    }
    if(!filter?.length)geometry.drives();
};
module.exports.landing=landing;
module.exports.cut=cut;
module.exports.compact=compact;
module.exports.shells=shells;
