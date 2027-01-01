import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {DEFAULTS,PAGE_FORMATS,PAGE_MOTIFS,pageFormat,normalizeSettings,buildManuscript,bounds,manuscriptPNG} from './page.js';
import {completeMarginEngine,marginLayoutKey,pageToGrowth} from './motif-growth.js';
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

export function runTabletTests({landscapeOnly=false}={}){
  const reports=[],cases=landscapeOnly?[]:Object.keys(PAGE_MOTIFS).map(motif=>({format:'oneplus-pad',motif}));
  cases.push({format:'oneplus-pad-landscape',motif:'wheatfield'},
    {format:'oneplus-pad-landscape',motif:'iris',borderBackground:'deep'},
    {format:'oneplus-pad-landscape',motif:'rose',density:100,motifScale:1.3,fullness:1.8,packingTightness:100,stemCurves:100});
  for(const input of cases){
    const settings=normalizeSettings(input),format=pageFormat(settings),engine=completeMarginEngine(settings),study=buildManuscript(settings),inner=format.textSafe;
    assert.ok(engine.done&&!study.layout.overflow);
    assert.ok(engine.events.length<Math.round(360*engine.canvasSize**2),'Changing orientation does not prematurely truncate the growth budget');
    assert.equal(format.outputWidth/format.width,format.outputHeight/format.height,'Native exports use uniform scaling');
    assert.ok(Math.abs(format.borderWidth*format.outputWidth/format.width-140)<1e-8,'Every side is exactly 140 native pixels');
    assert.ok(Math.abs(format.borderWidth/Math.min(format.width,format.height)-.07)<1e-8);
    assert.ok(study.svg.includes(`width="${format.outputWidth}" height="${format.outputHeight}" viewBox="0 0 ${format.width} ${format.height}"`));
    const ground=study.parts.filter(p=>p.kind==='ground').map(p=>bounds(p.points));
    assert.equal(ground.length,4);
    for(const [x,y] of [[0,0],[format.width,0],[0,format.height],[format.width,format.height]])assert.ok(ground.some(b=>x>=b.x-1e-8&&x<=b.x+b.width+1e-8&&y>=b.y-1e-8&&y<=b.y+b.height+1e-8),'Background reaches every screen corner');
    for(const part of study.border.parts){
      const box=bounds(part.points,part.stroke?part.width:0);
      assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=format.width&&box.y+box.height<=format.height,'Artwork stays inside native canvas edges');
      assert.ok(!intersects(box,inner),'No motif enters the central reading area');
    }
    for(const box of study.layout.boxes)assert.ok(box.x>=inner.x&&box.y>=inner.y&&box.x+box.width<=inner.x+inner.width&&box.y+box.height<=inner.y+inner.height,'Tablet text is reflowed inside the clear center');
    const stages=settings.motif==='wheatfield'?['poppies','cornflowers','wheat','foliage']:['framework','blossoms','leaves','companions','foliage','filigree','jewels'];
    for(const stage of stages)assert.ok(engine.stageCounts[stage]>0,`${settings.motif} executes ${stage}`);
    for(const count of Object.values(study.border.counts))assert.ok(count>0,'Three motif scales survive the thinner domain');
    const stems=new Set(study.border.parts.filter(p=>p.kind==='stem').map(p=>p.eventId));
    for(const event of engine.events)if(event.path.length>1)assert.ok(stems.has(event.id),'Visible stems survive the edge-domain print check');
    assert.equal(engine.panel.contains(pageToGrowth({x:format.width/2,y:format.height/2},format)),false);
    for(const [x,y] of [[format.borderWidth/2,format.height/2],[format.width-format.borderWidth/2,format.height/2],[format.width/2,format.borderWidth/2],[format.width/2,format.height-format.borderWidth/2]])assert.ok(engine.panel.contains(pageToGrowth({x,y},format)));
    reports.push({format:format.id,motif:settings.motif,events:engine.events.length,counts:study.border.counts});
  }
  assert.notEqual(marginLayoutKey(DEFAULTS),marginLayoutKey({...DEFAULTS,format:'oneplus-pad'}),'Formats never share cached layouts');
  assert.equal(normalizeSettings({format:'oneplus-pad',growth:'ordered'}).growth,'motif');
  assert.equal(normalizeSettings({format:'unknown'}).format,'folio');
  assert.deepEqual(PAGE_FORMATS.folio.textSafe,{x:122,y:123,width:516,height:761});
  return reports;
}

export async function runTabletPNGTests(){
  globalThis.Blob??=Blob;
  for(const format of ['oneplus-pad','oneplus-pad-landscape']){
    let drawn,revoked=0;const spec=pageFormat({format}),png=new Blob(['png'],{type:'image/png'});
    const canvas={width:0,height:0,getContext:()=>({drawImage(...args){drawn=args.slice(1);}}),toBlob(callback,type){assert.equal(type,'image/png');assert.equal(canvas.width,spec.outputWidth);assert.equal(canvas.height,spec.outputHeight);callback(png);}};
    const result=await manuscriptPNG({settings:{format},svg:'<svg/>'},{createCanvas:()=>canvas,createImage:()=>({set src(value){this.onload();}}),urls:{createObjectURL:()=> 'blob:tablet',revokeObjectURL(){revoked++;}}});
    assert.equal(result,png);assert.deepEqual(drawn,[0,0,spec.outputWidth,spec.outputHeight]);assert.equal(revoked,1);assert.equal(canvas.width,0,'Native-sized buffers are released after export');
  }
  let revoked=0;
  await assert.rejects(manuscriptPNG({settings:{format:'oneplus-pad'},svg:'<svg/>'},{createCanvas:()=>({}),createImage:()=>({set src(value){this.onerror();}}),urls:{createObjectURL:()=> 'blob:failed',revokeObjectURL(){revoked++;}}}),/could not be loaded/);
  assert.equal(revoked,1,'Failed exports also release the temporary URL');
  return ['Portrait and landscape PNGs use native pixel dimensions','Export buffers and object URLs are released on success and failure'];
}

if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('tablet-tests.mjs'))console.log({geometry:runTabletTests(),png:await runTabletPNGTests()});
