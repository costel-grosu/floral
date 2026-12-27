// Coordinated color variations for finished artwork. Growth data is untouched.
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
export function createPalette(seed){
  const random=randomSource(seed),family=PALETTE_FAMILIES[Math.floor(random()*PALETTE_FAMILIES.length)],shift=(random()-.5)*24,dark=random()<.38,flower=wrap(family.flower+shift),leaf=wrap(family.leaf+shift*.6),s=.38+random()*.15;
  const colors={
    background:hslColor(dark?leaf:flower,.20,dark?.095:.94),paper:hslColor(flower,.25,.965),
    leaf:hslColor(leaf,.23+(dark?.12:0),dark?.53:.36),stem:hslColor(leaf,.24,dark?.64:.29),
    edge:hslColor(leaf,.23,dark?.77:.22),vein:hslColor(leaf-20,.32,dark?.78:.72),
    frame:hslColor(flower+35,.28,dark?.65:.47),accent:hslColor(flower+28,s,dark?.67:.47),
    petal:hslColor(flower,s,dark?.65:.64),light:hslColor(flower+12,.28,.84),ink:hslColor(flower,.23,.19)
  };
  return {version:1,seed:seed>>>0,name:family.name+(dark?' · dusk':''),flowerHue:flower,saturation:s,dark,colors};
}
export function paletteColor(color,palette,style={},role=null){
  if(!palette||palette.version!==1||!palette.colors)return color;
  const source=colorHSL(color);if(!source)return color;
  const usable=value=>/^#[a-f\d]{6}$/i.test(value||'')?value:null,colors=palette.colors;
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
export function paletteSwatches(palette){return palette?['background','leaf','petal','accent','light'].map(role=>palette.colors[role]):[];}
