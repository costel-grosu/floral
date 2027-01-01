// Vector motifs shared by Three.js and the SVG inspection/export renderer.
import {leafShape,cubic} from './curves.js';
import {NOUVEAU_STYLES,nouveauFlower} from './nouveau-motifs.js';
import {PHOTO_PALETTES,PHOTO_PATTERN_PALETTES,photoMotifGeometry} from './photo-motifs.js';
import {embellishMotif} from './embellishments.js';
import {strokeOutline} from './strokes.js';
import {appearance,paletteColor} from './palette.js';
import {shadePetals} from './paint-palettes.js';
import {groundSVG} from './painted-ground.js';
import {WILD_STYLES,WILD_MOTIFS,wildMotifGeometry} from './wild-motifs.js';
const P=(x,y)=>({x,y,z:0});
const circle=(center,r,n=48)=>Array.from({length:n+1},(_,i)=>P(center.x+r*Math.cos(i*Math.PI*2/n),center.y+r*Math.sin(i*Math.PI*2/n)));
function transform(points,center,angle=0,scale=1) {
  return points.map(p=>P(center.x+scale*(p.x*Math.cos(angle)-p.y*Math.sin(angle)),center.y+scale*(p.x*Math.sin(angle)+p.y*Math.cos(angle))));
}
const styleFor=pattern=>WILD_STYLES[pattern]||(pattern==='botanical-hydrangea'?{...PHOTO_PALETTES.hydrangea.style,stem:PHOTO_PALETTES.hydrangea.style.leaf}:PHOTO_PALETTES[PHOTO_PATTERN_PALETTES[pattern]]?.style||NOUVEAU_STYLES[pattern]||(pattern==='vase'?{leaf:'#fff8e4',edge:'#fff8e4',stem:'#fff8e4'}:
  pattern==='willow'?{leaf:'#a6bd79',edge:'#253c26',stem:'#3b5630'}:{leaf:'#176437',edge:'#14271e',stem:'#17251d'}));
export const patternStyle=pattern=>({...styleFor(pattern),background:styleFor(pattern).background||(pattern==='vase'?'#b71929':pattern==='willow'?'#eef0d4':'#fffdf7')});

export function motifGeometry(motif,pattern='layered',detail=1,palette=null) {
  const parts=motifParts(motif,pattern,detail,palette);
  if(palette?.paints&&pattern==='vase'){
    for(const part of parts){
      if(part.fill==='#fff8e4')part.paletteRole=motif.kind==='flower'?'petal':'main-leaf';
      if(part.stroke==='#b71929')part.strokePaletteRole='shadow';
    }
  }
  if((!palette?.wash&&!palette?.paints?.petal)||motif.kind!=='flower')return parts;
  if(motif.variant===palette.blueFlower||(palette.pinkCornflower&&motif.variant==='field-poppy'))return parts;
  return shadePetals(motif,parts);
}
function motifParts(motif,pattern,detail,palette){
  if(WILD_MOTIFS[motif.variant])return wildMotifGeometry(motif,pattern,detail);
  if(motif.plantModel)return baseMotifGeometry(motif,pattern,detail);
  if(pattern==='wheatfield'||motif.variant==='lily'||motif.variant==='harebell')return baseMotifGeometry(motif,pattern,detail,palette);
  if(motif.variant?.startsWith('swallowtail'))return baseMotifGeometry(motif,pattern,detail);
  if(motif.variant?.endsWith('-botanical'))return baseMotifGeometry(motif,pattern);
  return embellishMotif(motif,baseMotifGeometry(motif,pattern),styleFor(pattern),detail);
}
function baseMotifGeometry(motif,pattern,detail=1,palette=null) {
  const shapes=[],style=styleFor(pattern),r=motif.radius,c=motif.center;
  const add=(points,fill,stroke=null,width=.14,closed=true,layer=0)=>shapes.push({points,fill,stroke,width,closed,layer});
  if(motif.kind!=='flower'){
    const outline=motif.outline||leafShape(P(c.x-r*.9*Math.cos(motif.angle),c.y-r*.9*Math.sin(motif.angle)),motif.angle,r*1.8,.24,0).outline;
    const blade=motif.variant==='wheat-blade';
    add(outline,motif.kind==='accent'?(style.accent||'#14271e'):blade?style.straw:style.leaf,pattern==='vase'||motif.kind==='accent'?null:blade?style.frame:style.edge,.12);
    if(motif.vein&&motif.kind!=='accent'&&motif.kind!=='drop'){
      if(pattern==='willow')add(motif.vein,null,'#4c623b',.09,false);
      if(NOUVEAU_STYLES[pattern]||PHOTO_PATTERN_PALETTES[pattern]){
        add(motif.vein,null,style.vein,.10,false);
        for(const vein of motif.venation||[])if(vein.level<=detail)add(vein.points,null,style.vein,Math.max(.035,Math.min(.075,r*.013)),false);
        if(motif.variant==='nouveau')for(let i=3;i<motif.vein.length-3;i+=3){
          const p=motif.vein[i],a=motif.outline[i],b=motif.outline[motif.outline.length-1-i];
          for(const q of [a,b])add(cubic(p,P(p.x+(q.x-p.x)*.5,p.y+(q.y-p.y)*.25),P(q.x*.85+p.x*.15,q.y*.85+p.y*.15),q,10),null,style.vein,.065,false);
        }
      }
      if(motif.kind==='willow'){
        const vein=motif.vein;
        for(let i=2;i<vein.length-2;i+=2){const p=vein[i],q=vein[i+1],length=Math.hypot(q.x-p.x,q.y-p.y)||1;
          for(const side of [-1,1])add([p,P(p.x+(q.x-p.x)*.5-(q.y-p.y)/length*side*r*.08,p.y+(q.y-p.y)*.5+(q.x-p.x)/length*side*r*.08)],null,'#63855a',.07,false);
        }
      }
    }
    return shapes;
  }
  const photo=photoMotifGeometry(motif,PHOTO_PATTERN_PALETTES[pattern]||motif.palette,detail);if(photo)return photo;
  const nouveau=nouveauFlower(motif,pattern,detail,palette);if(nouveau)return nouveau.sort((a,b)=>a.layer-b.layer);
  if(motif.variant==='bluebell'){
    // One two-lobed silhouette: broad petals with a pinched waist, not two
    // intersecting leaf meshes. The flower faces away from its supporting stem.
    const root=P(-.38,0),notch=P(.25,0);
    const points=[...cubic(root,P(-.48,-.79),P(.43,-1.03),P(.73,-.48),20),
      ...cubic(P(.73,-.48),P(.72,-.2),P(.42,-.07),notch,12).slice(1),
      ...cubic(notch,P(.42,.07),P(.72,.2),P(.73,.48),12).slice(1),
      ...cubic(P(.73,.48),P(.43,1.03),P(-.48,.79),root,20).slice(1)];
    add(transform(points,c,motif.angle||0,r),'#168caf','#132a31',r*.065);
    const center=transform([P(-.30,0)],c,motif.angle||0,r)[0];
    add(circle(center,r*.285),'#f2ad16','#17251d',r*.075,true,1);return shapes;
  }
  if(motif.variant==='chrysanthemum'||motif.variant==='lotus'){
    const count=motif.variant==='lotus'?14:22;
    for(let ring=0;ring<2;ring++)for(let i=0;i<count;i++){
      const size=ring===0?1:.70,a=i*Math.PI*2/count+(ring?Math.PI/count:0),w=Math.PI/count*.75;
      const polar=(radius,angle)=>P(radius*Math.cos(angle),radius*Math.sin(angle));
      // Disjoint angular sectors within a whorl allow every petal in that ring
      // to share one height, including at the circular seam.
      const root=polar(.18,0),tip=polar(.97,0);
      const points=[...cubic(root,polar(.43,-w),polar(.82,-w),tip,16),
        ...cubic(tip,polar(.82,w),polar(.43,w),root,16).slice(1)];
      add(transform(points,c,a,r*size),'#fff8e4','#b71929',r*.011,true,ring);
    }
    add(circle(c,r*.20),'#fff8e4','#b71929',r*.022,true,2);add(circle(c,r*.085),'#b71929',null,0,true,3);return shapes;
  }
  const n=5,points=[];
  for(let i=0;i<=160;i++){const a=i*Math.PI/80,rad=.77+.17*Math.cos(n*a)+.025*Math.cos(n*2*a);points.push(P(rad*Math.cos(a),rad*Math.sin(a)));}
  add(transform(points,c,motif.angle||0,r),'#c996b2','#28212a',r*.065);
  for(let i=0;i<n;i++){
    const curl=cubic(P(.83,-.06),P(.79,-.32),P(.34,-.24),P(.47,.02),18);
    add(transform(curl,c,(motif.angle||0)+i*Math.PI*2/n,r),null,'#392735',r*.05,false);
  }
  add(transform(points,c,(motif.angle||0)+Math.PI/n,r*.55),'#e1b5cd','#392735',r*.055,true,1);
  add(circle(c,r*.19),'#392735',null,0,true,2);
  add(circle(c,r*.085),'#e9c7d9',null,0,true,3);return shapes;
}

export function studySVG(engine,presentation={}) {
  const {showProxies=false,motifDetail=1}=presentation;
  const style=patternStyle(engine.pattern),f=n=>Number(n.toFixed(3));
  const {palette,ground}=appearance(engine.pattern,style,presentation);
  const color=(value,role)=>value?paletteColor(value,palette,style,role):'none';
  const path=points=>points.map((p,i)=>`${i?'L':'M'}${f(p.x)},${f(-p.y)}`).join(' ');
  const outline=path(engine.panel.outline())+' Z';
  const elements=[`<path d="${outline}" fill="${ground.color}" stroke="#aeb9a0" stroke-width=".2"/>`];
  if(ground.mode==='gold'||ground.mode==='wash')elements.push(groundSVG(ground,engine.panel.width,engine.panel.height,outline));
  // Match the scene's depth ordering: flower disks cover supporting stems,
  // including vase connections created after the planned flowers.
  for(const event of engine.events)if(event.path.length>1)elements.push(`<path d="${path(strokeOutline(event.path,event.width,event.tipWidth))} Z" fill="${color(style[event.ink]||style.stem,event.ink==='frame'?null:'main-stem')}" stroke="none"/>`);
  for(const event of engine.events){
    for(const d of event.decorations)for(const shape of motifGeometry(d,engine.pattern,motifDetail,palette))elements.push(`<path d="${path(shape.points)}${shape.closed?' Z':''}" fill="${color(shape.fill,shape.paletteRole)}" stroke="${color(shape.stroke,shape.strokePaletteRole)}" stroke-width="${shape.width}"/>`);
    if(showProxies)for(const d of event.decorations)elements.push(d.outline?`<path d="${path(d.outline)} Z" fill="none" stroke="#388fa8" stroke-width=".15"/>`:`<circle cx="${d.center.x}" cy="${-d.center.y}" r="${d.radius}" fill="none" stroke="#388fa8" stroke-width=".15"/>`);
  }
  const width=engine.panel.width+12,height=engine.panel.height+12;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width*7)}" height="${Math.round(height*7)}" viewBox="${-width/2} ${-height/2} ${width} ${height}"><rect x="${-width/2}" y="${-height/2}" width="${width}" height="${height}" fill="${color('#faf8ee')}"/>${elements.join('')}</svg>`;
}
