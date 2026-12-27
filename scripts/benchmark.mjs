import {writeFile,mkdir} from 'node:fs/promises';
import {makeHeadlessScene} from './scene-harness.mjs';
import {GrowthEngine} from '../src/engine.js';
import {referenceStudy} from '../src/reference-study.js';
export async function runBenchmark(label='current') {
  const timings={},time=(name,fn)=>{const start=performance.now();const value=fn();timings[name]=Math.round((performance.now()-start)*10)/10;return value;};
  const engine=new GrowthEngine({pattern:'layered',aspect:.65,cell:.8});
  time('completeGrowthMs',()=>{while(!engine.done)engine.advance();});
  const scene=await makeHeadlessScene(),view={mode:'flat',depth:1,surface:'mobius',repeats:3};
  time('surfaceInitialMs',()=>scene.update(engine,{},null,view));
  time('heatmapEnableMs',()=>scene.update(engine,{heatmap:true},null,view));
  time('gradientToggleMs',()=>scene.update(engine,{heatmap:true,gradient:true},null,view));
  time('reliefInitialMs',()=>scene.update(engine,{},null,{...view,mode:'relief'}));
  const partial=GrowthEngine.fromStudy({...referenceStudy,events:referenceStudy.events.slice(0,60),stage:'leaves',done:false});
  scene.update(partial,{},null,view);partial.step();
  time('appendGrowthMs',()=>scene.update(partial,{},null,view));
  const details={label,timings,events:engine.events.length,note:'CPU construction timings in Node; no WebGL/GPU or browser frame-rate measurement.'};
  scene.dispose?.();if(!scene.dispose){scene.clear(scene.art);scene.clear(scene.base);scene.clear(scene.overlays);}
  await mkdir(new URL('../tmp/performance/',import.meta.url),{recursive:true});
  await writeFile(new URL(`../tmp/performance/${label}.json`,import.meta.url),JSON.stringify(details,null,2));return details;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('benchmark.mjs'))console.log(await runBenchmark());
