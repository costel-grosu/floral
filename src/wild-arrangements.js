import {cubic} from './curves.js';
import {variation} from './variation.js';
import {wildAttachment,wildMotifGeometry,WILD_MOTIFS,WILD_STYLES} from './wild-motifs.js';
import {strokeOutline} from './strokes.js';
import {paletteColor} from './palette.js';
import {PAIRED_ARRANGEMENTS,initializePaired} from './paired-arrangements.js';
const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const stages=['framework','blossoms','companions','filigree','jewels'];
export const WILD_ARRANGEMENTS={
  'wild-tidal':{name:'Tidal lanterns',reference:'Original curiosity · aquatic garden',description:'Porcelain water lilies, perforated lotus pods and split jade pads, with dragonflies and small water pearls.',stages,preset:{kind:'arch',aspect:.88},filigree:false,families:['water-lily','lotus-pod','dragonfly','water-bud'],foliage:'lily-pad',jewel:'droplet',palette:'Tidal jade'},
  'wild-orchard':{name:'Pomegranate cabinet',reference:'Original curiosity · orchard ornament',description:'Crowned garnet fruit and jewel-like cut interiors hang from hooked boughs, among glossy paired blades and golden calyx flowers.',stages,preset:{kind:'rectangle',aspect:.88},filigree:false,families:['pomegranate','cut-pomegranate','crown-flower','lantern-bud'],foliage:'orchard-leaf',jewel:'gold-star',palette:'Garnet & parchment'},
  'wild-night':{name:'Moon fern',reference:'Original curiosity · nocturnal understory',description:'Feathered fronds, fluted mushrooms and ribbon-tailed moon moths follow arching woodland shoots and quiet spore constellations.',stages,preset:{kind:'arch',aspect:.88},filigree:false,families:['chanterelle','inkcap','moon-moth','fiddlehead'],foliage:'fern-frond',jewel:'spore-star',palette:'Moonlit copper'},
  ...PAIRED_ARRANGEMENTS
};
export const isWild=pattern=>Object.hasOwn(WILD_ARRANGEMENTS,pattern);

// A bounded, composed grammar. It keeps its own disk reservations for clear
// silhouettes and uses attached rhythmic stations instead of a field search.
export function initializeWild(engine){
  if(PAIRED_ARRANGEMENTS[engine.pattern])return initializePaired(engine);
  const d=WILD_ARRANGEMENTS[engine.pattern],plan=[],reserved=[],page=engine.canvasSize||1,scale=engine.maxRadius/14,wide=engine.panel.width/88;
  const random=k=>engine.variation?engine.variation(k):variation(engine.randomSeed||0,k);
  const xy=(x,y)=>P((x+(random(791)-.5)*5*Math.sin((y+58)/116*Math.PI))*wide,(y+(random(792)-.5)*3*Math.sin(x/35))*page);
  const add=spec=>{const item={...spec,index:plan.length};plan.push(item);return item;};
  const inside=(p,margin=.25)=>engine.panel.contains({x:p.x/.918,y:p.y/.918},margin/.918);
  const reserve=(motif,margin=.9)=>{
    if(!inside(motif.center,motif.radius+.8)||reserved.some(m=>distance(m.center,motif.center)<(m.radius+motif.radius)*margin))return false;
    reserved.push(motif);return true;
  };
  const sample=(path,t)=>path[Math.max(0,Math.min(path.length-2,Math.round((path.length-1)*t)))];
  const stem=(a,b,c,e,width=.55,source=null)=>{
    let start=a;
    if(source)start=source.path.reduce((best,p)=>distance(p,a)<distance(best,a)?p:best,source.path[0]);
    const handle=P(b.x+start.x-a.x,b.y+start.y-a.y),path=cubic(start,handle,c,e,Math.max(28,Math.ceil(distance(start,e)*1.3)));
    if(!path.every(p=>inside(p,width+.4)))return null;
    return add({stage:'framework',path,width,source:source?.index,decorations:[]});
  };
  const motif=(variant,center,radius,angle,tier)=>{const m={kind:WILD_MOTIFS[variant].kind,variant,center,radius,angle,scaleTier:tier,layered:true};if(m.kind==='leaf'){m.base=wildAttachment(m);m.tip=P(center.x+Math.cos(angle)*radius*.93,center.y+Math.sin(angle)*radius*.93);}return m;};
  const attach=(source,center,radius,variant,angle,tier,stage,station=null)=>{
    const m=motif(variant,center,radius,angle,tier);if(!reserve(m,tier==='small'?.87:.93))return null;
    const end=wildAttachment(m),origin=station||source.path.reduce((best,p)=>distance(p,end)<distance(best,end)?p:best,source.path[0]),at=source.path.indexOf(origin),next=source.path[Math.min(at+1,source.path.length-1)],prev=source.path[Math.max(0,at-1)],norm=distance(prev,next)||1,tangent=P((next.x-prev.x)/norm,(next.y-prev.y)/norm),gap=distance(origin,end),axis=P(Math.cos(angle),Math.sin(angle));
    const path=gap<1e-8?[end]:cubic(origin,P(origin.x+tangent.x*gap*.30,origin.y+tangent.y*gap*.30),P(end.x-axis.x*gap*.30,end.y-axis.y*gap*.30),end,Math.max(16,Math.ceil(gap*2)));
    if(!path.every(p=>inside(p,.45))){reserved.pop();return null;}
    if(path.length>1){const last=path.at(-2),length=distance(last,end);path[path.length-2]=P(end.x-axis.x*length,end.y-axis.y*length);}
    const width=tier==='large'?.42:tier==='medium'?.22:.10;
    return add({stage,path,width,tipWidth:Math.min(width,m.radius*.025),source:source.index,decorations:[m],flower:m.kind==='flower'?m:null,origin,scaleTier:tier});
  };
  const visitorHosts=new Set();
  const visit=(variant,radius)=>{
    if(visitorHosts.size>=Math.max(2,Math.round(page*page*2)))return null;
    const hosts=plan.filter(p=>p.decorations[0]?.scaleTier==='large'&&!p.visitor&&!visitorHosts.has(p.index));
    for(const host of hosts){const flower=host.decorations[0];for(const turn of [-.9,.9,1.8,-1.8,Math.PI,0]){
      const bearing=flower.angle+turn,reach=flower.radius+radius+1,center=P(flower.center.x+Math.cos(bearing)*reach,flower.center.y+Math.sin(bearing)*reach),m=motif(variant,center,radius,flower.angle+(turn<0?-.3:.3),'medium');
      if(!reserve(m,.94))continue;m.layerOffset=Math.max(...wildMotifGeometry(flower,engine.pattern,2).map(p=>p.layer||0))+8;visitorHosts.add(host.index);return add({stage:'companions',path:[],width:0,source:host.index,host:host.index,visitor:true,origin:center,decorations:[m],flower:m,scaleTier:'medium'});
    }}return null;
  };
  // The frame is an ornamental border, separate from the rooted plant graph.
  add({stage:'framework',path:engine.panel.outline().map(p=>P(p.x*.935,p.y*.935)),width:.16,tipWidth:.16,ink:'frame',frame:true,decorations:[]});
  const layout=engine.pattern==='wild-tidal'?
    [[-21,31,10,'water-lily',1.50],[19,6,9.5,'water-lily',1.20],[-17,-24,9,'water-lily',1.90],[19,-40,8.2,'lotus-pod',1.7],[0,48,8.2,'lotus-pod',1.5]]:
    engine.pattern==='wild-orchard'?
    [[-20,32,10,'pomegranate',-1.6],[20,12,10.2,'cut-pomegranate',-1.35],[-20,-10,9.2,'cut-pomegranate',-1.8],[17,-38,9.4,'pomegranate',-1.2],[1,48,8.4,'pomegranate',-1.65]]:
    [[-21,-28,10.6,'chanterelle',1.55],[19,-43,9.8,'chanterelle',1.35],[20,4,8.9,'inkcap',1.2],[-20,23,11,'fern-frond',1.45],[4,44,10,'chanterelle',1.45]];
  const enabled=d.families.slice(0,engine.variety||4);
  const focal=layout.map(([x,y,radius,variant,angle],i)=>{const chosen=enabled.includes(variant)||variant===d.foliage?variant:enabled[0],m=motif(chosen,xy(x,y),radius*scale,angle+(random(820+i)-.5)*.24,'large');return {x,y,m,base:wildAttachment(m)};});
  const top=focal.at(-1),topAxis=P(Math.cos(top.m.angle),Math.sin(top.m.angle)),root=xy(0,-57),trunk=stem(root,xy(engine.pattern==='wild-orchard'?10:-9,-18),P(top.base.x-topAxis.x*14*page,top.base.y-topAxis.y*14*page),top.base,.70);
  if(!trunk){engine.wildPlan=plan;return;}
  const main=[trunk],focalSources=[trunk];
  for(const f of focal.slice(0,-1)){
    const side=f.x<0?-1:1,axis=P(Math.cos(f.m.angle),Math.sin(f.m.angle)),startY=Math.max(-52,f.y-(engine.pattern==='wild-orchard'?35:25)),branch=stem(xy(0,startY),xy(side*(engine.pattern==='wild-orchard'?30:19),f.y-13),P(f.base.x-axis.x*14*page,f.base.y-axis.y*14*page),f.base,.49,trunk);
    focalSources.push(branch);if(branch)main.push(branch);
  }
  for(const [i,f] of focal.entries()){
    const source=i===focal.length-1?trunk:focalSources[i+1];if(source)attach(source,f.m.center,f.m.radius,f.m.variant,f.m.angle,'large','blossoms',source.path.at(-1));
  }
  // A larger page adds focal forms rather than scaling the same five flowers.
  if(page>1.1)for(let i=0;i<Math.round((page*page-1)*3);i++){
    const source=main[i%main.length],fraction=.22+(i*.317)% .62,origin=sample(source.path,fraction),side=i%2?1:-1,angle=Math.PI/2+side*.8,reach=15*scale,center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach);
    attach(source,center,8.0*scale,enabled[0],engine.pattern==='wild-orchard'?-Math.PI/2:angle,'large','blossoms',origin);
  }
  const density=Math.max(.4,Math.min(3.2,engine.detail||2)),mediumTarget=Math.round((12+density*8)*page*page),fineTarget=Math.round((8+density*12)*page*page);
  const sources=[...main];
  // Bough rhythm first: leaves and companion forms alternate at spaced nodes.
  let accepted=0;
  for(let pass=0;pass<4&&accepted<mediumTarget;pass++)for(let row=0;row<Math.ceil(8*page)&&accepted<mediumTarget;row++)for(let j=0;j<sources.length&&accepted<mediumTarget;j++){
    const source=sources[(j+row)%sources.length],station=[.65,.38,.84,.19,.52,.73,.28,.10][row%8],fraction=Math.min(.91,station+(Math.floor(row/8)+pass*.15)/(8*page)),origin=sample(source.path,fraction),before=sample(source.path,Math.max(0,fraction-.015)),after=sample(source.path,Math.min(1,fraction+.015)),stemAngle=Math.atan2(after.y-before.y,after.x-before.x),side=(row+pass+j)%2?1:-1;
    const key=1000+pass*400+row*20+j,leaf=(row+pass)%3!==1,variant=leaf?d.foliage:enabled[1+(row+j+pass)%Math.max(1,enabled.length-1)],radius=Math.max(3,Math.min(5.8,(leaf?(engine.pattern==='wild-tidal'?5.2:engine.pattern==='wild-night'?5.6:4.7):4.5)*(1+(random(key)-.5)*.22)*(1-pass*.12)))*scale;
    if(variant==='dragonfly'||variant==='moon-moth'){if(visit(variant,radius))accepted++;continue;}
    const angle=variant==='dragonfly'||variant==='moon-moth'?stemAngle+side*.4:stemAngle+side*(leaf?.88:.70),reach=radius*(leaf?1.14:1.55)+2.0*scale;
    const center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach),event=attach(source,center,radius,variant,angle,'medium','companions',origin);
    if(event)accepted++;
  }
  // Fine ornament follows the established branches with its own small scale.
  const fineSources=plan.filter(p=>p.path.length>8&&!p.frame&&!p.visitor&&p.stage!=='filigree'&&p.stage!=='jewels');
  let fine=0;
  for(let row=0;row<24*page&&fine<fineTarget;row++)for(let j=0;j<fineSources.length&&fine<fineTarget;j++){
    const source=fineSources[j],fraction=.14+((row*.271+j*.137)%1)*.70,origin=sample(source.path,fraction),previous=sample(source.path,Math.max(0,fraction-.02)),next=sample(source.path,Math.min(1,fraction+.02)),stemAngle=Math.atan2(next.y-previous.y,next.x-previous.x),side=(j+row)%2?1:-1,key=2000+row*97+j,radius=(1.05+random(key)*.35)*scale,angle=stemAngle+side*(.6+random(key+3)*.65),reach=3.0*scale+radius*2.6,center=P(origin.x+Math.cos(angle)*reach,origin.y+Math.sin(angle)*reach);
    if(attach(source,center,radius,d.jewel,angle,'small','jewels',origin))fine++;
  }
  // Decorative echo-lines stay on the framework, retaining generous open gaps.
  for(const source of main.slice(1)){
    const path=source.path.map((p,i)=>{const a=source.path[Math.max(0,i-1)],b=source.path[Math.min(source.path.length-1,i+1)],span=distance(a,b)||1,offset=.9*Math.sin(i/(source.path.length-1)*Math.PI);return P(p.x-(b.y-a.y)/span*offset,p.y+(b.x-a.x)/span*offset);});
    if(path.every(p=>inside(p,.4)))add({stage:'filigree',path,width:.10,tipWidth:.10,source:source.index,ink:'frame',decorations:[]});
  }
  engine.wildPlan=plan;
}
export const wildStageLimit=engine=>engine.wildPlan.filter(p=>p.stage===engine.stage).length;
export function wildTarget(engine){const used=new Set(engine.events.map(e=>e.planIndex));const item=engine.wildPlan.find(p=>p.stage===engine.stage&&!used.has(p.index)&&!engine.excluded.some(q=>q.planIndex===p.index));if(!item)return null;const center=item.decorations[0]?.center||item.path.at(-1);return {...center,radius:item.decorations[0]?.radius||1,planIndex:item.index};}
export function wildParents(engine,goal){const item=engine.wildPlan[goal.planIndex],origin=item.path[0]||item.origin,source=engine.events.find(e=>e.planIndex===item.source);return [{...origin,event:source?.id??-1,hand:item.index%2?1:-1,tangent:{x:0,y:1}}];}
export function proposeWild(engine,goal,parent,hand){
  const p=engine.wildPlan[goal.planIndex];if(!p.path.every(q=>engine.panel.contains(q,.20)))return null;
  if(p.source!==undefined&&parent.event<0)return null;
  if(!p.decorations.every(m=>wildMotifGeometry(m,engine.pattern,1).every(part=>part.points.every(q=>engine.panel.contains(q,.15)))))return null;
  const event={id:engine.events.length,parent:parent.event,origin:{...(p.path[0]||p.origin)},target:{...goal},radius:goal.radius,hand,path:structuredClone(p.path),width:p.width,tipWidth:p.tipWidth,decorations:structuredClone(p.decorations),stage:engine.stage,planIndex:p.index,frame:!!p.frame,rule:p.frame?'boundary → ornamental frame':p.stage==='framework'?'root → composed botanical bough':p.visitor?'existing large plant → visiting insect':`bough node → ${p.decorations[0]?.variant||'echo line'}`};
  if(p.visitor){event.visitor=true;event.host=parent.event;event.flower=event.decorations[0];}
  if(p.plant)event.plant=p.plant;if(p.structure)event.structure=p.structure;
  if(p.ink)event.ink=p.ink;if(p.flower)event.flower=event.decorations[0];return event;
}

// Standalone exploration uses the same plan/proposal contract as the live engine.
export function buildWildStudy(pattern,{randomSeed=23641,canvasSize=1,maxRadius=14,detail=2,variety=4,kind,aspect}={}){
  const definition=WILD_ARRANGEMENTS[pattern];if(!definition)throw new Error(`Unknown wild study: ${pattern}`);
  kind??=definition.preset.kind;aspect??=definition.preset.aspect;const width=100*aspect*canvasSize,height=130*canvasSize;
  const panel={kind,width,height,contains(p,margin=0){const w=width/2-margin,h=height/2-margin;if(w<=0||h<=0)return false;if(kind==='ellipse')return (p.x/w)**2+(p.y/h)**2<1;if(Math.abs(p.x)>=w||Math.abs(p.y)>=h)return false;return !(kind==='arch'&&p.y>height/2-width/2)||Math.hypot(p.x,p.y-(height/2-width/2))<w;},outline(){const w=width/2,h=height/2;return kind==='ellipse'?Array.from({length:129},(_,i)=>P(w*Math.cos(i/128*Math.PI*2),h*Math.sin(i/128*Math.PI*2))):kind==='rectangle'?[P(-w,-h),P(w,-h),P(w,h),P(-w,h),P(-w,-h)]:[P(-w,-h),P(w,-h),...Array.from({length:65},(_,i)=>P(w*Math.cos(i/64*Math.PI),h-w+w*Math.sin(i/64*Math.PI))),P(-w,-h)];}};
  const engine={pattern,panel,randomSeed,canvasSize,maxRadius,detail,variety,events:[],excluded:[],variation:k=>variation(randomSeed,k)};initializeWild(engine);
  for(const stage of definition.stages){engine.stage=stage;let goal;while(goal=wildTarget(engine)){const parent=wildParents(engine,goal)[0],event=proposeWild(engine,goal,parent,parent.hand);if(event)engine.events.push(event);else engine.excluded.push(goal);}}
  engine.done=true;engine.serialize=()=>({version:3,domain:{type:'plane',region:kind,width,height},settings:{pattern,maxRadius,detail,cell:.8,randomSeed,canvasSize,variety},samplingCell:.8,stage:engine.stage,done:true,seeds:[P(0,-56*canvasSize)],anchors:[],events:engine.events});return engine;
}
export function wildStudySVG(engine,{motifDetail=2,palette=null}={}){
  const style=WILD_STYLES[engine.pattern],f=n=>Number(n.toFixed(3)),path=points=>points.map((p,i)=>`${i?'L':'M'}${f(p.x)},${f(-p.y)}`).join(' '),color=value=>value?paletteColor(value,palette,style):'none',w=engine.panel.width+12,h=engine.panel.height+12;
  const out=[`<path d="${path(engine.panel.outline())} Z" fill="${color(style.background)}" stroke="${color(style.frame)}" stroke-width=".18"/>`];
  for(const event of engine.events)if(event.path.length>1)out.push(`<path d="${path(strokeOutline(event.path,event.width,event.tipWidth))} Z" fill="${color(style[event.ink]||style.stem)}"/>`);
  for(const event of engine.events)for(const motif of event.decorations)for(const part of wildMotifGeometry(motif,engine.pattern,motifDetail))out.push(`<path d="${path(part.points)}${part.closed?' Z':''}" fill="${color(part.fill)}" stroke="${color(part.stroke)}" stroke-width="${f(part.width)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w*6}" height="${h*6}" viewBox="${-w/2} ${-h/2} ${w} ${h}"><path d="M${-w/2},${-h/2} L${w/2},${-h/2} L${w/2},${h/2} L${-w/2},${h/2} Z" fill="#eee9dc"/>${out.join('')}</svg>`;
}
