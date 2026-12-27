'use strict';
// Packed-track inspection shared by the offline image sheet and the scrubber.
// A single normalised drive period, with recipe identity chosen independently.
function pose(part,t,job=''){
    let {name,track:d,drive}=part;
    let p=part.p.slice(),q=part.q.slice(),s=part.s.slice(),heat=-1;
    const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],turn=Math.PI*2;
    const rot=(axis,a)=>[...axis.map(x=>x*Math.sin(a/2)),Math.cos(a/2)];
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    if(part.heading?.header.includes(job)){
        // Same quintic stroke timing and fixed four-up pitch as Heading.inl.
        const e=(a,b)=>{const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*v*(10+v*(6*v-15));};
        const feed=246*(1-e(.002,.132)-e(.869,.999));
        const contact=29-3*e(.24,.345)-2*e(.495,.59)-e(.725,.79);
        const lift=10*(1-e(.14,.24))+6*(e(.36,.425)-e(.425,.495))+4*(e(.605,.665)-e(.665,.725))+16*e(.797,.862);
        if(name==='HeadingPlaten'||name==='Drive_Toolbench_4'){
            p=part.heading.spindle.slice();p[2]+=contact+lift+7;
        }else{
            p=d.pivot.slice();
            if(/_4[01]$/.test(name))p[1]+=feed;
            if(name.endsWith('_41')){p[2]+=15;s[2]=(contact-15)/8;}
        }
        return {p,q:[0,0,0,1],s,heat};
    }
    if(d){
        if(d.kind===2)p[2]+=68;
        else if(d.kind===4)q=rot(Y,1.2);
        else {
            if(!d.hardware&&d.jobs.length&&!d.jobs.includes(job))return;
            const f=t*(d.kind===40?d.keys.length-1:d.keys.length),i=Math.floor(f);
            const a=d.keys[i%d.keys.length],b=d.keys[(i+1)%d.keys.length];
            const hide=v=>Math.min(...v.slice(7,10))<=8;
            if(d.kind===40&&hide(a))return;
            const w=d.kind===40&&hide(b)?0:f-i;
            const neg=a.slice(3,7).reduce((u,v,j)=>u+v*b[j+3],0)<0;
            const lerp=(j,sign=1)=>a[j]*(1-w)+w*sign*b[j];
            p=d.pivot.map((x,j)=>x+lerp(j)/32);
            q=[3,4,5,6].map(j=>lerp(j,neg?-1:1));
            q=q.map(x=>x/Math.hypot(...q));
            s=[7,8,9].map(j=>lerp(j)/4096);
            if(name==='Drive_Hearth_8'&&i>=159)return;
            if(/^Drive_Hearth_(9|10|11|12)$/.test(name)){
                heat=s[0];s[0]=1;
            }
        }
    }
    if(drive){
        p=drive.origin.slice();
        if(drive.stroke)p=p.map((v,i)=>v+drive.stroke*drive.axis[i]*Math.sin(t*turn));
        else q=rot(drive.axis,t*turn);
    }
    if(name==='HeadingPlaten'||name==='Agitator'||name==='Mandrel')return;
    if(name==='CuttingFlight'){q=rot(Z,-t*turn*4);p[2]=6*(Math.cos(t*turn)-1)}
    if(name==='Trunnion'||name==='CastStream'){
        const a=1.07*(ease((t-.45)/.22)-ease((t-.84)/.16));
        if(name==='Trunnion')q=rot(X,a);
        else {
            const flow=ease((t-.628)/.05)-ease((t-.81)/.045);
            if(flow<.001)return;
            p=[0,-28*Math.cos(a)-19*Math.sin(a),118-28*Math.sin(a)+19*Math.cos(a)];
            s=[flow,flow,(p[2]-72)*flow];
        }
    }
    if(name==='PressDie')p[2]=95-24.8*(ease((t-.24)/.32)-ease((t-.61)/.21))-1.75*ease((t-.50)/.06)*(1-ease((t-.61)/.21));
    if(name==='WorkBlank'){
        const f=ease((t-.50)/.06);
        p[1]=-12+34*(1-ease(t/.24))-29*ease((t-.82)/.18);
        s=[1+.42*f,1+.52*f,1-.54*f];
    }
    if(name==='JawA'||name==='JawB')q=rot(Y,(name==='JawA'?-1:1)*t*turn*4);
    if(name==='OreFeed'){
        const h=(t*4)%1;
        if(h>.88)return;
        p[2]=132-40*ease(h/.88);s=s.map(()=>1-.97*ease((h-.64)/.24));
        q=rot(Y,-h*1.71);
    }
    return {p,q,s,heat};
}
if(typeof module!=='undefined')module.exports=pose;
