import {groundCanvases} from './painted-ground.js';

// A small studio environment local to the leaf material. Two broad lights
// and a thin strip give the metal something to reflect even in Plan view.
function studio(THREE){
  const w=512,h=256,data=new Float32Array(w*h*4);
  for(let j=0;j<h;j++){
    const lat=Math.PI*((j+.5)/h-.5),y=Math.sin(lat),r=Math.cos(lat);
    for(let i=0;i<w;i++){
      const a=2*Math.PI*((i+.5)/w-.5),x=r*Math.cos(a),z=r*Math.sin(a);
      const softbox=(u,v,s,t)=>Math.exp(-(((x-u)/s)**2+((y-v)/t)**2));
      const light=.42+(z>0?3.7*softbox(-.12,.19,.15,.28)+1.1*softbox(.35,-.3,.24,.38)+1.8*softbox(.24,.1,.036,.56):0);
      const k=(j*w+i)*4;
      data[k]=data[k+1]=data[k+2]=light;data[k+3]=1;
    }
  }
  const texture=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.needsUpdate=true;
  return texture;
}

// Minute variations in the surface break up the reflection. The diffuse
// paint is much less sensitive to these changes than the metal underneath.
function grain(THREE){
  const size=384,data=new Uint8Array(size*size*4);
  let state=17;
  const tilt=()=>128+((state=Math.imul(state,1664525)+1013904223>>>0)>>>24)%17-8;
  for(let i=0;i<data.length;i+=4){
    data[i]=tilt();data[i+1]=tilt();data[i+2]=255;data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(2,2);
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function groundMaterial(THREE,palette){
  const {paint,metal}=groundCanvases(palette);
  const map=new THREE.CanvasTexture(paint);
  map.colorSpace=THREE.SRGBColorSpace;
  if(!metal)return new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map,toneMapped:false});
  // Three reads roughness from green and metalness from blue. The pink
  // pigment is matte. Exposed leaf is reflective with a slightly rough edge.
  const mask=new THREE.CanvasTexture(metal);
  const material=new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,map,metalness:1,roughness:1,metalnessMap:mask,roughnessMap:mask,
    envMap:studio(THREE),normalMap:grain(THREE),normalScale:new THREE.Vector2(.65,.65),toneMapped:false
  });
  material.color.setRGB(.51,.55,.64);
  return material;
}

export function disposeGround(material){
  if(!material)return;
  material.envMap?.dispose();
  material.normalMap?.dispose();
  material.metalnessMap?.dispose();
  material.map.dispose();
  material.dispose();
}
