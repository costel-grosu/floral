import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {generateVolume} from '../volume/engine.js';
import {makeHeadlessVolumeViewer} from '../scripts/volume-scene-harness.mjs';

export async function runVolumeSceneTests(){
  const harness=await makeHeadlessVolumeViewer(),{viewer,frames,settle}=harness;
  const study=generateVolume({seed:23641}),serialized=JSON.stringify(study);let disposed=false;
  try{
    viewer.setStudy(study,'dusk',true);assert.ok(viewer.plant.children.length);settle();assert.equal(frames.size,0);
    viewer.controls._rotateLeft(.25);viewer.controls.update();assert.ok(settle()>1,'Real orbit damping schedules additional frames then settles');
    viewer.controls._panOffset.set(3,-2,0);viewer.controls.update();settle();assert.equal(frames.size,0);
    viewer.resize();assert.equal(frames.size,1);settle();
    const vertex=new THREE.Vector3();
    for(const aspect of [.65,1,1.8]){
      viewer.camera.aspect=aspect;viewer.camera.updateProjectionMatrix();viewer.fit();settle();viewer.camera.updateMatrixWorld(true);
      viewer.plant.updateMatrixWorld(true);
      viewer.plant.traverse(object=>{const positions=object.geometry?.attributes.position;if(!positions)return;
        for(let i=0;i<positions.count;i++){vertex.fromBufferAttribute(positions,i).applyMatrix4(object.matrixWorld).project(viewer.camera);
          assert.ok(Math.abs(vertex.x)<1&&Math.abs(vertex.y)<1&&Math.abs(vertex.z)<1,`Fit keeps the actual plant in view at aspect ${aspect}`);}
      });
    }
    viewer.updateDiagnostics({...viewer.flags,envelope:true,structure:true,slice:true});settle();
    assert.ok(viewer.bounds?.visible);assert.ok(viewer.skeleton?.visible);assert.ok(viewer.slice?.visible);assert.equal(viewer.plant.visible,false);
    viewer.updateDiagnostics({...viewer.flags,framework:true});settle();assert.ok(viewer.frameworkSkeleton.visible);assert.equal(viewer.skeleton.visible,false);assert.ok(viewer.frameworkSkeleton.geometry.attributes.position.count<viewer.skeleton.geometry.attributes.position.count);viewer.updateDiagnostics({...viewer.flags,framework:false});settle();assert.equal(viewer.frameworkSkeleton.visible,false);assert.ok(viewer.skeleton.visible);
    const oldSlice=viewer.slice,oldHash=viewer.hash;assert.ok(oldHash);let disposedSlices=0,disposedPlants=0;
    oldSlice.geometry.addEventListener('dispose',()=>disposedSlices++);
    viewer.updateDiagnostics({...viewer.flags});settle();assert.equal(viewer.slice,oldSlice,'Repeated diagnostic updates reuse the sampled slice');
    viewer.updateDiagnostics({...viewer.flags,height:viewer.flags.height+4});settle();assert.notEqual(viewer.slice,oldSlice);assert.equal(disposedSlices,1);assert.equal(viewer.hash,oldHash);
    const oldPlant=viewer.plant;for(const mesh of oldPlant.children)mesh.geometry.addEventListener('dispose',()=>disposedPlants++);
    const oldColor=oldPlant.children[0].geometry.attributes.color.array.slice();
    viewer.setStudy(study,'hydrangea');settle();assert.equal(viewer.plant,oldPlant);assert.equal(disposedPlants,0,'A palette change reuses the finished mesh buffers');assert.equal(viewer.hash,oldHash,'A palette change retains spatial data');
    assert.ok(oldColor.some((value,i)=>value!==oldPlant.children[0].geometry.attributes.color.array[i]),'Recoloring updates vertex colors');
    assert.equal(viewer.plant.visible,false);assert.equal(viewer.bounds.visible,true);assert.equal(viewer.slice.visible,true);
    assert.equal(JSON.stringify(study),serialized,'Presentation edits never mutate the arrangement');
    const next=generateVolume({seed:23642});viewer.setStudy(next,'hydrangea');settle();assert.equal(disposedPlants,oldPlant.children.length);assert.notEqual(viewer.hash,oldHash);assert.equal(viewer.plant.visible,false);assert.equal(viewer.slice.visible,true);
    viewer.updateDiagnostics({...viewer.flags,structure:false,envelope:false,slice:false});settle();assert.equal(viewer.plant.visible,true);assert.equal(viewer.slice.visible,false);assert.equal(frames.size,0);
    viewer.loop.invalidate();viewer.dispose();disposed=true;assert.equal(frames.size,0,'Disposal cancels the last requested frame');
    return ['Real volume meshes and OrbitControls: fit, resize, orbit/pan damping and idle','Diagnostic sampling/cache disposal and persisted flags across palette/regeneration'];
  }finally{if(!disposed)viewer.dispose();}
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('volume-scene.test.mjs'))console.log((await runVolumeSceneTests()).join('\n'));
