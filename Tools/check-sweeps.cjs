'use strict';
// Run deterministic checks on the actual phases, not a small set of key stills.
// Frame interpolation is shared with the inspection player. This is a geometric
// first pass, not a substitute for a powered build, clearance or collision tests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),pose=require('./inspect-pose.cjs');
const qa=path.resolve(__dirname,'../.qa'),read=f=>fs.readFileSync(path.join(qa,f),'utf8');
const frame=process.argv.includes('--frame');
const revision=frame||process.argv.includes('--early');
const links=process.argv.includes('--links');
const review=links?'links/preview/':frame?'frame/preview/':revision?'early/preview/':'inspection/';
const result=links?'links/':frame?'frame/':revision?'early/':'';
const asset=f=>frame&&fs.existsSync(path.join(qa,'frame/Raw',f+'.json'))?'frame/Raw/'+f+'.json':
    revision&&fs.existsSync(path.join(qa,'early/Raw',f+'.json'))?
    'early/Raw/'+f+'.json':'foundry/Raw/'+f+'.json';
const map=JSON.parse(read('process-map.json')).map;
const tests=[],units=[];
function verify(id,result,detail=''){
    tests.push({id,result:Boolean(result),detail});
    if(!result)console.log('FAIL',id,detail);
}
const plan=require('./grid_layout.json').plans;
const motion=JSON.parse(read('motion-audit.json'));
const part=(id,num)=>motion.find(u=>u.id===id).tracks.find(t=>t.part==='Drive_'+id+'_'+num);
const raw=f=>JSON.parse(read(asset('SM_'+f)));
function body(id){
    const name=plan.find(p=>p.id===id).name;
    const file=asset(name);
    const main=fs.existsSync(path.join(qa,file))?JSON.parse(read(file)):require('./body-stock.cjs').load(name);
    const service='FI_Service_'+id;
    if(fs.existsSync(path.join(qa,'foundry/Raw/SM_'+service+'.json')))return [main,raw(service)];
    return [main];
}
function checkStatic(items,id,test){
    let hits=0,first;
    const sample=(x,y,z)=>{if(test(x,y,z)){++hits;first??=[x,y,z];}};
    for(const {v,tri} of items){
        for(const p of v)sample(...p);
        for(const [i,j,k] of tri){
            const a=v[i],b=v[j],c=v[k];
            sample((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3);
        }
    }
    verify(id,!hits,{hits,first});
}
for(const [id,indices] of [['DPClinkerCooler',[5,6]],['DPAirCondenser',[4,5,6,7]],['Hearth',[3]],['DPAnnealingLehr',[7]]]){
    const items=body(id);
    for(const i of indices){
        const {part:name,pivot:[x,y,z]}=part(id,i),{v}=raw(name);
        const radius=Math.max(...v.map(p=>Math.hypot(p[0],p[1])));
        const min=z+Math.min(...v.map(p=>p[2])),max=z+Math.max(...v.map(p=>p[2]));
        checkStatic(items,name+' fan cylinder',(a,b,c)=>c>min&&c<max&&Math.hypot(a-x,b-y)<radius-.02);
    }
    if(id==='DPClinkerCooler'){
        const gate=part(id,4),grate=part(id,7);
        checkStatic(items,'Chute gate',(x,y,z)=>x>gate.lo[0]-66&&x<gate.hi[0]+66&&Math.abs(y)<60.5&&Math.abs(z-gate.pivot[2])<7.49);
        checkStatic(items,'Grate car',(x,y,z)=>x>grate.lo[0]-79&&x<grate.hi[0]+79&&Math.abs(y)<154*grate.scaleMax[1]&&z>grate.lo[2]-39+.001&&z<grate.hi[2]+34);
        verify('Independent blower rims',part(id,6).pivot[0]-part(id,5).pivot[0]>232);
    }
}
checkStatic(body('Toolbench'),'Centre pallet path',(x,y,z)=>Math.abs(x)<51&&Math.abs(y)<300&&z>=393&&z<422);
checkStatic(body('DPTimberSplitter'),'Saw sweep',(x,y,z)=>Math.abs(y)<=3.71&&Math.hypot(x-10,z-757)<159.5);
if(!process.argv.includes('--geometry')){
    let stock=0;
    const mappings=require('../../../QA/factory-building-mappings-corrected.json').filter(r=>r.machine_id);
    const mapped=new Map(mappings.map(r=>['Stock.'+r.vanilla_id.slice(5,-2),r.machine_id]));
    const traces=[];
    const names=JSON.parse(read(review+'catalogue.json'));
    for(const {id} of names){
        const js=read(review+id+'.js');
        const item=JSON.parse(js.slice(js.indexOf('(')+1,js.lastIndexOf(')')));
        const {group,jobs}=item;
        let samples=0,active=0;
        const candidates=group.filter(p=>p.track||p.drive||/^(Jaw|PressDie|WorkBlank|Trunnion|CuttingFlight|CastStream|OreFeed)/.test(p.name));
        const native=map.filter(m=>m.id===id);
        for(const r of native){
            assert(jobs.includes(r.job)&&r.parts.length,r.job);
            for(const key of r.parts){
                const p=group.find(v=>v.name===key);
                assert(p&&p.track&&(p.track.hardware||!p.track.jobs.length||p.track.jobs.includes(r.job)),r.job+' '+key);
            }
            stock++;
        }
        // Exercise the actual stock variants separately. Only declared
        // workpieces of each producer may appear in its production cycle.
        if(mapped.has(id)){
            const base=mapped.get(id);
            const selected=map.filter(m=>m.id===base);
            assert(selected.length>0);
            assert.deepEqual(new Set(jobs),new Set(selected.map(m=>m.job)),id);
            for(const {job,parts} of selected){
                const visible=new Set();
                let checks=0;
                for(const p of candidates){
                    if(!p.track)continue;
                    const wanted=parts.includes(p.name);
                    if(!wanted&&(p.track.hardware||!p.track.jobs.includes(job)))continue;
                    for(let i=0;i<=240;i++){
                        const frame=pose(p,i/240,job);checks++;
                        if(!frame)continue;
                        assert([...frame.p,...frame.q,...frame.s].every(Number.isFinite),job);
                        assert(wanted,id+' '+job+' included unexpected '+p.name);
                        visible.add(p.name);
                    }
                    if(wanted)assert(visible.has(p.name),id+' '+job+' did not display '+p.name);
                }
                assert(visible.size&&parts.every(k=>visible.has(k)),job+' incomplete');
                traces.push({id,job,checks,visible:[...visible]});
            }
        }
        for(const p of candidates){
            let shown=0;
            const job=p.track?.jobs[0]||jobs[0]||'';
            const n=Math.max(240,2*(p.track?.keys.length||0));
            for(let i=0;i<=n;i++){
                const frame=pose(p,i/n,job);++samples;
                if(!frame)continue;
                if(![...frame.p,...frame.q,...frame.s].every(Number.isFinite))throw Error(id+' '+p.name+' '+i);
                shown++;
            }
            if(shown)active++;
        }
        if(id==='Hearth')for(const r of native){
            const work=group.filter(p=>/^Drive_Hearth_(8|9|10|11|12)$/.test(p.name));
            if(!r.parts.includes('Drive_Hearth_8'))continue;
            let ok=true,seen=0;
            for(let i=68;i<240;i++){
                const visible=work.map(p=>pose(p,i/368,r.job)).filter(Boolean);
                if(visible.length!==1 || (i>=159&&(visible[0]?.s[0]!==1||visible[0].heat<0)))ok=false;
                if(i>=159&&visible.length)seen++;
            }
            verify('Liquid to rigid solid '+r.job,ok&&seen===81,seen);
        }
        if(id==='DPTimberSplitter'){
            let last=-Infinity,ok=true,small=Infinity;
            const work=[5,6].map(k=>group.find(p=>p.name==='Drive_'+id+'_'+k));
            for(let i=0;i<=1920;i++){
                const [a,b]=work.map(p=>pose(p,i/1920,p.track.jobs[0]));
                if(!a||!b||a.p[0]<last||a.p[0]!==b.p[0]||a.p[1]!==-b.p[1]){ok=false;break;}
                last=a.p[0];
                const reach=Math.max(0,Math.abs(a.p[0]-10)-94);
                if(Math.hypot(reach,757-a.p[2]-50)<159.4)small=Math.min(small,b.p[1]+.02);
            }
            verify('Saw feed symmetric and clear of tooth width',ok&&last===316&&small>=3.7,small);
        }
        if(id==='Accelerator')for(const j of [7,8,9,10]){
            const tr=part(id,j);
            verify('Pulse '+j+' crosses both straights',tr.hi[0]-tr.lo[0]>1938&&tr.hi[1]-tr.lo[1]>=1036&&tr.visible>310);
        }
        units.push({id,samples,active,candidates:candidates.length,stockJobs:native.length});
    }
    assert.equal(traces.length,291);
    fs.writeFileSync(path.join(qa,result+'stock-cycles.json'),JSON.stringify(traces,null,2));
    console.log(traces.reduce((n,t)=>n+t.checks,0),'additional stock operation evaluations');
    assert.equal(stock,291);assert.equal(units.length,108);
    console.log(stock,'job selections,',units.length,'assemblies,',units.reduce((r,t)=>r+t.samples,0),'track evaluations');
}
fs.writeFileSync(path.join(qa,result+'sweep-check.json'),JSON.stringify({tests,units},null,2));
console.log(tests.length,'targeted clearance and timing checks');
assert(tests.every(t=>t.result));
