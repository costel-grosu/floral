import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {GrowthEngine} from '../src/engine.js';
import {updateGeometryBounds} from '../src/geometry.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';

// Original relaxation order, including Float32 rounding on every assignment.
function referenceField(mask,w,h,c) {
  const f=Float32Array.from(mask,v=>v?0:1e6),di=c*Math.SQRT2;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;
    if(x)f[i]=Math.min(f[i],f[i-1]+c);if(y)f[i]=Math.min(f[i],f[i-w]+c);
    if(x&&y)f[i]=Math.min(f[i],f[i-w-1]+di);if(x<w-1&&y)f[i]=Math.min(f[i],f[i-w+1]+di);
  }
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;
    if(x<w-1)f[i]=Math.min(f[i],f[i+1]+c);if(y<h-1)f[i]=Math.min(f[i],f[i+w]+c);
    if(x<w-1&&y<h-1)f[i]=Math.min(f[i],f[i+w+1]+di);if(x&&y<h-1)f[i]=Math.min(f[i],f[i+w-1]+di);
  }
  return f;
}
function sameGeometry(a,b) {
  assert.equal(a.children.length,b.children.length);
  for(let i=0;i<a.children.length;i++){
    const A=a.children[i],B=b.children[i];assert.equal(A.material.color.getHex(),B.material.color.getHex());
    for(const name of ['position','normal','uv','eventId','index']){
      const x=name==='index'?A.geometry.index:A.geometry.attributes[name],y=name==='index'?B.geometry.index:B.geometry.attributes[name];
      assert.equal(x.count,y.count);assert.ok(x.array.every((v,j)=>v===y.array[j]),`incremental ${name} matches a fresh scene`);
    }
  }
}
export async function runPerformanceTests() {
  for(const canvasSize of [1,2,3]){
    const engine=new GrowthEngine({pattern:'layered',canvasSize,cell:.8});engine.measure();
    for(let i=0;i<35;i++){
      const expected=engine.candidates.find(c=>!engine.excluded.some(p=>Math.hypot(p.x-c.x,p.y-c.y)<c.radius*.7))||null;
      assert.equal(engine.nextCandidate(),expected,'incremental rejection skips match a full history scan');
      if(!expected)break;engine.target=expected;engine.excludeTarget();
    }
    engine.measure();assert.equal(engine.nextCandidate(),engine.candidates[0]||null,'measurement resets the eligibility cursor');
  }
  for(const cell of [.48,.65,.8,1.1])for(const [w,h] of [[1,1],[1,19],[23,1],[17,21],[70,55]])for(const pattern of ['empty','full','irregular']){
    const engine=new GrowthEngine({cell});engine.nx=w;engine.ny=h;engine.field=new Float32Array(w*h);
    engine.mask=Uint8Array.from({length:w*h},(_,i)=>pattern==='full'?1:pattern==='empty'?0:(i*17+Math.floor(i/w)*11)%29<5?1:0);
    engine.maskInitialized=true;engine.rasterizedEvents=0;engine.measure();
    const expected=referenceField(engine.mask,w,h,cell);
    assert.ok(engine.field.every((v,i)=>Object.is(v,expected[i])),`${pattern} ${w}x${h}/${cell}: identical Float32 distances`);
  }
  for(const geometry of [new THREE.BufferGeometry(),new THREE.BoxGeometry(3,8,2),new THREE.SphereGeometry(17,24,16),new THREE.PlaneGeometry(10,20,7,9).toNonIndexed()]){
    if(geometry.attributes.position)geometry.translate(83,-17,.25);
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const box=geometry.boundingBox.clone(),sphere=geometry.boundingSphere.clone();
    updateGeometryBounds(THREE,geometry);
    assert.ok(geometry.boundingBox.equals(box),'bounds match Three.js');
    assert.ok(geometry.boundingSphere.center.distanceTo(sphere.center)<1e-10);
    assert.ok(Math.abs(geometry.boundingSphere.radius-sphere.radius)<1e-10);
    geometry.dispose();
  }
  const engine=new GrowthEngine({pattern:'layered',aspect:.65,cell:.8});for(let i=0;i<12;i++)engine.step();
  const scene=await makeHeadlessScene(),view={mode:'flat',depth:1,surface:'mobius',repeats:2};
  const options={heatmap:true,gradient:false,contours:false,tree:true,proxies:true};
  let built=0;const build=scene.eventArtwork.bind(scene);scene.eventArtwork=(...args)=>{built++;return build(...args);};
  scene.update(engine,options,null,view);
  const base=scene.base.children[0].geometry,texture=scene.fieldTexture,bytes=texture.image.data,version=texture.version,fieldMesh=scene.fieldMesh,material=scene.fieldMaterial;
  const overlay=scene.overlays.children[0],tree=scene.treeStats,art=scene.art.children[0];
  built=0;scene.renderer.shadowMap.needsUpdate=false;
  scene.update(engine,{...options,gradient:true,contours:true},0,view);
  assert.equal(built,0);assert.equal(scene.art.children[0],art);assert.equal(scene.base.children[0].geometry,base);
  assert.equal(scene.overlays.children[0],overlay);assert.equal(scene.treeStats,tree,'selection and shader changes reuse the tree');
  assert.equal(scene.renderer.shadowMap.needsUpdate,false,'diagnostic changes do not redraw shadows');
  assert.equal(scene.fieldMesh,fieldMesh);assert.equal(scene.fieldMaterial,material);assert.equal(scene.fieldTexture,texture);
  assert.equal(texture.image.data,bytes);assert.equal(texture.version,version,'unchanged distances are not reuploaded');
  assert.equal(material.uniforms.arrows.value,1);assert.equal(material.uniforms.contours.value,1);
  scene.update(engine,{...options,heatmap:false},0,view);assert.equal(fieldMesh.visible,false);
  scene.update(engine,options,0,view);assert.equal(scene.fieldMesh,fieldMesh);assert.equal(fieldMesh.visible,true);
  const records=new Map(scene.artRecords);let oldBatchesDisposed=0,cachedDisposed=0;
  for(const o of scene.art.children)o.geometry.addEventListener('dispose',()=>oldBatchesDisposed++);
  for(const r of records.values())for(const o of r.objects)o.geometry.addEventListener('dispose',()=>cachedDisposed++);
  const batchCount=scene.art.children.length;engine.step();
  const changed=[...records.values()].filter(r=>r.tipWidth!==r.event.tipWidth||r.width!==r.event.width);
  scene.update(engine,options,0,view);
  assert.equal(built,1+changed.length,'growth rebuilds only new geometry and changed parent tips');
  assert.equal(oldBatchesDisposed,batchCount);assert.equal(cachedDisposed,changed.reduce((n,r)=>n+r.objects.length,0));
  for(const [id,r] of records)if(!changed.includes(r))assert.equal(scene.artRecords.get(id),r,'existing bent pieces survive growth');
  assert.equal(scene.base.children[0].geometry,base);assert.equal(scene.fieldMesh,fieldMesh);assert.equal(scene.fieldTexture,texture);
  assert.equal(texture.image.data,bytes);assert.ok(texture.version>version);
  // Tip widths are the one supported in-place mutation of committed events.
  const oldTip=scene.artRecords.get(0);engine.events[0].tipWidth=engine.events[0].width*.75;
  built=0;scene.update(engine,options,0,view);assert.equal(built,1);assert.notEqual(scene.artRecords.get(0),oldTip);
  const fresh=await makeHeadlessScene();fresh.update(engine,options,0,view);sameGeometry(scene.art,fresh.art);fresh.dispose();
  scene.update(engine,options,0,{...view,mode:'relief'});assert.equal(scene.base.children[0].geometry,base,'relief reuses its curved support');
  scene.update(engine,options,0,{...view,mode:'relief',depth:1.5});assert.equal(scene.base.children[0].geometry,base);
  assert.equal(scene.artRecords.size,engine.events.length,'cache holds one current view per event');
  let textureDisposed=0;texture.addEventListener('dispose',()=>textureDisposed++);
  while(engine.stage!=='accents')assert.ok(engine.nextStage());engine.measure();scene.update(engine,options,null,view);
  assert.notEqual(scene.fieldTexture,texture);assert.equal(textureDisposed,1);assert.equal(scene.fieldMaterial,material);
  assert.equal(scene.fieldTexture.image.width,engine.nx);assert.equal(scene.fieldTexture.image.height,engine.ny);
  let resetDisposed=0;const resetCount=[...scene.artRecords.values()].reduce((n,r)=>n+r.objects.length,0);
  for(const r of scene.artRecords.values())for(const o of r.objects)o.geometry.addEventListener('dispose',()=>resetDisposed++);
  engine.reset();scene.update(engine,options,null,view);assert.equal(scene.artRecords.size,0);assert.equal(resetDisposed,resetCount);assert.equal(scene.art.children.length,0);
  engine.step();scene.update(engine,options,null,view);
  let finalDisposed=0;const finalCount=[...scene.artRecords.values()].reduce((n,r)=>n+r.objects.length,0);
  for(const r of scene.artRecords.values())for(const o of r.objects)o.geometry.addEventListener('dispose',()=>finalDisposed++);
  let canceled=0;scene.cancelFrame=()=>canceled++;scene.dispose();scene.requestRender();scene.dispose();
  assert.equal(finalDisposed,finalCount);assert.equal(canceled,1);assert.equal(scene.artRecords.size,0);
  return ['optimized distance transform matches the original at all grid sizes and cell scales','static geometry bounds match Three.js','growth reuses unchanged artwork and supports; changed tips match a fresh build','shader controls reuse textures, meshes, diagnostics and shadows','resolution changes, reset and disposal release obsolete resources'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('performance.test.mjs'))console.log((await runPerformanceTests()).join('\n'));
