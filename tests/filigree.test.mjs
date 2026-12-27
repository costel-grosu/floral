import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';

export function checkFiligreeRhythm(engine){
  const groups=new Map();
  for(const e of engine.events.filter(e=>['filigree','jewels'].includes(e.stage))){
    const rhythm=e.rhythm;assert.ok(rhythm,'every fine ornament belongs to a rhythm on a guide');
    const guide=engine.events[e.parent];assert.equal(rhythm.guide,guide.id);
    assert.ok(['framework','companions','foliage'].includes(guide.stage),'fine ornaments cannot recursively seed more fine ornaments');
    let arc=0,best={distance:Infinity};
    for(let i=1;i<guide.path.length;i++){
      const a=guide.path[i-1],b=guide.path[i],len=dist(a,b);if(!len)continue;
      const t=Math.max(0,Math.min(1,((e.origin.x-a.x)*(b.x-a.x)+(e.origin.y-a.y)*(b.y-a.y))/(len*len)));
      const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},distance=dist(p,e.origin);
      if(distance<best.distance)best={distance,arc:arc+t*len};arc+=len;
    }
    assert.ok(best.distance<1e-8,'attachments lie on the source curve');assert.ok(Math.abs(best.arc-rhythm.arcLength)<1e-7);
    const t=e.parentTangent,a=e.path[0],b=e.path[1],length=dist(a,b);
    assert.ok(((b.x-a.x)*t.x+(b.y-a.y)*t.y)/length>.98,'fine stems inherit the guide tangent');
    for(const p of e.path)assert.ok(((p.y-e.origin.y)*t.x-(p.x-e.origin.x)*t.y)*rhythm.side>=-1e-7,'each flourish stays on its assigned side');
    const key=`${e.stage}:${e.parent}:${rhythm.side}`,items=groups.get(key)||[];items.push(rhythm);groups.set(key,items);
  }
  for(const items of groups.values()){
    items.sort((a,b)=>a.arcLength-b.arcLength);
    for(let i=1;i<items.length;i++){
      const beats=(items[i].arcLength-items[i-1].arcLength)/items[i].spacing;
      assert.ok(beats>.99&&Math.abs(beats-Math.round(beats))<1e-7,'accepted attachments retain the regularly spaced beats even when some are blocked');
    }
  }
}
const complete=e=>{let phases=0;while(!e.done){e.advance();assert.ok(++phases<30000);}return e;};
export function checkFineTexture(engine){
  const scale=engine.maxRadius/14,curls=engine.events.filter(e=>e.stage==='filigree'),jewels=engine.events.filter(e=>e.stage==='jewels'),children=new Map();
  for(const [i,e] of curls.entries()){
    assert.ok(e.radius>=1.8*scale-1e-8&&e.radius<=2.6*scale+1e-8,'curls share a limited size range');
    assert.ok(e.fineDepth<=2,'curl chains cannot become recursive thickets');
    assert.equal(e.hand,e.target.x<0?1:-1,'scroll orientation is consistent on each side of the panel');
    if(engine.events[e.parent].stage==='filigree')children.set(e.parent,(children.get(e.parent)||0)+1);
    for(const other of curls.slice(0,i))assert.ok(dist(other.target,e.target)>=other.radius+e.radius+1.25*scale-1e-8,'neighboring curls retain a consistent gap');
  }
  assert.ok([...children.values()].every(n=>n<=1),'a curl can continue once, without growing a bush');
  for(const [i,e] of jewels.entries()){
    assert.notEqual(engine.events[e.parent].stage,'jewels','tiny accents do not recursively seed more accents');
    assert.ok(e.flower.radius<=1.12*scale+1e-8);
    for(const other of jewels.slice(0,i))assert.ok(dist(other.flower.center,e.flower.center)>=3.7*scale-1e-8,'tiny accents are spread out');
  }
}
export function runFiligreeTests(){
  const options={pattern:'iris',aspect:.78,cell:.8},flowing=new GrowthEngine({...options,filigreeStyle:'flowing'});
  while(flowing.stage!=='filigree')flowing.advance();
  const before=JSON.stringify(flowing.events),free=new GrowthEngine({...options,filigreeStyle:'free'});
  while(free.stage!=='filigree')free.advance();assert.equal(JSON.stringify(free.events),before,'filigree mode preserves all larger-scale composition');
  let samples=0;for(let i=0;i<60;i++){
    flowing.advance();if(i%10)continue;
    const snapshot=captureStudy(flowing,{presentation:{mode:'flat',depth:1,surface:'plane',repeats:3,motifDetail:2},options:{}}),copy=restoreStudy(snapshot).engine;
    for(let j=0;j<20;j++){flowing.advance();copy.advance();}
    assert.equal(JSON.stringify(copy.serialize()),JSON.stringify(flowing.serialize()),'a saved rhythmic target and its rejection history resume exactly');samples++;
  }
  assert.equal(samples,6);complete(flowing);checkFiligreeRhythm(flowing);
  assert.equal(flowing.serialize().settings.filigreeStyle,'flowing');
  const legacy=complete(free).serialize();assert.equal(legacy.settings.filigreeStyle,undefined);
  const restored=GrowthEngine.fromStudy(legacy);assert.equal(restored.filigreeStyle,'free','earlier saved studies retain the original growth rule');restored.reset();complete(restored);
  assert.equal(JSON.stringify(restored.serialize()),JSON.stringify(legacy),'free growth retains deterministic legacy replay');
  const even=new GrowthEngine(options);while(even.stage!=='filigree')even.advance();assert.equal(JSON.stringify(even.events),before);
  for(let i=0;i<80;i++)even.advance();
  const inProgress=captureStudy(even,{presentation:{mode:'flat',depth:1,surface:'plane',repeats:3,motifDetail:2},options:{}}),resumed=restoreStudy(inProgress).engine;
  for(let i=0;i<120;i++){even.advance();resumed.advance();}
  assert.equal(JSON.stringify(resumed.serialize()),JSON.stringify(even.serialize()),'even texture resumes with the same branch eligibility after loading');
  complete(even);checkFineTexture(even);
  const snapshot=captureStudy(even,{presentation:{mode:'flat',depth:1,surface:'plane',repeats:3,motifDetail:2},options:{}});assert.equal(restoreStudy(snapshot).engine.filigreeStyle,'even');
  return ['even texture constrains curl sizes, spacing, orientation and branch depth','flowing rhythm retains guide direction and arc-length spacing','filigree choices preserve the larger composition','saved settings resume exactly; older studies retain free growth'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('filigree.test.mjs'))console.log(runFiligreeTests().join('\n'));
