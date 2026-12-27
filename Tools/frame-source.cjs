'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const api=require('./foundry.cjs'),{M}=api;
const refit=require('./refit.cjs'),{plans,load}=require('./body-stock.cjs');
const stock=require(path.join(api.art,'access.cjs')),old=require('./decks.cjs')(api);
const base=path.resolve(__dirname,'../.qa'),work=path.join(base,'frame');
fs.mkdirSync(path.join(work,'Raw'),{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function original(name){
 const f=fs.readFileSync(path.join(base,'before-ultra/IndustryInspection',name+'.bin'));
 const n=f.readUInt32LE(),nt=f.readUInt32LE(4),v=new Float32Array(f.buffer,f.byteOffset+8,n*8),i=new Uint32Array(f.buffer,f.byteOffset+8+n*32,nt);
 const pick=(k,j)=>Array.from({length:n},(_,t)=>Array.from(v.subarray(8*t+k,8*t+j)));
 return {v:pick(0,3),n:pick(3,6).map(M.unit),uv:pick(6,8),tri:Array.from({length:nt/3},(_,t)=>Array.from(i.subarray(t*3,t*3+3)))};
}
function source(p){
 const b=refit.landing(p),plan=b?stock.layout(b):null;
 const src=['early','foundry'].map(d=>path.join(base,d,'Raw',p.name+'.json')).find(f=>fs.existsSync(f));
 const m=src?JSON.parse(fs.readFileSync(src)):original(p.name);
 const count=m.tri.length;
 let deck;
 if(plan){
    deck=M.extract(()=>p.id==='HighMast'?stock.build(b):old(p,plan));
    if(p.id==='HighMast')deck.v=deck.v.map(p=>p.map(Math.fround));
    const [n,want]=refit.cut(m,deck);
    assert(n>=want*.999,p.id+' incomplete old deck match '+n+'/'+want);
 }
 return {plan,deck,body:refit.compact(m),count};
}
module.exports={plans,M,base,work,source,hash};
if(require.main===module)for(const p of plans)if(refit.landing(p))source(p);

