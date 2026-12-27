import {pageFormat} from './formats.js';
const P=(x,y)=>({x,y,z:0});

// Continuous rounded frame with seeded, smoothly varying meanders. The wave
// and its derivative vanish at each corner, so neighboring guides share a tangent.
export function marginGuides(settings,variation){
  const format=pageFormat(settings),curvature=Math.max(0,Math.min(1,(settings.stemCurves??75)/100)),radius=format.tablet?format.borderWidth*.38:34;
  const inset=format.borderWidth/2,left=inset,right=format.width-inset,top=inset,bottom=format.height-inset;
  const sides=format.tablet?[
    {start:P(left,bottom-radius),end:P(left,top+radius),normal:P(1,0),corner:P(left+radius,top+radius),angle:Math.PI},
    {start:P(left+radius,top),end:P(right-radius,top),normal:P(0,1),corner:P(right-radius,top+radius),angle:Math.PI*1.5},
    {start:P(right,top+radius),end:P(right,bottom-radius),normal:P(-1,0),corner:P(right-radius,bottom-radius),angle:0},
    {start:P(right-radius,bottom),end:P(left+radius,bottom),normal:P(0,-1),corner:P(left+radius,bottom-radius),angle:Math.PI*.5}
  ]:[
    {start:P(78,892),end:P(78,112),normal:P(1,0),corner:P(112,112),angle:Math.PI},
    {start:P(112,78),end:P(648,78),normal:P(0,1),corner:P(648,112),angle:Math.PI*1.5},
    {start:P(682,112),end:P(682,892),normal:P(-1,0),corner:P(648,892),angle:0},
    {start:P(648,926),end:P(112,926),normal:P(0,-1),corner:P(112,892),angle:Math.PI*.5}
  ];
  return sides.map((side,index)=>{
    const {start,end,normal,corner,angle}=side,length=Math.hypot(end.x-start.x,end.y-start.y),steps=Math.ceil(length/2.5);
    const cycles=length/((184+variation(8101+index)*57)*format.motifSize),phase=variation(8111+index)*Math.PI*2;
    const amplitude=(format.tablet?format.borderWidth*.25:index===3?25:29)*curvature*(.85+.15*variation(8121+index));
    const at=t=>{
      const envelope=Math.sin(Math.PI*t)**2,wave=amplitude*envelope*(.82*Math.sin(t*cycles*Math.PI*2+phase)+.18*Math.sin(t*cycles*Math.PI+phase*.7));
      return P(start.x+(end.x-start.x)*t+normal.x*wave,start.y+(end.y-start.y)*t+normal.y*wave);
    };
    const path=Array.from({length:steps+1},(_,i)=>at(i/steps));
    for(let i=1;i<=24;i++){const a=angle+i/24*Math.PI/2;path.push(P(corner.x+radius*Math.cos(a),corner.y+radius*Math.sin(a)));}
    return {...side,path,bodySteps:steps,at};
  });
}
