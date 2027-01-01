// Coordinated color variations for finished artwork. Growth data is untouched.
import {paintRole,petalInks} from './paint-palettes.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=h=>(h%360+360)%360;
export const PALETTE_FAMILIES=[
  {name:'Rose & olive',flower:350,leaf:84},
  {name:'Iris & sage',flower:264,leaf:145},
  {name:'Copper & pine',flower:24,leaf:164},
  {name:'Berry & jade',flower:321,leaf:164},
  {name:'Cobalt & ochre',flower:222,leaf:66},
  {name:'Apricot & teal',flower:18,leaf:181}
];
function randomSource(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
export function hslColor(h,s,l){
  h=wrap(h)/360;s=clamp(s,0,1);l=clamp(l,0,1);
  const channel=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};
  return '#'+channel(0)+channel(8)+channel(4);
}
export function colorHSL(color){
  const hex=typeof color==='number'?color.toString(16).padStart(6,'0'):String(color).replace('#','');
  if(!/^[a-f\d]{6}$/i.test(hex))return null;
  const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
  const h=!d?0:max===r?60*((g-b)/d+(g<b?6:0)):max===g?60*((b-r)/d+2):60*((r-g)/d+4);
  return {h,s:d?d/(1-Math.abs(2*l-1)):0,l,hex:'#'+hex.toLowerCase()};
}
export function createPalette(seed,background=null){
  const random=randomSource(seed),family=PALETTE_FAMILIES[Math.floor(random()*PALETTE_FAMILIES.length)],shift=(random()-.5)*24;
  const randomDark=random()<.38,flower=wrap(family.flower+shift),leaf=wrap(family.leaf+shift*.6),s=.38+random()*.15;
  // Keep the selected panel and choose legible stem and foliage tones.
  const fixed=background&&background.mode!=='auto';
  const bottom=background?.mode==='solid'?background.color:background?.shade||background?.color;
  const dark=fixed?colorHSL(background.color).l+colorHSL(bottom).l<1:randomDark;
  const colors={
    background:hslColor(dark?leaf:flower,.20,dark?.095:.94),paper:hslColor(flower,.25,.965),
    leaf:hslColor(leaf,.23+(dark?.12:0),dark?.53:.36),stem:hslColor(leaf,.24,dark?.64:.29),
    edge:hslColor(leaf,.23,dark?.77:.22),vein:hslColor(leaf-20,.32,dark?.78:.72),
    frame:hslColor(flower+35,.28,dark?.65:.47),accent:hslColor(flower+28,s,dark?.67:.47),
    petal:hslColor(flower,s,dark?.65:.64),light:hslColor(flower+12,.28,.84),ink:hslColor(flower,.23,.19)
  };
  return {version:1,seed:seed>>>0,name:family.name+(dark?' · dusk':''),flowerHue:flower,saturation:s,dark,colors};
}
// Background and motif edits sit above the current study palette. In
// particular, the panel in Meadow shares its original ink with wing spots.
export function appearance(pattern,style,{palette=null,background=null,inks=null}={}){
  let ground=background;
  if(!ground&&palette?.wash){
    const {colors,wash,lightAngle,sheen}=palette;
    ground={mode:'gold',wash,color:colors.background,shade:colors.shade,lightAngle,sheen};
  }
  if(!ground||ground.mode==='auto')ground={mode:'auto',color:paletteColor(style.background,palette,style)};
  const paints={...petalInks.find(p=>p.id===inks?.flower)?.colors};
  delete paints.leaf;
  if(inks?.petal){
    const {h,s,l}=colorHSL(inks.petal);
    Object.assign(paints,{petal:inks.petal,secondaryPetal:hslColor(h+10,s,l+.08),
      light:hslColor(h+14,s*.78,l+.69*(1-l)),turn:hslColor(h+7,s,l+.35*(1-l)),
      shadow:hslColor(h-12,s,.56*l),ink:hslColor(h-18,s*.74,Math.min(.2,l*.32))});
  }
  if(inks?.leaf)paints.leaf=inks.leaf;
  if(inks?.stem)paints.stem=inks.stem;
  const applied=inks||background?{...palette,panelColor:ground.color,inkPattern:pattern,paints:inks?paints:null}:palette;
  return {palette:applied,ground};
}

const extraInks={
  // Photo motifs. Their petal colors also occur in frames and insect wings.
  '#776ce9':'petal','#343cb9':'shadow','#1394ba':'secondaryPetal','#a1c8e4':'light','#9692f3':'turn',
  '#955496':'petal','#816291':'shadow','#f0e8cb':'light',
  '#d3cebe':'light','#3f2218':'shadow','#ac4625':'petal',
  // The paper studies use literal paints for the bells and rosettes.
  '#168caf':'secondaryPetal','#132a31':'ink','#c996b2':'petal','#28212a':'ink',
  '#392735':'shadow','#e1b5cd':'turn','#e9c7d9':'light'
};
function editedInk(hex,style,role,{paints,inkPattern}){
  if(role==='main-stem')return paints.stem;
  if(role==='main-leaf')return paints.leaf;
  if(role?.startsWith('insect-'))return;
  if(inkPattern==='willow'||inkPattern==='spirals'){
    if(hex===style.leaf)return paints.leaf||paints.petal;
    if(hex===style.edge)return paints.leaf?paints.petal:paints.ink;
    if(hex==='#4c623b'||hex==='#63855a')return paints.shadow;
  }
  if(inkPattern!=='vase'&&(hex===style.leaf||hex===style.secondaryLeaf||hex===style.straw))return paints.leaf;
  const key=paintRole(hex,role)||extraInks[hex]||
    (hex===style.petalShade?'shadow':hex===style.petal?'petal':hex===style.secondaryPetal?'secondaryPetal':
      hex===style.light?'light':hex===style.ink?'ink':null);
  return paints[key];
}
export function paletteColor(color,palette,style={},role=null){
  if(role==='panel'&&palette?.panelColor)return palette.panelColor;
  if(palette?.paints){
    const ink=editedInk(colorHSL(color)?.hex,style,role,palette);
    if(ink)return ink;
  }
  if(role==='panel'||role==='main-stem'||role==='main-leaf')role=null;
  if(!palette||palette.version!==1||!palette.colors)return color;
  const source=colorHSL(color);if(!source)return color;
  const usable=value=>/^#[a-f\d]{6}$/i.test(value||'')?value:null,colors=palette.colors;
  // Motif-specific palettes explicitly name the original paint roles.
  // Keep the paper and any unassigned details in their original colors.
  if(palette.pattern){
    if(palette.wash&&source.hex==='#faf8ee')return usable(colors.paper)||color;
    const key=(palette.wash&&paintRole(source.hex,role))||Object.keys(colors).find(key=>style[key]===source.hex);
    return usable(colors[key])||color;
  }
  // Wing markings must stay dark against pale wing fields in both light and
  // dusk variations, even when the plant's edge color is deliberately pale.
  const insectRole={'insect-ink':'ink','insect-wing':'light','insect-body':palette.dark?'light':'ink','insect-blue':'leaf','insect-warm':'accent'}[role];
  if(insectRole)return usable(colors[insectRole])||color;
  if(source.hex==='#faf8ee')return usable(colors.paper)||color;
  // Shared original colors keep a shared replacement, so existing material
  // batches remain valid. Explicit leaf/stem/background roles take priority.
  for(const role of ['background','leaf','stem','edge','vein','frame','accent'])if(colorHSL(style[role])?.hex===source.hex)return usable(colors[role])||color;
  if(colorHSL(style.secondaryLeaf)?.hex===source.hex){
    const leaf=colorHSL(usable(colors.leaf));
    return leaf?hslColor(leaf.h,leaf.s*.85,clamp(leaf.l+(palette.dark?.07:-.07),.25,.78)):color;
  }
  if(source.s<.18&&source.l>.68)return usable(colors.light)||color;
  if(source.l<.19)return usable(colors.ink)||color;
  const hue=Number.isFinite(palette.flowerHue)?palette.flowerHue:0,saturation=Number.isFinite(palette.saturation)?palette.saturation:.45;
  return hslColor(hue+Math.sin(source.h*Math.PI/180)*18,clamp(saturation*(.70+source.s*.55),.20,.70),clamp(.19+source.l*.68,.25,.86));
}
export function paletteSwatches(palette){
  if(!palette)return [];
  const {background,leaf,petal,secondaryPetal,accent,light}=palette.colors;
  if(palette.wash)return [background,palette.colors.cream,light,petal,palette.colors.shadow];
  return secondaryPetal?[background,leaf,petal,secondaryPetal,accent]:[background,leaf,petal,accent,light];
}
