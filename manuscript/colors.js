import {colorHSL,hslColor,paletteColor} from '../src/palette.js';
import {meadowGreens,wheatfieldStudy} from '../src/wheatfield.js';
export const bookGreens={...meadowGreens,Celadon:'#c6d9c0',Linden:'#e1e6c9',Sage:'#9bbba4'};

function meadowGround(settings){
  if(settings.motif!=='wheatfield'||settings.growth!=='motif')return null;
  const choice=settings.borderBackground||'auto';
  return choice==='auto'?'Celadon':Object.hasOwn(bookGreens,choice)?choice:null;
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function borderBackgroundColor(settings,palette){
  const green=meadowGround(settings);
  if(green)return bookGreens[green];
  const choice=settings.borderBackground||'auto';
  if(choice==='paper')return palette.paper;
  return choice==='deep'||(choice==='auto'&&settings.treatment==='illuminated')?palette.borderDeep:palette.borderTint;
}

// Whole flowers keep a color identity, including their engraving and shading.
// Companion species carry the other primaries; petals are not randomized.
export function motifColorFamily(motif,pattern){
  if(!motif||motif.kind!=='flower')return 'foliage';
  if(motif.visitor||motif.variant?.startsWith('swallowtail'))return 'insect';
  const variant=motif.variant||'';
  if(variant.endsWith('cornflower'))return 'blue';
  if(variant==='wheat-ear')return 'gold';
  if(variant.startsWith('striped-tulip'))return 'tulip';
  if(/ginkgo|seedpod|seedcluster/.test(variant))return 'gold';
  if(variant==='palmette')return 'foliage';
  if(variant==='starflower')return pattern==='ginkgo'?'blue':'gold';
  if(variant==='bellflower')return pattern==='iris'?'red':'blue';
  if(variant==='microfloret'||variant==='bud')return 'red';
  if(variant.startsWith('hydrangea')){
    return pattern==='botanical-hydrangea'&&variant!=='hydrangea-head-botanical'?'red':'blue';
  }
  return variant==='iris'?'blue':'red';
}

export function createMarginPaint(palette,style,settings,pattern){
  const green=meadowGround(settings);
  if(green){
    const field=wheatfieldStudy.fieldPalette(green)||{version:1,pattern:'wheatfield',colors:{...style,
      stem:'#376553',leaf:'#47765a',edge:'#315944',vein:'#d4db9c',cornflower:'#32634f',poppy:'#456334',
      stubble:'#ad8035',straw:'#ba8327',frame:'#ae8132'}},colors=new Map();
    return color=>{
      if(!color)return null;
      if(!colors.has(color))colors.set(color,paletteColor(color,field,style));
      return colors.get(color);
    };
  }
  const dark=colorHSL(borderBackgroundColor(settings,palette)).l<.4;
  const tones=Object.fromEntries(Object.entries(palette.primaries).map(([name,color])=>[name,colorHSL(color)]));
  const leaf=colorHSL(palette.leaf),vein=colorHSL(palette.leafLight);
  const colors={background:palette.paper,paper:palette.paper,leaf:dark?hslColor(leaf.h,leaf.s,Math.max(.54,leaf.l)):palette.leaf,
    stem:dark?hslColor(leaf.h,leaf.s,Math.max(.58,leaf.l)):palette.leaf,
    edge:dark?hslColor(leaf.h,.24,.25):palette.ink,vein:dark?hslColor(vein.h,vein.s,Math.max(.73,vein.l)):palette.leafLight,
    frame:palette.gold,accent:palette.gold,petal:palette.petal,light:palette.petalLight,ink:'#29252c'};
  const coordinated={version:1,colors,flowerHue:tones.blue.h,saturation:tones.blue.s,dark};
  const cache=new Map(),sourceColors=new Map();
  const sourceOf=color=>{
    if(!sourceColors.has(color))sourceColors.set(color,colorHSL(color));
    return sourceColors.get(color);
  };
  const same=(source,color)=>color&&source.hex===sourceOf(color)?.hex;
  const tone=(source,family,stroke=false)=>{
    const target=tones[family];
    const light=clamp(target.l+(source.l-.55)*.82+(dark?.045:0)-(stroke&&source.l<.7?.025:0),.22,.91);
    return hslColor(target.h,clamp(target.s*(.88+source.s*.24),.28,.76),light);
  };
  const paint=(color,role,family='foliage',stroke=false)=>{
    if(!color)return null;
    const key=[color,role||'',family,stroke].join('|');
    if(cache.has(key))return cache.get(key);
    const source=sourceOf(color);let result=color;
    if(source){
      if(family==='insect'){
        // Keep swallowtails recognizable: cream wings, dark bands, blue spots,
        // and red eyespots, including on a dark margin.
        result=role==='insect-ink'||role==='insect-body'?colors.ink:
          role==='insect-wing'?hslColor(tones.gold.h,.62,.83):
          role==='insect-blue'?palette.primaries.blue:
          role==='insect-warm'?palette.primaries.red:paletteColor(color,coordinated,style,role);
      }else if(family==='foliage')result=paletteColor(color,coordinated,style,role);
      else if(same(source,style.leaf)||same(source,style.stem))result=colors.leaf;
      else if(source.h>=75&&source.h<=170&&source.s>.16&&source.l<.8){
        // Green calyces, terminal buds and fan leaves remain botanical.
        result=hslColor(leaf.h,leaf.s,clamp(colorHSL(colors.leaf).l+(source.l-.5)*.6,.27,.76));
      }else if(source.l<.19)result=colors.ink;
      else{
        let pigment=family==='tulip'?'gold':family;
        // Cream-colored petal fields follow their flower family; stronger
        // gold centers and engraved lines keep their warm counterpoint.
        if(source.h>=35&&source.h<75&&source.s>.24&&(source.l<.65||stroke))pigment='gold';
        // Preserve the red flame markings on pale, golden tulip cups.
        else if(family==='tulip'&&source.h<35&&source.s>.4)pigment='red';
        result=tone(source,pigment,stroke);
      }
    }
    cache.set(key,result);return result;
  };
  return paint;
}
