import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildPlant,buildSupport,recolorPlant,unpackPlant,PALETTES} from './geometry.js';
import {spatialFromStudy,insideVolume,V} from './engine.js';
import {demandLoop} from './scheduler.js';
import {openingClearance} from './structure.js';

export class VolumeViewer{
  constructor(container){
    this.container=container;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(PALETTES.dusk.background);this.camera=new THREE.PerspectiveCamera(42,1,1,700);this.camera.position.set(100,65,110);
    this.renderer=new THREE.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;
    container.append(this.renderer.domElement);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.target.set(0,0,0);this.controls.minDistance=25;this.controls.maxDistance=500;
    this.scene.add(new THREE.HemisphereLight(0xfff8ea,0x71899a,1.9));
    this.key=new THREE.DirectionalLight(0xfff1d9,3.2);this.key.position.set(-60,115,65);this.key.castShadow=true;this.key.shadow.mapSize.set(2048,2048);
    Object.assign(this.key.shadow.camera,{left:-90,right:90,top:90,bottom:-90,near:1,far:300});this.key.shadow.camera.updateProjectionMatrix();this.key.shadow.bias=-.00015;this.key.shadow.normalBias=.035;this.key.shadow.radius=4;this.scene.add(this.key);
    const fill=new THREE.DirectionalLight(0xdce9ff,.9);fill.position.set(65,40,-55);this.scene.add(fill);
    this.loop=demandLoop({update:()=>this.controls.update(),render:()=>this.renderer.render(this.scene,this.camera)});
    this.change=()=>this.loop.invalidate();this.controls.addEventListener('change',this.change);
    this.restore=()=>{this.renderer.shadowMap.needsUpdate=true;this.loop.invalidate();};this.renderer.domElement.addEventListener('webglcontextrestored',this.restore);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(container);this.resize();
    this.flags={envelope:true,framework:false,structure:false,slice:false,height:0};this.palette='dusk';
  }
  release(object){if(!object)return;this.scene.remove(object);object.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});}
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);this.loop.invalidate();}
  setStudy(study,palette=this.palette,fit=false,packedMeshes=null){
    const changed=this.study!==study,colors=PALETTES[palette]||PALETTES.dusk;
    if(!changed&&this.plant){recolorPlant(THREE,this.plant,palette);this.palette=palette;this.scene.background=new THREE.Color(colors.background);this.updateDiagnostics(this.flags);if(fit)this.fit();this.loop.invalidate();return;}
    const plant=packedMeshes?unpackPlant(THREE,packedMeshes,palette):buildPlant(THREE,study,palette),support=buildSupport(THREE,palette,study.boundary);
    this.study=study;this.palette=palette;this.release(this.plant);this.release(this.support);this.plant=plant;this.support=support;this.scene.add(this.plant,this.support);this.scene.background=new THREE.Color(colors.background);
    if(changed){this.hash=null;this.release(this.bounds);this.bounds=null;this.release(this.skeleton);this.skeleton=null;this.release(this.frameworkSkeleton);this.frameworkSkeleton=null;this.release(this.slice);this.slice=null;}
    this.renderer.shadowMap.needsUpdate=true;this.updateDiagnostics(this.flags);if(fit)this.fit();this.loop.invalidate();
  }
  fit(){
    const tangent=Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2)),half=this.study?.boundary.half||{x:36,y:44,z:36},back=new THREE.Vector3(.77,.65,1).normalize(),right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),back).normalize(),up=new THREE.Vector3().crossVectors(back,right);let distance=60;
    for(const x of [-half.x,half.x])for(const y of [-half.y-3,half.y])for(const z of [-half.z,half.z]){const p=new THREE.Vector3(x,y,z),depth=p.dot(back);distance=Math.max(distance,depth+Math.abs(p.dot(right))/(tangent*this.camera.aspect),depth+Math.abs(p.dot(up))/tangent);}distance*=1.06;
    this.controls.enableDamping=false;this.controls.update();this.controls.target.set(0,0,0);this.camera.position.copy(back.multiplyScalar(distance));
    this.controls.maxDistance=Math.max(320,distance*1.7);this.camera.far=Math.max(700,distance*3);this.camera.updateProjectionMatrix();this.controls.update();this.controls.enableDamping=true;this.loop.invalidate();
  }
  envelope(){
    const points=[],{half:h,shape}=this.study.boundary,line=(a,b)=>points.push(new THREE.Vector3(...a),new THREE.Vector3(...b));
    if(shape==='box'){
      for(const x of [-h.x,h.x])for(const y of [-h.y,h.y])line([x,y,-h.z],[x,y,h.z]);
      for(const x of [-h.x,h.x])for(const z of [-h.z,h.z])line([x,-h.y,z],[x,h.y,z]);
      for(const y of [-h.y,h.y])for(const z of [-h.z,h.z])line([-h.x,y,z],[h.x,y,z]);
    }else if(shape==='cylinder'){
      for(const y of [-h.y,0,h.y])for(let i=0;i<64;i++){const a=i*Math.PI/32,b=(i+1)*Math.PI/32;line([Math.cos(a)*h.x,y,Math.sin(a)*h.z],[Math.cos(b)*h.x,y,Math.sin(b)*h.z]);}
      for(let i=0;i<8;i++){const a=i*Math.PI/4;line([Math.cos(a)*h.x,-h.y,Math.sin(a)*h.z],[Math.cos(a)*h.x,h.y,Math.sin(a)*h.z]);}
    }else{
      for(const t of [-.67,-.33,0,.33,.67])for(let i=0;i<64;i++){const a=i*Math.PI/32,b=(i+1)*Math.PI/32,r=Math.sqrt(1-t*t);line([Math.cos(a)*h.x*r,t*h.y,Math.sin(a)*h.z*r],[Math.cos(b)*h.x*r,t*h.y,Math.sin(b)*h.z*r]);}
      for(let j=0;j<4;j++)for(let i=0;i<64;i++){const a=i*Math.PI/32,b=(i+1)*Math.PI/32,phi=j*Math.PI/4;line([Math.cos(a)*Math.cos(phi)*h.x,Math.sin(a)*h.y,Math.cos(a)*Math.sin(phi)*h.z],[Math.cos(b)*Math.cos(phi)*h.x,Math.sin(b)*h.y,Math.cos(b)*Math.sin(phi)*h.z]);}
    }
    for(const opening of this.study.openings||[]){for(const y of [-h.y,0,h.y])for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;line([opening.x+Math.cos(a)*opening.radius,y,opening.z+Math.sin(a)*opening.radius],[opening.x+Math.cos(b)*opening.radius,y,opening.z+Math.sin(b)*opening.radius]);}for(let i=0;i<8;i++){const a=i*Math.PI/4,x=opening.x+Math.cos(a)*opening.radius,z=opening.z+Math.sin(a)*opening.radius;line([x,-h.y,z],[x,h.y,z]);}}
    return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x7d8b7b,transparent:true,opacity:.24,depthWrite:false}));
  }
  structure(frameworkOnly=false){const points=[];for(const b of this.study.branches){if(frameworkOnly&&b.role!=='framework')continue;for(let i=1;i<b.path.length;i++)for(const p of [b.path[i-1],b.path[i]])points.push(new THREE.Vector3(p.x,p.y,p.z));}return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x326f73}));}
  clearanceSlice(height){
    this.hash??=spatialFromStudy(this.study);const n=48,h=this.study.boundary.half,geometry=new THREE.PlaneGeometry(h.x*2.1,h.z*2.1,n,n);geometry.rotateX(-Math.PI/2);geometry.translate(0,height/100*h.y,0);
    const p=geometry.attributes.position,colors=[],near=new THREE.Color('#408b9a'),far=new THREE.Color('#e6c47b');
    for(let i=0;i<p.count;i++){const point=V(p.getX(i),p.getY(i),p.getZ(i)),value=Math.max(0,Math.min(1,this.hash.clearance(point,8)/8)),color=near.clone().lerp(far,value);if(!insideVolume(point,this.study.settings))color.set('#929f96');else if(openingClearance(point,this.study.openings||[])<0)color.set('#e6e3d6');colors.push(color.r,color.g,color.b);}
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.44,depthWrite:false,side:THREE.DoubleSide}));
  }
  updateDiagnostics(flags){
    const previous=this.flags;this.flags={...flags};if(!this.study)return;
    if(flags.envelope&&!this.bounds){this.bounds=this.envelope();this.scene.add(this.bounds);}if(this.bounds)this.bounds.visible=flags.envelope;
    if(flags.structure&&!this.skeleton){this.skeleton=this.structure();this.scene.add(this.skeleton);}if(this.skeleton)this.skeleton.visible=flags.structure&&!flags.framework;
    if(flags.framework&&!this.frameworkSkeleton){this.frameworkSkeleton=this.structure(true);this.scene.add(this.frameworkSkeleton);}if(this.frameworkSkeleton)this.frameworkSkeleton.visible=!!flags.framework;
    this.plant.visible=!(flags.structure||flags.framework);
    if(flags.slice&&(!this.slice||previous.height!==flags.height)){this.release(this.slice);this.slice=this.clearanceSlice(flags.height);this.scene.add(this.slice);}if(this.slice)this.slice.visible=flags.slice;
    if(previous.structure!==flags.structure||previous.framework!==flags.framework)this.renderer.shadowMap.needsUpdate=true;this.loop.invalidate();
  }
  cameraState(){return {position:this.camera.position.toArray(),target:this.controls.target.toArray()};}
  dispose(){this.observer.disconnect();this.controls.removeEventListener('change',this.change);this.controls.dispose();this.loop.dispose();this.renderer.domElement.removeEventListener('webglcontextrestored',this.restore);for(const object of [this.plant,this.support,this.bounds,this.skeleton,this.frameworkSkeleton,this.slice])this.release(object);this.key.shadow.dispose();this.renderer.dispose();}
}
