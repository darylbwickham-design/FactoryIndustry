const fs=require('fs'),{shells}=require('../../Tools/refit.cjs'),z=require('zlib');
for(const arg of process.argv.slice(2)){
const [id,imin,jmin=450,imax=9999]=arg.split(':');
let [name,drive]=id.split('/'),p=require('../../Tools/grid_layout.json').plans.find(u=>u.id===name);
const source='.qa/foundry/Raw/'+p.name+'.json';
let m;
if(!drive)m=JSON.parse(fs.readFileSync(source));else{
let o;function inspect(v){o=v}
eval(fs.readFileSync('.qa/inspection/'+name+'.js','utf8'));
let b=z.gunzipSync(Buffer.from(o.buffers[Object.keys(o.buffers).find(k=>k.endsWith('_'+name+'_'+drive))],'base64')),n=b.readUInt32LE(0),a=new Float32Array(b.buffer,b.byteOffset+8,8*n),t=new Uint32Array(b.buffer,b.byteOffset+8+n*32,b.readUInt32LE(4));
m={v:Array.from({length:n},(_,i)=>Array.from(a.slice(8*i,8*i+3))),tri:Array.from({length:t.length/3},(_,i)=>Array.from(t.slice(3*i,3*i+3)))}
}
let list=[];shells(m,(a,b,c,x,y,z)=>{if(z>=jmin&&z<=imax&&Math.max(x-a,y-b,z-c)>=+imin)list.push([a,b,c,x,y,z].map(Math.round).join(','));return false});
console.log(id,[...new Set(list)].join(' '))}

