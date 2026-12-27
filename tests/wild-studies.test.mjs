import assert from 'node:assert/strict';
import {WILD_MOTIFS,WILD_STYLES,wildMotifGeometry,wildAttachment} from '../src/wild-motifs.js';
import {WILD_ARRANGEMENTS,buildWildStudy,wildStudySVG} from '../src/wild-arrangements.js';
import * as THREE from '../vendor/three/build/three.module.js';
import {motifProfile,reliefProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function layout(study){
  const tier={large:[],medium:[],small:[]};let previous=-1;
  for(const e of study.events){
    assert.ok(e.parent<e.id);const at=WILD_ARRANGEMENTS[study.pattern].stages.indexOf(e.stage);assert.ok(at>=previous);previous=at;
    if(e.visitor){assert.equal(e.path.length,0);assert.equal(e.host,e.parent);const host=study.events[e.host];assert.ok(host.decorations.some(m=>m.scaleTier==='large'));assert.ok(!host.visitor);assert.ok(!study.events.some(child=>child.parent===e.id),'Nothing grows from visiting insects');}
    else if(e.parent>=0)assert.ok(study.events[e.parent].path.some(p=>distance(p,e.path[0])<1e-8),'Branches and petioles join actual parent samples');
    for(const motif of e.decorations){
      tier[motif.scaleTier].push(motif.radius);assert.ok(motif.layered);
      if(!e.visitor)assert.ok(distance(wildAttachment(motif),e.path.at(-1))<1e-8,'Each motif is attached at its basal anchor');
      const shapes=wildMotifGeometry(motif,study.pattern,3);assert.ok(shapes.length>0);
      for(const shape of shapes)for(const p of shape.points){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(study.panel.contains(p,.10),'Every drawn part remains inside the boundary');assert.ok(distance(p,motif.center)<=motif.radius+1e-8,'Parts fit their declared collision disk');}
    }
  }
  assert.ok(tier.large.length>=3&&tier.medium.length>=5&&tier.small.length>=8,'All three scales remain populated');
  assert.ok(Math.max(...tier.small)<Math.min(...tier.medium)*.50,'Fine punctuation has a separate radius band');
  assert.ok(Math.max(...tier.medium)<Math.min(...tier.large)*.80,'Companion forms are smaller than focal forms');
  return Object.fromEntries(Object.entries(tier).map(([k,v])=>[k,v.length]));
}
export function runWildStudiesTests(){
  let triangles=0;
  for(const [variant,definition] of Object.entries(WILD_MOTIFS)){
    const motif={kind:definition.kind,variant,layered:true,center:{x:4,y:-3,z:0},radius:4.6,angle:.73};if(motif.kind==='leaf'){motif.base=wildAttachment(motif);motif.tip={x:motif.center.x+Math.cos(motif.angle)*4.3,y:motif.center.y+Math.sin(motif.angle)*4.3,z:0};}
    for(const detail of [1,2,3]){
      const parts=wildMotifGeometry(motif,definition.study,detail);assert.ok(parts.length>0,`${variant}: renderable geometry`);
      for(const part of parts){assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&distance(p,motif.center)<=motif.radius+1e-8),`${variant}: finite points within radius`);}
    }
    const parts=wildMotifGeometry(motif,definition.study,3);
    for(const mode of ['flat','relief','floating']){
      const profile=motifProfile(motif,reliefProfile(mode,1.2));
      for(const part of parts.filter(p=>p.fill)){
        const mesh=motifMeshGeometry(THREE,part.points,profile,motifSurface(motif,profile,part.layer));
        assert.ok(mesh.attributes.position.array.every(Number.isFinite)&&mesh.attributes.normal.array.every(Number.isFinite),`${variant}: finite ${mode} geometry`);triangles+=(mesh.index?.count||mesh.attributes.position.count)/3;mesh.dispose();
      }
    }
  }
  const results=[];
  for(const pattern of Object.keys(WILD_ARRANGEMENTS)){
    for(const kind of ['arch','ellipse','rectangle']){const study=buildWildStudy(pattern,{kind});results.push({pattern,kind,tiers:layout(study)});}
    const a=buildWildStudy(pattern,{randomSeed:105}),b=buildWildStudy(pattern,{randomSeed:105}),c=buildWildStudy(pattern,{randomSeed:441});assert.equal(JSON.stringify(a.serialize()),JSON.stringify(b.serialize()));assert.notEqual(JSON.stringify(a.serialize()),JSON.stringify(c.serialize()));
    const sparse=buildWildStudy(pattern,{detail:1}),dense=buildWildStudy(pattern,{detail:3}),large=buildWildStudy(pattern,{canvasSize:2});layout(large);
    assert.ok(dense.events.length>sparse.events.length,'Fill density adds repeated structure');assert.ok(large.events.flatMap(e=>e.decorations).filter(m=>m.scaleTier==='large').length>a.events.flatMap(e=>e.decorations).filter(m=>m.scaleTier==='large').length,'A larger canvas adds focal forms instead of scaling them');
    const restricted=buildWildStudy(pattern,{variety:2}),definition=WILD_ARRANGEMENTS[pattern],allowed=[...definition.families.slice(0,2),definition.foliage,...(definition.foliageVariants||[]),definition.jewel,...(definition.jewelVariants||[])];assert.ok(restricted.events.flatMap(e=>e.decorations).every(m=>allowed.includes(m.variant)),'Family count limits the composition vocabulary');
    assert.ok(wildStudySVG(a).includes(WILD_STYLES[pattern].background));
  }
  return {checks:[`${Object.keys(WILD_MOTIFS).length} bounded original motifs build finite flat/raised meshes`,`${Object.keys(WILD_ARRANGEMENTS).length} coordinated palettes and attached staged botanical plans in all boundaries`,'Visitors associate with large hosts and never carry stems or child foliage','Seed replay, density, family count and enlarged canvas preserve three scales'],triangles:Math.round(triangles),studies:results};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('wild-studies.test.mjs'))console.log(runWildStudiesTests());
