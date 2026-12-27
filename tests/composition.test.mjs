import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {curvedPath} from '../src/arrangements.js';
import {motifGeometry,studySVG} from '../src/motifs.js';
import {referenceStudy} from '../src/reference-study.js';
import {stemWidths,strokeOutline} from '../src/strokes.js';

export function runCompositionTests() {
  // Test endpoint derivatives, not a particular list of Bezier control points.
  const parent={x:0,y:0,tangent:{x:0,y:1}},end={x:12,y:18},endTangent={x:1,y:0};
  for(const hand of [-1,1]){
    const path=curvedPath(parent,end,hand,.38,endTangent),a=path[1],b=path.at(-2);
    assert.ok(a.y/Math.hypot(a.x,a.y)>.995,'the branch leaves along its parent tangent');
    assert.ok((end.x-b.x)/Math.hypot(end.x-b.x,end.y-b.y)>.99,'the hook connector meets its spiral tangent');
    const widths=stemWidths(path,.8,.06);
    assert.equal(widths[0],.8);assert.ok(Math.abs(widths.at(-1)-.06)<1e-8);
    assert.ok(widths.every((w,i)=>!i||w<=widths[i-1]));
    assert.ok(strokeOutline(path,.8,.06).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  }
  const loaded=GrowthEngine.fromStudy(referenceStudy);
  assert.equal(loaded.done,true);assert.equal(loaded.panel.width,65);
  assert.ok(loaded.stageCounts.leaves>40&&loaded.stageCounts.accents>30);
  loaded.reset();while(!loaded.done)loaded.advance();
  const rounded=JSON.parse(JSON.stringify(loaded.serialize(),(_,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v));
  assert.deepEqual(rounded,referenceStudy,'bundled artwork must replay from current rules');
  const mask=loaded.mask.slice(),field=loaded.field.slice();loaded.maskInitialized=false;loaded.measure();
  assert.deepEqual(loaded.mask,mask,'incremental occupancy matches a full rebuild');
  assert.deepEqual(loaded.field,field,'refined-stage clearance matches a full rebuild');
  const vase=new GrowthEngine({pattern:'vase',aspect:.65,cell:.8});
  for(let i=0;i<16;i++)vase.step();vase.nextStage();
  for(let i=0;i<12&&!vase.done;i++)vase.step();
  assert.equal(vase.stage,'filigree');assert.ok(vase.cell<.8);
  assert.ok(vase.stageCounts.filigree>=10,'fine rules can populate spaces left by the main motifs');
  const coarse=vase.events.filter(e=>e.stage==='hooks').map(e=>e.width);
  const fine=vase.events.filter(e=>e.stage==='filigree').map(e=>e.width);
  assert.ok(Math.max(...fine)<Math.max(...coarse),'filigree has a genuinely smaller stroke scale');
  const flowers=loaded.events.flatMap(e=>e.decorations).filter(d=>d.kind==='flower');
  assert.ok(new Set(flowers.map(d=>d.radius.toFixed(2))).size>10,'flower masses vary within the composition');
  for(const variant of ['lotus','chrysanthemum']){
    const parts=motifGeometry({kind:'flower',variant,center:{x:0,y:0},radius:8});
    assert.deepEqual([...new Set(parts.map(p=>p.layer))],[0,1,2,3]);
    assert.equal(parts[0].layer,parts[(parts.length-2)/2-1].layer,'a complete petal ring shares one height');
  }
  assert.ok(studySVG(loaded).includes('viewBox="-38.5 -71 77 142"'));
  return ['smooth tangent attachments and shared stem taper','finished reference replays exactly from current rules','incremental occupancy and refined field agree with a full rebuild','fine vase stage fills at a smaller scale','flower size hierarchy and level petal rings'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('composition.test.mjs'))console.log(runCompositionTests().join('\n'));
