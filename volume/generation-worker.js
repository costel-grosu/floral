import * as THREE from '../vendor/three/build/three.module.js';
import {generateVolume} from './engine.js';
import {buildPlant,packPlant} from './geometry.js';
self.onmessage=({data})=>{
  try{
    const start=performance.now();
    const send=(study,type)=>{const plant=buildPlant(THREE,study,data.palette),meshes=packPlant(plant,data.palette),buffers=[];for(const batch of meshes.batches){for(const attribute of Object.values(batch.attributes))buffers.push(attribute.array.buffer);buffers.push(batch.index.buffer);}plant.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});self.postMessage({type,stage:study.stage,progress:({framework:.20,large:.45,medium:.70,complete:1})[study.stage],study,meshes,ms:performance.now()-start},buffers);};
    const study=generateVolume(data,{onStage:stage=>send(stage,'stage')});send(study,'complete');
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
