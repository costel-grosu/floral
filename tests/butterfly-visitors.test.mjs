import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {GrowthEngine,dist} from '../src/engine.js';
import {eligibleParent} from '../src/arrangements.js';
import {PHOTO_ARRANGEMENTS,photoLeafModel} from '../src/photo-arrangements.js';
import {nouveauCompanion} from '../src/nouveau.js';
import {proposeButterflyVisitor,isButterflyVariant} from '../src/butterfly-visitors.js';
import {textureParentEligible} from '../src/filigree.js';
import {motifGeometry} from '../src/motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';
import {createGenerationEngine,generationProgress,applyGenerationProgress} from '../src/generation-task.js';

const patterns=['photo-meadow','botanical-meadow','photo-hydrangea','botanical-hydrangea'];
const complete=e=>{let n=0;while(!e.done){e.advance();assert.ok(++n<50000,'Visitor growth remains bounded');}return e;};
const snapshot=e=>JSON.stringify(e.serialize());
function audit(engine,{required=false}={}){
  const visitors=engine.events.filter(e=>isButterflyVariant(e.flower?.variant)),ids=new Set(visitors.map(e=>e.id));
  if(required)assert.ok(visitors.length>0,`${engine.pattern}: the default study provides hosted visitors`);
  assert.ok(visitors.length<=3);assert.equal(new Set(visitors.map(e=>e.visitor.hostId)).size,visitors.length,'Only one butterfly visits a host');
  assert.ok(!engine.ornamentPlan.some(p=>isButterflyVariant(p.variant)),'There is no planned butterfly blossom or dedicated perch stem');
  for(const event of engine.events)assert.ok(!ids.has(event.parent),'Butterflies never become parents for plant growth');
  for(const visitor of visitors){
    assert.ok(visitor.visitor);assert.equal(visitor.path.length,0);assert.equal(visitor.width,0);assert.equal(visitor.plant,undefined);
    assert.equal(visitor.parent,visitor.visitor.hostId);assert.ok(visitor.parent>=0&&visitor.parent<visitor.id);
    const host=engine.events[visitor.parent],flower=visitor.flower,anchor=visitor.visitor.anchor;
    assert.equal(host.flower.scaleTier,'large');assert.ok(/^(buddleia-spike|hydrangea-head)(-botanical)?$/.test(host.flower.variant));assert.ok(!host.visitor);
    const surface=motifGeometry(host.flower,engine.pattern,1).filter(p=>p.fill).flatMap(p=>p.points);
    assert.ok(surface.some(p=>dist(p,anchor)<1e-8),'The visitor anchor is on the actual inflorescence silhouette');
    const head={x:flower.center.x+Math.cos(flower.angle)*flower.radius*.31,y:flower.center.y+Math.sin(flower.angle)*flower.radius*.31};
    assert.ok(dist(head,anchor)<flower.radius*.55,'Its head is perched on or hovers close to the host');
    const d=dist(flower.center,anchor),facing=((anchor.x-flower.center.x)*Math.cos(flower.angle)+(anchor.y-flower.center.y)*Math.sin(flower.angle))/d;
    assert.ok(facing>.99,'The butterfly faces its food source');assert.equal(flower.scaleTier,'medium');assert.ok(flower.layerOffset>=8);
    assert.equal(eligibleParent(engine,{event:visitor.id}),false);assert.equal(textureParentEligible(engine,{event:visitor.id}),false);
    assert.ok(motifGeometry(flower,engine.pattern,3).every(part=>part.points.every(p=>engine.panel.contains(p,.1))),'Wings, tails and antennae stay within the boundary');
  }
  return visitors;
}
function depthSeparation(host,visitor,pattern){
  for(const [mode,height] of [['flat',1],['relief',.4],['relief',2],['floating',1]]){
    const bounds=[];
    for(const motif of [host.flower,visitor.flower]){
      const profile=motifProfile(motif,reliefProfile(mode,height));let min=Infinity,max=-Infinity;
      for(const part of motifGeometry(motif,pattern,2).filter(p=>p.fill)){
        const geometry=motifMeshGeometry(THREE,part.points,profile,motifSurface(motif,profile,part.layer));
        assert.ok(geometry.attributes.position.array.every(Number.isFinite)&&geometry.attributes.normal.array.every(Number.isFinite));
        min=Math.min(min,geometry.boundingBox.min.z);max=Math.max(max,geometry.boundingBox.max.z);geometry.dispose();
      }
      bounds.push({min,max});
    }
    assert.ok(bounds[1].min>bounds[0].max+.01,`${pattern}/${mode}: visitors remain above all host petal layers`);
  }
}
export async function runButterflyVisitorTests({stress=true}={}){
  const results=[];
  for(const pattern of patterns){
    const settings={pattern,...PHOTO_ARRANGEMENTS[pattern].preset,cell:.8},engine=complete(new GrowthEngine(settings)),visitors=audit(engine,{required:true}),saved=snapshot(engine);
    assert.ok(visitors.length<=2,'Normal panels retain a restrained number of visitors');depthSeparation(engine.events[visitors[0].parent],visitors[0],pattern);
    const loaded=restoreStudy(captureStudy(engine,{presentation:{mode:'floating'},options:{}})).engine;assert.equal(snapshot(loaded),saved);audit(loaded);
    loaded.reset();complete(loaded);assert.equal(snapshot(loaded),saved,'Restart repeats the same host choices, poses and plant arrangement');
    results.push({pattern,visitors:visitors.length,hosts:visitors.map(v=>v.parent),events:engine.events.length});
    if(stress){
      for(const variety of [2,3])assert.equal(audit(complete(new GrowthEngine({...settings,variety}))).length,0,'Disabled butterfly family creates no visitors or insect stems');
      for(const kind of ['ellipse','rectangle'])audit(complete(new GrowthEngine({...settings,kind,randomSeed:105})),{required:false});
    }
  }
  const empty=new GrowthEngine({pattern:'photo-meadow',cell:.8});assert.equal(proposeButterflyVisitor(empty,'swallowtail',4.8),null,'No committed large host means no butterfly');
  const legacy=new GrowthEngine({pattern:'photo-meadow',cell:.8});legacy.events.push({id:0,parent:-1,stage:'companions',path:[{x:0,y:0},{x:1,y:1}],flower:{variant:'swallowtail'},plant:'buddleia'});
  assert.equal(eligibleParent(legacy,{event:0}),false);assert.equal(textureParentEligible(legacy,{event:0}),false);assert.equal(photoLeafModel(legacy,{event:0}),null);assert.equal(nouveauCompanion(legacy,{x:10,y:10},{event:0,x:1,y:1},1),null,'Legacy butterfly blooms cannot spawn plant growth either');
  const blocked=new GrowthEngine({pattern:'photo-meadow',cell:.8});while(blocked.stage!=='companions')blocked.advance();blocked.panel.contains=()=>false;assert.equal(proposeButterflyVisitor(blocked,'swallowtail',4.8),null,'A host without room does not create an unhosted fallback');
  const settings={pattern:'botanical-meadow',...PHOTO_ARRANGEMENTS['botanical-meadow'].preset,randomSeed:579,cell:.8},growing=createGenerationEngine(settings);let phases=0;
  while(!growing.events.some(e=>e.visitor)){growing.advance();assert.ok(++phases<15000&&!growing.done);}
  const restored=restoreStudy(captureStudy(growing,{presentation:{mode:'flat'},options:{}})).engine;
  for(let i=0;i<100;i++){growing.advance();restored.advance();}assert.equal(snapshot(growing),snapshot(restored),'A partial save continues with the same remaining visitors');
  complete(growing);const visible=createGenerationEngine(settings);applyGenerationProgress(visible,generationProgress(growing,100,0));
  assert.equal(JSON.stringify(visible.events),JSON.stringify(growing.events),'Progress transfer retains host references and visitor layers');audit(growing);
  if(stress){
    audit(complete(new GrowthEngine({...settings,maxRadius:20,detail:3,canvasSize:1.5})),{required:false});
    const airy=complete(new GrowthEngine({...settings,maxRadius:7,detail:1}));assert.ok(audit(airy).length<=1,'Airy studies keep a single visitor at most');
  }
  return {checks:['Only committed large inflorescences host butterflies; every visitor has a true silhouette anchor and inward posture','Visitors have no stalks, plant identity or plant descendants; family selection and spacing remain meaningful','Actual flat/raised mesh layers keep overlapping visitors above flowers','Bounds, omission, seeded poses, completed/partial saves, restart and progressive transfer remain valid'],studies:results};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('butterfly-visitors.test.mjs'))console.log(await runButterflyVisitorTests());
