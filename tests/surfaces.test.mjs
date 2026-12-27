import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {surfaceFrame,wrapPoint,surfaceTileGeometry,surfaceEdgeGeometry,warpGeometry,panelPoint,chartUV} from '../src/surfaces.js';
import {motifGeometry} from '../src/motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry} from '../src/relief.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function runSurfaceTests(variants=['rosette','bluebell','lotus','chrysanthemum']) {
  const panel={width:65,height:130};
  for(const kind of ['vase','mobius']){
    for(let i=0;i<=32;i++)for(let j=0;j<=16;j++){
      const {point,normal}=surfaceFrame(kind,i/32,j/16);
      assert.ok(Object.values(point).every(Number.isFinite));assert.ok(Math.abs(Math.hypot(normal.x,normal.y,normal.z)-1)<1e-10);
    }
    for(const v of [0,.2,.5,.9,1]){
      const a=surfaceFrame(kind,1,v),b=surfaceFrame(kind,0,kind==='mobius'?1-v:v);
      assert.ok(distance(a.point,b.point)<1e-10,`${kind} closes at the correct seam`);
      const dot=a.normal.x*b.normal.x+a.normal.y*b.normal.y+a.normal.z*b.normal.z;
      assert.ok(Math.abs(dot-(kind==='mobius'?-1:1))<1e-10,'Möbius reverses its normal at the join');
    }
    for(const side of (kind==='mobius'?[1,-1]:[1])){
      const p={x:7,y:21,z:0},q={...p,z:2},a=wrapPoint(kind,p,panel,3,1,side),b=wrapPoint(kind,q,panel,3,1,side);
      assert.ok(Math.abs(distance(a,b)-2)<1e-10,'relief height is measured along a unit surface normal');
      const geometry=surfaceTileGeometry(THREE,kind,panel,3,1,side),positions=geometry.attributes.position;
      assert.ok([...positions.array,...geometry.attributes.normal.array].every(Number.isFinite));
      assert.ok(geometry.boundingBox.max.z-geometry.boundingBox.min.z>5,'the support is genuinely curved');
      const source=new THREE.PlaneGeometry(6,6,6,6);source.translate(7,21,.4);
      const warped=warpGeometry(THREE,source,kind,panel,3,1,side);
      for(let i=0;i<warped.attributes.position.count;i++){
        const uv={x:warped.attributes.uv.getX(i),y:warped.attributes.uv.getY(i)},plan=panelPoint(uv,panel);
        const expected=wrapPoint(kind,{...plan,z:.4},panel,3,1,side),actual=new THREE.Vector3().fromBufferAttribute(warped.attributes.position,i);
        assert.ok(distance(expected,actual)<1e-5,'picking UVs retain the unwrapped layout coordinates');
      }
      geometry.dispose();warped.dispose();
    }
    const edge=surfaceEdgeGeometry(THREE,kind,1,-.38,.38);assert.ok([...edge.attributes.position.array].every(Number.isFinite));edge.dispose();
  }
  const end=wrapPoint('mobius',{x:12,y:65,z:1.5},panel,1,0,1),start=wrapPoint('mobius',{x:-12,y:-65,z:1.5},panel,1,0,-1);
  assert.ok(distance(end,start)<1e-10,'the thick strip joins the opposite face without a height jump');
  assert.deepEqual(chartUV('vase',{x:0,y:0},panel,3,1),{u:.5,v:.5});
  for(const kind of ['vase','mobius'])for(const variant of variants)for(const [mode,height] of [['flat',1],['relief',.4],['relief',2]]){
    // The flared lip and outer part of the twist are stronger-curvature cases.
    const motif={kind:'flower',variant,center:kind==='vase'?{x:0,y:55}:{x:20,y:10},radius:4,angle:.2};
    const profile=motifProfile(motif,reliefProfile(mode,height)),material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const meshes=motifGeometry(motif).filter(p=>p.fill).map(part=>{
      const source=motifMeshGeometry(THREE,part.points,profile,motifSurface(motif,profile,part.layer));
      const mesh=new THREE.Mesh(warpGeometry(THREE,source,kind,panel,3,1,1,{refine:true}),material);mesh.updateMatrixWorld();return mesh;
    });
    const ray=new THREE.Raycaster(),probes=[];let overlaps=0;
    for(let x=-5;x<=5;x++)for(let y=-5;y<=5;y++)probes.push({x:motif.center.x+x*.6,y:motif.center.y+y*.6,z:0});
    for(const part of motifGeometry(motif).filter(p=>p.fill)){
      const x=part.points.reduce((sum,p)=>sum+p.x,0)/part.points.length,y=part.points.reduce((sum,p)=>sum+p.y,0)/part.points.length;
      for(const dx of [-.08,0,.08])for(const dy of [-.08,0,.08])probes.push({x:x+dx,y:y+dy,z:0});
      for(let i=0;i<part.points.length;i+=Math.max(1,Math.floor(part.points.length/16))){const p=part.points[i];probes.push({x:x+(p.x-x)*.8,y:y+(p.y-y)*.8,z:0});}
    }
    for(let i=0;i<16;i++)probes.push({x:motif.center.x+Math.cos(i*Math.PI/8)*motif.radius*.16,y:motif.center.y+Math.sin(i*Math.PI/8)*motif.radius*.16,z:0});
    for(const p of probes){
      const uv=chartUV(kind,p,panel,3,1),n=surfaceFrame(kind,uv.u,uv.v).normal,q=wrapPoint(kind,p,panel,3,1);
      ray.ray.origin.set(q.x+15*n.x,q.y+15*n.y,q.z+15*n.z);ray.ray.direction.set(-n.x,-n.y,-n.z);let previousTop=Infinity;
      for(const mesh of meshes){const hits=ray.intersectObject(mesh);if(!hits.length)continue;
        if(Number.isFinite(previousTop)){assert.ok(hits.at(-1).distance<previousTop-1e-5,`${kind}/${variant}/${mode}: curved flower layers must remain separated`);overlaps++;}
        previousTop=hits[0].distance;
      }
    }
    assert.ok(overlaps>5,`${kind}/${variant}/${mode}: test must sample overlapping petals and centers (${overlaps} hits)`);for(const mesh of meshes)mesh.geometry.dispose();material.dispose();
  }
  return ['vase seam closes and Möbius seam flips width and normal','relief follows unit normals on both faces','curved geometry is finite and retains picking coordinates','Möbius thickness and relief join the opposite face','flower depth ordering survives bending at the vase lip and Möbius twist'];
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('surfaces.test.mjs'))console.log(runSurfaceTests().join('\n'));
