// Pure planar geometry and growth: no DOM, Three.js, or renderer dependency.
import {ARRANGEMENTS, initializeArrangement, stageLimit, fixedTarget, arrangementParents, proposeArrangement, plannedStage, eligibleParent} from './arrangements.js';
import {variation} from './variation.js';
import {pointNeighborhood} from './point-neighborhood.js';
import {ParentIndex} from './parent-index.js';
import {packingProxy,packedStemWidth,flowerPackingScale} from './packing.js';
export const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const within=(a,b,r)=>{const x=a.x-b.x,y=a.y-b.y;return x*x+y*y<r*r;};
const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const point = (x,y) => ({x,y,z:0});
export class Panel {
  constructor(kind='arch', aspect=1, size=1) { this.kind=kind;this.width=100*aspect*size;this.height=130*size; }
  contains(p,margin=0) {
    const w=this.width/2-margin,h=this.height/2-margin;
    if(w<=0||h<=0) return false;
    if(this.kind==='ellipse') return (p.x/w)**2+(p.y/h)**2<1;
    if(Math.abs(p.x)>=w||Math.abs(p.y)>=h) return false;
    if(this.kind==='arch'&&p.y>this.height/2-this.width/2) return Math.hypot(p.x,p.y-(this.height/2-this.width/2))<w;
    return true;
  }
  outline() {
    const w=this.width/2,h=this.height/2;
    if(this.kind==='ellipse') return Array.from({length:129},(_,i)=>point(w*Math.cos(i*Math.PI/64),h*Math.sin(i*Math.PI/64)));
    if(this.kind==='rectangle') return [point(-w,-h),point(w,-h),point(w,h),point(-w,h),point(-w,-h)];
    return [point(-w,-h),point(w,-h),...Array.from({length:65},(_,i)=>point(w*Math.cos(i*Math.PI/64),h-w+w*Math.sin(i*Math.PI/64))),point(-w,-h)];
  }
}

export class GrowthEngine {
  constructor({kind='arch',aspect=1,canvasSize=1,maxRadius=14,detail=2,variety=4,filigreeStyle='even',randomSeed=0,cell=1.1,pattern='spirals',panel=null,packingTightness=0,fieldSettings}={}) {
    if(!ARRANGEMENTS[pattern])throw new Error(`Unknown arrangement: ${pattern}`);
    this.pattern=pattern;this.filigreeStyle=['free','flowing','even'].includes(filigreeStyle)?filigreeStyle:'even';this.randomSeed=Math.trunc(randomSeed)>>>0;
    this.canvasSize=Math.max(1,Math.min(3,canvasSize));this.variety=Math.max(2,Math.min(4,Math.round(variety)));
    this.panel=panel||new Panel(kind,aspect,this.canvasSize);this.maxRadius=maxRadius;this.detail=detail;this.cell=cell;this.baseCell=cell;
    this.packingTightness=Math.max(0,Math.min(100,Number(packingTightness)||0));
    this.gridWidth=Math.max(132,this.panel.width+12);this.gridHeight=this.panel.height+12;
    this.nx=Math.ceil(this.gridWidth/cell);this.ny=Math.ceil(this.gridHeight/cell);this.x0=-this.gridWidth/2;this.y0=-this.gridHeight/2;
    this.seeds=[];this.events=[];this.excluded=[];this.phase='measure';this.done=false;
    this.field=new Float32Array(this.nx*this.ny);this.mask=new Uint8Array(this.field.length);
    this.fieldRevision=0;
    this.candidates=[];this.target=null;this.proposal=null;this.rejections=0;
    if(ARRANGEMENTS[pattern].fieldDefaults)this.fieldSettings=fieldSettings;
    else this.addSeed(ARRANGEMENTS[pattern].preset?point(0,-56*this.canvasSize):point(-this.panel.width*.25,-48*this.canvasSize));
    initializeArrangement(this);
  }
  get stage() {return ARRANGEMENTS[this.pattern].stages[this.stageIndex];}
  variation(key){return variation(this.randomSeed,key);}
  setResolution(cell) {
    this.cell=cell;this.nx=Math.ceil(this.gridWidth/cell);this.ny=Math.ceil(this.gridHeight/cell);
    this.field=new Float32Array(this.nx*this.ny);this.mask=new Uint8Array(this.field.length);this.maskInitialized=false;
  }
  static fromStudy(study) {
    const canvasSize=study.domain.height/130;
    const engine=new GrowthEngine({...study.settings,filigreeStyle:study.settings.filigreeStyle||(ARRANGEMENTS[study.settings.pattern].preset?'free':'even'),canvasSize,kind:study.domain.region,aspect:study.domain.width/(100*canvasSize)});
    engine.events=structuredClone(study.events);engine.seeds=structuredClone(study.seeds);
    engine.stageIndex=Math.max(0,ARRANGEMENTS[engine.pattern].stages.indexOf(study.stage));
    engine.stageCounts={};for(const e of engine.events)engine.stageCounts[e.stage]=(engine.stageCounts[e.stage]||0)+1;
    engine.seeded=engine.events.filter(e=>e.seedIndex!==undefined).map(e=>e.seedIndex);
    engine.setResolution(study.samplingCell||engine.baseCell);engine.done=!!study.done;engine.measure();return engine;
  }
  position(i) {return point(this.x0+(i%this.nx+.5)*this.cell,this.y0+(Math.floor(i/this.nx)+.5)*this.cell);}
  index(p) {const x=Math.floor((p.x-this.x0)/this.cell),y=Math.floor((p.y-this.y0)/this.cell);return x<0||y<0||x>=this.nx||y>=this.ny?-1:y*this.nx+x;}
  addSeed(p) {
    const margin=this.pattern==='flowers'?3*this.maxRadius/14+.6:3;
    if(!this.panel.contains(p,margin)||this.seeds.some(s=>dist(s,p)<4)||(this.events.length&&this.clearance(p)<margin))return false;
    this.seeds.push(point(p.x,p.y));this.maskInitialized=false;this.done=false;this.excluded=[];this.phase='measure';this.target=null;this.proposal=null;return true;
  }
  reset() {this.events=[];this.excluded=[];this.phase='measure';this.done=false;this.target=null;this.proposal=null;this.rejections=0;this.setResolution(this.baseCell);initializeArrangement(this);this.measure();}
  stamp(p,r) {
    const cx=Math.floor((p.x-this.x0)/this.cell),cy=Math.floor((p.y-this.y0)/this.cell),n=Math.ceil(r/this.cell)+1;
    for(let y=Math.max(0,cy-n);y<=Math.min(this.ny-1,cy+n);y++)for(let x=Math.max(0,cx-n);x<=Math.min(this.nx-1,cx+n);x++){
      const i=y*this.nx+x;if(dist(this.position(i),p)<r+this.cell*.65)this.mask[i]=1;
    }
  }
  polygonCells(outline,visit) {
    const minX=Math.max(0,Math.floor((Math.min(...outline.map(p=>p.x))-this.x0)/this.cell));
    const maxX=Math.min(this.nx-1,Math.ceil((Math.max(...outline.map(p=>p.x))-this.x0)/this.cell));
    const minY=Math.max(0,Math.floor((Math.min(...outline.map(p=>p.y))-this.y0)/this.cell));
    const maxY=Math.min(this.ny-1,Math.ceil((Math.max(...outline.map(p=>p.y))-this.y0)/this.cell));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const i=y*this.nx+x,p=this.position(i);let inside=false;
      for(let a=0,b=outline.length-1;a<outline.length;b=a++){
        const A=outline[a],B=outline[b];
        if((A.y>p.y)!==(B.y>p.y)&&p.x<(B.x-A.x)*(p.y-A.y)/(B.y-A.y)+A.x)inside=!inside;
      }
      if(inside)visit(i,p);
    }
  }
  canPlacePath(path,width,parent,joinRadius=2.8,endpoint=null) {
    const footprintWidth=packedStemWidth(width,this.packingTightness);
    return path.every(p=>this.panel.contains(p,width+.65)&&(
      dist(p,parent)<=joinRadius||(endpoint&&dist(p,endpoint)<=endpoint.radius)||this.clearance(p)>=footprintWidth*.5+this.cell*.65));
  }
  canPlaceMotif(motif,parent=null) {
    if(this.packingTightness){
      // Drawn geometry must fit the domain. Only inter-plant spacing uses proxies.
      if(motif.outline?!motif.outline.every(p=>this.panel.contains(p,.65)):!this.panel.contains(motif.center,motif.radius+.6))return false;
      motif=packingProxy(motif,this.packingTightness);
    }
    if(!motif.outline)return this.panel.contains(motif.center,motif.radius+.6)&&this.clearance(motif.center)>motif.radius+this.cell*.45;
    const available=p=>this.panel.contains(p,.65)&&(parent&&dist(parent,p)<1.9||this.clearance(p)>this.cell*.4);
    if(!motif.outline.every(available))return false;
    let valid=true;this.polygonCells(motif.outline,(_,p)=>{if(!available(p))valid=false;});return valid;
  }
  nextStage() {
    if(this.stageIndex+1>=ARRANGEMENTS[this.pattern].stages.length)return false;
    this.stageIndex++;this.excluded=[];this.proposal=null;this.target=null;this.phase='measure';return true;
  }
  measure() {
    this.fieldRevision++;
    const desired=this.stage==='filigree'?Math.min(this.baseCell,ARRANGEMENTS[this.pattern].preset?.65:.48):['accents','jewels'].includes(this.stage)?Math.min(this.baseCell,.65):this.baseCell;
    if(this.cell!==desired)this.setResolution(desired);
    if(!this.maskInitialized){
      for(let i=0;i<this.mask.length;i++)this.mask[i]=this.panel.contains(this.position(i),.5)?0:2;
      for(const s of this.seeds)this.stamp(s,1);
      this.rasterizedEvents=0;this.maskInitialized=true;
    }
    // Occupancy is append-only between resets. Fine stages rebuild it once at
    // higher resolution, instead of redrawing the entire ornament each event.
    for(const e of this.events.slice(this.rasterizedEvents)){for(const p of e.path)this.stamp(p,packedStemWidth(e.width,this.packingTightness)*.5+this.cell*.20);for(const decoration of e.decorations){
      const d=packingProxy(decoration,this.packingTightness);
      if(d.outline){this.polygonCells(d.outline,i=>{this.mask[i]=1;});for(const p of d.outline)this.stamp(p,.12);}
      else this.stamp(d.center,d.radius);
    }}
    this.rasterizedEvents=this.events.length;
    const f=this.field,w=this.nx,h=this.ny,c=this.cell,di=c*Math.SQRT2;
    for(let i=0;i<f.length;i++)f[i]=this.mask[i]?0:1e6;
    // Two-pass 8-neighbor chamfer distance transform (approximate Euclidean).
    // Occupied cells are already zero. Keep Float32 rounding at each successful
    // relaxation, but avoid redundant writes and Math.min calls in this hot loop.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;
      if(f[i]===0)continue;let next;
      if(x&&(next=f[i-1]+c)<f[i])f[i]=next;if(y&&(next=f[i-w]+c)<f[i])f[i]=next;
      if(x&&y&&(next=f[i-w-1]+di)<f[i])f[i]=next;if(x<w-1&&y&&(next=f[i-w+1]+di)<f[i])f[i]=next;
    }
    for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){let i=y*w+x;
      if(f[i]===0)continue;let next;
      if(x<w-1&&(next=f[i+1]+c)<f[i])f[i]=next;if(y<h-1&&(next=f[i+w]+c)<f[i])f[i]=next;
      if(x<w-1&&y<h-1&&(next=f[i+w+1]+di)<f[i])f[i]=next;if(x&&y<h-1&&(next=f[i+w-1]+di)<f[i])f[i]=next;
    }
    const evenTexture=ARRANGEMENTS[this.pattern].preset&&this.filigreeStyle==='even',scale=this.maxRadius/14;
    // The even texture has a minimum drawable motif size. Smaller pockets
    // cannot pass its rule, so avoid ranking parents for doomed placements.
    this.candidates=[];const min=this.stage==='filigree'?(evenTexture?1.8*scale/.73:.78):['accents','jewels'].includes(this.stage)?(evenTexture&&this.stage==='jewels'?Math.max(1.1,.9*scale/.70):1.1):['leaves','hooks'].includes(this.stage)?Math.max(1.4,2.7-this.detail*.45):4.8-this.detail*.8;
    // A narrower domain can scale search clearance with its plant sizes.
    const minimum=min*(this.candidateScale??1),rejected=pointNeighborhood(this.excluded,6*scale);
    // Include ridge samples, not only isolated maxima, to retain reachable targets.
    for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x,r=f[i];
      if(r<minimum)continue;
      if(!((r>=f[i-1]&&r>=f[i+1])||(r>=f[i-w]&&r>=f[i+w])))continue;
      const p=this.position(i);if(rejected.within(p,r*.7))continue;
      this.candidates.push({...p,radius:r,...(this.randomSeed?{priority:r*(.82+.36*this.variation(i+this.stageIndex*131071+this.events.length*8191))}:{})});
    }
    ARRANGEMENTS[this.pattern].rankCandidates?.(this);
    this.candidates.sort((a,b)=>(b.priority??b.radius)-(a.priority??a.radius)||a.y-b.y||a.x-b.x);
    this.candidateIndex=0;this.blockedCandidates=new Uint8Array(this.candidates.length);
  }
  nextCandidate(){
    while(this.candidateIndex<this.candidates.length){if(!this.blockedCandidates[this.candidateIndex])return this.candidates[this.candidateIndex];this.candidateIndex++;}
    return null;
  }
  excludeTarget(){
    this.excluded.push({...this.target});
    if(this.target.rhythmKey)return;
    // Between measurements exclusions only accumulate. Update eligibility once
    // for the new rejection instead of rechecking the entire rejection history
    // from the beginning on every Choose phase.
    for(let i=this.candidateIndex;i<this.candidates.length;i++)if(!this.blockedCandidates[i]&&within(this.target,this.candidates[i],this.candidates[i].radius*.7))this.blockedCandidates[i]=1;
  }
  parents(target) {
    if(plannedStage(this)||this.pattern==='flowers')return arrangementParents(this,target,[]);
    if(ARRANGEMENTS[this.pattern].growthParents)return ARRANGEMENTS[this.pattern].growthParents(this,target);
    // Committed paths do not change. Cache their attachment samples, and rank
    // each sample once instead of recalculating distances inside a full sort.
    if(this.parentEvents!==this.events||this.parentSeeds!==this.seeds||this.parentSeedCount!==this.seeds.length){
      this.parentSamples=this.seeds.map((p,i)=>({...p,tangent:{x:0,y:1},hand:i%2?1:-1,event:-1}));
      this.parentEvents=this.events;this.parentSeeds=this.seeds;this.parentSeedCount=this.seeds.length;this.parentEventCount=0;
    }
    const all=this.parentSamples;
    for(let j=this.parentEventCount;j<this.events.length;j++){const e=this.events[j];
      for(let i=4;i<e.path.length-4;i+=5){const p=e.path[i],q=e.path[i+1],d=dist(p,q)||1;
        all.push({...p,tangent:{x:(q.x-p.x)/d,y:(q.y-p.y)/d},hand:e.hand,event:j,width:e.width*(.3+.7*(1-i/e.path.length))});
      }
      if(e.path.length>2){const p=e.path.at(-1),q=e.path.at(-2),d=dist(p,q)||1;
        all.push({...p,tangent:{x:(p.x-q.x)/d,y:(p.y-q.y)/d},hand:e.hand,event:j,width:e.width,terminal:true});}
    }
    this.parentEventCount=this.events.length;
    // Eligibility depends on the stage and committed parent event, not on the
    // target or the many sampled points along that same stem. Rejections do not
    // change it; a commit, reset or stage change invalidates this small table.
    if(this.parentEligibility?.events!==this.events||this.parentEligibility.count!==this.events.length||this.parentEligibility.stage!==this.stage){
      const allowed=new Uint8Array(this.events.length+1);
      for(let event=-1;event<this.events.length;event++)allowed[event+1]=eligibleParent(this,{event})?1:0;
      this.parentEligibility={events:this.events,count:this.events.length,stage:this.stage,allowed};
    }
    const score=p=>{const d=dist(p,target)||1,alignment=((target.x-p.x)*p.tangent.x+(target.y-p.y)*p.tangent.y)/d;
      return d*(1+Math.max(0,-alignment)*1.5)*(p.terminal?.78:1);};
    if(all.length>=120){
      if(this.parentIndex?.points!==all)this.parentIndex=new ParentIndex(all,8*this.maxRadius/14);
      return arrangementParents(this,target,this.parentIndex.best(target,score,this.parentEligibility.allowed));
    }
    const best=[];
    for(const p of all){if(!this.parentEligibility.allowed[p.event+1])continue;const value=score(p);let at=best.length;
      while(at&&value<best[at-1].score)at--;
      if(at<18){best.splice(at,0,{point:p,score:value});if(best.length>18)best.pop();}
    }
    return arrangementParents(this,target,best.map(item=>item.point));
  }
  clearance(p) {const i=this.index(p);return i<0?0:this.field[i];}
  flowerClearance(p,motif){return this.clearance(p)/flowerPackingScale(motif,this.packingTightness);}
  makeProposal(goal,parent,hand) {
    if(this.pattern!=='spirals')return proposeArrangement(this,goal,parent,hand);
    const r=Math.min(this.maxRadius,goal.radius*.82),theta=Math.atan2(parent.y-goal.y,parent.x-goal.x);
    const start=point(goal.x+r*Math.cos(theta),goal.y+r*Math.sin(theta));
    const gap=dist(parent,start),tangent={x:-Math.sin(theta)*hand,y:Math.cos(theta)*hand};
    const c1=point(parent.x+parent.tangent.x*gap*.30,parent.y+parent.tangent.y*gap*.30);
    const c2=point(start.x-tangent.x*gap*.30,start.y-tangent.y*gap*.30);
    const path=[];
    for(let i=0,n=Math.max(8,Math.ceil(gap*2));i<n;i++){const t=i/n;
      path.push(mix(mix(mix(parent,c1,t),mix(c1,c2,t),t),mix(mix(c1,c2,t),mix(c2,start,t),t),t));
    }
    const join=path.length,n=Math.max(55,Math.ceil(r*16));
    for(let i=0;i<=n;i++){const t=i/n,a=theta+hand*t*Math.PI*3.1,rad=r*Math.exp(-2.6*t);path.push(point(goal.x+rad*Math.cos(a),goal.y+rad*Math.sin(a)));}
    const width=Math.max(.35,r*.055);
    for(const p of path){if(!this.panel.contains(p,width+.65))return null;
      if(dist(p,parent)>2.8&&this.clearance(p)<width*.5+this.cell*.65)return null;}
    const decorations=[];
    // Small leaf disks are conservative collision proxies; art fits inside them.
    for(let i=join+14;i<path.length-18;i+=Math.max(14,Math.round(30/this.detail))){
      const p=path[i],q=path[i+1],d=dist(p,q)||1,side=-hand;
      const radius=Math.min(1.7,r*.13),normal={x:-(q.y-p.y)/d*side,y:(q.x-p.x)/d*side};
      const center=point(p.x+normal.x*radius*.9,p.y+normal.y*radius*.9);
      if(this.panel.contains(center,radius+.6)&&this.clearance(center)>radius+this.cell&&decorations.every(o=>dist(o.center,center)>o.radius+radius))decorations.push({center,radius,angle:Math.atan2(normal.y,normal.x),base:p});
    }
    return {id:this.events.length,parent:parent.event,origin:point(parent.x,parent.y),target:{...goal},radius:r,hand,width,path,decorations,rule:'vine → spiral + leaves',stage:this.stage};
  }
  advance() {
    if(this.done)return {phase:'done'};
    if(this.phase==='measure'){this.measure();this.phase='choose';return {phase:'measure'};}
    if(this.phase==='choose'){
      const fixed=fixedTarget(this),planned=plannedStage(this);
      this.target=fixed||(planned?null:this.nextCandidate())||null;
      if(this.events.length>=Math.round((this.pattern==='vase'?800:360)*this.canvasSize**2)){this.done=true;return {phase:'done'};}
      if(!this.target||(this.stageCounts[this.stage]||0)>=stageLimit(this)){
        if(this.nextStage())return {phase:'stage',stage:this.stage};
        this.done=true;return {phase:'done'};
      }
      this.proposal=null;this.phase='propose';return {phase:'choose'};
    }
    if(this.phase==='propose'){
      for(const parent of this.parents(this.target)){
        for(const hand of [-parent.hand,parent.hand]){
          this.proposal=this.makeProposal(this.target,parent,hand);if(this.proposal)break;
        }if(this.proposal)break;
      }
      this.phase='commit';return {phase:'propose',accepted:!!this.proposal};
    }
    if(this.proposal){const e=this.proposal;this.events.push(e);
      if(e.terminal&&e.parent>=0)this.events[e.parent].tipWidth=e.width;
      this.stageCounts[this.stage]=(this.stageCounts[this.stage]||0)+1;
      if(e.seedIndex!==undefined)this.seeded.push(e.seedIndex);
      if(!this.target.rhythmKey)this.excluded=this.excluded.filter(p=>dist(p,this.target)>this.target.radius*1.5);
      this.phase='measure';return {phase:'commit',event:e};
    }
    this.excludeTarget();this.rejections++;this.phase='choose';return {phase:'reject'};
  }
  step() {const n=this.events.length;let result;for(let i=0;i<2000&&!this.done&&this.events.length===n;i++)result=this.advance();return result;}
  serialize() {return {version:3,domain:{type:'plane',region:this.panel.kind,width:this.panel.width,height:this.panel.height},settings:{pattern:this.pattern,...(this.fieldSettings?{fieldSettings:{...this.fieldSettings}}:{}),maxRadius:this.maxRadius,detail:this.detail,cell:this.baseCell,...(this.packingTightness?{packingTightness:this.packingTightness}:{}),...(this.randomSeed?{randomSeed:this.randomSeed}:{}),...(this.canvasSize!==1?{canvasSize:this.canvasSize}:{}),...(ARRANGEMENTS[this.pattern].preset?{variety:this.variety,...(this.filigreeStyle!=='free'?{filigreeStyle:this.filigreeStyle}:{})}:{})},samplingCell:this.cell,stage:this.stage,done:this.done,seeds:this.seeds,anchors:this.anchors,events:this.events};}
}
