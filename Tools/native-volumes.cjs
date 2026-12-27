'use strict';
// Independent measured clearance. Native boxes are read from the SDK audit.
// Keep the original categories and transforms. Test each rigid drive at
// 48 phases rather than accepting the untransformed asset's local bounds.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const qa=path.resolve(__dirname,'../.qa'),folder=path.join(qa,process.argv.includes('--pilot')?'pilot':'foundry');
const rows=JSON.parse(fs.readFileSync(path.join(folder,'index.json')));
const source=fs.readFileSync(path.join(qa,'Author/Saved/IndustryNativeVolumes.txt'),'utf8').split(/\r?\n/).map(s=>s.split('|'));
const failures=[],report=[];
for(const {key,drive} of rows.filter(t=>t.drive)){
    const id=key.slice(3,-6),boxes=source.filter(b=>b[0]==='Native.'+id).map(t=>t.slice(1).map(Number));
    assert(boxes.length,id);
    const valid=(x,y,z)=>boxes.some(([a,b,c,d,e,f])=>x>=a-.002&&y>=b-.002&&z>=c-.002&&x<=d+.002&&y<=e+.002&&z<=f+.002);
    for(const moving of [false,true]){
        const part=moving?key:key.slice(0,-6);
        const {v,tri}=JSON.parse(fs.readFileSync(path.join(folder,'Raw/SM_'+part+'.json')));
        const miss=[],n=moving?48:1;
        let total=0;
        for(let i=0;i<n;i++){
            const angle=i*Math.PI*2/n,s=Math.sin(angle),c=Math.cos(angle);
            const index=drive.axis.indexOf(1),j=(index+1)%3,k=(index+2)%3;
            function test(p){
                let pos=p;
                if(moving){
                    pos=drive.origin.slice();
                    if(drive.stroke){
                        pos[index]+=drive.stroke*s;
                        for(let u=0;u<3;u++)pos[u]+=p[u];
                    }else{
                        pos[index]+=p[index];pos[j]+=p[j]*c-p[k]*s;pos[k]+=p[k]*c+p[j]*s;
                    }
                }
                total++;
                if(!valid(...pos))miss.push(pos);
            }
            for(const p of v)test(p);
            if(!moving)for(const [a,b,c] of tri)test(v[a].map((x,h)=>(x+v[b][h]+v[c][h])/3));
        }
        report.push({part,phases:n,samples:total,outside:miss.length});
        if(miss.length){
            const clusters={};
            for(const [x,y,z] of miss){
                const id=[x,y,z].map(q=>Math.round(q/125)).join();
                clusters[id]??=[x,y,z,x,y,z];
                const m=clusters[id];[x,y,z].forEach((a,k)=>{m[k]=Math.min(a,m[k]);m[k+3]=Math.max(a,m[k+3]);});
            }
            failures.push(part);
            console.log(part,miss.length,Object.values(clusters).map(t=>t.map(Math.round).join(',')).slice(0,14).join('; '));
        }
    }
}
fs.writeFileSync(path.join(folder,'volume-sweep.json'),JSON.stringify(report,null,2));
assert.equal(report.length,18);
assert.equal(failures.length,0,failures.join());
console.log('Nine native bodies plus 48 poses per drive within measured SDK box unions. '+report.reduce((n,r)=>n+r.samples,0)+' samples.');
