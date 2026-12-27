import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {GrowthEngine} from '../src/engine.js';
import {reverseColor} from '../src/reverse-artwork.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';

export async function runReverseArtworkTests(){
  assert.equal(reverseColor(new THREE.Color('#123456')).getHexString(),'edcba9','Inversion complements display RGB, rather than linear light');
  const scene=await makeHeadlessScene(),engine=new GrowthEngine({pattern:'flowers'}),options={};
  for(let i=0;i<6&&!engine.done;i++)engine.step();const saved=JSON.stringify(engine.serialize());
  try{
    for(const mode of ['flat','relief','floating']){
      scene.camera.position.set(0,0,245);scene.update(engine,options,null,{mode,depth:1.2,surface:'plane'});
      const front=[...scene.base.children,...scene.art.children],back=scene.reverseArtwork.children;
      assert.equal(back.length,front.length);assert.equal(scene.reverseArtwork.visible,false);assert.equal(scene.art.visible,true);assert.equal(scene.base.visible,true);
      for(let i=0;i<front.length;i++){
        assert.equal(back[i].geometry,front[i].geometry,'The reverse view reuses finished buffers');
        assert.notEqual(back[i].material,front[i].material);assert.equal(back[i].material.color.getHexString(),reverseColor(front[i].material.color).getHexString());
        assert.equal(back[i].renderOrder,front[i].renderOrder);assert.equal(back[i].material.depthWrite,front[i].material.depthWrite);
      }
      const first=back[0],material=first.material;scene.update(engine,options,null,{mode,depth:1.2,surface:'plane'});
      assert.equal(scene.reverseArtwork.children[0],first);assert.equal(scene.reverseArtwork.children[0].material,material,'Unchanged views retain reverse objects/materials');
      scene.camera.position.z=-245;scene.updateDisplaySide();assert.equal(scene.reverseArtwork.visible,true);assert.equal(scene.art.visible,false);assert.equal(scene.base.visible,false);
      const flower=engine.events.find(event=>event.flower);scene.ray.ray.origin.set(flower.flower.center.x,flower.flower.center.y,-100);scene.ray.ray.direction.set(0,0,1);
      assert.equal(scene.pickStudy()?.eventId,flower.id,'Reversed artwork keeps its editable event identity');
      scene.camera.position.z=245;scene.updateDisplaySide();assert.equal(scene.reverseArtwork.visible,false);assert.equal(scene.art.visible,true);
    }
    let disposed=0;const obsolete=scene.art.children[0].geometry;obsolete.addEventListener('dispose',()=>disposed++);
    engine.reset();scene.update(engine,options,null,{mode:'floating',depth:1.2,surface:'plane'});assert.equal(disposed,1,'Shared artwork is disposed once on replacement');
    assert.ok(scene.reverseArtwork.children.every(object=>object.geometry!==obsolete));
    const restored=GrowthEngine.fromStudy(JSON.parse(saved));scene.update(restored,options,null,{mode:'flat',depth:1,surface:'mobius',repeats:1});
    assert.equal(scene.reverseArtwork.visible,false);assert.equal(scene.reverseArtwork.children.length,0);assert.equal(scene.reverseMaterials.size,0);
    const inverse=Object.entries(scene.materials).filter(([key])=>key.startsWith('reverse:'));assert.ok(inverse.length>0,'The second Möbius face uses reversed palette materials');
    assert.ok(scene.art.children.some(object=>inverse.some(([,material])=>object.material===material)));
    assert.equal(JSON.stringify(restored.serialize()),saved,'Reverse rendering leaves the growth study unchanged');
    return ['Negative colors use sRGB complements for artwork and paper','Reverse rendering shares buffers, preserves layers/picking, caches objects and disposes once','Both panel faces and the second Möbius chart face preserve the generated study'];
  }finally{scene.dispose();}
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('reverse-artwork.test.mjs'))console.log((await runReverseArtworkTests()).join('\n'));
