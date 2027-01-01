import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {studySVG,patternStyle} from '../src/motifs.js';
import {createPalette,paletteSwatches} from '../src/palette.js';
import {paintPalette,paintedPatterns} from '../src/paint-palettes.js';
import {colorControls} from '../src/color-controls.js';
import {lilyPalettes,cornflowerBlues,withCornflowerBlue} from '../src/lily-motifs.js';
import * as THREE from '../vendor/three/build/three.module.js';
import {checkFlowerDepthPrecision} from './flower-depth.test.mjs';
import {referenceStudy} from '../src/reference-study.js';
import {wrapPoint,surfaceFrame,chartUV} from '../src/surfaces.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';
import {nextRandomSeed} from '../src/variation.js';
import {createGenerationEngine,generationProgress,applyGenerationProgress,applyGenerationStudy} from '../src/generation-task.js';

function checkBrowserFrameBinding(StudyScene) {
  const names=['requestAnimationFrame','cancelAnimationFrame'],saved=names.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
  const frames=new Map();let frameId=0,renders=0,cancels=0;
  const scene=Object.create(StudyScene.prototype),controls=new THREE.EventDispatcher();controls.update=()=>{};
  Object.assign(scene,{controls,renderer:{render(){renders++;}},scene:new THREE.Scene(),art:new THREE.Group(),base:new THREE.Group(),overlays:new THREE.Group(),materials:{}});
  try{
    // Native browser functions reject a scene object as their receiver. Arrow
    // stubs in the injected-scheduler tests cannot expose this startup failure.
    Object.defineProperty(globalThis,'requestAnimationFrame',{configurable:true,value:function(callback){
      assert.equal(this,globalThis,'requestAnimationFrame must receive the browser global');
      frames.set(++frameId,callback);return frameId;
    }});
    Object.defineProperty(globalThis,'cancelAnimationFrame',{configurable:true,value:function(id){
      assert.equal(this,globalThis,'cancelAnimationFrame must receive the browser global');
      cancels++;frames.delete(id);
    }});
    scene.connectRendering();scene.requestRender();assert.equal(frames.size,1,'startup requests coalesce');
    const [id,callback]=frames.entries().next().value;frames.delete(id);callback(0);
    assert.equal(renders,1);assert.equal(frames.size,0,'startup returns to idle');
    scene.requestRender();scene.dispose();assert.equal(cancels,1);assert.equal(frames.size,0,'disposal cancels the pending native frame');
    scene.requestRender();assert.equal(frames.size,0);
  }finally{
    scene.dispose();for(let i=0;i<names.length;i++){if(saved[i])Object.defineProperty(globalThis,names[i],saved[i]);else delete globalThis[names[i]];}
  }
}

export async function runPresentationTests() {
  const root=new URL('../',import.meta.url),file=p=>new URL(p,root).href;
  const scratch=new URL('tmp/test-rendering/',root);await mkdir(scratch,{recursive:true});
  const controls=(await readFile(new URL('vendor/three/examples/jsm/controls/OrbitControls.js',root),'utf8')).replace(/from 'three'/g,`from '${file('vendor/three/build/three.module.js')}'`);
  await writeFile(new URL('OrbitControls.mjs',scratch),controls);
  const source=(await readFile(new URL('src/scene.js',root),'utf8'))
    .replace("from 'three'",`from '${file('vendor/three/build/three.module.js')}'`)
    .replace("from 'three/addons/controls/OrbitControls.js'",`from '${new URL('OrbitControls.mjs',scratch).href}'`)
    .replace(/from '\.\/(.*?)'/g,(_,p)=>`from '${file('src/'+p)}'`);
  await writeFile(new URL('scene.mjs',scratch),source);
  const {StudyScene,CAMERA_NEAR,CAMERA_FAR}=await import(new URL('scene.mjs',scratch).href);
  const {OrbitControls}=await import(new URL('OrbitControls.mjs',scratch).href);
  checkBrowserFrameBinding(StudyScene);
  checkFlowerDepthPrecision(CAMERA_NEAR,CAMERA_FAR);
  // Exercise the real scene builder without creating a window or WebGL context.
  const scene=Object.create(StudyScene.prototype);
  const camera=new THREE.PerspectiveCamera(36,1,CAMERA_NEAR,CAMERA_FAR);camera.position.set(0,0,245);
  const orbit=new OrbitControls(camera);orbit.enableDamping=true;
  const frames=new Map();let frameId=0,renders=0;
  const requestFrame=fn=>{frames.set(++frameId,fn);return frameId;};
  const settle=()=>{let n=0;while(frames.size){assert.ok(n++<300,'camera damping must stop requesting frames');const [id,fn]=frames.entries().next().value;frames.delete(id);fn(n*16);}return n;};
  Object.assign(scene,{renderer:{shadowMap:{},render(){renders++;},setSize(){}},camera,controls:orbit,container:{clientWidth:800,clientHeight:600},scene:new THREE.Scene(),art:new THREE.Group(),base:new THREE.Group(),overlays:new THREE.Group(),materials:{seed:new THREE.MeshBasicMaterial()},ray:new THREE.Raycaster(),plane:new THREE.Plane(new THREE.Vector3(0,0,1),0)});
  scene.scene.add(scene.art,scene.base,scene.overlays);
  scene.connectRendering(requestFrame);assert.equal(settle(),1);assert.equal(frames.size,0,'idle startup has no frame loop');
  const engine=new GrowthEngine({pattern:'layered'});for(let i=0;i<18;i++)engine.step();
  const options={debug:true,proxies:true,heatmap:true,gradient:true,contours:true,tree:true};
  for(const mode of ['flat','relief','floating','flat']){
    scene.update(engine,options,0,{mode,depth:1.2});assert.ok(scene.art.children.length>0);assert.ok(scene.fieldMesh);
    assert.equal(scene.renderer.shadowMap.enabled,mode!=='flat');
    if(mode!=='flat')assert.ok(scene.art.children.some(o=>o.castShadow));
    const outlines=scene.art.children.filter(o=>o.renderOrder===1);
    assert.ok(outlines.length>0);assert.ok(outlines.every(o=>o.material.depthTest&&!o.material.depthWrite&&o.material.polygonOffset));
    const first=scene.art.children[0];scene.update(engine,options,1,{mode,depth:1.2});assert.equal(first,scene.art.children[0],'diagnostic changes reuse artwork');
  }
  assert.equal(frames.size,1,'scene changes coalesce into one pending redraw');
  assert.equal(settle(),1);assert.equal(renders,2);
  // Use the vendored controls' real inertia rather than a stubbed change event.
  orbit._rotateLeft(.25);orbit.update();assert.equal(frames.size,1);
  assert.ok(settle()>1,'orbit inertia continues rendering until it settles');
  const target=orbit.target.clone();orbit._panOffset.set(3,-2,0);orbit.update();settle();
  assert.ok(orbit.target.distanceTo(target)>1,'pan still updates the camera');
  camera.position.multiplyScalar(.9);orbit.update();assert.equal(frames.size,1);settle();
  scene.resize();assert.equal(frames.size,1);settle();assert.equal(camera.aspect,800/600);
  scene.view(false);assert.equal(frames.size,1);settle();assert.equal(frames.size,0,'view changes return to idle');
  const savedView=scene.captureView();orbit._rotateLeft(.5);orbit._panOffset.set(8,3,0);orbit.update();
  scene.restoreView(savedView);settle();
  assert.ok(camera.position.distanceTo(new THREE.Vector3(...savedView.position))<1e-9,'saved camera restores without residual orbit inertia');
  assert.ok(orbit.target.distanceTo(new THREE.Vector3(...savedView.target))<1e-9);assert.equal(frames.size,0,'restoring a saved camera returns to idle');
  scene.renderer.domElement={width:800,height:600};const beforeCapture=renders;
  assert.equal(scene.captureCanvas(),scene.renderer.domElement);assert.equal(renders,beforeCapture+1,'capture renders immediately before the drawing buffer is copied');assert.equal(frames.size,0);
  const snapshot=JSON.stringify(engine.serialize()),flowerEvent=engine.events.find(e=>e.flower);
  for(const surface of ['vase','mobius'])for(const mode of ['flat','relief','floating']){
    scene.update(engine,{...options,surfaceGrid:true},0,{mode,depth:1.2,surface,repeats:2});settle();
    scene.view(false,surface);assert.equal(scene.controls.enableRotate,false,'Plan keeps a front view on mapped surfaces');
    scene.view(true,surface);assert.equal(scene.controls.enableRotate,true,'Orbit remains available for mapped surfaces');settle();
    assert.equal(scene.renderer.shadowMap.enabled,true);assert.equal(frames.size,0);
    assert.ok(scene.art.children.length<30,'surface repetitions are batched instead of multiplying draw calls');
    assert.equal(scene.fieldMesh.children.length,surface==='mobius'?4:2,'heatmap wraps every chart and face');
    assert.ok(scene.base.children.some(o=>o.userData.panelUV),'the support can be picked');
    for(const object of scene.art.children)assert.ok([...object.geometry.attributes.position.array].every(Number.isFinite));
    const first=scene.art.children[0];scene.update(engine,options,0,{mode,depth:1.2,surface,repeats:2});settle();assert.equal(scene.art.children[0],first,'wrapped art is cached');
    for(const side of (surface==='mobius'?[1,-1]:[1])){
      const p=flowerEvent.flower.center,q=wrapPoint(surface,p,engine.panel,2,1,side),uv=chartUV(surface,p,engine.panel,2,1),n=surfaceFrame(surface,uv.u,uv.v).normal;
      scene.ray.ray.origin.set(q.x+n.x*side*20,q.y+n.y*side*20,q.z+n.z*side*20);scene.ray.ray.direction.set(-n.x*side,-n.y*side,-n.z*side);
      const hit=scene.pickStudy();assert.ok(hit,`${surface}/${mode}: visible surface is pickable`);
      assert.equal(hit.eventId,flowerEvent.id,'a repeated flower retains its original growth event');
      assert.ok(Math.hypot(hit.point.x-p.x,hit.point.y-p.y)<.2,'click maps back to the original chart');
    }
  }
  scene.update(engine,options,0,{mode:'flat',depth:1,surface:'plane'});settle();
  assert.equal(JSON.stringify(engine.serialize()),snapshot,'surface changes never regenerate the arrangement');
  const html=await readFile(new URL('index.html',root),'utf8'),nodes=new Map();
  for(const match of html.matchAll(/id="([^"]+)"/g))nodes.set(match[1],{value:'',checked:false,disabled:false,hidden:false,textContent:'',classList:{toggle(){},remove(){}},setAttribute(name,value){this[name]=value;},click(){}});
  for(const [id,value]of Object.entries({arrangement:'layered',region:'arch',aspect:'65','canvas-size':'100',scale:'14',density:'2',variety:'4','filigree-style':'even','motif-detail':'2','depth-mode':'flat','relief-depth':'100',surface:'plane','surface-repeats':'3'}))nodes.get(id).value=value;
  const document={getElementById:id=>{assert.ok(nodes.has(id),`Missing UI control: ${id}`);return nodes.get(id);},querySelectorAll:()=>[],createElement:()=>({click(){}})};
  let latest,growthFrameId=0;
  const growthFrames=new Map(),requestGrowth=fn=>{growthFrames.set(++growthFrameId,fn);return growthFrameId;},cancelGrowth=id=>growthFrames.delete(id);
  const advanceGrowth=now=>{const next=growthFrames.entries().next().value;assert.ok(next,'active growth must schedule a frame');growthFrames.delete(next[0]);next[1](now);};
  class SceneStub {constructor(){latest=this;this.updates=0;}update(e,o,s,p){this.updates++;this.engine=e;this.presentation={...p};this.treeStats={leaves:[]};}setGoldLight(angle){this.angle=angle;}view(orbit){this.orbit=orbit;}captureView(){return {position:[1,2,300],target:[0,0,0]};}restoreView(view){this.restoredView=view;}captureCanvas(){return {};}}
  let generation;class GenerationStub{constructor(){generation=this;this.active=false;}start(callbacks){this.callbacks=callbacks;this.active=true;}cancel(){this.active=false;}finish(study){this.active=false;this.callbacks.onComplete(study);}}
  let shelf;class ShelfStub {constructor(callbacks){shelf=callbacks;}init(){}}
  const imagePreviews=async()=>({preview:new Blob(['preview']),thumbnail:new Blob(['thumbnail']),previewKind:'view'});
  const main=(await readFile(new URL('src/main.js',root),'utf8')).replace(/^import .*;\r?\n/gm,'').replace("const {StudyScene}=await import('./scene.js');",'');
  const window={};
  await writeFile(new URL('controller.mjs',scratch),`export async function initialize(document,window,requestAnimationFrame,cancelAnimationFrame,GrowthEngine,ARRANGEMENTS,studySVG,StudyScene,referenceStudy,Bookshelf,captureStudy,restoreStudy,imagePreviews,QuickGenerator,nextRandomSeed,createGenerationEngine,applyGenerationProgress,applyGenerationStudy,patternStyle,createPalette,paletteSwatches,lilyPalettes,cornflowerBlues,withCornflowerBlue,paintPalette,paintedPatterns,colorControls){${main}\n}`);
  const {initialize}=await import(new URL('controller.mjs',scratch).href);
  await initialize(document,window,requestGrowth,cancelGrowth,GrowthEngine,ARRANGEMENTS,studySVG,SceneStub,referenceStudy,ShelfStub,captureStudy,restoreStudy,imagePreviews,GenerationStub,nextRandomSeed,createGenerationEngine,applyGenerationProgress,applyGenerationStudy,patternStyle,createPalette,paletteSwatches,lilyPalettes,cornflowerBlues,withCornflowerBlue,paintPalette,paintedPatterns,colorControls);
  assert.equal(window.floral.state.pattern,'layered');
  assert.equal(window.floral.state.done,true,'the initial view is a finished composition');
  assert.equal(window.floral.state.events,referenceStudy.events.length);
  assert.equal(nodes.get('filigree-style').disabled,true);
  assert.equal(growthFrames.size,0,'the finished study does not poll for growth');
  nodes.get('arrangement').value='flowers';nodes.get('arrangement').onchange();assert.equal(window.floral.state.events,0);
  nodes.get('step').onclick();nodes.get('step').onclick();assert.equal(window.floral.state.events,2);
  nodes.get('floating').onclick();assert.equal(latest.presentation.mode,'floating');assert.equal(nodes.get('floating')['aria-pressed'],'true');
  nodes.get('relief-depth').value='150';nodes.get('relief-depth').oninput();assert.equal(latest.presentation.depth,1.5);
  assert.equal(window.floral.state.events,2,'view controls must not regenerate layout');
  nodes.get('surface').value='mobius';nodes.get('surface').onchange();assert.equal(latest.presentation.surface,'mobius');assert.equal(nodes.get('surface-repeats').disabled,false);
  nodes.get('relief-depth').value='200';nodes.get('relief-depth').oninput();assert.equal(latest.presentation.depth,1.5,'curved relief waits for slider release');
  nodes.get('relief-depth').onchange();assert.equal(latest.presentation.depth,2);
  nodes.get('surface-repeats').value='4';nodes.get('surface-repeats').onchange();assert.equal(latest.presentation.repeats,4);assert.equal(window.floral.state.events,2);
  nodes.get('surface').value='plane';nodes.get('surface').onchange();assert.equal(nodes.get('surface-repeats').disabled,true);
  nodes.get('complete').onclick();assert.equal(growthFrames.size,1);advanceGrowth(1000);assert.equal(growthFrames.size,1);
  nodes.get('play').onclick();assert.equal(growthFrames.size,0,'Pause cancels the growth loop');
  nodes.get('play').onclick();advanceGrowth(2000);nodes.get('play').onclick();assert.equal(growthFrames.size,0,'Grow can restart and pause');
  nodes.get('arrangement').value='layered';nodes.get('arrangement').onchange();nodes.get('next-stage').onclick();assert.equal(window.floral.state.stage,'blossoms');
  nodes.get('reset').onclick();assert.equal(window.floral.state.stage,'vines');assert.equal(window.floral.state.events,0);
  for(let i=0;i<3;i++)nodes.get('next-stage').onclick();nodes.get('complete').onclick();
  for(let i=0;i<1000&&growthFrames.size;i++)advanceGrowth(3000+i*16);
  assert.equal(window.floral.state.done,true);assert.equal(growthFrames.size,0,'completed growth stops scheduling');
  nodes.get('reset').onclick();nodes.get('play').onclick();assert.equal(growthFrames.size,1);
  nodes.get('reference').onclick();assert.equal(window.floral.state.done,true);assert.equal(nodes.get('aspect').value,'65');assert.equal(growthFrames.size,0,'loading a preset cancels pending growth');
  nodes.get('canvas-size').value='200';nodes.get('canvas-size').oninput();nodes.get('canvas-size').onchange();
  assert.equal(window.floral.state.width,130);assert.equal(window.floral.state.height,260);assert.equal(growthFrames.size,1,'resizing a finished study starts rebuilding');
  advanceGrowth(19000);nodes.get('play').onclick();assert.equal(growthFrames.size,0,'larger studies remain pausable');
  const eventCount=window.floral.state.events;nodes.get('motif-detail').value='3';nodes.get('motif-detail').onchange();
  assert.equal(latest.presentation.motifDetail,3);assert.equal(window.floral.state.events,eventCount,'engraving does not regenerate growth');
  nodes.get('fit-canvas').onclick();nodes.get('reference').onclick();assert.equal(window.floral.state.canvasSize,1);
  nodes.get('meadow-pine').onclick();
  assert.equal(latest.engine.fieldSettings.branching,'sweep');
  assert.equal(latest.presentation.palette.ground,'Spruce');
  const sameDrawing=latest.engine;
  nodes.get('ground-Forest').onclick();
  assert.equal(latest.presentation.palette.ground,'Forest');
  nodes.get('field-V2b').onclick();
  assert.equal(latest.presentation.palette.ground,'Forest');
  assert.equal(latest.presentation.palette.pinkCornflower,'V2b');
  nodes.get('ground-Ivory').onclick();
  assert.equal(latest.presentation.palette.pinkCornflower,'V2b');
  assert.equal(latest.engine,sameDrawing,'background changes preserve the drawing');
  nodes.get('study-wheatfield').onclick();
  for(let i=0;i<1000&&growthFrames.size;i++)advanceGrowth(20000+i*16);
  assert.equal(nodes.get('field-controls').hidden,false);
  assert.equal(nodes.get('family-controls').hidden,true);
  assert.equal(nodes.get('filigree-controls').hidden,true);
  assert.equal(nodes.get('field-branching').value,'botanical');
  assert.equal(window.floral.state.canvasSize,2);
  assert.match(nodes.get('field-totals').textContent,/2\/2 poppies .*10\/10 cornflowers .*0\/0 wheat ears/);
  const field=await shelf.capture();
  nodes.get('field-branching').value='free';nodes.get('field-branching').onchange();
  for(let i=0;i<1000&&growthFrames.size;i++)advanceGrowth(20000+i*16);
  assert.equal(latest.engine.fieldSettings.branching,'free');
  assert.equal(latest.engine.randomSeed,field.snapshot.study.settings.randomSeed);
  shelf.open(field.snapshot);
  assert.equal(nodes.get('field-branching').value,'botanical');
  nodes.get('reference').onclick();
  assert.equal(nodes.get('field-controls').hidden,true);
  assert.equal(nodes.get('family-controls').hidden,false);
  for(const pattern of ['lily','iris','ginkgo','rose']){
    nodes.get('study-'+pattern).onclick();assert.equal(window.floral.state.pattern,pattern);assert.equal(growthFrames.size,1);
    assert.equal(nodes.get('gallery-nouveau').hidden,false);
    assert.equal(nodes.get('study-'+pattern)['aria-pressed'],'true');assert.equal(nodes.get('region').value,ARRANGEMENTS[pattern].preset.kind);
    for(let i=0;i<1000&&growthFrames.size;i++)advanceGrowth(20000+i*16);
    assert.equal(window.floral.state.done,true,'gallery builds a complete editable study');assert.ok(window.floral.state.events>30);
    assert.equal(growthFrames.size,0,'gallery growth returns to idle');
    assert.equal(nodes.get('lily-pairs').hidden,pattern!=='lily');
    assert.equal(latest.presentation.palette,null,'A flower pair stays with its own motif');
    assert.equal(nodes.get('gilding').hidden,false);
    const original=latest.engine.events;
    nodes.get('ink-flame').onclick();assert.equal(latest.presentation.background,null);
    nodes.get('background-mode').value='gold';nodes.get('background-mode').onchange();
    nodes.get('wash-leaf').onclick();
    assert.equal(nodes.get('gold-sheen').value,'24');
    nodes.get('gold-sheen').value='9';nodes.get('gold-sheen').oninput();
    nodes.get('gold-light').value='14';nodes.get('gold-light').oninput();
    assert.equal(latest.angle,14);assert.equal(nodes.get('gold-angle').textContent,'14°');
    nodes.get('ink-jade').onclick();
    assert.equal(latest.presentation.inks.flower,'jade');
    assert.equal(latest.presentation.background.wash,'leaf');
    assert.equal(latest.presentation.background.sheen,9);
    assert.equal(latest.presentation.background.lightAngle,14);
    assert.equal(nodes.get('ink-flame')['aria-pressed'],'false');
    assert.equal(nodes.get('wash-leaf')['aria-pressed'],'true');
    assert.equal(latest.engine.events,original);
    nodes.get('palette-original').onclick();
    assert.equal(nodes.get('gold-settings').hidden,true);
    if(pattern==='lily'){
      const drawing=latest.engine.events;
      for(const {id,colors} of lilyPalettes){
        const button=nodes.get('lily-pair-'+id);button.onclick();
        assert.equal(button['aria-pressed'],'true');
        assert.equal(nodes.get('cornflower-blues').hidden,!['D','E','F'].includes(id));
        assert.equal(nodes.get('palette-chip-2').title,colors.petal);
        assert.equal(nodes.get('palette-chip-3').title,colors.secondaryPetal);
        assert.equal(latest.engine.events,drawing);
      }
      nodes.get('blue-field').onclick();
      assert.equal(nodes.get('palette-chip-2').title,cornflowerBlues.field[0]);
      nodes.get('lily-pair-D').onclick();
      assert.equal(nodes.get('palette-chip-3').title,cornflowerBlues.field[0],'The chosen blue moves to the bells');
      nodes.get('blue-classic').onclick();
      assert.equal(nodes.get('palette-chip-3').title,cornflowerBlues.classic[0]);
      nodes.get('cornflowers-V2').onclick();
      assert.equal(nodes.get('cornflower-shape').value,'V2');
      nodes.get('cornflowers-V2b').onclick();
      assert.equal(nodes.get('cornflower-shape').value,'V2b');
      assert.equal(nodes.get('blue-pale')['aria-pressed'],'true');
      assert.equal(nodes.get('palette-chip-3').title,cornflowerBlues.pale[0]);
      nodes.get('ink-cherry').onclick();
      assert.equal(latest.presentation.palette.cornflower,'V2b');
      assert.equal(latest.presentation.palette.blueFlower,'harebell');
      nodes.get('reset-inks').onclick();
      nodes.get('cornflowers-V5').onclick();
      assert.equal(nodes.get('cornflower-shape').value,'V5');
      assert.equal(nodes.get('study-lily')['aria-pressed'],'false');
      nodes.get('cornflower-shape').value='V6';nodes.get('cornflower-shape').onchange();
      assert.equal(nodes.get('cornflowers-V6')['aria-pressed'],'true');
      nodes.get('lily-pair-F').onclick();nodes.get('blue-electric').onclick();
      assert.equal(latest.engine.events,drawing);
      const saved=await shelf.capture();
      nodes.get('palette-original').onclick();
      assert.equal(nodes.get('cornflower-blues').hidden,true);
      assert.equal(nodes.get('palette-chip-3').title,'#6ec7fa');
      shelf.open(saved.snapshot);
      assert.equal(nodes.get('lily-pair-F')['aria-pressed'],'true');
      assert.equal(nodes.get('blue-electric')['aria-pressed'],'true');
      assert.equal(nodes.get('cornflower-shape').value,'V6');
    }
  }
  assert.equal(nodes.get('filigree-style').disabled,false);
  nodes.get('filigree-style').value='free';nodes.get('filigree-style').onchange();assert.equal(window.floral.state.filigreeStyle,'free');assert.equal(growthFrames.size,1,'filigree changes rebuild a completed study');nodes.get('play').onclick();
  nodes.get('variety').value='3';nodes.get('variety').oninput();nodes.get('variety').onchange();
  assert.equal(window.floral.state.variety,3);assert.equal(growthFrames.size,0,'a paused unfinished study stays paused after editing');
  nodes.get('step').onclick();nodes.get('surface').value='vase';nodes.get('surface').onchange();nodes.get('heatmap').checked=true;nodes.get('heatmap').onchange();
  const combination=await shelf.capture(),combinationState=structuredClone(window.floral.state);
  nodes.get('reference').onclick();nodes.get('surface').value='plane';nodes.get('surface').onchange();nodes.get('heatmap').checked=false;nodes.get('heatmap').onchange();
  nodes.get('reset').onclick();nodes.get('play').onclick();assert.equal(growthFrames.size,1);
  shelf.open(combination.snapshot);
  assert.equal(JSON.stringify(window.floral.state),JSON.stringify(combinationState),'opening a bookshelf entry restores the complete saved state');assert.equal(growthFrames.size,0,'opened studies stay paused');
  for(const [id,value] of Object.entries({arrangement:'rose',region:'rectangle',variety:'3','filigree-style':'free',surface:'vase','motif-detail':'3','depth-mode':'floating','surface-repeats':'4'}))assert.equal(nodes.get(id).value,value,`${id} is restored`);
  assert.equal(nodes.get('heatmap').checked,true);assert.equal(nodes.get('surface-repeats').disabled,false);assert.equal(JSON.stringify(latest.restoredView),JSON.stringify(combination.snapshot.view));
  const savedCount=combination.snapshot.study.events.length;nodes.get('step').onclick();assert.equal(combination.snapshot.study.events.length,savedCount,'editing a restored combination leaves its snapshot unchanged');
  const controlIds=['arrangement','region','aspect','canvas-size','scale','density','variety','filigree-style','motif-detail','depth-mode','relief-depth','surface','surface-repeats'];
  const values=controlIds.map(id=>nodes.get(id).value),look=JSON.stringify(latest.presentation),oldEvents=latest.engine.events,oldSeed=latest.engine.randomSeed;
  nodes.get('randomize').onclick();assert.equal(window.floral.state.generating,true);assert.equal(growthFrames.size,0,'quick generation does not run the animated builder');assert.equal(nodes.get('step').disabled,true);
  const updates=latest.updates;assert.notEqual(latest.engine.events,oldEvents);assert.equal(latest.engine.events.length,0,'New random growth immediately clears the previous drawing');
  const growingEngine=latest.engine,generated=createGenerationEngine(generation.callbacks.settings,generation.callbacks.seeds);for(let i=0;i<5;i++)generated.step();
  nodes.get('gallery-tab-photos').onclick();generation.callbacks.onProgress(generationProgress(generated,25,0));assert.equal(nodes.get('gallery-photos').hidden,false,'Progress does not snap back to the drawing\'s preview group');assert.equal(latest.updates,updates+1,'new committed growth is shown progressively');assert.equal(latest.engine,growingEngine,'progress preserves the incremental scene cache');assert.equal(latest.engine.events.length,generated.events.length);
  while(!generated.done)generated.advance();generation.finish(generated.serialize());
  assert.equal(window.floral.state.done,true);assert.equal(window.floral.state.generating,false);assert.notEqual(window.floral.state.randomSeed,oldSeed);assert.equal(latest.updates,updates+2,'completion draws the final additions');assert.equal(latest.engine,growingEngine);assert.equal(JSON.stringify(latest.engine.serialize()),JSON.stringify(generated.serialize()));
  assert.equal(JSON.stringify(controlIds.map(id=>nodes.get(id).value)),JSON.stringify(values));assert.equal(JSON.stringify(latest.presentation),look);assert.equal(growthFrames.size,0);
  const savedVariation=await shelf.capture();assert.equal(savedVariation.snapshot.study.settings.randomSeed,window.floral.state.randomSeed,'bookshelf snapshots retain the variation seed');
  nodes.get('randomize').onclick();const partial=createGenerationEngine(generation.callbacks.settings,generation.callbacks.seeds);for(let i=0;i<3;i++)partial.step();generation.callbacks.onProgress(generationProgress(partial,15,0));nodes.get('randomize').onclick();assert.equal(window.floral.state.generating,false);assert.equal(latest.engine.events.length,partial.events.length,'cancel leaves the new partial growth visible and resumable');assert.equal(nodes.get('play').disabled,false);
  nodes.get('randomize').onclick();nodes.get('seed').onclick();assert.equal(window.floral.state.generating,false);assert.ok(nodes.get('randomize').textContent.includes('New random growth'),'another action clears the pending-generation UI');nodes.get('seed').onclick();
  for(const family of ['hydrangea','meadow','flemish']){
    nodes.get('study-photo-'+family).onclick();assert.equal(window.floral.state.pattern,'photo-'+family);
    nodes.get('study-botanical-'+family).onclick();assert.equal(window.floral.state.pattern,'botanical-'+family);assert.equal(nodes.get('study-botanical-'+family)['aria-pressed'],'true');assert.equal(nodes.get('study-photo-'+family)['aria-pressed'],'false');
    nodes.get('randomize').onclick();assert.equal(generation.callbacks.settings.pattern,'botanical-'+family,'New random growth retains the chosen botanical model');assert.equal(growthFrames.size,0);nodes.get('randomize').onclick();
  }
  nodes.get('step').onclick();const botanical=await shelf.capture();nodes.get('reference').onclick();shelf.open(botanical.snapshot);
  assert.equal(window.floral.state.pattern,'botanical-flemish');assert.equal(nodes.get('study-botanical-flemish')['aria-pressed'],'true');assert.equal(nodes.get('gallery-photos').hidden,false);assert.equal(growthFrames.size,0);
  const paletteEvents=latest.engine.events;
  nodes.get('background-mode').value='gold';nodes.get('background-mode').onchange();
  nodes.get('tint-sage').onclick();nodes.get('ink-cherry').onclick();
  nodes.get('stem-color').value='#6c7347';nodes.get('stem-color').oninput();
  const savedFinish=await shelf.capture();
  nodes.get('palette-original').onclick();
  assert.equal(latest.presentation.background,null);
  assert.equal(latest.engine.events,paletteEvents);
  shelf.open(savedFinish.snapshot);
  assert.equal(nodes.get('background-mode').value,'gold');
  assert.equal(nodes.get('stem-color').value,'#6c7347');
  assert.equal(nodes.get('ink-cherry')['aria-pressed'],'true');
  nodes.get('reset-inks').onclick();
  assert.equal(latest.presentation.background.color,'#c1d5bc');
  nodes.get('palette-original').onclick();
  const restoredEngine=latest.engine,eventsBeforeShuffle=restoredEngine.events;
  nodes.get('gallery-tab-nouveau').onclick();nodes.get('palette-shuffle').onclick();
  assert.equal(nodes.get('gallery-nouveau').hidden,false,'Browsing a preview group survives ordinary renders');assert.equal(nodes.get('gallery-photos').hidden,true);
  assert.equal(latest.engine,restoredEngine);assert.equal(latest.engine.events,eventsBeforeShuffle,'Color changes do not regenerate growth');
  const palette=structuredClone(latest.presentation.palette),colored=await shelf.capture();assert.ok(palette?.colors);
  nodes.get('palette-original').onclick();assert.equal(latest.presentation.palette,null);shelf.open(colored.snapshot);
  assert.equal(JSON.stringify(latest.presentation.palette),JSON.stringify(palette),'Bookshelf retains the coordinated palette');assert.equal(nodes.get('palette-name').textContent,palette.name);assert.equal(nodes.get('gallery-photos').hidden,false,'Restoring a study opens its preview group');
  const restoredPaletteEvents=latest.engine.events;
  for(const [id,mode] of [['flat','flat'],['orbit','flat'],['relief','relief'],['floating','floating']]){nodes.get(id).onclick();assert.equal(latest.presentation.mode,mode);assert.equal(latest.orbit,id!=='flat');assert.equal(nodes.get(id)['aria-pressed'],'true');assert.equal(latest.engine.events,restoredPaletteEvents);}
  nodes.get('randomize').onclick();assert.equal(JSON.stringify(latest.presentation.palette),JSON.stringify(palette),'New growth retains the current colors');nodes.get('randomize').onclick();
  for(const pattern of Object.keys(ARRANGEMENTS).filter(pattern=>pattern.startsWith('wild-'))){
    nodes.get('study-'+pattern).onclick();assert.equal(window.floral.state.pattern,pattern);
    assert.equal(nodes.get('gallery-wild').hidden,false);assert.equal(nodes.get('variety').disabled,false);
    assert.equal(nodes.get('filigree-style').disabled,true,'Planned wild textures do not expose an unsupported filigree control');
    assert.equal(JSON.stringify(latest.presentation.palette),JSON.stringify(palette),'Wild study selection retains the chosen palette');
    for(let i=0;i<1000&&growthFrames.size;i++)advanceGrowth(40000+i*16);
    assert.equal(window.floral.state.done,true);assert.ok(latest.engine.events.some(e=>e.decorations.some(m=>m.scaleTier==='large')));
  }
  assert.ok(!/<select[^>]+id="(?:arrangement|depth-mode|photo-form)"/.test(html),'Preview cards and the four view buttons replace duplicate visible selectors');
  for(const pattern of Object.keys(ARRANGEMENTS))assert.ok(html.includes(`id="study-${pattern}"`),'Every arrangement has a preview card');
  assert.ok(html.includes('href="manuscript/"')&&html.includes('href="volume/"'),'Text pages and 3D growth are reachable from the lab');
  for(const id of ['debug-panel','mapping-panel'])assert.ok(html.includes(`class="advanced" id="${id}"><summary>`),'Advanced sections begin collapsed');
  return ['browser frame callbacks retain their Window receiver at startup and disposal','real scene graph: flat, raised, floating, shader textures and diagnostic caching','vase and Möbius: all depth modes, wrapped diagnostics, two-sided picking, unchanged growth','flower depth precision and separate outline pass','on-demand rendering: idle has no frames; orbit, pan, zoom, resize and view changes wake and settle','bookshelf restores controls, camera and paused growth','New random growth clears the canvas, streams committed additions, preserves settings/cache and pauses at the visible partial study',`All ${Object.keys(ARRANGEMENTS).length} motif previews, independent group browsing, coordinated palettes and four view controls preserve layout and restore correctly`,'Wild presets grow through their preview cards while keeping family/density controls and coordinated colors'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('presentation.test.mjs'))console.log((await runPresentationTests()).join('\n'));
