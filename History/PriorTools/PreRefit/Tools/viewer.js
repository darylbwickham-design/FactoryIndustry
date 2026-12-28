'use strict';
const el=id=>document.getElementById(id),canvas=el('view'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
const select=el('machine'),recipe=el('recipe'),phase=el('phase');
let inventory,loading=false,parts=[],zoom=1,yaw=-2.605,pitch=.43,pan=[0,0],centre=[0,0,0],extent=1,playing=false;
function error(e){el('message').textContent=String(e);loading=false;select.disabled=false;}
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
out float localX;
vec3 spin(vec3 v){return v+2.*cross(quat.xyz,cross(quat.xyz,v)+v*quat.w);}
void main(){
    vec3 local=spin(position*scale)+origin-centre;
    gl_Position=vec4(vec2(dot(local,rightAxis),dot(local,upAxis))*factor+pan,-dot(local,eye)*depth,1.);
    n=spin(normal/max(abs(scale),vec3(.001)));
    textureUV=uv;
    localX=position.x;
}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 n;
in vec2 textureUV;
in float localX;
uniform vec3 eye;
uniform float chill;
uniform sampler2D paint;
out vec4 color;
void main(){
    vec3 N=normalize(n);
    vec3 L=normalize(vec3(-.48,-.73,1.15));
    float light=.49+.19*N.z+.53*max(dot(L,N),0.);
    float gloss=pow(max(dot(normalize(eye+L),N),0.),37.);
    float edge=pow(1.-clamp(dot(N,eye),0.,1.),4.);
    vec3 enamel=texture(paint,textureUV).rgb;
    vec3 rgb=enamel*light+vec3(.28*gloss+.09*edge);
    if(chill>=0.){
        float h=smoothstep(-.24,.24,clamp(localX/120.,0.,1.)-mix(-.25,1.25,chill));
        rgb=vec3(.49,.5,.52)*light+vec3(1.,.34,.07)*h;
    }
    color=vec4(rgb,1.);
}`));
gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
const param=Object.fromEntries('origin scale centre eye rightAxis upAxis quat factor pan depth chill'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
const tex=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([180,190,200,255]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
const sheet=new Image();
sheet.onload=()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);gl.generateMipmap(gl.TEXTURE_2D);draw();};
sheet.src=finish;
function draw(){
    const density=Math.min(devicePixelRatio,2);
    const w=Math.max(1,Math.round(canvas.clientWidth*density)),h=Math.max(1,Math.round(canvas.clientHeight*density));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const k=zoom*1.58*Math.min(w,h)/extent;
    gl.uniform3f(param.eye,a*c,b*c,d);gl.uniform3f(param.rightAxis,-b,a,0);gl.uniform3f(param.upAxis,-a*d,-b*d,c);
    gl.uniform2f(param.factor,k/w,k/h);gl.uniform2fv(param.pan,pan);
    gl.uniform3fv(param.centre,centre);gl.uniform1f(param.depth,.5/extent);
    const t=phase.value/1000;
    el('pct').textContent=(t*100).toFixed(1)+'%';
    for(const part of parts){
        const state=pose(part,t,recipe.value);
        if(!state)continue;
        if(el('cut').checked&&(/Body$/.test(part.name)||part.name.startsWith('SM_FI_')&&!part.drive))continue;
        gl.uniform3fv(param.origin,state.p);gl.uniform3fv(param.scale,state.s);gl.uniform4fv(param.quat,state.q);
        gl.uniform1f(param.chill,state.heat);
        gl.bindVertexArray(part.g.vao);
        gl.drawElements(gl.TRIANGLES,part.g.count,gl.UNSIGNED_INT,0);
    }
    gl.bindVertexArray(null);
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
    const {group,buffers,bounds,jobs,id,total,moving}=input;
    for(const g of new Set(parts.map(p=>p.g))){
        gl.deleteBuffer(g.v);gl.deleteBuffer(g.i);gl.deleteVertexArray(g.vao);
    }
    parts=[];
    for(const [name,data] of Object.entries(buffers)){
        const stream=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]).stream();
        buffers[name]=geometry(await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    parts=group.map(p=>({...p,g:buffers[p.mesh]}));
    centre=bounds.slice(0,3).map((x,i)=>(x+bounds[i+3])/2);
    extent=Math.max(...bounds.slice(0,3).map((x,i)=>bounds[i+3]-x));
    recipe.replaceChildren();
    for(const name of jobs.length?jobs:['Hardware'])recipe.add(new Option(name,name));
    recipe.disabled=!jobs.length;phase.disabled=!moving;el('play').disabled=!moving;
    el('message').textContent=total.toLocaleString()+' triangles  /  '+group.length+' components'+(moving?'':'  /  Static');
    el('cut').checked=false;el('cut').disabled=!moving;
    el('stills').href=id+'-front.png';el('back').href=id+'-rear.png';
    phase.value=510;select.disabled=false;loading=false;reset();
}
function load(){
    if(loading)return;
    playing=false;el('play').textContent='Play';
    const id=select.value;
    location.hash=id;
    loading=true;select.disabled=true;
    el('message').textContent='Loading '+id+'…';
    const script=document.createElement('script');
    script.src=id+'.js';script.onload=()=>script.remove();script.onerror=()=>error('Missing package for '+id);
    document.body.append(script);
}
for(const row of catalogue)select.add(new Option(row.id,row.id));
select.value=catalogue.some(r=>r.id===location.hash.slice(1))?location.hash.slice(1):'Hearth';
select.onchange=load;
el('front').onclick=()=>reset();el('rear').onclick=()=>reset(true);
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
    if(e.shiftKey){pan[0]+=2*e.movementX/canvas.clientWidth;pan[1]-=2*e.movementY/canvas.clientHeight;}
    else{yaw-=.009*e.movementX;pitch=Math.max(-1.54,Math.min(1.54,pitch+.009*e.movementY));}
    draw();
};
canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.35,Math.min(35,zoom*Math.exp(-.001*e.deltaY)));draw();};
window.onresize=draw;
load();
