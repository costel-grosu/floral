import {GrowthEngine,Panel} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {motifGeometry,patternStyle} from '../src/motifs.js';
import {cubic} from '../src/curves.js';
import {flowerPlant} from '../src/foliage.js';
import {supportFlower,hasFlowerAxis,flowerStemWidth} from '../src/flower-support.js';
import {strokeOutline} from '../src/strokes.js';
import {createMarginPaint,motifColorFamily} from './colors.js';
import {marginGuides} from './margin-guides.js';
import {MeadowMargin} from './meadow-margin.js';
import {pageFormat} from './formats.js';
import {packingProxy,packedStemWidth,leafSpine,scaleFromSpine} from '../src/packing.js';

const P=(x,y)=>({x,y,z:0}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const PAGE_MOTIFS={
  wheatfield:{name:'Golden wheatfield',image:'../assets/nouveau/pine-meadow.png'},
  rose:{name:'Roses',image:'../assets/nouveau/rose.png'},
  iris:{name:'Irises',image:'../assets/nouveau/iris.png'},
  ginkgo:{name:'Ginkgo',image:'../assets/nouveau/ginkgo.png'},
  'botanical-hydrangea':{name:'Hydrangea',image:'../assets/photos/botanical-hydrangea.png'},
  'botanical-meadow':{name:'Meadow',image:'../assets/photos/botanical-meadow.png'},
  'botanical-flemish':{name:'Flemish',image:'../assets/photos/botanical-flemish.png'}
};
const UNIT=5,WIDTH=760,HEIGHT=1000;
export const pageToGrowth=(p,format)=>P((p.x-(format?.width||WIDTH)/2)/UNIT,((format?.height||HEIGHT)/2-p.y)/UNIT);
export const growthToPage=(p,format)=>P((format?.width||WIDTH)/2+p.x*UNIT,(format?.height||HEIGHT)/2-p.y*UNIT);

export class MarginPanel extends Panel{
  constructor(textSafe,format=pageFormat()){super('rectangle',.988,format.height/UNIT/130);this.width=format.width/UNIT;this.height=format.height/UNIT;this.kind='manuscript-margin';this.format=format;this.textSafe={...(textSafe||format.textSafe)};}
  contains(p,margin=0){
    const f=this.format,q=growthToPage(p,f),m=margin*UNIT,t=this.textSafe,inset=f.hardInset;
    if(q.x<=inset+m||q.x>=f.width-inset-m||q.y<=inset+m||q.y>=f.height-inset-m)return false;
    return q.x<=t.x-m-f.gap||q.x>=t.x+t.width+m+f.gap||q.y<=t.y-m-f.gap||q.y>=t.y+t.height+m+f.gap;
  }
  // The main lab's homothetic inset has no meaning around an interior hole.
  containsInset(p,margin=0){return this.contains(p,margin+.12);}
  outline(){const f=this.format,i=f.hardInset;return [P(i,f.height-i),P(f.width-i,f.height-i),P(f.width-i,i),P(i,i),P(i,f.height-i)].map(p=>pageToGrowth(p,f));}
}

export function marginLayoutKey(settings){return JSON.stringify([settings.motif,settings.seed,settings.density,settings.motifScale,settings.variety,settings.filigreeStyle,settings.treatment,settings.packingTightness??70,settings.stemCurves??75,settings.motif==='wheatfield'?settings.wheatDensity??100:null,pageFormat(settings).id]);}

function initializeMarginPlan(engine,settings){
  const format=pageFormat(settings),size=format.motifSize,toGrowth=p=>pageToGrowth(p,format);
  const plan=[],add=item=>{const p={...item,index:plan.length};plan.push(p);return p;},v=k=>engine.variation(k)-.5;
  const scale=engine.maxRadius/14,definition=ARRANGEMENTS[engine.pattern],focal=definition.focal||engine.pattern,plant=flowerPlant(focal,engine.pattern);
  const rails=marginGuides(settings,k=>engine.variation(k)),pixelGuides=rails.map(rail=>rail.path);
  const stems=pixelGuides.map((points,i)=>add({stage:'framework',path:points.map(toGrowth),width:.46*size,tipWidth:.40*size,source:i?i-1:null,plant}));
  const railLengths=rails.map(rail=>Math.hypot(rail.end.x-rail.start.x,rail.end.y-rail.start.y));
  const counts=format.tablet?railLengths.map(length=>Math.max(3,Math.round(length/(format.borderWidth*2.35)))):[4,3,4,3],weight=settings.treatment==='airy'?.74:1;
  for(const [gi,guide] of stems.entries()){
    const count=Math.max(2,Math.round(counts[gi]*(.75+settings.density/250)*weight));
    for(let i=0;i<count;i++){
      const rail=rails[gi],fraction=(i+.55+v(3071+gi*31+i)*.24)/(count+.1),sample=Math.round(rail.bodySteps*Math.max(.015,fraction-.08)),origin=guide.path[sample];
      const at=Math.round(rail.bodySteps*fraction),pixel=pixelGuides[gi][at],next=pixelGuides[gi][Math.min(rail.bodySteps,at+1)];
      const direction=Math.atan2(-(next.y-pixel.y),next.x-pixel.x),side=(i+gi)%2?1:-1;
      const radius=(engine.pattern==='ginkgo'?6.9:engine.pattern==='iris'?6.9:7.1)*scale*(1+v(3101+gi*31+i)*.12);
      // Focal flowers remain near the middle of the band. Their stems sweep
      // out from the meander; larger blooms do not get pushed against the text.
      const centerline=P(rail.start.x+(rail.end.x-rail.start.x)*fraction,rail.start.y+(rail.end.y-rail.start.y)*fraction);
      const center=toGrowth(P(centerline.x+(pixel.x-centerline.x)*.22+v(3103+gi*37+i)*5*size,centerline.y+(pixel.y-centerline.y)*.22+v(3109+gi*37+i)*6*size));
      const angle=direction+side*(.20+(settings.stemCurves??75)/250)+v(3201+gi*31+i)*.10;
      const bloom={stage:'blossoms',center,radius,variant:focal,angle,scaleTier:'large'};
      if(!engine.panel.contains(center,radius+.65))continue;
      const gap=distance(origin,center),a=guide.path[Math.max(0,sample-1)],b=guide.path[Math.min(guide.path.length-1,sample+1)],len=distance(a,b)||1,t=P((b.x-a.x)/len,(b.y-a.y)/len);
      const path=supportFlower(cubic(origin,P(origin.x+t.x*gap*.30,origin.y+t.y*gap*.30),P(center.x-Math.cos(angle)*gap*.28,center.y-Math.sin(angle)*gap*.28),center,40),bloom);
      const source=add({stage:'framework',path,width:.32*size,source:guide.index,plant});
      if(hasFlowerAxis(focal))source.tipWidth=flowerStemWidth(bloom,source.width);
      add({...bloom,source:source.index});
    }
    // Plant-specific foliage begins with a regular attachment rhythm. The same
    // foliage proposals used in the lab may shrink, turn or reject each leaf.
    const leafCount=Math.round((format.tablet?railLengths[gi]/(78*size):gi%2?7:10)*(.65+settings.density/180)*weight);
    for(let i=0;i<leafCount;i++){
      const at=Math.round((i+.5)/leafCount*rails[gi].bodySteps),base=guide.path[at],next=guide.path[Math.min(at+1,guide.path.length-1)],side=i%2?1:-1;
      add({stage:'leaves',center:base,angle:Math.atan2(next.y-base.y,next.x-base.x)+side*.70,length:(plant==='iris'?8.5:7.8)*scale,slender:.23,bend:side*.12,leafModel:plant,source:guide.index});
    }
  }
  engine.ornamentPlan=plan;engine.finePlans=null;engine.textureParents=null;
  const density=settings.density/100,budgetScale=format.tablet?Math.min(2.1,railLengths.reduce((a,b)=>a+b,0)/(2632*size)):1,weightBudget=(settings.treatment==='airy'?.65:1)*budgetScale;
  engine.stageBudgets={
    companions:Math.round((10+density*26)*weightBudget),foliage:Math.round((18+density*38)*weightBudget),
    filigree:Math.round((22+density*42)*weightBudget),jewels:Math.round((24+density*54)*weightBudget)
  };
  engine.seeds=pixelGuides.map(path=>toGrowth(path[0]));
}

export function createMarginEngine(settings,textSafe){
  const pattern=Object.hasOwn(PAGE_MOTIFS,settings.motif)?settings.motif:'rose',format=pageFormat(settings);
  const panel=new MarginPanel(textSafe,format);
  if(pattern==='wheatfield')panel.fieldGrowth=new MeadowMargin(panel,settings,UNIT);
  const engine=new GrowthEngine({pattern,panel,kind:'rectangle',aspect:.988,canvasSize:(format.tablet?Math.max(format.width,format.height):format.height)/UNIT/130,maxRadius:10*(settings.motifScale||1)*format.motifSize,detail:1+settings.density/50,variety:settings.variety||4,filigreeStyle:settings.filigreeStyle||'flowing',randomSeed:settings.seed,cell:format.tablet?.85:.95,packingTightness:settings.packingTightness??70});
  engine.candidateScale=format.motifSize;
  if(!panel.fieldGrowth)initializeMarginPlan(engine,settings);
  engine.marginKey=marginLayoutKey(settings);return engine;
}

export function advanceMarginEngine(engine,phases=120){
  for(let i=0;i<phases&&!engine.done;i++)engine.advance();
  return engine.done;
}

const layouts=new Map();
export function completeMarginEngine(settings,textSafe){
  const key=marginLayoutKey(settings)+'|'+JSON.stringify(textSafe),cached=layouts.get(key);if(cached)return cached;
  const engine=createMarginEngine(settings,textSafe);let phases=0;
  while(!engine.done){advanceMarginEngine(engine,300);phases+=300;if(phases>80000)throw new Error('Margin growth exceeded its phase budget');}
  if(layouts.size>=4)layouts.delete(layouts.keys().next().value);layouts.set(key,engine);return engine;
}

const expansionAnchors=new WeakMap();
export function expandMotifShapes(motif,shapes,fullness=1){
  if(fullness===1||motif.visitor)return shapes;
  const spine=motif.outline?leafSpine(motif):null,axis=hasFlowerAxis(motif.variant),a=motif.angle||0,x=Math.cos(a),y=Math.sin(a),c=motif.center;
  let anchors=expansionAnchors.get(shapes);
  if(spine&&!anchors){anchors=shapes.map(shape=>shape.points.map(p=>scaleFromSpine(p,spine,0)));expansionAnchors.set(shapes,anchors);}
  const transform=(p,anchor)=>{
    if(anchor)return P(anchor.x+(p.x-anchor.x)*fullness,anchor.y+(p.y-anchor.y)*fullness);
    const dx=p.x-c.x,dy=p.y-c.y;
    if(axis){const along=dx*x+dy*y,across=(-dx*y+dy*x)*fullness;return P(c.x+along*x-across*y,c.y+along*y+across*x);}
    return P(c.x+dx*fullness,c.y+dy*fullness);
  };
  return shapes.map((shape,i)=>({...shape,points:shape.points.map((p,j)=>transform(p,anchors?.[i][j]))}));
}

export function paintMarginBorder(engine,settings,palette,textSafe=engine.panel.textSafe){
  const format=engine.panel.format,toPage=p=>growthToPage(p,format);
  const boundsKey=[textSafe.x,textSafe.y,textSafe.width,textSafe.height].join(','),paintKey=[settings.detail,settings.fullness??1.35,settings.treatment,settings.borderBackground||'auto',boundsKey].join('|'),previous=engine.pagePaintCache;
  if(previous?.events===engine.events&&previous.count===engine.events.length&&previous.done===engine.done&&previous.key===paintKey&&previous.palette===palette)return previous.border;
  const geometryCache=engine.pageMotifGeometry??=new WeakMap();
  const parts=[],attachments=[],counts={large:0,medium:0,fine:0},style=patternStyle(engine.pattern);
  const paint=createMarginPaint(palette,style,settings,engine.pattern);
  const safe=(points,width=0)=>{
    const pad=width/2;let x=Infinity,x1=-Infinity,y=Infinity,y1=-Infinity;
    for(const p of points){x=Math.min(x,p.x);x1=Math.max(x1,p.x);y=Math.min(y,p.y);y1=Math.max(y1,p.y);}x-=pad;y-=pad;x1+=pad;y1+=pad;
    return x>=format.paintInset&&y>=format.paintInset&&x1<=format.width-format.paintInset&&y1<=format.height-format.paintInset&&!(x<textSafe.x+textSafe.width&&x1>textSafe.x&&y<textSafe.y+textSafe.height&&y1>textSafe.y);
  };
  const stemPieces=points=>{
    if(safe(points))return [points];
    // A stem can safely bend around an inside corner while its bounding box
    // crosses the writing box. Partition the existing tapered outline into
    // contiguous spans, preserving its exact normals and widths at every join.
    const n=(points.length-1)/2,pieces=[];
    const span=(a,b)=>{const left=points.slice(a,b+1),right=points.slice(2*n-1-b,2*n-a);return [...left,...right,left[0]];};
    let start=0;
    for(let end=1;end<n;end++)if(!safe(span(start,end))){
      if(end>start+1)pieces.push(span(start,end-1));start=end-1;
      if(!safe(span(start,end)))start=end;
    }
    if(start<n-1)pieces.push(span(start,n-1));return pieces;
  };
  const fullness=settings.fullness??1.35,stemFullness=1+(fullness-1)*.65;
  for(const event of engine.events)if(event.path.length>1){
    const outline=strokeOutline(event.path,event.width*stemFullness,event.tipWidth===undefined?undefined:event.tipWidth*stemFullness);
    if(engine.panel.fieldGrowth&&event.parent<0){
      // Free ends taper into the preceding spray, even at a corner.
      const count=event.path.length;
      for(let i=0;i<.23*count;i++){
        const base=event.path[i],t=i/(.23*count);
        for(const j of [i,2*count-1-i]){
          const q=outline[j];
          outline[j]=P(base.x+(q.x-base.x)*t,base.y+(q.y-base.y)*t);
        }
      }
      outline[2*count]=outline[0];
    }
    const points=outline.map(toPage);
    for(const piece of stemPieces(points))parts.push({points:piece,fill:paint(style[event.ink]||style.stem),stroke:null,width:0,closed:true,layer:1,kind:'stem',eventId:event.id,stage:event.stage});
  }
  // Keep the focal faces and hosted visitors legible when plant silhouettes overlap.
  const layerOf=motif=>motif.visitor?5:motif.kind!=='flower'?2:motif.scaleTier==='large'?4:3;
  const motifs=engine.events.flatMap(event=>event.decorations.map(motif=>({event,motif}))).sort((a,b)=>layerOf(a.motif)-layerOf(b.motif)||a.event.id-b.event.id);
  for(const {event,motif} of motifs){
    let details=geometryCache.get(motif);if(!details){details=new Map();geometryCache.set(motif,details);}
    let geometry=details.get(settings.detail);if(!geometry){geometry={shapes:motifGeometry(motif,engine.pattern,settings.detail)};details.set(settings.detail,geometry);}
    const shapes=geometry.shapes,cached=geometry.expanded;
    const mappedAt=factor=>expandMotifShapes(motif,shapes,factor).map(shape=>({...shape,points:shape.points.map(toPage),width:(shape.width||0)*UNIT}));
    let renderedFullness=fullness,mapped;
    const fits=parts=>parts.every(shape=>safe(shape.points,shape.stroke?shape.width:0));
    if(cached?.fullness===fullness&&cached.boundsKey===boundsKey){mapped=cached.mapped;renderedFullness=cached.renderedFullness;}
    else{
      mapped=mappedAt(fullness);
      if(!fits(mapped)){
        // Local fullness yields to writing/page bounds, never to another plant.
        let low=1,high=fullness;mapped=mappedAt(1);
        if(!fits(mapped))mapped=[];
        else{for(let i=0;i<5;i++){const middle=(low+high)/2,trial=mappedAt(middle);if(fits(trial)){low=middle;mapped=trial;}else high=middle;}renderedFullness=low;}
      }
      geometry.expanded={fullness,boundsKey,mapped,renderedFullness};
    }
    if(!mapped.length)continue;
    const tier=motif.scaleTier==='large'?'large':motif.scaleTier==='small'||['jewels','filigree'].includes(event.stage)?'fine':'medium';counts[tier]++;
    const colorFamily=motifColorFamily(motif,engine.pattern);
    for(const [i,shape] of mapped.entries())parts.push({...shape,fill:paint(shape.fill,shape.paletteRole,colorFamily),stroke:paint(shape.stroke,shape.strokePaletteRole,colorFamily,true),layer:layerOf(motif)+(shape.layer||0)*.01,kind:i===0?(motif.kind==='flower'?'flower':'leaf'):'detail',tier:i===0?tier:undefined,variant:motif.variant,plant:motif.plantModel||event.plant,eventId:event.id,stage:event.stage,renderedFullness});
    if(motif.base)attachments.push({base:toPage(motif.base),kind:'leaf',eventId:event.id});
  }
  const border={parts,attachments,counts,engine: {pattern:engine.pattern,stages:{...engine.stageCounts},done:engine.done,events:engine.events.length,rejections:engine.rejections,fieldRevision:engine.fieldRevision},growth:'motif'};
  engine.pagePaintCache={events:engine.events,count:engine.events.length,done:engine.done,key:paintKey,palette,border};return border;
}

export function motifBorder(settings,palette,textSafe){return paintMarginBorder(completeMarginEngine(settings,textSafe),settings,palette,textSafe);}

export function marginOverlay(engine,{showFootprints=false,showHeatmap=false}={}){
  if(!showFootprints&&!showHeatmap)return '';
  const parts=[],toPage=p=>growthToPage(p,engine.panel.format),path=points=>points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
  if(showHeatmap){
    if(engine.overlayEventCount!==engine.events.length||engine.overlayCell!==engine.cell){engine.measure();engine.overlayEventCount=engine.events.length;engine.overlayCell=engine.cell;}
    const stride=Math.max(1,Math.round(2.2/engine.cell)),width=stride*engine.cell*UNIT;
    for(let y=0;y<engine.ny;y+=stride)for(let x=0;x<engine.nx;x+=stride){
      const i=y*engine.nx+x,p=engine.position(i);if(!engine.panel.contains(p,stride*engine.cell*.71))continue;
      const q=toPage(p),value=Math.min(1,engine.field[i]/6),color=engine.mask[i]===1?'#8f3253':'#'+[235-190*value,140+55*value,35+70*value].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
      parts.push(`<rect x="${(q.x-width/2).toFixed(2)}" y="${(q.y-width/2).toFixed(2)}" width="${width.toFixed(2)}" height="${width.toFixed(2)}" fill="${color}" opacity=".45"/>`);
    }
  }
  if(showFootprints)for(const event of engine.events){
    if(event.path.length>1){const width=packedStemWidth(event.width,engine.packingTightness)*UNIT;parts.push(`<path d="${path(event.path.map(toPage))}" fill="none" stroke="#007f97" stroke-width="${Math.max(.7,width).toFixed(2)}"/>`);}
    for(const motif of event.decorations){
      const proxy=packingProxy(motif,engine.packingTightness);
      const points=(proxy.outline||Array.from({length:41},(_,i)=>P(proxy.center.x+proxy.radius*Math.cos(i/40*Math.PI*2),proxy.center.y+proxy.radius*Math.sin(i/40*Math.PI*2)))).map(toPage);
      parts.push(`<path d="${path(points)} Z" fill="#00b8d0" fill-opacity=".20" stroke="#006a85" stroke-width=".8"/>`);
    }
  }
  return `<g aria-label="Growth footprints and clearance" pointer-events="none">${parts.join('')}</g>`;
}
