import {photoMotifGeometry,PHOTO_PATTERN_PALETTES} from './photo-motifs.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const isButterflyVariant=variant=>variant==='swallowtail'||variant==='swallowtail-botanical';
const suitable=event=>!event.visitor&&event.flower?.scaleTier==='large'&&/^(buddleia-spike|hydrangea-head)(-botanical)?$/.test(event.flower.variant);

function hostAnchors(host,palette,variation){
  const flower=host.flower,angle=flower.angle||0,axis=P(Math.cos(angle),Math.sin(angle)),normal=P(-axis.y,axis.x);
  const points=photoMotifGeometry(flower,palette).filter(part=>part.fill).flatMap(part=>part.points);
  const anchors=[];
  if(flower.variant.startsWith('buddleia')){
    const inward=(-flower.center.x*normal.x-flower.center.y*normal.y)>=0?1:-1;
    for(const station of [.16,-.22,.47,-.48])for(const side of [inward,-inward]){
      const x=station+(variation-.5)*.18;
      let best=null,score=-Infinity;
      for(const point of points){
        const dx=(point.x-flower.center.x)/flower.radius,dy=(point.y-flower.center.y)/flower.radius;
        const along=dx*axis.x+dy*axis.y,across=(dx*normal.x+dy*normal.y)*side;
        if(Math.abs(along-x)>.19)continue;
        const value=across-Math.abs(along-x)*.55;if(value>score){score=value;best=point;}
      }
      if(best)anchors.push({point:best,outward:P(normal.x*side,normal.y*side)});
    }
  }else{
    const inward=Math.atan2(-flower.center.y,-flower.center.x);
    for(const turn of [0,.7,-.7,1.4,-1.4,2.1,-2.1,Math.PI]){
      const a=inward+turn+(variation-.5)*.3,outward=P(Math.cos(a),Math.sin(a));
      const point=points.reduce((best,p)=>(p.x-flower.center.x)*outward.x+(p.y-flower.center.y)*outward.y>(best.x-flower.center.x)*outward.x+(best.y-flower.center.y)*outward.y?p:best,points[0]);
      anchors.push({point,outward});
    }
  }
  return anchors;
}
function fits(engine,visitor,host,palette){
  const {center,radius}=visitor;
  if(!(engine.panel.containsInset?engine.panel.containsInset(center,radius+.5):engine.panel.contains({x:center.x/.925,y:center.y/.925},(radius+.5)/.925)))return false;
  for(const event of engine.events){
    if(event===host||!event.flower)continue;
    const other=event.flower,margin=event.visitor?radius*.8:.35;
    if(distance(center,other.center)<radius+other.radius+margin)return false;
  }
  const parts=photoMotifGeometry(visitor,palette),hostRadius=host.flower.radius+engine.cell*1.6;
  // The host may be overlapped intentionally. Outside its collision disk,
  // sample actual filled wings so neighboring leaves/stems retain their space.
  for(const part of parts.filter(p=>p.fill)){
    const samples=part.points.filter((_,i)=>i%Math.max(1,Math.floor(part.points.length/12))===0);
    samples.push(part.points.reduce((c,p)=>P(c.x+p.x/part.points.length,c.y+p.y/part.points.length),P(0,0)));
    for(const point of samples)if(distance(point,host.flower.center)>hostRadius&&engine.clearance(point)<engine.cell*.20)return false;
  }
  return true;
}

export function proposeButterflyVisitor(engine,variant,wanted){
  if(!isButterflyVariant(variant))return null;
  const cached=engine.visitorAttempt;if(cached?.events===engine.events&&cached.count===engine.events.length&&cached.variant===variant)return cached.result;
  const remember=result=>{engine.visitorAttempt={events:engine.events,count:engine.events.length,variant,result};return result;};
  const hosts=engine.events.filter(suitable),visitors=engine.events.filter(e=>e.visitor);
  const limit=Math.min(engine.detail===1?1:3,Math.max(1,Math.ceil(hosts.length/3)));
  if(!hosts.length||visitors.length>=limit)return remember(null);
  const used=new Set(visitors.map(e=>e.visitor.hostId)),palette=PHOTO_PATTERN_PALETTES[engine.pattern],scale=engine.maxRadius/14;
  const available=hosts.filter(e=>!used.has(e.id)).sort((a,b)=>{
    const rank=e=>(visitors.length?Math.min(...visitors.map(v=>distance(v.flower.center,e.flower.center))):0)+engine.variation(9201+e.id)*8*scale;
    return rank(b)-rank(a)||a.id-b.id;
  });
  for(const host of available){
    const radius=Math.min(wanted*scale*(.92+engine.variation(9301+host.id)*.12),host.flower.radius*.55);
    if(radius<2.8*scale)continue;
    const anchors=hostAnchors(host,palette,engine.variation(9401+host.id));
    for(const [index,{point:anchor,outward}] of anchors.entries())for(const mode of ['perched','hovering']){
      const gap=(mode==='perched'?.06:.38)*radius,offset=.36*radius+gap;
      const center=P(anchor.x+outward.x*offset,anchor.y+outward.y*offset),angle=Math.atan2(-outward.y,-outward.x)+(engine.variation(9501+host.id*17+index)-.5)*.22;
      const flower={kind:'flower',variant,center,radius,angle,theme:engine.pattern,scaleTier:'medium',visitor:true,layerOffset:12};
      if(!fits(engine,flower,host,palette))continue;
      return remember({id:engine.events.length,parent:host.id,origin:{...anchor},target:{...center,radius},radius,hand:outward.x<0?-1:1,width:0,path:[],decorations:[flower],flower,stage:'companions',
        visitor:{hostId:host.id,mode,anchor:{...anchor}},rule:`large inflorescence → ${mode} swallowtail visitor`});
    }
  }
  return remember(null);
}
