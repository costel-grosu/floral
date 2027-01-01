// For solid unlit inks the display RGB complement can be cached directly.
export function reverseColor(color){
  const c=color.clone().convertLinearToSRGB();
  return c.setRGB(Math.max(0,1-c.r),Math.max(0,1-c.g),Math.max(0,1-c.b)).convertSRGBToLinear();
}
export function reverseMaterial(material,mirrorPanel=false){
  const reversed=material.clone();if(material.color)reversed.color.copy(reverseColor(material.color));
  if(material.userData.paletteSource!==undefined)reversed.userData.paletteReverse=!material.userData.paletteReverse;
  if(material.isMeshBasicMaterial&&!material.map&&!material.toneMapped)return reversed;

  // The color swatch alone cannot predict a shaded pixel. Feed the original
  // ink to the same material shader, then complement its final display RGB.
  // This leaves alpha, the canvas outside the paper and debug overlays alone.
  const mirrorEnvironment=mirrorPanel&&!!material.envMap;
  if(material.envMap)reversed.envMapRotation=material.envMapRotation;
  if(material.metalnessMap)reversed.onBeforeRender=()=>{reversed.metalness=material.metalness;};
  reversed.customProgramCacheKey=()=>mirrorEnvironment?'panel-negative-reflection':'display-negative';
  reversed.onBeforeCompile=shader=>{
    shader.uniforms.frontInk={value:material.color};
    shader.fragmentShader='uniform vec3 frontInk;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`diffuseColor.rgb = frontInk;
        #include <map_fragment>`)
      .replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
        gl_FragColor.rgb = vec3(1.0) - clamp(gl_FragColor.rgb, 0.0, 1.0);`);
    // The panel geometry and lights reflect about Z. Sample the studio
    // environment in the corresponding front-facing direction as well.
    if(mirrorEnvironment)shader.fragmentShader=shader.fragmentShader.replace(
      '#include <envmap_physical_pars_fragment>',`
        mat3 frontEnvironment() {
          return envMapRotation * mat3(1.,0.,0., 0.,1.,0., 0.,0.,-1.);
        }
        #define envMapRotation frontEnvironment()
        #include <envmap_physical_pars_fragment>
        #undef envMapRotation`);
  };
  return reversed;
}
export function rebuildReverseArtwork(group,sources,cache){
  // Copies share the finished buffers. Only materials and object transforms are
  // new; clearing the reverse view must never dispose a front-view buffer.
  group.clear();const used=new Set();
  const inverted=material=>{
    used.add(material.uuid);if(!cache.has(material.uuid))cache.set(material.uuid,reverseMaterial(material,true));
    else if(material.color)cache.get(material.uuid).color.copy(reverseColor(material.color));
    return cache.get(material.uuid);
  };
  for(const source of sources)for(const object of source.children){
    const copy=object.clone(false);copy.material=Array.isArray(object.material)?object.material.map(inverted):inverted(object.material);
    copy.userData.ownMaterial=false;copy.userData.reverseSide=true;group.add(copy);
  }
  for(const [key,material] of cache)if(!used.has(key)){material.dispose();cache.delete(key);}
}
