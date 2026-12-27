import assert from 'node:assert/strict';
import {GrowthEngine} from '../src/engine.js';
import {motifGeometry,patternStyle,studySVG} from '../src/motifs.js';
import {createPalette,paletteColor} from '../src/palette.js';
import {reverseColor} from '../src/reverse-artwork.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';

const luminance=hex=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
const contrast=(a,b)=>{const A=luminance(a),B=luminance(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05);};
export async function runSwallowtailTests(){
  for(const variant of ['swallowtail','swallowtail-botanical']){
    const motif={kind:'flower',variant,center:{x:0,y:0,z:0},radius:1,angle:0},parts=motifGeometry(motif,'photo-meadow',1);
    for(const side of [-1,1]){
      const fore=parts.find(p=>p.anatomy==='forewing'&&p.side===side),hind=parts.find(p=>p.anatomy==='hindwing'&&p.side===side);
      assert.ok(fore&&hind,'Two distinct forewings and hindwings are present');
      assert.ok(Math.max(...fore.points.map(p=>Math.abs(p.y)))>.88,'Forewing tips have a pointed, extended silhouette');
      const tail=hind.points.filter(p=>p.x<-.8);assert.ok(tail.length>=5,'Both hindwings carry long rearward tails');
      assert.ok(Math.max(...tail.map(p=>p.y))-Math.min(...tail.map(p=>p.y))<.035,'The tails remain narrow, not broad leaf points');
      assert.equal(parts.filter(p=>p.anatomy==='forewing-band'&&p.side===side).length,4);
      assert.equal(parts.filter(p=>p.anatomy==='blue-crescent'&&p.side===side).length,3);
      assert.equal(parts.filter(p=>p.anatomy==='eyespot'&&p.side===side).length,1);
      assert.ok(parts.some(p=>p.anatomy==='antenna-club'&&p.side===side));
    }
    assert.ok(parts.every(p=>p.points.every(q=>Math.hypot(q.x,q.y)<=1+1e-8)),'All antennae, tails and wings remain inside the existing collision disk');
    const detailed=motifGeometry(motif,'photo-meadow',2),ornate=motifGeometry(motif,'photo-meadow',3);
    assert.ok(detailed.length>parts.length&&ornate.length>detailed.length,'Each detail level adds deliberate veins or a quiet scale line');
    assert.equal(JSON.stringify(parts.filter(p=>p.fill)),JSON.stringify(ornate.filter(p=>p.fill)),'Details retain the exact wing silhouettes, bands and layers');
  }
  const palettes=[createPalette(0),createPalette(24),createPalette(1234567),createPalette(7500000)],scene=await makeHeadlessScene();
  try{
    for(const pattern of ['photo-meadow','botanical-meadow','photo-hydrangea']){
      const engine=new GrowthEngine({pattern,aspect:.86,cell:.8});let phases=0;
      while(!engine.done&&!engine.events.some(e=>e.flower?.variant.startsWith('swallowtail'))){engine.advance();assert.ok(++phases<15000,'Butterfly test growth remains bounded');}
      assert.ok(engine.events.some(e=>e.flower?.variant.startsWith('swallowtail')));
      const view={mode:'flat',depth:1,surface:'plane',motifDetail:2},saved=JSON.stringify(engine.serialize());scene.update(engine,{},null,view);
      const objects=[...scene.art.children,...scene.base.children],geometries=objects.map(o=>o.geometry),materials=objects.map(o=>o.material),backs=[...scene.reverseArtwork.children];
      const roleMaterials=Object.values(scene.materials).filter(m=>m.userData.paletteRole),original=roleMaterials.map(m=>m.color.getHexString());assert.ok(roleMaterials.length>=4);
      for(const palette of palettes){
        scene.update(engine,{},null,{...view,palette});assert.deepEqual([...scene.art.children,...scene.base.children],objects);
        objects.forEach((o,i)=>{assert.equal(o.geometry,geometries[i]);assert.equal(o.material,materials[i]);});
        const ink=roleMaterials.find(m=>m.userData.paletteRole==='insect-ink'),wing=roleMaterials.find(m=>m.userData.paletteRole==='insect-wing');
        assert.ok(contrast('#'+ink.color.getHexString(),'#'+wing.color.getHexString())>6,'Dark wing bands remain legible on light and dusk palettes');
        const body=roleMaterials.find(m=>m.userData.paletteRole==='insect-body');assert.ok(contrast('#'+body.color.getHexString(),palette.colors.background)>6,'Body and antennae remain visible against the light or dusk ground');
        for(const [i,back] of backs.entries()){
          assert.equal(scene.reverseArtwork.children[i],back);const front=[...scene.base.children,...scene.art.children][i];
          assert.equal(back.material.color.getHexString(),reverseColor(front.material.color).getHexString(),'Cached reverse faces follow semantic recoloring');
        }
        const butterfly=engine.events.find(e=>e.flower?.variant.startsWith('swallowtail')).flower,svg=studySVG(engine,{motifDetail:2,palette}),style=patternStyle(pattern);
        for(const part of motifGeometry(butterfly,pattern,2).filter(p=>p.fill)){
          const d=part.points.map((p,i)=>`${i?'L':'M'}${Number(p.x.toFixed(3))},${Number((-p.y).toFixed(3))}`).join(' ')+' Z';
          assert.ok(svg.includes(`d="${d}" fill="${paletteColor(part.fill,palette,style,part.paletteRole)}"`),'SVG uses the same wing and band colors as the scene');
        }
      }
      scene.update(engine,{},null,view);roleMaterials.forEach((m,i)=>assert.equal(m.color.getHexString(),original[i],'Original restores the sampled colors'));
      if(pattern.includes('meadow')){
        const bent={...view,surface:'mobius',mode:'floating',repeats:1};scene.update(engine,{},null,bent);const wrapped=[...scene.art.children];
        scene.update(engine,{},null,{...bent,palette:palettes[1]});assert.deepEqual(scene.art.children,wrapped,'Palette changes keep bent wing buffers');
        assert.ok(wrapped.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)&&o.geometry.attributes.normal.array.every(Number.isFinite)),'Raised wing layers remain finite on both Mobius faces');
        const inverses=Object.entries(scene.materials).filter(([key,m])=>key.startsWith('reverse:')&&m.userData.paletteRole);
        assert.ok(inverses.length>=4);for(const [key,material] of inverses){const source=Object.values(scene.materials).find(m=>m.uuid===key.slice(8));assert.equal(material.color.getHexString(),reverseColor(source.color).getHexString());}
      }
      assert.equal(JSON.stringify(engine.serialize()),saved,'Refreshed butterfly appearance and palette controls preserve the saved layout');
    }
  }finally{scene.dispose();}
  return ['Pointed forewings, separate scalloped hindwings, paired narrow tails, tiger bands and clubbed antennae','Three intentional detail levels preserve filled silhouettes and declared radius','Light/dusk palette contrast, Original reset, reverse-face caches and SVG agree without rebuilding geometry'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('swallowtail.test.mjs'))console.log(await runSwallowtailTests());
