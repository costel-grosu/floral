import {cubic} from './curves.js';
import {drawLilyFlower,lilyStyle} from './lily-motifs.js';
import {drawCornflower} from './cornflower-motifs.js';
import {drawFieldFlower,wheatfieldStyle,fieldVariants} from './wheatfield.js';
import {drawFieldPrint} from './field-print.js';
import {PHOTO_PALETTES,PHOTO_PATTERN_PALETTES} from './photo-motifs.js';
const P=(x,y)=>({x,y,z:0});
export const NOUVEAU_STYLES={
  wheatfield:wheatfieldStyle,
  lily:lilyStyle,
  iris:{leaf:'#4b6c55',edge:'#354e40',stem:'#456149',frame:'#aa8c4c',vein:'#b7ae76',accent:'#ba9851',background:'#f4ecd8'},
  ginkgo:{leaf:'#567e70',edge:'#bdab72',stem:'#b3a16b',frame:'#8c7d4c',vein:'#c1b574',accent:'#d5b875',background:'#132f33'},
  rose:{leaf:'#75835b',edge:'#455c43',stem:'#596343',frame:'#b6a36f',vein:'#c5bb86',accent:'#b6904e',background:'#f0e9d8'}
};
export function nouveauFlower(motif,pattern=motif.theme||'iris',detail=1,palette=null) {
  if(!fieldVariants.includes(motif.variant)&&!['lily','harebell','iris','bud','ginkgo','rose','bellflower','starflower','seedpod','palmette','microfloret','seedcluster'].includes(motif.variant))return null;
  const shapes=[],r=motif.radius,c=motif.center,angle=motif.angle||0;
  const transform=(points,rotate=0,scale=1)=>points.map(p=>{const a=angle+rotate,x=p.x*r*scale,y=p.y*r*scale;return P(c.x+x*Math.cos(a)-y*Math.sin(a),c.y+x*Math.sin(a)+y*Math.cos(a));});
  const add=(points,fill,stroke,width,layer=0,closed=true,rotate=0,scale=1)=>shapes.push({points:transform(points,rotate,scale),fill,stroke,width:width*r,layer,closed});
  const lens=(root,a,b,tip,d,e)=>[...cubic(root,a,b,tip,20),...cubic(tip,d,e,root,20).slice(1)];
  const ring=(radius,n=64)=>Array.from({length:n+1},(_,i)=>P(radius*Math.cos(i*Math.PI*2/n),radius*Math.sin(i*Math.PI*2/n)));
  if(fieldVariants.includes(motif.variant)){
    if(motif.book)drawFieldPrint(motif,add,detail);
    else drawFieldFlower(motif.variant,add,detail,palette?.pinkCornflower,motif.distant);
    return shapes;
  }
  if(motif.variant==='lily'||motif.variant==='harebell'){
    const blue=motif.variant===palette?.blueFlower;
    if(blue&&palette.cornflower){
      const {petal,rose,blush,secondaryPetal,azure,ice,ink}=lilyStyle;
      const paints=motif.variant==='lily'?{face:petal,shadow:rose,light:blush,ink}:{face:secondaryPetal,shadow:azure,light:ice,ink};
      drawCornflower(add,detail,paints,motif.variant==='harebell',palette.cornflower);
    }else drawLilyFlower(motif.variant,add,detail,blue&&!!palette.blue);
    return shapes;
  }
  const photoPalette=PHOTO_PALETTES[PHOTO_PATTERN_PALETTES[pattern]];
  const tones=pattern==='lily'?{petal:motif.variant==='starflower'?lilyStyle.secondaryPetal:lilyStyle.petal,inner:lilyStyle.blush,edge:lilyStyle.ink,gold:lilyStyle.accent}:
    photoPalette?{petal:photoPalette.light,inner:photoPalette.petal,edge:photoPalette.style.edge,gold:photoPalette.center}:pattern==='ginkgo'?{petal:'#d5c795',inner:'#9eae82',edge:'#6d805e',gold:'#c3a45f'}:pattern==='rose'?{petal:'#eed0a7',inner:'#d3a184',edge:'#80624b',gold:'#b4874b'}:{petal:'#e9dfba',inner:'#b6a1c4',edge:'#70616e',gold:'#c2a15c'};
  if(motif.variant==='microfloret'){
    const points=Array.from({length:61},(_,i)=>{const a=i/60*Math.PI*2,radius=.68+.20*Math.cos(a*5);return P(radius*Math.cos(a),radius*Math.sin(a));});
    add(points,tones.petal,tones.edge,.045);
    for(let i=0;i<5;i++)add([P(.29,0),P(.55,0)],null,tones.gold,.035,0,false,i*Math.PI*2/5);
    add(ring(.24,24),tones.gold,tones.edge,.03,1);add(ring(.10,16),tones.inner,null,0,2);return shapes;
  }
  if(motif.variant==='seedcluster'){
    const berries=[P(.53,0),P(.10,-.43),P(.10,.43),P(-.35,-.28),P(-.35,.28)];
    for(const berry of berries){
      add(cubic(P(-.81,0),P(-.4,0),P(berry.x*.7,berry.y*.7),berry,10),null,tones.gold,.055,0,false);
      const circle=ring(.19,20).map(p=>P(p.x+berry.x,p.y+berry.y));add(circle,tones.gold,tones.edge,.03,0);
      add(ring(.07,16).map(p=>P(p.x+berry.x,p.y+berry.y)),tones.petal,null,0,1);
    }
    return shapes;
  }
  if(motif.variant==='bellflower'){
    const root=P(-.83,0),cup=[...cubic(root,P(-.34,-.1),P(-.29,-.61),P(.55,-.52),24),
      ...cubic(P(.55,-.52),P(.94,-.55),P(.74,-.12),P(.53,-.13),14).slice(1),
      ...cubic(P(.53,-.13),P(.65,-.16),P(.91,-.16),P(.94,0),14).slice(1),
      ...cubic(P(.94,0),P(.91,.16),P(.65,.16),P(.53,.13),14).slice(1),
      ...cubic(P(.53,.13),P(.74,.12),P(.94,.55),P(.55,.52),14).slice(1),
      ...cubic(P(.55,.52),P(-.29,.61),P(-.34,.1),root,24).slice(1)];
    add(cup,tones.petal,tones.edge,.024);
    add(lens(root,P(-.25,-.22),P(.37,-.21),P(.72,0),P(.37,.21),P(-.25,.22)),tones.inner,tones.edge,.015,1);
    for(const side of [-1,1])add(cubic(P(-.38,0),P(.03,side*.12),P(.33,side*.47),P(.67,side*.42),20),null,tones.gold,.022,0,false);
    add(lens(P(-.58,0),P(-.20,-.06),P(.18,-.07),P(.32,0),P(.18,.07),P(-.20,.06)),tones.gold,null,0,2);return shapes;
  }
  if(motif.variant==='starflower'){
    const petal=lens(P(.12,0),P(.4,-.23),P(.73,-.19),P(.97,0),P(.73,.19),P(.4,.23));
    for(let i=0;i<6;i++){
      add(petal,tones.petal,tones.edge,.020,0,true,i*Math.PI/3);
      add(cubic(P(.22,0),P(.45,-.04),P(.61,.04),P(.80,0),16),null,tones.gold,.018,0,false,i*Math.PI/3);
    }
    add(ring(.24),tones.gold,tones.edge,.018,1);add(ring(.12),tones.inner,tones.edge,.012,2);return shapes;
  }
  if(motif.variant==='seedpod'){
    add(lens(P(-.93,0),P(-.48,-.48),P(.48,-.57),P(.69,0),P(.48,.57),P(-.48,.48)),tones.gold,tones.edge,.025);
    for(const side of [-2,-1,0,1,2])add(cubic(P(-.80,0),P(-.31,side*.17),P(.33,side*.17),P(.61,side*.05),24),null,tones.petal,.017,0,false);
    const crown=[P(.53,-.34),P(.76,-.38),P(.65,-.17),P(.87,-.16),P(.73,0),P(.87,.16),P(.65,.17),P(.76,.38),P(.53,.34),P(.53,-.34)];
    add(crown,tones.inner,tones.edge,.023,1);
    add(cubic(P(.56,-.27),P(.65,-.12),P(.65,.12),P(.56,.27),18),null,tones.petal,.021,1,false);return shapes;
  }
  if(motif.variant==='palmette'){
    const root=P(-.75,0);
    for(let i=0;i<5;i++){
      const a=(i-2)*.40,tip=P(.86*Math.cos(a),.92*Math.sin(a)),side=i-2;
      const points=lens(root,P(-.10,-.12+side*.12),P(tip.x*.73,tip.y-.15),tip,P(tip.x*.73,tip.y+.15),P(-.10,.12+side*.12));
      add(points,i%2?tones.inner:'#779780',tones.gold,.020,i);
      add(cubic(root,P(-.06,side*.12),P(tip.x*.5,tip.y*.65),P(tip.x*.85,tip.y*.85),20),null,tones.petal,.015,i,false);
    }
    add(lens(root,P(-.35,-.10),P(.10,-.12),P(.34,0),P(.10,.12),P(-.35,.10)),tones.gold,tones.edge,.014,5);return shapes;
  }
  if(motif.variant==='iris'||motif.variant==='bud'){
    const edge='#4e4261',gold='#d8b15c',root=P(-.20,0);
    if(motif.variant==='bud'){
      add(lens(P(-.8,0),P(-.35,-.3),P(.55,-.34),P(.94,0),P(.42,.30),P(-.3,.24)),'#9b83b0',edge,.018);
      add(cubic(P(-.62,0),P(-.1,-.04),P(.4,.13),P(.82,.01),24),null,gold,.013,0,false);
      return shapes;
    }
    add(lens(root,P(.02,-.31),P(.92,-.27),P(.94,0),P(.91,.27),P(.05,.33)),'#a59ac7',edge,.02,0);
    for(const side of [-1,0,1])add(cubic(root,P(.15,side*.12),P(.53,side*.16),P(.85,side*.05),24),null,'#d7c8db',.012,0,false);
    for(const side of [-1,1]){
      const points=lens(root,P(-.08,-.43),P(.12,-.88),P(.48,-.78),P(.72,-.51),P(.26,-.04));
      add(points.map(p=>P(p.x,p.y*side)),side===1?'#8a79af':'#b0a1c7',edge,.018,side===-1?1:2);
    }
    for(const side of [-1,1]){
      const points=lens(root,P(-.23,-.27),P(-.65,-.84),P(-.82,-.48),P(-.90,-.19),P(-.35,-.10));
      add(points.map(p=>P(p.x,p.y*side)),side===1?'#736294':'#8c77a6',edge,.022,side===-1?3:4);
      const vein=cubic(P(-.22,-.06*side),P(-.34,-.32*side),P(-.60,-.50*side),P(-.74,-.45*side),24);
      add(vein,null,'#d7c8db',.015,side===-1?3:4,false);
    }
    add(lens(P(-.55,0),P(-.42,-.19),P(.20,-.16),P(.40,0),P(.21,.16),P(-.4,.19)),'#e1ba64',edge,.018,5);
    add(cubic(P(-.47,0),P(-.20,-.05),P(.04,.04),P(.26,0),18),null,'#f7e5a5',.033,5,false);
    return shapes;
  }
  if(motif.variant==='ginkgo'){
    const root=P(-.78,0),edge=[];
    for(let i=0;i<=96;i++){
      const a=-1.05+i/96*2.1,d=1.56-.20*Math.exp(-((a/.14)**2))+.018*Math.cos(a*42);
      edge.push(P(root.x+d*Math.cos(a),d*Math.sin(a)*.59));
    }
    add([root,...edge,root],'#a9b88c','#d6c48c',.018);
    for(let i=0;i<=14;i++){
      const end=edge[Math.round(i/14*96)],mid=P(root.x+(end.x-root.x)*.5,end.y*.28);
      add(cubic(root,mid,P(end.x*.78,end.y*.66),end,24),null,i%2?'#54796b':'#d6ce9a',i%2?.009:.013,0,false);
    }
    add(lens(root,P(-.26,-.20),P(.35,-.20),P(.43,0),P(.35,.20),P(-.26,.20)),'#698c74','#d6c48c',.012,1);
    add(lens(P(-.51,0),P(-.26,-.07),P(.18,-.07),P(.25,0),P(.18,.07),P(-.26,.07)),'#c7af66',null,0,2);
    return shapes;
  }
  const colors=['#bb6f64','#d4967f','#e3b394'];
  for(let layer=0;layer<3;layer++){
    const count=[7,5,4][layer],scale=[1,.73,.47][layer];
    const points=Array.from({length:145},(_,i)=>{const a=i/144*Math.PI*2,radius=.93+.055*Math.cos(count*a)+.012*Math.sin(count*2*a);return P(radius*Math.cos(a),radius*Math.sin(a));});
    add(points,colors[layer],'#764c43',.019,layer,true,layer*.43,scale);
    for(let i=0;i<count;i++){
      const fold=cubic(P(.91,-.12),P(.84,-.43),P(.47,-.30),P(.60,.05),24);
      add(fold,null,layer===2?'#b47a60':'#8c564a',.017,layer,false,i*Math.PI*2/count+layer*.43,scale);
      add(cubic(P(.87,-.10),P(.81,-.32),P(.67,-.29),P(.64,-.14),18),null,'#ecc4a0',.012,layer,false,i*Math.PI*2/count+layer*.43,scale);
    }
  }
  add(ring(.16),'#a77347','#764c43',.012,3);
  const spiral=Array.from({length:65},(_,i)=>{const a=i/64*Math.PI*3.4,radius=.13*(1-i/70);return P(radius*Math.cos(a),radius*Math.sin(a));});
  add(spiral,null,'#f7dbab',.018,3,false);return shapes;
}
