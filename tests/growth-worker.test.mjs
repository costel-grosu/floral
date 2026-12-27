import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createGenerationEngine,applyGenerationProgress,applyGenerationStudy} from '../src/generation-task.js';

export async function runGrowthWorkerTests(settings={pattern:'iris',aspect:.78,randomSeed:24680}){
  const visible=createGenerationEngine(settings);
  const worker=new Worker(new URL('./growth-worker-adapter.mjs',import.meta.url),{type:'module'});
  let updates=0,additions=0,firstEvent,timer;
  try{
    const study=await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Growth worker did not finish in time.')),30000);
      worker.on('error',reject);
      worker.on('message',message=>{
        try{
          if(message.type==='error')throw new Error(message.message);
          if(message.type==='complete'){resolve(message.study);return;}
          assert.equal(message.type,'progress');updates++;
          additions+=message.additions.length;
          applyGenerationProgress(visible,message);
          if(firstEvent)assert.equal(visible.events[0],firstEvent);else firstEvent=visible.events[0];
          assert.equal(visible.events.length,message.events);
        }catch(error){reject(error);}
      });
      worker.postMessage({settings});
    });
    assert.ok(updates>2&&additions>0,'The actual worker streams committed growth before completion');
    applyGenerationStudy(visible,study);
    const direct=createGenerationEngine(settings);while(!direct.done)direct.advance();
    assert.equal(JSON.stringify(visible.serialize()),JSON.stringify(direct.serialize()),'Transferred progress and completion reproduce direct generation exactly');
    assert.ok(study.done);
  }finally{clearTimeout(timer);await worker.terminate();}
  return ['Actual worker streams ordered event deltas and completes with the identical seeded drawing'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('growth-worker.test.mjs'))console.log((await runGrowthWorkerTests()).join('\n'));
