import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {NOUVEAU} from '../src/nouveau.js';
import {motifGeometry} from '../src/motifs.js';
import {createGenerationEngine} from '../src/generation-task.js';
import {QuickGenerator} from '../src/quick-generator.js';
import {nextRandomSeed} from '../src/variation.js';
const complete=e=>{let phases=0;while(!e.done){e.advance();assert.ok(++phases<100000);}return e;};

export function runRandomizationTests(){
  const results=[];
  for(const pattern of ['iris','ginkgo','rose','layered','vase','flowers','willow','spirals']){
    const settings={pattern,...NOUVEAU[pattern]?.preset,cell:.8,randomSeed:1234},a=complete(new GrowthEngine(settings));
    const b=complete(new GrowthEngine({...settings,randomSeed:5678}));
    assert.notEqual(JSON.stringify(a.events),JSON.stringify(b.events),`${pattern}: different seeds produce different geometry`);
    for(const e of [a,b])for(const event of e.events){
      assert.ok(event.parent<event.id);assert.ok(event.path.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&e.panel.contains(p,.05)),'varied paths stay in bounds');
      for(const motif of event.decorations)for(const part of motifGeometry(motif,pattern))assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&e.panel.contains(p,.05)),'varied motif silhouettes stay in bounds');
    }
    if(pattern==='iris'||pattern==='layered'){
      const snapshot=JSON.stringify(a.serialize()),restored=GrowthEngine.fromStudy(JSON.parse(snapshot));restored.reset();complete(restored);
      assert.equal(JSON.stringify(restored.serialize()),snapshot,'saved variations replay exactly');
    }
    results.push(`${pattern}: distinct bounded variations`);
  }
  const seeds=[{x:-15,y:-43,z:0},{x:18,y:-35,z:0}],e=createGenerationEngine({pattern:'layered',randomSeed:713,cell:.8},seeds);
  assert.equal(JSON.stringify(e.seeds),JSON.stringify(seeds),'manual seed points are preserved');seeds[0].x=0;assert.equal(e.seeds[0].x,-15,'generation input is detached');
  assert.ok(nextRandomSeed(1)>0);assert.notEqual(nextRandomSeed(1),1);
  return [...results,'saved seeds replay; manual seed points and user settings are retained'];
}

export function runQuickGeneratorTests(){
  const workers=[],timers=new Map();let timerId=0,time=0,finished=0,progress=0,errors=0;
  const createWorker=()=>{const worker={terminated:false,postMessage(data){this.input=data;},terminate(){this.terminated=true;}};workers.push(worker);return worker;};
  const generator=new QuickGenerator({createWorker,schedule:fn=>{timers.set(++timerId,fn);return timerId;},cancelSchedule:id=>timers.delete(id),now:()=>time+=5});
  const settings={pattern:'flowers',aspect:.65,randomSeed:12,cell:.8},request={settings,onProgress:()=>progress++,onComplete:()=>finished++,onError:()=>errors++};
  generator.start(request);const first=workers.at(-1);assert.equal(generator.active,true);
  first.onmessage({data:{type:'progress',stage:'flowers',events:3}});assert.equal(progress,1);
  generator.start(request);assert.equal(first.terminated,true);first.onmessage({data:{type:'complete',study:{}}});assert.equal(finished,0,'a superseded result is ignored');
  const second=workers.at(-1);second.onmessage({data:{type:'complete',study:{done:true}}});assert.equal(finished,1);assert.equal(second.terminated,true);assert.equal(generator.active,false);
  generator.start(request);const failed=workers.at(-1);failed.onmessage({data:{type:'error',message:'test failure'}});assert.equal(errors,1);assert.equal(failed.terminated,true);assert.equal(generator.active,false);
  let fallbackStudy;generator.start({...request,onComplete:study=>{fallbackStudy=study;}});const unavailable=workers.at(-1);unavailable.onerror({preventDefault(){}});
  assert.equal(unavailable.terminated,true);assert.equal(timers.size,1,'worker startup failure uses the cooperative fallback');
  let ticks=0;while(timers.size){assert.ok(++ticks<100000);const [id,fn]=timers.entries().next().value;timers.delete(id);fn();}
  assert.ok(fallbackStudy.done);assert.equal(fallbackStudy.settings.randomSeed,12);assert.equal(generator.active,false);
  generator.start(request);workers.at(-1).onerror({preventDefault(){}});assert.equal(timers.size,1);generator.cancel();assert.equal(timers.size,0,'cancel clears fallback scheduling');
  return ['worker progress, completion, cancellation, stale replies and errors','cooperative fallback generates the complete study and stops at idle'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('randomization.test.mjs'))console.log([...runRandomizationTests(),...runQuickGeneratorTests()].join('\n'));
