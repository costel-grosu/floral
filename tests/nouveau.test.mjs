import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {NOUVEAU} from '../src/nouveau.js';
import {motifGeometry,studySVG,patternStyle} from '../src/motifs.js';
import {runFlowerDepthTests} from './flower-depth.test.mjs';
import {runSurfaceTests} from './surfaces.test.mjs';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';
import {checkFineTexture} from './filigree.test.mjs';

const complete=engine=>{let phases=0;while(!engine.done){engine.advance();assert.ok(++phases<30000,'planned and adaptive growth must finish');}return engine;};
export async function runNouveauTests({patterns=Object.keys(NOUVEAU),kinds=['arch','ellipse','rectangle'],render=true}={}) {
  const results=[],studies=[];
  for(const pattern of patterns){const definition=NOUVEAU[pattern];
    for(const kind of kinds){
      const engine=complete(new GrowthEngine({pattern,...definition.preset,kind,cell:.8}));
      checkFineTexture(engine);
      assert.ok(engine.stageCounts.blossoms>=3);assert.ok(engine.stageCounts.companions>=6);assert.ok((engine.stageCounts.leaves||0)+(engine.stageCounts.foliage||0)>=10,'Structural and gap-filling foliage populate the study');assert.ok(engine.stageCounts.filigree>=10);assert.ok(engine.stageCounts.jewels>=8);
      const tiers={large:[],medium:[],small:[]};for(const event of engine.events)for(const d of event.decorations)if(d.scaleTier)tiers[d.scaleTier].push(d.radius);
      assert.ok(Math.max(...tiers.small)<Math.min(...tiers.medium)*.65,'tiny motifs form a distinct third scale');
      assert.ok(Math.max(...tiers.medium)<Math.min(...tiers.large)*.65,'companions remain distinctly smaller than focal flowers');
      const families=new Set(engine.events.filter(e=>e.stage==='companions').map(e=>e.flower.variant));
      assert.equal(families.size,3,'four-family studies add three companion families');
      let stage=-1;
      for(const event of engine.events){
        const next=definition.stages.indexOf(event.stage);assert.ok(next>=stage);stage=next;
        assert.ok(event.parent<event.id);assert.ok(event.path.every(p=>engine.panel.contains(p,.1)),'framework stays inside the domain');
        if(event.parent>=0&&event.stage==='framework'&&!event.companion){
          const source=engine.events[event.parent];assert.ok(source.path.some(p=>dist(p,event.origin)<1e-8),'planned branches join an existing stem');
        }
        for(const motif of event.decorations)for(const part of motifGeometry(motif,pattern)){
          assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&engine.panel.contains(p,.1)),'all rendered ornament stays within the panel');
        }
        if(['filigree','jewels'].includes(event.stage)){
          const parent=engine.events[event.parent];assert.ok(!parent.frame&&!parent.companion,'scrolls attach to botanical stems');
          assert.ok(event.path.every(p=>engine.panel.contains({x:p.x/.895,y:p.y/.895},.2)),'fine growth stays inside the frame');
        }
      }
      const snapshot=JSON.stringify(engine.serialize());
      const hydrated=GrowthEngine.fromStudy(JSON.parse(snapshot));assert.equal(JSON.stringify(hydrated.serialize()),snapshot,'new studies round trip');
      if(kind===definition.preset.kind){
        hydrated.reset();complete(hydrated);assert.equal(JSON.stringify(hydrated.serialize()),snapshot,'reset replays the same design');
        studies.push(engine);
      }
      const svg=studySVG(engine);assert.ok(svg.includes(patternStyle(pattern).background));assert.ok(svg.includes(patternStyle(pattern).frame));
    }
    results.push(`${pattern}: composed stages, joined stems, contained motifs, export and deterministic replay`);
  }
  if(!render)return results;
  const focal=studies.flatMap(engine=>engine.events.filter(e=>e.flower?.scaleTier==='large').map(e=>e.flower.variant));
  const variants=[...new Set([...focal,...patterns.flatMap(pattern=>NOUVEAU[pattern].companions),'microfloret','seedcluster'])];
  runFlowerDepthTests(variants);runSurfaceTests(variants);
  results.push('new flower layers remain separated in flat, low/high relief, floating and bent surface views');
  const scene=await makeHeadlessScene();
  for(const engine of studies){
    const snapshot=JSON.stringify(engine.serialize());
    for(const [surface,mode] of [['plane','flat'],['vase','relief'],['mobius','floating']]){
      scene.update(engine,{},null,{mode,depth:1,surface,repeats:2});assert.ok(scene.art.children.length>0);
      for(const object of scene.art.children){
        assert.ok(object.geometry.attributes.position.array.every(Number.isFinite));
        assert.ok(object.geometry.attributes.normal.array.every(Number.isFinite));
      }
      if(surface!=='plane')assert.ok(scene.art.children.length<40,'new designs retain material batching');
    }
    assert.equal(JSON.stringify(engine.serialize()),snapshot,'display geometry never changes the study');
  }
  scene.dispose();results.push('selected studies build on panels, vases and two-sided Möbius relief without changing layout');
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('nouveau.test.mjs'))console.log((await runNouveauTests()).join('\n'));
