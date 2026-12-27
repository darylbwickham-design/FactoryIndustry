'use strict';
// Independent of the editor bounding boxes. Match the multiset of oriented
// source triangles, including duplicates, after rounding to the GPU format.
// Vertex reordering and cyclic triangle permutations are harmless.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const qa=path.join(__dirname,'../.qa'),home=path.join(qa,process.argv.includes('--walk')?'walk':process.argv.includes('--frame')?'frame':'early'),dump=path.join(qa,'Author/Saved/IndustryInspection');
const list=JSON.parse(fs.readFileSync(path.join(home,'index.json'))),report=[];
for(const {name,triangles} of list){
 const {v,tri}=JSON.parse(fs.readFileSync(path.join(home,'Raw',name+'.json')));
 const b=fs.readFileSync(path.join(dump,name+'.bin')),n=b.readUInt32LE(),k=b.readUInt32LE(4);
 assert.equal(8+n*32+k*4,b.length);
 const point=new Float32Array(b.buffer,b.byteOffset+8,n*8),raw=new Uint32Array(b.buffer,b.byteOffset+8+n*32,k);
 const table=new Map(),ledger=new Map();
 const id=(x,y,z)=>{const key=Math.fround(x)+','+Math.fround(y)+','+Math.fround(z);if(!table.has(key))table.set(key,table.size);return table.get(key)};
 const a=Uint32Array.from(v,p=>id(...p)),m=table.size,loaded=Uint32Array.from({length:n},(_,i)=>id(point[i*8],point[i*8+1],point[i*8+2]));
 const stride=table.size;
 assert(Number.isSafeInteger(stride*stride*stride));
 const key=(x,y,z)=>x<y&&x<z?(x*stride+y)*stride+z:y<z?(y*stride+z)*stride+x:(z*stride+x)*stride+y;
 for(const [x,y,z] of tri){
    const h=key(a[x],a[y],a[z]);
    ledger.set(h,(ledger.get(h)??0)+1);
 }
 let extra=0,reverse=0;
 for(let j=0;j<k;j+=3){
    const x=loaded[raw[j]],y=loaded[raw[j+1]],z=loaded[raw[j+2]],h=key(x,y,z);
    const count=ledger.get(h);
    if(count)ledger.set(h,count-1);
    else if(ledger.get(key(x,z,y)))reverse++;
    else extra++;
 }
 const missing=[...ledger.values()].reduce((x,y)=>x+y,0);
 const row={name,triangles,otherPositions:table.size-m,extra,reverse,missing};
 report.push(row);
}
const bad=report.filter(r=>r.extra||r.missing||r.reverse||r.otherPositions);
console.log('Meshes checked',report.length,'oriented triangles',report.reduce((n,r)=>n+r.triangles,0),'differences',bad.length,bad.slice(0,3));
fs.writeFileSync(path.join(home,'editor-topology.json'),JSON.stringify(report,null,2));
assert.equal(bad.length,0);

