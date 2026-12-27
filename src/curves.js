const P=(x,y)=>({x,y,z:0});
export function cubic(a,b,c,d,steps=48) {
  return Array.from({length:steps+1},(_,i)=>{const t=i/steps,u=1-t;return P(u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y);});
}
export function leafShape(base,angle,length,slender=.25,bend=.12,kind='leaf') {
  const forward={x:Math.cos(angle),y:Math.sin(angle)},normal={x:-Math.sin(angle),y:Math.cos(angle)};
  const local=(x,y)=>P(base.x+forward.x*x+normal.x*y,base.y+forward.y*x+normal.y*y);
  const tip=local(length,bend*length*.15);
  const vein=cubic(base,local(length*.28,length*bend),local(length*.72,length*bend),tip,16),mid=vein[8];
  const outline=[...cubic(base,local(length*.22,length*(slender+bend)),local(length*.72,length*(slender*.6+bend)),tip,16),
    ...cubic(tip,local(length*.72,length*(-slender*.6+bend)),local(length*.22,length*(-slender+bend)),base,16).slice(1)];
  return {kind,center:mid,radius:Math.max(...outline.map(p=>Math.hypot(p.x-mid.x,p.y-mid.y))),base:{...base},tip,angle,outline,vein};
}
