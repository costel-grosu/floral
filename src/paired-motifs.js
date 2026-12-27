import {cubic} from './curves.js';
const P=(x,y)=>({x,y,z:0}),join=(...paths)=>paths.flatMap((p,i)=>i?p.slice(1):p);
const lens=(a,b,c,d,e,f,n=18)=>join(cubic(a,b,c,d,n),cubic(d,e,f,a,n));
const ring=(r=1,n=48,c=P(0,0))=>Array.from({length:n+1},(_,i)=>P(c.x+r*Math.cos(i/n*Math.PI*2),c.y+r*Math.sin(i/n*Math.PI*2)));
const rotate=(points,a=0,c=P(0,0),s=1)=>points.map(p=>P(c.x+s*(p.x*Math.cos(a)-p.y*Math.sin(a)),c.y+s*(p.x*Math.sin(a)+p.y*Math.cos(a))));
export const PAIRED_STYLES={
  'wild-bamboo':{name:'Jade & orchid pearl',background:'#173936',stem:'#91a779',leaf:'#557b64',edge:'#18332f',vein:'#c5cfa4',frame:'#b6a36f',accent:'#d6b97e',petal:'#e5d9e8',petalShade:'#96749c',light:'#f5e9e9',ink:'#263531'},
  'wild-tulip':{name:'Rosewater & sage',background:'#f3e7d8',stem:'#5d7253',leaf:'#709073',edge:'#513e4b',vein:'#c5ce9a',frame:'#a98b68',accent:'#d0a356',petal:'#bd747d',petalShade:'#834e67',light:'#fff0d7',ink:'#463a43'},
  'wild-acer':{name:'Maple embers & gold',background:'#202c35',stem:'#a19079',leaf:'#b9614e',secondaryLeaf:'#698776',edge:'#342f38',vein:'#e0b582',frame:'#ae9668',accent:'#d19b54',petal:'#d7b75f',petalShade:'#8f6650',light:'#f3e2a8',ink:'#3b3338'}
};
export const PAIRED_MOTIFS={
  'bamboo-fan':{name:'Narrow bamboo fan',study:'wild-bamboo',role:'leaf',root:-.90,kind:'leaf',plant:'bamboo'},
  'bamboo-blade':{name:'Single bamboo blade',study:'wild-bamboo',role:'leaf',root:-.93,kind:'leaf',plant:'bamboo'},
  'bamboo-joint':{name:'Bamboo node collar',study:'wild-bamboo',role:'small',root:0,kind:'leaf',plant:'bamboo'},
  'moon-orchid':{name:'Pearl orchid with a folded lip',study:'wild-bamboo',role:'large',root:-.82,kind:'flower',plant:'orchid'},
  'orchid-bud':{name:'Orchid raceme bud',study:'wild-bamboo',role:'medium',root:-.88,kind:'flower',plant:'orchid'},
  'orchid-leaf':{name:'Broad orchid strap',study:'wild-bamboo',role:'leaf',root:-.94,kind:'leaf',plant:'orchid'},
  'orchid-speck':{name:'Orchid pollen bead',study:'wild-bamboo',role:'small',root:-.74,kind:'flower',plant:'orchid'},
  'garden-tulip':{name:'Layered garden tulip',study:'wild-tulip',role:'large',root:-.78,kind:'flower',plant:'tulip'},
  'fritillary-bell':{name:'Checkered fritillary bell',study:'wild-tulip',role:'large',root:-.83,kind:'flower',plant:'fritillary'},
  'garden-bud':{name:'Folded tulip bud',study:'wild-tulip',role:'medium',root:-.9,kind:'flower',plant:'tulip'},
  'fritillary-bud':{name:'Nodding fritillary bud',study:'wild-tulip',role:'medium',root:-.9,kind:'flower',plant:'fritillary'},
  'garden-strap':{name:'Waved tulip strap',study:'wild-tulip',role:'leaf',root:-.94,kind:'leaf',plant:'tulip'},
  'fritillary-leaf':{name:'Narrow fritillary blade',study:'wild-tulip',role:'leaf',root:-.94,kind:'leaf',plant:'fritillary'},
  'garden-seed':{name:'Fine garden seed',study:'wild-tulip',role:'small',root:-.78,kind:'flower',plant:'garden'},
  'acer-leaf':{name:'Seven-lobed Japanese maple leaf',study:'wild-acer',role:'leaf',root:-.94,kind:'leaf',plant:'acer'},
  'samara-pair':{name:'Paired maple samaras',study:'wild-acer',role:'medium',root:-.88,kind:'flower',plant:'acer'},
  'gold-chrysanthemum':{name:'Golden chrysanthemum',study:'wild-acer',role:'large',root:0,kind:'flower',plant:'chrysanthemum'},
  'chrysanthemum-bud':{name:'Round chrysanthemum bud',study:'wild-acer',role:'medium',root:-.90,kind:'flower',plant:'chrysanthemum'},
  'chrysanthemum-leaf':{name:'Lobed chrysanthemum foliage',study:'wild-acer',role:'leaf',root:-.94,kind:'leaf',plant:'chrysanthemum'},
  'acer-bud':{name:'Paired maple buds',study:'wild-acer',role:'small',root:-.88,kind:'flower',plant:'acer'}
};
export function pairedMotifGeometry(motif,pattern,detail=2){
  const definition=PAIRED_MOTIFS[motif.variant];if(!definition)return null;
  const s=PAIRED_STYLES[pattern]||PAIRED_STYLES[definition.study],parts=[],r=motif.radius,c=motif.center,a=motif.angle||0;
  const add=(points,fill,stroke=null,width=.012,layer=0,closed=!!fill)=>parts.push({points:rotate(points,a,c,r),fill,stroke,width:width*r,layer,closed});
  const line=(points,color=s.vein,width=.012,layer=1)=>add(points,null,color,width,layer,false);
  const ellipse=(x,y,rx,ry)=>ring(1,40).map(p=>P(x+p.x*rx,y+p.y*ry));
  const blade=(root,tip,width=.14,bend=.05)=>lens(root,P(root.x+(tip.x-root.x)*.22,root.y-width),P(root.x+(tip.x-root.x)*.72,tip.y-width+bend),tip,P(root.x+(tip.x-root.x)*.72,tip.y+width+bend),P(root.x+(tip.x-root.x)*.22,root.y+width));
  if(motif.variant==='bamboo-joint'){
    add(ellipse(0,0,.13,.78),s.accent,s.edge,.025);line([P(-.035,-.64),P(-.035,.64)],s.light,.028,1);line([P(.06,-.55),P(.06,.55)],s.stem,.035,1);
  }
  if(motif.variant==='bamboo-blade'||motif.variant==='fritillary-leaf'){
    add(blade(P(-.94,0),P(.94,.06),motif.variant==='bamboo-blade'?.12:.095,.02),s.leaf,s.edge,.014);line(cubic(P(-.94,0),P(-.2,-.01),P(.5,.04),P(.94,.06)),s.vein,.012);
    if(detail>1)for(const side of [-1,1])line(cubic(P(-.62,side*.025),P(-.16,side*.06),P(.34,.04+side*.04),P(.74,.055)),s.vein,.006);
  }
  if(motif.variant==='bamboo-fan'){
    const root=P(-.9,0);line(cubic(root,P(-.48,.01),P(-.04,.02),P(.75,.03)),s.stem,.026,0);
    for(const [x,y,angle,length] of [[-.48,0,-.61,1.10],[-.31,0,.72,.96],[-.15,.01,-.36,1.07],[.01,.02,.42,.90],[.24,.03,.02,.66]]){
      const points=rotate(blade(P(0,0),P(length,0),.125,0),angle,P(x,y));add(points,s.leaf,s.edge,.012);
      if(detail>1)line(rotate([P(0,0),P(length*.85,0)],angle,P(x,y)),s.vein,.009);
      if(detail>2)line(rotate([P(length*.25,-.03),P(length*.72,-.025)],angle,P(x,y)),s.vein,.005);
    }
  }
  if(motif.variant==='orchid-leaf'||motif.variant==='garden-strap'){
    const tulip=motif.variant==='garden-strap',points=lens(P(-.94,0),P(-.48,tulip?-.34:-.25),P(.49,tulip?-.18:-.26),P(.95,.06),P(.58,tulip?.34:.27),P(-.37,tulip?.18:.27));add(points,s.leaf,s.edge,.016);
    for(const side of detail>1?[-.65,-.28,0,.28,.65]:[0])line(cubic(P(-.85,side*.025),P(-.35,side*.16),P(.42,.03+side*.14),P(.87,.055)),s.vein,side===0?.016:.007);
    if(detail>2)line(points.map(p=>P(p.x*.92,p.y*.78)),s.stem,.007);
  }
  if(motif.variant==='moon-orchid'){
    line([P(-.82,0),P(-.12,0)],s.stem,.032,0);
    for(const angle of [0,2.24,-2.24])add(rotate(lens(P(-.12,0),P(.12,-.14),P(.61,-.14),P(.90,0),P(.61,.14),P(.12,.14)),angle),s.petalShade,s.edge,.014,0);
    for(const side of [-1,1])add(lens(P(-.08,0),P(.08,side*.26),P(.38,side*.70),P(.13,side*.84),P(-.33,side*.70),P(-.28,side*.25)),s.petal,s.petalShade,.015,1);
    add(lens(P(.08,0),P(-.13,-.30),P(-.48,-.31),P(-.57,0),P(-.48,.31),P(-.13,.30)),s.light,s.petalShade,.015,2);
    add(lens(P(.06,0),P(-.14,-.12),P(-.29,-.16),P(-.33,0),P(-.29,.16),P(-.14,.12)),s.accent,s.petalShade,.012,3);
    for(const side of [-1,1])line(cubic(P(-.04,side*.05),P(-.01,side*.28),P(.11,side*.52),P(.11,side*.70)),s.petalShade,.012,2);
    if(detail>1)for(const side of [-1,1])for(const x of [-.15,.12])line(cubic(P(-.03,side*.08),P(x,side*.30),P(x+.05,side*.52),P(x+.03,side*.65)),s.petalShade,.006,2);
    if(detail>2)for(const side of [-1,1])line(cubic(P(-.20,side*.12),P(-.29,side*.19),P(-.40,side*.19),P(-.46,side*.08)),s.petalShade,.009,3);
  }
  if(['orchid-bud','garden-bud','fritillary-bud'].includes(motif.variant)){
    add(lens(P(-.9,0),P(-.46,-.33),P(.43,-.41),P(.91,0),P(.43,.41),P(-.46,.33)),s.petal,s.petalShade,.018);
    add(lens(P(-.9,0),P(-.16,-.10),P(.46,-.17),P(.91,0),P(.46,.17),P(-.16,.10)),s.light,s.petalShade,.012,1);
    for(const side of [-1,1])line(cubic(P(-.81,0),P(-.29,side*.17),P(.42,side*.22),P(.86,0)),s.petalShade,.012,2);
    if(detail>1)for(const side of [-1,1])line(cubic(P(-.68,side*.04),P(-.20,side*.21),P(.26,side*.24),P(.67,side*.11)),s.light,.008,2);
    if(detail>2)line(cubic(P(-.67,0),P(-.1,-.01),P(.42,.015),P(.72,0)),s.accent,.009,2);
  }
  if(motif.variant==='garden-tulip'){
    const root=P(-.78,0);
    for(const side of [-1,1])add(lens(root,P(-.39,side*.54),P(.34,side*.69),P(.70,side*.49),P(.64,side*.14),P(-.27,side*.06)),s.petal,s.edge,.016,0);
    add(lens(root,P(-.26,-.32),P(.43,-.39),P(.94,0),P(.43,.39),P(-.26,.32)),s.light,s.petalShade,.016,1);
    for(const side of [-1,1])line(cubic(P(-.66,side*.03),P(-.20,side*.24),P(.40,side*.29),P(.78,side*.09)),s.petalShade,.018,2);
    if(detail>1)for(const side of [-1,1])line(cubic(P(-.64,side*.08),P(-.15,side*.43),P(.25,side*.47),P(.56,side*.41)),s.light,.012,1);
    if(detail>2)line(cubic(P(-.66,0),P(-.12,-.015),P(.37,.02),P(.79,0)),s.accent,.009,2);
  }
  if(motif.variant==='fritillary-bell'){
    const root=P(-.83,0),bell=join(cubic(root,P(-.46,-.49),P(.35,-.61),P(.72,-.48),24),cubic(P(.72,-.48),P(.61,-.28),P(.71,-.13),P(.79,0),16),cubic(P(.79,0),P(.71,.13),P(.61,.28),P(.72,.48),16),cubic(P(.72,.48),P(.35,.61),P(-.46,.49),root,24));add(bell,s.petal,s.edge,.018);parts.at(-1).anatomy='bell';
    const contains=p=>{let hit=false;for(let i=0,j=bell.length-1;i<bell.length;j=i++){const a=bell[i],b=bell[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;};
    for(let row=0;row<5;row++){const x=-.49+row*.24,w=.28+Math.sin((row+.5)/5*Math.PI)*.17;for(let col=-2;col<=2;col++){
      const y=col*w*.37;if((row+col)%2)continue;
      const rx=.098,ry=w*.15,check=[P(x-rx,y-ry),P(x+rx,y-ry*.86),P(x+rx,y+ry*.86),P(x-rx,y+ry),P(x-rx,y-ry)];
      if(check.every(contains)&&check.slice(1).every((p,i)=>contains(P((p.x+check[i].x)/2,(p.y+check[i].y)/2)))){add(check,s.light,null,0,1);parts.at(-1).anatomy='checker';}
    }}
    for(const side of [-1,1])line(cubic(P(-.71,side*.035),P(-.26,side*.28),P(.31,side*.36),P(.65,side*.30)),s.petalShade,.016,2);
    if(detail>1)for(const side of [-1,1])line(cubic(P(-.62,side*.04),P(-.22,side*.12),P(.32,side*.18),P(.71,side*.09)),s.petalShade,.009,2);
    if(detail>2)line(cubic(P(.69,-.39),P(.55,-.15),P(.66,.15),P(.69,.39)),s.light,.012,3);
  }
  if(motif.variant==='orchid-speck'||motif.variant==='garden-seed'){
    const root=motif.variant==='orchid-speck'?-.74:-.78;add(lens(P(root,0),P(-.19,-.38),P(.44,-.36),P(.74,0),P(.44,.36),P(-.19,.38)),s.accent,s.edge,.025);if(detail>1)line(cubic(P(-.26,-.09),P(.02,-.20),P(.29,-.16),P(.43,-.05)),s.light,.025);if(detail>2)line([P(-.30,.04),P(.49,.04)],s.petalShade,.012);
  }
  if(motif.variant==='acer-leaf'){
    const rays=[-2.34,-1.56,-.78,0,.78,1.56,2.34],radii=[.66,.84,.91,.94,.91,.84,.66],outline=[P(-.22,-.035)];
    for(let i=0;i<rays.length;i++){
      const a=rays[i],tip=P(radii[i]*Math.cos(a),radii[i]*Math.sin(a)),before=i?P(.43*Math.cos(a-.39),.43*Math.sin(a-.39)):outline[0];
      const after=i<6?P(.43*Math.cos(a+.39),.43*Math.sin(a+.39)):P(-.22,.035);
      for(const [start,end] of [[before,tip],[tip,after]])for(const t of [0,.25,.38,.50,.66,.80,1]){const dx=end.x-start.x,dy=end.y-start.y,n=Math.hypot(dx,dy),tooth=(t===.38?.025:t===.50?-.008:t===.66?.017:0)+.025*Math.sin(t*Math.PI);outline.push(P(start.x+dx*t-dy/n*tooth,start.y+dy*t+dx/n*tooth));}
    }
    outline.push(P(-.22,-.035));add(outline,(motif.tone||0)>.55?s.petalShade:s.leaf,s.edge,.018);line([P(-.94,0),P(-.12,0)],s.stem,.025,0);
    for(let i=0;i<rays.length;i++){const a=rays[i],tip=P(radii[i]*.90*Math.cos(a),radii[i]*.90*Math.sin(a));line(cubic(P(-.20,0),P(-.02,tip.y*.18),P(tip.x*.65,tip.y*.67),tip),s.vein,.012);
      if(detail>1){const side=i<3?-1:1;line([P(tip.x*.46,tip.y*.46),P(tip.x*.59-.04*side,tip.y*.59+.07*side)],s.vein,.006);}
    }
    if(detail>2)line(outline.map(p=>P(-.08+(p.x+.08)*.91,p.y*.91)),s.accent,.006,1);
  }
  if(motif.variant==='samara-pair'){
    line([P(-.88,0),P(-.40,0)],s.stem,.026,0);
    for(const side of [-1,1]){
      const root=P(-.34,side*.10),tip=P(.81,side*.48);line([P(-.40,0),root],s.stem,.020,0);
      add(lens(root,P(-.09,side*.18),P(.56,side*.25),tip,P(.43,side*.76),P(-.09,side*.39)),s.vein,s.edge,.014,0);
      add(ellipse(-.34,side*.10,.115,.09),s.accent,s.edge,.014,1);line(cubic(root,P(.01,side*.25),P(.45,side*.48),tip),s.stem,.012,1);
      if(detail>1)line(cubic(P(-.08,side*.22),P(.17,side*.33),P(.40,side*.45),P(.65,side*.49)),s.light,.009,1);
      if(detail>2)line(cubic(P(.06,side*.26),P(.21,side*.38),P(.48,side*.53),P(.67,side*.53)),s.stem,.006,1);
    }
  }
  if(motif.variant==='gold-chrysanthemum'){
    for(let whorl=0;whorl<4;whorl++){const count=[18,18,12,9][whorl],scale=[1,.74,.48,.26][whorl],w=Math.PI/count*.89;for(let i=0;i<count;i++){
      const polar=(r,a)=>P(r*Math.cos(a),r*Math.sin(a)),left=polar(.91,-w*.40),right=polar(.91,w*.40),petal=join(cubic(P(.14,0),polar(.38,-w*.7),polar(.83,-w*.95),left,12),cubic(left,P(.97,-w*.22),P(.97,w*.22),right,10),cubic(right,polar(.83,w*.95),polar(.38,w*.7),P(.14,0),12)),angle=i*Math.PI*2/count+whorl*.15;
      add(rotate(petal,angle,P(0,0),scale),whorl%2?s.light:s.petal,s.petalShade,.009,whorl);
      if(detail>1)line(rotate(cubic(P(.26,0),P(.4,-.01),P(.65,.018),P(.81,0),10),angle,P(0,0),scale),s.petalShade,.005,whorl);
    }}
    add(ring(.075,24),s.accent,s.petalShade,.012,4);if(detail>2)for(let i=0;i<7;i++)line(ring(.012,10,P(.048*Math.cos(i*2.399),.048*Math.sin(i*2.399))),s.light,.008,5);
  }
  if(motif.variant==='chrysanthemum-leaf'){
    const outline=[P(-.94,0)];for(const side of [-1,1]){const points=[];for(let i=0;i<=48;i++){const t=i/48,x=-.94+1.88*t,w=.38*Math.sin(t*Math.PI)**.65*(.70+.30*Math.abs(Math.sin(t*Math.PI*3+.4))**.5);points.push(P(x,side*w));}outline.push(...(side<0?points:points.reverse()));}add(outline,s.secondaryLeaf||s.leaf,s.edge,.015);line([P(-.94,0),P(.92,0)],s.vein,.016);
    if(detail>1)for(const x of [-.48,-.13,.22,.52])for(const side of [-1,1])line([P(x,0),P(x+.14,side*(.21-Math.abs(x)*.12))],s.vein,.008);if(detail>2)line(outline.map(p=>P(p.x*.92,p.y*.73)),s.stem,.006);
  }
  if(motif.variant==='chrysanthemum-bud'){
    line([P(-.9,0),P(-.52,0)],s.stem,.035,0);add(ring(.59,64,P(.05,0)),s.petal,s.petalShade,.018);for(const a of [-1.0,-.4,.4,1])line(rotate(cubic(P(-.49,0),P(-.24,-.20),P(.21,-.24),P(.59,0)),a,P(.05,0)),s.petalShade,.014,1);if(detail>1)line(ring(.41,48,P(.05,0)),s.light,.010,2);if(detail>2)line(ring(.22,32,P(.05,0)),s.accent,.012,2);
  }
  if(motif.variant==='acer-bud'){
    line([P(-.88,0),P(-.26,0)],s.stem,.032,0);for(const side of [-1,1]){add(lens(P(-.27,0),P(.02,side*.16),P(.35,side*.38),P(.65,side*.32),P(.52,side*.05),P(.09,0)),s.leaf,s.edge,.022);if(detail>1)line([P(-.18,side*.03),P(.48,side*.24)],s.vein,.018);if(detail>2)line([P(.02,side*.02),P(.44,side*.17)],s.accent,.010);}
  }
  return parts.sort((a,b)=>a.layer-b.layer);
}
