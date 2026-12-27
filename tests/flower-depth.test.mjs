import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {motifGeometry} from '../src/motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';

export function checkFlowerDepthPrecision(near,far,canvasSize=1) {
  const motif={kind:'flower',variant:'rosette',center:{x:0,y:0},radius:4};
  const profile=motifProfile(motif,reliefProfile('flat',1,canvasSize));
  const base=motifSurface(motif,profile,0)(0,0),levels=2**24-1;
  for(const angle of [0,55,75]){
    const camera=new THREE.PerspectiveCamera(36,1,near,far),a=angle*Math.PI/180;
    camera.position.set(0,-430*canvasSize*Math.sin(a),430*canvasSize*Math.cos(a));camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const depth=z=>Math.round((new THREE.Vector3(0,0,z).project(camera).z*.5+.5)*levels);
    assert.ok(depth(base)-depth(base+profile.layerStep)>=5,'flower layers need distinct depth values at maximum zoom distance');
    assert.ok(depth(base)-depth(base+profile.outlineGap)>=2,'ink must resolve above its fill even in an oblique view');
  }
}

export function runFlowerDepthTests(variants=['rosette','bluebell','lotus','chrysanthemum']) {
  const results=[];
  for(const variant of variants){
    for(const radius of [3,8]){
    const motif={kind:'flower',variant,center:{x:13,y:-7},radius,angle:.27},parts=motifGeometry(motif,'layered');
    for(const [mode,height] of [['flat',1],['relief',.4],['relief',2],['floating',1]]){
      const profile=motifProfile(motif,reliefProfile(mode,height));
      const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),meshes=[];
      for(let layer=0;layer<parts.length;layer++){
        const part=parts[layer],surface=motifSurface(motif,profile,part.layer);
        if(!part.fill)continue;
        const geometry=motifMeshGeometry(THREE,part.points,profile,surface),mesh=new THREE.Mesh(geometry,material);
        mesh.updateMatrixWorld();meshes.push(mesh);
        if(part.stroke)for(const p of part.points){
          const ink=surface(p.x,p.y)+profile.bevelThickness+profile.outlineGap;
          assert.ok(ink>surface(p.x,p.y)+profile.bevelThickness,'outline stays above the bevel at every height');
        }
      }
      const samples=[];
      for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=36)samples.push({x:motif.center.x+x*motif.radius/6,y:motif.center.y+y*motif.radius/6});
      for(const part of parts){
        const x=part.points.reduce((s,p)=>s+p.x,0)/part.points.length,y=part.points.reduce((s,p)=>s+p.y,0)/part.points.length;
        for(const dx of [-.025,0,.025])for(const dy of [-.025,0,.025])samples.push({x:x+dx*radius,y:y+dy*radius});
      }
      for(let i=0;i<16;i++)samples.push({x:motif.center.x+Math.cos(i*Math.PI/8)*radius*.16,y:motif.center.y+Math.sin(i*Math.PI/8)*radius*.16});
      const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,100);let overlaps=0;
      for(const p of samples){
        ray.ray.origin.set(p.x,p.y,50);let previousTop=-Infinity;
        for(const mesh of meshes){
          const hits=ray.intersectObject(mesh,false);if(!hits.length)continue;
          const top=hits[0].point.z,bottom=hits.at(-1).point.z;
          if(Number.isFinite(previousTop)){
            assert.ok(bottom>previousTop+1e-4,`${variant}/${mode}/${height}: overlapping flower solids at (${p.x}, ${p.y}), gap ${bottom-previousTop}`);overlaps++;
          }
          previousTop=top;
        }
      }
      assert.ok(overlaps>5,`${variant}: test must sample overlapping petals and centers`);
      for(const mesh of meshes)mesh.geometry.dispose();material.dispose();
    }
    }
    results.push(`${variant}: petals and centers stay separated in flat, low/high relief, and floating views`);
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('flower-depth.test.mjs'))console.log(runFlowerDepthTests().join('\n'));
