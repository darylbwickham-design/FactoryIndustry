// Orthographic projection is shared with the mesh viewport. Draw attachment
// directions from the reloaded actor templates, including the old front edge.
function overhead(){
    const row=catalogue.find(r=>r.id===currentId);
    if(!row)return;
    const box=row.comparison||row.bounds;
    centre=box.slice(0,3).map((v,i)=>(v+box[i+3])/2);
    pan=[0,0];zoom=1;yaw=-Math.PI/2;pitch=Math.PI/2;draw();
}
function paintSnaps(w,h,width,k,a,b,c,d,dual){
    const layer=el('pinOverlay');
    if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
    const g=layer.getContext('2d');
    g.clearRect(0,0,w,h);
    const bounds=nativeHulls[currentId];
    el('nativeHulls').disabled=!bounds;
    if(!el('showPins').checked&&!el('nativeHulls').checked)return;
    for(const left of dual?[true,false]:[false]){
        const x0=left?0:w-width;
        g.save();g.beginPath();g.rect(x0,0,width,h);g.clip();
        if(bounds&&el('nativeHulls').checked){
            g.strokeStyle='#ffc45ea0';g.lineWidth=1.45;
            for(const box of bounds){
                const screen=n=>{
                    const i=box[n&1?3:0]-centre[0],j=box[n&2?4:1]-centre[1],l=box[n&4?5:2]-centre[2];
                    return [x0+(1+pan[0])*width/2+(-b*i+a*j)*k/2,(1-pan[1])*h/2+(a*d*i+b*d*j-c*l)*k/2];
                };
                g.beginPath();
                for(let n=0;n<8;n++)for(const bit of [1,2,4])if(!(n&bit)){
                    g.moveTo(...screen(n));g.lineTo(...screen(n|bit));
                }
                g.stroke();
            }
        }
        if(el('showPins').checked)for(const [old,x,y,z,yaw] of walkwayPoints[currentId]||[]){
            if(!old&&(left||el('before').checked))continue;
            const i=x-centre[0],j=y-centre[1],l=z-centre[2];
            const px=x0+(1+pan[0])*width/2+(-b*i+a*j)*k/2;
            const py=(1-pan[1])*h/2+(a*d*i+b*d*j-c*l)*k/2;
            const u=Math.cos(yaw*Math.PI/180),v=Math.sin(yaw*Math.PI/180);
            const angle=Math.atan2(d*(a*u+b*v),a*v-b*u);
            const f=Math.min(1.8,width/480);
            g.save();g.translate(px,py);g.rotate(angle);g.scale(f,f);
            g.fillStyle=old?'#d5dce4':'#58ebef';g.strokeStyle='#0a1926';g.lineWidth=1.6;
            g.beginPath();g.moveTo(-5,-3.5);g.lineTo(7,-3.5);g.lineTo(7,-8.5);
            g.lineTo(20,0);g.lineTo(7,8.5);g.lineTo(7,3.5);g.lineTo(-5,3.5);
            g.closePath();g.fill();g.stroke();g.restore();
        }
        g.restore();
    }
}
