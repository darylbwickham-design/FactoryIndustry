'use strict';
// Drive the inspection renderer with close cameras. Use existing cooked-out
// vertex buffers and packed samples, with no calls to a game or a launcher.
const fs=require('fs'),path=require('path');
const qa=path.join(__dirname,'../.qa'),out=path.join(qa,'early');
const html=fs.readFileSync(path.join(qa,'inspection/index.html'),'utf8');
const viewer=fs.readFileSync(path.join(__dirname,'viewer.js'),'utf8');
const old=process.argv.includes('--baseline');
const pose=fs.readFileSync(path.join(__dirname,'inspect-pose.cjs'),'utf8');
const idlist=JSON.parse(fs.readFileSync(path.join(qa,'inspection/catalogue.json'))).filter(x=>!x.id.startsWith('Stock.'));
const early=fs.readdirSync(path.join(out,old?'before':'preview')).filter(n=>n.endsWith('.js')).map(n=>n.slice(0,-3));
const camera={
Hearth:[150,-293,471,273,-1.17,.45],Rollstand:[182,0,544,970,-1.4,.71],Toolbench:[-35,0,559,688,-2.16,.49],Fittingtable:[-60,0,638,943,-1.92,.43],
DPTimberSplitter:[6,0,705,682,-1.18,.34],DPWorkshopBench:[0,-35,715,618,-1.36,.43],DPMechanicalAssembler:[0,-35,712,625,-1.82,.55],DPCoilWinder:[0,0,743,659,-1.36,.52],
Alloypot:[0,-220,607,892,-1.81,.42],Kiln:[-392,0,796,1373,-2.20,.55],Breaker:[-110,0,606,1028,-1.9,.88],Mixer:[-183,0,799,871,-2.02,.71],MineHead:[-227,0,1266,1002,-2.22,.27],Shaker:[0,0,692,1090,-1.85,1.15],
FieldDrill:[-53,0,201,305,-2.13,.18],GridDrill:[-53,0,201,305,-2.13,.18],
FieldFurnace:[0,-15,101,108,-.85,.49],Crucible:[0,-15,101,110,-.85,.49],FieldPress:[0,-11,79,86,-1.12,.33],Press:[0,-11,79,86,-1.12,.33],
FieldCrusher:[0,0,100,128,-1.2,1.12],SampleCrusher:[0,0,100,128,-1.2,1.12]};
const full=html.slice(0,html.indexOf('\n',html.indexOf('const catalogue=')))+'\n'+pose+'\nconst processReplacements=new Set();\n';
const finishMap=JSON.parse(fs.readFileSync(path.join(out,'finishes/mapping.json')));
if(!old&&fs.existsSync(path.join(out,'index.json')))for(const {name} of JSON.parse(fs.readFileSync(path.join(out,'index.json'))))delete finishMap[name];
const page=full+'const driveFinishes='+JSON.stringify(finishMap)+';\n'+viewer.slice(0,viewer.indexOf('function load(){')).replace('async function inspect(input)','async function loadInputs(input)')+`
const targets=${JSON.stringify(idlist)},detail=${JSON.stringify(camera)},earlyIds=${JSON.stringify(early)},old=${old};
const board=document.createElement('canvas'),gc=board.getContext('2d');
document.body.style='display:block;margin:0;padding:0;overflow:hidden';
for(const n of document.querySelectorAll('header,main,footer'))n.style.display='none';
document.body.append(board);board.style='display:block';
document.querySelector('main').style='position:fixed;top:-1800px;left:0;display:block;width:540px;height:419px';
const range=location.hash.slice(1).split('~'),detailOnly=isNaN(+range[0]);
const roster=detailOnly?[targets.find(t=>t.id===range[0])]:targets.slice(+range[0],+range[0]+4);
const phases={
 Accelerator:[.477,.482,.487,.492,.497,.502,.507,.512,.517,.522,.527,.532],
 Hearth:[.112,.155,.215,.308,.418,.433,.454,.51,.555,.604,.681,.82],
 Rollstand:[.014,.138,.238,.36,.473,.535,.603,.68,.731,.786,.859,.98],
 Toolbench:[.015,.074,.131,.214,.312,.431,.538,.667,.794,.868,.917,.988],
 DPTimberSplitter:[.01,.143,.232,.314,.397,.47,.54,.61,.686,.743,.84,.956]
};
const frames=detailOnly?(phases[range[0]]||[.01,.094,.19,.27,.351,.435,.51,.61,.68,.752,.84,.962]):[.19,.53,.81];
const W=detailOnly?530:422,H=detailOnly?408:329;
board.width=W*(detailOnly?4:3);board.height=detailOnly?3*H:4*H;
gc.fillStyle='#202730';gc.fillRect(0,0,board.width,board.height);
let row=0;
async function inspect(input){
 try{
    await loadInputs(input);
    const id=input.id;
    let lens=detail[id]||[0,0,input.bounds[5]*.64,Math.min(extent*.8,input.bounds[5]*1.03),-2.22,.63];
    if(range[1])lens=range[1].split(',').map(Number);
    if(range[2])recipe.value=range[2];
    for(let n=0;n<frames.length;n++){
       const t=frames[n],x=W*(n%(detailOnly?4:3)),y=H*(detailOnly?Math.floor(n/4):row);
       centre=lens.slice(0,3);yaw=lens[4];pitch=lens[5];
       let span=lens[3];
       if(!detailOnly&&n===1){yaw+=1.49;pitch=.86;span*=1.03}
       if(!detailOnly&&n===2){yaw+=3.47;pitch=.38;span*=1.18}
       zoom=extent*1.265/span;phase.value=t*1000;draw();
       gc.drawImage(canvas,x+1,y+22,W-3,H-24);gc.fillStyle='#f7bc69';gc.font='15px Segoe UI';gc.fillText(id+'    '+(100*t).toFixed(1)+'%',x+9,y+17);
    }
    if(++row<roster.length)next();else document.title='Rendered';
 }catch(e){document.body.textContent=String(e)+' '+e.stack}
}
function next(){
 const id=roster[row].id;
 const script=document.createElement('script');
 script.src=(earlyIds.includes(id)?(old?'before/':'preview/'):'../inspection/')+id+'.js';
 script.onerror=()=>document.body.textContent='Missing '+id;document.body.append(script);
}
sheet.decode().then(next);
</script></html>`;
fs.writeFileSync(path.join(out,old?'baseline.html':'detail.html'),page);
