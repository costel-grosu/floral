import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {PHOTO_ARRANGEMENTS} from '../src/photo-arrangements.js';
import {motifGeometry,patternStyle,studySVG} from '../src/motifs.js';
import {captureStudy,restoreStudy,describeStudy} from '../src/saved-study.js';
import {createGenerationEngine} from '../src/generation-task.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';

const complete=engine=>{let phases=0;while(!engine.done){engine.advance();assert.ok(++phases<50000,'photo growth must finish');}return engine;};
const snapshot=engine=>JSON.stringify(engine.serialize());
const viewSettings={presentation:{surface:'vase',mode:'relief',depth:1.2,repeats:2,motifDetail:2},options:{heatmap:false},view:{position:[0,0,245],target:[0,0,0]},orbiting:true};

function checkLayout(engine){
  const definition=PHOTO_ARRANGEMENTS[engine.pattern],tiers={large:[],medium:[],small:[]};let stage=-1;
  for(const event of engine.events){
    const next=definition.stages.indexOf(event.stage);assert.ok(next>=stage,'stages remain ordered');stage=next;
    assert.ok(event.parent<event.id);assert.ok(event.path.every(p=>engine.panel.contains(p,.1)),'paths stay inside the boundary');
    if(event.stage==='framework'&&event.parent>=0){
      assert.ok(engine.events[event.parent].path.some(p=>dist(p,event.origin)<1e-8),'structural branches join an existing stem');
    }
    for(const motif of event.decorations){
      if(motif.scaleTier)tiers[motif.scaleTier].push(motif.radius);
      for(const part of motifGeometry(motif,engine.pattern,3))assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&engine.panel.contains(p,.1)),`${engine.pattern}: all drawn parts stay contained`);
      if(definition.botanical&&event.stage==='leaves'){
        assert.ok(motif.variant.endsWith('-leaf'),'botanical leaves have plant-specific morphology');
        assert.ok(event.parent>=0&&engine.events[event.parent].path.some(p=>dist(p,motif.base)<1e-8),'structural leaves attach by their base');
      }
      if(definition.botanical&&event.stage==='blossoms'&&!motif.variant.startsWith('swallowtail')){
        const path=engine.events[event.parent].path,a=path.at(-2),b=path.at(-1),tangent=Math.atan2(b.y-a.y,b.x-a.x);
        assert.ok(Math.abs(Math.atan2(Math.sin(motif.angle-tangent),Math.cos(motif.angle-tangent)))<.141,'focal flower axes follow their supporting stems');
      }
    }
  }
  assert.ok(tiers.large.length>=3&&tiers.medium.length>=8&&tiers.small.length>=15,'three populated motif scales');
  assert.ok(Math.max(...tiers.small)<Math.min(...tiers.medium)*.65,'tiny motifs remain visibly smaller');
  assert.ok(Math.max(...tiers.medium)<Math.min(...tiers.large)*.65,'companions remain smaller than focal motifs');
  assert.equal(new Set(engine.events.filter(e=>e.stage==='companions').map(e=>e.flower.variant)).size,engine.variety-1,'the family control limits companion types');
  const svg=studySVG(engine,{motifDetail:3}),style=patternStyle(engine.pattern);
  for(const color of [style.background,style.stem,style.leaf])assert.ok(svg.includes(color),'export uses the sampled palette');
  return Object.fromEntries(Object.entries(tiers).map(([key,values])=>[key,values.length]));
}

export async function runPhotoArrangementTests({patterns=Object.keys(PHOTO_ARRANGEMENTS),kinds=['arch','ellipse','rectangle'],render=true}={}){
  const results=[],studies=[];
  for(const pattern of patterns){
    const definition=PHOTO_ARRANGEMENTS[pattern];let primary;
    for(const kind of kinds){
      const engine=complete(new GrowthEngine({pattern,...definition.preset,kind}));const tiers=checkLayout(engine);
      const serialized=snapshot(engine),restored=GrowthEngine.fromStudy(JSON.parse(serialized));assert.equal(snapshot(restored),serialized,'JSON round-trip preserves the complete layout');
      if(kind===definition.preset.kind)primary=engine;
      results.push({pattern,kind,events:engine.events.length,tiers});
    }
    primary??=complete(new GrowthEngine({pattern,...definition.preset}));studies.push(primary);
    const serialized=snapshot(primary),replayed=GrowthEngine.fromStudy(JSON.parse(serialized));replayed.reset();complete(replayed);assert.equal(snapshot(replayed),serialized,'restart deterministically replays each preset');
    const settings={pattern,...definition.preset,randomSeed:105,variety:3};
    const seeded=complete(createGenerationEngine(settings)),again=complete(createGenerationEngine(settings));
    checkLayout(seeded);
    assert.equal(snapshot(seeded),snapshot(again),'worker generation is seed-deterministic');assert.notEqual(snapshot(seeded),serialized,'new growth changes layout');
    const seeds=seeded.events.filter(e=>e.stage==='framework').map(e=>e.path);
    assert.notEqual(JSON.stringify(seeds),JSON.stringify(primary.events.filter(e=>e.stage==='framework').map(e=>e.path)),'seed alters plant posture, not just decoration order');
    const saved=captureStudy(seeded,viewSettings),opened=restoreStudy(saved);assert.equal(snapshot(opened.engine),snapshot(seeded));assert.deepEqual(opened.presentation,viewSettings.presentation);assert.equal(describeStudy(saved).pattern,pattern);
    const growing=new GrowthEngine(settings);for(let i=0;i<11;i++)growing.advance();const paused=captureStudy(growing,viewSettings),continued=restoreStudy(paused).engine;
    for(let i=0;i<55;i++){growing.advance();continued.advance();}assert.equal(snapshot(continued),snapshot(growing),'saved partial botanical growth resumes exactly');
  }
  if(render)results.push(...await runPhotoMeshTests(studies));
  return results;
}

export async function runPhotoMeshTests(studies){
    const results=[];
    const scene=await makeHeadlessScene();
    for(const engine of studies){
      const saved=snapshot(engine),meshes=[];
      for(const [surface,mode] of [['plane','flat'],['vase','relief'],['mobius','floating']]){
        const start=performance.now();scene.update(engine,{},null,{surface,mode,depth:1.2,repeats:2,motifDetail:2});
        const buildMs=Math.round(performance.now()-start);
        let vertices=0;assert.ok(scene.art.children.length>0&&scene.art.children.length<45,'complete photo studies retain material batching');
        for(const object of scene.art.children){
          const geometry=object.geometry,p=geometry.attributes.position;vertices+=p.count;
          assert.ok(p.array.every(Number.isFinite)&&geometry.attributes.normal.array.every(Number.isFinite),'actual Three mesh data is finite');
          assert.ok(geometry.boundingBox&&geometry.boundingSphere&&Number.isFinite(geometry.boundingSphere.radius),'actual mesh bounds exist');
          const box=geometry.boundingBox;
          for(let i=0;i<p.count;i++)assert.ok(p.getX(i)>=box.min.x-1e-4&&p.getX(i)<=box.max.x+1e-4&&p.getY(i)>=box.min.y-1e-4&&p.getY(i)<=box.max.y+1e-4&&p.getZ(i)>=box.min.z-1e-4&&p.getZ(i)<=box.max.z+1e-4,'bounds contain every actual mesh vertex');
        }
        const first=scene.art.children[0];scene.update(engine,{},null,{surface,mode,depth:1.2,repeats:2,motifDetail:2});assert.equal(first,scene.art.children[0],'unchanged photo artwork reuses cached geometry');
        meshes.push({surface,mode,draws:scene.art.children.length,vertices,buildMs});
      }
      assert.equal(snapshot(engine),saved,'relief and surface mapping preserve editable layout');results.push({pattern:engine.pattern,meshes});
    }
    scene.dispose();
    return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('photo-arrangements.test.mjs'))console.log(await runPhotoArrangementTests());
