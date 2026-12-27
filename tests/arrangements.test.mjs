import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {motifGeometry,studySVG} from '../src/motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry,stemMeshGeometry} from '../src/relief.js';
import * as THREE from '../vendor/three/build/three.module.js';

export function runArrangementTests() {
  const results=[],studies={};
  for(const pattern of ['flowers','layered','willow','vase'])for(const kind of ['arch','ellipse','rectangle']){
    const engine=new GrowthEngine({pattern,kind});
    for(let i=0;i<24&&!engine.done;i++)engine.step();
    assert.ok(engine.events.length>=12,`${pattern}/${kind} must produce meaningful growth`);
    for(const e of engine.events){
      assert.ok(e.parent<e.id);assert.ok(e.rule&&e.stage);
      assert.ok(e.path.every(p=>engine.panel.contains(p,e.width+.65)),`${pattern}/${kind}: path outside panel`);
      for(const d of e.decorations){
        const points=d.outline||Array.from({length:64},(_,i)=>({x:d.center.x+d.radius*Math.cos(i*Math.PI/32),y:d.center.y+d.radius*Math.sin(i*Math.PI/32)}));
        assert.ok(points.every(p=>engine.panel.contains(p,.4)),`${pattern}/${kind}: motif outside panel`);
        for(const shape of motifGeometry(d,pattern))assert.ok(shape.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&engine.panel.contains(p,.2)),`${pattern}/${kind}: invalid rendered motif`);
      }
    }
    if(kind==='arch')studies[pattern]=engine;
    results.push(`${pattern}/${kind}: ${engine.events.length} contained events`);
  }
  const flowers=studies.flowers;
  for(const e of flowers.events){
    assert.equal(e.flower.radius,3);
    if(e.seedIndex!==undefined)continue;
    const length=dist(e.origin,e.flower.center);assert.ok(length<=10+1e-8);
    for(const leaf of e.decorations.filter(d=>d.kind==='leaf')){
      assert.ok(length>8);assert.ok(dist(leaf.base,{x:(e.origin.x+e.flower.center.x)/2,y:(e.origin.y+e.flower.center.y)/2})<1e-8);
    }
  }
  assert.ok(studies.willow.events.some(e=>e.decorations.some(d=>d.side===1)));
  assert.ok(studies.willow.events.some(e=>e.decorations.some(d=>d.side===-1)));
  const layered=studies.layered;
  while(!layered.done&&layered.events.length<360)layered.step();
  assert.equal(layered.done,true);assert.deepEqual(Object.keys(layered.stageCounts),['vines','blossoms','leaves','accents']);
  let order=-1;for(const e of layered.events){const next=ARRANGEMENTS.layered.stages.indexOf(e.stage);assert.ok(next>=order);order=next;}
  results.push('layered: all four stages complete in order');
  const vase=studies.vase;assert.ok(vase.events.some(e=>e.stage==='hooks'));
  assert.equal(vase.stageCounts.anchors,vase.anchors.length,'all planned flowers must be placed');
  assert.equal(vase.stageCounts.connections,vase.anchors.length,'each planned flower has a connecting stem');
  for(const e of vase.events.filter(e=>e.stage==='anchors'))assert.ok(dist(e.flower.center,vase.anchors[e.anchorIndex])<1e-8);
  for(const e of vase.events.filter(e=>e.stage==='connections'))assert.ok(dist(e.path.at(-1),vase.anchors[e.anchorIndex])<1e-8);
  results.push('vase: flowers occupy planned sites and connections end at those sites');
  const snapshot=JSON.stringify(layered.serialize());
  const exampleMotifs=Object.values(studies).flatMap(e=>e.events.flatMap(v=>v.decorations));
  const representatives=Array.from(new Map(exampleMotifs.map(d=>[d.variant||d.kind,d])).values());
  for(const mode of ['flat','relief','floating']){
    const profile=reliefProfile(mode,1.3);
    for(const d of representatives)for(const part of motifGeometry(d,'layered').filter(s=>s.fill)){
      const partProfile=motifProfile(d,profile);
      const geometry=motifMeshGeometry(THREE,part.points,partProfile,motifSurface(d,partProfile,part.layer));
      assert.ok([...geometry.attributes.position.array].every(Number.isFinite));
      assert.ok([...geometry.attributes.normal.array].every(Number.isFinite));
      assert.ok(geometry.boundingBox.min.z>0,'relief stays above the panel');
      if(mode==='floating')assert.ok(geometry.boundingBox.min.z>3,'floating motif separated from panel');
      geometry.dispose();
    }
    const branch=layered.events.find(e=>e.path.length>1),tube=stemMeshGeometry(THREE,branch.path,branch.width,profile);
    assert.ok([...tube.attributes.position.array].every(Number.isFinite));tube.dispose();
  }
  assert.equal(JSON.stringify(layered.serialize()),snapshot,'rendering must not mutate layout');
  assert.ok(studySVG(layered).startsWith('<svg'));assert.equal(layered.serialize().settings.pattern,'layered');
  layered.reset();assert.equal(layered.stage,'vines');assert.equal(layered.events.length,0);assert.deepEqual(layered.stageCounts,{});
  results.push('flat / relief / floating: finite mesh geometry, positive height, unchanged layout');
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('arrangements.test.mjs'))console.log(runArrangementTests().join('\n'));
