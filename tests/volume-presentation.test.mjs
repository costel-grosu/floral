import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {generateVolume} from '../volume/engine.js';
import {demandLoop} from '../volume/scheduler.js';

export async function runVolumePresentationTests(){
  const root=new URL('../',import.meta.url),scratch=new URL('tmp/volume-presentation/',root);
  await mkdir(scratch,{recursive:true});
  const html=await readFile(new URL('volume/index.html',root),'utf8'),nodes=new Map();
  for(const match of html.matchAll(/id="([^"]+)"/g))nodes.set(match[1],{value:'',checked:false,disabled:false,hidden:false,textContent:'',setAttribute(name,value){this[name]=value;}});
  for(const [id,value] of Object.entries({theme:'hydrangea',shape:'ellipsoid',style:'botanical',orientation:'radial',space:'central',opening:'18',size:'36',fill:'38',seed:'23641',palette:'dusk','slice-height':'0'}))nodes.get(id).value=value;
  for(const tier of ['large','medium','fine'])for(const [setting,value] of Object.entries({amount:100,detail:tier==='fine'?1:2,variation:50}))nodes.get(`${tier}-${setting}`).value=String(value);
  for(const family of ['rosette','daisy','bells','fern','spray'])nodes.get(`family-${family}`).checked=true;
  let download,latest,constructionFailure=false,postFailure=false;const workers=[],listeners=new Map(),urls=[],timers=[];
  const document={getElementById:id=>{assert.ok(nodes.has(id),`Missing control: ${id}`);return nodes.get(id);},createElement:()=>download={click(){this.clicked=true;}}};
  const window={addEventListener:(name,fn)=>listeners.set(name,fn)};
  class ViewerStub{
    constructor(){latest=this;this.updates=0;this.disposals=0;this.resizes=0;this.invalidations=0;this.loop={invalidate:()=>this.invalidations++};}
    setStudy(study,palette,fit,meshes){Object.assign(this,{study,palette,lastFit:fit,meshes});this.updates++;}
    updateDiagnostics(flags){this.flags={...flags};}fit(){this.fitted=true;}
    resize(){this.resizes++;}dispose(){this.disposals++;}
    cameraState(){return {position:[1,2,3],target:[0,0,0]};}
  }
  class WorkerStub{
    constructor(url,options){if(constructionFailure)throw new Error('Worker unavailable');this.url=url;this.options=options;this.terminated=false;workers.push(this);}
    postMessage(settings){if(postFailure)throw new Error('Worker could not receive data');this.settings=structuredClone(settings);}
    terminate(){this.terminated=true;}
    finish(study=generateVolume(this.settings)){this.meshes={palette:this.settings.palette,batches:[]};this.onmessage({data:{type:'complete',study,meshes:this.meshes}});return study;}
    stage(study){this.meshes={palette:this.settings.palette,batches:[]};this.onmessage({data:{type:'stage',stage:study.stage,progress:study.stage==='framework'?.2:.45,study,meshes:this.meshes}});}
  }
  class TestURL extends URL{static createObjectURL(blob){urls.push(blob);return 'blob:volume-test';}static revokeObjectURL(url){urls.push(url);}}
  const source=await readFile(new URL('volume/main.js',root),'utf8');
  const imports=[...source.matchAll(/^import .*;\r?$/gm)].map(match=>match[0]).filter(line=>!line.includes('VolumeViewer'))
    .map(line=>line.replace(/from ['"](\.\/[^'"]+)['"]/g,(_,path)=>`from '${new URL(path,new URL('volume/',root)).href}'`)).join('\n');
  const main=source.replace(/^import .*;\r?\n/gm,'');
  await writeFile(new URL('controller.mjs',scratch),`${imports}\nexport function initialize(document,window,VolumeViewer,Worker,Blob,URL,setTimeout,Math){${main}\n}`);
  const {initialize}=await import(new URL('controller.mjs',scratch).href);
  initialize(document,window,ViewerStub,WorkerStub,Blob,TestURL,fn=>timers.push(fn),Object.assign(Object.create(Math),{random:()=>.375}));
  const click=id=>nodes.get(id).onclick();

  assert.equal(workers.length,1);assert.equal(window.floralVolume.state.generating,true);assert.equal(nodes.get('generate').disabled,true);
  assert.equal(workers[0].options.type,'module');assert.ok(workers[0].url.href.endsWith('/generation-worker.js'));
  const stages=[],finished=generateVolume(workers[0].settings,{onStage:study=>stages.push(structuredClone(study))});workers[0].stage(stages[0]);assert.equal(latest.lastFit,true);assert.equal(nodes.get('generate').disabled,true);assert.equal(workers[0].terminated,false);assert.equal(window.floralVolume.state.stage,'framework');assert.equal(nodes.get('growth-progress').value,.2);workers[0].stage(stages[1]);
  const original=workers[0].finish(finished);assert.ok(workers[0].terminated);assert.equal(latest.updates,3);assert.equal(latest.lastFit,false,'Later growth stages retain the initial fitted camera');
  assert.equal(latest.meshes,workers[0].meshes,'The viewer receives the worker-built mesh buffers');
  assert.equal(window.floralVolume.state.generating,false);assert.equal(nodes.get('export').disabled,false);
  assert.equal(original.settings.shape,'ellipsoid');assert.equal(original.settings.fill,26);assert.equal(original.settings.theme,'hydrangea');assert.equal(original.settings.space,'central');assert.equal(original.settings.opening,22);
  assert.equal(original.settings.tiers.fine.detail,1);assert.equal(original.settings.tiers.fine.amount,45);assert.equal(original.settings.families.fern,false);assert.equal(original.settings.orientation,'radial');
  const settings=JSON.stringify(workers[0].settings);click('randomize');assert.notEqual(workers.at(-1).settings.seed,original.settings.seed);
  assert.equal(JSON.stringify({...workers.at(-1).settings,seed:original.settings.seed}),settings,'Randomize preserves the chosen growth settings');
  assert.equal(latest.study,original,'The current image remains visible until completion');
  const canceled=workers.at(-1);click('cancel');assert.ok(canceled.terminated);canceled.stage(stages[0]);canceled.finish();assert.equal(latest.study,original,'A canceled worker cannot replace the image with a partial or final reply');
  nodes.get('fine-amount').value='65';nodes.get('medium-detail').value='3';nodes.get('large-variation').value='20';nodes.get('family-bells').checked=false;nodes.get('style').value='nouveau';nodes.get('orientation').value='twofold';
  click('generate');const next=workers.at(-1).finish();assert.equal(latest.study,next);assert.equal(latest.lastFit,false,'Regeneration preserves the camera');
  assert.equal(next.settings.tiers.fine.amount,65);assert.equal(next.settings.tiers.medium.detail,3);assert.equal(next.settings.tiers.large.variation,20);assert.equal(next.settings.families.bells,false);assert.equal(next.settings.style,'nouveau');assert.equal(next.settings.orientation,'twofold');
  nodes.get('palette').value='hydrangea';nodes.get('palette').onchange();assert.equal(latest.study,next);assert.equal(latest.palette,'hydrangea');
  nodes.get('slice').checked=true;nodes.get('slice').onchange();assert.equal(nodes.get('slice-height').disabled,false);
  nodes.get('slice-height').value='52';nodes.get('slice-height').onchange();assert.equal(latest.flags.height,52);assert.equal(latest.flags.slice,true);
  click('fit');assert.equal(latest.fitted,true);click('export');assert.equal(download.clicked,true);
  const exported=JSON.parse(await urls[0].text());assert.equal(JSON.stringify(exported.settings),JSON.stringify(next.settings));assert.equal(exported.presentation.palette,'hydrangea');
  assert.equal(JSON.stringify(exported.presentation.camera),JSON.stringify(latest.cameraState()));timers.shift()();assert.equal(urls.at(-1),'blob:volume-test');
  nodes.get('theme').value='flemish';nodes.get('theme').onchange();assert.equal(workers.at(-1).settings.theme,'flemish');assert.equal(workers.at(-1).settings.palette,'photo-flemish');assert.equal(workers.at(-1).settings.style,'nouveau');assert.equal(workers.at(-1).settings.orientation,'radial');assert.equal(workers.at(-1).settings.fill,26);workers.at(-1).finish();
  nodes.get('space').value='none';nodes.get('space').onchange();assert.equal(nodes.get('opening').disabled,true);nodes.get('framework').checked=true;nodes.get('framework').onchange();assert.equal(latest.flags.framework,true);

  constructionFailure=true;click('generate');assert.equal(window.floralVolume.state.generating,false);assert.ok(nodes.get('status').textContent.includes('Worker unavailable'));assert.equal(nodes.get('generate').disabled,false);
  constructionFailure=false;postFailure=true;click('generate');assert.ok(workers.at(-1).terminated);assert.equal(window.floralVolume.state.generating,false);postFailure=false;
  click('generate');workers.at(-1).onerror({message:'Worker failed'});assert.equal(window.floralVolume.state.generating,false);assert.ok(nodes.get('status').textContent.includes('Worker failed'));
  click('generate');listeners.get('pagehide')({persisted:true});assert.ok(workers.at(-1).terminated);assert.equal(latest.disposals,0,'The bfcache entry retains its viewer');
  listeners.get('pageshow')({persisted:true});assert.equal(latest.resizes,1);assert.equal(latest.invalidations,1);
  click('generate');workers.at(-1).finish();listeners.get('pagehide')({persisted:false});assert.equal(latest.disposals,1);

  const descriptors=['requestAnimationFrame','cancelAnimationFrame'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]);
  let frame,canceledFrame=false,loop;
  try{
    Object.defineProperty(globalThis,'requestAnimationFrame',{configurable:true,value:function(callback){assert.equal(this,globalThis,'Native frame requests retain their Window receiver');frame=callback;return 7;}});
    Object.defineProperty(globalThis,'cancelAnimationFrame',{configurable:true,value:function(id){assert.equal(this,globalThis);assert.equal(id,7);canceledFrame=true;}});
    loop=demandLoop({render(){}});loop.invalidate();assert.equal(typeof frame,'function');loop.dispose();assert.equal(canceledFrame,true);
  }finally{loop?.dispose();for(const [name,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}}
  return ['Volume controller: cohesive themes, per-tier/opening controls, progressive framework/detail stages, cancel/stale replies, settings retention, diagnostics and JSON export','Worker startup/runtime failures, bfcache return and disposal','Native frame callbacks retain their Window receiver'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('volume-presentation.test.mjs'))console.log((await runVolumePresentationTests()).join('\n'));
