// Independent rule implementations based on Appendix A and Figures 9–11.
// Published numerical rules are retained for the appendix family at scale=1.
// The figure families are reconstructions: their full source rules were not published.
import {cubic,leafShape} from './curves.js';
import {textureParentEligible} from './filigree.js';
import {PHOTO_ARRANGEMENTS} from './photo-arrangements.js';
import {WILD_ARRANGEMENTS,isWild,initializeWild,wildStageLimit,wildTarget,wildParents,proposeWild} from './wild-arrangements.js';
import {supportFlower,hasFlowerAxis,flowerStemWidth} from './flower-support.js';
import {wheatfieldStudy} from './wheatfield.js';
import {proposeField} from './field-growth.js';
import {NOUVEAU,isNouveau,plannedNouveau,initializeNouveau,nouveauTarget,nouveauParent,proposeNouveau,nouveauScroll,nouveauCompanion,nouveauFoliage,nouveauJewel} from './nouveau.js';
export {cubic,leafShape} from './curves.js';
export const ARRANGEMENTS = {
  ...NOUVEAU,
  wheatfield:wheatfieldStudy,
  ...PHOTO_ARRANGEMENTS,
  ...WILD_ARRANGEMENTS,
  spirals: {name:'Curling vines', reference:'Spiral experiment · Fig. 12', description:'The original exploratory spiral rule.', stages:['spirals']},
  flowers: {name:'Flower chains', reference:'Appendix A · Figs. 15–16', description:'A flower grows a straight stem and another flower; longer stems receive a leaf.', stages:['flowers']},
  layered: {name:'Flowers & leaves', reference:'Fig. 10 · reconstructed rules', description:'Vines first, then connected blossoms, leaves, and paired gap fillers.', stages:['vines','blossoms','leaves','accents']},
  willow: {name:'Willow branches', reference:'Fig. 11 · reconstructed rule', description:'Curved stems carry alternating, slender leaves into open space.', stages:['willow']},
  vase: {name:'Red vase ornament', reference:'Fig. 9 · reconstructed rules', description:'Planned flowers, flowing vines, then two scales of hooks and teardrops.', stages:['anchors','connections','hooks','filigree']}
};

const P=(x,y)=>({x,y,z:0});
const visitorEvent=event=>!!event?.visitor||!!event?.flower?.variant?.startsWith('swallowtail');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const lerp=(a,b,t)=>P(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const offset=(p,d,length)=>P(p.x+d.x*length,p.y+d.y*length);
const direction=(a,b)=>{const length=distance(a,b)||1;return {x:(b.x-a.x)/length,y:(b.y-a.y)/length};};
export function initializeArrangement(engine) {
  engine.stageIndex=0;engine.stageCounts={};engine.seeded=[];engine.anchors=[];
  if(isWild(engine.pattern)){initializeWild(engine);return;}
  if(isNouveau(engine.pattern)){initializeNouveau(engine);return;}
  if(engine.pattern!=='vase')return;
  const scale=engine.maxRadius/14,spacing=30*scale;
  const span=engine.panel.height-22,rows=Math.max(2,Math.round(span/spacing)),step=span/rows;
  for(let row=0;row<rows;row++){
    const y=-span/2+step*(row+.5)+(engine.variation(401+row)-.5)*step*.14,xShift=(engine.variation(503+row)-.5)*spacing*.15,xs=row%2?[0]:[-engine.panel.width*.25,engine.panel.width*.25];
    for(const x of xs){const anchor={...P(x+xShift,y),radius:8*scale,variant:row%2?'chrysanthemum':'lotus',index:engine.anchors.length};
      if(engine.panel.contains(anchor,anchor.radius+2))engine.anchors.push(anchor);}
  }
  // Connect each flower to the closest flower in a previous row; this is a tree.
  engine.anchors.forEach((a,i)=>{let candidates=engine.anchors.slice(0,i).filter(b=>b.y<a.y-.1);
    if(!candidates.length)candidates=engine.anchors.slice(0,i);
    a.source=candidates.sort((b,c)=>distance(a,b)-distance(a,c))[0]?.index??-1;});
}

export function stageLimit(engine) {
  if(engine.stageBudgets?.[engine.stage]!==undefined)return engine.stageBudgets[engine.stage];
  if(isWild(engine.pattern))return wildStageLimit(engine);
  const area=engine.panel.width*engine.panel.height/13000,detail=engine.detail;
  if(isNouveau(engine.pattern))return ['framework','blossoms','leaves'].includes(engine.stage)?engine.ornamentPlan.filter(p=>p.stage===engine.stage).length:Math.round(({companions:7+detail*9,foliage:16+detail*13,filigree:20+detail*24,jewels:18+detail*24}[engine.stage]||0)*area);
  if(engine.pattern==='layered')return {vines:Math.round(17*area),blossoms:Math.round(34*area),leaves:Math.round((65+detail*14)*area),accents:Math.round((32+detail*18)*area)}[engine.stage];
  if(engine.pattern==='vase')return {anchors:engine.anchors.length,connections:engine.anchors.length,hooks:Math.round(190*area),filigree:Math.round((160+detail*100)*area)}[engine.stage];
  return Math.round(260*engine.canvasSize**2);
}

export function fixedTarget(engine) {
  if(isWild(engine.pattern))return wildTarget(engine);
  if(plannedNouveau(engine))return nouveauTarget(engine);
  if(engine.pattern==='flowers'){
    const i=engine.seeds.findIndex((_,i)=>!engine.seeded.includes(i));
    if(i>=0)return {...engine.seeds[i],radius:3*engine.maxRadius/14,seedIndex:i};
  }
  if(engine.pattern==='vase'&&['anchors','connections'].includes(engine.stage)){
    const used=engine.events.filter(e=>e.stage===engine.stage).map(e=>e.anchorIndex);
    const target=engine.anchors.find(a=>!used.includes(a.index)&&!engine.excluded.some(p=>distance(p,a)<.01));
    if(target)return {...target,anchorIndex:target.index};
  }
  return null;
}

export function arrangementParents(engine,goal,baseParents) {
  if(isWild(engine.pattern))return wildParents(engine,goal);
  if(plannedNouveau(engine))return nouveauParent(engine,goal);
  if(isNouveau(engine.pattern))return baseParents.filter(p=>p.event>=0&&!engine.events[p.event].frame&&!engine.events[p.event].companion&&!visitorEvent(engine.events[p.event]));
  if(engine.pattern==='flowers'){
    if(goal.seedIndex!==undefined)return [{...goal,event:-1,hand:1,tangent:{x:0,y:1},radius:0}];
    return engine.events.filter(e=>e.flower).map(e=>({...e.flower.center,event:e.id,hand:e.hand,radius:e.flower.radius,tangent:{x:0,y:1}}))
      .sort((a,b)=>distance(a,goal)-distance(b,goal)).slice(0,12);
  }
  if(engine.pattern==='vase'&&engine.stage==='anchors')return [{...goal,event:-1,hand:1,tangent:{x:0,y:1}}];
  if(engine.pattern==='vase'&&engine.stage==='connections'){
    const source=engine.anchors[goal.source];
    const event=engine.events.find(e=>e.stage==='anchors'&&e.anchorIndex===goal.source);
    const origin=source||engine.seeds[0];
    // These stems originate under a flower disk, not on another exposed stem.
    // Give each its own exit direction so separate connections do not share
    // an occupied tangent corridor immediately outside the flower.
    return [{...origin,event:event?.id??-1,hand:goal.index%2?1:-1,radius:source?.radius||1,tangent:direction(origin,goal)}];
  }
  return baseParents;
}

function event(engine,goal,parent,hand,rule,path=[],decorations=[],width=.5) {
  return {id:engine.events.length,parent:parent.event,origin:P(parent.x,parent.y),target:{...goal},radius:goal.radius,hand,width,path,decorations,rule,stage:engine.stage,
    parentTangent:parent.tangent?{...parent.tangent}:null,terminal:!!parent.terminal};
}

export function curvedPath(parent,end,hand,bend=.28,endTangent=null) {
  const delta=direction(parent,end),len=distance(parent,end),normal={x:-delta.y*hand,y:delta.x*hand};
  const tangent=parent.tangent||delta;
  // Keep the first handle on the parent's tangent. Bowing that handle sideways
  // created angular forks; curvature belongs in the second handle instead.
  const c1=offset(parent,tangent,len*.36);
  const c2=endTangent?offset(end,endTangent,-len*.28):offset(offset(end,delta,-len*.32),normal,-len*bend);
  return cubic(parent,c1,c2,end,Math.max(32,Math.ceil(len*2.5)));
}

function flowerChain(engine,goal,parent,hand) {
  const scale=engine.maxRadius/14,radius=3*scale;
  if(goal.seedIndex!==undefined){
    const flower={kind:'flower',variant:'rosette',center:P(goal.x,goal.y),radius,angle:0};
    const e=event(engine,goal,parent,hand,'seed → flower',[],[flower]);e.flower=flower;e.seedIndex=goal.seedIndex;return e;
  }
  const len=Math.min(10*scale,distance(parent,goal));
  if(len<radius*2+.6)return null;
  const delta=direction(parent,goal),end=offset(parent,delta,len);
  const flower={kind:'flower',variant:'rosette',center:end,radius,angle:engine.events.length*.7};
  if(!engine.canPlaceMotif(flower))return null;
  const path=Array.from({length:Math.ceil(len*3)+1},(_,i)=>lerp(parent,end,i/Math.ceil(len*3)));
  if(!engine.canPlacePath(path,.42,parent,parent.radius+.8))return null;
  const decorations=[flower];
  if(len>8*scale){
    const leaf=leafShape(lerp(parent,end,.5),Math.atan2(delta.y,delta.x)+Math.PI/2,3*scale,.24,0);
    if(engine.canPlaceMotif(leaf))decorations.push(leaf);
  }
  const e=event(engine,goal,parent,hand,'flower → stem + flower [+ leaf]',path,decorations,.42);e.flower=flower;e.radius=radius;return e;
}

function willow(engine,goal,parent,hand) {
  const scale=engine.maxRadius/14,delta=direction(parent,goal),len=Math.min(distance(parent,goal)+goal.radius*.45,30*scale);
  if(len<6*scale)return null;
  const path=curvedPath(parent,offset(parent,delta,len),hand,.2);
  if(!engine.canPlacePath(path,.42,parent))return null;
  const decorations=[];let travelled=0,last=0,side=hand;
  for(let i=1;i<path.length-3;i++){
    travelled+=distance(path[i],path[i-1]);if(travelled-last<3.6*scale)continue;last=travelled;
    const tangent=direction(path[i],path[i+1]),angle=Math.atan2(tangent.y,tangent.x)+side*.85;
    const length=Math.min(9*scale,goal.radius*.85+3*scale),leaf=leafShape(path[i],angle,length,.14,side*.17,'willow');
    leaf.side=side;
    if(engine.canPlaceMotif(leaf)&&decorations.every(d=>distance(d.center,leaf.center)>(d.radius+leaf.radius)*.65))decorations.push(leaf);
    side*=-1;
  }
  if(!decorations.length)return null;
  return event(engine,goal,parent,hand,'stem → curved stem + alternating willow leaves',path,decorations,.42);
}

function layered(engine,goal,parent,hand) {
  const scale=engine.maxRadius/14;
  if(engine.stage==='vines'){
    const len=Math.min(distance(parent,goal)+goal.radius*.3,31*scale);
    if(len<8*scale)return null;
    const path=curvedPath(parent,offset(parent,direction(parent,goal),len),hand,.38);
    const width=parent.event<0?.85:Math.max(.42,Math.min(.78,(parent.width||.8)*(parent.terminal?.94:.8)));
    if(!engine.canPlacePath(path,width,parent))return null;
    return event(engine,goal,parent,hand,'vine → curved vine',path,[],width);
  }
  if(engine.stage==='blossoms'){
    const n=engine.stageCounts.blossoms||0,variant=n%3===0?'bluebell':'rosette';
    const size=(variant==='bluebell'?5.8:4.15)*(1+.09*Math.sin(n*2.4));
    const radius=Math.min(size*scale,goal.radius*.79);if(radius<2.2*scale)return null;
    const flower={kind:'flower',variant,center:P(goal.x,goal.y),radius,angle:Math.atan2(goal.y-parent.y,goal.x-parent.x)};
    if(!engine.canPlaceMotif(flower))return null;
    const path=supportFlower(curvedPath(parent,flower.center,hand,.18),flower);
    if(!engine.canPlacePath(path,.4,parent))return null;
    const e=event(engine,goal,parent,hand,'vine → subsidiary stem + blossom',path,[flower],.4);e.flower=flower;if(hasFlowerAxis(variant))e.tipWidth=flowerStemWidth(flower,e.width);return e;
  }
  if(engine.stage==='leaves'){
    const length=Math.min(11*scale,goal.radius*1.65);if(length<2.6*scale)return null;
    const delta=direction(parent,goal),attached=distance(parent,goal)<length*1.1;
    const base=attached?P(parent.x,parent.y):offset(goal,delta,-length*.5);
    const leaf=leafShape(base,Math.atan2(delta.y,delta.x),length,.26,hand*.36);
    if(!engine.canPlaceMotif(leaf,attached?parent:null))return null;
    const e=event(engine,goal,parent,hand,attached?'vine → attached leaf':'space → floating leaf',[],[leaf]);e.attached=attached;return e;
  }
  const r=Math.min(.85*scale,goal.radius*.48),angle=Math.atan2(goal.y-parent.y,goal.x-parent.x);
  const delta={x:Math.cos(angle),y:Math.sin(angle)},normal={x:-delta.y,y:delta.x};
  const pair=[-1,1].map(side=>leafShape(offset(goal,normal,side*r*.65),angle+side*.12,r*1.5,.28,.3,'accent'));
  if(pair.some(d=>!engine.canPlaceMotif(d)))return null;
  return event(engine,goal,parent,hand,'space → paired accents',[],pair,.2);
}

function vase(engine,goal,parent,hand) {
  const scale=engine.maxRadius/14;
  if(engine.stage==='anchors'){
    const flower={kind:'flower',variant:goal.variant,center:P(goal.x,goal.y),radius:goal.radius,angle:Math.PI/2};
    // Planned flowers may cover a seed point. Other planned flower disks must
    // remain disjoint; their positions are chosen before connecting the vines.
    if(!engine.panel.contains(flower.center,flower.radius+.6)||engine.events.some(e=>e.flower&&distance(e.flower.center,flower.center)<e.flower.radius+flower.radius+.5))return null;
    const e=event(engine,goal,parent,hand,'planned grid point → flower',[],[flower]);e.anchorIndex=goal.anchorIndex;e.flower=flower;return e;
  }
  if(engine.stage==='connections'){
    const path=curvedPath(parent,goal,hand,.33);
    const joinMargin=engine.cell*1.6+.5;
    if(!engine.canPlacePath(path,.55,parent,Math.max(2.8,(parent.radius||1)+joinMargin),{...goal,radius:goal.radius+joinMargin}))return null;
    const e=event(engine,goal,parent,hand,'planned flower → connecting vine → planned flower',path,[],.55);e.anchorIndex=goal.anchorIndex;return e;
  }
  const fine=engine.stage==='filigree';
  const r=Math.min((fine?1.9:3.8)*scale,goal.radius*.73);if(r<(fine?.48:1.35)*scale)return null;
  const angle=Math.atan2(parent.y-goal.y,parent.x-goal.x),start=P(goal.x+r*Math.cos(angle),goal.y+r*Math.sin(angle));
  const turns=Math.PI*1.72,decay=1.65;
  const tangent={x:-decay*Math.cos(angle)-hand*turns*Math.sin(angle),y:-decay*Math.sin(angle)+hand*turns*Math.cos(angle)};
  const tl=Math.hypot(tangent.x,tangent.y);tangent.x/=tl;tangent.y/=tl;
  const path=curvedPath(parent,start,hand,.12,tangent),join=path.length-1;
  for(let i=1;i<=48;i++){const t=i/48,a=angle+hand*t*turns,rad=r*Math.exp(-decay*t);path.push(P(goal.x+rad*Math.cos(a),goal.y+rad*Math.sin(a)));}
  const width=Math.max(.075,Math.min(.22,r*.065));
  if(!engine.canPlacePath(path,width,parent,fine?1.1:2))return null;
  const drops=[];
  for(let i=join+5;i<path.length-4;i+=6){const a=path[i],b=path[i+1],dir=direction(a,b),leaf=leafShape(a,Math.atan2(dir.y,dir.x)-hand*1.15,Math.min(.82*scale,r*.32),.43,hand*.15,'drop');
    if(engine.canPlaceMotif(leaf))drops.push(leaf);}
  return event(engine,goal,parent,hand,fine?'hook → fine curl + teardrops':'vine → hook + teardrops',path,drops,width);
}

export function proposeArrangement(engine,goal,parent,hand) {
  if(engine.pattern==='wheatfield'&&engine.stage!=='framework')return proposeField(engine,goal,parent,hand);
  if(isWild(engine.pattern))return proposeWild(engine,goal,parent,hand);
  if(isNouveau(engine.pattern))return plannedNouveau(engine)?proposeNouveau(engine,goal,parent,hand):engine.stage==='companions'?nouveauCompanion(engine,goal,parent,hand):engine.stage==='foliage'?nouveauFoliage(engine,goal,parent,hand):engine.stage==='jewels'?nouveauJewel(engine,goal,parent,hand):nouveauScroll(engine,goal,parent,hand);
  if(engine.pattern==='flowers')return flowerChain(engine,goal,parent,hand);
  if(engine.pattern==='willow')return willow(engine,goal,parent,hand);
  if(engine.pattern==='layered')return layered(engine,goal,parent,hand);
  if(engine.pattern==='vase')return vase(engine,goal,parent,hand);
  return null;
}
export const plannedStage=engine=>isWild(engine.pattern)||plannedNouveau(engine)||(engine.pattern==='vase'&&['anchors','connections'].includes(engine.stage));
export const eligibleParent=(engine,p)=>
  !(p.event>=0&&visitorEvent(engine.events[p.event]))&&(!isNouveau(engine.pattern)||(p.event>=0&&!engine.events[p.event].frame&&!engine.events[p.event].companion&&textureParentEligible(engine,p)));
