import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildAdaptiveCells} from './spatial-tree.js';
import {motifGeometry,patternStyle} from './motifs.js';
import {reliefProfile,motifProfile,motifSurface,motifMeshGeometry,stemMeshGeometry} from './relief.js';
import {stemWidths} from './strokes.js';
import {updateGeometryBounds} from './geometry.js';
import {reverseMaterial,reverseColor,rebuildReverseArtwork} from './reverse-artwork.js';
import {appearance,paletteColor} from './palette.js';
import {groundMaterial,disposeGround} from './gold-leaf.js';
import {wrapGroup,batchArtwork,surfaceTileGeometry,surfaceEdgeGeometry,surfaceFrame,vaseProfile,panelPoint,MOBIUS_HALF_THICKNESS} from './surfaces.js';

const palette={vine:0x365742,leaf:0x6c8050,seed:0xb18447,outline:0xaeb9a0,target:0xc57948};
export const CAMERA_NEAR=10,CAMERA_FAR=650;
export class StudyScene {
  constructor(container,onPick) {
    this.container=container;this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));this.renderer.setClearColor(0xebece6);
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    container.prepend(this.renderer.domElement);this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(36,1,CAMERA_NEAR,CAMERA_FAR);this.camera.position.set(0,0,245);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.enableRotate=false;
    this.controls.minDistance=95;this.controls.maxDistance=430;this.controls.target.set(0,0,0);
    this.art=new THREE.Group();this.overlays=new THREE.Group();this.base=new THREE.Group();
    this.scene.add(this.base,this.art,this.overlays);
    this.scene.add(new THREE.HemisphereLight(0xfff9e9,0x8097a4,2.0));
    this.keyLight=new THREE.DirectionalLight(0xfff3da,2.8);this.keyLight.position.set(-55,65,100);this.keyLight.castShadow=true;
    this.keyLight.shadow.mapSize.set(2048,2048);Object.assign(this.keyLight.shadow.camera,{left:-95,right:95,top:100,bottom:-100,near:1,far:300});
    this.keyLight.shadow.camera.updateProjectionMatrix();
    this.keyLight.shadow.bias=-.0002;this.keyLight.shadow.normalBias=.035;this.keyLight.shadow.radius=4;
    const fill=new THREE.DirectionalLight(0xc9dfff,.65);fill.position.set(65,-30,65);
    this.lights=new THREE.Group();this.lights.add(this.keyLight,fill,this.keyLight.target,fill.target);this.scene.add(this.lights);
    this.materials={};for(const [k,v]of Object.entries(palette))this.materials[k]=new THREE.MeshBasicMaterial({color:v,side:THREE.DoubleSide});
    this.options={debug:false,proxies:false,heatmap:false,gradient:false,contours:false,tree:false};
    this.ray=new THREE.Raycaster();this.plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
    let down;
    this.onPointerDown=e=>{down={x:e.clientX,y:e.clientY};};
    this.onPointerUp=e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;
      const rect=container.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),this.camera);
      const hit=this.pickStudy();if(hit)onPick(hit.point,hit.eventId);
    };
    container.addEventListener('pointerdown',this.onPointerDown);container.addEventListener('pointerup',this.onPointerUp);
    this.connectRendering();
    this.onContextRestored=()=>{this.renderer.shadowMap.needsUpdate=true;this.requestRender();};
    this.renderer.domElement.addEventListener('webglcontextrestored',this.onContextRestored);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);this.resize();
  }
  // Native frame callbacks require Window as their receiver, not this scene.
  connectRendering(requestFrame=callback=>globalThis.requestAnimationFrame(callback),cancelFrame=id=>globalThis.cancelAnimationFrame?.(id)){
    this.requestFrame=requestFrame;this.cancelFrame=cancelFrame;this.renderFrame=null;this.disposed=false;
    this.onControlsChange=()=>this.requestRender();this.controls.addEventListener('change',this.onControlsChange);
    this.requestRender();
  }
  requestRender(){
    if(this.disposed||this.renderFrame!==null)return;
    this.renderFrame=this.requestFrame(()=>{
      this.renderFrame=null;
      if(this.disposed)return;
      // Damping emits another change while the camera is moving. Once it
      // settles, nothing schedules another frame until the scene changes.
      this.controls.update();
      this.updateDisplaySide();
      this.renderer.render(this.scene,this.camera);
    });
  }
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);this.requestRender();}
  captureCanvas(){this.updateDisplaySide();this.renderer.render(this.scene,this.camera);return this.renderer.domElement;}
  captureView(){return {position:this.camera.position.toArray(),target:this.controls.target.toArray(),up:this.camera.up.toArray(),
    zoom:this.camera.zoom,near:this.camera.near,far:this.camera.far,minDistance:this.controls.minDistance,maxDistance:this.controls.maxDistance,rotate:this.controls.enableRotate};}
  restoreView(view){
    if(!view)return;
    // Flush existing orbit inertia before applying a saved camera, so an old
    // gesture cannot move the reopened view on the next demand-rendered frame.
    const damping=this.controls.enableDamping;this.controls.enableDamping=false;this.controls.update();
    this.camera.position.fromArray(view.position);this.camera.up.fromArray(view.up);this.controls.target.fromArray(view.target);
    this.camera.zoom=view.zoom;this.camera.near=view.near;this.camera.far=view.far;
    this.controls.minDistance=view.minDistance;this.controls.maxDistance=view.maxDistance;this.controls.enableRotate=view.rotate;
    this.camera.updateProjectionMatrix();this.controls.update();this.controls.enableDamping=damping;this.requestRender();
  }
  pickStudy(){
    this.scene.updateMatrixWorld(true);
    if(this.surface&&this.surface!=='plane'){
      const hit=this.ray.intersectObjects([...this.art.children,...this.base.children],true)[0];
      if(!hit?.object.userData.panelUV||!hit.uv)return null;
      const eventId=hit.object.userData.eventId??(hit.face?hit.object.geometry.attributes.eventId?.getX(hit.face.a):undefined);
      return {point:panelPoint(hit.uv,this.engine.panel),eventId};
    }
    const point=new THREE.Vector3();if(!this.ray.ray.intersectPlane(this.plane,point))return null;
    const hit=this.ray.intersectObjects(this.reverseVisible?this.reverseArtwork.children:this.art.children,true).find(m=>m.object.userData.eventId!==undefined||m.object.geometry.attributes.eventId);
    const eventId=hit?.object.userData.eventId??(hit?.face?hit.object.geometry.attributes.eventId?.getX(hit.face.a):undefined);
    return {point:{x:point.x,y:point.y,z:0},eventId};
  }
  clear(group){while(group.children.length){const object=group.children.pop();object.traverse(o=>{o.geometry?.dispose();if(o.userData.ownMaterial)o.material?.dispose();});object.parent=null;}}
  line(points,color,group=this.overlays,z=.8,dashed=false){
    const geometry=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(p.x,p.y,z)));
    const material=dashed?new THREE.LineDashedMaterial({color,dashSize:1.2,gapSize:.9}):new THREE.LineBasicMaterial({color,transparent:true,opacity:.8});
    const line=new THREE.Line(geometry,material);line.userData.ownMaterial=true;if(dashed)line.computeLineDistances();group.add(line);return line;
  }
  circle(p,r,color,group=this.overlays,z=.8){return this.line(Array.from({length:65},(_,i)=>({x:p.x+r*Math.cos(i*Math.PI/32),y:p.y+r*Math.sin(i*Math.PI/32)})),color,group,z);}
  stroke(path,width,material,group,eventId,tapered=true,z=.25,tipWidth){
    const vertices=[],indices=[],widths=tapered?stemWidths(path,width,tipWidth):path.map(()=>width);
    for(let i=0;i<path.length;i++){const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],d=Math.hypot(b.x-a.x,b.y-a.y)||1;
      const w=widths[i]*.5,nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;
      const x1=path[i].x+nx*w,y1=path[i].y+ny*w,x2=path[i].x-nx*w,y2=path[i].y-ny*w;
      vertices.push(x1,y1,typeof z==='function'?z(x1,y1):z,x2,y2,typeof z==='function'?z(x2,y2):z);
      if(i)indices.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();updateGeometryBounds(THREE,geo);
    const mesh=new THREE.Mesh(geo,material);mesh.userData.eventId=eventId;group.add(mesh);return mesh;
  }
  colorMaterial(color,role=null){
    const lit=this.profile?.raised||(this.surface&&this.surface!=='plane'),key=`${lit?'lit':'flat'}:${color}${role?':'+role:''}`;
    if(!this.materials[key]){
      const painted=paletteColor(color,this.palette,this.paletteStyle,role);
      this.materials[key]=lit?new THREE.MeshStandardMaterial({color:painted,side:THREE.DoubleSide,roughness:.72,metalness:.03}):new THREE.MeshBasicMaterial({color:painted,side:THREE.DoubleSide,toneMapped:false});
      this.materials[key].userData.paletteSource=color;
      if(role)this.materials[key].userData.paletteRole=role;
    }
    return this.materials[key];
  }
  updatePalette(pattern,palette){
    const key=JSON.stringify([pattern,palette||null]);if(this.paletteKey===key)return false;
    this.paletteKey=key;this.palette=palette||null;this.paletteStyle=patternStyle(pattern);
    for(const material of Object.values(this.materials))if(material.userData.paletteSource!==undefined){
      material.color.set(paletteColor(material.userData.paletteSource,this.palette,this.paletteStyle,material.userData.paletteRole));
      if(material.userData.paletteReverse)material.color.copy(reverseColor(material.color));
    }
    // Recolor cached panel backs in place; their buffers and object identity
    // stay shared with the finished front drawing.
    for(const source of [this.base,this.art])for(const object of source.children)for(const material of (Array.isArray(object.material)?object.material:[object.material])){
      const reverse=this.reverseMaterials?.get(material.uuid);if(reverse?.color&&material.color)reverse.color.copy(reverseColor(material.color));
    }
    return true;
  }
  outlineMaterial(color,role=null){
    const key=`outline:${this.profile?.raised||(this.surface&&this.surface!=='plane')?'lit':'flat'}:${color}${role?':'+role:''}`;
    if(!this.materials[key]){
      const material=this.colorMaterial(color,role).clone();
      material.depthWrite=false;material.polygonOffset=true;
      material.polygonOffsetFactor=0;material.polygonOffsetUnits=-1;
      this.materials[key]=material;
    }
    return this.materials[key];
  }
  invertedMaterial(material){
    const key=`reverse:${material.uuid}`;
    if(!this.materials[key])this.materials[key]=reverseMaterial(material);
    return this.materials[key];
  }
  updateReverseArtwork(){
    if(this.surface!=='plane'){
      this.reverseArtwork?.clear();for(const material of this.reverseMaterials?.values()||[])material.dispose();this.reverseMaterials?.clear();
    }else{
      if(!this.reverseArtwork){this.reverseArtwork=new THREE.Group();this.reverseArtwork.name='inverted-back';this.scene.add(this.reverseArtwork);this.reverseMaterials=new Map();}
      rebuildReverseArtwork(this.reverseArtwork,[this.base,this.art],this.reverseMaterials);
      // Reflect about the paper's middle, keeping raised layers outside its back.
      this.reverseArtwork.scale.z=-1;this.reverseArtwork.position.z=this.profile.raised?-.8:-.2;
    }
    this.updateDisplaySide();
  }
  updateDisplaySide(){
    const reverse=this.surface==='plane'&&this.camera.position.z<0&&!!this.reverseArtwork;
    if(reverse!==!!this.reverseVisible)this.renderer.shadowMap.needsUpdate=true;
    this.reverseVisible=reverse;
    if(this.lights){
      this.lights.scale.z=reverse?-1:1;
      this.lights.position.z=reverse?this.reverseArtwork.position.z:0;
    }
    if(this.reverseArtwork)this.reverseArtwork.visible=reverse;
    this.art.visible=!reverse;this.base.visible=!reverse;
  }
  motif(d,eventId,pattern,group=this.art){
    const profile=motifProfile(d,this.profile);
    for(const part of motifGeometry(d,pattern,this.motifDetail,this.palette)){
      const surface=motifSurface(d,profile,part.layer);
      if(part.fill){const mesh=new THREE.Mesh(motifMeshGeometry(THREE,part.points,profile,surface),this.colorMaterial(part.fill,part.paletteRole));
        mesh.castShadow=this.profile.raised;mesh.receiveShadow=this.profile.raised;mesh.userData.eventId=eventId;group.add(mesh);}
      if(part.stroke){
        const outline=this.stroke(part.points,part.width,this.outlineMaterial(part.stroke,part.strokePaletteRole),group,eventId,false,(x,y)=>surface(x,y)+profile.bevelThickness+profile.outlineGap);
        // All solid surfaces establish depth before the non-depth-writing ink.
        outline.renderOrder=1;
      }
    }
  }
  releaseArtwork(){if(this.artBatched)this.clear(this.art);else this.art.clear();}
  disposeArtRecords(){
    for(const record of this.artRecords?.values()||[])for(const object of record.objects)object.geometry.dispose();
    this.artRecords=new Map();
  }
  eventArtwork(event,engine){
    const group=new THREE.Group(),style=patternStyle(engine.pattern);
    if(event.path.length>1){
      const material=this.colorMaterial(style[event.ink]||style.stem,event.ink==='frame'?null:'main-stem');
      if(this.profile.raised){
        const stem=new THREE.Mesh(stemMeshGeometry(THREE,event.path,event.width,this.profile,event.tipWidth),material);
        stem.castShadow=true;stem.receiveShadow=true;stem.userData.eventId=event.id;group.add(stem);
      }else this.stroke(event.path,event.width,material,group,event.id,true,this.profile.base,event.tipWidth);
    }
    for(const motif of event.decorations)this.motif(motif,event.id,engine.pattern,group);
    if(this.surface!=='plane'){
      wrapGroup(THREE,group,this.surface,engine.panel,this.repeats,{bounds:false});
      if(this.surface==='mobius')for(const object of group.children)if(object.userData.surfaceSide===-1)object.material=this.invertedMaterial(object.material);
    }
    return [...group.children];
  }
  updateArtwork(engine,key){
    const reset=this.artEngine!==engine||this.artEvents!==engine.events||this.artKey!==key;
    let changed=false;
    const detach=()=>{if(!changed){this.releaseArtwork();changed=true;}};
    if(reset){detach();this.disposeArtRecords();this.artEngine=engine;this.artEvents=engine.events;this.artKey=key;}
    for(const event of engine.events){
      const old=this.artRecords.get(event.id);
      if(old?.event===event&&old.tipWidth===event.tipWidth&&old.width===event.width)continue;
      detach();if(old)for(const object of old.objects)object.geometry.dispose();
      this.artRecords.set(event.id,{event,tipWidth:event.tipWidth,width:event.width,objects:this.eventArtwork(event,engine)});
    }
    for(const [id,record] of this.artRecords)if(engine.events[id]!==record.event){detach();for(const object of record.objects)object.geometry.dispose();this.artRecords.delete(id);}
    if(changed){
      for(const event of engine.events)for(const object of this.artRecords.get(event.id).objects)this.art.add(object);
      // Engraving and fern sprays add many pieces even on a flat canvas.
      // Keep draw calls tied to the palette instead of the number of motifs.
      this.artBatched=true;batchArtwork(THREE,this.art,{disposeSources:false});
    }
    return changed;
  }
  updateSelection(engine,selected){
    if(!this.selection){this.selection=new THREE.Group();this.scene.add(this.selection);}
    const event=selected!==null?engine.events[selected]:null,key=JSON.stringify([selected,this.surface,this.repeats]);
    if(this.selectionEvent===event&&this.selectionKey===key)return;
    this.selectionEvent=event;this.selectionKey=key;this.clear(this.selection);
    if(!event)return;
    if(event.path.length)this.line(event.path,0xb86c43,this.selection);
    for(const d of event.decorations){if(d.outline)this.line(d.outline,0xb86c43,this.selection);else this.circle(d.center,d.radius,0xb86c43,this.selection);}
    this.circle(event.target,event.target.radius,0xb86c43,this.selection);this.line([event.origin,event.target],0xb86c43,this.selection,.8,true);
    if(this.surface!=='plane')wrapGroup(THREE,this.selection,this.surface,engine.panel,this.repeats);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;if(this.renderFrame!==null)this.cancelFrame?.(this.renderFrame);this.renderFrame=null;
    this.resizeObserver?.disconnect();this.controls.removeEventListener('change',this.onControlsChange);
    this.container?.removeEventListener?.('pointerdown',this.onPointerDown);this.container?.removeEventListener?.('pointerup',this.onPointerUp);
    this.renderer.domElement?.removeEventListener('webglcontextrestored',this.onContextRestored);
    if(this.controls.domElement)this.controls.dispose();
    this.releaseArtwork();this.disposeArtRecords();this.clear(this.base);this.clear(this.overlays);if(this.selection)this.clear(this.selection);
    this.reverseArtwork?.clear();for(const material of this.reverseMaterials?.values()||[])material.dispose();this.reverseMaterials?.clear();
    if(this.fieldMesh){this.scene.remove(this.fieldMesh);this.fieldMesh.traverse(o=>o.geometry?.dispose());}
    this.fieldMaterial?.dispose();this.fieldTexture?.dispose();
    this.paintedReverse?.dispose();disposeGround(this.paintedPanel);
    for(const material of Object.values(this.materials))material.dispose();this.keyLight?.shadow.dispose();this.renderer.dispose?.();
    this.renderer.domElement?.remove();
  }
  setGoldLight(angle,sheen){
    if(!this.paintedPanel?.metalnessMap)return;
    this.paintedPanel.envMapRotation.y=THREE.MathUtils.degToRad(angle);
    this.paintedPanel.metalness=sheen/100;
    this.requestRender();
  }
  surfaceBase(engine){
    const material=this.colorMaterial(patternStyle(engine.pattern).background,'panel'),inside=this.colorMaterial('#ddd9cc');
    if(this.surface==='mobius'&&this.paintedPanel)this.paintedReverse??=reverseMaterial(this.paintedPanel);
    const add=(geometry,mat=material,selectable=false)=>{const mesh=new THREE.Mesh(geometry,mat);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.panelUV=selectable;this.base.add(mesh);return mesh;};
    for(let tile=0;tile<this.repeats;tile++){
      add(surfaceTileGeometry(THREE,this.surface,engine.panel,this.repeats,tile,1),this.paintedPanel||material,true);
      if(this.surface==='mobius')add(surfaceTileGeometry(THREE,this.surface,engine.panel,this.repeats,tile,-1),this.paintedReverse||this.invertedMaterial(material),true);
      else add(surfaceTileGeometry(THREE,this.surface,engine.panel,this.repeats,tile,1,-1.05),inside);
    }
    if(this.surface==='vase'){
      add(surfaceEdgeGeometry(THREE,'vase',1,-1.05,0));
      const r=vaseProfile(0).radius,foot=add(new THREE.CylinderGeometry(r,r*.96,1.8,96));foot.position.y=-65.7;
    }else for(const v of [0,1])add(surfaceEdgeGeometry(THREE,'mobius',v,-MOBIUS_HALF_THICKNESS,MOBIUS_HALF_THICKNESS));
    const floor=add(new THREE.PlaneGeometry(230,210),this.colorMaterial('#e6e5dc'));floor.rotation.x=-Math.PI/2;floor.position.y=this.surface==='vase'?-66.7:-30;floor.castShadow=false;
  }
  surfaceGrid(){
    const points=[],offset=this.surface==='mobius'?MOBIUS_HALF_THICKNESS+.12:.12;
    for(const side of (this.surface==='mobius'?[1,-1]:[1])){
      const add=(u,v)=>{const f=surfaceFrame(this.surface,u,v);return new THREE.Vector3(f.point.x+side*offset*f.normal.x,f.point.y+side*offset*f.normal.y,f.point.z+side*offset*f.normal.z);};
      for(let i=0;i<this.repeats*8;i++)for(let j=0;j<64;j++)points.push(add(i/(this.repeats*8),j/64),add(i/(this.repeats*8),(j+1)/64));
      for(let j=0;j<=12;j++)for(let i=0;i<192;i++)points.push(add(i/192,j/12),add((i+1)/192,j/12));
    }
    const material=new THREE.LineBasicMaterial({color:0x507d86,transparent:true,opacity:.45});
    const lines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),material);lines.userData.ownMaterial=true;this.overlays.add(lines);
  }
  update(engine,options=this.options,selected=null,presentation={mode:'flat',depth:1}){
    this.engine=engine;this.options=options;
    const look=appearance(engine.pattern,patternStyle(engine.pattern),presentation);
    this.updatePalette(engine.pattern,look.palette);
    this.surface=presentation.surface||'plane';this.repeats=Math.max(1,Math.min(6,Math.round(presentation.repeats||3)));
    const curved=this.surface!=='plane';
    const sceneScale=curved?1:engine.canvasSize;
    this.profile=reliefProfile(presentation.mode,presentation.depth,sceneScale);this.motifDetail=presentation.motifDetail||1;
    const cameraDomain=JSON.stringify([this.surface,engine.panel.width,engine.panel.height]);
    if(this.cameraDomain!==cameraDomain){
      this.cameraDomain=cameraDomain;this.camera.near=CAMERA_NEAR*sceneScale;this.camera.far=CAMERA_FAR*sceneScale;
      this.controls.minDistance=95;this.controls.maxDistance=430*sceneScale;
      if(this.keyLight){
        this.keyLight.position.set(-55*sceneScale,65*sceneScale,100*sceneScale);
        Object.assign(this.keyLight.shadow.camera,{left:-95*sceneScale,right:95*sceneScale,top:100*sceneScale,bottom:-100*sceneScale,far:300*sceneScale});
        this.keyLight.shadow.camera.updateProjectionMatrix();
      }
      this.view(this.controls.enableRotate,this.surface);
    }
    const {mode,wash,color,shade,lightAngle,sheen}=look.ground;
    const textureKey=mode==='gold'||mode==='wash'?JSON.stringify([mode,wash,color,shade]):null;
    if(textureKey!==this.textureKey){
      this.paintedReverse?.dispose();this.paintedReverse=null;
      disposeGround(this.paintedPanel);
      this.paintedPanel=textureKey&&typeof document!=='undefined'?groundMaterial(THREE,look.ground):null;
      this.textureKey=textureKey;
    }
    if(mode==='gold')this.setGoldLight(lightAngle||0,sheen??24);
    const baseKey=JSON.stringify([engine.pattern,engine.panel.kind,engine.panel.width,engine.panel.height,curved||this.profile.raised,this.surface,curved?this.repeats:1,textureKey]);
    const baseChanged=this.baseKey!==baseKey;
    this.renderer.shadowMap.enabled=this.profile.raised||curved;
    if(baseChanged){
    this.baseKey=baseKey;this.clear(this.base);
    if(curved)this.surfaceBase(engine);else{
    const paper=new THREE.Mesh(this.profile.raised?new THREE.BoxGeometry(engine.panel.width+12,engine.panel.height+12,.6):new THREE.PlaneGeometry(engine.panel.width+12,engine.panel.height+12),this.colorMaterial('#faf8ee'));paper.position.z=this.profile.raised?-.4:-.1;paper.receiveShadow=true;this.base.add(paper);
    this.line(engine.panel.outline(),palette.outline,this.base,0);
    const style=patternStyle(engine.pattern),region=new THREE.Shape(engine.panel.outline().map(p=>new THREE.Vector2(p.x,p.y)));
    const geometry=new THREE.ShapeGeometry(region);
    if(this.paintedPanel){
      const {uv,position}=geometry.attributes;
      for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/engine.panel.width+.5,position.getY(i)/engine.panel.height+.5);
    }
    const panel=new THREE.Mesh(geometry,this.paintedPanel||this.colorMaterial(style.background,'panel'));panel.position.z=-.03;panel.receiveShadow=true;this.base.add(panel);
    }
    }
    // Variants may share all the same paints but have different outlines.
    const blueFlower=this.palette?.blue&&this.palette.blueFlower;
    const shaded=!!(this.palette?.wash||this.palette?.paints?.petal);
    const artKey=JSON.stringify([engine.pattern,engine.panel.width,engine.panel.height,this.profile.mode,this.profile.raised?this.profile.height:0,this.surface,curved?this.repeats:1,this.motifDetail,blueFlower,this.palette?.cornflower,this.palette?.pinkCornflower,shaded,engine.pattern==='vase'&&!!this.palette?.paints]);
    const artChanged=this.updateArtwork(engine,artKey);if(baseChanged||artChanged){this.renderer.shadowMap.needsUpdate=true;this.updateReverseArtwork();}
    this.updateField(engine);
    const overlayKey=JSON.stringify([engine.events.length,engine.seeds,options.debug,options.proxies,options.tree,options.surfaceGrid,(options.debug||options.tree)?engine.fieldRevision:0,options.debug?[engine.rejections,engine.phase,engine.target]:null,this.surface,curved?this.repeats:1]);
    if(this.overlayKey!==overlayKey||this.overlayEngine!==engine||this.overlayEvents!==engine.events){
    this.overlayKey=overlayKey;this.overlayEngine=engine;this.overlayEvents=engine.events;this.clear(this.overlays);
    if(options.debug||!engine.events.length)for(const s of engine.seeds){const mesh=new THREE.Mesh(new THREE.CircleGeometry(.65,24),this.materials.seed);mesh.position.set(s.x,s.y,.35);this.overlays.add(mesh);this.circle(s,1.5,0xa48a5b,this.overlays,.36);}
    if(options.proxies)for(const e of engine.events){if(e.path.length)this.line(e.path,0x88a7ac);for(const d of e.decorations){if(d.outline)this.line(d.outline,0x88a7ac);else this.circle(d.center,d.radius,0x88a7ac);}}
    if(options.debug){
      const candidates=engine.candidates.filter((_,i)=>i%Math.max(1,Math.floor(engine.candidates.length/180))===0);
      for(const c of candidates)this.circle(c,.26,0x6b9b75);
      for(const p of engine.excluded)this.circle(p,.5,0xb35b51);
      if(engine.target){this.circle(engine.target,engine.target.radius,palette.target);this.line([{x:engine.target.x-1,y:engine.target.y},{x:engine.target.x+1,y:engine.target.y}],palette.target);}
      if(engine.proposal&&engine.phase==='commit'){if(engine.proposal.path.length)this.line(engine.proposal.path,0xc57739);this.line([engine.proposal.origin,engine.target],0xc57739,this.overlays,.8,true);for(const d of engine.proposal.decorations){if(d.outline)this.line(d.outline,0xc57739);else this.circle(d.center,d.radius,0xc57739);}}
      if(engine.pattern==='vase')for(const a of engine.anchors)this.circle(a,a.radius,0xcead65);
    }
    if(options.tree){
      const tree=buildAdaptiveCells({min:[-engine.panel.width/2,-engine.panel.height/2],max:[engine.panel.width/2,engine.panel.height/2],sample:p=>engine.clearance({x:p[0],y:p[1]}),maxDepth:6});this.treeStats=tree;
      const positions=[];for(const c of tree.leaves){if(!engine.panel.contains({x:c.center[0],y:c.center[1]}))continue;const [x,y]=c.min,[X,Y]=c.max;positions.push(x,y,.7,X,y,.7,X,y,.7,X,Y,.7,X,Y,.7,x,Y,.7,x,Y,.7,x,y,.7);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));const m=new THREE.LineBasicMaterial({color:0x577d91,transparent:true,opacity:.35});const lines=new THREE.LineSegments(g,m);lines.userData.ownMaterial=true;this.overlays.add(lines);
    }
    if(curved){wrapGroup(THREE,this.overlays,this.surface,engine.panel,this.repeats);if(options.surfaceGrid)this.surfaceGrid();}
    }
    this.updateSelection(engine,selected);
    this.requestRender();
  }
  updateField(engine){
    const enabled=this.options.heatmap||this.options.gradient||this.options.contours;
    if(!enabled){if(this.fieldMesh)this.fieldMesh.visible=false;return;}
    if(!this.fieldTexture||this.fieldTexture.image.width!==engine.nx||this.fieldTexture.image.height!==engine.ny){
      this.fieldTexture?.dispose();this.fieldTexture=new THREE.DataTexture(new Uint8Array(engine.field.length*4),engine.nx,engine.ny,THREE.RGBAFormat);this.fieldDataRevision=-1;
    }
    // Fixed-point 16-bit distance packed into RG, boundary mask in B.
    if(this.fieldDataEngine!==engine||this.fieldDataRevision!==engine.fieldRevision){
      const bytes=this.fieldTexture.image.data;
      for(let i=0;i<engine.field.length;i++){const v=Math.min(65535,Math.round(engine.field[i]*256));bytes[i*4]=v>>8;bytes[i*4+1]=v&255;bytes[i*4+2]=engine.panel.contains(engine.position(i))?255:0;bytes[i*4+3]=255;}
      this.fieldDataEngine=engine;this.fieldDataRevision=engine.fieldRevision;this.fieldTexture.needsUpdate=true;
    }
    if(!this.fieldMaterial)this.fieldMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{field:{value:this.fieldTexture},grid:{value:new THREE.Vector2(engine.nx,engine.ny)},cell:{value:engine.cell},heat:{value:0},arrows:{value:0},contours:{value:0},range:{value:engine.maxRadius}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`precision highp float;
      uniform sampler2D field;uniform vec2 grid;uniform float cell,heat,arrows,contours,range;varying vec2 vUv;
      float sampleD(vec2 uv){vec4 c=texture2D(field,clamp(uv,.5/grid,1.-.5/grid));return c.r*255.+c.g*255./256.;}
      float lineDistance(vec2 p,vec2 a,vec2 b){vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/max(dot(ab,ab),.00001),0.,1.));}
      vec3 ramp(float t){vec3 a=vec3(.16,.28,.40),b=vec3(.22,.62,.56),c=vec3(.96,.80,.36);return t<.5?mix(a,b,t*2.):mix(b,c,(t-.5)*2.);}
      void main(){if(texture2D(field,vUv).b<.5)discard;float d=sampleD(vUv);vec3 color=ramp(clamp(d/range,0.,1.));float alpha=heat*.70;
        if(contours>.5){float band=abs(fract(d/3.+.5)-.5);float ink=1.-smoothstep(.025,.075,band);color=mix(color,vec3(.18,.34,.33),ink*.8);alpha=max(alpha,ink*.6);}
        if(arrows>.5){vec2 pixel=vUv*grid;vec2 center=(floor(pixel/9.)+.5)*9.;vec2 uv=center/grid,dx=vec2(1./grid.x,0.),dy=vec2(0.,1./grid.y);
          vec2 grad=vec2(sampleD(uv+dx)-sampleD(uv-dx),sampleD(uv+dy)-sampleD(uv-dy));float mag=length(grad);
          if(mag>.15&&sampleD(uv)>1.){vec2 dir=normalize(grad),n=vec2(-dir.y,dir.x),p=pixel-center;vec2 tip=dir*2.7;
            float ds=min(lineDistance(p,-dir*2.5,tip),min(lineDistance(p,tip,tip-dir*1.4+n*1.2),lineDistance(p,tip,tip-dir*1.4-n*1.2)));
            float ink=1.-smoothstep(.18,.45,ds);color=mix(color,heat>.5?vec3(.98,.98,.85):vec3(.27,.44,.47),ink);alpha=max(alpha,ink*.85);}}
        if(alpha<.01)discard;gl_FragColor=vec4(color,alpha);
      }`});
    const material=this.fieldMaterial,u=material.uniforms;
    u.field.value=this.fieldTexture;u.grid.value.set(engine.nx,engine.ny);u.cell.value=engine.cell;u.range.value=engine.maxRadius;
    u.heat.value=this.options.heatmap?1:0;u.arrows.value=this.options.gradient?1:0;u.contours.value=this.options.contours?1:0;
    const shapeKey=JSON.stringify([this.surface,this.repeats,engine.nx,engine.ny,engine.cell,engine.x0,engine.y0,engine.panel.width,engine.panel.height]);
    if(this.fieldMesh&&this.fieldShapeKey===shapeKey){this.fieldMesh.visible=true;return;}
    this.fieldShapeKey=shapeKey;
    if(this.fieldMesh){this.scene.remove(this.fieldMesh);this.fieldMesh.traverse(o=>o.geometry?.dispose());}
    if(this.surface==='plane'){
      this.fieldMesh=new THREE.Mesh(new THREE.PlaneGeometry(engine.nx*engine.cell,engine.ny*engine.cell),material);
      this.fieldMesh.position.set(engine.x0+engine.nx*engine.cell/2,engine.y0+engine.ny*engine.cell/2,.08);
    }else{
      this.fieldMesh=new THREE.Group();
      for(let tile=0;tile<this.repeats;tile++)for(const side of (this.surface==='mobius'?[1,-1]:[1])){
        const geometry=surfaceTileGeometry(THREE,this.surface,engine.panel,this.repeats,tile,side,.08),uv=geometry.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,((uv.getX(i)-.5)*engine.panel.width-engine.x0)/(engine.nx*engine.cell),((uv.getY(i)-.5)*engine.panel.height-engine.y0)/(engine.ny*engine.cell));
        this.fieldMesh.add(new THREE.Mesh(geometry,material));
      }
    }
    this.scene.add(this.fieldMesh);
  }
  view(orbit,surface=this.surface||'plane'){
    this.controls.enableRotate=orbit;
    const scale=surface==='plane'?(this.engine?.canvasSize||1):1;
    if(surface==='vase')this.camera.position.set(orbit?105:0,orbit?105:12,orbit?235:235);
    else if(surface==='mobius')this.camera.position.set(orbit?95:0,orbit?125:85,orbit?155:210);
    else this.camera.position.set((orbit?100:0)*scale,(orbit?-140:0)*scale,(orbit?180:245)*scale);
    if(surface!=='plane'){
      const halfFov=THREE.MathUtils.degToRad(this.camera.fov)*.5,angle=Math.min(halfFov,Math.atan(Math.tan(halfFov)*this.camera.aspect));
      this.camera.position.setLength(Math.max(this.camera.position.length(),75/Math.sin(angle)*1.06));
    }else if(this.engine){
      const {width,height}=this.engine.panel,halfFov=THREE.MathUtils.degToRad(this.camera.fov)*.5;
      const fit=Math.max((width+12)/this.camera.aspect,height+12)/2/Math.tan(halfFov)*1.06;
      this.camera.position.setLength(Math.max(this.camera.position.length(),fit));
    }
    this.controls.maxDistance=Math.max(430*scale,this.camera.position.length()*1.6);this.camera.far=Math.max(CAMERA_FAR*scale,this.camera.position.length()*2);this.camera.updateProjectionMatrix();
    this.controls.target.set(0,0,0);this.camera.up.set(0,1,0);this.controls.update();this.requestRender();
  }
}
