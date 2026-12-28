const fs=require('fs'),z=require('zlib'),refit=require('../../../Tools/refit.cjs');
for(const arg of process.argv.slice(2)){
 const [id,...ns]=arg.split(',');
 const g=JSON.parse(fs.readFileSync('.qa/inspection/'+id+'.js','utf8').slice(8,-2));
 for(const p of g.group.filter(p=>ns.includes(p.name.split('_').at(-1)))){
 const b=z.gunzipSync(Buffer.from(g.buffers[p.mesh],'base64')),l=b.readUInt32LE(),m={v:[],tri:[]};
 for(let j=0;j<l;j++)m.v.push([0,1,2].map(i=>b.readFloatLE(8+j*32+i*4)));
 for(let i=8+32*l;i<b.length;i+=12)m.tri.push([0,1,2].map(k=>b.readUInt32LE(i+k*4)));
 const parts=[];refit.shells(m,(...r)=>{if(Math.max(...r.slice(3).map((v,i)=>v-r[i]))>=18)parts.push(r.map(v=>+v.toFixed(1)));return false});
 console.log(id,p.name,parts.length,parts.slice(0,18).map(r=>r.join(' ')).join('\n'));
 }
}
