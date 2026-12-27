// Original botanical curiosities: pure layered vectors, not image textures.
import {cubic} from './curves.js';
import {PAIRED_STYLES,PAIRED_MOTIFS,pairedMotifGeometry} from './paired-motifs.js';
const P=(x,y)=>({x,y,z:0});
const join=(...paths)=>paths.flatMap((p,i)=>i?p.slice(1):p);
const lens=(a,b,c,d,e,f,n=18)=>join(cubic(a,b,c,d,n),cubic(d,e,f,a,n));
const ring=(r=1,n=48,c=P(0,0))=>Array.from({length:n+1},(_,i)=>P(c.x+r*Math.cos(i/n*Math.PI*2),c.y+r*Math.sin(i/n*Math.PI*2)));
const rotate=(points,a=0,c=P(0,0),s=1)=>points.map(p=>P(c.x+s*(p.x*Math.cos(a)-p.y*Math.sin(a)),c.y+s*(p.x*Math.sin(a)+p.y*Math.cos(a))));
export const WILD_STYLES={
  'wild-tidal':{name:'Tidal jade',background:'#142f38',stem:'#769d92',leaf:'#4b857e',edge:'#142e35',vein:'#b0c6a7',frame:'#b6a36a',accent:'#d9ac62',petal:'#eed9bd',petalShade:'#c77d68',light:'#f3e7d0',ink:'#152c32'},
  'wild-orchard':{name:'Garnet & parchment',background:'#f1e7cd',stem:'#626845',leaf:'#889064',edge:'#463d36',vein:'#c5c894',frame:'#99753b',accent:'#c68437',petal:'#a44243',petalShade:'#702e3a',light:'#f8edcc',ink:'#46313a'},
  'wild-night':{name:'Moonlit copper',background:'#242832',stem:'#83907b',leaf:'#829a89',edge:'#252d35',vein:'#c4c6a2',frame:'#a98e62',accent:'#d0a570',petal:'#c28c65',petalShade:'#805d5b',light:'#e6d9bb',ink:'#2b3038'},
  ...PAIRED_STYLES
};
export const WILD_MOTIFS={
  'water-lily':{name:'Porcelain water lily',study:'wild-tidal',role:'large',root:-.72,kind:'flower'},
  'lotus-pod':{name:'Perforated lotus lantern',study:'wild-tidal',role:'medium',root:-.80,kind:'flower'},
  'lily-pad':{name:'Split water-lily pad',study:'wild-tidal',role:'leaf',root:-.72,kind:'leaf'},
  dragonfly:{name:'Four-winged dragonfly',study:'wild-tidal',role:'medium',root:0,kind:'flower'},
  'water-bud':{name:'Reed-lily bud',study:'wild-tidal',role:'medium',root:-.90,kind:'flower'},
  droplet:{name:'Water pearl',study:'wild-tidal',role:'small',root:-.72,kind:'flower'},
  pomegranate:{name:'Crowned pomegranate',study:'wild-orchard',role:'large',root:-.74,kind:'flower'},
  'cut-pomegranate':{name:'Open jewel fruit',study:'wild-orchard',role:'large',root:-.74,kind:'flower'},
  'crown-flower':{name:'Pomegranate calyx flower',study:'wild-orchard',role:'medium',root:-.78,kind:'flower'},
  'lantern-bud':{name:'Small orchard lantern',study:'wild-orchard',role:'medium',root:-.85,kind:'flower'},
  'orchard-leaf':{name:'Glossy orchard blade',study:'wild-orchard',role:'leaf',root:-.92,kind:'leaf'},
  'gold-star':{name:'Golden pollen star',study:'wild-orchard',role:'small',root:0,kind:'flower'},
  chanterelle:{name:'Ruffled chanterelle',study:'wild-night',role:'large',root:-.92,kind:'flower'},
  inkcap:{name:'Fluted inkcap',study:'wild-night',role:'medium',root:-.94,kind:'flower'},
  'moon-moth':{name:'Moon ribbon moth',study:'wild-night',role:'medium',root:0,kind:'flower'},
  fiddlehead:{name:'Unfurling fern crozier',study:'wild-night',role:'medium',root:-.9,kind:'leaf'},
  'fern-frond':{name:'Feathered moon fern',study:'wild-night',role:'leaf',root:-.92,kind:'leaf'},
  'spore-star':{name:'Spore constellation',study:'wild-night',role:'small',root:0,kind:'flower'},
  ...PAIRED_MOTIFS
};
export const wildRootOffset=variant=>WILD_MOTIFS[variant]?.root||0;
export function wildAttachment(motif){const d=wildRootOffset(motif.variant)*motif.radius,a=motif.angle||0;return P(motif.center.x+d*Math.cos(a),motif.center.y+d*Math.sin(a));}

export function wildMotifGeometry(motif,pattern,detail=2){
  if(PAIRED_MOTIFS[motif.variant])return pairedMotifGeometry(motif,pattern,detail);
  const definition=WILD_MOTIFS[motif.variant];if(!definition)return null;
  const s=WILD_STYLES[pattern]||WILD_STYLES[definition.study],parts=[],r=motif.radius,c=motif.center,a=motif.angle||0;
  const add=(points,fill,stroke=null,width=.012,layer=0,closed=!!fill)=>parts.push({points:rotate(points,a,c,r),fill,stroke,width:width*r,layer,closed});
  const line=(points,color=s.vein,width=.012,layer=1)=>add(points,null,color,width,layer,false);
  const ellipse=(x,y,rx,ry,n=48)=>ring(1,n).map(p=>P(x+p.x*rx,y+p.y*ry));
  const radialPetal=(angle,scale=1,layer=0,color=s.petal)=>add(rotate(lens(P(.05,0),P(.32,-.16),P(.76,-.22),P(.94,0),P(.76,.22),P(.32,.16)),angle,P(0,0),scale),color,s.petalShade,.015,layer);
  if(motif.variant==='water-lily'){
    // A cupped fan, seen from the side: petals share one basal joint.
    for(const [side,index] of [[-1,0],[1,1]]){
      add(lens(P(-.72,0),P(-.50,side*.46),P(.08,side*.72),P(.66,side*.50),P(.45,side*.08),P(-.30,side*.02)),s.petalShade,s.edge,.013,index);
      add(lens(P(-.72,0),P(-.20,side*.48),P(.28,side*.54),P(.70,side*.29),P(.43,side*.02),P(-.24,side*.02)),s.petal,s.edge,.013,2+index);
    }
    add(lens(P(-.72,0),P(-.32,-.25),P(.45,-.29),P(.94,0),P(.45,.29),P(-.32,.25)),s.light,s.petalShade,.014,4);
    for(const side of [-1,1])line(cubic(P(-.59,0),P(-.15,side*.16),P(.30,side*.20),P(.69,side*.05),20),s.petalShade,.010,5);
    if(detail>1)for(const side of [-1,1])line(cubic(P(-.57,side*.07),P(-.06,side*.29),P(.24,side*.38),P(.55,side*.28),20),s.light,.012,4);
    if(detail>2)line(cubic(P(-.48,0),P(-.1,-.018),P(.37,.02),P(.77,0),20),s.accent,.014,5);
  }
  if(motif.variant==='lily-pad'){
    const pad=[P(-.72,0),...Array.from({length:89},(_,i)=>{const t=-Math.PI+.30+i/88*(Math.PI*2-.60);return P(.91*Math.cos(t),.80*Math.sin(t));}),P(-.72,0)];
    add(pad,s.leaf,s.edge,.025);
    for(let i=0;i<9;i++){const t=-2.7+i*.675;line(cubic(P(-.72,0),P(-.24,.15*Math.sin(t)),P(.32*Math.cos(t),.55*Math.sin(t)),P(.80*Math.cos(t),.70*Math.sin(t))),s.vein,.012,1);}
    if(detail>1)line(pad.map(p=>P(-.13+(p.x+.13)*.86,p.y*.86)),s.vein,.009,1);
  }
  if(motif.variant==='lotus-pod'){
    add(lens(P(-.8,0),P(-.54,-.32),P(.0,-.55),P(.49,-.50),P(.51,.50),P(-.4,.33)),s.leaf,s.edge,.018);
    add(ellipse(.32,0,.37,.59),s.vein,s.edge,.025,1);
    for(const [x,y] of [[.18,-.34],[.39,-.27],[.11,-.05],[.37,0],[.54,.18],[.18,.27],[.37,.38]]){add(ellipse(x,y,.067,.088),s.edge,s.leaf,.012,2);if(detail>1)add(ellipse(x-.008,y+.015,.025,.036),s.accent,null,0,3);}
    if(detail>1)for(const y of [-.26,0,.26])line(cubic(P(-.70,0),P(-.35,y*.7),P(-.03,y*1.35),P(.14,y*1.5)),s.vein,.014,0);
  }
  if(motif.variant==='water-bud'||motif.variant==='lantern-bud'){
    const root=motif.variant==='water-bud'?-.9:-.85;
    add(lens(P(root,0),P(-.5,-.35),P(.3,-.48),P(.92,0),P(.30,.48),P(-.5,.35)),s.petal,s.edge,.018);
    add(lens(P(root,0),P(-.30,-.10),P(.55,-.15),P(.92,0),P(.55,.15),P(-.30,.10)),s.light,s.petalShade,.012,1);
    for(const side of [-1,1])line(cubic(P(root,0),P(-.40,side*.22),P(.26,side*.28),P(.85,0)),s.petalShade,.012,1);
    if(detail>1)for(const side of [-1,1])line(cubic(P(root+.16,side*.02),P(-.20,side*.16),P(.40,side*.16),P(.75,side*.02)),s.petalShade,.007,2);
    if(detail>2)line(cubic(P(root+.12,0),P(-.2,-.01),P(.3,.02),P(.82,0)),s.accent,.009,2);
  }
  if(motif.variant==='dragonfly'){
    for(const side of [-1,1])for(const [back,layer] of [[false,0],[true,1]]){
      const root=P(back?-.15:.12,side*.03),tip=P(back?-.60:.42,side*.80),wing=lens(root,P(back?-.47:.32,side*.18),P(back?-.77:.65,side*.60),tip,P(back?-.18:.07,side*.69),P(back?-.08:-.03,side*.20));
      add(wing,s.light,s.stem,.018,layer);
      line(cubic(root,P(tip.x*.5,tip.y*.32),P(tip.x*.9,tip.y*.66),tip),s.stem,.012,layer+1);
      if(detail>1)for(const t of [.4,.62])line([P(root.x+(tip.x-root.x)*t,side*.75*t),P(tip.x*.55,side*.75*(t+.14))],s.stem,.009,layer+1);
    }
    add(lens(P(-.86,0),P(-.55,-.06),P(.26,-.07),P(.45,0),P(.26,.07),P(-.55,.06)),s.accent,s.edge,.016,3);
    for(let x=-.66;x<.24;x+=.14)line([P(x,-.045),P(x,.045)],s.edge,.016,4);
    add(ring(.095,24,P(.49,0)),s.leaf,s.edge,.016,4);
  }
  if(motif.variant==='droplet'){
    add(lens(P(-.72,0),P(-.12,-.46),P(.58,-.34),P(.76,0),P(.58,.34),P(-.12,.46)),s.light,s.accent,.025);if(detail>1)line(cubic(P(-.27,-.10),P(.06,-.24),P(.34,-.20),P(.43,-.11)),s.accent,.025,1);
  }
  if(motif.variant==='pomegranate'||motif.variant==='cut-pomegranate'){
    const fruit=ring(.73,80,P(-.02,0)).map(p=>P(p.x,p.y*(1+.035*Math.cos(p.x*7))));
    add(fruit,s.petal,s.edge,.025);
    add([P(.58,-.26),P(.91,-.31),P(.80,-.13),P(.98,0),P(.80,.13),P(.91,.31),P(.58,.26),P(.58,-.26)],s.accent,s.edge,.02,1);
    if(motif.variant==='pomegranate'){
      add(lens(P(-.60,-.18),P(-.64,-.42),P(-.30,-.65),P(.11,-.62),P(-.11,-.49),P(-.38,-.34)),s.petalShade,null,0,1);
      for(const y of [-.34,.34])line(cubic(P(-.58,y*.6),P(-.20,y*1.6),P(.22,y*1.7),P(.57,y*.55)),s.accent,.012,1);
      if(detail>1)for(let i=0;i<13;i++){const t=i*2.399,x=.5*Math.cos(t),y=.5*Math.sin(t);add(ring(.011,8,P(x,y)),s.accent,null,0,2);}
    }else{
      add(ring(.62,72,P(-.035,0)),s.light,s.accent,.022,2);
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3;line(rotate(cubic(P(-.03,0),P(.10,-.04),P(.35,-.06),P(.56,0)),a),s.accent,.04,3);}
      for(let row=-3;row<=3;row++)for(let q=-3;q<=3;q++){
        const x=q*.15+((row&1)? .075:0)-.02,y=row*.145;if(Math.hypot(x,y)>.51)continue;
        add(lens(P(x-.052,y),P(x-.04,y-.045),P(x+.022,y-.06),P(x+.056,y),P(x+.027,y+.06),P(x-.035,y+.045),10),((q+row)%3)?s.petal:s.petalShade,s.accent,.006,4);
        if(detail>2)line([P(x-.015,y-.015),P(x+.018,y+.010)],s.light,.009,5);
      }
    }
  }
  if(motif.variant==='orchard-leaf'){
    const outline=lens(P(-.92,0),P(-.45,-.27),P(.51,-.22),P(.95,0),P(.50,.29),P(-.45,.24));add(outline,s.leaf,s.edge,.014);line(cubic(P(-.92,0),P(-.20,-.03),P(.40,.05),P(.95,0)),s.vein,.018);
    if(detail>1)for(const x of [-.5,-.2,.1,.4])for(const side of [-1,1])line(cubic(P(x,0),P(x+.08,side*.07),P(x+.14,side*.16),P(x+.22,side*(.18-Math.abs(x)*.1))),s.vein,.01);
  }
  if(motif.variant==='crown-flower'){
    add([P(-.78,0),P(-.24,-.24),P(.39,-.52),P(.21,-.19),P(.89,-.26),P(.52,0),P(.89,.26),P(.21,.19),P(.39,.52),P(-.24,.24),P(-.78,0)],s.petalShade,s.edge,.018);
    for(const angle of [-.7,-.35,0,.35,.7])add(rotate(lens(P(-.30,0),P(.05,-.10),P(.58,-.12),P(.90,0),P(.58,.12),P(.05,.10)),angle),s.light,s.petal,.013,1);
    add(ring(.15,24,P(.08,0)),s.accent,s.petalShade,.015,2);
    if(detail>1)for(const angle of [-.7,-.35,0,.35,.7])line(rotate(cubic(P(.22,0),P(.35,-.016),P(.62,.018),P(.76,0)),angle),s.petalShade,.010,2);
    if(detail>2)line(ring(.09,24,P(.08,0)),s.light,.010,3);
  }
  if(motif.variant==='gold-star'){
    add(Array.from({length:13},(_,i)=>{const a=i*Math.PI/6,d=i%2?.28:.78;return P(d*Math.cos(a),d*Math.sin(a));}),s.accent,s.edge,.022);add(ring(.12,16),s.light,null,0,1);if(detail>1)line(ring(.22,30),s.light,.022,2);if(detail>2)for(let i=0;i<6;i++)line(rotate([P(.29,0),P(.56,0)],i*Math.PI/3),s.petalShade,.015,2);
  }
  if(motif.variant==='chanterelle'||motif.variant==='inkcap'){
    const ink=motif.variant==='inkcap';
    add(lens(P(ink?-.94:-.92,0),P(-.42,-.15),P(.15,-.15),P(.36,0),P(.15,.16),P(-.42,.09)),s.light,s.edge,.018);
    const cap=ink?join(cubic(P(-.1,-.62),P(.94,-.66),P(.94,.66),P(-.1,.62),30),cubic(P(-.1,.62),P(.09,.30),P(.09,-.30),P(-.1,-.62),24)):
      [P(-.14,-.83),...Array.from({length:65},(_,i)=>{const t=-Math.PI/2+i/64*Math.PI;return P(-.14+.66*Math.cos(t)+.05*Math.cos(t*10),.83*Math.sin(t));}),P(-.14,-.83)];
    add(cap,s.petal,s.edge,.025,1);
    const underside=ink?cubic(P(-.1,-.62),P(.07,-.32),P(.07,.32),P(-.1,.62),32):cubic(P(-.14,-.83),P(-.34,-.32),P(-.34,.32),P(-.14,.83),32);
    add([...underside,...cubic(underside.at(-1),P(.14,.28),P(.14,-.28),underside[0],32).slice(1)],s.petalShade,s.edge,.015,2);
    for(let i=0;i<(detail>1?13:7);i++){const t=i/(detail>1?12:6),y=(t-.5)*(ink?1.12:1.55);line(cubic(P(-.17,0),P(-.12,y*.38),P(-.10,y*.78),P(ink?-.03:-.16,y)),s.light,.012,3);}
    if(ink)for(const y of [-.44,-.22,0,.22,.44])line(cubic(P(.65,0),P(.56,y*.45),P(.32,y*.9),P(.05,y)),s.light,.016,2);
    else if(detail>1)line(cap.slice(1,-1).map(p=>P(-.14+(p.x+.14)*.82,p.y*.84)),s.accent,.017,2);
  }
  if(motif.variant==='fern-frond'){
    const spine=Array.from({length:45},(_,i)=>{const t=i/44;return P(-.92+1.80*t,.12*Math.sin(t*Math.PI));});line(spine,s.vein,.022,1);
    for(let i=1;i<10;i++)for(const side of [-1,1]){
      const t=i/10,x=-.92+1.80*t,y=.12*Math.sin(t*Math.PI),length=.40*Math.sin(t*Math.PI)**.65;
      const leaf=lens(P(x,y),P(x-.02,y+side*length*.4),P(x+.04,y+side*length*.85),P(x+.24,y+side*length),P(x+.22,y+side*length*.55),P(x+.08,y+side*length*.1),12);
      add(leaf,i%2?s.leaf:s.stem,s.edge,.012,0);if(detail>1)line(cubic(P(x,y),P(x+.06,y+side*length*.34),P(x+.16,y+side*length*.66),P(x+.24,y+side*length)),s.vein,.009,1);
    }
  }
  if(motif.variant==='fiddlehead'){
    const path=cubic(P(-.9,0),P(-.4,-.14),P(.18,-.37),P(.49,-.19),24);
    for(let i=1;i<=70;i++){const t=i/70,a=-Math.PI/2+t*Math.PI*3.1,d=.45*(1-t*.84);path.push(P(.49+d*Math.cos(a),.26+d*Math.sin(a)));}
    line(path,s.leaf,.075,0);line(path,s.vein,.018,1);
    if(detail>1)for(let i=5;i<path.length-20;i+=5){const p=path[i];add(ring(.025,12,P(p.x-.04,p.y+.055)),s.accent,null,0,1);}
  }
  if(motif.variant==='moon-moth'){
    for(const side of [-1,1]){
      const mirror=points=>points.map(p=>P(p.x,p.y*side));
      const hind=join(cubic(P(-.12,.04),P(-.40,.11),P(-.57,.35),P(-.48,.53),20),cubic(P(-.48,.53),P(-.78,.44),P(-.89,.34),P(-.92,.17),16),cubic(P(-.92,.17),P(-.70,.31),P(-.52,.27),P(-.32,.28),14),cubic(P(-.32,.28),P(-.07,.56),P(.06,.32),P(-.12,.04),20));
      const fore=join(cubic(P(.11,.04),P(.17,.31),P(.51,.48),P(.44,.81),24),cubic(P(.44,.81),P(.13,.74),P(-.02,.64),P(-.32,.58),18),cubic(P(-.32,.58),P(-.39,.31),P(-.12,.11),P(.11,.04),20));
      add(mirror(hind),s.leaf,s.edge,.018,0);add(mirror(fore),s.vein,s.edge,.018,1);
      for(const [x,y] of [[.10,.42],[-.29,.29]]){add(mirror(ellipse(x,y,.09,.13)),s.petalShade,s.accent,.016,2);add(mirror(ellipse(x,y,.036,.073)),s.light,null,0,3);}
      line(mirror(cubic(P(.11,.07),P(.12,.27),P(.29,.50),P(.39,.72))),s.leaf,.014,2);
      if(detail>1)line(mirror(fore.map(p=>P(.02+(p.x-.02)*.86,.10+(p.y-.10)*.83))),s.leaf,.012,2);
    }
    add(lens(P(-.51,0),P(-.24,-.055),P(.18,-.06),P(.37,0),P(.18,.06),P(-.24,.055)),s.light,s.edge,.018,4);
    for(const side of [-1,1])line(cubic(P(.32,0),P(.45,side*.04),P(.48,side*.12),P(.55,side*.14)),s.accent,.030,4);
  }
  if(motif.variant==='spore-star'){
    for(let i=0;i<6;i++){const a=i*Math.PI/3,p=P(.62*Math.cos(a),.62*Math.sin(a));line([P(0,0),p],s.vein,.035,0);add(ring(.18,18,p),i%2?s.accent:s.light,s.edge,.018,1);}add(ring(.16,20),s.petal,s.edge,.018,2);
  }
  return parts.sort((a,b)=>a.layer-b.layer);
}
