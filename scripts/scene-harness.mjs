// Load the real scene builder in Node without constructing a WebGL context.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import * as THREE from '../vendor/three/build/three.module.js';
export async function makeHeadlessScene() {
  const root=new URL('../',import.meta.url),file=p=>new URL(p,root).href,scratch=new URL('tmp/performance/',root);
  await mkdir(scratch,{recursive:true});
  const controls=(await readFile(new URL('vendor/three/examples/jsm/controls/OrbitControls.js',root),'utf8')).replace(/from 'three'/g,`from '${file('vendor/three/build/three.module.js')}'`);
  await writeFile(new URL('OrbitControls.mjs',scratch),controls);
  const source=(await readFile(new URL('src/scene.js',root),'utf8')).replace("from 'three'",`from '${file('vendor/three/build/three.module.js')}'`)
    .replace("from 'three/addons/controls/OrbitControls.js'",`from '${new URL('OrbitControls.mjs',scratch).href}'`).replace(/from '\.\/(.*?)'/g,(_,p)=>`from '${file('src/'+p)}'`);
  await writeFile(new URL('scene.mjs',scratch),source);
  const {StudyScene}=await import(new URL('scene.mjs',scratch).href),{OrbitControls}=await import(new URL('OrbitControls.mjs',scratch).href);
  const camera=new THREE.PerspectiveCamera(36,1.2,10,650);camera.position.set(0,0,245);
  const scene=Object.create(StudyScene.prototype);
  Object.assign(scene,{renderer:{shadowMap:{},render(){},setSize(){}},camera,controls:new OrbitControls(camera),scene:new THREE.Scene(),art:new THREE.Group(),base:new THREE.Group(),overlays:new THREE.Group(),materials:{seed:new THREE.MeshBasicMaterial()},ray:new THREE.Raycaster(),plane:new THREE.Plane(new THREE.Vector3(0,0,1),0)});
  scene.scene.add(scene.art,scene.base,scene.overlays);scene.connectRendering(()=>1);return scene;
}
