import assert from 'node:assert/strict';
import {GrowthEngine,Panel} from '../src/engine.js';
import {buildAdaptiveCells} from '../src/spatial-tree.js';

export function runTests() {
  const results=[];
  for(const kind of ['arch','ellipse','rectangle']){
    const engine=new GrowthEngine({kind});
    for(let i=0;i<25&&!engine.done;i++)engine.step();
    assert.ok(engine.events.length>=15,`${kind} should keep growing`);
    for(const event of engine.events){
      assert.ok(event.parent<event.id,'parent precedes child');
      assert.ok(event.path.every(p=>engine.panel.contains(p,event.width+.65)),`${kind} contained path`);
      assert.ok(event.decorations.every(d=>engine.panel.contains(d.center,d.radius+.6)),`${kind} contained decorations`);
    }
    results.push(`${kind}: ${engine.events.length} contained branches`);
  }
  const a=new GrowthEngine(),b=new GrowthEngine();
  for(let i=0;i<12;i++){a.step();b.step();}
  assert.deepEqual(a.serialize(),b.serialize());results.push('deterministic replay');
  a.reset();assert.equal(a.events.length,0);assert.equal(a.excluded.length,0);assert.equal(a.phase,'measure');
  assert.equal(a.addSeed({x:1000,y:0}),false);assert.equal(a.addSeed({x:20,y:10}),true);
  const phases=[];for(let i=0;i<4;i++)phases.push(a.advance().phase);
  assert.deepEqual(phases,['measure','choose','propose','commit']);results.push('reset, seed validation, and algorithm phases');
  a.measure();for(let i=0;i<a.field.length;i++){assert.ok(Number.isFinite(a.field[i]));if(a.mask[i])assert.equal(a.field[i],0);}
  results.push('distance field finite and zero on occupied cells');
  for(const dimensions of [2,3]){
    const tree=buildAdaptiveCells({min:Array(dimensions).fill(-1),max:Array(dimensions).fill(1),sample:p=>Math.max(0,Math.hypot(...p)-.3),maxDepth:4,tolerance:.05});
    const volume=tree.leaves.reduce((s,c)=>s+c.min.reduce((v,x,i)=>v*(c.max[i]-x),1),0);
    assert.ok(Math.abs(volume-2**dimensions)<1e-8);assert.ok(tree.leaves.some(c=>c.depth>1));
    results.push(`${dimensions}D adaptive tree tiles its domain`);
  }
  return results;
}
// Importable in the bundled Node REPL; also executable with node --test.
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('engine.test.mjs'))console.log(runTests().join('\n'));
