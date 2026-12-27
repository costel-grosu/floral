import assert from 'node:assert/strict';
import {GrowthEngine,dist} from '../src/engine.js';
import {plantLeaf,finishLeaf} from '../src/foliage.js';
import {packingProxy} from '../src/packing.js';
import {flowerAttachment} from '../src/flower-support.js';
import {motifGeometry} from '../src/motifs.js';
import {DEFAULTS,TEXT_SAFE,PALETTES,buildManuscript} from './page.js';
import {marginGuides} from './margin-guides.js';
import {createMarginEngine,completeMarginEngine,paintMarginBorder,expandMotifShapes,marginLayoutKey,marginOverlay} from './motif-growth.js';

export function paintedCoverage(border,step=2){
  const width=Math.ceil(760/step),height=Math.ceil(1000/step),counts=new Uint16Array(width*height),last=new Int32Array(width*height).fill(-1);
  // Count each element once per pixel, regardless of its petal/vein paint layers.
  const parts=border.parts.filter(p=>p.fill&&!['ground','stem'].includes(p.kind)).sort((a,b)=>a.eventId-b.eventId);
  for(const part of parts){
    const points=part.points,minY=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y))/step)),maxY=Math.min(height-1,Math.floor(Math.max(...points.map(p=>p.y))/step));
    for(let row=minY;row<=maxY;row++){
      const y=(row+.5)*step,hits=[];
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const a=points[i],b=points[j];if((a.y>y)!==(b.y>y))hits.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));
      }
      hits.sort((a,b)=>a-b);
      for(let h=0;h+1<hits.length;h+=2)for(let col=Math.max(0,Math.ceil(hits[h]/step-.5));col<width&&(col+.5)*step<hits[h+1];col++){
        const i=row*width+col;if(last[i]!==part.eventId){counts[i]++;last[i]=part.eventId;}
      }
    }
  }
  let covered=0,overlapping=0,triple=0;for(const value of counts){if(value)covered++;if(value>1)overlapping++;if(value>2)triple++;}
  return {covered:covered*step*step,overlapping:overlapping*step*step,triple:triple*step*step};
}

export function runPackingTests(){
  const circle={kind:'flower',variant:'rose',center:{x:0,y:0,z:0},radius:10,scaleTier:'large'},event={id:0,parent:-1,path:[],width:0,decorations:[circle],flower:circle,stage:'blossoms'};
  const loose=new GrowthEngine({pattern:'rose',kind:'rectangle',cell:.5}),tight=new GrowthEngine({pattern:'rose',kind:'rectangle',cell:.5,packingTightness:100});
  for(const engine of [loose,tight]){engine.events=[structuredClone(event)];engine.measure();}
  assert.equal(loose.clearance({x:8,y:0}),0);assert.ok(tight.clearance({x:8,y:0})>1,'Heatmap remains available inside artwork outside its packing footprint');
  const neighbor={...circle,center:{x:16,y:0,z:0}};assert.equal(loose.canPlaceMotif(neighbor),false);assert.equal(tight.canPlaceMotif(neighbor),true,'Drawn flower disks can overlap while their footprints stay separate');
  assert.equal(tight.canPlaceMotif({...circle,center:{x:46,y:0,z:0}}),false,'The full flower still respects hard page bounds');
  const leaf=plantLeaf('rose',{x:0,y:0,z:0},.8,12,.2,.3,false),proxy=packingProxy(leaf,100);
  assert.ok(proxy.outline.some((p,i)=>dist(p,leaf.outline[i])>.5));assert.equal(dist(proxy.base,leaf.base),0);assert.equal(dist(proxy.tip,leaf.tip),0);
  finishLeaf(leaf);assert.equal(JSON.stringify(packingProxy(structuredClone(leaf),100).outline),JSON.stringify(proxy.outline),'Final venation and serialization cannot change the footprint');
  const snapshot=tight.serialize(),restored=GrowthEngine.fromStudy(snapshot);assert.equal(restored.packingTightness,100);assert.deepEqual(restored.mask,tight.mask,'Rebuilt footprints reproduce the occupancy field');
  assert.equal('packingTightness' in loose.serialize().settings,false,'Legacy serialization remains unchanged at zero tightness');
  const axial={kind:'flower',variant:'buddleia-spike-botanical',center:{x:4,y:3},radius:5,angle:.6};
  const root=flowerAttachment(axial),expanded=expandMotifShapes(axial,[{points:[root]}],1.8)[0].points[0];assert.ok(dist(root,expanded)<1e-10,'Fullness retains the flower attachment');
  const blade=plantLeaf('iris',{x:2,y:4},.9,10,.2),enlarged=expandMotifShapes(blade,[{points:[blade.base,blade.tip]}],1.8)[0].points;
  assert.ok(dist(enlarged[0],blade.base)<1e-10&&dist(enlarged[1],blade.tip)<1e-10,'Blade widening preserves its base and tip');
  return ['Compact footprints leave usable clearance beneath decorative artwork','Drawn overlap is allowed while full domain bounds stay hard','Footprints rebuild exactly; fullness preserves plant attachments'];
}

export function runMarginCurveTests(){
  const make=settings=>{const engine=createMarginEngine({...DEFAULTS,...settings},TEXT_SAFE);return marginGuides({...DEFAULTS,...settings},k=>engine.variation(k));};
  const straight=make({stemCurves:0}),curved=make({stemCurves:100}),other=make({stemCurves:100,seed:901});
  let swing=0;
  for(let i=0;i<4;i++){
    const a=curved[i],b=curved[(i+1)%4];assert.ok(dist(a.path.at(-1),b.path[0])<1e-8,'Neighboring guides share their corner');
    const end=a.path.at(-1),before=a.path.at(-2),start=b.path[0],after=b.path[1],dot=((end.x-before.x)*(after.x-start.x)+(end.y-before.y)*(after.y-start.y))/(dist(end,before)*dist(after,start));assert.ok(dot>.99,'Corner joins preserve the tangent');
    for(let j=0;j<=a.bodySteps;j++)swing=Math.max(swing,dist(a.path[j],straight[i].path[j]));
  }
  assert.ok(swing>18,'Maximum curves produce a substantial lateral meander');
  assert.notEqual(JSON.stringify(curved.map(g=>g.path)),JSON.stringify(other.map(g=>g.path)),'New seeds vary the framework, not only its decorations');
  assert.equal(JSON.stringify(curved.map(g=>g.path)),JSON.stringify(make({stemCurves:100}).map(g=>g.path)));
  return {maximumSwingPixels:swing,connectedGuides:curved.length};
}

export function runMarginOverlapTests(){
  const settings={...DEFAULTS,motif:'rose'},loose=completeMarginEngine({...settings,packingTightness:0},TEXT_SAFE),tight=completeMarginEngine({...settings,packingTightness:100},TEXT_SAFE);
  const draw=(engine,fullness)=>paintMarginBorder(engine,{...settings,fullness},PALETTES.lapis,TEXT_SAFE);
  const base=paintedCoverage(draw(loose,1)),packed=paintedCoverage(draw(tight,1)),full=paintedCoverage(draw(tight,1.8));
  assert.ok(packed.overlapping>base.overlapping*1.3,'Tighter packing increases actual inter-element overlap');
  assert.ok(full.overlapping>packed.overlapping*1.3&&full.covered>packed.covered*1.08,'Fullness increases real overlap and filled area');
  const snapshot=JSON.stringify(tight.serialize());draw(tight,1);draw(tight,1.8);assert.equal(JSON.stringify(tight.serialize()),snapshot,'Fullness never regrows or moves the layout');
  tight.measure();const occupied=tight.mask.slice(),field=tight.field.slice();tight.maskInitialized=false;tight.events=structuredClone(tight.events);tight.measure();assert.deepEqual(tight.mask,occupied);assert.deepEqual(tight.field,field,'Packed field rebuilds exactly from transferred, detailed motifs');
  assert.equal(marginLayoutKey(settings),marginLayoutKey({...settings,fullness:1.8,showFootprints:true,showHeatmap:true}));
  assert.notEqual(marginLayoutKey(settings),marginLayoutKey({...settings,packingTightness:0}));assert.notEqual(marginLayoutKey(settings),marginLayoutKey({...settings,stemCurves:0}));
  const debug=marginOverlay(tight,{showFootprints:true,showHeatmap:true});assert.ok(debug.includes('<path')&&debug.includes('<rect'));
  const exported=buildManuscript({...settings,showFootprints:true,showHeatmap:true},undefined,draw(tight,1.8));assert.ok(!exported.svg.includes('Growth footprints and clearance'),'Diagnostics stay out of exported artwork');
  return {base,packed,full};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('packing-tests.mjs'))console.log({packing:runPackingTests(),curves:runMarginCurveTests(),overlap:runMarginOverlapTests()});
