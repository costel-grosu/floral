// Container-first, coarse-to-fine arrangement data. No renderer dependency.
import {V,distance,randomSource,seedFor,unit,lerp,pointSegmentDistance,segmentDistance} from './math.js';
import {expandMotif} from './motifs.js';
import {makeOpenings,openingClearance,buildFramework,nearestSupport,attachmentPath} from './structure.js';
import {THEMES,chooseFamily} from './themes.js';
import {ornamentPose,ORIENTATIONS} from './pose.js';
export * from './math.js';
export const TIERS=['large','medium','fine'];
export const FAMILIES=['rosette','daisy','bells','fern','spray'];
export const LIMITS={counts:{large:24,medium:72,fine:300},attempts:{large:800,medium:2200,fine:6000},candidatesPerAttempt:3};
const SHARES={large:.50,medium:.32,fine:.18},RADII={large:11.5,medium:6.1,fine:3.1},SALTS={large:0x173b4a1f,medium:0x5c623a91,fine:0x94a2f51d};
const clamp=(value,min,max,fallback)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):fallback));
export function normalizeSettings(options={}){
  const theme=Object.hasOwn(THEMES,options.theme)?options.theme:'manual';
  const tiers={};for(const tier of TIERS){const input=options.tiers?.[tier]||{};tiers[tier]={amount:clamp(input.amount??100,0,100,100),detail:Math.round(clamp(input.detail??(tier==='fine'?1:2),0,3,2)),variation:clamp(input.variation??50,0,100,50)};}
  const families={};for(const family of FAMILIES)families[family]=options.families?.[family]??THEMES[theme].families.includes(family);
  return {seed:Number(options.seed??23641)>>>0,theme,shape:['ellipsoid','sphere','box','cylinder'].includes(options.shape)?options.shape:'ellipsoid',style:options.style==='nouveau'||options.style===undefined&&theme!=='manual'?'nouveau':'botanical',orientation:ORIENTATIONS.includes(options.orientation)?options.orientation:theme==='manual'?'upright':'radial',space:['none','central','twin'].includes(options.space)?options.space:'central',opening:clamp(options.opening??18,8,28,18),size:clamp(options.size??36,28,48,36),fill:clamp(options.fill??38,0,65,38),tiers,families};
}
export function createBoundary(settings){
  const s=settings.size,half=settings.shape==='ellipsoid'?V(s,s*1.2,s*.85):settings.shape==='box'?V(s,s*1.05,s*.85):settings.shape==='cylinder'?V(s,s*1.1,s):V(s,s,s);
  const volume=settings.shape==='box'?8*half.x*half.y*half.z:settings.shape==='cylinder'?Math.PI*half.x**2*half.y*2:Math.PI*4/3*half.x*half.y*half.z;
  return {shape:settings.shape,half,volume};
}
export function boundaryClearance(p,boundary){
  const h=boundary.half;
  if(boundary.shape==='box')return Math.min(h.x-Math.abs(p.x),h.y-Math.abs(p.y),h.z-Math.abs(p.z));
  if(boundary.shape==='cylinder')return Math.min(h.y-Math.abs(p.y),h.x-Math.hypot(p.x,p.z));
  // A conservative homothetic inset, proven by the ellipsoid's inscribed sphere.
  return (1-Math.hypot(p.x/h.x,p.y/h.y,p.z/h.z))*Math.min(h.x,h.y,h.z);
}
export function insideVolume(p,settingsOrBoundary,margin=0){const boundary=settingsOrBoundary.half?settingsOrBoundary:createBoundary(settingsOrBoundary);return boundaryClearance(p,boundary)>=margin-1e-8;}
export function sampleVolume(random,boundary){
  const h=boundary.half;
  if(boundary.shape==='box')return V((random()*2-1)*h.x,(random()*2-1)*h.y,(random()*2-1)*h.z);
  if(boundary.shape==='cylinder'){const a=random()*Math.PI*2,r=Math.sqrt(random())*h.x;return V(Math.cos(a)*r,(random()*2-1)*h.y,Math.sin(a)*r);}
  const y=random()*2-1,a=random()*Math.PI*2,r=Math.cbrt(random()),q=Math.sqrt(1-y*y);return V(Math.cos(a)*q*r*h.x,y*r*h.y,Math.sin(a)*q*r*h.z);
}
export class SphereHash{
  constructor(cell=7){this.cell=cell;this.buckets=new Map();this.items=[];}
  keys(p,r){const keys=[],c=this.cell;for(let x=Math.floor((p.x-r)/c);x<=Math.floor((p.x+r)/c);x++)for(let y=Math.floor((p.y-r)/c);y<=Math.floor((p.y+r)/c);y++)for(let z=Math.floor((p.z-r)/c);z<=Math.floor((p.z+r)/c);z++)keys.push(`${x},${y},${z}`);return keys;}
  insert(center,radius,meta={}){const item={center:{...center},radius,...meta,id:this.items.length};this.items.push(item);for(const key of this.keys(center,radius)){let bucket=this.buckets.get(key);if(!bucket)this.buckets.set(key,bucket=[]);bucket.push(item);}return item;}
  insertSegment(a,b,radius,meta={}){return this.insert(lerp(a,b,.5),distance(a,b)/2+radius,{...meta,a,b,capsuleRadius:radius});}
  neighbors(center,radius){const seen=new Set(),out=[];for(const key of this.keys(center,radius))for(const item of this.buckets.get(key)||[])if(!seen.has(item.id)){seen.add(item.id);out.push(item);}return out;}
  collides(center,radius,ignore=()=>false){return this.neighbors(center,radius).some(item=>!ignore(item)&&(item.a?pointSegmentDistance(center,item.a,item.b)<radius+item.capsuleRadius:distance(center,item.center)<radius+item.radius));}
  collidesSegment(a,b,radius,ignore=()=>false){return this.neighbors(lerp(a,b,.5),distance(a,b)/2+radius).some(item=>!ignore(item)&&(item.a?segmentDistance(a,b,item.a,item.b)<radius+item.capsuleRadius:pointSegmentDistance(item.center,a,b)<radius+item.radius));}
  clearance(center,limit=8){let result=limit;for(const item of this.neighbors(center,limit))result=Math.min(result,item.a?pointSegmentDistance(center,item.a,item.b)-item.capsuleRadius:distance(center,item.center)-item.radius);return result;}
}
export function generateVolume(options={},hooks={}){
  const settings=normalizeSettings(options),boundary=createBoundary(settings),openings=makeOpenings(settings),hash=new SphereHash(),stems=new SphereHash(),ornaments=[],branches=[],flowers=[],leaves=[],contains=(p,r=0)=>insideVolume(p,boundary,r)&&openingClearance(p,openings)>=r;
  const enabled=FAMILIES.filter(f=>settings.families[f]),tiers=Object.fromEntries(TIERS.map(t=>[t,{accepted:0,attempts:0,proxyCoverage:0,targetCoverage:enabled.length?settings.fill/100*SHARES[t]*settings.tiers[t].amount/100:0,allocatedCoverage:0,stop:'waiting'}]));let proxyVolume=0,unfilled=0;
  const domainRandom=randomSource(71931);let excluded=0;const domainSamples=openings.length?4096:0;for(let i=0;i<domainSamples;i++)if(openingClearance(sampleVolume(domainRandom,boundary),openings)<0)excluded++;
  const usableVolume=boundary.volume*(1-(domainSamples?excluded/domainSamples:0)),active=enabled.length&&settings.fill>0&&TIERS.some(t=>settings.tiers[t].amount>0);
  const stamp=b=>{for(let i=1;i<b.path.length;i++)stems.insertSegment(b.path[i-1],b.path[i],b.width+.18,{kind:'stem',owner:b.id,ornament:b.ornament,role:b.role});};
  if(active){branches.push(...buildFramework(settings,boundary,openings,contains));for(const b of branches)stamp(b);}
  const snapshot=stage=>({version:3,domain:'volume',stage,settings,boundary,openings,ornaments,branches,flowers,leaves,stats:{proxyCoverage:proxyVolume/usableVolume,targetCoverage:TIERS.reduce((sum,t)=>sum+tiers[t].targetCoverage,0),coverageDomain:'ornament reservations / estimated usable volume; stems excluded',usableVolume,domainSamples,excludedFraction:1-usableVolume/boundary.volume,frameworkBranches:branches.filter(b=>b.role==='framework').length,hashCells:hash.buckets.size+stems.buckets.size,proxyCount:hash.items.length,tiers:{...tiers},limits:LIMITS,attempts:TIERS.reduce((sum,t)=>sum+tiers[t].attempts,0)}});
  hooks.onStage?.(snapshot('framework'));
  for(const tier of TIERS){
    const config=settings.tiers[tier],random=randomSource(seedFor(settings.seed,SALTS[tier])),ownTarget=enabled.length?usableVolume*settings.fill/100*SHARES[tier]*config.amount/100:0,target=ownTarget+unfilled*config.amount/100,prior=tier==='large'?'framework':tier==='medium'?'large':'medium';
    let sources=branches.filter(b=>b.role==='framework'&&prior==='framework'||b.role==='attachment'&&b.tier===prior);if(!sources.length)sources=branches.filter(b=>b.role==='attachment'&&b.tier==='large');if(!sources.length)sources=branches.filter(b=>b.role==='framework');
    let attempts=0,accepted=0,volume=0;
    while(sources.length&&volume<target&&accepted<LIMITS.counts[tier]&&attempts<LIMITS.attempts[tier]){
      attempts++;const adapt=1-.18*Math.max(0,attempts/LIMITS.attempts[tier]-.5)*2,radius=RADII[tier]*(1+(random()*2-1)*.27*config.variation/100)*adapt;let candidate=null,score=-Infinity;
      for(let k=0;k<LIMITS.candidatesPerAttempt;k++){
        const p=sampleVolume(random,boundary),edge=Math.min(boundaryClearance(p,boundary),openingClearance(p,openings));if(edge<radius)continue;
        const clearance=hash.clearance(p,radius*2.2);if(clearance<radius+.13)continue;
        const merit=Math.min(clearance,edge);if(merit>score){candidate=p;score=merit;}
      }
      if(!candidate)continue;
      const family=chooseFamily(random,enabled,settings.theme,tier),v=config.variation/100,near=nearestSupport(candidate,sources);if(!near)continue;const pose=ornamentPose(settings,tier,family,candidate,near,random),axis=pose.axis;
      const ornament={id:ornaments.length,tier,family,theme:settings.theme,style:settings.style,position:candidate,radius,...pose,detail:config.detail,variation:v,seed:Math.floor(random()*4294967296)},local={branches:[],flowers:[],leaves:[]};expandMotif(ornament,local);
      const source=nearestSupport(local.branches[0].path[0],sources);if(!source||source.distance>settings.size*(tier==='large'?1.1:.8))continue;
      if(stems.collides(candidate,radius+.35,item=>item.owner===source.branch.id&&item.role!=='framework'))continue;
      const width=Math.max(local.branches[0].width,{large:.38,medium:.20,fine:.09}[tier]),path=attachmentPath(source,local.branches[0].path[0],axis,contains,openings,width);if(!path)continue;
      if(path.some((p,i)=>{if(!i)return false;const a=path[i-1],mid=lerp(a,p,.5);return hash.collidesSegment(a,p,width+.15,item=>item.owner===source.branch.ornament)||stems.collidesSegment(a,p,width+.16,item=>item.owner===source.branch.id&&distance(mid,source.point)<5||Math.min(distance(item.a||item.center,source.point),distance(item.b||item.center,source.point))<2.4&&distance(mid,source.point)<2.4);} ))continue;
      const connector={id:branches.length,parent:source.branch.id,ornament:ornament.id,tier,role:'attachment',depth:source.branch.depth+1,width,tipRatio:local.branches[0].width/width,path};branches.push(connector);stamp(connector);ornament.parentBranch=source.branch.id;ornament.attachmentBranch=connector.id;ornament.attachmentTangent=unit(V(path.at(-1).x-path.at(-2).x,path.at(-1).y-path.at(-2).y,path.at(-1).z-path.at(-2).z));
      const offset=branches.length;for(const b of local.branches){const parent=b.parent<0?connector.id:b.parent+offset;branches.push({...b,id:b.id+offset,parent,role:'detail',depth:branches[parent].depth+1});}for(const f of local.flowers)flowers.push({...f,id:flowers.length,branch:f.branch+offset});for(const l of local.leaves)leaves.push({...l,id:leaves.length,branch:l.branch+offset});
      ornaments.push(ornament);hash.insert(candidate,radius,{kind:'ornament',owner:ornament.id,tier});accepted++;volume+=4/3*Math.PI*radius**3;
    }
    proxyVolume+=volume;unfilled=Math.max(0,unfilled+ownTarget-volume);tiers[tier]={accepted,attempts,proxyCoverage:volume/usableVolume,targetCoverage:ownTarget/usableVolume,allocatedCoverage:target/usableVolume,stop:!target?'disabled':volume>=target?'target':accepted>=LIMITS.counts[tier]?'count limit':'attempt limit'};if(tier!=='fine')hooks.onStage?.(snapshot(tier));
  }
  return snapshot('complete');
}
export function spatialFromStudy(study){const hash=new SphereHash();for(const o of study.ornaments)hash.insert(o.position,o.radius,{kind:'ornament',owner:o.id,tier:o.tier});for(const b of study.branches)if(b.role!=='detail')for(let i=1;i<b.path.length;i++)hash.insertSegment(b.path[i-1],b.path[i],b.width+.18,{kind:'stem',owner:b.id});return hash;}
