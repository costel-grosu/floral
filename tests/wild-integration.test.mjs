import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {ARRANGEMENTS,eligibleParent} from '../src/arrangements.js';
import {motifGeometry,studySVG,patternStyle} from '../src/motifs.js';
import {createPalette} from '../src/palette.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';
import {runGrowthWorkerTests} from './growth-worker.test.mjs';

const wildPatterns=Object.keys(ARRANGEMENTS).filter(pattern=>pattern.startsWith('wild-'));
const complete=engine=>{let phases=0;while(!engine.done){engine.advance();assert.ok(++phases<50000,'Wild growth finishes within a bounded number of phases');}return engine;};
const snapshot=engine=>JSON.stringify(engine.serialize());

export async function runWildIntegrationTests({patterns=wildPatterns,render=true,worker=true}={}){
  const reports=[],studies=[];
  for(const pattern of patterns){
    const settings={pattern,...ARRANGEMENTS[pattern].preset,randomSeed:23641,detail:2,variety:4};
    const engine=complete(new GrowthEngine(settings));studies.push(engine);
    assert.ok(engine.events.length>20);
    for(const event of engine.events){
      assert.ok(event.parent<event.id);
      if(event.visitor){assert.equal(event.path.length,0);assert.equal(eligibleParent(engine,{event:event.id}),false);assert.ok(!engine.events.some(e=>e.parent===event.id));}
      for(const motif of event.decorations)for(const part of motifGeometry(motif,pattern,3)){
        assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&engine.panel.contains(p,.08)),'Live dispatch preserves geometry and containment');
      }
    }
    const serialized=snapshot(engine),restored=GrowthEngine.fromStudy(JSON.parse(serialized));
    assert.equal(snapshot(restored),serialized,'Completed wild studies restore exactly');
    restored.reset();complete(restored);assert.equal(snapshot(restored),serialized,'Restart regenerates the same planned growth');
    const partial=new GrowthEngine(settings);for(let i=0;i<27;i++)partial.advance();
    const saved=captureStudy(partial,{presentation:{mode:'flat',surface:'plane',palette:createPalette(1508)},options:{},view:{position:[0,0,245],target:[0,0,0]},orbiting:false});
    const reopened=restoreStudy(saved);assert.equal(snapshot(complete(reopened.engine)),snapshot(complete(partial)),'Partial bookshelf growth resumes with its plan and host references');
    assert.ok(studySVG(engine,{motifDetail:3}).includes(patternStyle(pattern).background));
    reports.push({pattern,events:engine.events.length,visitors:engine.events.filter(e=>e.visitor).length});
  }
  if(render){
    const scene=await makeHeadlessScene();
    try{
      for(const engine of studies){
        const layout=snapshot(engine),view={mode:'flat',surface:'plane',depth:1,motifDetail:2};
        scene.update(engine,{},null,view);const objects=[...scene.art.children],geometries=objects.map(o=>o.geometry),materials=objects.map(o=>o.material);
        scene.update(engine,{},null,{...view,palette:createPalette(1508)});
        objects.forEach((object,i)=>{assert.equal(scene.art.children[i],object);assert.equal(object.geometry,geometries[i]);assert.equal(object.material,materials[i]);});
        for(const [surface,mode] of [['plane','relief'],['mobius','floating']]){
          scene.update(engine,{},null,{surface,mode,depth:1,repeats:2,motifDetail:2});
          assert.ok(scene.art.children.length>0&&scene.art.children.length<50,'Wild studies retain material batching');
          for(const mesh of scene.art.children){
            assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite)&&mesh.geometry.attributes.normal.array.every(Number.isFinite));
            assert.ok(Number.isFinite(mesh.geometry.boundingSphere?.radius));
          }
        }
        assert.equal(snapshot(engine),layout,'Depth, wrapping and palette changes retain the saved growth');
      }
    }finally{scene.dispose();}
  }
  if(worker)for(const pattern of patterns)await runGrowthWorkerTests({pattern,...ARRANGEMENTS[pattern].preset,randomSeed:24680});
  return {checks:[`Live registry, geometry dispatch and SVG use all ${patterns.length} selected wild presets`,'Completed/partial bookshelf studies replay and keep insect hosts','Palette changes reuse geometry; relief and Möbius meshes remain finite','Actual workers stream the same planned studies as direct growth'],studies:reports};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('wild-integration.test.mjs'))console.log(await runWildIntegrationTests());
