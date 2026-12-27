'use strict';
const el=id=>document.getElementById(id),canvas=el('view'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
const select=el('machine'),recipe=el('recipe'),phase=el('phase');
let beforeParts=[],beforeJobs=[],loadingPair=false,pairReady=false;
let currentId,loading=false,parts=[],zoom=1,yaw=-2.605,pitch=.43,pan=[0,0],centre=[0,0,0],extent=1,playing=false;
function error(e){el('dual').disabled=false;loadingPair=false;el("before").disabled=false;el('message').textContent=String(e);loading=false;select.disabled=false;}
window.addEventListener('unhandledrejection',e=>error(e.reason));
if(!gl){error('WebGL 2 is unavailable. Use the stills in the inspection register.');throw Error('WebGL 2 required');}
function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
}
const program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec3 origin,scale,centre,eye,rightAxis,upAxis;
uniform vec4 quat;
uniform vec2 factor,pan;
uniform float depth;
out vec3 n;
out vec2 textureUV;
out vec3 localPoint;
out vec3 assembled;
vec3 spin(vec3 v){return v+2.*cross(quat.xyz,cross(quat.xyz,v)+v*quat.w);}
void main(){
    vec3 local=spin(position*scale)+origin-centre;
    assembled=local+centre;
    gl_Position=vec4(vec2(dot(local,rightAxis),dot(local,upAxis))*factor+pan,-dot(local,eye)*depth,1.);
    n=spin(normal/max(abs(scale),vec3(.001)));
    textureUV=uv;
    localPoint=position;
}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 n;
in vec2 textureUV;
in vec3 localPoint;
in vec3 assembled;
uniform vec4 section;
uniform float cycle,metal;
uniform vec3 eye;
uniform float chill,glow;
uniform sampler2D paint;
out vec4 color;
void main(){
    if(dot(vec4(assembled,1.),section)>0.)discard;
    vec3 N=normalize(n);
    vec3 L=normalize(vec3(-.48,-.73,1.15));
    float light=.49+.19*N.z+.53*max(dot(L,N),0.);
    float gloss=pow(max(dot(normalize(eye+L),N),0.),37.);
    float edge=pow(1.-clamp(dot(N,eye),0.,1.),4.);
    vec3 enamel=texture(paint,textureUV).rgb;
    vec3 rgb=enamel*light+vec3(.28*gloss+.09*edge);
    if(chill>=0. && metal<0.){
        float h=smoothstep(-.24,.24,clamp(localPoint.x/120.,0.,1.)-mix(-.25,1.25,chill));
        rgb=vec3(.49,.5,.52)*light+vec3(1.,.34,.07)*h;
    }else if(chill>=0.){
        vec2 q=metal==24.?abs(localPoint.xy/vec2(74.,41.)):abs((localPoint.xy-vec2(60.,0.))/vec2(60.,32.));
        float skin=max(max(q.x,q.y),1.-localPoint.z/(metal==24.?38.:35.));
        float fleck=sin(localPoint.x*.44+sin(localPoint.y*.31))*sin(localPoint.y*.18+localPoint.x*.095);
        float core=1.-smoothstep(.02,.68,1.05*chill-.43*(1.-skin)+.043*fleck);
        vec3 cold=metal<9.5?vec3(.52,.54,.56):metal<10.5?vec3(.76,.75,.72):metal<11.5?vec3(.82,.48,.3):vec3(.42,.45,.49);
        rgb=mix(cold*(light+.04*fleck)+.18*gloss,vec3(1.,.12+.48*core*core,.025+.10*core*core),core);
    }
    if(glow==4.)rgb=vec3(1.,.47,.05)+.13*N.z;
    if(glow==2.)rgb=vec3(.23,.83,1.)+edge*.4;
    if(glow==1.){
        vec2 side=localPoint.xy/max(.1,length(localPoint.xy));
        float travel=localPoint.z*.046+cycle*37.;
        float ripple=.35*sin(1.23*travel+side.y*6.)+.15*sin(2.47*travel+side.x*4.1);
        float thread=.28*sin(7.*side.x+3.*side.y+ripple)+.22*sin(4.2*side.y+travel*.54);
        rgb=vec3(1.,.62,.12)+vec3(.05,.32,.16)*thread+vec3(.12,.18,.15)*gloss-vec3(.08,.24,.05)*edge;
    }
    if(glow==3.){
        float r=length(localPoint.xy-vec2(6.,0.));
        float pulse=(1.-smoothstep(.37,.43,cycle))*exp(-.033*r);
        float wave=.22*sin(.52*r-cycle*198.)+.18;
        rgb=vec3(1.,.60,.125)+vec3(0.,.88,.42)*pulse*wave-.15*edge;
    }
    color=vec4(rgb,1.);
}`));
gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
const param=Object.fromEntries('origin scale centre eye rightAxis upAxis quat factor pan depth chill glow cycle metal section'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
const tex=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([180,190,200,255]));
// Use the generated mip chain for sub-pixel grating. Clamp it before
// unrelated finish cells bleed together at distant viewing scales.
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);
const sheet=new Image();
sheet.onload=()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);gl.generateMipmap(gl.TEXTURE_2D);draw();};
sheet.src=finish;
// The legacy drive atlases contain individually unwrapped islands. Sampling
// the 8x8 enamel palette on them puts warning decals across moving stock.
const perMesh=new Map();
async function loadFinishAtlas(group){
    if(typeof driveFinishes==='undefined')return;
    const keys=new Set(group.map(g=>driveFinishes[g.mesh]).filter(Boolean));
    for(const key of perMesh.keys())if(!keys.has(key)){gl.deleteTexture(perMesh.get(key));perMesh.delete(key);}
    for(const key of keys){
        if(perMesh.has(key))continue;
        const img=new Image();
        const script=document.createElement('script');
        script.src='../early/finishes/'+key+'.js';
        await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.body.append(script);});
        await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=window.industryInspectionPNG;});
        delete window.industryInspectionPNG;script.remove();
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        gl.generateMipmap(gl.TEXTURE_2D);gl.bindTexture(gl.TEXTURE_2D,tex);
        perMesh.set(key,t);
    }
}
function draw(){
    const density=Math.min(devicePixelRatio,2);
    const w=Math.max(1,Math.round(canvas.clientWidth*density)),h=Math.max(1,Math.round(canvas.clientHeight*density));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const dual=pairReady&&el('dual').checked;
    const width=dual?Math.floor(w/2):w;
    el('versions').hidden=!dual;
    const k=zoom*1.58*Math.min(width,h)/extent;
    gl.uniform3f(param.eye,a*c,b*c,d);gl.uniform3f(param.rightAxis,-b,a,0);gl.uniform3f(param.upAxis,-a*d,-b*d,c);
    gl.uniform2f(param.factor,k/width,k/h);gl.uniform2fv(param.pan,pan);
    gl.uniform3fv(param.centre,centre);gl.uniform1f(param.depth,.5/extent);
    const t=phase.value/1000;
    gl.uniform1f(param.cycle,t);
    el('pct').textContent=(t*100).toFixed(1)+'%';
    for(const left of dual?[true,false]:[false]){
      gl.viewport(left?0:w-width,0,width,h);
      for(const part of left?beforeParts:parts){
        const op=left&&!beforeJobs.includes(recipe.value)?'':recipe.value;
        const state=pose(part,t,op);
        if(!state)continue;
        if(el('cut').checked&&(/Body$/.test(part.name)||part.name.startsWith('SM_FI_')&&!part.drive))continue;
        gl.uniform3fv(param.origin,state.p);gl.uniform3fv(param.scale,state.s);gl.uniform4fv(param.quat,state.q);
        const historic=typeof processReplacements!=='undefined'&&(left||el('before').checked||typeof old!=='undefined'&&old);
        const heat=part.name==='Drive_Alloypot_24'&&!historic?Math.max(0,Math.min(1,(984*t-631)/118)):state.heat;
        gl.uniform1f(param.chill,heat);
        if(heat>=0)gl.uniform1f(param.metal,historic?-1:Number(part.name.split('_').pop()));
        const shine=/^Drive_Accelerator_(7|8|9|10)$/.test(part.name)?2:part.name==='Drive_Hearth_6'?1:part.name==='Drive_Hearth_8'?3:!historic&&/^Drive_Alloypot_(8|9|1[0129]|2[0123])$/.test(part.name)?4:0;
        gl.uniform1f(param.glow,historic?/^Drive_Hearth_[678]$/.test(part.name)?4:shine:left||el('before').checked?0:shine);
        const replaced=!historic&&typeof processReplacements!=='undefined'&&processReplacements.has(part.mesh);
        gl.bindTexture(gl.TEXTURE_2D,replaced||typeof driveFinishes==='undefined'?tex:perMesh.get(driveFinishes[part.mesh])||tex);
        gl.bindVertexArray(part.g.vao);
        gl.drawElements(gl.TRIANGLES,part.g.count,gl.UNSIGNED_INT,0);
      }
    }
    gl.bindVertexArray(null);
    if(typeof walkwayPoints!=='undefined')paintSnaps(w,h,width,k,a,b,c,d,dual);
}
function reset(reverse=false){
    yaw=-2.605+(reverse?Math.PI:0);pitch=.43;zoom=1;pan=[0,0];draw();
}
function geometry(bytes){
    const sizes=new Uint32Array(bytes,0,2);
    const g={vao:gl.createVertexArray(),v:gl.createBuffer(),i:gl.createBuffer(),count:sizes[1]};
    gl.bindVertexArray(g.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,g.v);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(bytes,8,sizes[0]*8),gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,12*i);}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(bytes,8+sizes[0]*32),gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return g;
}
async function inspect(input){
    if(loadingPair){
        if(input.id!==currentId)throw Error('Comparison ID mismatch');
        for(const [name,data] of Object.entries(input.buffers)){
            const zip=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]).stream();
            input.buffers[name]=geometry(await new Response(zip.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
        }
        beforeParts=input.group.map(p=>({...p,g:input.buffers[p.mesh]}));beforeJobs=input.jobs;
        pairReady=true;loadingPair=false;loading=false;select.disabled=false;el('dual').disabled=false;
        el('message').textContent='Shared scale and phase · '+beforeParts.length+' / '+parts.length+' components';
        draw();
        return;
    }
    const {group,buffers,jobs,id,total,moving}=input;
    await loadFinishAtlas(group);
    const comparison=catalogue.find(r=>r.id===id)?.comparison;
    const bounds=comparison||input.bounds,retain=id===currentId,prior=recipe.value;
    for(const g of new Set([...parts,...beforeParts].map(p=>p.g))){
        gl.deleteBuffer(g.v);gl.deleteBuffer(g.i);gl.deleteVertexArray(g.vao);
    }
    parts=[];beforeParts=[];pairReady=false;
    for(const [name,data] of Object.entries(buffers)){
        const stream=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]).stream();
        buffers[name]=geometry(await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    parts=group.map(p=>({...p,g:buffers[p.mesh]}));
    centre=bounds.slice(0,3).map((x,i)=>(x+bounds[i+3])/2);
    extent=Math.max(...bounds.slice(0,3).map((x,i)=>bounds[i+3]-x));
    recipe.replaceChildren();
    for(const name of jobs.length?jobs:['Hardware'])recipe.add(new Option(name,name));
    if(retain&&jobs.includes(prior))recipe.value=prior;
    recipe.disabled=!jobs.length;phase.disabled=!moving;el('play').disabled=!moving;
    el('message').textContent=total.toLocaleString()+' triangles  /  '+group.length+' components'+(moving?'':'  /  Static');
    el('cut').disabled=!moving;
    const still=prefix()+id;
    el('stills').href=still+'-front.png';el('back').href=still+'-rear.png';
    select.disabled=false;loading=false;currentId=id;
    el('before').disabled=!comparison||el('dual').checked;
    el('dual').disabled=!comparison;
    if(retain)draw();
    else{
        phase.value=510;el('cut').checked=false;reset();
        if(typeof walkwayPoints!=='undefined'&&new URLSearchParams(location.search).has('plan')){
            el('showPins').checked=true;overhead();
        }
        if(typeof closeViews!=='undefined'&&closeViews[id]&&new URLSearchParams(location.search).has('focus')){
            const [t,x,y,z,span,a,b,job]=closeViews[id];
            if(job&&jobs.includes(job))recipe.value=job;
            phase.value=Math.round(t*1000);centre=[x,y,z];yaw=a;pitch=b;
            zoom=extent*1.265/span;draw();
        }
    }
    if(el('dual').checked&&comparison){loadingPair=true;load();}
}
function prefix(){return el('before').checked?'../before-ultra/inspection/':'';}
function load(){
    if(loading)return;
    playing=false;el('play').textContent='Play';
    const id=select.value;
    if(!catalogue.find(r=>r.id===id)?.comparison){el('before').checked=false;el('dual').checked=false;}
    el('dual').disabled=true;
    el('before').disabled=true;
    location.hash=id;
    loading=true;select.disabled=true;
    el('message').textContent='Loading '+id+'…';
    const script=document.createElement('script');
    script.src=(loadingPair?'../before-ultra/inspection/':prefix())+id+'.js';script.onload=()=>script.remove();script.onerror=()=>error('Missing package for '+id);
    document.body.append(script);
}
for(const row of catalogue)select.add(new Option(row.id,row.id));
select.value=catalogue.some(r=>r.id===location.hash.slice(1))?location.hash.slice(1):'Hearth';
if(new URLSearchParams(location.search).has('compare'))el('dual').checked=true;
el('dual').checked=window.innerWidth>=960||new URLSearchParams(location.search).has('compare');
select.onchange=el('before').onchange=load;
el('dual').onchange=()=>{
    if(el('dual').checked)el('before').checked=false;
    load();
};
el('front').onclick=()=>reset();el('rear').onclick=()=>reset(true);
if(typeof walkwayPoints!=='undefined'){
    el('showPins').onchange=()=>draw();
    el('nativeHulls').onchange=()=>draw();
    el('leftView').onclick=()=>{reset();yaw=Math.PI;pitch=.08;draw();};
    el('rightView').onclick=()=>{reset();yaw=0;pitch=.08;draw();};
    el('planView').onclick=()=>{el('showPins').checked=true;overhead();};
}
el('cut').onchange=recipe.onchange=phase.oninput=draw;
let last;
function tick(now){
    if(!playing)return;
    phase.value=(Number(phase.value)+Math.min(100,now-last)/7)%1000;last=now;draw();requestAnimationFrame(tick);
}
el('play').onclick=()=>{
    playing=!playing;el('play').textContent=playing?'Pause':'Play';
    if(playing){last=performance.now();requestAnimationFrame(tick);}
};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    if(e.shiftKey){pan[0]+=(pairReady?4:2)*e.movementX/canvas.clientWidth;pan[1]-=2*e.movementY/canvas.clientHeight;}
    else{yaw-=.009*e.movementX;pitch=Math.max(-1.54,Math.min(1.54,pitch+.009*e.movementY));}
    draw();
};
canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.35,Math.min(35,zoom*Math.exp(-.001*e.deltaY)));draw();};
window.onresize=draw;
load();
