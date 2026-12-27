import {cubic} from './curves.js';
import {flowerPlant} from './foliage.js';
import {supportFlower,hasFlowerAxis,flowerStemWidth} from './flower-support.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const stages=['framework','blossoms','leaves','companions','foliage','filigree','jewels'];
export const PHOTO_ARRANGEMENTS={
  'photo-hydrangea':{name:'Hydrangea garden',reference:'From your photos · Hydrangeas',description:'Blue-violet hydrangea heads, single florets and fine sprays, with a few swallowtails visiting the large heads.',stages,preset:{kind:'arch',aspect:.90},palette:'hydrangea',focal:'hydrangea-head',companions:['hydrangea-floret','buddleia-spike','swallowtail'],companionRadii:{'hydrangea-floret':3.5,'buddleia-spike':4.7,swallowtail:4.6},companionSequence:['hydrangea-floret','buddleia-spike','hydrangea-floret','hydrangea-floret','swallowtail'],jewels:['hydrangea-floret','seedcluster']},
  'photo-meadow':{name:'Butterfly meadow',reference:'From your photos · Butterfly meadow',description:'Tapered lilac flower spikes visited by cream-and-black swallowtails (coada rândunicii), with sage foliage and warm-centered florets.',stages,preset:{kind:'arch',aspect:.86},palette:'meadow',focal:'buddleia-spike',companions:['hydrangea-floret','buddleia-spike','swallowtail'],companionRadii:{'hydrangea-floret':3.2,'buddleia-spike':4.7,swallowtail:4.8},companionSequence:['hydrangea-floret','buddleia-spike','hydrangea-floret','swallowtail'],jewels:['hydrangea-floret','seedcluster']},
  'photo-flemish':{name:'Flemish bouquet',reference:'From your photos · Flemish bouquet',description:'Ivory striped tulips, warm fringed poppies and pale flower heads among teal leaves, on the print’s dark ground.',stages,preset:{kind:'rectangle',aspect:.86},palette:'flemish',focal:'fringed-poppy',companions:['striped-tulip','fringed-poppy','hydrangea-floret'],companionRadii:{'striped-tulip':4.7,'fringed-poppy':4.4,'hydrangea-floret':3.3},jewels:['hydrangea-floret','seedcluster']}
};
for(const family of ['hydrangea','meadow','flemish']){
  const graphic=PHOTO_ARRANGEMENTS['photo-'+family];graphic.photoFamily=family;
  const detailed=variant=>variant==='seedcluster'?variant:variant+'-botanical';
  PHOTO_ARRANGEMENTS['botanical-'+family]={...graphic,name:graphic.name+' · botanical',botanical:true,
    reference:'From your photos · Botanical detail',
    description:{hydrangea:'Grouped heads of nineteen small florets on branching pedicels, opposite serrated leaves, and swallowtails visiting the large heads.',meadow:'Dense flower spikes, attached lanceolate leaves, and swallowtails perched on or hovering beside existing large spikes.',flemish:'A bouquet of layered striped cups, ruffled poppies and grouped pale florets, with long tulip leaves and lobed poppy foliage.'}[family],
    stages:['framework','blossoms','leaves','companions','foliage','filigree','jewels'],
    focal:detailed(graphic.focal),companions:graphic.companions.map(detailed),
    companionRadii:Object.fromEntries(Object.entries(graphic.companionRadii).map(([variant,r])=>[detailed(variant),r])),
    companionSequence:graphic.companionSequence?.map(detailed),jewels:graphic.jewels.map(detailed)};
}
const botanicalHydrangea=PHOTO_ARRANGEMENTS['botanical-hydrangea'];
botanicalHydrangea.companions[0]='hydrangea-spray-botanical';
botanicalHydrangea.companionRadii['hydrangea-spray-botanical']=4.6;
botanicalHydrangea.companionSequence=botanicalHydrangea.companionSequence.map(v=>v==='hydrangea-floret-botanical'?'hydrangea-spray-botanical':v);
export const isPhotoArrangement=pattern=>Object.hasOwn(PHOTO_ARRANGEMENTS,pattern);
export const photoJewel=(pattern,index)=>PHOTO_ARRANGEMENTS[pattern]?.jewels[index%2];
export function photoLeafModel(engine,parent){
  if(!PHOTO_ARRANGEMENTS[engine.pattern])return null;
  let event=engine.events[parent.event];
  if(event?.visitor||event?.flower?.variant?.startsWith('swallowtail'))return null;
  while(event&&!event.plant&&event.parent>=0)event=engine.events[event.parent];
  return event?.plant||({hydrangea:'hydrangea',meadow:'buddleia',flemish:'tulip'}[PHOTO_ARRANGEMENTS[engine.pattern].photoFamily]);
}

export function initializePhotoArrangement(engine){
  const definition=PHOTO_ARRANGEMENTS[engine.pattern],botanical=definition.botanical,family=definition.photoFamily;
  const plan=[],page=engine.canvasSize,w=engine.panel.width/100,scale=engine.maxRadius/14,steps=Math.ceil(90*page);
  const xy=([x,y])=>{const envelope=Math.sin(Math.max(0,Math.min(1,(y+56)/110))*Math.PI);return P((x+(engine.variation(1701)-.5)*5*envelope)*w,(y+(engine.variation(1702)-.5)*4*Math.sin(x/50*Math.PI)*envelope)*page);};
  const add=spec=>{const item={...spec,index:plan.length};plan.push(item);return item;};
  const stem=(a,b,c,d,width=.64,source=null)=>{
    let start=xy(a),handle=xy(b);
    if(source){const anchor=source.path.reduce((best,p)=>distance(p,start)<distance(best,start)?p:best,source.path[0]);handle=P(handle.x+anchor.x-start.x,handle.y+anchor.y-start.y);start=anchor;}
    return add({stage:'framework',path:cubic(start,handle,xy(c),xy(d),steps),width,source:source?.index});
  };
  const bloom=(source,radius,variant,angle,scaleTier='large')=>{
    source.plant=flowerPlant(variant,'buddleia');
    if(botanical&&variant!=='swallowtail'){const tip=source.path.at(-1),before=source.path.at(-2);angle=Math.atan2(tip.y-before.y,tip.x-before.x);}
    const flower={stage:'blossoms',center:{...source.path.at(-1)},radius:radius*scale*(1+(engine.variation(1811+source.index)-.5)*.07),variant:variant+(botanical?'-botanical':''),angle:angle+(engine.variation(1911+source.index)-.5)*.28,source:source.index,scaleTier};
    source.path=supportFlower(source.path,flower);if(hasFlowerAxis(flower.variant))source.tipWidth=flowerStemWidth(flower,source.width);return add(flower);
  };
  const leaf=(source,fraction,side,length=11,slender=.26)=>{
    const at=Math.round((source.path.length-1)*fraction),base=source.path[at],next=source.path[Math.min(at+1,source.path.length-1)];
    add({stage:'leaves',center:base,angle:Math.atan2(next.y-base.y,next.x-base.x)+side*(source.plant==='tulip'?.47:.85),length:length*scale,slender,bend:side*(source.plant==='tulip'?.30:.16),source:source.index,leafModel:source.plant});
  };
  add({stage:'framework',path:engine.panel.outline().map(p=>P(p.x*.945,p.y*.945)),width:.17,ink:'frame',frame:true});
  if(family==='hydrangea'){
    const trunk=stem([0,-56],[10,-28],[-7,12],[0,39],.85);bloom(trunk,10.2,'hydrangea-head',.15);
    for(const [a,b,c,d,r] of [
      [[-1,-29],[-33,-7],[-34,11],[-25,24],9.6],
      [[1,-34],[34,-6],[29,5],[25,15],9.4],
      [[0,-45],[-35,-39],[-34,-22],[-25,-10],9.0],
      [[0,-49],[29,-52],[34,-33],[23,-27],8.8]
    ]){const branch=stem(a,b,c,d,.58,trunk);bloom(branch,r,'hydrangea-head',d[0]*.025);leaf(branch,.43,d[0]<0?-1:1,15,.31);leaf(branch,.43,d[0]<0?1:-1,13,.31);}
    leaf(trunk,.32,1,13,.30);leaf(trunk,.60,-1,12,.32);
  }else if(family==='meadow'){
    const trunk=stem([0,-56],[27,-26],[-16,4],[-3,37],.78);bloom(trunk,10.5,'buddleia-spike',1.50);
    const left=stem([-1,-41],[-33,-19],[-31,7],[-26,19],.57,trunk);bloom(left,9.3,'buddleia-spike',2.03);
    const right=stem([1,-39],[30,-35],[35,-10],[24,-3],.57,trunk);bloom(right,9.1,'buddleia-spike',.72);
    const low=stem([0,-50],[-22,-47],[-30,-33],[-21,-25],.46,trunk);bloom(low,8.7,'buddleia-spike',2.0);
    for(const source of [trunk,left,right,low])for(const [fraction,length] of [[.28,15],[.55,12],[.72,9]])for(const side of [-1,1])leaf(source,fraction,side,length,.18);
  }else{
    const trunk=stem([0,-56],[12,-37],[-4,-20],[-1,-3],.85);bloom(trunk,9.6,'hydrangea-head',.15);
    const heads=[
      [[0,-48],[-29,-24],[-28,13],[-17,37],10,'striped-tulip',1.72],
      [[0,-45],[31,-23],[32,5],[25,23],9.4,'fringed-poppy',.2],
      [[0,-49],[-35,-39],[-36,-9],[-27,7],9,'striped-tulip',2.25],
      [[0,-52],[31,-51],[34,-35],[22,-26],9.4,'fringed-poppy',.4],
      [[0,-53],[-14,-54],[-28,-47],[-23,-33],8.7,'striped-tulip',2.4]
    ];
    for(const [a,b,c,d,r,variant,angle] of heads){const branch=stem(a,b,c,d,.58,trunk);bloom(branch,r,variant,angle);const tulip=branch.plant==='tulip';leaf(branch,tulip?.20:.35,d[0]<0?1:-1,tulip?22:14,.28);leaf(branch,tulip?.42:.63,d[0]<0?-1:1,tulip?16:11,.28);}
  }
  engine.ornamentPlan=plan;
}
