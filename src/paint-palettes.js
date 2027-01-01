export const paintedPatterns=['iris','lily','rose','ginkgo','wheatfield'];
export const paintGrounds=[
  {wash:'rose',name:'Dusty rose',background:'#deaeb9',shade:'#bc91a8'},
  {wash:'leaf',name:'More gold',background:'#edb4b1',shade:'#d6909d'},
  {wash:'mauve',name:'Mauve',background:'#d6a1b1',shade:'#a67695'}
];
// Each family has a saturated face, a second hue, a lit edge, a folded
// surface and a shadow. These relationships survive a change of ground.
export const petalInks=[
  ['cherry','Cherry',  '#c0113c','#e73236','#ffa59a','#ff585f','#780b37','#360e29','#23493e'],
  ['flame','Flame',    '#ef3c12','#fb6b13','#ffdc7f','#ff9441','#a01b11','#410d22','#2d534b'],
  ['pink','Azalea',    '#e61579','#ff4785','#ffd3ce','#ff91aa','#8e0b52','#3a0c35','#213f40'],
  ['jade','Jade',      '#007062','#00a18e','#b9edc9','#57d2ad','#004747','#082930','#324a3e'],
  ['violet','Violet',  '#5536b0','#435dda','#9bb8ff','#9874e0','#271777','#160e44','#205347']
].map(([id,name,petal,secondaryPetal,light,turn,shadow,ink,leaf])=>({id,name,colors:{petal,secondaryPetal,light,turn,shadow,ink,leaf}}));

export function paintPalette(pattern,wash='rose',flower='cherry',lightAngle=0,sheen=24){
  const ground=paintGrounds.find(p=>p.wash===wash),flowers=petalInks.find(p=>p.id===flower);
  if(!ground||!flowers||!paintedPatterns.includes(pattern))return null;
  const colors={...flowers.colors,background:ground.background,shade:ground.shade,
    cream:'#fff0c8',stem:'#432732',vein:'#d4ae68',edge:'#1b3035',frame:'#955b34',
    accent:'#f2b342',glint:'#fff3ae',paper:'#fcf5e6',straw:'#b37832',stubble:'#916033',
    cornflower:'#284b4b',poppy:'#492d40'};
  return {version:1,pattern,wash,flower,lightAngle,sheen,name:flowers.name+' · '+ground.name,colors};
}

// The original motifs mix style names with literal inks. Map the known
// paints separately to retain the gold stamens and contrasting veins.
const inks={
  // Iris, rose, ginkgo
  '#a59ac7':'turn','#8a79af':'petal','#b0a1c7':'light','#736294':'shadow','#8c77a6':'secondaryPetal',
  '#4e4261':'ink','#d7c8db':'light','#9b83b0':'secondaryPetal','#d8b15c':'glint','#e1ba64':'accent','#f7e5a5':'glint',
  '#bb6f64':'petal','#d4967f':'turn','#e3b394':'light','#764c43':'ink','#b47a60':'petal','#8c564a':'ink',
  '#ecc4a0':'light','#a77347':'accent','#f7dbab':'glint',
  '#a9b88c':'petal','#d6c48c':'ink','#54796b':'turn','#d6ce9a':'light','#698c74':'shadow','#c7af66':'accent',
  // Bells, small stars and pods
  '#e9dfba':'cream','#eed0a7':'cream','#d5c795':'cream','#b6a1c4':'turn','#d3a184':'turn','#9eae82':'turn',
  '#70616e':'ink','#80624b':'ink','#6d805e':'ink','#c2a15c':'accent','#b4874b':'accent','#c3a45f':'accent','#779780':'leaf',
  '#df688c':'shadow','#ffe4d5':'light','#367ca7':'shadow','#c9ecf4':'light',
  // Wheatfield
  '#3b81ff':'turn','#3934ae':'shadow','#96caff':'light','#301591':'shadow','#78b5ff':'light',
  '#9252eb':'turn','#9461ee':'turn','#9055ed':'turn','#2e202e':'ink','#94182a':'ink','#cc1825':'shadow','#ff4328':'turn','#ff7241':'light',
  '#ff72a7':'turn','#b52866':'shadow','#ffcddd':'light','#de56aa':'petal',
  '#ac6b16':'frame','#fff2a1':'glint','#e99c16':'straw','#ffda44':'cream','#96a05a':'accent','#48402c':'ink'
};
export function paintRole(hex,role){
  return role||inks[hex];
}

// Assign existing surfaces different inks, without changing their outlines
// or consuming any of the generator's random sequence.
export function shadePetals(motif,parts){
  const {variant,center}=motif;
  const cool=Math.sin(center.x*.23+center.y*.08)>0;
  let side=0;
  for(const part of parts){
    if(!part.fill)continue;
    const i=part.layer;
    let role;
    if(variant==='lily'){
      if(i===2||i===5){
        const left=part.points[Math.floor(part.points.length/2)].x<center.x;
        role=i===2?(left?'light':'petal'):(left?'secondaryPetal':'shadow');
      }else if(i===0)role=cool?'turn':'secondaryPetal';
      else if(i===3)role='ink';
    }else if(variant==='harebell'){
      if(i===4)role=side++?'shadow':cool?'turn':'secondaryPetal';
      if(i===5)role=cool?'petal':'secondaryPetal';
    }else if(variant==='iris'&&cool)role=['light','turn','secondaryPetal','petal','shadow'][i];
    else if(variant==='starflower'&&i===0)role=['secondaryPetal','light','turn','petal','shadow','petal'][side++];
    else if(variant==='bellflower'&&cool)role=['petal','light'][i];
    else if(variant==='rose')role=(cool?['secondaryPetal','shadow','turn']:['shadow','petal','light'])[i];
    else if(variant==='ginkgo'&&i===0)role=cool?'secondaryPetal':'petal';
    else if(variant==='field-poppy'&&i%4===0)role=['petal','turn','secondaryPetal','shadow'][i/4];
    if(role)part.paletteRole=role;
  }
  return parts;
}
