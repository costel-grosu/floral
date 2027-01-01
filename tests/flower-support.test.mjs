import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {motifGeometry,studySVG} from '../src/motifs.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';
import {createGenerationEngine,applyGenerationProgress,generationProgress} from '../src/generation-task.js';
import {hasFlowerAxis,supportFlower} from '../src/flower-support.js';
import {cubic} from '../src/curves.js';

const complete=engine=>{let phases=0;while(!engine.done){engine.advance();assert.ok(++phases<50000,'Attachment growth remains bounded');}return engine;};
const snapshot=e=>JSON.stringify(e.serialize());
function audit(engine){
  let flowers=0,blades=0;const angles=[];
  for(const event of engine.events)for(const motif of event.decorations){
    if(motif.plantModel){
      const paths=[event.path,engine.events[event.parent]?.path||[]];
      assert.ok(paths.some(path=>path.some(p=>dist(p,motif.base)<1e-8)),`${engine.pattern}/${motif.variant}: foliage has a real stem attachment`);blades++;
    }
    if(!hasFlowerAxis(motif.variant))continue;
    // Compare the actual authored geometry's first basal point, not just the
    // placement helper's anchor formula. This catches changes to either side.
    const root=motifGeometry(motif,engine.pattern,1)[0].points[0],source=event.path.length?event:engine.events[event.parent],path=source.path;
    const at=path.findIndex(p=>dist(root,p)<1e-8);
    assert.ok(at>=0,`${engine.pattern}/${motif.variant}: rendered base meets the supporting stem`);
    if(event.stage==='blossoms'||['companions','foliage'].includes(event.stage)||!event.rhythm){
      assert.equal(at,path.length-1,'Terminal stems stop at the true flower base');
      const a=path.at(-2),b=path.at(-1),length=dist(a,b),dot=((b.x-a.x)*Math.cos(motif.angle)+(b.y-a.y)*Math.sin(motif.angle))/length;
      assert.ok(dot>.9999,`${engine.pattern}/${motif.variant}: terminal tangent continues into the flower axis`);
      assert.ok(source.tipWidth>0,'An attached flower has a nonzero stem neck');
    }
    if(event.stage==='blossoms')angles.push(motif.angle);flowers++;
  }
  assert.ok(flowers>0);return {pattern:engine.pattern,flowers,blades,angles};
}
export async function runFlowerSupportTests({patterns=['lily','iris','ginkgo','rose','photo-hydrangea','photo-meadow','photo-flemish','botanical-hydrangea','botanical-meadow','botanical-flemish','layered'],stress=true}={}){
  const results=[];
  for(const pattern of patterns){
    const engine=complete(new GrowthEngine({pattern,...(ARRANGEMENTS[pattern].preset||{kind:'arch',aspect:.65}),cell:.8})),checked=audit(engine);results.push({pattern,flowers:checked.flowers,blades:checked.blades});
    if(pattern.includes('meadow'))assert.ok(Math.max(...checked.angles)-Math.min(...checked.angles)>.8,'Meadow keeps diverse branch postures rather than repeating one flower direction');
  }
  // The shortened tail keeps the blossom center and the earlier branch shape.
  const original=cubic({x:0,y:0},{x:8,y:4},{x:6,y:30},{x:10,y:40},90),flower={variant:'buddleia-spike',center:{...original.at(-1)},radius:8,angle:-1};
  const center=JSON.stringify(flower.center),path=supportFlower(original,flower);
  assert.equal(JSON.stringify(flower.center),center);assert.deepEqual(path.slice(0,20),original.slice(0,20));assert.ok(path.length<original.length+25);
  const radial={variant:'rose',center:{...flower.center},radius:8,angle:.6};assert.equal(supportFlower(original,radial),original);assert.equal(radial.angle,.6,'Face-on radial flowers retain their authored rotation');
  if(stress){
    for(const kind of ['arch','ellipse','rectangle']){
      const panel=complete(new GrowthEngine({pattern:'lily',kind,aspect:.65,randomSeed:11,maxRadius:20,cell:.8}));
      audit(panel);
      const blooms=panel.events.filter(e=>e.stage==='blossoms').map(e=>e.flower);
      for(const [variant,count,color] of [['lily',3,'#ffb5ce'],['harebell',4,'#6ec7fa']]){
        const flowers=blooms.filter(m=>m.variant===variant);
        assert.equal(flowers.length,count,`All ${variant} stems bloom at maximum scale on a narrow ${kind}`);
        assert.ok(flowers.every(m=>motifGeometry(m,'lily',2).some(p=>p.fill===color)));
      }
    }
    for(const pattern of ['photo-meadow','botanical-meadow'])for(const filigreeStyle of ['flowing','free'])audit(complete(new GrowthEngine({pattern,...ARRANGEMENTS[pattern].preset,randomSeed:105,filigreeStyle,cell:.8})));
    for(const settings of [{randomSeed:327,maxRadius:7,detail:1,canvasSize:1},{randomSeed:504,maxRadius:20,detail:3,canvasSize:1.5}])audit(complete(new GrowthEngine({pattern:'botanical-meadow',...ARRANGEMENTS['botanical-meadow'].preset,...settings,cell:.8})));
  }
  const growing=createGenerationEngine({pattern:'botanical-meadow',...ARRANGEMENTS['botanical-meadow'].preset,randomSeed:19,cell:.8});for(let i=0;i<60;i++)growing.advance();
  const saved=captureStudy(growing,{presentation:{mode:'flat',palette:null},options:{}}),restored=restoreStudy(saved).engine;
  for(let i=0;i<80;i++){growing.advance();restored.advance();}assert.equal(snapshot(restored),snapshot(growing),'Saving partial structural growth resumes exactly');
  complete(growing);const copy=createGenerationEngine(growing.serialize().settings);applyGenerationProgress(copy,generationProgress(growing,100,0));assert.equal(JSON.stringify(copy.events),JSON.stringify(growing.events),'Worker transfer retains basal paths and neck widths');
  const serialized=growing.serialize(),legacy=structuredClone(serialized),oldFlower=legacy.events.find(e=>e.flower?.variant==='buddleia-spike-botanical');
  const source=legacy.events[oldFlower.parent];source.path.push({...oldFlower.flower.center});oldFlower.flower.angle+=.45;
  const legacyString=JSON.stringify(legacy),old=GrowthEngine.fromStudy(legacy),svg=studySVG(old);
  assert.equal(snapshot(old),legacyString,'Loading a prior center-attached study does not rewrite saved geometry');assert.equal(studySVG(GrowthEngine.fromStudy(JSON.parse(snapshot(old)))),svg);
  growing.reset();complete(growing);assert.equal(snapshot(growing),JSON.stringify(serialized),'Restart retains the corrected deterministic geometry');
  return {checks:['Actual rendered bases join stems, including cups, fans, spikes and seed sprigs','Terminal tangents continue into flower axes; blade bases remain attached','Branch posture and focal centers remain distinct; radial faces stay unchanged','Seeded scale/detail variants, saved partial growth, worker transfer and restart retain the joins'],studies:results};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('flower-support.test.mjs'))console.log(await runFlowerSupportTests());
