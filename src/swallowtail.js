import {cubic} from './curves.js';
const P=(x,y)=>({x,y,z:0});
const ring=(center,r,n=20)=>Array.from({length:n+1},(_,i)=>P(center.x+r*Math.cos(i*Math.PI*2/n),center.y+r*Math.sin(i*Math.PI*2/n)));
const join=(...curves)=>curves.flatMap((points,i)=>i?points.slice(1):points);
const lens=(root,a,b,tip,d,e)=>join(cubic(root,a,b,tip,14),cubic(tip,d,e,root,14));

// A paired forewing/hindwing plan, derived from the supplied Meadow photo.
// The two interpretations share anatomy; botanical detail adds quiet veins.
export function swallowtailGeometry(motif,palette,{detailed=false,paletteId='meadow',detail=1}={}){
  const c=motif.center,r=motif.radius,a=motif.angle||0,parts=[];
  const ink=paletteId==='hydrangea'?palette.style.background:palette.style.edge,cream=palette.light;
  const blue=palette.insectBlue||palette.inner,warm=palette.style.accent||palette.inner;
  const world=points=>points.map(p=>P(c.x+r*(p.x*Math.cos(a)-p.y*Math.sin(a)),c.y+r*(p.x*Math.sin(a)+p.y*Math.cos(a))));
  const add=(points,fill,stroke,width,layer,anatomy,side=0,paletteRole=null,strokePaletteRole=null)=>parts.push({points:world(points),fill,stroke,width:width*r,layer,closed:!!fill,anatomy,side,paletteRole,strokePaletteRole});
  const fore=join(
    cubic(P(-.11,.055),P(.20,.10),P(.45,.44),P(.40,.90),22),
    cubic(P(.40,.90),P(.29,.87),P(.10,.86),P(-.06,.77),12),
    cubic(P(-.06,.77),P(-.28,.65),P(-.38,.36),P(-.36,.27),18),
    cubic(P(-.36,.27),P(-.29,.15),P(-.18,.08),P(-.11,.055),12));
  const hind=join(
    cubic(P(-.08,.06),P(-.30,.14),P(-.59,.18),P(-.64,.33),18),
    cubic(P(-.64,.33),P(-.65,.36),P(-.64,.39),P(-.62,.397),6),
    cubic(P(-.62,.397),P(-.72,.408),P(-.86,.423),P(-.90,.43),12),
    cubic(P(-.90,.43),P(-.84,.438),P(-.72,.443),P(-.61,.434),12),
    cubic(P(-.61,.434),P(-.59,.50),P(-.58,.54),P(-.52,.55),8),
    cubic(P(-.52,.55),P(-.51,.61),P(-.47,.65),P(-.41,.63),8),
    cubic(P(-.41,.63),P(-.40,.69),P(-.33,.72),P(-.27,.68),8),
    cubic(P(-.27,.68),P(-.20,.75),P(-.14,.72),P(-.09,.65),8),
    cubic(P(-.09,.65),P(.11,.53),P(.12,.25),P(-.08,.06),18));
  const hindCream=join(
    cubic(P(-.11,.10),P(-.33,.18),P(-.55,.23),P(-.59,.34),18),
    cubic(P(-.59,.34),P(-.60,.43),P(-.54,.46),P(-.49,.49),10),
    cubic(P(-.49,.49),P(-.44,.55),P(-.36,.61),P(-.28,.62),12),
    cubic(P(-.28,.62),P(-.16,.66),P(-.07,.59),P(.02,.43),12),
    cubic(P(.02,.43),P(.04,.26),P(-.04,.15),P(-.11,.10),12));
  const bands=[
    [P(.348,.762),P(.22,.73),P(.10,.70),P(.035,.676),P(.14,.75),P(.26,.80)],
    [P(.292,.593),P(.12,.56),P(-.05,.51),P(-.17,.456),P(-.06,.57),P(.15,.64)],
    [P(.202,.411),P(.08,.39),P(-.10,.31),P(-.24,.267),P(-.11,.37),P(.08,.46)],
    [P(.104,.249),P(.03,.24),P(-.09,.17),P(-.18,.144),P(-.09,.24),P(.03,.30)]
  ];
  for(const side of [-1,1]){
    const mirror=points=>points.map(p=>P(p.x,p.y*side));
    const solid=(points,color,layer,name,role)=>add(mirror(points),color,null,0,layer,name,side,role);
    const line=(points,color,width,layer,name,role)=>add(mirror(points),null,color,width,layer,name,side,null,role);
    solid(hind,ink,0,'hindwing','insect-ink');
    solid(hindCream,cream,1,'hindwing-field','insect-wing');
    solid(lens(P(-.12,.13),P(-.22,.19),P(-.36,.31),P(-.49,.43),P(-.36,.39),P(-.21,.25)),ink,2,'hindwing-band','insect-ink');
    // Three restrained blue crescents sit in the dark scalloped margin.
    for(const [x,y,turn] of [[-.53,.50,.40],[-.43,.60,.28],[-.30,.66,.05]]){
      const points=lens(P(-.05,0),P(-.02,-.018),P(.025,-.018),P(.05,0),P(.022,.009),P(-.018,.009));
      solid(points.map(p=>P(x+p.x*Math.cos(turn)-p.y*Math.sin(turn),y+p.x*Math.sin(turn)+p.y*Math.cos(turn))),blue,2,'blue-crescent','insect-blue');
    }
    solid(ring(P(-.548,.322),.047),ink,2,'eyespot-ring','insect-ink');
    solid(ring(P(-.548,.322),.030),warm,3,'eyespot','insect-warm');
    line(cubic(P(-.62,.415),P(-.70,.422),P(-.77,.430),P(-.83,.431),12),cream,.010,1,'tail-stripe','insect-wing');
    if(detailed||detail>=3){
      line(cubic(P(-.10,.12),P(-.21,.27),P(-.30,.47),P(-.32,.59),14),ink,.010,1,'hindwing-vein','insect-ink');
      line(cubic(P(-.10,.12),P(-.17,.33),P(-.19,.50),P(-.16,.61),14),ink,.009,1,'hindwing-vein','insect-ink');
    }
    solid(fore,ink,4,'forewing','insect-ink');
    solid(fore.map(p=>P(.04+(p.x-.04)*.91,.40+(p.y-.40)*.90)),cream,5,'forewing-field','insect-wing');
    for(const points of bands)solid(lens(...points),ink,6,'forewing-band','insect-ink');
    if(detailed||detail>=2)for(const tip of (detailed?[P(.31,.77),P(.04,.70)]:[P(.31,.77)]))line(cubic(P(-.04,.11),P(.01,.29),P(tip.x*.68,tip.y*.72),tip,18),ink,.008,5,'forewing-vein','insect-ink');
    if(detailed&&detail>=2)line(cubic(P(-.10,.28),P(-.12,.39),P(-.11,.48),P(-.08,.54),12),ink,.006,5,'branch-vein','insect-ink');
    if(detail>=3)line(cubic(P(.33,.66),P(.35,.71),P(.36,.76),P(.365,.81),14),cream,.010,6,'marginal-scale-line','insect-wing');
  }
  add(lens(P(-.55,0),P(-.32,-.052),P(-.11,-.052),P(.10,0),P(-.11,.052),P(-.32,.052)),ink,null,0,7,'abdomen',0,'insect-body');
  add(lens(P(-.12,0),P(-.06,-.075),P(.20,-.075),P(.29,0),P(.20,.075),P(-.06,.075)),ink,null,0,8,'thorax',0,'insect-body');
  add(ring(P(.31,0),.052),ink,null,0,9,'head',0,'insect-body');
  add(cubic(P(-.43,0),P(-.33,-.008),P(-.21,-.008),P(-.12,0),18),null,cream,.014,7,'body-stripe',0,null,'insect-wing');
  for(const side of [-1,1]){
    const tip=P(.54,side*.16);
    add(cubic(P(.34,side*.018),P(.43,side*.026),P(.46,side*.15),tip,18),null,ink,.012,9,'antenna',side,null,'insect-body');
    add(ring(tip,.017,12),ink,null,0,9,'antenna-club',side,'insect-body');
  }
  return parts.sort((a,b)=>a.layer-b.layer);
}
