// Plant-specific silhouettes and venation. These are stylized interpretations,
// shared by the graphic and detailed arrangements, not generic filler leaves.
import {cubic} from './curves.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const PLANT_LEAVES={
  lily:{width:.095,veins:'parallel'},
  iris:{width:.075,veins:'parallel'},
  tulip:{width:.16,veins:'parallel'},
  hydrangea:{width:.26,veins:'pinnate'},
  buddleia:{width:.11,veins:'pinnate'},
  poppy:{width:.24,veins:'lobed'},
  rose:{width:.25,veins:'pinnate'},
  ginkgo:{width:.55,veins:'radiating'},
  bell:{width:.30,veins:'palmate'}
};
export function flowerPlant(variant,fallback=null){
  if(!variant)return fallback;
  if(variant.startsWith('hydrangea'))return 'hydrangea';
  if(variant.startsWith('buddleia'))return 'buddleia';
  if(variant.startsWith('striped-tulip'))return 'tulip';
  if(variant.startsWith('fringed-poppy'))return 'poppy';
  return {lily:'lily',harebell:'bell',iris:'iris',bud:'iris',rose:'rose',ginkgo:'ginkgo',palmette:'ginkgo',bellflower:'bell'}[variant]||fallback;
}

export function plantLeaf(model,base,angle,length,bend=.18,variation=0,detailed=true){
  const definition=PLANT_LEAVES[model]||PLANT_LEAVES.hydrangea,forward=P(Math.cos(angle),Math.sin(angle)),normal=P(-forward.y,forward.x);
  const local=(x,y)=>P(base.x+length*(forward.x*x+normal.x*y),base.y+length*(forward.y*x+normal.y*y));
  const spine=t=>P(t,bend*(3*t*(1-t)+.15*t**3));
  const section=(t,side=0)=>{
    if(model==='ginkgo'){
      const a=side*1.04,reach=.79-.12*Math.exp(-((side/.16)**2))+.018*Math.cos(side*19+variation);
      const neck=.18,spread=t<neck?0:(t-neck)/(1-neck);
      return local(t<neck?t:neck+spread*reach*Math.cos(a),bend*t*(1-t)+spread*definition.width*Math.sin(a));
    }
    const p=spine(t),s=Math.max(0,Math.sin(t*Math.PI));let w;
    if(model==='lily')w=definition.width*s**.82*(1-.35*t);
    else if(model==='iris')w=definition.width*s**.55*(1-.55*t);
    else if(model==='tulip')w=definition.width*s**.62*(1+.12*Math.sin(t*Math.PI*4+variation));
    else if(model==='hydrangea'||model==='rose'){
      const tooth=1-.12*(1-Math.abs(((t*10)%1)*2-1));
      w=definition.width*s**.78*(1+.23*Math.cos(t*Math.PI))*tooth;
    }else if(model==='poppy')w=definition.width*s**.75*(.40+.60*Math.abs(Math.sin(t*Math.PI*3.5+.17))**.55);
    else if(model==='bell')w=definition.width*s**.52*(1.25-.65*t);
    else w=definition.width*s**.96*(1-.06*Math.sin(t*Math.PI*24)**2);
    const heart=model==='bell'?.22*(1-t)*Math.sqrt(s)*Math.abs(side):0;
    return local(p.x-heart,p.y+side*w);
  };
  const steps=40,outline=[];
  for(let i=0;i<=steps;i++)outline.push(section(i/steps,-1));
  if(model==='ginkgo')for(let j=1;j<=20;j++)outline.push(section(1,-1+j/10));
  for(let i=steps;i>=0;i--)outline.push(section(i/steps,1));
  const vein=detailed?Array.from({length:steps+1},(_,i)=>section(i/steps)):[],center=section(.52),tip=section(1),venation=[];
  const leaf={kind:'leaf',variant:model+'-leaf',plantModel:model,center,radius:Math.max(...outline.map(p=>distance(p,center))),base:{...base},tip,angle,outline,vein,venation,leafMorphology:{length,bend,variation}};
  if(!detailed)return leaf;
  const ink=(points,level=1)=>venation.push({points,level});
  if(definition.veins==='parallel'){
    for(const side of [-.60,.60])ink(Array.from({length:25},(_,i)=>section(.04+i/24*.92,side)));
    for(const side of [-.30,.30])ink(Array.from({length:25},(_,i)=>section(.08+i/24*.84,side)),3);
  }else if(definition.veins==='radiating'){
    for(const side of [-.84,-.56,-.28,.28,.56,.84]){
      ink(Array.from({length:18},(_,i)=>section(.18+i/17*.79,side)));
      for(const delta of [-.10,.10])ink(Array.from({length:9},(_,i)=>section(.64+i/8*.33,side+delta*i/8)),3);
    }
  }else if(definition.veins==='palmate'){
    for(const side of [-1,1])for(const end of [.42,.65,.84]){
      const a=section(.16),b=section(end,side*.82);
      ink(cubic(a,section(.28,side*.50),section(end*.85,side*.80),b,12));
    }
  }else{
    const stops=model==='poppy'?[.13,.42,.70,.88]:[.20,.34,.48,.62,.76,.87];
    for(const t of stops)for(const side of [-1,1]){
      const a=section(Math.max(.10,t-.11)),end=section(t,side*.86);
      ink(cubic(a,section(t-.05,side*.36),section(t-.02,side*.69),end,10),model==='buddleia'?2:1);
    }
  }
  return leaf;
}

// Rejected placement trials need only their silhouette and collision bounds.
// Materialize the final vein artwork once, after a candidate is accepted.
export function finishLeaf(leaf){
  if(leaf.leafMorphology&&!leaf.venation.length){const {length,bend,variation}=leaf.leafMorphology,finished=plantLeaf(leaf.plantModel,leaf.base,leaf.angle,length,bend,variation);leaf.vein=finished.vein;leaf.venation=finished.venation;}
  return leaf;
}

// Long, recurved blades follow an authored midrib. Offsetting its normals
// keeps both edges tapered even where the blade changes direction.
export function lilyBlade(vein,width){
  const count=vein.length-1,base=vein[0],tip=vein[count],center=vein[Math.round(count/2)];
  const offsets=vein.map((p,i)=>{
    const a=vein[Math.max(0,i-1)],b=vein[Math.min(count,i+1)],t=i/count;
    const w=width*Math.sin(Math.PI*t)**.86*(1.3-.6*t)/(distance(a,b)||1);
    return P((a.y-b.y)*w,(b.x-a.x)*w);
  });
  const side=k=>vein.map((p,i)=>P(p.x+k*offsets[i].x,p.y+k*offsets[i].y));
  const outline=[...side(-1),...side(1).reverse()];
  const venation=[-.62,.62,-.3,.3].map((k,i)=>({points:side(k),level:i<2?2:3}));
  return {kind:'leaf',variant:'lily-leaf',plantModel:'lily',base,tip,center,vein,outline,venation,
    angle:Math.atan2(tip.y-base.y,tip.x-base.x),radius:Math.max(...outline.map(p=>distance(center,p)))};
}

// A rose leaf is an entire pinnate structure: two pairs of leaflets plus a
// terminal leaflet on one visible rachis. Other plants have single blades.
export function plantFoliage(model,base,angle,length,bend=.18,variation=0,detailed=true){
  if(model!=='rose')return {path:[],leaves:[plantLeaf(model,base,angle,length,bend,variation,detailed)]};
  const local=(x,y)=>P(base.x+length*(x*Math.cos(angle)-y*Math.sin(angle)),base.y+length*(x*Math.sin(angle)+y*Math.cos(angle)));
  const path=cubic(base,local(.23,bend*.40),local(.52,bend*.36),local(.69,bend*.20),32),leaves=[];
  for(const [fraction,size] of [[.28,.31],[.59,.34]]){
    const at=Math.round(fraction*32),p=path[at],q=path[at+1],tangent=Math.atan2(q.y-p.y,q.x-p.x);
    for(const side of [-1,1])leaves.push(plantLeaf('rose',p,tangent+side*(.91+variation*.08),length*size,side*.10,variation,detailed));
  }
  const tip=path.at(-1),before=path.at(-2);leaves.push(plantLeaf('rose',tip,Math.atan2(tip.y-before.y,tip.x-before.x),length*.36,bend*.2,variation,detailed));
  return {path,leaves};
}
