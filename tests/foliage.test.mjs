import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {PLANT_LEAVES,plantLeaf,plantFoliage,finishLeaf} from '../src/foliage.js';
import {GrowthEngine,dist} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {motifGeometry} from '../src/motifs.js';
import {reliefProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';
const finite=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);

export function runFoliageGeometryTests(){
  const widths={};
  for(const model of Object.keys(PLANT_LEAVES)){
    const leaf=plantLeaf(model,{x:0,y:0,z:0},0,12,0,.2);
    const trial=plantLeaf(model,{x:0,y:0,z:0},0,12,0,.2,false);assert.equal(trial.venation.length,0);finishLeaf(trial);assert.equal(JSON.stringify(trial),JSON.stringify(leaf),'Finishing an accepted silhouette preserves the complete leaf exactly');
    const ys=leaf.outline.map(p=>p.y);widths[model]=Math.max(...ys)-Math.min(...ys);
    const before=JSON.stringify(leaf),parts=motifGeometry(leaf,'rose',3);
    assert.ok(parts.length>2,'Each family includes its own venation');
    for(const part of parts)assert.ok(part.points.every(p=>finite(p)&&dist(p,leaf.center)<=leaf.radius+1e-8),`${model} veins and silhouette fit their declared bounds`);
    for(const mode of ['flat','relief','floating']){
      const profile=reliefProfile(mode,2),mesh=motifMeshGeometry(THREE,leaf.outline,profile,motifSurface(leaf,profile));
      assert.ok(mesh.attributes.position.count>0&&mesh.attributes.position.array.every(Number.isFinite)&&mesh.attributes.normal.array.every(Number.isFinite),`${model} produces finite ${mode} geometry`);mesh.dispose();
    }
    assert.equal(JSON.stringify(leaf),before,'Rendering retains the saved morphology');
  }
  assert.ok(widths.iris<widths.tulip*.65&&widths.hydrangea>widths.tulip*1.3,'Sword, strap and broad ovate leaves have distinct proportions');
  assert.ok(widths.ginkgo>widths.hydrangea*1.4,'The ginkgo fan has a distinct broad silhouette');
  const rose=plantFoliage('rose',{x:3,y:-5,z:0},.8,14,.2);
  assert.equal(rose.leaves.length,5,'A compound rose leaf has two pairs plus its terminal leaflet');
  assert.ok(rose.leaves.every(leaf=>rose.path.some(p=>dist(p,leaf.base)<1e-8)),'Every leaflet joins the shared rachis');
  assert.ok(dist(rose.leaves.at(-1).base,rose.path.at(-1))<1e-8);
  return ['Foliage silhouettes and venation systems stay in bounds and build finite flat/raised meshes','Rose leaflets join a visible shared rachis; sword, strap, ovate and fan proportions are distinct'];
}

export function runFoliageAttachmentTests(patterns=['lily','iris','ginkgo','rose','photo-hydrangea','photo-meadow','photo-flemish']){
  const results=[];
  for(const pattern of patterns){
    const engine=new GrowthEngine({pattern,...ARRANGEMENTS[pattern].preset}),models=new Set();while(!engine.done)engine.advance();
    for(const event of engine.events)for(const leaf of event.decorations.filter(d=>d.plantModel)){
      models.add(leaf.plantModel);
      if(event.stage==='leaves'||event.stage==='foliage'){
        assert.equal(leaf.plantModel,event.plant,'A leaf family follows its supporting plant identity');
        const supportingPaths=[event.path,engine.events[event.parent]?.path||[]];
        assert.ok(supportingPaths.some(path=>path.some(p=>dist(p,leaf.base)<1e-8)),'Every blade or leaflet has a real stem attachment');
      }
    }
    const primary={lily:'lily',iris:'iris',ginkgo:'ginkgo',rose:'rose','photo-hydrangea':'hydrangea','photo-meadow':'buddleia','photo-flemish':'tulip'}[pattern];
    assert.ok(models.has(primary));if(pattern==='photo-flemish')for(const model of ['tulip','poppy','hydrangea'])assert.ok(models.has(model));
    assert.ok(!engine.events.flatMap(e=>e.decorations).some(d=>['fern','acanthus','broad','nouveau'].includes(d.variant)),'Matched foliage replaces the shared generic filler cycle');
    results.push(`${pattern}: attached, inherited foliage (${[...models].join(', ')})`);
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('foliage.test.mjs'))console.log([...runFoliageGeometryTests(),...runFoliageAttachmentTests()].join('\n'));
