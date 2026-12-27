import {createMarginEngine} from './motif-growth.js';
import {generationProgress} from '../src/generation-task.js';

self.onmessage=({data})=>{
  try{
    const engine=createMarginEngine(data.settings);let last=0,phases=0,stage='',sent=0;
    while(!engine.done){
      engine.advance();if(++phases>80000)throw new Error('Margin growth exceeded its phase budget');
      const now=performance.now();
      if(now-last>350||stage!==engine.stage){self.postMessage({type:'progress',...generationProgress(engine,phases,sent)});sent=engine.events.length;last=now;stage=engine.stage;}
    }
    self.postMessage({type:'complete',study:engine.serialize()});
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
