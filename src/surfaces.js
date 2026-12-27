// Parametric display surfaces. Layout, collision checks and growth stay in XY.
import {refineSurface} from './relief.js';
import {updateGeometryBounds} from './geometry.js';
const TAU=Math.PI*2;
export const SURFACES={plane:'Flat panel',vase:'Ceramic vase',mobius:'Möbius strip'};
export const MOBIUS_HALF_THICKNESS=.38;
export function vaseProfile(v) {
  const belly=Math.exp(-(((v-.36)/.27)**2)),lip=Math.exp(-(((v-1)/.07)**2)),foot=Math.exp(-((v/.07)**2));
  return {radius:14+18*belly+4*lip+3*foot,
    slope:-36*(v-.36)/(.27*.27)*belly-8*(v-1)/(.07*.07)*lip-6*v/(.07*.07)*foot};
}
export function surfaceFrame(kind,u,v) {
  const a=TAU*u,s=Math.sin(a),c=Math.cos(a);
  if(kind==='vase'){
    const {radius:r,slope}=vaseProfile(v),length=Math.hypot(130,slope);
    return {point:{x:r*s,y:(v-.5)*130,z:r*c},normal:{x:130*s/length,y:-slope/length,z:130*c/length}};
  }
  if(kind==='mobius'){
    const half=a*.5,sh=Math.sin(half),ch=Math.cos(half),w=(v-.5)*46,r=46+w*ch,dr=-w*.5*sh;
    const point={x:r*s,y:w*sh,z:r*c};
    // Chart x runs across the strip and chart y runs around the loop.
    const dx={x:ch*s,y:sh,z:ch*c},dy={x:dr*s+r*c,y:w*.5*ch,z:dr*c-r*s};
    const n={x:dx.y*dy.z-dx.z*dy.y,y:dx.z*dy.x-dx.x*dy.z,z:dx.x*dy.y-dx.y*dy.x},length=Math.hypot(n.x,n.y,n.z);
    return {point,normal:{x:n.x/length,y:n.y/length,z:n.z/length}};
  }
  return {point:{x:u,y:v,z:0},normal:{x:0,y:0,z:1}};
}
export function chartUV(kind,p,panel,repeats=3,tile=0) {
  const x=p.x/panel.width+.5,y=p.y/panel.height+.5;
  return kind==='mobius'?{u:(y+tile)/repeats,v:x}:{u:(x+tile)/repeats,v:y};
}
export function wrapPoint(kind,p,panel,repeats=3,tile=0,side=1) {
  if(kind==='plane')return {...p};
  const uv=chartUV(kind,p,panel,repeats,tile),frame=surfaceFrame(kind,uv.u,uv.v);
  const lift=kind==='mobius'?side*(MOBIUS_HALF_THICKNESS+(p.z||0)):(p.z||0);
  return {x:frame.point.x+frame.normal.x*lift,y:frame.point.y+frame.normal.y*lift,z:frame.point.z+frame.normal.z*lift};
}
export function panelPoint(uv,panel) {return {x:(uv.x-.5)*panel.width,y:(uv.y-.5)*panel.height,z:0};}

export function warpGeometry(THREE,geometry,kind,panel,repeats,tile=0,side=1,{mesh=true,refine=false,bounds=true}={}) {
  if(refine&&mesh)geometry=refineSurface(THREE,geometry,.85);
  const position=geometry.attributes.position,uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const p={x:position.getX(i),y:position.getY(i),z:position.getZ(i)};
    uv[i*2]=p.x/panel.width+.5;uv[i*2+1]=p.y/panel.height+.5;
    const q=wrapPoint(kind,p,panel,repeats,tile,side);position.setXYZ(i,q.x,q.y,q.z);
  }
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  delete geometry.userData.maxPlanarEdge;
  if(mesh)geometry.computeVertexNormals();
  // Cached pieces are combined before display; only the final batch needs
  // culling/picking bounds. Never leave inherited pre-warp bounds on a piece.
  geometry.boundingBox=null;geometry.boundingSphere=null;
  return bounds?updateGeometryBounds(THREE,geometry):geometry;
}
export function surfaceTileGeometry(THREE,kind,panel,repeats,tile=0,side=1,lift=0) {
  // Canvas size changes chart coordinates, not the physical support surface.
  const chartScale=panel.height/130;
  const geometry=new THREE.PlaneGeometry(panel.width,panel.height,Math.ceil(panel.width/(.85*chartScale)),Math.ceil(panel.height/(.85*chartScale)));
  geometry.translate(0,0,lift);
  return warpGeometry(THREE,geometry,kind,panel,repeats,tile,side);
}
export function surfaceEdgeGeometry(THREE,kind,v,lower,upper) {
  const positions=[],indices=[];
  for(let i=0;i<=192;i++){
    const {point:p,normal:n}=surfaceFrame(kind,i/192,v);
    for(const z of [lower,upper])positions.push(p.x+n.x*z,p.y+n.y*z,p.z+n.z*z);
    if(i)indices.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
function weldSurfaceVertices(THREE,geometry) {
  if(geometry.index)return geometry;
  const p=geometry.attributes.position,positions=[],indices=new Uint32Array(p.count),lookup=new Map();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=`${Math.round(x*1e5)},${Math.round(y*1e5)},${Math.round(z*1e5)}`;
    let index=lookup.get(key);
    if(index===undefined){index=positions.length/3;lookup.set(key,index);positions.push(x,y,z);}
    indices[i]=index;
  }
  const compact=new THREE.BufferGeometry();compact.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));compact.setIndex(new THREE.BufferAttribute(indices,1));
  compact.userData={...geometry.userData};geometry.dispose();return compact;
}
export function wrapGroup(THREE,group,kind,panel,repeats,{bothSides=kind==='mobius',bounds=true}={}) {
  if(kind==='plane')return;
  const objects=[...group.children],identity=new THREE.Matrix4();group.clear();
  for(const object of objects){
    object.updateMatrix();let source=object.geometry;
    // Neither pre-warp bounds nor normals survive the deformation. Avoid
    // recomputing them while baking a transform that is usually the identity.
    source.boundingBox=null;source.boundingSphere=null;source.deleteAttribute('normal');
    if(!object.matrix.equals(identity))source.applyMatrix4(object.matrix);
    if(object.isMesh)source=weldSurfaceVertices(THREE,refineSurface(THREE,source,.85*panel.height/130));
    else if(object.isLine){
      const positions=source.attributes.position,points=[];
      for(let i=0;i<positions.count-1;i+=object.isLineSegments?2:1){
        const a=new THREE.Vector3().fromBufferAttribute(positions,i),b=new THREE.Vector3().fromBufferAttribute(positions,i+1),n=Math.max(1,Math.ceil(a.distanceTo(b)/1.2));
        if(!object.isLineSegments&&i===0)points.push(a);
        for(let j=1;j<=n;j++){if(object.isLineSegments)points.push(a.clone().lerp(b,(j-1)/n));points.push(a.clone().lerp(b,j/n));}
      }
      source.dispose();source=new THREE.BufferGeometry().setFromPoints(points);
    }
    for(let tile=0;tile<repeats;tile++)for(const side of (bothSides?[1,-1]:[1])){
      const copy=object.clone();copy.position.set(0,0,0);copy.rotation.set(0,0,0);copy.scale.set(1,1,1);copy.updateMatrix();
      copy.geometry=warpGeometry(THREE,source.clone(),kind,panel,repeats,tile,side,{mesh:!!object.isMesh,bounds});
      // clear() owns per-object diagnostic materials, so each copy must own one.
      if(copy.userData.ownMaterial)copy.material=object.material.clone();
      copy.userData.panelUV=true;copy.userData.tile=tile;copy.userData.surfaceSide=side;
      if(copy.isLine&&copy.material.isLineDashedMaterial)copy.computeLineDistances();
      group.add(copy);
    }
    source.dispose();if(object.userData.ownMaterial)object.material.dispose();
  }
}

// Repetition should not multiply thousands of draw calls. Keep the event ID
// per triangle so the combined meshes remain individually inspectable.
export function batchArtwork(THREE,group,{disposeSources=true}={}) {
  const batches=new Map();
  for(const object of group.children){
    const key=[object.material.uuid,object.renderOrder,object.castShadow,object.receiveShadow].join(':');
    if(!batches.has(key))batches.set(key,[]);batches.get(key).push(object);
  }
  group.clear();
  for(const objects of batches.values()){
    const count=objects.reduce((n,o)=>n+o.geometry.attributes.position.count,0),indexCount=objects.reduce((n,o)=>n+(o.geometry.index?.count||o.geometry.attributes.position.count),0);
    const positions=new Float32Array(count*3),normals=new Float32Array(count*3),uvs=new Float32Array(count*2),events=new Float32Array(count),indices=new Uint32Array(indexCount);let at=0,face=0;
    for(const object of objects){
      const {geometry:g}=object,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      positions.set(p.array,at*3);normals.set(n.array,at*3);if(uv)uvs.set(uv.array,at*2);
      if(g.attributes.eventId)events.set(g.attributes.eventId.array,at);else events.fill(object.userData.eventId,at,at+p.count);
      for(let j=0,total=g.index?.count||p.count;j<total;j++)indices[face++]=at+(g.index?g.index.getX(j):j);
      at+=p.count;
      if(disposeSources)g.dispose();
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geometry.setAttribute('eventId',new THREE.BufferAttribute(events,1));geometry.setIndex(new THREE.BufferAttribute(indices,1));updateGeometryBounds(THREE,geometry);
    const first=objects[0],mesh=new THREE.Mesh(geometry,first.material);mesh.renderOrder=first.renderOrder;mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.userData.panelUV=true;group.add(mesh);
  }
}
