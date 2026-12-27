import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../vendor/three/build/three.module.js';
import {PHOTO_PALETTES,PHOTO_MOTIFS,BOTANICAL_MOTIFS,photoMotifGeometry} from '../src/photo-motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';

export async function runPhotoMotifTests({variants=Object.keys({...PHOTO_MOTIFS,...BOTANICAL_MOTIFS})}={}){
  const provenance=JSON.parse((await readFile(new URL('../photos/derived/palette-samples.json',import.meta.url),'utf8')).replace(/^\uFEFF/,''));
  for(const [id,palette] of Object.entries(PHOTO_PALETTES)){
    const sampled=new Set(provenance.find(p=>p.id===id).samples.map(s=>s.hex));
    for(const hex of [...palette.swatches,...Object.values(palette.style),palette.petal,palette.shade,palette.inner,palette.light,palette.center,...(palette.insectBlue?[palette.insectBlue]:[])])assert.ok(sampled.has(hex),`${id}/${hex} was sampled from its reference`);
  }
  const counts=[];
  for(const variant of variants){
    const motif={kind:'flower',variant,center:{x:4,y:-3},radius:7,angle:.37},parts=photoMotifGeometry(motif);
    assert.ok(parts.length>0);assert.ok(parts.every(s=>s.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x-4,p.y+3)<=7+1e-8)),`${variant}: vector parts fit the declared disk`);
    assert.ok(parts.every((s,i)=>!i||s.layer>=parts[i-1].layer),'layer order is stable');
    const zero=photoMotifGeometry({...motif,center:{x:0,y:0},radius:1,angle:0});
    assert.equal(parts.length,zero.length);
    for(let i=0;i<parts.length;i++)for(let j=0;j<parts[i].points.length;j++){
      const p=zero[i].points[j],q=parts[i].points[j],x=4+7*(p.x*Math.cos(.37)-p.y*Math.sin(.37)),y=-3+7*(p.x*Math.sin(.37)+p.y*Math.cos(.37));
      assert.ok(Math.hypot(x-q.x,y-q.y)<1e-9,'translation, size and rotation preserve the motif');
    }
    for(const [mode,height] of [['flat',1],['relief',.4],['relief',2],['floating',1]]){
      const profile=motifProfile(motif,reliefProfile(mode,height));
      const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),meshes=[];
      for(const part of parts.filter(p=>p.fill)){
        const mesh=new THREE.Mesh(motifMeshGeometry(THREE,part.points,profile,motifSurface(motif,profile,part.layer)),material);mesh.updateMatrixWorld();meshes.push(mesh);
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
      }
      const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,100),probes=[];
      for(const part of parts.filter(p=>p.fill)){
        const center=part.points.reduce((c,p)=>({x:c.x+p.x/part.points.length,y:c.y+p.y/part.points.length}),{x:0,y:0});
        for(const dx of [-.035,0,.035])for(const dy of [-.035,0,.035])probes.push({x:center.x+dx,y:center.y+dy});
        // Neighboring florets can intersect near their edges without touching
        // their centers. Probe towards the rim as well as over each cap.
        for(let i=0;i<part.points.length;i+=Math.max(1,Math.floor(part.points.length/8))){const p=part.points[i];for(const t of [.65,.88])probes.push({x:center.x+(p.x-center.x)*t,y:center.y+(p.y-center.y)*t});}
      }
      let overlaps=0;
      for(const p of probes){ray.ray.origin.set(p.x,p.y,50);let previous=-Infinity;
        for(const mesh of meshes){const hits=ray.intersectObject(mesh);if(!hits.length)continue;const top=hits[0].point.z,bottom=hits.at(-1).point.z;
          if(Number.isFinite(previous)){assert.ok(bottom>previous+1e-5,`${variant}/${mode}: filled layers are separated`);overlaps++;}previous=top;
        }
      }
      assert.ok(overlaps>3,`${variant}: overlapping cap layers were sampled`);
      for(const mesh of meshes)mesh.geometry.dispose();material.dispose();
    }
    counts.push({variant,parts:parts.length});
  }
  assert.equal(photoMotifGeometry({variant:'unknown'}),null);
  return {checks:['sampled palette provenance','declared-radius containment and transform invariance','finite flat/raised mesh data and separated cap layers with fine bevels'],motifs:counts};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('photo-motifs.test.mjs'))console.log(await runPhotoMotifTests());
