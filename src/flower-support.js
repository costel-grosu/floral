import {cubic} from './curves.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Motifs are bounded around their center, but elongated flowers have a basal
// attachment behind that center. Keep the existing authored motif coordinates.
const ROOTS={
  'wheat-ear':-.95,'poppy-bud':-.82,
  'buddleia-spike':-.94,'buddleia-spike-botanical':-.96,
  'hydrangea-head-botanical':-.94,'hydrangea-spray-botanical':-.94,
  'striped-tulip':-.82,'striped-tulip-botanical':-.73,
  iris:-.20,bud:-.8,ginkgo:-.78,bellflower:-.83,seedpod:-.93,lily:-.52,harebell:-.75,
  palmette:-.75,seedcluster:-.81,bluebell:-.38
};
export const flowerRootOffset=variant=>ROOTS[variant]??0;
export const hasFlowerAxis=variant=>Object.hasOwn(ROOTS,variant);
export function flowerStemWidth(flower,width){
  const axisWidth={'buddleia-spike':.035,'buddleia-spike-botanical':.033,'hydrangea-head-botanical':.035,'hydrangea-spray-botanical':.035,seedcluster:.055}[flower.variant];
  return Math.min(width,axisWidth?axisWidth*flower.radius:width*.45);
}
export function flowerAttachment(flower){
  const offset=flowerRootOffset(flower.variant)*flower.radius,angle=flower.angle||0;
  return P(flower.center.x+offset*Math.cos(angle),flower.center.y+offset*Math.sin(angle));
}
export function pathTangent(path,at=path.length-1){
  const end=path[at];let before=at-1;
  while(before>0&&distance(end,path[before])<1e-8)before--;
  if(before<0)return P(1,0);
  const span=distance(end,path[before])||1;
  return P((end.x-path[before].x)/span,(end.y-path[before].y)/span);
}

// Keep the chosen blossom center and posture of the branch. Only its final
// stretch is shortened and blended into the true base. The last stem tangent
// and the flower's internal axis share one direction, with no dangling tail
// or doubled centerline. Curvature/seed variation in the branch supplies pose.
export function supportFlower(path,flower){
  if(!hasFlowerAxis(flower.variant)||path.length<2)return path;
  const axis=pathTangent(path);flower.angle=Math.atan2(axis.y,axis.x);
  const end=flowerAttachment(flower),inset=Math.abs(flowerRootOffset(flower.variant))*flower.radius;
  const blend=inset+Math.max(inset*.9,flower.radius*.7,1);
  let at=path.length-1,walked=0;
  while(at>0&&walked<blend){walked+=distance(path[at],path[at-1]);at--;}
  const start=path[at],incoming=at?pathTangent(path,at):P((path[1].x-start.x)/(distance(path[1],start)||1),(path[1].y-start.y)/(distance(path[1],start)||1));
  const span=distance(start,end),steps=Math.max(24,path.length-1-at);
  const tail=cubic(start,P(start.x+incoming.x*span*.34,start.y+incoming.y*span*.34),P(end.x-axis.x*span*.32,end.y-axis.y*span*.32),end,steps);
  // Align the finite sampled end segment too, not only the analytic derivative.
  const lastLength=distance(tail.at(-2),end);
  tail[tail.length-2]=P(end.x-axis.x*lastLength,end.y-axis.y*lastLength);
  return [...path.slice(0,at),...tail];
}
