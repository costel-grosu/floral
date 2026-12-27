// Fine ornament grows from an arc-length rhythm on established stems. The
// clearance field can reject a beat, but it does not invent a new attachment.
import {cubic} from './curves.js';
import {photoJewel,photoLeafModel} from './photo-arrangements.js';
import {plantLeaf} from './foliage.js';
import {flowerRootOffset,hasFlowerAxis,pathTangent,flowerStemWidth} from './flower-support.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(engine,p)=>engine.panel.containsInset?engine.panel.containsInset(p,.25):engine.panel.contains({x:p.x/.895,y:p.y/.895},.25);
const insideFlower=(engine,flower)=>engine.panel.containsInset?engine.panel.containsInset(flower.center,flower.radius+.5):engine.panel.contains({x:flower.center.x/.895,y:flower.center.y/.895},(flower.radius+.5)/.895);
export const orderedFine=engine=>engine.filigreeStyle==='flowing'&&['filigree','jewels'].includes(engine.stage);
export function textureParentEligible(engine,parent){
  const event=engine.events[parent.event];if(event?.visitor||event?.flower?.variant?.startsWith('swallowtail'))return false;
  if(engine.filigreeStyle!=='even'||!['filigree','jewels'].includes(engine.stage))return true;
  const source=engine.events[parent.event];if(source.stage==='jewels')return false;
  if(engine.stage!=='filigree'||source.stage!=='filigree')return true;
  // Two linked curls at most; further detail spreads to another branch.
  if((source.fineDepth||1)>=2)return false;
  let cache=engine.textureParents;
  if(cache?.events!==engine.events)cache=engine.textureParents={events:engine.events,count:0,used:new Set()};
  for(let i=cache.count;i<engine.events.length;i++)if(engine.events[i].stage==='filigree')cache.used.add(engine.events[i].parent);
  cache.count=engine.events.length;return !cache.used.has(source.id);
}

function arcSamples(path){
  const lengths=[0];for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+distance(path[i-1],path[i]));
  const total=lengths.at(-1);
  return {total,at(s){
    let i=1;while(i<lengths.length-1&&lengths[i]<s)i++;
    const a=path[i-1],b=path[i],length=lengths[i]-lengths[i-1]||1,t=(s-lengths[i-1])/length;
    return {origin:P(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),tangent:{x:(b.x-a.x)/length,y:(b.y-a.y)/length}};
  }};
}
const local=(origin,tangent,x,y)=>P(origin.x+tangent.x*x-tangent.y*y,origin.y+tangent.y*x+tangent.x*y);

function rhythmPlan(engine){
  const key=engine.stage,cached=engine.finePlans?.[key];if(cached?.events===engine.events)return cached.targets;
  const scale=engine.maxRadius/14,scroll=key==='filigree',spacing=(scroll?8.2:5.8)*scale,rows=[];
  const sources=engine.events.filter(e=>['framework','companions','foliage'].includes(e.stage)&&!e.frame&&!e.companion&&!e.visitor&&!e.flower?.variant?.startsWith('swallowtail')&&e.path.length>3);
  for(const source of sources){
    const arc=arcSamples(source.path);if(arc.total<8*scale)continue;
    const row=[],endMargin=Math.max(3*scale,...engine.events.filter(e=>e.parent===source.id&&e.flower?.scaleTier==='large').map(e=>e.flower.radius+3*scale));
    for(let station=0,s=(scroll?4:7.8)*scale;s<arc.total-endMargin;s+=spacing,station++){
      const {origin,tangent}=arc.at(s),fraction=s/arc.total;
      const radius=(scroll?(fraction<.34?2.4:fraction<.7?2.05:1.75):1.15)*scale;
      const preferred=Math.abs(origin.x)>scale?(origin.x<0?1:-1):(station%2?1:-1);
      for(const side of [preferred,-preferred]){
        const center=local(origin,tangent,scroll?radius*1.7:7*scale,side*(scroll?radius*2:4.8*scale));
        row.push({...center,radius,origin,tangent,side,guide:source.id,station,arcLength:s,spacing,
          rhythmKey:`${key}:${source.id}:${station}:${side}`});
      }
    }
    rows.push(row);
  }
  // Interleave guides: a long early stem must not consume the entire budget.
  const targets=[];for(let i=0;i<Math.max(0,...rows.map(row=>row.length));i++)for(const row of rows)if(row[i])targets.push(row[i]);
  engine.finePlans??={};engine.finePlans[key]={events:engine.events,targets};return targets;
}
export function fineTarget(engine){
  const used=new Set(engine.events.map(e=>e.rhythm?.key)),excluded=new Set(engine.excluded.map(p=>p.rhythmKey));
  return rhythmPlan(engine).find(p=>!used.has(p.rhythmKey)&&!excluded.has(p.rhythmKey))||null;
}
export function fineParent(goal){return [{...goal.origin,event:goal.guide,hand:goal.side,tangent:goal.tangent}];}
function event(engine,goal,parent,path,decorations,width,radius,rule){
  return {id:engine.events.length,parent:parent.event,origin:{...goal.origin},target:structuredClone(goal),radius,hand:goal.side,width,path,decorations,stage:engine.stage,rule,plant:engine.events[parent.event]?.plant||photoLeafModel(engine,parent)||engine.pattern,
    rhythm:{key:goal.rhythmKey,guide:goal.guide,station:goal.station,side:goal.side,arcLength:goal.arcLength,spacing:goal.spacing},parentTangent:{...goal.tangent}};
}
export function orderedScroll(engine,goal,parent,hand){
  if(hand!==goal.side)return null;
  const scale=engine.maxRadius/14,side=goal.side,t=goal.tangent,base=goal.origin,turns=Math.PI*1.8,decay=1.7;
  for(const factor of [1,.84,.7]){
    const r=goal.radius*factor;if(r<1.2*scale)continue;
    const center=local(base,t,r*1.7,side*r*2),start=local(center,t,0,-side*r),join=distance(base,start),norm=Math.hypot(decay,turns);
    const endTangent={x:(t.x*turns-t.y*side*decay)/norm,y:(t.y*turns+t.x*side*decay)/norm};
    const path=cubic(base,local(base,t,join*.25,0),P(start.x-endTangent.x*join*.28,start.y-endTangent.y*join*.28),start,32);
    for(let i=1;i<=64;i++){const u=i/64,a=side*(-Math.PI/2+turns*u),rad=r*Math.exp(-decay*u);path.push(local(center,t,Math.cos(a)*rad,Math.sin(a)*rad));}
    const width=Math.max(.15,r*.075);
    if(!path.every(p=>inside(engine,p))||!engine.canPlacePath(path,width,parent,3.3*scale))continue;
    const decorations=[],a=path[17],b=path[18],leaf=plantLeaf(engine.events[parent.event]?.plant||photoLeafModel(engine,parent)||engine.pattern,a,Math.atan2(b.y-a.y,b.x-a.x)+side*.8,r*1.05,side*.15);leaf.kind='drop';
    if(leaf.outline.every(p=>inside(engine,p))&&engine.canPlaceMotif(leaf,parent))decorations.push(leaf);
    // A few scrolls end in a little bloom. Its fill covers the inner stem,
    // making the third scale part of the flourish rather than loose speckles.
    if(r>=1.9*scale&&(goal.station+goal.guide)%2===0){
      const flower={kind:'flower',variant:photoJewel(engine.pattern,goal.guide%2)||(goal.guide%2?'seedcluster':'microfloret'),center,radius:.95*scale,angle:Math.atan2(t.y,t.x),theme:engine.pattern,scaleTier:'small'};
      if(hasFlowerAxis(flower.variant)){
        const axis=pathTangent(path),end=path.at(-1),offset=flowerRootOffset(flower.variant)*flower.radius;
        flower.angle=Math.atan2(axis.y,axis.x);flower.center=P(end.x-offset*axis.x,end.y-offset*axis.y);
      }
      if(insideFlower(engine,flower)&&engine.canPlaceMotif(flower)){
        if(decorations.some(d=>distance(d.center,flower.center)<d.radius+flower.radius+.2*scale))decorations.length=0;
        decorations.push(flower);
      }
    }
    const e=event(engine,goal,parent,path,decorations,width,r,'stem rhythm → forward-facing scroll');
    if(decorations.at(-1)?.kind==='flower'){e.flower=decorations.at(-1);if(hasFlowerAxis(e.flower.variant))e.tipWidth=flowerStemWidth(e.flower,width);}return e;
  }
  return null;
}
export function orderedJewel(engine,goal,parent,hand){
  if(hand!==goal.side)return null;
  const scale=engine.maxRadius/14,base=goal.origin,t=goal.tangent,side=goal.side;
  const index=(goal.guide+Math.floor(goal.station/3))%2,variant=photoJewel(engine.pattern,index)||(index?'seedcluster':'microfloret');
  for(const factor of [1,.74,.5]){
    const length=7*scale*factor,tip=local(base,t,length,side*4.8*scale*factor);
    const path=cubic(base,local(base,t,length*.20,0),local(tip,t,-length*.28,0),tip,48),decorations=[];let lastAccepted=0;
    if(!path.every(p=>inside(engine,p))||!engine.canPlacePath(path,.11,parent,3*scale))continue;
    for(const [fraction,size] of [[.36,.9],[.69,1],[1,1.12]]){
      const at=Math.round(fraction*48),base=path[at],a=path[Math.max(0,at-1)],b=path[Math.min(48,at+1)],angle=Math.atan2(b.y-a.y,b.x-a.x),radius=size*scale,offset=flowerRootOffset(variant)*radius;
      const center=P(base.x-offset*Math.cos(angle),base.y-offset*Math.sin(angle));
      const flower={kind:'flower',variant,center,radius,angle,theme:engine.pattern,scaleTier:'small'};
      if(!insideFlower(engine,flower)||!engine.canPlaceMotif(flower)||decorations.some(d=>distance(d.center,center)<d.radius+flower.radius+.2*scale))continue;
      decorations.push(flower);lastAccepted=at;
    }
    if(!decorations.length)continue;
    // Stop at the last accepted flower rather than leaving a bare stem tip.
    path.length=lastAccepted+1;
    const e=event(engine,goal,parent,path,decorations,.11,goal.radius,`stem rhythm → ${variant} sprig`);e.flower=decorations.at(-1);if(hasFlowerAxis(variant))e.tipWidth=flowerStemWidth(e.flower,e.width);return e;
  }
  return null;
}
