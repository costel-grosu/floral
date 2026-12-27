import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {GrowthEngine,Panel} from '../src/engine.js';
import {motifGeometry,studySVG} from '../src/motifs.js';
import {leafShape} from '../src/curves.js';
import {surfaceTileGeometry} from '../src/surfaces.js';
import {makeHeadlessScene} from '../scripts/scene-harness.mjs';
import {checkFlowerDepthPrecision} from './flower-depth.test.mjs';
const throughBlossoms=engine=>{for(let n=0;engine.stage!=='companions';n++){assert.ok(n<3000);engine.advance();}return engine;};
export async function runCanvasTests() {
  for(const size of [1,2,3])checkFlowerDepthPrecision(10*size,650*size,size);
  for(const size of [1,1.5,2,3])for(const kind of ['arch','ellipse','rectangle']){
    const engine=new GrowthEngine({kind,canvasSize:size,aspect:.85,cell:.8});engine.measure();
    assert.equal(engine.panel.height,130*size);assert.equal(engine.panel.width,85*size);
    assert.ok(engine.index({x:engine.panel.width*.45,y:-engine.panel.height*.45})>=0,'the grid covers the enlarged domain');
    const standard=new Panel(kind,.85);
    for(const [x,y] of [[0,0],[20,45],[40,50],[41,-50],[-20,60],[0,64]])assert.equal(engine.panel.contains({x:x*size,y:y*size}),standard.contains({x,y}),'boundary geometry scales in both dimensions');
    const restored=GrowthEngine.fromStudy(engine.serialize());assert.equal(restored.panel.width,engine.panel.width);assert.equal(restored.panel.height,engine.panel.height);
  }
  const small=throughBlossoms(new GrowthEngine({pattern:'ginkgo',aspect:.85,cell:.8})),large=throughBlossoms(new GrowthEngine({pattern:'ginkgo',aspect:.85,canvasSize:2,cell:.8}));
  const smallFlowers=small.events.filter(e=>e.flower),largeFlowers=large.events.filter(e=>e.flower);
  assert.equal(largeFlowers.length,smallFlowers.length);
  for(let i=0;i<smallFlowers.length;i++){
    const a=smallFlowers[i].flower,b=largeFlowers[i].flower;
    assert.equal(b.radius,a.radius,'canvas enlargement does not enlarge flowers');
    assert.equal(b.center.x,a.center.x*2);assert.equal(b.center.y,a.center.y*2);
  }
  assert.ok(studySVG(large).includes('viewBox="-91 -136 182 272"'),'SVG exports the complete larger canvas');
  assert.equal(large.serialize().settings.canvasSize,2);
  const original=JSON.stringify(large.serialize()),scene=await makeHeadlessScene();
  scene.update(large,{heatmap:true,tree:true},null,{mode:'flat',depth:1,surface:'plane',motifDetail:2});scene.view(false);
  assert.equal(scene.base.children[0].geometry.parameters.height,272);assert.equal(scene.base.children[0].geometry.parameters.width,182);
  assert.equal(scene.fieldTexture.image.height,large.ny);assert.equal(scene.fieldTexture.image.width,large.nx);
  const maxY=Math.max(...scene.treeStats.leaves.map(c=>c.max[1])),minY=Math.min(...scene.treeStats.leaves.map(c=>c.min[1]));assert.equal(maxY,130);assert.equal(minY,-130);
  scene.camera.updateMatrixWorld();for(const x of [-91,91])for(const y of [-136,136]){
    const p=new THREE.Vector3(x,y,0).project(scene.camera);assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>-1&&p.z<1,'fit view contains all paper corners');
  }
  assert.equal(scene.controls.minDistance,95,'large canvases still allow close inspection at the same motif size');
  assert.ok(scene.art.children.length<40,'flat engraved artwork is batched');
  const flower=largeFlowers[0].flower;scene.ray.ray.origin.set(flower.center.x,flower.center.y,50);scene.ray.ray.direction.set(0,0,-1);
  assert.equal(scene.pickStudy().eventId,largeFlowers[0].id,'batched planar motifs retain picking IDs');
  const originalArt=scene.art.children[0];scene.update(large,{},null,{mode:'flat',depth:1,surface:'plane',motifDetail:3});assert.notEqual(scene.art.children[0],originalArt,'detail changes rebuild only display geometry');
  assert.equal(JSON.stringify(large.serialize()),original);scene.dispose();
  const a=surfaceTileGeometry(THREE,'vase',small.panel,3),b=surfaceTileGeometry(THREE,'vase',large.panel,3);
  assert.equal(a.attributes.position.count,b.attributes.position.count,'a larger chart does not over-tessellate the same vase');a.dispose();b.dispose();
  return ['canvas size expands both dimensions and grid coverage, with unchanged flower radii','large domains round trip and export at their real dimensions','paper, heatmap, adaptive overlay and fit camera cover the full canvas','flat batching preserves picking; motif detail leaves growth untouched'];
}
export function runMotifVariantTests() {
  const flowers=['rosette','bluebell','lotus','chrysanthemum','iris','bud','ginkgo','rose','bellflower','starflower','seedpod','palmette','microfloret','seedcluster'];
  const motifs=flowers.map(variant=>({kind:'flower',variant,center:{x:0,y:0},radius:5,angle:.2}));
  for(const kind of ['leaf','willow','accent','drop','fern','acanthus'])motifs.push(leafShape({x:0,y:0},.8,8,.24,.2,kind));
  for(const motif of motifs){
    const plain=motifGeometry(motif,'iris',1),engraved=motifGeometry(motif,'iris',2),ornate=motifGeometry(motif,'iris',3);
    assert.ok(engraved.length>plain.length,`${motif.variant||motif.kind} has an engraved variant`);assert.ok(ornate.length>engraved.length,'ornate adds finer detail');
    assert.deepEqual(ornate.filter(p=>p.fill),plain.filter(p=>p.fill),'detail preserves the filled silhouette and petal levels');
    assert.ok(ornate.every(p=>p.points.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))));
  }
  return ['every flower, bud, capsule, leaf and accent has clean, engraved and ornate variants','engraving preserves silhouettes, collision data and petal layers'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('canvas.test.mjs'))console.log([...await runCanvasTests(),...runMotifVariantTests()].join('\n'));
