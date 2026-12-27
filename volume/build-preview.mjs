// CPU previews of the actual 3D meshes, including upper/underside vertex colors.
import * as THREE from '../vendor/three/build/three.module.js';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {generateVolume} from './engine.js';
import {expandMotif} from './motifs.js';
import {V,unit} from './math.js';
import {buildPlant,buildSupport,PALETTES} from './geometry.js';
import {renderSurfacePreview} from './render-preview.mjs';

const themeSettings=theme=>({seed:23641,theme,style:'nouveau',orientation:'radial',fill:26,space:'central',opening:22,tiers:{large:{amount:100,detail:2,variation:25},medium:{amount:75,detail:1,variation:35},fine:{amount:45,detail:1,variation:45}}});

export async function buildVolumePreviews(names=null){
  await mkdir(new URL('./previews/',import.meta.url),{recursive:true});const outputs=[];
  for(const [name,settings,palette,eye] of [
    ['ellipsoid',{seed:23641},'dusk',[110,65,123]],
    ...['hydrangea','meadow','flemish'].map(theme=>[`theme-${theme}`,themeSettings(theme),`photo-${theme}`,[100,85,130]]),
    ...['upright','twofold','radial'].flatMap(orientation=>[['front',[100,85,130]],['opposite',[-100,85,-130]]].map(([view,eye])=>[`orientation-${orientation}-${view}`,{...themeSettings('flemish'),orientation},'photo-flemish',eye])),
    ['framework',{seed:23641},'dusk',[110,65,123]],
    ['twin-columns',{seed:23641,space:'twin',shape:'box',style:'nouveau',fill:30},'dusk',[105,85,120]],
    ['box-moderate',{seed:23641,shape:'box',fill:22},'meadow',[121,75,136]],
    ['box-dense',{seed:23641,shape:'box',fill:60},'meadow',[121,75,136]],
    ['undersides',{seed:23641,fill:22},'dusk',[90,-76,120]],
    ['nouveau',{seed:23641,style:'nouveau'},'dusk',[110,65,123]]
  ]){
    if(names&&!names.includes(name))continue;
    const start=performance.now();let study;const final=generateVolume(settings,{onStage:s=>{if(name==='framework'&&s.stage==='framework')study=structuredClone(s);}});study??=final;const scene=new THREE.Scene(),plant=buildPlant(THREE,study,palette);scene.background=new THREE.Color(PALETTES[palette].background);scene.add(plant);if(name!=='undersides')scene.add(buildSupport(THREE,palette,study.boundary));
    for(const opening of study.openings||[]){const points=[],h=study.boundary.half;for(const y of [-h.y,0,h.y])for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;points.push(new THREE.Vector3(opening.x+Math.cos(a)*opening.radius,y,opening.z+Math.sin(a)*opening.radius),new THREE.Vector3(opening.x+Math.cos(b)*opening.radius,y,opening.z+Math.sin(b)*opening.radius));}for(let i=0;i<8;i++){const a=i*Math.PI/4,x=opening.x+Math.cos(a)*opening.radius,z=opening.z+Math.sin(a)*opening.radius;points.push(new THREE.Vector3(x,-h.y,z),new THREE.Vector3(x,h.y,z));}scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#87795a',transparent:true,opacity:.30})));}
    if(settings.shape==='box')scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(study.boundary.half.x*2,study.boundary.half.y*2,study.boundary.half.z*2)),new THREE.LineBasicMaterial({color:'#7d8b7b',transparent:true,opacity:.35})));
    const camera=new THREE.PerspectiveCamera(42,1,1,700);camera.position.set(...eye);camera.lookAt(0,0,0);
    const path=fileURLToPath(new URL(`./previews/${name}.png`,import.meta.url));await renderSurfacePreview(scene,camera,path,900,900);
    outputs.push({path,ornaments:study.ornaments.length,proxyCoverage:study.stats.proxyCoverage,targetCoverage:study.stats.targetCoverage,vertices:plant.children.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0),ms:Math.round(performance.now()-start)});
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
  return outputs;
}

export async function buildNouveauModelsPreview(){
  const data={branches:[],flowers:[],leaves:[]},families=['rosette','daisy','bells','fern','spray'];
  for(let i=0;i<families.length;i++){const flower=i<2;expandMotif({id:i,tier:'large',family:families[i],style:'nouveau',position:V(i<3?(i-1)*28:(i-3.5)*30,i<3?17:-17,0),radius:12,axis:flower?unit(V(0,.65,.76)):V(0,1,0),roll:flower?0:Math.PI/2,detail:3,variation:.25,seed:23641+i},data);}
  const scene=new THREE.Scene();scene.add(buildPlant(THREE,data,'dusk'));const camera=new THREE.PerspectiveCamera(42,4/3,1,500);camera.position.set(0,33,122);camera.lookAt(0,0,0);
  const path=fileURLToPath(new URL('./previews/nouveau-models.png',import.meta.url));await mkdir(new URL('./previews/',import.meta.url),{recursive:true});await renderSurfacePreview(scene,camera,path,1200,900);scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return {path};
}
