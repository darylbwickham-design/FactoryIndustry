'use strict';
// Cross sections are taken through the existing mould at its base. Preserve
// the discharge lip, casting centre and the downstream ejector's datum.
module.exports=function({M,asset}){
    const {turn,face,ring,O,Z,xy,add,unit,sub,cross}=M;
    const tau=2*Math.PI;
    asset('Drive_Hearth_6',()=>{
        // The free jet narrows as it falls. The keyed release of its tail
        // follows the last metal to the pool after the stopper closes.
        const profile=[[-134.6,0],[-134.6,6.1],[-132.2,7.35]];
        for(let i=0;i<=32;i++){
            const z=-130+i*4.1;
            const radius=11.6/Math.pow(1-z/19,.25)+.22*Math.cos(i*.81);
            profile.push([z,radius]);
        }
        turn(O,Z,[...profile,[1.2,0]],13,40);
    });
    asset('Drive_Hearth_7',()=>{
        // A circular depression and a broken crown in the rising bath.
        turn(O,Z,[[-.42,5],[1.3,7],[2.6,9],[1.5,11],[.1,14],[-.6,16],[-.42,5]],13,40);
        for(let i=0;i<7;i++){
            const a=tau*i/7;
            const tip=xy(a,11.7,4.1+1.23*Math.cos(i*4.4));
            const rim=[xy(a-.16,9,1.8),xy(a+.16,9,1.8),xy(a+.11,12,1.1),xy(a-.11,12,1.1)];
            for(let j=0;j<4;j++)face([rim[j],tip,rim[(j+1)%4]],13);
        }
    });
    asset('Drive_Hearth_8',()=>{
        // Radius at the corners shrinks towards the inside of the mould.
        // Use a continuous meniscus. No mark or colour map is scaled during filling.
        const bands=[[.12,53,25,5],[1.6,55,27,6],[32.7,59.5,31.4,7],
            [34.8,59.2,31.1,7],[35.5,58.2,30.1,6],[35,55,27,5],[34.96,43,20,4]];
        const loop=([z,w,l,r])=>Array.from({length:40},(_,i)=>{
            const j=Math.floor(i/10),a=tau*(j+i%10/9)/4;
            return add([j===0||j===3?w-r:r-w,j<2?l-r:r-l,z],xy(a,r));
        });
        const rows=bands.map(loop);
        face(rows[0],13,[0,0,-1]);
        function normal(i,j){
            const u=rows[j],below=rows[Math.max(0,j-1)],above=rows[Math.min(rows.length-1,j+1)];
            return unit(cross(sub(u[(i+1)%40],u[(i+39)%40]),sub(above[i],below[i])));
        }
        for(let j=0;j<rows.length-1;j++)for(let i=0;i<40;i++){
            const k=(i+1)%40,c=[[i,j],[k,j],[k,j+1],[i,j+1]];
            face(c.map(([a,b])=>rows[b][a]),13,c.map(([a,b])=>normal(a,b)));
        }
        face(rows.at(-1),13,Z);
    });
};
