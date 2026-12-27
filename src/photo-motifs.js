// Stylized vector extractions from the three local reference photos.
// Color provenance and observed vs interpreted features: photos/motif-study.md.
import {cubic} from './curves.js';
import {botanicalMotifGeometry} from './photo-botanical.js';
import {swallowtailGeometry} from './swallowtail.js';
const P=(x,y)=>({x,y,z:0});
export const PHOTO_PATTERN_PALETTES={'photo-hydrangea':'hydrangea','photo-meadow':'meadow','photo-flemish':'flemish','botanical-hydrangea':'hydrangea','botanical-meadow':'meadow','botanical-flemish':'flemish'};

export const PHOTO_PALETTES={
  hydrangea:{name:'Hydrangea blue',source:'photos/hydrangeas-7367535.jpg',swatches:['#776ce9','#343cb9','#1394ba','#9692f3','#a1c8e4','#6c9846','#101c24'],
    style:{background:'#101c24',leaf:'#6c9846',stem:'#1394ba',edge:'#343cb9',frame:'#a1c8e4',vein:'#a1c8e4',accent:'#9692f3'},
    petal:'#776ce9',shade:'#343cb9',inner:'#1394ba',light:'#a1c8e4',center:'#6c9846'},
  meadow:{name:'Butterfly meadow',source:'photos/fluture1.jpg',swatches:['#f0e8cb','#20231f','#955496','#816291','#a25811','#758da9','#acbb7d','#324226','#1a220a'],insectBlue:'#758da9',
    style:{background:'#f0e8cb',leaf:'#acbb7d',stem:'#324226',edge:'#20231f',frame:'#816291',vein:'#f0e8cb',accent:'#a25811'},
    petal:'#955496',shade:'#816291',inner:'#a25811',light:'#f0e8cb',center:'#a25811'},
  flemish:{name:'Flemish dusk',source:'photos/flemish flowers print.jpg',swatches:['#1c1014','#d3cebe','#3f2218','#ac4625','#465e5a','#a47e2a','#acb678','#180d1b'],
    style:{background:'#1c1014',leaf:'#465e5a',stem:'#465e5a',edge:'#180d1b',frame:'#a47e2a',vein:'#acb678',accent:'#ac4625'},
    petal:'#d3cebe',shade:'#3f2218',inner:'#ac4625',light:'#d3cebe',center:'#a47e2a'}
};

export const PHOTO_MOTIFS={
  'hydrangea-floret':{name:'Hydrangea floret',palette:'hydrangea',source:'photos/hydrangeas-7367535.jpg',role:'four broad sepals and a small button center',tiers:['medium','small']},
  'hydrangea-head':{name:'Hydrangea head',palette:'hydrangea',source:'photos/hydrangeas-7367535.jpg',role:'a compact repetition of seven four-lobed florets',tiers:['large']},
  'buddleia-spike':{name:'Lilac flower spike',palette:'meadow',source:'photos/fluture1.jpg',role:'paired small flowers tapering into green terminal buds',tiers:['large','medium']},
  swallowtail:{name:'Swallowtail · coada rândunicii',palette:'meadow',source:'photos/fluture1.jpg',role:'triangular cream forewings, scalloped hindwings, paired narrow tails and dark tiger bands',tiers:['large','medium']},
  'striped-tulip':{name:'Striped tulip cup',palette:'flemish',source:'photos/flemish flowers print.jpg',role:'ivory cupped petals with narrow red-brown flame markings',tiers:['large','medium']},
  'fringed-poppy':{name:'Fringed poppy',palette:'flemish',source:'photos/flemish flowers print.jpg',role:'an uneven warm corolla around a dark center and fine stamens',tiers:['large','medium']}
};
export const BOTANICAL_MOTIFS=Object.fromEntries(Object.entries(PHOTO_MOTIFS).map(([id,motif])=>[id+'-botanical',{...motif,name:motif.name+' · botanical'}]));
for(const [id,role] of Object.entries({'hydrangea-floret':'four veined sepals around a small button center','hydrangea-head':'nineteen irregular florets connected by branching pedicels','buddleia-spike':'twenty-eight small florets on a tapered axis ending in green buds',swallowtail:'separate forewings and hindwings, wing veins, markings and antennae','striped-tulip':'a broad layered cup with lobed opening and tapered flame markings','fringed-poppy':'two irregular petal whorls around stamens and a ridged seed center'}))BOTANICAL_MOTIFS[id+'-botanical'].role=role;
BOTANICAL_MOTIFS['hydrangea-spray-botanical']={...PHOTO_MOTIFS['hydrangea-head'],name:'Young hydrangea spray',role:'seven florets on a branching spray',tiers:['medium']};

const ring=(r,n=48)=>Array.from({length:n+1},(_,i)=>P(r*Math.cos(i*Math.PI*2/n),r*Math.sin(i*Math.PI*2/n)));
const lens=(root,a,b,tip,d,e)=>[...cubic(root,a,b,tip,20),...cubic(tip,d,e,root,20).slice(1)];
const fourLobes=(r=1)=>Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2,d=r*(.78+.17*Math.cos(4*a)+.014*Math.sin(7*a));return P(d*Math.cos(a),d*Math.sin(a));});

// Same points/fill/stroke/width/closed/layer contract as motifGeometry().
// Geometry stays within motif.radius; the source photos are never embedded.
export function photoMotifGeometry(motif,paletteId=motif.palette||(PHOTO_MOTIFS[motif.variant]||BOTANICAL_MOTIFS[motif.variant])?.palette,detail=1){
  const definition=PHOTO_MOTIFS[motif.variant]||BOTANICAL_MOTIFS[motif.variant];if(!definition)return null;
  const palette=PHOTO_PALETTES[paletteId]||PHOTO_PALETTES[definition.palette],style=palette.style;
  const botanical=botanicalMotifGeometry(motif,palette,paletteId,detail);if(botanical)return botanical;
  if(motif.variant==='swallowtail')return swallowtailGeometry(motif,palette,{paletteId,detail});
  const r=motif.radius,c=motif.center,angle=motif.angle||0,shapes=[];
  const place=(points,center=P(0,0),size=1,rotation=0)=>points.map(p=>P(center.x+size*(p.x*Math.cos(rotation)-p.y*Math.sin(rotation)),center.y+size*(p.x*Math.sin(rotation)+p.y*Math.cos(rotation))));
  const add=(points,fill,stroke=null,width=.012,layer=0,closed=true)=>shapes.push({points:place(points,c,r,angle),fill,stroke,width:width*r,layer,closed});
  const floret=(center,size,rotation=0)=>{
    const shape=points=>place(points,center,size,rotation);
    add(shape(fourLobes()),palette.petal,palette.light,.014*size,0);
    add(shape(fourLobes(.78)),paletteId==='flemish'?style.vein:palette.inner,null,0,1);
    for(let i=0;i<4;i++)add(shape(place(cubic(P(.16,0),P(.32,-.035),P(.58,.035),P(.74,0),12),P(0,0),1,i*Math.PI/2)),null,palette.light,.014*size,1,false);
    add(shape(fourLobes(.39)),palette.light,null,0,2);
    add(shape(ring(.115,24)),palette.center,palette.inner,.013*size,3);
  };
  if(motif.variant==='hydrangea-floret')floret(P(0,0),1,.13);
  if(motif.variant==='hydrangea-head'){
    for(let i=0;i<6;i++){const a=i*Math.PI/3;floret(P(.61*Math.cos(a),.61*Math.sin(a)),.285,i*.29);}
    floret(P(0,0),.285,.4);
  }
  if(motif.variant==='buddleia-spike'){
    add(cubic(P(-.94,0),P(-.35,.025),P(.35,-.025),P(.91,0),40),null,style.stem,.035,0,false);
    const xs=[-.63,-.26,.11,.44,.73],ys=[.25,.23,.19,.14,.08],sizes=[.17,.155,.14,.11,.065];
    for(let i=0;i<xs.length;i++)for(const side of [-1,1]){
      const center=P(xs[i],side*ys[i]),size=sizes[i];
      add(cubic(P(xs[i]-.10,0),P(xs[i]-.04,side*ys[i]*.3),P(xs[i],side*ys[i]*.65),center,12),null,style.stem,.018,0,false);
      add(place(fourLobes(),center,size,i*.18),i%2?palette.shade:palette.petal,style.edge,.009,1);
      add(place(ring(.27,24),center,size),palette.inner,null,0,2);
      add(place(ring(.10,16),center,size),palette.light,null,0,3);
    }
    add(place(ring(.065,24),P(.89,0)),style.leaf,style.stem,.01,1);
  }
  if(motif.variant==='striped-tulip'){
    const root=P(-.82,0),cup=[...cubic(root,P(-.58,-.50),P(.25,-.78),P(.77,-.49),24),
      ...cubic(P(.77,-.49),P(.86,-.27),P(.66,-.08),P(.53,-.035),16).slice(1),
      ...cubic(P(.53,-.035),P(.78,-.20),P(.90,-.13),P(.96,0),16).slice(1),
      ...cubic(P(.96,0),P(.90,.13),P(.78,.20),P(.53,.035),16).slice(1),
      ...cubic(P(.53,.035),P(.66,.08),P(.86,.27),P(.77,.49),16).slice(1),
      ...cubic(P(.77,.49),P(.25,.78),P(-.58,.50),root,24).slice(1)];
    add(cup,palette.petal,palette.shade,.018,0);
    for(const side of [-1,1]){
      add(cubic(root,P(-.14,side*.40),P(.35,side*.55),P(.72,side*.43),30),null,palette.shade,.045,0,false);
      add(cubic(P(-.66,side*.08),P(-.09,side*.27),P(.34,side*.39),P(.66,side*.40),24),null,palette.inner,.020,0,false);
    }
    add(lens(root,P(-.25,-.33),P(.44,-.38),P(.94,0),P(.44,.38),P(-.25,.33)),palette.light,palette.shade,.015,1);
    for(let i=-2;i<=2;i++){
      const y=i*.083;
      add(cubic(P(-.69,y*.3),P(-.28,y*1.2),P(.34,y*1.4),P(.77,y*.5),30),null,i%2?palette.inner:palette.shade,i===0?.025:.014,1,false);
    }
  }
  if(motif.variant==='fringed-poppy'){
    const edge=Array.from({length:145},(_,i)=>{const a=i/144*Math.PI*2,d=.90+.043*Math.cos(a*7)+.025*Math.sin(a*43);return P(d*Math.cos(a),d*Math.sin(a));});
    add(edge,palette.inner,palette.shade,.014,0);
    add(edge.map(p=>P(p.x*.69,p.y*.69)),palette.shade,null,0,1);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;
      add(place([P(.22,0),P(.43,0)],P(0,0),1,a),null,style.frame,.014,1,false);
      add(place(ring(.036,16),P(Math.cos(a)*.43,Math.sin(a)*.43)),style.frame,null,0,2);
    }
    add(ring(.20,40),style.edge,palette.light,.010,2);
    add(ring(.09,24),palette.center,null,0,3);
  }
  return shapes.sort((a,b)=>a.layer-b.layer);
}
