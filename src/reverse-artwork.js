// Complement display RGB before converting back to Three's linear working color.
// Lighting remains physical; this is a color change, not a screen post-process.
export function reverseColor(color){
  const c=color.clone().convertLinearToSRGB();
  return c.setRGB(Math.max(0,1-c.r),Math.max(0,1-c.g),Math.max(0,1-c.b)).convertSRGBToLinear();
}
export function reverseMaterial(material){
  const reversed=material.clone();if(material.color)reversed.color.copy(reverseColor(material.color));
  if(material.userData.paletteSource!==undefined)reversed.userData.paletteReverse=!material.userData.paletteReverse;
  return reversed;
}
export function rebuildReverseArtwork(group,sources,cache){
  // Copies share the finished buffers. Only materials and object transforms are
  // new; clearing the reverse view must never dispose a front-view buffer.
  group.clear();const used=new Set();
  const inverted=material=>{
    used.add(material.uuid);if(!cache.has(material.uuid))cache.set(material.uuid,reverseMaterial(material));
    else if(material.color)cache.get(material.uuid).color.copy(reverseColor(material.color));
    return cache.get(material.uuid);
  };
  for(const source of sources)for(const object of source.children){
    const copy=object.clone(false);copy.material=Array.isArray(object.material)?object.material.map(inverted):inverted(object.material);
    copy.userData.ownMaterial=false;copy.userData.reverseSide=true;group.add(copy);
  }
  for(const [key,material] of cache)if(!used.has(key)){material.dispose();cache.delete(key);}
}
