// A growing meadow in a narrow continuous band. s measures distance along
// the page, d is a transverse offset. Both are in the engine's drawing units.
import {variation} from '../src/variation.js';
import {supportFlower} from '../src/flower-support.js';
import {lilyBlade} from '../src/foliage.js';
const P=(x,y)=>({x,y,z:0});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tau=2*Math.PI;
const species={poppies:'poppy',cornflowers:'cornflower',wheat:'wheat'};

function perimeter(panel,unit){
  const [top,left,,bottom]=panel.format.ground;
  const w=panel.width/2-(left[0]+left[2]/2)/unit;
  const y0=panel.height/2-(top[1]+top[3]/2)/unit;
  const y1=panel.height/2-(bottom[1]+bottom[3]/2)/unit;
  const band=Math.min(left[2],top[3],bottom[3])/unit;
  const r=band*.69,arc=r*Math.PI/2,run=2*(w-r),rise=y0-y1-2*r;
  const length=2*(run+rise)+4*arc;
  const corners=[P(w-r,y0-r),P(w-r,y1+r),P(-w+r,y1+r),P(-w+r,y0-r)];
  function at(s,d=0){
    let u=(s%length+length)%length;
    for(let i=0;i<4;i++){
      const side=i%2?rise:run;
      if(u<=side){
        if(i===0)return P(-w+r+u,y0-d);
        if(i===1)return P(w-d,y0-r-u);
        if(i===2)return P(w-r-u,y1+d);
        return P(-w+d,y1+r+u);
      }
      u-=side;
      if(u<=arc||i===3){
        const angle=(1-i)*Math.PI/2-u/r;
        return P(corners[i].x+(r-d)*Math.cos(angle),corners[i].y+(r-d)*Math.sin(angle));
      }
      u-=arc;
    }
  }
  // The tighter bend makes a natural cradle for a larger flower.
  const curvature=s=>{
    const a=at(s-band*.51),b=at(s),c=at(s+band*.51);
    return 1-((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))/(dist(a,b)*dist(b,c));
  };
  return {at,band,length,curvature};
}

export class MeadowMargin{
  constructor(panel,settings,unit){
    Object.assign(this,perimeter(panel,unit));
    this.settings=settings;
    this.random=key=>variation(settings.seed||711,key);
    this.cycles=Math.round(this.length/(this.band*3.35));
    this.phase=this.random(231)*tau;
    this.bend=settings.stemCurves/100;
  }
  wave(s){
    const t=tau*s/this.length;
    return this.band*this.bend*(.19*Math.sin(t*this.cycles+this.phase)+.06*Math.sin(t*(this.cycles-3)));
  }
  initialize(engine){
    const {settings,band,length,random}=this;
    const density=(.46+.7*settings.density/100)*(settings.treatment==='airy'?.72:1);
    const space=length/band*density;
    engine.stageBudgets={framework:0,poppies:Math.round(space*.152),cornflowers:Math.round(space*.53),
      wheat:Math.round(space*2.08*(settings.wheatDensity??100)/100*(settings.treatment==='illuminated'?1.32:1)),
      foliage:Math.round(space*.83)};
    // Each root can support a single plant. The flow passes through the
    // corners without joining the tips or roots of neighboring species.
    const count=Math.ceil(length/(band*.17));
    engine.seeds=Array.from({length:count},(_,i)=>{
      const s=(i+random(i+701)*.8)*length/count,d=this.wave(s)+(random(i+1701)-.5)*band*.27;
      return {...this.at(s,d),s,d};
    });
  }
  sites(engine){
    const {stage,events}=engine,index=engine.stageCounts[stage]||0;
    if(index>=engine.stageBudgets[stage])return [];
    const key=engine.stageIndex*100003+index*1009,plant=species[stage];
    const {band,length,settings,random}=this;
    const heads=events.filter(e=>e.flower),sites=[];
    if(stage==='foliage'){
      for(const parent of heads){
        const k=key+parent.id*23,i=Math.floor(parent.path.length*(.12+random(k)*.57));
        const start=parent.path[i];
        if(!Number.isFinite(start.s))continue;
        const s=start.s+band*(.43+.64*random(k+1));
        const d=band*(random(k+2)-.5)*.8,p=this.at(s,d);
        const priority=engine.clearance(p)+band*random(k+3)*.17;
        if(events.some(e=>e.stage==='foliage'&&dist(e.target,p)<band*.51))continue;
        if(Math.abs(d-start.d)<.1*band||priority<band*.09)continue;
        sites.push({...p,s,d,priority,radius:.1*band,source:parent.id,i});
      }
      return sites;
    }
    const poppy=plant==='poppy',ear=plant==='wheat';
    const mother=plant==='cornflower'&&heads.findLast(e=>e.plant===plant&&e.parent<0);
    const fork=mother&&!heads.some(e=>e.parent===mother.id)&&random(mother.id+492)<.86;
    const pale=!!fork||(!poppy&&!ear&&random(key+131)<.16);
    const variant=poppy?'field-poppy':ear?'wheat-ear':pale?'pale-cornflower':'field-cornflower';
    const radius=band*(poppy?.26:ear?.318:pale?.149:.184)*settings.motifScale*(.88+.20*random(key+13));
    const footprint=ear?radius*.38:radius;
    const gap=1.52-.44*settings.packingTightness/100;
    const n=Math.ceil(length/band*(ear?12:8));
    for(let i=0;i<n+(fork?28:0);i++){
      const k=key+5*i+110,forked=i>=n;
      const s=forked?mother.target.s+band*(random(k)*1.44-.97):(i+random(k))*length/n;
      const d=(random(k+1)-.5)*band*(poppy?.128:ear?.59:.40)+this.wave(s)*.48;
      const p=this.at(s,d);
      if(!engine.panel.contains(p,footprint+.42)||Math.abs(d)+footprint>.41*band)continue;
      let nearest=Infinity;
      for(const h of heads){
        let distance=dist(h.flower.center,p);
        if(ear){
          const along=Math.abs((s-h.target.s+length*1.5)%length-length*.5);
          const across=Math.abs(d-h.target.d);
          // Keep the grains side by side, with room for their pointed ends.
          if(h.plant==='wheat')distance=Math.hypot(along*.52,across*1.35);
          else distance=Math.hypot(Math.max(0,along-.14*band),across);
        }
        nearest=Math.min(nearest,distance-h.target.radius*gap);
      }
      if(nearest<footprint*gap||engine.excluded.some(q=>dist(q,p)<footprint*.7))continue;
      const space=Math.min(nearest/band,poppy?14:ear?.77:1.55);
      const light=Math.min(1,engine.clearance(p)/band);
      const priority=space+light*.61+random(k+2)*(poppy?1.8:ear?.42:.72)+(forked?4:0)+(poppy?this.curvature(s)*5:0);
      sites.push({...p,s,d,radius:footprint,size:radius,priority,plant,variant,key,forkOf:forked?mother.id:undefined});
    }
    return sites;
  }
  parents(engine,goal){
    const {band,length,random}=this;
    if(goal.source!==undefined){
      const p=engine.events[goal.source].path[goal.i];
      return [{...p,event:goal.source,hand:1}];
    }
    if(goal.forkOf!==undefined){
      const parent=engine.events[goal.forkOf],mid=Math.floor(parent.path.length*.48);
      return parent.path.slice(mid,Math.floor(parent.path.length*.78)).filter((p,i)=>
        i%4===0&&goal.s-p.s>.41*band&&Math.abs(goal.d-p.d)>.12*band)
        .map(p=>({...p,event:parent.id,hand:1}));
    }
    const reach=band*((goal.plant==='poppy'?2.22:goal.plant==='wheat'?1.66:2.07)+random(goal.key+37)*.92);
    const roots=[];
    for(const [seedIndex,seed] of engine.seeds.entries()){
      if(engine.seeded.includes(seedIndex))continue;
      const run=((goal.s-seed.s)%length+length)%length;
      if(run<band*.94||run>band*4.65)continue;
      roots.push({...seed,s:goal.s-run,event:-1,seedIndex,score:Math.abs(run-reach),hand:random(goal.key+2)<.5?-1:1});
    }
    return roots.sort((a,b)=>a.score-b.score).slice(0,6);
  }
  propose(engine,goal,parent,hand){
    const {band,bend}=this,base=P(parent.x,parent.y),id=engine.events.length;
    const leaf=engine.stage==='foliage',branch=parent.event>=0;
    const plant=branch?engine.events[parent.event].plant:goal.plant;
    const run=goal.s-parent.s,steps=Math.max(22,Math.ceil(run/.56));
    const center=P(goal.x,goal.y),arc=hand*bend*band*(leaf?.155:branch?.08:.12);
    // Allow neighboring ears to lean away from the common sweep. This
    // displaces neither end of the stalk and turns its terminal tangent.
    const lean=goal.plant==='wheat'?(this.random(goal.key+586)-.5)*1.32*bend:0;
    const path=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,s=parent.s+t*run;
      const bendAt=this.wave(s)-(1-t)*this.wave(parent.s)-t*this.wave(goal.s);
      const d=parent.d*(1-t)+goal.d*t+arc*Math.sin(Math.PI*t)+bendAt*(branch?.33:.79)+lean*(s-goal.s)*t**4;
      const p=this.at(s,d);
      if(!engine.panel.contains(p,.49)||Math.abs(d)>band*.40)return null;
      path.push({...p,s,d});
    }
    const event={id,parent:parent.event,origin:base,target:{...goal},hand,stage:engine.stage,plant,path};
    if(leaf){
      const blade=lilyBlade(path,band*(plant==='wheat'?.023:.045));
      blade.venation=[];blade.plantModel=plant;blade.variant=plant+'-blade';blade.scaleTier='small';
      if(!blade.outline.every(p=>engine.panel.contains(p,.25)))return null;
      if(engine.events.some(e=>e.flower&&path.some(p=>dist(p,e.flower.center)<e.target.radius*1.36)))return null;
      return {...event,path:[],width:.1,decorations:[blade],radius:blade.radius,rule:plant+' foliage'};
    }
    const ear=plant==='wheat',tip=path.at(-2);
    const flower={kind:'flower',book:true,variant:goal.variant,center,radius:goal.size,angle:Math.atan2(center.y-tip.y,center.x-tip.x),
      scaleTier:plant==='poppy'?'large':ear?'small':'medium'};
    if(ear){
      flower.grainTone=Math.floor(this.random(goal.key+121)*3);
      flower.grainBend=(this.random(goal.key+81)-.5)*.084;
      const a=flower.angle;
      for(const other of engine.events)if(other.flower&&other.plant!=='wheat'){
        const f=other.flower;
        const x=f.center.x-center.x,y=f.center.y-center.y;
        const u=Math.max(0,Math.abs(x*Math.cos(a)+y*Math.sin(a))-goal.size*.77);
        const v=Math.abs(y*Math.cos(a)-x*Math.sin(a));
        if(Math.hypot(u,v)<f.radius*1.23+goal.size*.20)return null;
      }
      for(const sign of [-1,1]){
        const end=P(center.x+Math.cos(a)*sign*goal.size,center.y+Math.sin(a)*sign*goal.size);
        if(!engine.panel.contains(end,goal.size*.39))return null;
      }
      event.path=supportFlower(path,flower);
      if(!event.path.every(p=>engine.panel.contains(p,.35)))return null;
    }
    if(!branch)event.seedIndex=parent.seedIndex;
    const width=band*(ear?.015:plant==='poppy'?.029:branch?.015:.023);
    return {...event,rule:branch?'cornflower → side shoot':'seed → '+plant,ink:ear?(flower.grainTone===1?'stubble':'straw'):plant,
      width,tipWidth:width*.46,flower,decorations:[flower],radius:goal.size};
  }
}
