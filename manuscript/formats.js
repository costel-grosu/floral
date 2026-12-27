// Work in compact drawing coordinates; SVG/PNG exports use the native pixels.
// Resolution must not multiply the size of the growth engine's search grid.
const folio={id:'folio',name:'Manuscript page',width:760,height:1000,outputWidth:760,outputHeight:1000,tablet:false,
  textSafe:{x:122,y:123,width:516,height:761},hardInset:33,paintInset:29,gap:2,motifSize:1,
  ground:[[31,31,698,83],[31,114,81,780],[648,114,81,780],[31,894,698,75]],
  frames:[[31,31,698,938,'gold',.8],[37,37,686,926,'goldLight',.6],[112,114,536,780,'gold',.7]],
  text:{left:142,right:618,titleY:176,bottom:853,kickerY:140,folioY:875}};

function tablet(id,name,width,height,outputWidth,outputHeight){
  const border=53.2; // 7% of the 760-unit short edge = exactly 140 native pixels.
  return {id,name,width,height,outputWidth,outputHeight,tablet:true,borderWidth:border,borderPixels:140,
    textSafe:{x:border,y:border,width:width-2*border,height:height-2*border},
    hardInset:1.6,paintInset:.4,gap:1.2,motifSize:border/88,
    ground:[[0,0,width,border],[0,border,border,height-2*border],[width-border,border,border,height-2*border],[0,height-border,width,border]],
    frames:[[.4,.4,width-.8,height-.8,'gold',.8],[border-.4,border-.4,width-2*border+.8,height-2*border+.8,'gold',.7]],
    text:{left:border+24,right:width-border-24,titleY:border+64,bottom:height-border-35,kickerY:border+28,folioY:height-border-14}};
}

export const PAGE_FORMATS={folio,
  'oneplus-pad':tablet('oneplus-pad','OnePlus Pad · portrait',760,1064,2000,2800),
  'oneplus-pad-landscape':tablet('oneplus-pad-landscape','OnePlus Pad · landscape',1064,760,2800,2000)};

export function pageFormat(settings={}){return PAGE_FORMATS[settings.format]||folio;}
