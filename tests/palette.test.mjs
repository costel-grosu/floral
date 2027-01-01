import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {motifGeometry,patternStyle,studySVG} from '../src/motifs.js';
import {lilyPalettes,lilyStyle,withCornflowerBlue} from '../src/lily-motifs.js';
import {createPalette,paletteColor,colorHSL,paletteSwatches} from '../src/palette.js';
import {paintPalette,petalInks} from '../src/paint-palettes.js';
import {reverseColor} from '../src/reverse-artwork.js';
import {captureStudy,restoreStudy} from '../src/saved-study.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';

export async function runPaletteTests(){
  const palettes=Array.from({length:24},(_,i)=>createPalette(1234567+i*7654321));
  assert.equal(JSON.stringify(palettes[0]),JSON.stringify(createPalette(1234567)),'Palette seeds are reproducible');
  assert.ok(new Set(palettes.map(p=>p.name)).size>=6,'Variations include several coordinated families and values');
  for(const palette of palettes){
    assert.ok(Object.values(palette.colors).every(c=>/^#[a-f\d]{6}$/i.test(c)));
    assert.equal(paletteSwatches(palette).length,5);
    const background=colorHSL(palette.colors.background),leaf=colorHSL(palette.colors.leaf),stem=colorHSL(palette.colors.stem);
    assert.ok(Math.abs(background.l-leaf.l)>.35,'Leaves remain legible on the chosen ground');
    assert.ok(Math.abs(background.l-stem.l)>.5,'Stems remain legible on the chosen ground');
    for(const c of ['#ee7a90','#fcda91','#496a9b','#ceb3b5']){
      const painted=colorHSL(paletteColor(c,palette));
      const distance=Math.abs(((painted.h-palette.flowerHue+540)%360)-180);
      assert.ok(distance<20,'Petal shades belong to an analogous hue band');
    }
  }
  const engine=new GrowthEngine({pattern:'flowers'});for(let i=0;i<8;i++)engine.step();
  const scene=await makeHeadlessScene(),view={mode:'flat',depth:1,surface:'plane',palette:null},options={proxies:true,heatmap:true,tree:true};
  const serialized=JSON.stringify(engine.serialize()),palette=palettes[0],style=patternStyle(engine.pattern);
  try{
    scene.update(engine,options,0,view);
    const objects=[...scene.art.children,...scene.base.children],geometry=objects.map(o=>o.geometry),materials=objects.map(o=>o.material),colors=materials.map(m=>m.color.getHexString());
    const backs=[...scene.reverseArtwork.children],reverseMaterials=backs.map(o=>o.material),records=new Map(scene.artRecords);
    const field=scene.fieldTexture,fieldVersion=field.version,fieldMesh=scene.fieldMesh,camera=JSON.stringify(scene.captureView());
    const diagnostics=[...scene.overlays.children,...scene.selection.children],diagnosticColors=diagnostics.map(o=>o.material.color.getHexString());
    let built=0;const build=scene.eventArtwork.bind(scene);scene.eventArtwork=(...args)=>{built++;return build(...args);};
    scene.update(engine,options,0,{...view,palette});
    assert.equal(built,0,'Color changes do not rebuild motifs');assert.equal(JSON.stringify(scene.captureView()),camera);
    assert.equal(scene.fieldTexture,field);assert.equal(field.version,fieldVersion);assert.equal(scene.fieldMesh,fieldMesh);
    objects.forEach((object,i)=>{assert.equal(object.geometry,geometry[i]);assert.equal(object.material,materials[i]);});
    for(const [id,record] of records)assert.equal(scene.artRecords.get(id),record,'Cached event geometry survives recoloring');
    assert.ok(materials.some((material,i)=>material.color.getHexString()!==colors[i]),'Artwork colors change');
    diagnostics.forEach((object,i)=>assert.equal(object.material.color.getHexString(),diagnosticColors[i],'Diagnostic colors retain their meaning'));
    for(const [i,back] of backs.entries()){
      assert.equal(scene.reverseArtwork.children[i],back);assert.equal(back.material,reverseMaterials[i]);
      const front=[...scene.base.children,...scene.art.children][i];
      assert.equal(back.material.color.getHexString(),reverseColor(front.material.color).getHexString(),'Cached reverse colors follow the new palette');
    }
    scene.update(engine,options,0,view);materials.forEach((material,i)=>assert.equal(material.color.getHexString(),colors[i],'Original restores the exact source color'));
    scene.update(engine,options,0,{...view,surface:'mobius',repeats:1});
    const inverse=Object.entries(scene.materials).filter(([key])=>key.startsWith('reverse:'));
    assert.ok(inverse.length>0);const curvedObjects=[...scene.art.children,...scene.base.children];
    scene.update(engine,options,0,{...view,surface:'mobius',repeats:1,palette});
    for(const [key,material] of inverse){
      assert.equal(scene.materials[key],material);
      const source=Object.values(scene.materials).find(m=>m.uuid===key.slice('reverse:'.length));
      assert.ok(source);assert.equal(material.color.getHexString(),reverseColor(source.color).getHexString(),'The opposite Mobius chart follows the palette');
    }
    assert.deepEqual([...scene.art.children,...scene.base.children],curvedObjects,'Curved artwork retains its geometry objects');
    assert.equal(JSON.stringify(engine.serialize()),serialized,'Recoloring leaves the growth study unchanged');
  }finally{scene.dispose();}
  const original=studySVG(engine,{showProxies:true}),painted=studySVG(engine,{showProxies:true,palette});
  const background={mode:'wash',color:'#b0c9d4',shade:'#578698'};
  const inks={petal:'#dc325f',leaf:'#1a572d',stem:'#391e31'};
  const wash=studySVG(engine,{background,inks});
  assert.ok(wash.includes(background.color)&&wash.includes(background.shade)&&!wash.includes('url(#gold)'));
  const leaf=studySVG(engine,{background:{...background,mode:'gold',sheen:9},inks});
  assert.ok(leaf.includes('url(#gold)'));
  assert.ok(leaf.substring(leaf.indexOf('</g></g>'))===wash.substring(wash.indexOf('</g></g>')),'Changing the finish preserves every printed motif');
  const vase=new GrowthEngine({pattern:'vase',kind:'rectangle'});
  while(!vase.done)vase.advance();
  const vasePrint=studySVG(vase);
  const recolored=studySVG(vase,{background:{mode:'solid',color:background.color}});
  assert.ok(vasePrint.replace('fill="#b71929"','fill="#b0c9d4"')===recolored,'The panel can change independently of red ink on vase petals');
  const customVase=studySVG(vase,{inks});
  for(const color of Object.values(inks))assert.ok(customVase.includes(color),'Vase separates the original shared ivory fills');
  const shapes=svg=>[...svg.matchAll(/\b(?:d|cx|cy|r|viewBox)="[^"]*"/g)].map(m=>m[0]);
  assert.deepEqual(shapes(painted),shapes(original),'SVG recoloring retains the exact shapes and dimensions');
  assert.ok(painted.includes(paletteColor(style.background,palette,style)));assert.ok(painted.includes('stroke="#388fa8"'),'SVG diagnostic proxies retain their color');
  const snapshot=captureStudy(engine,{presentation:{...view,palette},options,view:null}),restored=restoreStudy(JSON.parse(JSON.stringify(snapshot)));
  assert.equal(JSON.stringify(restored.presentation.palette),JSON.stringify(palette),'Palette values survive snapshot JSON and bookshelf restoration');
  assert.equal(studySVG(restored.engine,{palette:restored.presentation.palette}),studySVG(engine,{palette}));
  const lilies=new GrowthEngine({pattern:'lily',aspect:.88});
  while(!lilies.done)lilies.advance();
  const drawing=studySVG(lilies,{motifDetail:2});
  for(const pair of lilyPalettes){
    const replacements=new Map(Object.entries(lilyStyle).map(([role,source])=>[source,pair.colors[role]]));
    const expected=drawing.replace(/#[a-f0-9]{6}/gi,source=>replacements.get(source)||source);
    assert.ok(expected!==drawing&&expected===studySVG(lilies,{motifDetail:2,palette:pair}),pair.name+' changes only the specified paints');
  }
  const savedGrowth=JSON.stringify(lilies.serialize());
  const gilded=paintPalette('lily','leaf','flame');
  const goldSVG=palette=>studySVG(lilies,{motifDetail:2,palette});
  const gildedDrawing=goldSVG(gilded);
  assert.ok(gildedDrawing.includes('url(#gold)')&&gildedDrawing.includes(gilded.colors.shadow));
  assert.equal(gildedDrawing,goldSVG(structuredClone(gilded)),'The same strokes and glints survive a replay');
  const omitGold=svg=>svg.replace(/<linearGradient id="gold".*?<\/linearGradient>/,'');
  for(const settings of [{lightAngle:13},{sheen:0}]){
    const change=goldSVG({...gilded,...settings});
    assert.ok(gildedDrawing!==change&&omitGold(gildedDrawing)===omitGold(change),'Light controls affect the foil alone');
  }
  for(const {id,colors} of petalInks){
    const svg=goldSVG(paintPalette('lily','rose',id));
    for(const ink of [colors.petal,colors.shadow,colors.light])assert.ok(svg.includes(ink),id+' keeps the petal contrast');
  }
  for(const pair of lilyPalettes.filter(p=>p.blueFlower)){
    const flower=lilies.events.find(e=>e.flower?.variant===pair.blueFlower).flower;
    for(const [version,blue,count] of [['V2','field',10],['V2b','pale',9]]){
      const palette=withCornflowerBlue(pair,blue,version);
      const parts=motifGeometry(flower,'lily',2,palette);
      const face=pair.blueFlower==='lily'?lilyStyle.petal:lilyStyle.secondaryPetal;
      const trumpets=parts.filter(p=>p.fill===face&&(p.layer===0||p.layer===3));
      assert.equal(trumpets.length,count,version+' outer floret count');
      assert.ok(parts.every(p=>p.points.every(q=>lilies.panel.contains(q,.1))));
      assert.ok(studySVG(lilies,{motifDetail:2,palette}).includes(blue==='pale'?'#96caff':'#78b5ff'));
    }
    const v5=withCornflowerBlue(pair,'field','V5'),v6=withCornflowerBlue(v5,'field','V6');
    assert.deepEqual(v5.colors,v6.colors);
    for(const choice of [v5,v6]){
      const parts=motifGeometry(flower,'lily',2,choice);
      assert.equal(parts.filter(p=>p.layer===0&&p.fill).length,6);
      assert.ok(parts.every(p=>p.points.every(q=>lilies.panel.contains(q,.1))));
    }
    const draw=palette=>studySVG(lilies,{motifDetail:2,palette});
    assert.ok(draw(v5)!==draw(v6),'The two flower shapes must produce distinct exports');
    assert.ok(draw(withCornflowerBlue(v6,'classic',''))===draw(pair),'Original shape and paints restore exactly');
  }
  assert.ok(JSON.stringify(lilies.serialize())===savedGrowth);
  assert.equal(studySVG(lilies,{motifDetail:2}),drawing);
  return ['Coordinated palette seeds preserve hue relationships and background contrast','Palette updates reuse geometry, materials, field uploads and camera while preserving diagnostic colors','Original reset and cached panel/Mobius reverse colors stay exact','SVG, snapshot JSON and bookshelf restoration preserve palette colors','Lily and harebell pairs retain every path and replace both sets of petal colors'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('palette.test.mjs'))console.log((await runPaletteTests()).join('\n'));
