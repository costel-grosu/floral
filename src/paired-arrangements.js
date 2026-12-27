import {cubic} from './curves.js';
import {variation} from './variation.js';
import {PAIRED_MOTIFS,pairedMotifGeometry} from './paired-motifs.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const stages=['framework','blossoms','companions','filigree','jewels'];
export const PAIRED_ARRANGEMENTS={
  'wild-bamboo':{name:'Bamboo & moon orchids',reference:'Original pairing · jointed canes and orchid arches',description:'Jointed jade canes and narrow leaf fans rise behind separate arching orchid shoots, pearl petals and folded buds.',stages,preset:{kind:'arch',aspect:.88},filigree:false,families:['bamboo-fan','moon-orchid','orchid-bud','bamboo-blade'],foliage:'bamboo-fan',foliageVariants:['bamboo-fan','orchid-leaf'],jewel:'orchid-speck',jewelVariants:['orchid-speck','bamboo-joint'],palette:'Jade & orchid pearl'},
  'wild-tulip':{name:'Tulips & checkered bells',reference:'Original pairing · upright cups and nodding bells',description:'Upright layered tulips and nodding checkered fritillaries grow on separate stems with broad straps and narrow whorled blades.',stages,preset:{kind:'rectangle',aspect:.88},filigree:false,families:['garden-tulip','fritillary-bell','garden-bud','fritillary-bud'],foliage:'garden-strap',foliageVariants:['garden-strap','fritillary-leaf'],jewel:'garden-seed',palette:'Rosewater & sage'},
  'wild-acer':{name:'Acer & golden chrysanthemums',reference:'Original pairing · maple forks and garden stems',description:'Seven-lobed maple leaves and paired samaras hang from woody forks; golden chrysanthemums and their own lobed leaves rise beneath.',stages,preset:{kind:'arch',aspect:.88},filigree:false,families:['acer-leaf','gold-chrysanthemum','samara-pair','chrysanthemum-bud'],foliage:'acer-leaf',foliageVariants:['acer-leaf','chrysanthemum-leaf'],jewel:'acer-bud',palette:'Maple embers & gold'}
};
export function initializePaired(engine){
  const definition=PAIRED_ARRANGEMENTS[engine.pattern],plan=[],reserved=[],page=engine.canvasSize||1,scale=engine.maxRadius/14,wide=engine.panel.width/88,density=Math.max(.4,Math.min(3.2,engine.detail||2)),enabled=definition.families.slice(0,engine.variety||4);
  const random=k=>engine.variation?engine.variation(k):variation(engine.randomSeed||0,k),xy=(x,y)=>P((x+(random(4101)-.5)*3*Math.sin((y+56)/110*Math.PI))*wide,(y+(random(4102)-.5)*2*Math.sin(x/35))*page);
  const inside=(p,margin=.25)=>engine.panel.contains({x:p.x/.918,y:p.y/.918},margin/.918),add=spec=>{const p={decorations:[],...spec,index:plan.length};plan.push(p);return p;};
  const base=m=>P(m.center.x+Math.cos(m.angle)*(PAIRED_MOTIFS[m.variant].root||0)*m.radius,m.center.y+Math.sin(m.angle)*(PAIRED_MOTIFS[m.variant].root||0)*m.radius);
  const motif=(variant,center,radius,angle,tier,plant)=>{const m={kind:PAIRED_MOTIFS[variant].kind,variant,center,radius,angle,scaleTier:tier,layered:true,plant:plant||PAIRED_MOTIFS[variant].plant,tone:random(5000+plan.length)};if(m.kind==='leaf'){m.base=base(m);m.tip=P(center.x+Math.cos(angle)*radius*.94,center.y+Math.sin(angle)*radius*.94);}return m;};
  const reserve=(m,factor=.91)=>{if(!inside(m.center,m.radius+.65)||reserved.some(other=>distance(other.center,m.center)<(other.radius+m.radius)*factor))return false;reserved.push(m);return true;};
  const sample=(source,t)=>source.path[Math.max(0,Math.min(source.path.length-1,Math.round((source.path.length-1)*t)))];
  const angleAt=(source,t)=>{const a=sample(source,Math.max(0,t-.02)),b=sample(source,Math.min(1,t+.02));return Math.atan2(b.y-a.y,b.x-a.x);};
  const path=(a,b,c,d,plant,source=null,width=.45,role='stem')=>{
    let start=a;if(source)start=source.path.reduce((best,p)=>distance(p,a)<distance(best,a)?p:best,source.path[0]);
    const points=cubic(start,P(b.x+start.x-a.x,b.y+start.y-a.y),c,d,Math.max(24,Math.ceil(distance(start,d)*1.5)));
    if(!points.every(p=>inside(p,width+.25)))return null;return add({stage:'framework',path:points,width,tipWidth:role==='cane'?width*.85:undefined,source:source?.index,plant,structure:role});
  };
  const attach=(source,m,t=.5,stage='companions',station=null,ignoreReservation=false)=>{
    if(!source||(!ignoreReservation&&!reserve(m)))return null;
    const origin=station||sample(source,t),end=base(m),gap=distance(origin,end),angle=angleAt(source,t),axis=P(Math.cos(m.angle),Math.sin(m.angle));
    const points=gap<1e-8?[end]:cubic(origin,P(origin.x+Math.cos(angle)*gap*.28,origin.y+Math.sin(angle)*gap*.28),P(end.x-axis.x*gap*.30,end.y-axis.y*gap*.30),end,Math.max(16,Math.ceil(gap*2)));
    if(!points.every(p=>inside(p,.25))){if(!ignoreReservation)reserved.pop();return null;}
    if(points.length>1){const last=distance(points.at(-2),end);points[points.length-2]=P(end.x-axis.x*last,end.y-axis.y*last);}
    return add({stage,path:points,width:m.scaleTier==='large'?.42:m.scaleTier==='medium'?.22:.10,tipWidth:Math.min(.22,m.radius*.024),source:source.index,plant:source.plant,structure:m.variant==='bamboo-joint'?'node':'attachment',decorations:[m],flower:m.kind==='flower'?m:null});
  };
  const plantStem=(root,center,radius,variant,angle,plant,bend=0,tier='large',stage='blossoms')=>{
    const m=motif(variant,center,radius,angle,tier,plant);if(!reserve(m))return null;
    const end=base(m),axis=P(Math.cos(angle),Math.sin(angle)),stem=path(root,P(root.x+bend*wide,root.y+(end.y-root.y)*.45),P(end.x-axis.x*12*page,end.y-axis.y*12*page),end,plant,null,.48,plant==='orchid'?'raceme':'flower-stem');
    if(!stem){reserved.pop();return null;}attach(stem,m,1,stage,stem.path.at(-1),true);return stem;
  };
  add({stage:'framework',path:engine.panel.outline().map(p=>P(p.x*.935,p.y*.935)),width:.16,tipWidth:.16,ink:'frame',frame:true});
  const foliageSources=[],flowerSources=[],caneSources=[],woodySources=[];
  if(engine.pattern==='wild-bamboo'){
    const count=3+Math.round((page-1)*2);
    for(let i=0;i<count;i++){
      const x=-27+i*49/(count-1),height=[38,49,29][i%3]+(random(4200+i)-.5)*5,root=xy(x,-55),tip=xy(x+(random(4250+i)-.5)*5,height),cane=path(root,P(root.x+(tip.x-root.x)*.34,root.y+(tip.y-root.y)*.33),P(root.x+(tip.x-root.x)*.66,root.y+(tip.y-root.y)*.66),tip,'bamboo',null,1.05,'cane');
      if(!cane)continue;caneSources.push(cane);foliageSources.push(cane);
      const nodes=Math.max(5,Math.round((height+55)*page/13));for(let n=1;n<nodes;n++){
        const t=n/nodes,origin=sample(cane,t),m=motif('bamboo-joint',origin,1.15*scale,angleAt(cane,t),'small','bamboo');
        attach(cane,m,t,'framework',origin,true);cane.nodes??=[];cane.nodes.push(t);
      }
    }
    const flowers=[[-15,-52,-18,18,8.5,1.45,-20],[14,-53,22,-4,8.7,1.45,24],[-6,-53,4,43,8.4,1.65,28],[7,-53,-18,-27,8.5,1.8,-18]];
    for(const [rx,ry,x,y,r,a,bend] of flowers){const stem=plantStem(xy(rx,ry),xy(x,y),r*scale,'moon-orchid',a+(random(4300+flowerSources.length)-.5)*.16,'orchid',bend);if(stem){flowerSources.push(stem);foliageSources.push(stem);}}
  }else if(engine.pattern==='wild-tulip'){
    for(const [rx,x,y,r,variant,angle,bend] of [[-25,-23,27,9.3,'garden-tulip',1.45,8],[0,1,46,9.2,'garden-tulip',1.65,-9],[24,24,-14,9.4,'garden-tulip',1.3,4],[12,24,25,9.3,'fritillary-bell',-1.6,22],[-7,-15,-9,9.3,'fritillary-bell',-1.4,-20]]){
      const plant=PAIRED_MOTIFS[variant].plant,stem=plantStem(xy(rx,-55),xy(x,y),r*scale,variant,angle+(random(4400+flowerSources.length)-.5)*.14,plant,bend);if(stem){flowerSources.push(stem);foliageSources.push(stem);}
    }
  }else{
    const trunk=path(xy(-11,-55),xy(-17,-31),xy(-5,-1),xy(-6,27),'acer',null,1.05,'trunk');
    if(trunk){woodySources.push(trunk);foliageSources.push(trunk);
      for(const [i,[x,y,r,a,t]] of [[-22,35,8.6,2.0,.74],[16,39,9.1,1.10,.82],[25,7,8.9,.45,.48],[-24,-8,8.7,2.70,.30]].entries()){
        const m=motif('acer-leaf',xy(x,y),r*scale,a+(random(4500+i)-.5)*.18,'large','acer');if(!reserve(m))continue;const end=base(m),origin=sample(trunk,t),axis=P(Math.cos(m.angle),Math.sin(m.angle)),branch=path(origin,P(origin.x+(end.x-origin.x)*.7,origin.y+8*page),P(end.x-axis.x*9*page,end.y-axis.y*9*page),end,'acer',trunk,.53,'fork');
        if(!branch){reserved.pop();continue;}attach(branch,m,1,'blossoms',branch.path.at(-1),true);woodySources.push(branch);foliageSources.push(branch);
      }
    }
    for(const [rx,x,y,r,bend] of [[18,21,-27,9.7,8],[-19,-16,-38,9.5,-8],[9,-4,12,8.7,-23]]){const stem=plantStem(xy(rx,-55),xy(x,y),r*scale,'gold-chrysanthemum',1.45,'chrysanthemum',bend);if(stem){flowerSources.push(stem);foliageSources.push(stem);}}
  }
  // Extra space receives additional complete plants, not enlarged old flowers.
  if(page>1.1)for(let i=0;i<Math.round((page*page-1)*2);i++){
    const x=-28+(i*.618%1)*56,y=-31+(i*.382%1)*67,variant=engine.pattern==='wild-bamboo'?'moon-orchid':engine.pattern==='wild-tulip'?(i%2?'fritillary-bell':'garden-tulip'):'gold-chrysanthemum',plant=PAIRED_MOTIFS[variant].plant,angle=variant==='fritillary-bell'?-1.5:1.55,stem=plantStem(xy(x*.7,-55),xy(x,y),8.1*scale,variant,angle,plant,(i%2?1:-1)*12);if(stem){flowerSources.push(stem);foliageSources.push(stem);}
  }
  const leafFor=plant=>({bamboo:'bamboo-fan',orchid:'orchid-leaf',tulip:'garden-strap',fritillary:'fritillary-leaf',acer:'acer-leaf',chrysanthemum:'chrysanthemum-leaf'})[plant];
  supportingCompanions();
  const supportCount=plan.filter(p=>p.stage==='companions').length;
  // Build one bounded maximal plan. Density selects nested subsets below, so
  // adding fill never displaces a previously chosen leaf or fine attachment.
  let medium=0,mediumLimit=Math.round((12+3.2*8)*page*page);
  const stations=[.59,.24,.77,.40,.12,.87,.49,.32];
  for(let pass=0;pass<4&&medium<mediumLimit;pass++)for(let row=0;row<Math.ceil(8*page)&&medium<mediumLimit;row++)for(let i=0;i<foliageSources.length&&medium<mediumLimit;i++){
    const source=foliageSources[(i+row)%foliageSources.length],plant=source.plant;
    let t=Math.min(.91,stations[row%8]+pass*.018),variant=leafFor(plant),side=(i+row+pass)%2?1:-1;
    if(plant==='bamboo'){t=source.nodes[(row+pass)%source.nodes.length]||.5;if(enabled.includes('bamboo-blade')&&row%3===2)variant='bamboo-blade';}
    else if(plant==='orchid')t=[.05,.14,.23,.09,.19,.28,.10,.20][row%8];
    else if(plant==='tulip')t=[.08,.22,.38,.14,.30,.46,.18,.33][row%8];
    const origin=sample(source,t),stemAngle=angleAt(source,t),angle=plant==='orchid'||plant==='tulip'?stemAngle+side*.36:plant==='bamboo'?stemAngle+side*.90:stemAngle+side*.82,radius=Math.max(3,Math.min(5.8,(plant==='fritillary'?4.5:plant==='bamboo'?5.6:5.35)*(1+(random(4600+row*21+i+pass*211)-.5)*.14)*(1-pass*.12)))*scale,reach=radius*1.05+1.2*scale;
    const center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach),m=motif(variant,center,radius,angle,'medium',plant);
    if(attach(source,m,t,'companions',origin))medium++;
  }
  // Give supporting flowers/fruits a few clear spaces before foliage fills in.
  // They stay on their own species' shoots and never substitute for leaf forms.
  function supportingCompanions(){for(let i=0;i<Math.round(8*page*page);i++){
    let variant,source;
    if(engine.pattern==='wild-bamboo'){variant='orchid-bud';source=flowerSources[i%flowerSources.length];}
    else if(engine.pattern==='wild-tulip'){variant=i%2?'garden-bud':'fritillary-bud';}
    else{variant=i%2?'chrysanthemum-bud':'samara-pair';source=(variant==='samara-pair'?woodySources:flowerSources)[i%(variant==='samara-pair'?woodySources:flowerSources).length];}
    if(!enabled.includes(variant))continue;
    if(engine.pattern==='wild-tulip'){
      const plant=PAIRED_MOTIFS[variant].plant,x=-26+(i*.618%1)*52,y=-34+(i*.382%1)*47,stem=plantStem(xy(x*.85,-55),xy(x,y),4.4*scale,variant,plant==='tulip'?1.5:-1.5,plant,(i%2?1:-1)*9,'medium','companions');if(stem)flowerSources.push(stem);continue;
    }
    if(!source)continue;const initial=.35+(i*.27% .49),side=i%2?1:-1;let placed=false;
    for(const t of [initial,initial*.52,Math.min(.86,initial+.12)]){for(const turn of [side,-side]){const origin=sample(source,t),angle=variant==='samara-pair'?-Math.PI/2+turn*.55:angleAt(source,t)+turn*.82,radius=4.1*scale,reach=radius*1.5+2,center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach);if(attach(source,motif(variant,center,radius,angle,'medium',source.plant),t,'companions',origin)){placed=true;break;}}if(placed)break;}
  }}
  // Fine punctuation comes from the same plant, never from a neighboring type.
  const fineSources=plan.filter(p=>p.stage==='framework'&&p.path.length>8&&!p.frame&&p.plant!=='bamboo'),fineLimit=Math.round(42*page*page);let fine=0;
  for(let row=0;row<24*page&&fine<fineLimit;row++)for(let i=0;i<fineSources.length&&fine<fineLimit;i++){
    const source=fineSources[i],plant=source.plant;if(engine.pattern==='wild-acer'&&plant!=='acer')continue;
    const t=.14+(row*.267+i*.117)% .72,origin=sample(source,t),side=(i+row)%2?1:-1,angle=angleAt(source,t)+side*.88,radius=(1.03+random(4800+row*37+i)*.30)*scale,reach=radius*2.7+2.2*scale,center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach),m=motif(definition.jewel,center,radius,angle,'small',plant);
    if(attach(source,m,t,'jewels',origin))fine++;
  }
  const mediumBudget=supportCount+Math.round((12+density*8)*page*page),fineBudget=Math.min(fine,Math.max(Math.min(8,fine),Math.ceil(fine*(10+density*10)/42)));let mediumSeen=0,fineSeen=0;
  const selected=plan.filter(p=>p.stage==='companions'?mediumSeen++<mediumBudget:p.stage==='jewels'?fineSeen++<fineBudget:true),indices=new Map(selected.map((p,i)=>[p.index,i]));
  engine.wildPlan=selected.map((p,i)=>({...p,index:i,...(p.source!==undefined?{source:indices.get(p.source)}:{})}));
}
