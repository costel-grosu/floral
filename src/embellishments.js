import {cubic} from './curves.js';
const P=(x,y)=>({x,y,z:0});
const inside=(p,points)=>{
  let result=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)result=!result;
  }
  return result;
};
// Render-only variants: the silhouette and collision proxy stay unchanged.
// Insert details immediately after their own fill so SVG and depth-tested
// meshes agree when the next petal whorl covers part of an engraving.
export function embellishMotif(motif,parts,style,detail) {
  if(detail<2)return parts;
  const result=[],radius=motif.radius||1;
  for(const part of parts){
    result.push(part);if(!part.fill||part.points.length<6)continue;
    const points=part.points,center=points.reduce((c,p)=>P(c.x+p.x/points.length,c.y+p.y/points.length),P(0,0));
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),area=(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys));
    if(area<radius*radius*.055)continue;
    const color=motif.kind==='flower'?(part.stroke||style.vein||style.edge):(style.vein||style.edge),width=Math.max(.035,Math.min(.12,radius*.014));
    const ink=(path,closed=false)=>result.push({points:path,fill:null,stroke:color,width,closed,layer:part.layer});
    const inset=points.filter((_,i)=>points.length<90||i%2===0).map(p=>P(center.x+(p.x-center.x)*.79,center.y+(p.y-center.y)*.79));
    if(inset.every(p=>inside(p,points)))ink(inset,true);
    if(detail>=3){
      const step=Math.max(2,Math.floor(inset.length/9));
      for(let i=0;i<inset.length;i+=step){
        const a=inset[i],b=P(center.x+(a.x-center.x)*.78,center.y+(a.y-center.y)*.78);
        const hatch=cubic(a,P(a.x+(b.x-a.x)*.3,a.y+(b.y-a.y)*.1),P(a.x+(b.x-a.x)*.8,a.y+(b.y-a.y)*.8),b,5);
        if(hatch.every(p=>inside(p,points)))ink(hatch);
      }
    }
    if(motif.kind!=='flower'&&motif.vein){
      const vein=motif.vein;
      for(let i=3;i<vein.length-3;i+=detail>=3?2:4){
        const p=vein[i];
        for(const j of [i,points.length-1-i]){
          const q=points[Math.max(0,Math.min(points.length-1,j))],end=P(p.x+(q.x-p.x)*.72,p.y+(q.y-p.y)*.72);
          const branch=cubic(p,P(p.x+(end.x-p.x)*.4,p.y+(end.y-p.y)*.15),end,end,8);
          if(branch.every(v=>inside(v,points)))ink(branch);
        }
      }
    }
  }
  return result;
}
