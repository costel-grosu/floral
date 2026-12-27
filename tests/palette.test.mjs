import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {patternStyle,studySVG} from '../src/motifs.js';
import {createPalette,paletteColor,colorHSL,paletteSwatches} from '../src/palette.js';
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
  const shapes=svg=>[...svg.matchAll(/\b(?:d|cx|cy|r|viewBox)="[^"]*"/g)].map(m=>m[0]);
  assert.deepEqual(shapes(painted),shapes(original),'SVG recoloring retains the exact shapes and dimensions');
  assert.ok(painted.includes(paletteColor(style.background,palette,style)));assert.ok(painted.includes('stroke="#388fa8"'),'SVG diagnostic proxies retain their color');
  const snapshot=captureStudy(engine,{presentation:{...view,palette},options,view:null}),restored=restoreStudy(JSON.parse(JSON.stringify(snapshot)));
  assert.equal(JSON.stringify(restored.presentation.palette),JSON.stringify(palette),'Palette values survive snapshot JSON and bookshelf restoration');
  assert.equal(studySVG(restored.engine,{palette:restored.presentation.palette}),studySVG(engine,{palette}));
  return ['Coordinated palette seeds preserve hue relationships and background contrast','Palette updates reuse geometry, materials, field uploads and camera while preserving diagnostic colors','Original reset and cached panel/Mobius reverse colors stay exact','SVG, snapshot JSON and bookshelf restoration preserve palette colors'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('palette.test.mjs'))console.log((await runPaletteTests()).join('\n'));
