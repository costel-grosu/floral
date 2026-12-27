import assert from 'node:assert/strict';
import {ParentIndex} from '../src/parent-index.js';
import {pointNeighborhood} from '../src/point-neighborhood.js';
import {createGenerationEngine,generationProgress,applyGenerationProgress,applyGenerationStudy} from '../src/generation-task.js';

export function runGrowthSearchTests(){
  let state=717;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const points=[];for(let i=0;i<1300;i++){const angle=random()*Math.PI*2;points.push({x:random()*240-120,y:random()*270-135,event:i%80,terminal:i%7===0,tangent:{x:Math.cos(angle),y:Math.sin(angle)}});}
  const allowed=Uint8Array.from({length:81},(_,i)=>i%5?1:0),index=new ParentIndex(points,8);
  const compare=target=>{
    const score=p=>{const d=Math.hypot(p.x-target.x,p.y-target.y)||1,alignment=((target.x-p.x)*p.tangent.x+(target.y-p.y)*p.tangent.y)/d;return d*(1+Math.max(0,-alignment)*1.5)*(p.terminal?.78:1);};
    const expected=points.map((point,order)=>({point,order,score:score(point)})).filter(e=>allowed[e.point.event+1]).sort((a,b)=>a.score-b.score||a.order-b.order).slice(0,18).map(e=>e.point);
    const actual=index.best(target,score,allowed);assert.equal(actual.length,expected.length);for(let i=0;i<actual.length;i++)assert.equal(actual[i],expected[i],'Indexed attachment ranking matches the complete stable scan');
  };
  for(let i=0;i<200;i++)compare({x:random()*400-200,y:random()*400-200});
  for(let i=0;i<24;i++)points.push({x:0,y:0,event:1,terminal:false,tangent:{x:0,y:1}});compare({x:0,y:0});
  allowed.fill(0);assert.equal(index.best({x:0,y:0},()=>0,allowed).length,0);
  for(const count of [0,12,300]){
    const subset=points.slice(0,count),near=pointNeighborhood(subset,6);
    for(let i=0;i<300;i++){const p={x:random()*260-130,y:random()*290-145},r=random()*50;
      assert.equal(near.within(p,r),subset.some(q=>(q.x-p.x)**2+(q.y-p.y)**2<r*r),'Spatial rejection lookup preserves the exact circular predicate');}
  }
  return ['Indexed attachment ranking matches brute force, including ties, append, negative cells and no eligible parents','Rejection neighborhoods match the exact full scan'];
}
export function runProgressiveGrowthTests(){
  const settings={pattern:'iris',aspect:.78,randomSeed:24680},source=createGenerationEngine(settings),visible=createGenerationEngine(settings);let phases=0,sent=0,firstEvent,cancelled;
  while(!source.done){
    source.advance();phases++;
    if(phases%83===0){
      const progress=generationProgress(source,phases,sent);applyGenerationProgress(visible,progress);sent=source.events.length;
      if(firstEvent)assert.equal(visible.events[0],firstEvent,'Earlier event identity survives incremental updates');else firstEvent=visible.events[0];
      if(!cancelled&&source.stage==='jewels'&&source.rejections>10){
        cancelled=createGenerationEngine(settings);applyGenerationProgress(cancelled,generationProgress(source,phases,0));
      }
    }
  }
  applyGenerationStudy(visible,source.serialize());assert.equal(JSON.stringify(visible.serialize()),JSON.stringify(source.serialize()));
  assert.ok(cancelled);while(!cancelled.done)cancelled.advance();assert.equal(JSON.stringify(cancelled.serialize()),JSON.stringify(source.serialize()),'A paused streamed study can resume to the identical drawing');
  return ['Progress appends detached events while preserving the scene cache','Progress/completion and paused continuation preserve the exact seeded drawing'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('growth-search.test.mjs'))console.log([...runGrowthSearchTests(),...runProgressiveGrowthTests()].join('\n'));
