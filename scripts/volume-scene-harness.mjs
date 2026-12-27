// Exercise the real volume scene and controls without a browser or WebGL context.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import * as THREE from '../vendor/three/build/three.module.js';
import {demandLoop} from '../volume/scheduler.js';

export async function makeHeadlessVolumeViewer(){
  const root=new URL('../',import.meta.url),file=path=>new URL(path,root).href,scratch=new URL('tmp/volume-viewer/',root);
  await mkdir(scratch,{recursive:true});
  const controlsSource=(await readFile(new URL('vendor/three/examples/jsm/controls/OrbitControls.js',root),'utf8'))
    .replace(/from 'three'/g,`from '${file('vendor/three/build/three.module.js')}'`);
  await writeFile(new URL('OrbitControls.mjs',scratch),controlsSource);
  const viewerSource=(await readFile(new URL('volume/viewer.js',root),'utf8'))
    .replace("from 'three'",`from '${file('vendor/three/build/three.module.js')}'`)
    .replace("from 'three/addons/controls/OrbitControls.js'",`from '${new URL('OrbitControls.mjs',scratch).href}'`)
    .replace(/from '\.\/(.*?)'/g,(_,path)=>`from '${file('volume/'+path)}'`);
  await writeFile(new URL('viewer.mjs',scratch),viewerSource);
  const {VolumeViewer}=await import(new URL('viewer.mjs',scratch).href),{OrbitControls}=await import(new URL('OrbitControls.mjs',scratch).href);
  const viewer=Object.create(VolumeViewer.prototype),frames=new Map();let sequence=0,renders=0;
  const camera=new THREE.PerspectiveCamera(42,1.3,1,700);camera.position.set(100,65,110);
  const rootNode={addEventListener(){},removeEventListener(){}};
  const canvas={style:{},clientWidth:900,clientHeight:700,addEventListener(){},removeEventListener(){},getRootNode:()=>rootNode};
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;
  Object.assign(viewer,{camera,controls,scene:new THREE.Scene(),container:{clientWidth:900,clientHeight:700},
    flags:{envelope:false,structure:false,slice:false,height:0},palette:'dusk',key:new THREE.DirectionalLight(),
    renderer:{shadowMap:{},render(){renders++;},setSize(){},dispose(){},domElement:canvas},
    observer:{disconnect(){}},restore:()=>{}});
  viewer.loop=demandLoop({update:()=>controls.update(),render:()=>viewer.renderer.render(viewer.scene,camera),
    request:callback=>{frames.set(++sequence,callback);return sequence;},cancel:id=>frames.delete(id)});
  viewer.change=()=>viewer.loop.invalidate();controls.addEventListener('change',viewer.change);
  const settle=()=>{let count=0;while(frames.size){if(++count>300)throw new Error('Volume camera did not settle');const [id,callback]=frames.entries().next().value;frames.delete(id);callback(count*16);}return count;};
  return {viewer,frames,settle,get renders(){return renders;}};
}
