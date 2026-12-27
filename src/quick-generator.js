import {createGenerationEngine,generationProgress} from './generation-task.js';

export class QuickGenerator {
  constructor({createWorker=()=>new Worker(new URL('./generation-worker.js',import.meta.url),{type:'module'}),createEngine=createGenerationEngine,schedule=callback=>globalThis.setTimeout(callback,0),cancelSchedule=id=>globalThis.clearTimeout(id),now=()=>performance.now()}={}){
    Object.assign(this,{createWorker,createEngine,schedule,cancelSchedule,now});this.job=null;
  }
  get active(){return this.job!==null;}
  cancel(){const job=this.job;this.job=null;if(job){job.worker?.terminate();if(job.timer!==null)this.cancelSchedule(job.timer);}}
  start({settings,seeds,onProgress=()=>{},onComplete,onError=()=>{}}){
    this.cancel();const job={worker:null,timer:null};this.job=job;
    const fail=error=>{if(this.job!==job)return;this.cancel();onError(error);};
    const complete=study=>{if(this.job!==job)return;this.cancel();onComplete(study);};
    const progress=value=>{if(this.job===job)onProgress(value);};
    const fallback=()=>{
      if(this.job!==job)return;job.worker?.terminate();job.worker=null;
      let engine,phases=0,last=-Infinity,stage='',sent=0,restarting=true;
      try{engine=this.createEngine(settings,seeds);}catch(error){fail(error);return;}
      const tick=()=>{
        job.timer=null;if(this.job!==job)return;
        try{
          const start=this.now();do{engine.advance();if(++phases>1000000)throw new Error('Generation did not finish. Try a smaller canvas.');}while(!engine.done&&this.now()-start<20);
          if(engine.done){complete(engine.serialize());return;}
          const time=this.now();if(time-last>350||stage!==engine.stage){progress({...generationProgress(engine,phases,sent),reset:restarting});restarting=false;sent=engine.events.length;last=time;stage=engine.stage;}
          if(this.job===job)job.timer=this.schedule(tick);
        }catch(error){fail(error);}
      };
      job.timer=this.schedule(tick);
    };
    try{
      const worker=job.worker=this.createWorker();
      worker.onmessage=({data})=>{
        if(this.job!==job||job.worker!==worker)return;
        if(data.type==='complete')complete(data.study);
        else if(data.type==='progress')progress(data);
        else if(data.type==='error')fail(new Error(data.message));
      };
      worker.onerror=event=>{event.preventDefault?.();if(this.job===job&&job.worker===worker)fallback();};
      worker.postMessage({settings,seeds});
    }catch{fallback();}
  }
}
