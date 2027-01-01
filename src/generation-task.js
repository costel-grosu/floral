import {GrowthEngine} from './engine.js';
import {ARRANGEMENTS,stageLimit} from './arrangements.js';

export function createGenerationEngine(settings,seeds){
  const engine=new GrowthEngine(settings);
  if(seeds?.length){
    const fallback=engine.seeds;
    if(settings.pattern!=='wheatfield')engine.seeds=[];
    for(const point of seeds)if(!point.automatic)engine.addSeed(point);
    if(!engine.seeds.length)engine.seeds=fallback;
  }
  return engine;
}
export function generationProgress(engine,phases,fromEvent=0){
  return {stage:engine.stage,stageIndex:engine.stageIndex,stageTotal:ARRANGEMENTS[engine.pattern].stages.length,stageLimit:stageLimit(engine),
    events:engine.events.length,phases,fromEvent,additions:structuredClone(engine.events.slice(fromEvent)),
    stageCounts:{...engine.stageCounts},tipWidths:engine.events.filter(event=>event.tipWidth!==undefined).map(event=>[event.id,event.tipWidth]),
    excluded:structuredClone(engine.excluded),rejections:engine.rejections,samplingCell:engine.cell,done:engine.done};
}
export function applyGenerationProgress(engine,progress){
  if(!Array.isArray(progress.additions))return false;
  if(progress.fromEvent!==engine.events.length)throw new Error('A growth update arrived out of sequence.');
  engine.events.push(...progress.additions);
  for(const [id,width] of progress.tipWidths)if(engine.events[id])engine.events[id].tipWidth=width;
  engine.stageIndex=progress.stageIndex;engine.stageCounts={...progress.stageCounts};engine.excluded=progress.excluded;
  engine.seeded=engine.events.filter(event=>event.seedIndex!==undefined).map(event=>event.seedIndex);
  engine.rejections=progress.rejections;engine.done=!!progress.done;engine.phase='measure';engine.target=null;engine.proposal=null;
  if(engine.cell!==progress.samplingCell)engine.setResolution(progress.samplingCell);
  return true;
}
export function applyGenerationStudy(engine,study){
  const stageCounts={};for(const event of study.events)stageCounts[event.stage]=(stageCounts[event.stage]||0)+1;
  applyGenerationProgress(engine,{fromEvent:engine.events.length,additions:study.events.slice(engine.events.length),
    tipWidths:study.events.filter(event=>event.tipWidth!==undefined).map(event=>[event.id,event.tipWidth]),stageCounts,
    stageIndex:ARRANGEMENTS[engine.pattern].stages.indexOf(study.stage),excluded:[],rejections:engine.rejections,samplingCell:study.samplingCell||engine.baseCell,done:study.done});
  engine.measure();
}
