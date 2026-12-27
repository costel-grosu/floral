import {createGenerationEngine,generationProgress} from './generation-task.js';

self.onmessage=({data})=>{
  try{
    const engine=createGenerationEngine(data.settings,data.seeds);let last=0,phases=0,stage='',sent=0;
    while(!engine.done){
      engine.advance();if(++phases>1000000)throw new Error('Generation did not finish. Try a smaller canvas.');
      const now=performance.now();if(now-last>350||stage!==engine.stage){self.postMessage({type:'progress',...generationProgress(engine,phases,sent)});sent=engine.events.length;last=now;stage=engine.stage;}
    }
    self.postMessage({type:'complete',study:engine.serialize()});
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
