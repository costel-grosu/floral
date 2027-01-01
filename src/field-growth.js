// Field studies grow one species at a time. Locations are chosen from the
// current distance field. Root and side shoot decisions use the same event
// history during live growth, worker generation and replay.
import {cubic} from './curves.js';
import {flowerAttachment} from './flower-support.js';
import {variation} from './variation.js';
import {plantLeaf,lilyBlade} from './foliage.js';

const P=(x,y)=>({x,y,z:0});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const noise=(engine,key)=>variation(engine.randomSeed||711,key);
const species={poppies:'poppy',cornflowers:'cornflower',wheat:'wheat'};
export const fieldDefaults=Object.freeze({branching:'botanical',poppies:2,cornflowers:10,wheat:0,foliage:0,curve:60,wind:35,crossings:true,
  poppiesByArea:false,cornflowersByArea:false,wheatByArea:false,bare:false});

function inside(engine,p,radius=.25){
  return engine.panel.containsInset?engine.panel.containsInset(p,radius):
    engine.panel.contains({x:p.x/.895,y:p.y/.895},radius/.895);
}

export function initializeField(engine){
  const settings=engine.fieldSettings={...fieldDefaults,...engine.fieldSettings};
  const {width,height,kind}=engine.panel;
  const area=width*height/(176*260);
  engine.stageBudgets={};
  for(const name of Object.keys(species)){
    engine.stageBudgets[name]=Math.round(settings[name]*(settings[name+'ByArea']?area:1));
  }
  engine.stageBudgets.foliage=Math.round(settings.foliage*area);
  if(settings.bare)engine.stageBudgets.wheat=engine.stageBudgets.foliage=0;
  engine.wheatFront=Math.max(1,Math.round(12*area));
  // In a dense stand, thinner stems can start closer together. This does
  // not change the root choices for poppies, cornflowers or front wheat.
  engine.denseWheat=engine.stageBudgets.wheat>4*engine.wheatFront;
  if(engine.seeds.length)return;
  // Sample possible points of emergence along the lower edge of the frame.
  // The pool depends only on the panel and seed, never on a later species.
  for(let i=0;i<200;i++){
    const x=(noise(engine,1357+i)-.5)*.81*width;
    const y=-.455*height*(kind==='ellipse'?Math.sqrt(1-(x/(width*.455))**2):1);
    if(engine.addSeed(P(x,y)))engine.seeds.at(-1).automatic=true;
  }
  // A second stand can rise through the gaps between foreground stalks.
  if(settings.crossings&&engine.stageBudgets.wheat>engine.wheatFront){
    const gap=engine.denseWheat ? .86:1.55,attempts=engine.denseWheat?680:320;
    for(let i=0;i<attempts;i++){
      const x=(noise(engine,3757+i)-.5)*.87*width;
      const y=-.455*height*(kind==='ellipse'?Math.sqrt(1-(x/(width*.455))**2):1);
      const p=P(x,y);
      if(!engine.seeds.some(q=>distance(q,p)<gap)&&engine.panel.contains(p,3)){
        engine.seeds.push({...p,automatic:true,wheatOnly:true});
      }
    }
  }
}

const backgroundWheat=engine=>engine.stage==='wheat'&&engine.fieldSettings.crossings&&
  (engine.stageCounts.wheat||0)>=engine.wheatFront;

// A cornflower can put a few unequal branches near its crown. Once the
// plant has reached its limit, the next flower needs a fresh root.
function currentSpray(engine){
  if(engine.fieldSettings.branching==='free'||engine.stage!=='cornflowers')return null;
  const last=engine.events.findLast(e=>e.plant==='cornflower'&&e.parent<0);
  if(!last)return null;
  const shoots=engine.events.filter(e=>e.parent===last.id);
  const maxForks=noise(engine,440+last.id)<.72?2:1;
  if(shoots.length>=maxForks)return null;
  return {last,shoots};
}

// A shared, seeded line of motion bends the rising stems and draws flowers
// together in some parts of the panel, leaving others open.
function sweepLine(engine){
  if(engine.fieldSettings.branching!=='sweep')return null;
  const {width,height}=engine.panel;
  const sign=noise(engine,230)>.5?1:-1;
  const phase=noise(engine,232)*1.1-.55;
  const frequency=5.8+1.6*noise(engine,236);
  const amplitude=width*(.12+engine.fieldSettings.wind*.0013);
  const center=width*(noise(engine,246)-.5)*.11;
  return y=>center+sign*amplitude*Math.sin(y/height*frequency+phase);
}

function flowerSpec(engine){
  const plant=species[engine.stage],index=engine.stageCounts[engine.stage]||0;
  const key=engine.stageIndex*100003+index*1009,scale=engine.maxRadius/14;
  const pale=plant==='cornflower'&&(index%2===1);
  const variant=plant==='poppy'?'field-poppy':plant==='wheat'?'wheat-ear':pale?'pale-cornflower':'field-cornflower';
  const sweep=engine.fieldSettings.branching==='sweep';
  // Keep pale flowers smaller to break up rows of equal-sized blue heads.
  let base=12.5;
  if(plant==='poppy')base=sweep?(index===0?21:15):14.8;
  if(plant==='cornflower')base=sweep?(pale?7.1:12.3):(pale?10.3:12.1);
  const depth=backgroundWheat(engine)?(engine.denseWheat ? .74:.67)+(engine.denseWheat ? .38:.27)*noise(engine,key+153):1;
  return {plant,index,key,variant,radius:scale*base*depth*(sweep ? .82+.28*noise(engine,key+9):.91+.15*noise(engine,key+9))};
}

// The medial ridges alone would put the first poppy in the middle of an
// empty panel. Also sample the open interiors, then score spacing, height
// and offset from earlier flowers. Recompute after each accepted stem.
export function rankFieldSites(engine){
  if(engine.panel.fieldGrowth){
    engine.candidates=engine.panel.fieldGrowth.sites(engine);
    return;
  }
  if(!species[engine.stage]){
    if(engine.stage==='foliage'&&engine.fieldSettings.branching==='sweep'){
      const leaves=engine.events.filter(e=>e.stage==='foliage');
      for(const p of engine.candidates){
        const position=p.y/engine.panel.height;
        const crowd=leaves.reduce((sum,e)=>sum+Math.max(0,1-distance(e.target,p)/35),0);
        const outer=Math.abs(p.x)/engine.panel.width;
        p.priority=Math.min(p.radius,5.1)+3*noise(engine,engine.index(p))-5*Math.abs(position+.14)-3.4*crowd-outer*1.6;
      }
    }
    return;
  }
  const {plant,index,key,radius}=flowerSpec(engine);
  if(index>=engine.stageBudgets[engine.stage]){engine.candidates=[];return;}
  const {width,height}=engine.panel,heads=engine.events.filter(e=>e.flower);
  const neighbors=heads.filter(e=>e.plant==='wheat');
  const high=index===0&&plant!=='wheat';
  const spray=currentSpray(engine),line=sweepLine(engine);
  const back=backgroundWheat(engine),ear=plant==='wheat',footprint=ear?radius*.28:radius;
  const phase=noise(engine,key+4);
  const elevation=height*(high ? .13+.15*phase:-.27+.54*phase);
  const candidates=[],buffer=engine.maxRadius,step=Math.max(2,Math.round(buffer*.38/engine.cell));
  for(let j=2;j<engine.ny-2;j+=step)for(let i=2;i<engine.nx-2;i+=step){
    const sample=j*engine.nx+i;
    const id=sample+Math.floor(step*noise(engine,key+sample+31))+engine.nx*Math.floor(step*noise(engine,key+sample+57));
    const r=engine.field[id];
    if(!(r>(back?footprint*(engine.denseWheat ? .24:.57):footprint+.6)))continue;
    const p=engine.position(id);
    if(!inside(engine,p,footprint+1)||p.y<(ear?-.352:-.31)*height)continue;
    let nearest=Infinity;
    for(const {flower} of heads)nearest=Math.min(nearest,distance(p,flower.center)-flower.radius*(flower.variant==='wheat-ear'?.28:1)-footprint);
    if(nearest<buffer*(back?0:ear ? .07:line ? .11:.28))continue;
    const space=Math.min(1,nearest/(2*buffer)),light=1-Math.abs(p.y-elevation)/height;
    let priority;
    if(back){
      const echo=Math.min(...neighbors.map(e=>distance(e.flower.center,p)));
      const paired=Math.exp(-Math.abs(echo/buffer-(engine.denseWheat ? .78:1.08)));
      const heightBias=p.y/height;
      priority=(engine.denseWheat ? .91:.68)*paired+(engine.denseWheat ? .24:.28)*noise(engine,key+77+sample)+.14*heightBias
        -1.53*Math.abs(heightBias-(engine.denseWheat?phase*.62-.32:phase*.58-.31))+.3*Math.min(1,r/buffer);
    }else if(line){
      const offset=Math.abs(p.x-line(p.y))/width;
      const echo=plant==='poppy'&&index>0;
      const h=plant==='poppy'?(echo?-.27+.22*phase:.09+.19*phase):elevation/height;
      const y=p.y/height;
      const aligned=heads.some(e=>Math.abs(p.y-e.flower.center.y)<buffer*.47);
      priority=.44*noise(engine,key+77+sample)+.25*space+.2*Math.min(1,(r-footprint)/buffer)
        -Math.abs(y-h)*(plant==='poppy'?3:1.75)-offset*(plant==='poppy'?2.7:1.45)-(aligned ? .35:0);
      if(echo)priority+=Math.min(.4,Math.abs(p.x-heads[0].flower.center.x)/width)*1.35;
      if(plant==='cornflower'&&index===0)priority+=y*1.25;
      if(plant==='cornflower')priority+=.47*Math.exp(-Math.abs(nearest/buffer-.48));
    }else{
      priority=.75*space+1.15*light+.35*noise(engine,key+sample+77)+.25*Math.min(1,(r-footprint)/buffer);
      if(plant==='poppy'&&index===0)priority-=Math.abs(Math.abs(p.x)/width-.19)*1.4;
      if(plant==='poppy'&&index===1){
        const other=heads[0].flower.center;
        priority+=Math.min(.4,Math.abs(p.y-other.y)/height)+Math.min(.4,Math.abs(p.x-other.x)/width);
      }
    }
    if(spray){
      const {last,shoots}=spray,tip=last.flower.center;
      const dx=p.x-tip.x,dy=p.y-tip.y,span=Math.hypot(dx,dy)/buffer;
      if(span>(line?1.32:1.8)&&span<3.7&&dy<buffer*.7&&dy>-2.25*buffer&&Math.abs(dx)>(line ? .83:1.24)*buffer){
        const opposite=shoots.length&&dx*(shoots[0].flower.center.x-tip.x)<0;
        priority+=3.8-Math.abs(span-2.2)*.82+(opposite ? .6:0);
        p.forkOf=last.id;
      }
    }
    if(!engine.excluded.some(q=>distance(p,q)<footprint*.7))candidates.push({...p,radius:footprint,priority});
  }
  engine.candidates=candidates;
}

function branchSites(engine,goal){
  const scale=engine.maxRadius/14,sites=[],upper=goal.forkOf!==undefined;
  for(const source of engine.events){
    if(source.plant!=='cornflower'||source.parent>=0||(upper&&goal.forkOf!==source.id))continue;
    const children=engine.events.filter(e=>e.parent===source.id);
    if(children.length>=2)continue;
    const path=source.path;
    for(let i=Math.ceil(path.length*(upper ? .5:.27));i<path.length*.82;i+=6){
      const p=path[i],gap=distance(goal,p);
      if(gap<22*scale||gap>68*scale||goal.y-p.y<gap*(upper ? .57:.42))continue;
      if(children.some(e=>distance(e.origin,p)<12*scale))continue;
      const next=path[i+1],len=distance(p,next)||1;
      const tangent=P((next.x-p.x)/len,(next.y-p.y)/len);
      const side=tangent.x*(goal.y-p.y)-tangent.y*(goal.x-p.x);
      if(Math.abs(side)<gap*.36)continue;
      sites.push({...p,tangent,event:source.id,hand:Math.sign(side),
        score:Math.abs(gap-(upper?37+10*children.length:43)*scale)+children.length*8});
    }
  }
  return sites.sort((a,b)=>a.score-b.score).slice(0,8);
}

export function fieldParents(engine,goal){
  if(engine.panel.fieldGrowth)return engine.panel.fieldGrowth.parents(engine,goal);
  if(engine.stage==='foliage')return leafSites(engine,goal);
  const {plant,key,index}=flowerSpec(engine);
  if(goal.forkOf!==undefined)return branchSites(engine,goal);
  const back=backgroundWheat(engine),roots=[],scale=engine.maxRadius/14,height=engine.panel.height;
  const used=engine.seeds.filter((_,i)=>engine.seeded.includes(i));
  const wind=engine.fieldSettings.wind/100*(noise(engine,55)>.5?1:-1);
  const line=sweepLine(engine);
  const drift=(noise(engine,key+24)-.5)*.63+wind*.4;
  for(const [seedIndex,p] of engine.seeds.entries()){
    if((p.wheatOnly&&!back)||engine.seeded.includes(seedIndex))continue;
    const rise=goal.y-p.y,gap=distance(goal,p);
    if(rise<goal.radius*1.35||rise<gap*(plant==='wheat'?.844:.56)||gap>height*.86)continue;
    const separation=Math.min(...used.map(q=>distance(p,q)));
    if(plant!=='wheat'&&separation<5*scale)continue;
    const startX=line?(goal.x-line(goal.y))*.74+line(p.y)+drift*rise*(plant==='wheat'?.18:.42):goal.x-drift*rise;
    const score=Math.abs(startX-p.x)-(back ? .16:.5)*Math.min(separation,26*scale)+(p.automatic?0:-1000);
    roots.push({...p,score,seedIndex,event:-1,hand:noise(engine,key+3)<.5?-1:1});
  }
  roots.sort((a,b)=>a.score-b.score);
  const branches=plant==='cornflower'&&engine.fieldSettings.branching==='free'?branchSites(engine,goal):[];
  // A new plant can always compete for a gap beyond the reach of a fork.
  return index%2===1?[...branches,...roots]:[...roots,...branches];
}

export function proposeField(engine,goal,parent,hand){
  if(engine.panel.fieldGrowth)return engine.panel.fieldGrowth.propose(engine,goal,parent,hand);
  if(engine.stage==='foliage')return proposeLeaf(engine,goal,parent,hand);
  const {plant,radius,key,variant}=flowerSpec(engine);
  const ear=plant==='wheat',fork=parent.event>=0,botanical=engine.fieldSettings.branching!=='free';
  const center=P(goal.x,goal.y),start=P(parent.x,parent.y),rise=center.y-start.y;
  const gap=distance(start,center),dx=center.x-start.x;
  const curve=engine.fieldSettings.curve/100,wind=engine.fieldSettings.wind/100*(noise(engine,55)>.5?1:-1);
  const bend=hand*curve*(.35+.24*noise(engine,key+6));
  let a,b;
  if(fork&&botanical){
    const t=parent.tangent;
    // Flare out from the main axis, then lift each tip back towards the light.
    const spread=.26+.12*noise(engine,key+31);
    a=P(start.x+t.x*gap*.29+dx*spread,start.y+t.y*gap*.29);
    b=P(center.x+dx*.09+bend*gap*.12,center.y-rise*(.38+.23*noise(engine,key+33)));
  }else if(fork){
    const t=parent.tangent;
    a=P(start.x+t.x*gap*.31+dx*.09,start.y+t.y*gap*.31);
    b=P(center.x-dx*.09+bend*gap*.28,center.y-rise*.33);
  }else if(ear){
    // Leave room for the grain along the final tangent, even on a short stalk.
    const length=gap-.95*radius;
    const angle=Math.atan2(rise,dx)-.15*wind+.48*bend;
    const base=flowerAttachment({center,angle,variant,radius});
    a=P(start.x+(base.x-start.x)*.29+wind*length*.11,start.y+(base.y-start.y)*.35);
    b=P(base.x-Math.cos(angle)*length*.3,base.y-Math.sin(angle)*length*.3);
  }else if(botanical&&plant==='poppy'){
    // One uninterrupted bow, with the neck turning back up into the bloom.
    a=P(start.x+dx*.34+rise*(.99*bend+.25*wind),start.y+rise*.42);
    b=P(center.x+rise*bend*.23,center.y-rise*.26);
  }else if(botanical){
    const sway=wind*rise*.19;
    a=P(start.x+dx*.22+sway+rise*bend*.76,start.y+rise*.34);
    b=P(center.x-dx*.09+sway-rise*bend*.47,center.y-rise*.30);
  }else{
    // An open bow for the poppy, a reversing S for a cornflower stem.
    const poppy=plant==='poppy',drift=wind*rise*.22;
    a=P(start.x+dx*.19+drift+rise*bend*(poppy ? .88:.81),start.y+rise*.38);
    b=P(center.x-dx*.14+drift+rise*bend*(poppy ? .58:-.78),center.y-rise*.32);
  }
  const flower={kind:'flower',variant,center,radius,angle:Math.atan2(center.y-b.y,center.x-b.x),scaleTier:fork?'medium':'large'};
  const back=backgroundWheat(engine);
  const width=(back ? (engine.denseWheat ? .42:.49):ear ? .73:fork ? .68:plant==='poppy'?1.24:1.04)*engine.maxRadius/14;
  const path=cubic(start,a,b,flowerAttachment(flower),Math.max(32,Math.ceil(gap*1.6)));
  const line=sweepLine(engine);
  if(line&&!fork){
    const from=line(start.y),to=line(center.y);
    for(const p of path){
      const t=(p.y-start.y)/rise;
      const x=start.x+t*dx;
      const push=line(p.y)-(from*(1-t)+to*t);
      if(!ear)p.x=x+(p.x-x)*.58+push*(plant==='poppy'?.65:.89);
      else p.x+=push*.68;
    }
    const before=path.at(-2);
    flower.angle=Math.atan2(center.y-before.y,center.x-before.x);
    if(ear){
      const base=flowerAttachment(flower),point=path.at(-1);
      const tx=base.x-point.x,ty=base.y-point.y;
      for(let i=0;i<path.length;i++){
        const t=i/(path.length-1);
        path[i].x+=t**3*tx;
        path[i].y+=t**3*ty;
      }
    }
  }
  if(ear){
    flower.outline=earOutline(flower);
    if(!flower.outline.every(p=>inside(engine,p)))return null;
    if(back){
      const edge=[...flower.outline,center],clearance=engine.denseWheat?-1.35:.6;
      for(const event of engine.events)if(event.flower){
        if(edge.some(p=>hitsHead(event.flower,p,event.plant==='wheat'?clearance:2.6)))return null;
        if(event.flower.outline?.some(p=>hitsHead(flower,p,clearance)))return null;
      }
    }else if(!engine.canPlaceMotif(flower))return null;
  }
  if(!freeStem(engine,path,width,parent,ear,back))return null;
  const rule=fork?'cornflower → side shoot':'seed → '+plant;
  const event={id:engine.events.length,parent:parent.event,origin:start,target:{...goal},hand,width,tipWidth:width*.42,
    path,rule,stage:engine.stage,plant,radius,flower,decorations:[flower]};
  if(!fork)event.seedIndex=parent.seedIndex;
  if(back){event.ink='stubble';flower.distant=!engine.denseWheat||noise(engine,key+77)<.58;}
  else if(ear)event.ink='straw';
  else if(botanical)event.ink=plant;
  return event;
}

// Each wheat stem carries one slender, bowed ear. Reserve the actual space
// for the grain and awns along the ear's axis, including its bent tip.
function earOutline({center,radius,angle}){
  const c=Math.cos(angle)*radius,s=Math.sin(angle)*radius;
  const edge=(x,y)=>P(center.x+c*x-s*y,center.y+s*x+c*y);
  const contour=[[-.99,0],[-.72,.19],[-.15,.28],[.55,.25],[1.06,.20],[1.10,0]];
  return [1,-1].flatMap(sign=>(sign===1?contour:contour.slice(1,-1).reverse())
    .map(([x,y])=>edge(x,sign*y-.056*(x+.95)**2)));
}

function hitsHead(f,p,width){
  if(!f.outline)return distance(p,f.center)<f.radius+.5*width;
  // A grain head may be much longer than the allowed stem crossing.
  const x=(p.x-f.center.x)/f.radius,y=(p.y-f.center.y)/f.radius;
  const c=Math.cos(f.angle),s=Math.sin(f.angle),u=x*c+y*s;
  return u>=-1&&u<=1.1&&Math.abs(y*c-x*s+.056*(u+.95)**2)<.3+.5*width/f.radius;
}

function freeStem(engine,path,width,parent,ear,back){
  const tolerance=width*.5+engine.cell*(ear&&engine.fieldSettings.crossings ? .4:1);
  let overlap=0;
  const heads=back?[]:engine.events.filter(e=>e.flower);
  for(let i=0;i<path.length;i++){
    const p=path[i];
    if(!engine.panel.contains({x:p.x/.912,y:p.y/.912}))return false;
    if(back)continue;
    if(heads.some(e=>hitsHead(e.flower,p,width)))return false;
    if(distance(p,parent)<6||engine.clearance(p)>tolerance)overlap=0;
    else{
      overlap+=distance(path[i-1],p);
      if(overlap>(engine.fieldSettings.crossings?(ear?10:7):0))return false;
    }
  }
  return true;
}

function leafSites(engine,goal){
  if(engine.fieldSettings.branching==='sweep')return bladeSites(engine,goal);
  const sites=[];
  for(const source of engine.events)if(source.flower){
    for(let i=5;i<source.path.length-5;i+=6){
      const p=source.path[i],gap=distance(goal,p);
      if(gap>25||goal.y<=p.y)continue;
      sites.push({...p,gap,event:source.id,hand:source.hand});
    }
  }
  return sites.sort((a,b)=>a.gap-b.gap).slice(0,12);
}

// A leaf emerges close to the stem tangent, then rolls away. Seek longer
// arcs low down and leave the flower crowns mostly open.
function bladeSites(engine,goal){
  const sites=[],scale=engine.maxRadius/14;
  for(const source of engine.events)if(source.flower&&source.parent<0){
    const path=source.path;
    for(let i=8;i<path.length*(source.plant==='poppy'?.41:.73);i+=12){
      const p=path[i],gap=distance(goal,p);
      if(gap>67*scale||gap<13*scale||goal.y<p.y+.24*gap)continue;
      const t=path[i+1],len=distance(p,t);
      const tx=(t.x-p.x)/len,ty=(t.y-p.y)/len;
      const span=(tx*(goal.y-p.y)-ty*(goal.x-p.x))/gap;
      if(Math.abs(span)<.18||Math.abs(span)>.87)continue;
      const desired=source.plant==='wheat'?29+27*noise(engine,source.id+413):18+29*noise(engine,source.id+412);
      const score=Math.abs(gap-desired*scale)+i/path.length*10;
      sites.push({...p,tx,ty,score,event:source.id,hand:Math.sign(span)});
    }
  }
  return sites.sort((a,b)=>a.score-b.score).slice(0,12);
}

function blade(engine,plant,base,goal,parent,hand){
  const scale=engine.maxRadius/14,gap=distance(goal,base),k=gap*.44;
  const {tx,ty}=parent,side=parent.hand;
  const a=P(base.x+k*(tx-.24*side*ty),base.y+k*(ty+.24*side*tx));
  const b=P(base.x+(goal.x-base.x)*.78+hand*gap*.17,goal.y+gap*(.28*noise(engine,engine.events.length+54)-.22));
  const tip=P(goal.x,goal.y);
  const leaf=lilyBlade(cubic(base,a,b,tip,36),Math.min(1.65*scale,gap*(plant==='wheat'?.022:.046)));
  leaf.variant=plant+'-blade';
  return leaf;
}

function proposeLeaf(engine,goal,parent,hand){
  const plant=engine.events[parent.event].plant,scale=engine.maxRadius/14;
  const base=P(parent.x,parent.y),angle=Math.atan2(goal.y-base.y,goal.x-base.x);
  const length=Math.min(27*scale,distance(base,goal)*1.5);
  if(length<7*scale)return null;
  const leaf=parent.tx!==undefined?blade(engine,plant,base,goal,parent,hand):plantLeaf(plant==='wheat'?'iris':plant==='cornflower'?'lily':plant,base,angle,length,hand*.18);
  if(!leaf.outline.every(p=>inside(engine,p)))return null;
  if(parent.tx!==undefined){
    if(leaf.outline.some(p=>distance(p,base)>6*scale&&engine.clearance(p)<.33*engine.cell))return null;
  }else if(!engine.canPlaceMotif(leaf,parent))return null;
  leaf.plantModel=plant;
  return {id:engine.events.length,parent:parent.event,origin:base,target:{...goal},hand,width:.18,
    path:[],rule:plant+' foliage',stage:engine.stage,plant,radius:leaf.radius,decorations:[leaf]};
}
