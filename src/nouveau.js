// Original Art Nouveau studies: composed frameworks, followed by occupancy-
// checked foliage and small adaptive curls. These are not rules from the paper.
import {cubic,leafShape} from './curves.js';
import {flowerPackingScale} from './packing.js';
import {orderedFine,fineTarget,fineParent,orderedScroll,orderedJewel} from './filigree.js';
import {PHOTO_ARRANGEMENTS,isPhotoArrangement,initializePhotoArrangement,photoJewel,photoLeafModel} from './photo-arrangements.js';
import {plantLeaf,plantFoliage,flowerPlant,finishLeaf,lilyBlade} from './foliage.js';
import {supportFlower,flowerAttachment,hasFlowerAxis,flowerStemWidth} from './flower-support.js';
import {isButterflyVariant,proposeButterflyVisitor} from './butterfly-visitors.js';
import {wheatfieldStudy} from './wheatfield.js';
import {initializeField} from './field-growth.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const NOUVEAU={
  lily:{
    name:'Lilies & harebells',reference:'Art Nouveau · original study',
    description:'Lilies open above nodding harebells. Paired stems sweep up through long leaves, gold scrolls and small star flowers.',
    stages:['framework','blossoms','leaves','companions','foliage','filigree','jewels'],
    companions:['bellflower','starflower','seedpod'],
    preset:{kind:'arch',aspect:.88}
  },
  iris:{name:'Iris arabesque',reference:'Art Nouveau · original study',description:'Irises with long sword blades and parallel veins; hanging bells carry softer heart-shaped leaves.',stages:['framework','blossoms','leaves','companions','foliage','filigree','jewels'],companions:['bellflower','starflower','seedpod'],preset:{kind:'arch',aspect:.78}},
  ginkgo:{name:'Ginkgo nocturne',reference:'Art Nouveau · original study',description:'Notched jade fans with radiating forked veins, palmettes, seedpods and gold scrollwork.',stages:['framework','blossoms','leaves','companions','foliage','filigree','jewels'],companions:['palmette','seedpod','starflower'],preset:{kind:'arch',aspect:.85}},
  rose:{name:'Rose lattice',reference:'Art Nouveau · original study',description:'Coral roses with five-leaflet compound leaves, serrated edges and branching veins, among ivory bells and gold curls.',stages:['framework','blossoms','leaves','companions','foliage','filigree','jewels'],companions:['bellflower','starflower','seedpod'],preset:{kind:'rectangle',aspect:.86}}
};
const botanicalDefinition=pattern=>pattern==='wheatfield'?wheatfieldStudy:NOUVEAU[pattern]||PHOTO_ARRANGEMENTS[pattern];
export const isNouveau=pattern=>!!botanicalDefinition(pattern);
export const plannedNouveau=engine=>isNouveau(engine.pattern)&&(['framework','blossoms','leaves'].includes(engine.stage)||orderedFine(engine));

export function initializeNouveau(engine) {
  engine.finePlans=null;engine.textureParents=null;
  if(isPhotoArrangement(engine.pattern)){initializePhotoArrangement(engine);return;}
  const plan=[],w=engine.panel.width/100,page=engine.canvasSize,scale=engine.maxRadius/14,steps=Math.ceil(100*page);
  const xy=([x,y])=>{
    if(engine.randomSeed){
      const phase=Math.max(0,Math.min(1,(y+56)/110)),envelope=Math.sin(phase*Math.PI),edge=Math.max(.15,1-(x/52)**2),oldX=x;
      x+=((engine.variation(101)-.5)*9+(engine.variation(102)-.5)*8*Math.sin(phase*Math.PI*2))*envelope*edge;
      y+=(engine.variation(103)-.5)*5*Math.sin(oldX*Math.PI/50)*envelope;
    }
    return P(x*w,y*page);
  },curve=(a,b,c,d)=>cubic(xy(a),xy(b),xy(c),xy(d),steps);
  const add=spec=>{const item={...spec,index:plan.length};plan.push(item);return item;};
  const stem=(a,b,c,d,width=.7,source=null)=>{
    let path=curve(a,b,c,d);
    if(source!==null){
      const guide=plan[source].path,anchor=guide.reduce((best,p)=>distance(p,path[0])<distance(best,path[0])?p:best,guide[0]);
      const handle=xy(b),dx=anchor.x-path[0].x,dy=anchor.y-path[0].y;
      path=cubic(anchor,P(handle.x+dx,handle.y+dy),xy(c),xy(d),steps);
    }
    return add({stage:'framework',path,width,source,plant:engine.pattern});
  };
  const bloomScale=Math.min(1,w/(page*.78))*scale;
  const flower=(source,radius,variant,angle=Math.PI/2,limit=Infinity)=>{
    const bloom={stage:'blossoms',center:{...source.path.at(-1)},radius:Math.min(radius*bloomScale,limit),variant,angle:angle+(engine.variation(211+source.index)-.5)*.24,source:source.index};
    source.path=supportFlower(source.path,bloom);if(hasFlowerAxis(variant))source.tipWidth=flowerStemWidth(bloom,source.width);return add(bloom);
  };
  const leaves=(source,samples,length=12,slender=.24)=>{
    for(let i=0;i<samples.length;i++){
      const [fraction,side]=samples[i],at=Math.round((source.path.length-1)*fraction),base=source.path[at],next=source.path[Math.min(at+1,source.path.length-1)];
      add({stage:'leaves',center:base,angle:Math.atan2(next.y-base.y,next.x-base.x)+side*(engine.pattern==='iris'?.48:.85),length:length*scale,slender,bend:side*(engine.pattern==='iris'?.08:.18),source:source.index,leafModel:engine.pattern});
    }
  };
  // An inset frame follows all three available boundaries.
  for(const inset of [0.91,0.96])add({stage:'framework',path:engine.panel.outline().map(p=>P(p.x*inset,p.y*inset)),width:inset===.91?.22:.12,ink:'frame',frame:true});
  if(engine.pattern==='wheatfield'){
    if(engine.panel.fieldGrowth){
      engine.ornamentPlan=[];
      engine.panel.fieldGrowth.initialize(engine);
      return;
    }
    initializeField(engine);
    engine.ornamentPlan=plan;
    return;
  }
  if(engine.pattern==='lily'){
    const blade=(source,a,b,c,d,halfWidth)=>{
      const start=xy(a),base=source.path.reduce((best,p)=>distance(p,start)<distance(best,start)?p:best);
      const vein=cubic(base,xy(b),xy(c),xy(d),56);
      const leaf=lilyBlade(vein,halfWidth*Math.min(scale,page));
      add({stage:'leaves',center:base,source:source.index,leafModel:'lily',leaf,radius:leaf.radius});
    };
    const scroll=(source,start,...sections)=>{
      const base=xy(start),join=source.path.reduce((best,p)=>distance(p,base)<distance(best,base)?p:best);
      const path=[join];
      for(const [b,c,d] of sections)path.push(...cubic(path.at(-1),xy(b),xy(c),xy(d),32).slice(1));
      const end=path.at(-1),prev=path.at(-2),angle=Math.atan2(end.y-prev.y,end.x-prev.x);
      const drop=leafShape(end,angle,1.8*scale,.35,0,'accent');
      if(path.every(p=>insideFrame(engine,p))&&drop.outline.every(p=>insideFrame(engine,p))){
        add({stage:'framework',source:source.index,path,width:.35,tipWidth:.12,ink:'frame',companion:true,drop});
      }
    };
    const blooms=[],sprays=[],oval=engine.panel.kind==='ellipse';
    for(const side of [-1,1]){
      const at=(x,y)=>[x*side,y];
      // Interwoven stems meet again at the foot of the crown.
      const trunk=stem(at(0,-56),at(0,-39),at(18,-27),at(0,-10),.88);
      trunk.path.push(...curve(at(0,-10),at(-18,7),at(0,17),at(0,25)).slice(1));
      trunk.tipWidth=.40;
      // The upper sprays turn back over their crests before the bells open.
      const shoulder=at(25,38);
      const high=stem(at(0,-10),at(19,5),at(5,38),shoulder,.91,trunk.index);
      high.path.push(...curve(shoulder,at(39,38),at(31,25),at(26,18)).slice(1));
      const middle=stem(at(0,-54),at(6,-29),at(35,-27),at(21,-6),.96,trunk.index);
      const low=oval?stem(at(8,-38),at(31,-11),at(36,-24),at(24,-32),.75,middle.index):
        stem(at(8,-38),at(33,-8),at(41,-25),at(28,-34),.75,middle.index);
      for(const source of [trunk,high,middle,low])source.ribbonSide=side;
      blooms.push([high,10.6,'harebell'],[middle,12.4,'lily'],[low,9.3,'harebell']);
      sprays.push({side,at,trunk,high,middle,low});
    }
    const crown=stem([0,25],[0,28],[0,33],[0,38],.62,sprays[0].trunk.index);
    crown.ribbonSide=0;
    blooms.push([crown,15.4,'lily']);
    // Reserve all seven focal sites before supportFlower trims the stems.
    // At large sizes neighbors share the remaining space in their original ratio.
    const centers=blooms.map(([source])=>source.path.at(-1));
    for(const [i,[source,radius,variant]] of blooms.entries()){
      let limit=radius*bloomScale;
      for(const [j,other] of centers.entries())if(i!==j){
        const available=distance(centers[i],other)-.85;
        limit=Math.min(limit,available*radius/(radius+blooms[j][1]));
      }
      while(limit>1&&!insideFlowerFrame(engine,centers[i],limit+.1))limit*=.96;
      flower(source,radius,variant,Math.PI/2,limit);
    }
    for(const {side,at,trunk,high,middle,low} of sprays){
      scroll(middle,at(23,-14),
        [at(24,-7),at(41,-8),at(41,5)],
        [at(41,13),at(30,11),at(31,5)],
        [at(32,1),at(38,4),at(35,6)]);
      if(oval){
        blade(trunk,at(0,-56),at(9,-37),at(23,-51),at(32,-36),2);
        blade(trunk,at(0,-56),at(6,-53),at(11,-56),at(21,-49),1);
      }else{
        scroll(trunk,at(0,-56),
          [at(16,-41),at(40,-59),at(41,-46)],
          [at(41,-41),at(33,-44),at(37,-47)]);
        blade(trunk,at(0,-56),at(17,-34),at(31,-57),at(41,-36),2.65);
        blade(trunk,at(0,-56),at(12,-52),at(16,-59),at(32,-51),1.4);
      }
      blade(middle,at(11,-34),at(24,-20),at(42,-21),at(40,2),1.8);
      blade(high,at(12,13),at(16,26),at(18,30),at(28,32),1.45);
      blade(high,at(29,37),at(38,31),at(34,21),at(38,9),1.2);
      blade(trunk,at(-6,13),at(-1,23),at(-3,24),at(-7,28),1.4);
      leaves(high,[[.21,side],[.39,-side],[.57,side],[.72,-side]],14);
      leaves(middle,[[.25,side],[.56,side],[.74,-side]],13);
      leaves(low,[[.42,-side],[.75,side]],10);
    }
  }else if(engine.pattern==='iris'){
    const main=stem([0,-56],[32,-23],[-31,4],[4,35],.95);
    const left=stem([0,-51],[20,-25],[-34,-20],[-25,8],.68,main.index);
    const right=stem([1,-42],[-24,-10],[34,-25],[27,-5],.60,main.index);
    const bud=stem([-2,-31],[-27,6],[-20,31],[-15,45],.36,main.index);
    flower(main,10.6,'iris',1.45);flower(left,9,'iris',1.8);flower(right,8.5,'iris',1.0);flower(bud,3.8,'bud',1.5);
    leaves(main,[[.13,-1],[.32,1],[.51,-1],[.72,-1]],16,.18);
    leaves(left,[[.23,1],[.48,1],[.68,-1]],12,.20);
    leaves(right,[[.2,-1],[.48,-1],[.73,1]],11,.19);
    for(const [angle,length] of [[2.03,39],[1.06,34],[2.43,27]])add({stage:'leaves',center:main.path[Math.round((main.path.length-1)*.015)],angle,length:length*scale,slender:.085,bend:.06,source:main.index,leafModel:'iris'});
  }else if(engine.pattern==='ginkgo'){
    const trunk=stem([0,-56],[0,-25],[0,2],[0,39],.8);flower(trunk,10.8,'ginkgo',Math.PI/2);
    for(const side of [-1,1]){
      const upper=stem([0,-39],[side*38,-20],[side*17,13],[side*23,28],.75,trunk.index);
      const middle=stem([0,-42],[side*32,-36],[side*38,-10],[side*31,3],.65,trunk.index);
      const lower=stem([0,-48],[side*30,-51],[side*40,-39],[side*28,-22],.52,trunk.index);
      flower(upper,9.3,'ginkgo',Math.PI/2-side*.28);flower(middle,8.5,'ginkgo',Math.PI/2-side*.7);flower(lower,8,'ginkgo',Math.PI/2+side*.4);
      leaves(upper,[[.30,side],[.56,-side],[.75,-side]],10,.21);
      leaves(middle,[[.26,side],[.50,-side]],9,.23);leaves(lower,[[.38,-side]],8,.23);
    }
    leaves(trunk,[[.48,1],[.59,-1],[.73,1]],11,.18);
  }else{
    const stalks=[];
    for(const side of [-1,1]){
      const low=stem([0,-55],[side*43,-46],[side*41,-16],[0,-8],.72);
      const high=stem([0,-8],[-side*40,1],[-side*38,36],[0,48],.70,low.index);
      stalks.push(low,high);
      leaves(low,[[.18,-side],[.38,side],[.63,side],[.82,-side]],12,.31);
      leaves(high,[[.16,side],[.43,-side],[.63,-side],[.82,side]],12,.31);
      const branch=stem([side*25,-27],[side*35,-16],[side*34,-4],[side*24,9],.48,low.index);
      flower(branch,9,'rose',side*.3);leaves(branch,[[.44,-side]],9,.29);
    }
    flower(stalks[1],9.2,'rose',.2);
    add({stage:'blossoms',center:xy([0,-8]),radius:9.5*scale,variant:'rose',angle:-.2,source:stalks[0].index});
    add({stage:'blossoms',center:xy([0,-49]),radius:8*scale,variant:'rose',angle:.4,source:stalks[0].index});
  }
  // Fine companion lines turn selected stems into flowing ornamental ribbons.
  const primary=plan.filter(p=>p.stage==='framework'&&!p.frame&&!p.companion);
  for(const [i,source] of primary.entries()){
    if(engine.pattern==='iris'&&i>1)continue;
    const side=source.ribbonSide??(engine.pattern==='ginkgo'?(i%2?1:-1):1);
    if(side===0)continue;
    const path=source.path.map((p,j)=>{
      const a=source.path[Math.max(0,j-1)],b=source.path[Math.min(source.path.length-1,j+1)],length=distance(a,b)||1;
      const offset=side*1.35*Math.sin(j/(source.path.length-1)*Math.PI);
      return P(p.x-(b.y-a.y)/length*offset,p.y+(b.x-a.x)/length*offset);
    });
    add({stage:'framework',path,width:.15,source:source.index,ink:'frame',companion:true});
  }
  // Stage selection traverses the plan without changing its source identifiers.
  engine.ornamentPlan=plan;
}

export function nouveauTarget(engine) {
  if(orderedFine(engine))return fineTarget(engine);
  const used=new Set(engine.events.map(e=>e.planIndex));
  const item=engine.ornamentPlan.find(p=>p.stage===engine.stage&&!used.has(p.index)&&!engine.excluded.some(q=>q.planIndex===p.index));
  if(!item)return null;
  const center=item.center||item.path.at(-1);
  return {...center,radius:item.radius||item.length*.5||1,planIndex:item.index};
}
export function nouveauParent(engine,goal) {
  if(orderedFine(engine))return fineParent(goal);
  const item=engine.ornamentPlan[goal.planIndex],origin=item.path?.[0]||(item.stage==='blossoms'?flowerAttachment(item):item.center),source=engine.events.find(e=>e.planIndex===item.source);
  return [{...origin,event:source?.id??-1,hand:item.index%2?1:-1,tangent:{x:0,y:1}}];
}
export function proposeNouveau(engine,goal,parent,hand) {
  if(orderedFine(engine))return engine.stage==='filigree'?orderedScroll(engine,goal,parent,hand):orderedJewel(engine,goal,parent,hand);
  const item=engine.ornamentPlan[goal.planIndex],decorations=[];let path=item.path||[];
  if(engine.stage==='framework'){
    if(!path.every(p=>engine.panel.contains(p,item.width*.5+.35)))return null;
    if(item.drop)decorations.push(item.drop);
  }else if(engine.stage==='blossoms'){
    const flower={kind:'flower',variant:item.variant,center:{...item.center},radius:item.radius,angle:item.angle,scaleTier:item.scaleTier||(item.variant==='bud'?'medium':'large')};
    if(!engine.panel.contains(flower.center,flower.radius+.6)||engine.events.some(e=>e.flower&&distance(e.flower.center,flower.center)<e.flower.radius*flowerPackingScale(e.flower,engine.packingTightness)+flower.radius*flowerPackingScale(flower,engine.packingTightness)+.8))return null;
    decorations.push(flower);
  }else if(item.leaf){
    if(!item.leaf.outline.every(p=>insideFrame(engine,p)))return null;
    decorations.push(item.leaf);
  }else{
    for(const size of [1,.82,.65]){
      for(const turn of [0,.28,-.28]){
        const foliage=plantFoliage(item.leafModel||engine.pattern,item.center,item.angle+turn,item.length*size,item.bend,engine.variation(2201+item.index),false);
        if(foliage.leaves.every(leaf=>leaf.outline.every(p=>insideFrame(engine,p))&&engine.canPlaceMotif(leaf,parent))&&
          foliage.path.every(p=>insideFrame(engine,p))&&(!foliage.path.length||engine.canPlacePath(foliage.path,.18,parent))){decorations.push(...foliage.leaves.map(finishLeaf));path=foliage.path;break;}
      }
      if(decorations.length)break;
    }
    if(!decorations.length)return null;
  }
  const e={id:engine.events.length,parent:parent.event,origin:P(parent.x,parent.y),target:{...goal},radius:goal.radius,hand,width:item.width||.3,path,decorations,stage:engine.stage,planIndex:item.index,
    rule:engine.stage==='framework'?(item.frame?'boundary → inset ornamental frame':'guide → flowing structural stem'):engine.stage==='blossoms'?'stem endpoint → focal blossom':`stem sample → attached ${item.leafModel} foliage`};
  if(item.ink)e.ink=item.ink;if(item.frame)e.tipWidth=e.width;else if(item.tipWidth)e.tipWidth=item.tipWidth;
  const plant=item.plant||item.leafModel||flowerPlant(item.variant);if(plant)e.plant=plant;
  e.frame=!!item.frame;e.companion=!!item.companion;
  if(path.length&&parent.event>=0)e.terminal=distance(path[0],engine.events[parent.event].path.at(-1))<.01;
  if(decorations[0]?.kind==='flower')e.flower=decorations[0];
  return e;
}

const insideFrame=(engine,p)=>engine.panel.containsInset?engine.panel.containsInset(p,.25):engine.panel.contains({x:p.x/.895,y:p.y/.895},.25);
const insideFlowerFrame=(engine,center,radius)=>engine.panel.containsInset?engine.panel.containsInset(center,radius):engine.panel.contains({x:center.x/.895,y:center.y/.895},radius/.895);
function connection(parent,end,hand) {
  const gap=distance(parent,end),dx=(end.x-parent.x)/(gap||1),dy=(end.y-parent.y)/(gap||1),t=parent.tangent;
  return cubic(parent,P(parent.x+t.x*gap*.34,parent.y+t.y*gap*.34),P(end.x-dx*gap*.28-dy*hand*gap*.13,end.y-dy*gap*.28+dx*hand*gap*.13),end,Math.max(24,Math.ceil(gap*2.5)));
}
function parentPlant(engine,parent){
  const photo=photoLeafModel(engine,parent);if(photo)return photo;
  let event=engine.events[parent.event];
  while(event){const model=event.plant||flowerPlant(event.flower?.variant);if(model)return model;event=engine.events[event.parent];}
  return engine.pattern;
}
function adaptiveEvent(engine,goal,parent,hand,rule,path,decorations,width) {
  return {id:engine.events.length,parent:parent.event,origin:P(parent.x,parent.y),target:{...goal},radius:goal.radius,hand,width,path,decorations,stage:engine.stage,rule,terminal:!!parent.terminal,plant:parentPlant(engine,parent)};
}
export function nouveauCompanion(engine,goal,parent,hand) {
  const source=engine.events[parent.event];if(source?.visitor||isButterflyVariant(source?.flower?.variant))return null;
  const scale=engine.maxRadius/14,gap=distance(parent,goal);
  const definition=botanicalDefinition(engine.pattern),choices=definition.companions.slice(0,engine.variety-1),n=engine.stageCounts.companions||0;
  const sequence=definition.companionSequence?.filter(variant=>choices.includes(variant))||choices;let companion=sequence[n%sequence.length];
  if(isButterflyVariant(companion)){
    const visitor=proposeButterflyVisitor(engine,companion,definition.companionRadii[companion]);if(visitor)return visitor;
    const plants=sequence.filter(variant=>!isButterflyVariant(variant));companion=plants[n%plants.length];
  }
  if(gap<3*scale)return null;
  const length=Math.min(gap,27*scale),center=P(parent.x+(goal.x-parent.x)*length/gap,parent.y+(goal.y-parent.y)*length/gap);
  const variants=engine.canvasSize>1.1&&n%4===0?[{variant:definition.focal||engine.pattern,focal:true},{variant:companion,focal:false}]:[{variant:companion,focal:false}];
  for(const {variant,focal} of variants){
    const wanted=focal?8.6:(definition.companionRadii?.[variant]??{bellflower:4.6,palmette:4.8,starflower:4.2,seedpod:3.8}[variant]);
    const radius=Math.min(wanted*scale,engine.flowerClearance(center,{variant,scaleTier:focal?'large':'medium'})*.78);if(radius<(focal?8:2.8)*scale)continue;
    const flower={kind:'flower',variant,center,radius,angle:Math.atan2(center.y-parent.y,center.x-parent.x),theme:engine.pattern,scaleTier:focal?'large':'medium'};
    if(!insideFlowerFrame(engine,center,radius+.6)||!engine.canPlaceMotif(flower))continue;
    const width=focal?.42:.30,path=supportFlower(connection(parent,center,hand),flower);
    if(!path.every(p=>insideFrame(engine,p))||!engine.canPlacePath(path,width,parent))continue;
    const event=adaptiveEvent(engine,goal,parent,hand,`open space → subsidiary stem + ${variant}`,path,[flower],width);event.flower=flower;event.plant=flowerPlant(variant,event.plant);if(hasFlowerAxis(variant))event.tipWidth=flowerStemWidth(flower,width);return event;
  }
  return null;
}
export function nouveauFoliage(engine,goal,parent,hand) {
  const scale=engine.maxRadius/14,gap=distance(parent,goal);if(gap>25*scale||gap<2)return null;
  const angle=Math.atan2(goal.y-parent.y,goal.x-parent.x),dx=Math.cos(angle),dy=Math.sin(angle);
  const model=parentPlant(engine,parent),length=Math.min((model==='ginkgo'?14:16)*scale,goal.radius*(model==='ginkgo'?1.40:1.75));if(length<4*scale)return null;
  const base=P(goal.x-dx*length*.46,goal.y-dy*length*.46),path=connection(parent,base,hand),width=.24;
  if(!path.every(p=>insideFrame(engine,p))||!engine.canPlacePath(path,width,parent))return null;
  const foliage=plantFoliage(model,base,angle,length,hand*(model==='iris'?.08:.20),engine.variation(3301+engine.events.length),false);
  if(!foliage.leaves.every(leaf=>leaf.outline.every(p=>insideFrame(engine,p))&&engine.canPlaceMotif(leaf,parent))||
    !foliage.path.every(p=>insideFrame(engine,p))||!engine.canPlacePath(foliage.path,.15,parent))return null;
  path.push(...foliage.path.slice(1));return adaptiveEvent(engine,goal,parent,hand,`open space → attached ${model} foliage`,path,foliage.leaves.map(finishLeaf),width);
}
export function nouveauScroll(engine,goal,parent,hand) {
  const tidy=engine.filigreeStyle==='even',scale=engine.maxRadius/14,r=Math.min((tidy?2.6:4.5)*scale,goal.radius*.73),gap=distance(parent,goal);
  if(r<(tidy?1.8:1.15)*scale||gap>(tidy?14:17)*scale||gap<r*.8)return null;
  if(tidy){
    if(hand!==(goal.x<0?1:-1))return null;
    if(engine.events.some(e=>e.stage==='filigree'&&distance(e.target,goal)<e.radius+r+1.25*scale))return null;
  }
  const angle=Math.atan2(parent.y-goal.y,parent.x-goal.x),start=P(goal.x+r*Math.cos(angle),goal.y+r*Math.sin(angle));
  const turns=Math.PI*1.85,decay=1.65,dx=-decay*Math.cos(angle)-hand*turns*Math.sin(angle),dy=-decay*Math.sin(angle)+hand*turns*Math.cos(angle),len=Math.hypot(dx,dy);
  const tangent=parent.tangent,join=distance(parent,start);
  const path=cubic(parent,P(parent.x+tangent.x*join*.4,parent.y+tangent.y*join*.4),P(start.x-dx/len*join*.32,start.y-dy/len*join*.32),start,32);
  for(let i=1;i<=64;i++){const t=i/64,a=angle+hand*t*turns,radius=r*Math.exp(-decay*t);path.push(P(goal.x+radius*Math.cos(a),goal.y+radius*Math.sin(a)));}
  const width=Math.max(.15,r*.065);if(!path.every(p=>insideFrame(engine,p))||!engine.canPlacePath(path,width,parent,2))return null;
  const decorations=[];
  for(const at of (tidy?[34]:[28,45])){
    const a=path[at],b=path[at+1],leaf=plantLeaf(parentPlant(engine,parent),a,Math.atan2(b.y-a.y,b.x-a.x)-hand*.9,Math.min(3.5,r*.95),hand*.15);leaf.kind='drop';
    if(leaf.outline.every(p=>insideFrame(engine,p))&&engine.canPlaceMotif(leaf,parent))decorations.push(leaf);
  }
  return {id:engine.events.length,parent:parent.event,origin:P(parent.x,parent.y),target:{...goal},radius:r,hand,width,path,decorations,stage:engine.stage,plant:parentPlant(engine,parent),
    ...(tidy?{fineDepth:(engine.events[parent.event].stage==='filigree'?engine.events[parent.event].fineDepth||1:0)+1}:{}),
    rule:tidy?'even texture → spaced matching scroll':'open pocket → attached whiplash scroll + leaves'};
}
export function nouveauJewel(engine,goal,parent,hand) {
  const tidy=engine.filigreeStyle==='even',scale=engine.maxRadius/14,radius=Math.min((tidy?1.12:1.55)*scale,goal.radius*.70),gap=distance(parent,goal);
  if(radius<.90*scale||gap>9*scale)return null;
  if(tidy&&engine.events.some(e=>e.stage==='jewels'&&distance(e.flower.center,goal)<3.7*scale))return null;
  const patch=Math.floor((goal.x+engine.panel.width/2)/(13*scale))+Math.floor((goal.y+engine.panel.height/2)/(13*scale));
  const index=(tidy?patch:(engine.stageCounts.jewels||0))%2,center=P(goal.x,goal.y),variant=photoJewel(engine.pattern,index)||(index?'seedcluster':'microfloret');
  const flower={kind:'flower',variant,center,radius,angle:Math.atan2(goal.y-parent.y,goal.x-parent.x),theme:engine.pattern,scaleTier:'small'};
  if(!insideFlowerFrame(engine,center,radius+.5)||!engine.canPlaceMotif(flower))return null;
  const path=supportFlower(connection(parent,center,hand),flower),width=.11;
  if(!path.every(p=>insideFrame(engine,p))||!engine.canPlacePath(path,width,parent,1.8))return null;
  const event=adaptiveEvent(engine,goal,parent,hand,`${tidy?'even texture':'small gap'} → miniature ${variant}`,path,[flower],width);event.flower=flower;if(hasFlowerAxis(variant))event.tipWidth=flowerStemWidth(flower,width);return event;
}
