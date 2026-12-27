import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {readFile} from 'node:fs/promises';
import {DEFAULTS,STYLES,TREATMENTS,GROWTH_MODES,PALETTES,PAGE,TEXT_SAFE,buildManuscript,layoutText,bounds,nextSeed} from './page.js';
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const inside=(a,b)=>b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height;
export function runManuscriptGeometryTests(){
  const reports=[];
  for(const style of Object.keys(STYLES))for(const seed of [0,3167,4294967295])for(const density of [15,100]){
    const study=buildManuscript({style,growth:'ordered',treatment:'airy',seed,density,detail:3}),again=buildManuscript({style,growth:'ordered',treatment:'airy',seed,density,detail:3});
    assert.equal(study.svg,again.svg,'Seeds reproduce the page exactly');
    assert.ok(!study.layout.overflow,'The original specimen fits');
    assert.ok(study.border.counts.large>=4&&study.border.counts.medium>=8&&study.border.counts.fine>0,'Three scales remain visible');
    for(const part of study.parts){assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));const box=bounds(part.points,part.stroke?part.width:0);
      assert.ok(inside({x:0,y:0,width:PAGE.width,height:PAGE.height},box),'Every rendered mark stays on the page');
      if(part.region==='border')assert.ok(!overlap(box,TEXT_SAFE),'All border strokes and fills stay outside the complete writing area');
      if(part.region==='initial')assert.ok(inside({...study.layout.initialBox,x:study.layout.initialBox.x-1,y:study.layout.initialBox.y-1,width:study.layout.initialBox.width+2,height:study.layout.initialBox.height+2},box));
    }
    for(const box of study.layout.boxes){assert.ok(inside(TEXT_SAFE,box),'Measured text stays in the central area');if(study.layout.initialBox)assert.ok(!overlap(box,study.layout.initialBox),'Body/title text avoids the illuminated initial');}
    const guides=study.parts.filter(p=>p.kind==='guide');for(const leaf of study.border.attachments)assert.ok(guides.some(g=>g.points.some(p=>Math.hypot(p.x-leaf.base.x,p.y-leaf.base.y)<1e-8)),'Leaves attach to an actual border stem');
    if(seed===3167&&density===100)reports.push({style,counts:study.border.counts,parts:study.parts.length});
  }
  const a=buildManuscript({growth:'ordered'}),b=buildManuscript({growth:'ordered',seed:nextSeed(DEFAULTS.seed)});assert.notEqual(JSON.stringify(a.border.parts),JSON.stringify(b.border.parts));for(const key of ['titleLines','bodyLines','boxes','initial','initialBox'])assert.deepEqual(a.layout[key],b.layout[key],'Changing the border does not move or rewrite text');
  for(const palette of Object.keys(PALETTES))assert.deepEqual(buildManuscript({growth:'ordered',palette}).parts.map(p=>p.points),a.parts.map(p=>p.points),'Palette changes retain geometry');
  return reports;
}

function paintedCoverage(study){
  const cells=new Map(),step=3;
  for(const part of study.border.parts.filter(p=>p.fill&&(p.kind==='leaf'||p.kind==='flower'))){
    const b=bounds(part.points),points=part.points;
    for(let y=Math.floor(b.y/step)*step+step/2;y<=b.y+b.height;y+=step)for(let x=Math.floor(b.x/step)*step+step/2;x<=b.x+b.width;x+=step){
      let hit=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const a=points[i],b=points[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)hit=!hit;
      }
      if(hit){const key=x+','+y;cells.set(key,(cells.get(key)||0)+1);}
    }
  }
  return {covered:cells.size,overlapping:[...cells.values()].filter(n=>n>1).length};
}

export function runManuscriptLayerTests(){
  const reports=[],reference=layoutText(),build=input=>buildManuscript({...input,growth:'ordered'});
  for(const style of Object.keys(STYLES))for(const treatment of ['layered','illuminated']){
    for(const overlapValue of [0,60,100])for(const density of [15,100]){
      const study=build({style,treatment,overlap:overlapValue,density,detail:3,seed:overlapValue===60?0:3167});
      assert.deepEqual(study.layout.bodyLines,reference.bodyLines,'Treatment, overlap and density retain the same text layout');
      assert.ok(study.border.parts.some(p=>p.structure==='spiral')&&study.border.parts.some(p=>p.kind==='knot'));
      assert.ok(study.border.parts.some(p=>p.layer===1&&p.kind==='leaf')&&study.border.parts.some(p=>p.layer===3&&p.kind==='leaf'),'Foliage exists behind and in front of the scrolls');
      assert.equal(study.border.parts.some(p=>p.kind==='ground'),treatment==='illuminated');
      let previous=-Infinity;
      for(const part of study.border.parts){
        assert.ok(part.layer>=previous,'Paint order preserves intentional layering');previous=part.layer;
        assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
        const box=bounds(part.points,part.stroke?part.width:0);
        assert.ok(inside({x:0,y:0,width:PAGE.width,height:PAGE.height},box));
        assert.ok(!overlap(box,TEXT_SAFE),'Permitted overlap never includes writing, even at maximum density');
      }
      const guides=study.border.parts.filter(p=>p.kind==='guide');
      for(const attachment of study.border.attachments)assert.ok(guides.some(g=>g.points.some(p=>Math.hypot(p.x-attachment.base.x,p.y-attachment.base.y)<1e-8)),'Layered leaves originate on a real vine or scroll');
    }
    const open=build({style,treatment,overlap:0}),heavy=build({style,treatment,overlap:100}),airy=build({style,treatment:'airy'});
    const low=paintedCoverage(open),high=paintedCoverage(heavy),light=paintedCoverage(airy);
    assert.ok(high.covered>low.covered*1.1,'The overlap control broadens actual filled foliage');
    assert.ok(high.overlapping>low.overlapping,'The overlap control increases actual inter-motif coverage');
    assert.ok(high.covered>light.covered*1.8,'Heavy treatments occupy substantially more of the margin');
    assert.equal(heavy.svg,build({style,treatment,overlap:100}).svg,'Layered studies replay exactly');
    reports.push({style,treatment,coverage:high,airyCoverage:light.covered});
  }
  return reports;
}

export function runManuscriptOrganicTests(){
  const reports=[],reference=layoutText(),pointKey=p=>p.x.toFixed(8)+','+p.y.toFixed(8);
  for(const style of Object.keys(STYLES)){
    let cases=0;
    for(const treatment of Object.keys(TREATMENTS))for(const seed of [0,3167])for(const extreme of [0,100]){
      const study=buildManuscript({style,treatment,growth:'organic',chaos:extreme,overlap:extreme,density:extreme===0?15:100,detail:extreme===0?1:3,seed});cases++;
      assert.deepEqual(study.layout.bodyLines,reference.bodyLines,'Organic structure never moves or rewrites the text');
      assert.ok(study.border.counts.large>=2&&study.border.counts.medium>=8&&study.border.counts.fine>0,'Organic borders keep three size tiers');
      const guides=new Set(study.border.parts.filter(p=>p.kind==='guide').flatMap(p=>p.points.map(pointKey)));
      let layer=-Infinity;
      for(const part of study.border.parts){
        assert.ok(part.layer>=layer);layer=part.layer;
        assert.ok(part.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
        const box=bounds(part.points,part.stroke?part.width:0);assert.ok(inside({x:0,y:0,width:PAGE.width,height:PAGE.height},box));
        assert.ok(!overlap(box,TEXT_SAFE),'All organic marks, including curved corner strokes, exclude writing');
      }
      for(const attachment of study.border.attachments)assert.ok(guides.has(pointKey(attachment.base)),'Leaves attach to actual stems, petioles or compound rachises');
      for(const branch of study.border.branches)if(branch.parent!==null){
        assert.ok(branch.parent<branch.id);
        assert.equal(pointKey(branch.path[0]),pointKey(study.border.branches[branch.parent].path[branch.parentIndex]),'Forks start on a real parent branch');
      }
      const kinds=new Set(study.border.parts.map(p=>p.kind));
      if(style==='braid'){assert.ok(kinds.has('knot')&&kinds.has('overpass'));assert.ok(!kinds.has('leaf')&&!kinds.has('flower')&&!kinds.has('bird'),'Ribbon borders have their own non-botanical grammar');}
      if(style==='floral'){assert.ok(kinds.has('flower')&&kinds.has('bud'));assert.ok(!kinds.has('knot')&&!kinds.has('bird'));assert.ok(study.border.parts.some(p=>p.leafType==='rose'));}
      if(style==='birds'){assert.ok(kinds.has('bird')&&kinds.has('berry'));assert.ok(!kinds.has('flower')&&!kinds.has('knot'));assert.ok(study.border.parts.filter(p=>p.kind==='leaf').every(p=>p.leafType==='lobed-ivy'));}
    }
    const a=buildManuscript({style,growth:'organic'}),b=buildManuscript({style,growth:'organic',seed:41091});
    const framework=study=>JSON.stringify(study.border.parts.filter(p=>p.kind==='guide').map(p=>p.points));
    assert.notEqual(framework(a),framework(b),'A seed changes the connected structure, not only decorations');
    assert.notEqual(framework(buildManuscript({style,growth:'organic',chaos:0})),framework(buildManuscript({style,growth:'organic',chaos:100})),'Wildness changes the primary paths');
    assert.equal(a.svg,buildManuscript({style,growth:'organic'}).svg,'Organic growth replays exactly');
    for(const palette of Object.keys(PALETTES))assert.deepEqual(buildManuscript({style,palette,growth:'organic'}).parts.map(p=>p.points),a.parts.map(p=>p.points),'Palette choice does not change organic structure');
    assert.deepEqual(buildManuscript({style,growth:'ordered',chaos:0}).parts,buildManuscript({style,growth:'ordered',chaos:100}).parts,'Wildness has no effect on the retained ordered version');
    reports.push({style,cases,counts:a.border.counts,branches:a.border.branches.length});
  }
  return reports;
}
export function runManuscriptTextTests(){
  const measure=(text,size,weight)=>Array.from(text).length*size*.57*(weight==='bold'?1.1:1);
  const body='A first paragraph follows the large initial without losing a letter.\n\nA second paragraph stays distinct.',s=layoutText({body},measure);
  assert.equal(s.initial,'A');assert.equal(s.initial+s.bodyLines.map(l=>l.text).join(' '),body.replace(/\s+/g,' '));
  const without=layoutText({body,initial:false},measure);assert.equal(without.bodyLines.map(l=>l.text).join(' '),body.replace(/\s+/g,' '));
  const long=layoutText({body:'Long passages must remain available. '.repeat(400)},measure);assert.ok(long.overflow&&long.remaining.length>100);assert.ok(long.bodyLines.every(l=>l.y<=853));
  const longTitle=layoutText({title:'An unusually long title '.repeat(30)},measure);assert.ok(longTitle.overflow&&longTitle.titleOverflow);assert.equal(longTitle.titleLines.length,2);
  const longWord=layoutText({body:'W'.repeat(160),initial:false},measure);assert.equal(longWord.bodyLines.map(l=>l.text).join(''),'W'.repeat(160));assert.ok(longWord.bodyLines.every(l=>l.measured<=l.width));
  const escaped=buildManuscript({title:'<script>alert("x")</script>',body:'A & B < C > D "quoted".'});assert.ok(!escaped.svg.includes('<script>'));assert.ok(escaped.svg.includes('&lt;script&gt;'));assert.ok(escaped.svg.includes('<metadata>'));assert.ok(escaped.svg.includes('<text '));
  const fit=layoutText({body:DEFAULTS.body,fontSize:15,leading:1.25});assert.ok(!fit.overflow);
  return ['Measured wrapping, paragraph gaps and initial exclusion preserve text','Long titles/passages are reported; long words split without losing characters','SVG text/metadata are escaped and remain editable'];
}

export async function runManuscriptControllerTests(){
  const {default:vm}=await import('node:vm');
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),source=(await readFile(new URL('./main.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/,'').replaceAll('import.meta.url',JSON.stringify(new URL('./main.js',import.meta.url).href));
  const page=await import('./page.js'),nodes=new Map();
  for(const match of html.matchAll(/\bid="([^"]+)"/g))nodes.set(match[1],{value:'',checked:false,hidden:false,disabled:false,textContent:'',innerHTML:'',attributes:{},handlers:{},setAttribute(name,value){this.attributes[name]=value;},addEventListener(type,fn){this.handlers[type]=fn;}});
  const timers=new Map(),windowHandlers={};let sequence=0,prints=0,downloads=0,revoked=0,engineBuilds=0;
  const context={...page,createMarginEngine(...args){engineBuilds++;return page.createMarginEngine(...args);},document:{body:{dataset:{}},getElementById:id=>{assert.ok(nodes.has(id),id);return nodes.get(id);},createElement:tag=>tag==='canvas'?{getContext:()=>({font:'',measureText(text){const size=Number(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1]||19);return {width:page.approximateMeasure(text,size,this.font.startsWith('bold')?'bold':'normal')};}})}:{click(){downloads++;}}},window:{print(){prints++;},addEventListener(type,fn){windowHandlers[type]=fn;}},Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){revoked++;}},setTimeout(fn){const id=++sequence;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id);},console};
  vm.createContext(context);vm.runInContext(source,context);const flush=()=>{let turns=0;while(timers.size){assert.ok(++turns<10000,'All cooperative generation timers finish');const [id,fn]=timers.entries().next().value;timers.delete(id);fn();}};
  assert.ok(nodes.get('page').innerHTML.startsWith('<svg'));assert.equal(nodes.get('body').value,DEFAULTS.body);
  assert.equal(nodes.get('growth').value,'motif');assert.equal(nodes.get('export').disabled,true);assert.equal(nodes.get('motif-controls').hidden,false);assert.equal(nodes.get('overlap-controls').hidden,true);
  assert.ok(nodes.get('status').textContent.startsWith('Growing'));flush();assert.equal(nodes.get('export').disabled,false);assert.equal(timers.size,0);
  const built=engineBuilds;
  for(const [id,value] of [['palette','garnet'],['border-background','deep'],['detail',3],['fullness',1.8],['title','A different title']]){nodes.get(id).value=value;nodes.get(id).handlers.input();flush();}
  assert.ok(nodes.get('page').innerHTML.includes('&quot;borderBackground&quot;:&quot;deep&quot;'),'Background selection updates the actual exported page');
  for(const id of ['show-footprints','show-heatmap']){nodes.get(id).checked=true;nodes.get(id).handlers.input();flush();assert.ok(nodes.get('page').innerHTML.includes('Growth footprints and clearance'));}
  for(const id of ['show-footprints','show-heatmap'])nodes.get(id).checked=false;
  assert.equal(engineBuilds,built,'Text, palette, background, engraving, fullness and inspection repaint without regrowing');nodes.get('title').value=DEFAULTS.title;
  for(const [id,value,original] of [['packing-tightness',0,DEFAULTS.packingTightness],['stem-curves',0,DEFAULTS.stemCurves]]){
    const builds=engineBuilds;nodes.get(id).value=value;nodes.get(id).handlers.input();const [timer,fn]=timers.entries().next().value;timers.delete(timer);fn();assert.ok(engineBuilds>builds,'Packing and curve controls start a new layout');assert.equal(nodes.get('export').disabled,true);
    nodes.get(id).value=original;nodes.get(id).handlers.input();flush();assert.equal(nodes.get('export').disabled,false,'Returning to a completed setting cancels the superseded job');
  }
  const before=nodes.get('page').innerHTML;nodes.get('randomize').handlers.click();assert.notEqual(nodes.get('page').innerHTML,before);assert.equal(nodes.get('body').value,DEFAULTS.body);assert.equal(nodes.get('title').value,DEFAULTS.title);assert.equal(nodes.get('export').disabled,true);assert.ok(nodes.get('scale-counts').textContent.includes('0 large'),'New growth clears the old drawing first');
  nodes.get('export').handlers.click();assert.equal(downloads,0,'Incomplete growth cannot be downloaded');flush();
  nodes.get('page-motif-iris').handlers.click();assert.equal(nodes.get('motif').value,'iris');assert.equal(nodes.get('page-motif-iris').attributes['aria-pressed'],'true');flush();
  assert.ok(nodes.get('preview-caption').textContent.startsWith('Irises'));assert.equal(nodes.get('body').value,DEFAULTS.body);
  nodes.get('export').handlers.click();assert.equal(downloads,1);flush();assert.equal(revoked,1);
  nodes.get('growth').value='ordered';nodes.get('growth').handlers.input();flush();assert.equal(nodes.get('chaos').disabled,true);
  for(const treatment of Object.keys(TREATMENTS)){
    nodes.get('treatment').value=treatment;nodes.get('treatment').handlers.input();flush();
    assert.equal(nodes.get('overlap').disabled,treatment==='airy');assert.equal(nodes.get('body').value,DEFAULTS.body);
    assert.ok(nodes.get('treatment-note').textContent.length>0);
  }
  nodes.get('overlap').value='100';nodes.get('overlap').handlers.input();flush();assert.equal(nodes.get('overlap-value').textContent,'100%');
  assert.ok(nodes.get('page').innerHTML.includes('&quot;overlap&quot;:100'),'SVG metadata retains the overlap setting');
  nodes.get('growth').value='organic';nodes.get('growth').handlers.input();flush();assert.equal(nodes.get('chaos').disabled,false);
  assert.ok(nodes.get('preview-caption').textContent.includes(GROWTH_MODES.organic.name));
  nodes.get('chaos').value='100';nodes.get('chaos').handlers.input();flush();assert.equal(nodes.get('chaos-value').textContent,'100%');
  nodes.get('randomize').handlers.click();assert.equal(nodes.get('growth').value,'organic');assert.equal(nodes.get('chaos').value,'100');assert.equal(nodes.get('body').value,DEFAULTS.body);
  assert.ok(nodes.get('page').innerHTML.includes('&quot;growth&quot;:&quot;organic&quot;')&&nodes.get('page').innerHTML.includes('&quot;chaos&quot;:100'),'SVG metadata retains growth mode and wildness');
  for(const style of Object.keys(STYLES)){
    nodes.get('style').value=style;nodes.get('style').handlers.input();flush();
    assert.ok(nodes.get('preview-caption').textContent.includes(STYLES[style].name));
    assert.ok(nodes.get('page').innerHTML.includes('&quot;style&quot;:&quot;'+style+'&quot;'));
    assert.equal(nodes.get('body').value,DEFAULTS.body,'Switching organic families preserves the passage');
  }
  nodes.get('body').value='Too much text needs an explicit response. '.repeat(500);nodes.get('body').handlers.input();flush();assert.equal(nodes.get('overflow').hidden,false);assert.equal(nodes.get('export').disabled,true);assert.equal(nodes.get('print').disabled,true);assert.ok(nodes.get('remaining-text').textContent.length>100);nodes.get('export').handlers.click();nodes.get('print').handlers.click();assert.equal(downloads,1);assert.equal(prints,0);
  const original=nodes.get('body').value;nodes.get('fit-text').handlers.click();assert.equal(nodes.get('body').value,original);assert.ok(nodes.get('status').textContent.includes('too long'));
  nodes.get('body').value='A little text.';nodes.get('body').handlers.input();flush();assert.equal(nodes.get('export').disabled,false);nodes.get('print').handlers.click();assert.equal(prints,1);assert.equal(timers.size,0,'No idle animation or timer loop');
  nodes.get('growth').value='motif';nodes.get('growth').handlers.input();flush();const cached=engineBuilds;
  nodes.get('growth').value='ordered';nodes.get('growth').handlers.input();flush();nodes.get('growth').value='motif';nodes.get('growth').handlers.input();flush();assert.equal(engineBuilds,cached,'Returning to a completed border reuses its layout');
  const formatBuilds=engineBuilds;
  nodes.get('format').value='oneplus-pad';nodes.get('format').handlers.input();flush();
  assert.ok(engineBuilds>formatBuilds,'The tablet format regrows inside its own narrower domain');
  assert.ok(nodes.get('page').innerHTML.includes('width="2000" height="2800"'));
  assert.equal(nodes.get('export-png').hidden,false);assert.equal(nodes.get('export-png').disabled,false);assert.equal(nodes.get('growth-mode-controls').hidden,true);
  assert.equal(nodes.get('body').value,'A little text.','Switching formats preserves the passage');
  const tabletBuilds=engineBuilds;nodes.get('border-background').value='tint';nodes.get('border-background').handlers.input();flush();assert.equal(engineBuilds,tabletBuilds,'Tablet colors still repaint without growth');
  nodes.get('format').value='oneplus-pad-landscape';nodes.get('format').handlers.input();const [formatTimer,formatUpdate]=timers.entries().next().value;timers.delete(formatTimer);formatUpdate();
  assert.ok(nodes.get('page').innerHTML.includes('width="2800" height="2000"'));assert.equal(nodes.get('export-png').disabled,true,'PNG export waits for the new orientation to finish');
  nodes.get('format').value='folio';nodes.get('format').handlers.input();flush();assert.equal(nodes.get('export-png').hidden,true);assert.equal(nodes.get('growth-mode-controls').hidden,false);
  nodes.get('randomize').handlers.click();assert.ok(timers.size);windowHandlers.pagehide();assert.equal(timers.size,0,'Leaving the page cancels pending growth');
  windowHandlers.pageshow();assert.ok(timers.size,'Returning from the browser back cache resumes unfinished growth');windowHandlers.pagehide();assert.equal(timers.size,0);
  return ['Controller streams growth, preserves prose, blocks unfinished export and cancels on page exit','Text, palette and detail repaint without regeneration; completed layouts are reused','Overflow blocks export/print and retains unplaced text; fitting never rewrites prose','Input updates settle with no idle timers'];
}
export async function runManuscriptTests(){return {geometry:runManuscriptGeometryTests(),layers:runManuscriptLayerTests(),organic:runManuscriptOrganicTests(),text:runManuscriptTextTests(),controller:await runManuscriptControllerTests()};}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('tests.mjs'))console.log(await runManuscriptTests());
