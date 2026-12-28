const fs=require('fs'),z=require('zlib');
for(let id of process.argv.slice(2)){
 let o;function inspect(r){o=r}
 eval(fs.readFileSync('.qa/inspection/'+id+'.js','utf8'));
 let fields=[];
 for(const {name,mesh,p,track} of o.group){
   if(!track||track.kind===2||track.kind===4)continue;
   let b=z.gunzipSync(Buffer.from(o.buffers[mesh],'base64')),n=b.readUInt32LE(0),a=new Float32Array(b.buffer,b.byteOffset+8,8*n);
   let mn=[1e9,1e9,1e9],mx=mn.map(x=>-x);
   for(let i=0;i<n;i++)for(let j=0;j<3;j++){let h=a[8*i+j];mn[j]=Math.min(mn[j],h);mx[j]=Math.max(mx[j],h)}
   const {keys:k,pivot:v}=track;
   let range=v.map((_,j)=>{let t=k.filter(x=>x[7]>8).map(x=>x[j]/32);return Math.round(Math.max(...t)-Math.min(...t))})
   const lbl=mesh.match(/_(\d+)$/)?.[1]||name;
   fields.push(lbl+'@'+v.map(Math.round)+'('+mx.map((x,i)=>Math.round(x-mn[i]))+')'+(range.some(Boolean)?'~'+range:'')+(k.some(t=>t[7]<9)?'!':''));
 }
 console.log(id,o.bounds.map(Math.round).join(','),fields.join(' '));
}
