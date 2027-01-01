import {cubic} from './curves.js';

export const lilyStyle={
  background:'#112e2b',leaf:'#486e58',stem:'#bc9c60',edge:'#c9ad6c',vein:'#bfb173',frame:'#c29d59',
  petal:'#ffb5ce',secondaryPetal:'#6ec7fa',accent:'#f7c96a',
  rose:'#df688c',blush:'#ffe4d5',azure:'#367ca7',ice:'#c9ecf4',ink:'#362736'
};

// Each flower has a face, a folded underside and a pale edge. Keep these
// three tones together when moving a color from the lilies to the bells.
const pink=[lilyStyle.petal,lilyStyle.rose,lilyStyle.blush];
const sky=[lilyStyle.secondaryPetal,lilyStyle.azure,lilyStyle.ice];
const cream=['#fff0cc','#c69b61','#fffef4'];
export const cornflowerBlues={
  classic:['#2950ec','#23178e','#8bacff'],
  field:['#135bff','#301591','#78b5ff'],
  pale:['#3b81ff','#3934ae','#96caff'],
  electric:['#073fff','#36018c','#49baff']
};
const cornflower=cornflowerBlues.classic;
const ivory={
  background:'#f7eedb',leaf:'#427061',stem:'#305647',edge:'#263e39',vein:'#d4b674',
  frame:'#ac8547',accent:'#edbd62',ink:'#282545'
};
function flowerPair(id,name,lilies,bells,ground){
  const [petal,rose,blush]=lilies,[secondaryPetal,azure,ice]=bells;
  const blueFlower=lilies===cornflower?'lily':bells===cornflower?'harebell':null;
  return {version:1,pattern:'lily',id,name,blueFlower,colors:{...lilyStyle,...ground,petal,rose,blush,secondaryPetal,azure,ice}};
}
export const lilyPalettes=[
  flowerPair('A','Rose & cream',['#ff9fc4','#d63a75','#ffe1d8'],cream),
  flowerPair('B','Pink & raspberry',pink,['#ce2654','#810744','#ff8d8a']),
  flowerPair('C','Cream & sky',cream,sky),
  flowerPair('D','Blush & cornflower',['#ffd3db','#d77187','#fff6e8'],cornflower,ivory),
  flowerPair('E','Cornflower & wheat',cornflower,['#f5c35f','#c07624','#fff0ad'],ivory),
  flowerPair('F','Cornflower & poppy',cornflower,['#eb4536','#9a1e2f','#ffac76'],ivory)
];

// Keep the warm companion flower and all the non-floral paints intact.
// Always start from the saved pair so Classic restores the exact drawing.
export function withCornflowerBlue(pair,blue,cornflower=pair?.cornflower){
  const base=lilyPalettes.find(p=>p.id===pair?.id);
  if(!base?.blueFlower)return base||pair;
  if(!Object.hasOwn(cornflowerBlues,blue))blue='classic';
  if(!['V2','V2b','V5','V6'].includes(cornflower))cornflower=null;
  if(blue==='classic'&&!cornflower)return base;
  const [face,shadow,light]=cornflowerBlues[blue];
  const paints=base.blueFlower==='lily'?{petal:face,rose:shadow,blush:light}:{secondaryPetal:face,azure:shadow,ice:light};
  return {...base,blue,cornflower,colors:{...base.colors,...paints}};
}

// Draw in the upright flower's coordinates. The shared Nouveau transform then
// aligns its vertical axis with the last segment of the supporting stem.
function contour(coords,side){
  const point=i=>({x:coords[i+1],y:-side*coords[i],z:0});
  const path=[point(0)];
  for(let i=2;i<coords.length;i+=6)path.push(...cubic(path.at(-1),point(i),point(i+2),point(i+4),14).slice(1));
  return path;
}

export function drawLilyFlower(variant,add,detail,ridged=false){
  const {petal,secondaryPetal,rose,blush,azure,ice,ink,accent,leaf,edge,vein}=lilyStyle;
  // Give the tapered marks their own level between overlapping petals, so
  // ridges on a rear petal disappear under the curl in front of it.
  const level=layer=>ridged?2*layer:layer;
  const shape=(layer,fill,coords,side=1,stroke=ink,width=.015)=>add(contour(coords,side),fill,stroke,width,level(layer));
  const line=(layer,color,width,coords,side=1)=>add(contour(coords,side),null,color,width,level(layer),false);
  const ridge=(layer,fill,coords,side=1)=>add(contour(coords,side),fill,null,0,level(layer)+1);
  const sides=[-1,1];
  if(variant==='lily'){
    // The central standard and swept-back petals sit behind the curled lip.
    shape(0,petal,[0,-.52, -.1,-.01,-.41,.4,.06,.96, -.015,.59,.52,.49,0,-.52]);
    if(ridged){
      ridge(0,rose,[-.01,-.34, -.06,.01,-.24,.39,-.06,.72, -.17,.35,.01,.12,-.01,-.34]);
      ridge(0,blush,[.01,-.18, .088,.2,-.08,.56,.035,.87, .01,.54,.2,.29,.01,-.18]);
    }else line(0,blush,.023,[0,-.24, .12,.25,-.11,.51,.04,.89]);
    for(const s of sides){
      if(detail>=2)line(0,rose,.01,[.03,-.33, .10,.17,.22,.40,.03,.77],s);
      shape(1,rose,[.01,-.5, .04,.06,.13,.61,.68,.67, .39,.43,.76,.1,.01,-.5],s);
      shape(2,petal,[.01,-.49, .08,.14,.29,.45,.63,.64, .4,.4,.66,.07,.01,-.49],s);
      if(ridged){
        ridge(2,rose,[.062,-.35, .145,.036,.275,.374,.47,.51, .28,.30,.264,-.01,.062,-.35],s);
        ridge(2,blush,[.16,-.219, .29,.15,.37,.41,.569,.59, .39,.35,.39,.1,.16,-.219],s);
        ridge(2,blush,[.38,.04, .429,.18,.48,.33,.515,.415, .48,.22,.477,.16,.38,.04],s);
      }else line(2,blush,.022,[.04,-.3, .24,.13,.34,.36,.57,.58],s);
      if(detail>=2)line(2,rose,.01,[.09,-.32, .33,.03,.43,.27,.5,.43],s);
      shape(3,rose,[.01,-.45, .26,-.4,.51,.19,.81,.04, .99,-.05,.86,-.33,.68,-.34,
        .83,-.2,.69,-.12,.52,-.26, .36,-.39,.18,-.46,.01,-.45],s);
      if(detail>=2)line(3,blush,.011,[.44,-.26, .68,-.09,.93,-.11,.74,-.31],s);
      shape(4,blush,[.01,-.49, .17,-.12,.35,.3,.76,.22, .9,.19,.95,.04,.93,-.12,
        .7,.16,.53,-.37,.01,-.49],s);
      const rim=ridged?[.21,-.10,.4,.25,.72,.178, .84,.155,.895,.07]:[.24,-.1,.42,.18,.7,.14, .8,.13,.86,.06];
      shape(5,petal,[.01,-.5, ...rim,.9,-.06, .67,.12,.49,-.43,.01,-.5],s,rose,.009);
      line(5,rose,.012,[.02,-.46, .32,-.21,.47,.1,.76,.07],s);
      if(ridged){
        ridge(5,rose,[.04,-.46, .25,-.21,.39,-.02,.58,.04, .38,-.1,.24,-.34,.04,-.46],s);
        ridge(5,blush,[.31,-.23, .46,-.05,.72,.24,.856,.004, .71,.16,.53,-.075,.31,-.23],s);
        ridge(5,blush,[.53,-.07, .65,.02,.78,.08,.865,-.022, .76,.045,.66,-.02,.53,-.07],s);
      }
      if(detail>=3)for(const d of [.04,.08])line(5,blush,.009,[.15,-.31+d, .32,-.18+d,.46,.04+d,.68,.05+d],s);
    }
    // The stamens have separate ink and gold so the filaments read on pink.
    for(const i of [-2,-1,0,1,2]){
      const x=i*.15,y=.61-Math.abs(i)*.1;
      const axis=[0,-.38, x*.09,.03,x*.47,y-.05,x,y];
      line(6,ink,.028,axis);
      line(6,accent,.014,axis);
      shape(7,accent,[x-.032,y-.02, x-.052,y+.024,x+.02,y+.077,x+.036,y+.04,
        x+.054,y+.006,x-.008,y-.055,x-.032,y-.02],1,ink,.011);
    }
    for(const s of sides){
      shape(8,petal,[.01,-.51, .03,-.21,.19,-.15,.42,-.07, .27,-.23,.33,-.43,.01,-.51],s);
      if(ridged){
        ridge(8,rose,[.018,-.48, .051,-.275,.12,-.21,.29,-.13, .14,-.24,.12,-.37,.018,-.48],s);
        ridge(8,blush,[.05,-.46, .17,-.36,.21,-.23,.37,-.115, .26,-.27,.23,-.37,.05,-.46],s);
      }else line(8,blush,.018,[.03,-.48, .17,-.36,.2,-.26,.34,-.14],s);
    }
    shape(9,accent,[0,-.5, -.11,-.39,-.08,-.13,0,.03, .08,-.13,.11,-.39,0,-.5]);
    if(detail>=2)line(9,ink,.01,[0,-.46, .06,-.32,-.06,-.16,0,-.04]);
    return;
  }

  // The hanging bell has a dark interior behind three scalloped lobes.
  shape(0,azure,[0,-.75, -.61,-.58,-.34,.26,-.72,.42, -.37,.75,.37,.75,.72,.42,
    .34,.26,.61,-.58,0,-.75]);
  for(const s of [-1,0,1]){
    const x=s*.22,y=s?.73:.89;
    line(1,ink,.033,[0,.15, 0,.39,x,.52,x,y]);
    line(1,accent,.018,[0,.15, 0,.39,x,.52,x,y]);
    shape(2,accent,[x,y-.08, x-.094,y,x-.04,y+.05,x,y+.05, x+.04,y+.05,x+.094,y,x,y-.08]);
  }
  for(const s of sides){
    shape(3,ice,[.015,-.74, .6,-.61,.3,.23,.74,.4, .44,.41,.42,.7,.25,.62,
      .03,.5,.015,-.12,.015,-.74],s);
    const rim=ridged?[.56,-.56,.29,.25,.68,.4]:[.52,-.52,.26,.23,.64,.4];
    shape(4,secondaryPetal,[.015,-.72, ...rim, .38,.44,.27,.73,.11,.38,
      .04,.13,.04,-.07,.015,-.72],s,azure,.012);
    line(4,azure,.014,[.06,-.55, .37,-.31,.2,.29,.5,.46],s);
    if(ridged){
      ridge(4,azure,[.15,-.598, .34,-.38,.226,.16,.488,.371, .28,.09,.43,-.33,.15,-.598],s);
      ridge(4,ice,[.185,-.415, .275,-.153,.221,.24,.426,.44, .274,.239,.341,-.144,.185,-.415],s);
    }
    if(detail>=2)line(4,ice,.015,[.14,-.46, .33,-.21,.26,.14,.46,.36],s);
  }
  shape(5,secondaryPetal,[0,-.75, -.36,-.42,-.11,.29,-.34,.53, -.18,.41,-.09,.64,0,.69,
    .09,.64,.18,.41,.34,.53, .11,.29,.36,-.42,0,-.75]);
  for(const s of sides){
    if(ridged){
      ridge(5,azure,[.008,-.65, .015,-.26,.05,.22,.028,.56, .125,.15,.13,-.34,.008,-.65],s);
      ridge(5,ice,[.102,-.4, .18,-.08,.12,.27,.25,.49, .19,.23,.25,-.04,.102,-.4],s);
      ridge(5,ice,[.1,.03, .088,.20,.15,.42,.19,.46, .14,.31,.14,.12,.1,.03],s);
    }else line(5,ice,.021,[.01,-.63, .18,-.4,.06,.23,.22,.48],s);
    if(detail>=3)line(5,azure,.011,[.04,-.58, .24,-.39,.12,.23,.27,.45],s);
    shape(6,leaf,[.01,-.75, .24,-.7,.32,-.54,.41,-.26, .26,-.41,.09,-.49,.01,-.75],s,edge);
    if(detail>=2)line(6,vein,.012,[.05,-.71, .18,-.65,.3,-.47,.36,-.34],s);
  }
  line(5,azure,.018,[0,-.69, 0,-.42,0,.31,0,.59]);
  shape(7,leaf,[0,-.75, -.14,-.61,-.07,-.42,0,-.31, .07,-.42,.14,-.61,0,-.75],1,edge);
  if(detail>=2)line(7,vein,.012,[0,-.7, 0,-.62,0,-.50,0,-.37]);
}
