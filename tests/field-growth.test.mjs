import test from 'node:test';
import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {wheatfieldStudy} from '../src/wheatfield.js';
import {createGenerationEngine,generationProgress,applyGenerationProgress} from '../src/generation-task.js';

const preset={pattern:'wheatfield',...wheatfieldStudy.preset,cell:.8};
function finish(engine){
  for(let i=0;i<20000&&!engine.done;i++)engine.advance();
  assert.ok(engine.done);
  return engine;
}
const grow=(fieldSettings={},extra={})=>finish(new GrowthEngine({...preset,fieldSettings,...extra}));

test('both branching treatments grow distinct roots and species on the same panel',()=>{
  for(const randomSeed of [0,5,9,14])for(const branching of ['free','botanical']){
    const engine=grow({branching},{randomSeed});
    const heads=engine.events.filter(e=>e.flower);
    assert.deepEqual(engine.stageCounts,{framework:2,poppies:2,cornflowers:10});
    assert.equal(heads.length,12);
    const roots=heads.filter(e=>e.parent<0);
    assert.equal(new Set(roots.map(e=>e.seedIndex)).size,roots.length);
    assert.ok(roots.length<12);
    for(const [i,e] of heads.entries()){
      assert.equal(e.plant,i<2?'poppy':'cornflower');
      assert.ok(heads.slice(0,i).every(prev=>dist(prev.flower.center,e.flower.center)>prev.radius+e.radius));
      if(e.parent<0){
        assert.equal(dist(e.origin,engine.seeds[e.seedIndex]),0);
        assert.ok(heads.filter(child=>child.parent===e.id).length<=2);
      }else{
        const trunk=engine.events[e.parent];
        assert.equal(trunk.parent,-1);
        assert.equal(trunk.plant,'cornflower');
        assert.equal(e.plant,trunk.plant);
        const index=trunk.path.findIndex(p=>dist(p,e.origin)<1e-8);
        assert.ok(index>=trunk.path.length*(branching==='botanical'?.5:.27));
        assert.ok(index<trunk.path.length*.82);
      }
    }
  }
});

test('later species and detail controls leave the earlier stems alone',()=>{
  const flowers=grow();
  const few=grow({cornflowers:4},{variety:2,detail:1,filigreeStyle:'flowing'});
  assert.equal(few.stageCounts.cornflowers,4);
  assert.deepEqual(few.events,flowers.events.slice(0,few.events.length));
  const extra=grow({wheat:12,foliage:16});
  assert.deepEqual(extra.events.slice(0,flowers.events.length),flowers.events);
  assert.equal(extra.stageCounts.wheat,12);
  assert.ok(extra.stageCounts.foliage>0);
  for(const e of extra.events){
    if(e.stage==='wheat'){
      assert.equal(e.parent,-1);
      assert.ok(e.flower.outline.every(p=>extra.panel.contains(p)));
    }
    if(e.stage==='foliage')assert.equal(e.plant,extra.events[e.parent].plant);
  }
  assert.equal(new Set(extra.seeded).size,extra.seeded.length);
  assert.deepEqual(grow({poppies:0,cornflowers:0}).stageCounts,{framework:2});
});

test('area scaling is opt-in per species and keeps the flower scale',()=>{
  const e=new GrowthEngine({...preset,canvasSize:3,fieldSettings:{cornflowersByArea:true,wheat:12,wheatByArea:true}});
  assert.deepEqual(e.stageBudgets,{poppies:2,cornflowers:23,wheat:27,foliage:0});
  assert.equal(e.maxRadius,14);
});

test('the meadow and golden wheatfield grow around the same flowers',()=>{
  const {meadow,harvest}=wheatfieldStudy;
  const light=finish(new GrowthEngine({...preset,...meadow}));
  const full=finish(new GrowthEngine({...preset,...harvest}));
  const bare=grow({...harvest.fieldSettings,bare:true},{randomSeed:harvest.randomSeed});
  assert.deepEqual(bare.events,full.events.slice(0,bare.events.length));
  const foreground=light.events.filter(e=>e.stage!=='foliage');
  assert.deepEqual(foreground,full.events.slice(0,foreground.length));
  assert.ok(full.events.some(e=>e.flower?.distant));
  assert.equal(new Set(full.seeded).size,full.seeded.length);
  assert.ok(full.stageCounts.wheat>2*light.stageCounts.wheat);
});

test('partial save and worker replay preserve the next fork and the root choices',()=>{
  const settings={...preset,randomSeed:14,fieldSettings:{poppies:1,cornflowers:9,curve:65}};
  const start=new GrowthEngine(settings);
  while(!start.done&&(start.stageCounts.cornflowers||0)<3)start.step();
  const saved=GrowthEngine.fromStudy(JSON.parse(JSON.stringify(start.serialize())));
  const worker=createGenerationEngine(settings,start.seeds);
  applyGenerationProgress(worker,generationProgress(start,0));
  finish(start);
  assert.deepEqual(finish(worker).events,start.events);
  assert.deepEqual(finish(saved).events,JSON.parse(JSON.stringify(start.events)));
  assert.deepEqual(saved.fieldSettings,start.fieldSettings);
});
