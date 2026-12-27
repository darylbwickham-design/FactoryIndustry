'use strict';
// Second stage of the early-game pass. Read the original or primary refit,
// never yesterday's output. Emit a tight list for the private editor.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),qa=path.join(root,'.qa'),out=path.join(qa,process.argv.includes('--trial')?'early/trial':'early'),raw=path.join(out,'Raw');
const transfer=require('./transfer.cjs');
const refit=require('./refit.cjs'),api={...require('./foundry.cjs'),compact:refit.compact,shells:refit.shells};
const plans=require('./grid_layout.json').plans,baseline=require('./body-stock.cjs');
const code=path.join(root,'Source/FactoryIndustry/Private/WorksTracks.inl');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const index=new Set(JSON.parse(read(path.join(qa,'foundry/index.json'))).map(p=>'SM_'+p.key));
const rows=read(code).split(/\r?\n/),offset=rows.findIndex(l=>l.startsWith('{'));
const audit=JSON.parse(read(path.join(qa,'motion-audit.json')));
const stock='Breaker Hearth Rollstand Toolbench Fittingtable Shaker MineHead DPTimberSplitter Kiln DPWorkshopBench Alloypot Mixer DPMechanicalAssembler DPCoilWinder'.split(' ');
const hot='DPForgingHammer DPWheelLathe DPTunnelKiln DPClinkerCooler DPContinuousCaster DPFibreGrader'.split(' ');
const web='DPFloatBath DPAnnealingLehr DPPaperMill DPRubberCalender DPFibreBushing'.split(' ');
const lines={'hot-line':hot,'web-handling':web,'metals-line':'Melttower Castingwheel DPBlastFurnace DPSteelConverter DPMatteSmelter DPCopperConverter DPCokeOvenBattery DPGlassFurnace DPSlagGranulator'.split(' '),
    'works-line':'Still Washdeck Cylindermill RidgeRotor HighMast Settler Preheater Fractionator Reactor Accelerator Transmuter Boiler SteamTurbine Ropeway'.split(' '),
    'process-plant':'DPLimeSlaker DPCementMill DPPrecastBed DPPropagationNursery DPFilterPress DPSettlingTank DPGasScrubber DPTarStill DPRecoveryBoiler DPProcessReactor DPAcidPlant DPSolventStill DPPulpDigester DPFeedHeater DPFractionatingColumn DPAirCompressor DPAirCondenser DPSurfaceCondenser DPCoolingTower DPPressureSwingSeparator'.split(' '),
    'assembly-line':'Gantry Cleanbench Wetassembly Imprinter Filler OilMill DPPrecisionAssembler DPCalibrationBench DPEtchingLine DPElectrolyticRecoveryCell DPTransportWorkshop DPRailServiceDepot'.split(' ')};
stock.push(...Object.values(lines).flat());
assert.deepEqual([...stock].sort(),plans.map(p=>p.id).sort());
const subset=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const ids=subset.length?subset:stock;
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const all=[],changes=[];
const preserve=process.argv.includes('--motion-only');
fs.mkdirSync(raw,{recursive:true});
function record(id,name,m){
    assert(/^SM_\w+$/.test(name)&&!all.some(s=>s.name===name),name);
    const file=path.join(raw,name+'.json'),{v,n,uv,tri}=m;
    assert(v.length===n.length&&v.length===uv.length&&tri.length>0,name);
    let uv1=m.uv1?.slice(0,v.length)||[];
    for(let i=uv1.length;i<v.length;i++)uv1.push(uv[i]);
    for(let i=0;i<v.length;i++)assert(v[i].every(Number.isFinite)&&uv[i].every(Number.isFinite)&&uv1[i].every(Number.isFinite)&&Math.abs(Math.hypot(...n[i])-1)<.002,name+' vertex '+i);
    const {sub,len,cross}=api.M;
    for(let t of tri){
        let [a,b,c]=t.map(i=>v[i]);
        assert(len(cross(sub(b,a),sub(c,a)))>1e-8,name+' collapsed face '+t);
    }
    const data=JSON.stringify({v,n,uv,uv1,tri});
    if(preserve)assert.equal(digest(fs.readFileSync(file)),digest(data),name+' requires reimport');
    else fs.writeFileSync(file,data);
    all.push({id,name,triangles:tri.length,sha256:digest(data)});
}
for(const id of ids){
    assert(stock.includes(id),id);
    const p=plans.find(t=>t.id===id);
    const source={Rollstand:'rolling-line',Toolbench:'machine-shop'}[id]||Object.keys(lines).find(k=>lines[k].includes(id))||'early-machines';
    const edit=require('./'+source+'.cjs')(api,p);
    const main=edit.service?'SM_FI_Service_'+id:p.name;
    const bridge=transfer.routes[id]&&transfer.build(api,p);
    const service='SM_FI_Service_'+id;
    if(bridge&&!edit.service&&index.has(service)){
        const frame=JSON.parse(read(path.join(qa,'foundry/Raw',service+'.json')));
        api.M.merge(frame,bridge);
        record(id,service,frame);
    }
    if(edit.body){
        const base=index.has(main)?JSON.parse(read(path.join(qa,'foundry/Raw',main+'.json'))):baseline.load(main);
        const old=base.tri.length;
        edit.body(base);
        if(bridge&&(edit.service||!index.has(service)))api.M.merge(base,bridge);
        record(id,main,base);
        console.log(id,main,old,'=>',base.tri.length,'triangles');
    }
    for(const [name,mesh] of Object.entries(edit.drives?.()||{})){
        assert(name.startsWith('SM_Drive_'+id+'_')||name.startsWith('SM_Feed0_'+id+'_')||name.startsWith('SM_Goods0_'+id+'_'),name);
        record(id,name,mesh);
    }
    const local=audit.find(p=>p.id===id).tracks.filter(t=>t.count>0);
    const data=local.map(({part,start,count,pivot})=>({part,pivot,start,keys:rows.slice(start+offset,start+offset+count).map(l=>l.slice(1,l.indexOf('}')).split(',').map(Number))}));
    edit.tracks?.(data);
    for(const r of data){
        const t=local.find(t=>t.part===r.part);
        assert.equal(t.count,r.keys.length);assert.equal(t.start,r.start);
        for(let j=0;j<r.keys.length;j++){
            const k=r.keys[j],i=offset+r.start+j;
            assert(k.length===11&&k.every(x=>Number.isInteger(x)&&x>=-32768&&x<=32767),r.part+' packed data '+k);
            if(rows[i]!=='{'+k+'},'&&edit.tracks){changes.push(i);rows[i]='{'+k+'},';}
        }
    }
    fs.writeFileSync(path.join(out,id+'.tracks.json'),JSON.stringify(data));
    assert(all.some(row=>row.id===id),id+' missing geometry');
}
if(!subset.length&&!preserve)fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(all,null,2));
console.log(all.length,'meshes;',changes.length,'changed motion samples');
if(process.argv.includes('--tracks')&&changes.length){
    assert(!subset.length,'Only write a full reviewed set');
    const previous=read(code);
    const backup=path.join(out,'WorksTracks.'+digest(previous).slice(0,12)+'.inl');
    if(!fs.existsSync(backup))fs.writeFileSync(backup,previous);
    fs.writeFileSync(code,rows.join(previous.includes('\r\n')?'\r\n':'\n'));
}
if(process.argv.includes('--preview'))require('child_process').execFileSync(process.execPath,[path.join(__dirname,'inspect.cjs'),'--early',...ids],{stdio:'inherit'});
