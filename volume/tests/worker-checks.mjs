import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import * as THREE from '../../vendor/three/build/three.module.js';
import {generateVolume,FAMILIES} from '../engine.js';
import {buildPlant,unpackPlant} from '../geometry.js';
const create=()=>new Worker(new URL('./worker-adapter.mjs',import.meta.url),{type:'module'});
const request=(worker,settings,stages=[])=>new Promise((resolve,reject)=>{worker.once('error',reject);const receive=message=>{if(message.type==='stage'){stages.push(message);return;}worker.off('message',receive);resolve(message);};worker.on('message',receive);worker.postMessage(settings);});
const dispose=plant=>plant.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});

export async function runWorkerTests(){
  const settings={seed:631,shape:'cylinder',style:'nouveau',orientation:'twofold',fill:8,palette:'meadow',families:Object.fromEntries(FAMILIES.map(f=>[f,f==='daisy'])),tiers:{large:{amount:20},medium:{amount:40},fine:{amount:45}}},worker=create();
  try{
    const stages=[],response=await request(worker,settings,stages);assert.equal(response.type,'complete');assert.equal(JSON.stringify(response.study),JSON.stringify(generateVolume(settings)));assert.ok(response.meshes.batches.length>0);assert.deepEqual(stages.map(s=>s.stage),['framework','large','medium']);assert.equal(stages[0].study.ornaments.length,0);assert.ok(stages[0].study.branches.length>0);assert.ok(stages.every(s=>s.meshes.batches.every(b=>b.index.byteLength>0)));
    const direct=buildPlant(THREE,response.study,'meadow'),received=unpackPlant(THREE,response.meshes,'meadow');
    try{assert.equal(received.children.length,direct.children.length);for(let i=0;i<direct.children.length;i++)for(const attribute of ['position','normal','color','underside'])assert.deepEqual(Array.from(received.children[i].geometry.attributes[attribute].array),Array.from(direct.children[i].geometry.attributes[attribute].array));assert.ok(response.meshes.batches.every(b=>b.index.byteLength>0));}finally{dispose(direct);dispose(received);}
    const error=await request(worker,null);assert.equal(error.type,'error');assert.equal(typeof error.message,'string');
  }finally{await worker.terminate();}
  const canceled=create();let replies=0;canceled.on('message',()=>replies++);canceled.postMessage({fill:65,size:48});await canceled.terminate();assert.equal(replies,0,'Terminating the worker cancels its pending job');
  return {passed:3,checks:['actual worker data and transferred mesh equality','worker error message','worker cancellation']};
}
