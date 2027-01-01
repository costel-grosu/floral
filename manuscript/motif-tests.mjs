import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {GrowthEngine,dist} from '../src/engine.js';
import {motifGeometry} from '../src/motifs.js';
import {checkFiligreeRhythm} from '../tests/filigree.test.mjs';
import {applyGenerationProgress,applyGenerationStudy} from '../src/generation-task.js';
import {DEFAULTS,TEXT_SAFE,PALETTES,bounds,buildManuscript,normalizeSettings} from './page.js';
import {colorHSL} from '../src/palette.js';
import {borderBackgroundColor} from './colors.js';
import {PAGE_MOTIFS,MarginPanel,pageToGrowth,growthToPage,createMarginEngine,completeMarginEngine,marginLayoutKey,paintMarginBorder,expandMotifShapes} from './motif-growth.js';

const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
function verify(engine,settings){
  assert.ok(engine instanceof GrowthEngine&&engine.panel instanceof MarginPanel);
  const border=paintMarginBorder(engine,settings,PALETTES[settings.palette],TEXT_SAFE);
  const meadow=settings.motif==='wheatfield';
  const stages=meadow?['poppies','cornflowers','wheat','foliage']:['framework','blossoms','leaves','companions','foliage','filigree','jewels'];
  for(const key of stages)assert.ok(engine.stageCounts[key]>0,`${settings.motif} executes the shared ${key} stage`);
  for(const part of border.parts){
    assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
    const box=bounds(part.points,part.stroke?part.width:0);
    assert.ok(box.x>=29&&box.y>=29&&box.x+box.width<=731&&box.y+box.height<=971);
    assert.ok(!intersects(box,TEXT_SAFE),'All fills and strokes keep writing clear');
  }
  assert.ok(border.counts.large>0&&border.counts.medium>0&&border.counts.fine>0,'Three scales remain visible');
  const stems=new Set(border.parts.filter(p=>p.kind==='stem').map(p=>p.eventId));
  for(const event of engine.events){
    assert.ok(event.parent<event.id);
    assert.ok(event.path.every(p=>engine.panel.contains(p,.05)),'Growth itself excludes text, before rendering');
    if(event.path.length>1)assert.ok(stems.has(event.id),'No committed stem is lost by the exact print-boundary check');
    if(event.parent>=0&&event.path.length>1){
      const parent=engine.events[event.parent];
      let closest=Infinity;
      for(let i=1;i<parent.path.length;i++){
        const a=parent.path[i-1],b=parent.path[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((event.origin.x-a.x)*dx+(event.origin.y-a.y)*dy)/(dx*dx+dy*dy||1)));
        closest=Math.min(closest,dist(event.origin,{x:a.x+t*dx,y:a.y+t*dy}));
      }
      assert.ok(closest<1e-6,'Branches stay rooted on the shared parent geometry');
    }
  }
  for(const part of border.parts.filter(p=>p.kind==='flower')){
    const event=engine.events[part.eventId];
    assert.ok(event.decorations.some(m=>m.variant===part.variant&&JSON.stringify(expandMotifShapes(m,motifGeometry(m,engine.pattern,settings.detail),part.renderedFullness)[0].points.map(growthToPage))===JSON.stringify(part.points)),'Printed motifs expand the actual lab geometry');
  }
  if(meadow){
    assert.ok(engine.stageCounts.wheat>engine.stageCounts.cornflowers*2);
    assert.equal(new Set(engine.seeded).size,engine.seeded.length);
    for(const e of engine.events){
      if(e.parent>=0)assert.equal(e.plant,engine.events[e.parent].plant);
      if(e.flower)assert.ok(e.flower.book,'Book shapes remain independent of the arch');
    }
    const sparse=completeMarginEngine({...settings,wheatDensity:20},TEXT_SAFE);
    const flowers=e=>e.events.filter(p=>p.stage==='poppies'||p.stage==='cornflowers');
    assert.deepEqual(flowers(sparse),flowers(engine));
    assert.ok(sparse.stageCounts.wheat<engine.stageCounts.wheat);
  }else if(settings.filigreeStyle==='flowing')checkFiligreeRhythm(engine);
  return {motif:settings.motif,events:engine.events.length,counts:border.counts,stages:engine.stageCounts};
}

export function runMarginMotifTests(){
  const reports=[],panel=new MarginPanel(TEXT_SAFE);
  assert.equal(panel.contains(pageToGrowth({x:380,y:500})),false);
  assert.equal(panel.contains(pageToGrowth({x:78,y:500}),5),true);
  const settings={...DEFAULTS},empty=createMarginEngine(settings,TEXT_SAFE);empty.measure();
  for(let i=0;i<empty.mask.length;i++)if(intersects({x:growthToPage(empty.position(i)).x,y:growthToPage(empty.position(i)).y,width:.001,height:.001},TEXT_SAFE))assert.equal(empty.mask[i],2,'Writing is excluded from the actual search field');
  for(const motif of Object.keys(PAGE_MOTIFS)){
    const input={...settings,motif},engine=completeMarginEngine(input,TEXT_SAFE);reports.push(verify(engine,input));
  }
  for(const input of [
    {...settings,motif:'rose',density:15,motifScale:.7,variety:2,treatment:'airy',filigreeStyle:'even',seed:0,packingTightness:0,fullness:1,stemCurves:0},
    {...settings,motif:'iris',density:100,motifScale:1.3,filigreeStyle:'free',seed:9201,packingTightness:100,fullness:1.8,stemCurves:100},
    {...settings,motif:'botanical-meadow',density:100,motifScale:1.3,treatment:'illuminated',seed:371,packingTightness:100,fullness:1.8,stemCurves:100}
  ])reports.push(verify(completeMarginEngine(input,TEXT_SAFE),input));
  const a=completeMarginEngine(settings,TEXT_SAFE),b=createMarginEngine(settings,TEXT_SAFE);while(!b.done)b.advance();
  assert.equal(JSON.stringify(a.serialize()),JSON.stringify(b.serialize()),'The same domain and seed replay exactly');
  assert.equal(marginLayoutKey(settings),marginLayoutKey({...settings,title:'New title',body:'New words',palette:'garnet',detail:3}),'Repainting does not change the layout key');
  const low=completeMarginEngine({...settings,density:15},TEXT_SAFE);assert.ok(low.events.length<a.events.length,'Density changes the actual growth budget');
  const normal=paintMarginBorder(a,settings,PALETTES.lapis,TEXT_SAFE),colored=paintMarginBorder(a,settings,PALETTES.garnet,TEXT_SAFE);
  assert.equal(JSON.stringify(normal.parts.map(p=>p.points)),JSON.stringify(colored.parts.map(p=>p.points)));
  const study=buildManuscript(settings,undefined,normal);assert.ok(study.svg.includes('&quot;growth&quot;:&quot;motif&quot;'));assert.equal(study.border,normal);
  return reports;
}

export async function runMarginWorkerTests(input={}){
  const settings={...DEFAULTS,motif:'botanical-meadow',seed:217,...input},visible=createMarginEngine(settings),worker=new Worker(new URL('./motif-worker-adapter.mjs',import.meta.url),{type:'module'});
  let updates=0,additions=0,timer;
  try{
    const study=await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Margin worker timed out')),30000);worker.on('error',reject);
      worker.on('message',message=>{try{
        if(message.type==='error')throw new Error(message.message);
        if(message.type==='complete'){resolve(message.study);return;}
        assert.equal(message.type,'progress');updates++;additions+=message.additions.length;applyGenerationProgress(visible,message);
        assert.equal(visible.events.length,message.events);
      }catch(error){reject(error);}});worker.postMessage({settings});
    });
    applyGenerationStudy(visible,study);const direct=completeMarginEngine(settings);
    assert.ok(updates>2&&additions>0);assert.ok(visible.panel instanceof MarginPanel&&visible.done);
    assert.equal(JSON.stringify(visible.serialize()),JSON.stringify(direct.serialize()),'Real worker deltas and final state reproduce the same margin engine');
    return {updates,additions,events:visible.events.length};
  }finally{clearTimeout(timer);await worker.terminate();}
}

export function runMarginColorTests(){
  const reports=[];
  for(const motif of Object.keys(PAGE_MOTIFS)){
    const settings={...DEFAULTS,motif},engine=completeMarginEngine(settings,TEXT_SAFE),before=JSON.stringify(engine.serialize());
    let geometry;
    for(const [paletteId,palette] of Object.entries(PALETTES))for(const borderBackground of ['tint','deep']){
      const input={...settings,palette:paletteId,borderBackground},border=paintMarginBorder(engine,input,palette,TEXT_SAFE),area={red:0,blue:0,gold:0};
      for(const part of border.parts)if(part.fill&&part.variant){
        const c=colorHSL(part.fill);if(c.s<.25)continue;
        const primary=c.h<34||c.h>320?'red':c.h<75?'gold':c.h>185&&c.h<285?'blue':null;
        if(!primary)continue;
        let sum=0;for(let i=0,j=part.points.length-1;i<part.points.length;j=i++)sum+=part.points[j].x*part.points[i].y-part.points[i].x*part.points[j].y;
        area[primary]+=Math.abs(sum)/2;
      }
      // Check visible filled ornament, not just the presence of three swatches.
      for(const [primary,value] of Object.entries(area))assert.ok(value>150,`${motif}/${paletteId}/${borderBackground} needs visible ${primary} ornament; got ${value.toFixed(1)} square pixels`);
      const points=JSON.stringify(border.parts.map(p=>p.points));
      if(geometry===undefined)geometry=points;else assert.ok(points===geometry,'Color and background changes retain every motif and attachment point');
      assert.equal(marginLayoutKey(input),marginLayoutKey(settings));
      if(paletteId==='lapis'&&borderBackground==='tint')reports.push({motif,paintedArea:Object.fromEntries(Object.entries(area).map(([k,v])=>[k,Math.round(v)]))});
    }
    assert.ok(JSON.stringify(engine.serialize())===before,'Repainting never advances or mutates growth');
  }
  for(const growth of ['motif','ordered','organic'])for(const borderBackground of ['auto','tint','deep','paper']){
    const settings={...DEFAULTS,growth,borderBackground,treatment:'illuminated'},empty={parts:[],counts:{large:0,medium:0,fine:0},attachments:[]};
    const study=buildManuscript(settings,undefined,growth==='motif'?empty:null),ground=study.parts.filter(p=>p.kind==='ground');
    assert.equal(ground.length,4,'One continuous margin ground replaces the older treatment panels');
    for(const part of ground){assert.equal(part.fill,borderBackgroundColor(settings,PALETTES.lapis));assert.ok(!intersects(bounds(part.points),TEXT_SAFE),'The background cannot paint over writing');}
    assert.equal(study.parts[0].fill,PALETTES.lapis.paper);
    assert.ok(study.parts.indexOf(ground.at(-1))<study.parts.findIndex(p=>p.region==='frame'),'Gold frame rules remain above the margin ground');
    assert.ok(study.svg.includes('&quot;borderBackground&quot;:&quot;'+borderBackground+'&quot;'),'The background is saved in SVG metadata');
  }
  assert.equal(normalizeSettings({borderBackground:'invalid'}).borderBackground,DEFAULTS.borderBackground);
  return reports;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('motif-tests.mjs'))console.log({motifs:runMarginMotifTests(),colors:runMarginColorTests(),worker:await runMarginWorkerTests()});
