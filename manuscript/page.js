import {cubic} from '../src/curves.js';
import {plantLeaf} from '../src/foliage.js';
import {layeredBorder} from './ornament.js';
import {organicBorder} from './organic.js';
import {PAGE_MOTIFS,motifBorder} from './motif-growth.js';
import {borderBackgroundColor,bookGreens} from './colors.js';
import {PAGE_FORMATS,pageFormat} from './formats.js';
export {PAGE_FORMATS,pageFormat} from './formats.js';
export {manuscriptPNG} from './raster-export.js';
export {PAGE_MOTIFS,createMarginEngine,marginLayoutKey,paintMarginBorder,marginOverlay} from './motif-growth.js';
export {QuickGenerator} from '../src/quick-generator.js';
export {applyGenerationProgress,applyGenerationStudy} from '../src/generation-task.js';

export const PAGE={width:760,height:1000};
export const TEXT_SAFE={x:122,y:123,width:516,height:761};
export const STYLES={floral:{name:'Garden margin',note:'A continuous flowering vine, paired leaves and corner rosettes.'},braid:{name:'Gilded braid',note:'An ordered double braid with flowering knots and small gold beats.'},birds:{name:'Ivy & birds',note:'An open ivy border with perched birds and restrained marginal details.'}};
export const TREATMENTS={airy:{name:'Airy',note:'Open vines and small ornaments leave plenty of space between them.'},layered:{name:'Layered scrollwork',note:'Broad foliage, paired spirals and flowering nodes overlap in ordered layers.'},illuminated:{name:'Dense illumination',note:'Gold ribbons and layered ornaments create a fuller border; the automatic background uses a deep color.'}};
export const GROWTH_MODES={motif:{name:'2D motif growth',note:'The Floral lab motifs grow inside the page margins: stems and focal flowers first, then foliage, companions and fine details.'},ordered:{name:'Ordered repeats',note:'The previous repeating border, with regular intervals and matching corner ornaments.'},organic:{name:'Free margin experiment',note:'The earlier separate margin generator, retained for comparison.'}};
export const ORGANIC_NOTES={floral:'Branching rose foliage, loose flower clusters, small buds and occasional curling tendrils.',braid:'Loose ribbons tighten into irregular knots and open into long loops, with no floral filler.',birds:'Woody climbing ivy with broad lobed leaves, berry clusters and birds perched at different heights.'};
export const PALETTES={
  lapis:{name:'Lapis, coral & gold',paper:'#f4ecd8',ink:'#302c35',muted:'#756c67',gold:'#ae8034',goldLight:'#dcc47e',leaf:'#667955',leafLight:'#a7af7d',petal:'#486486',petalLight:'#b5c4d2',red:'#925044',initial:'#304969',borderTint:'#dddfc4',borderDeep:'#283e50',primaries:{red:'#c45b53',blue:'#456fa8',gold:'#c4a03e'}},
  garnet:{name:'Garnet, cobalt & honey',paper:'#f3e5d4',ink:'#362a2b',muted:'#806c63',gold:'#a17b38',goldLight:'#d4bd7e',leaf:'#6f806a',leafLight:'#b2bea0',petal:'#8e4756',petalLight:'#d8a8ad',red:'#b17849',initial:'#703b49',borderTint:'#e0d1b6',borderDeep:'#49323f',primaries:{red:'#a84260',blue:'#466ab1',gold:'#c59a38'}},
  verdigris:{name:'Terracotta, indigo & ochre',paper:'#eae9d8',ink:'#293a35',muted:'#697b70',gold:'#967343',goldLight:'#c7b37f',leaf:'#467c73',leafLight:'#91b4a1',petal:'#b3754d',petalLight:'#dec49a',red:'#8e5344',initial:'#31594f',borderTint:'#ced9c2',borderDeep:'#243d3c',primaries:{red:'#ba613e',blue:'#476f9d',gold:'#b69a37'}},
  night:{name:'Periwinkle, rose & moon gold',paper:'#202b36',ink:'#efe5d1',muted:'#b7baa9',gold:'#bdab76',goldLight:'#e4d6aa',leaf:'#829b88',leafLight:'#bad0b4',petal:'#aaa9ce',petalLight:'#dad5e7',red:'#c68c82',initial:'#405061',borderTint:'#3a4b58',borderDeep:'#142633',primaries:{red:'#dc8d9a',blue:'#99ade6',gold:'#ddc178'}}
};
export const DEFAULT_TEXT='Among the quiet leaves, each small turning has a place. A stem bends toward the light; a bud keeps its folded promise. The garden is written in these patient gestures, repeated without becoming the same.\n\nAt morning, pale flowers lift above the darker foliage. Along the paths, seed heads hold the memory of summer, and the low branches make room for a passing bird. Nothing grows alone: leaf answers leaf, and every open space gives the neighboring forms their measure.\n\nLet this page keep a little of that order. Follow the vine around its margins, then return to the words. The ornament may wander, but the center remains a place of rest.\n\nHere the blue of a distant hill meets the warm gold of dry grass. A few dark marks give the pale page its rhythm. Between them, the light is allowed to remain.';
export const DEFAULTS={wheatDensity:100,format:'folio',title:'A garden of quiet things',body:DEFAULT_TEXT,style:'floral',growth:'motif',motif:'rose',motifScale:1,packingTightness:70,fullness:1.35,stemCurves:75,showFootprints:false,showHeatmap:false,variety:4,filigreeStyle:'flowing',chaos:25,treatment:'layered',overlap:60,palette:'lapis',borderBackground:'auto',seed:3167,density:78,detail:2,fontSize:19,leading:1.55,alignment:'justified',initial:true};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),P=(x,y)=>({x,y,z:0}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const escapeXML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const num=value=>Number.isFinite(Number(value))?Number(value):0;
const bookBackgrounds=input=>input.motif==='wheatfield'&&(!input.growth||input.growth==='motif')?Object.keys(bookGreens):[];
export function normalizeSettings(input={}){const format=Object.hasOwn(PAGE_FORMATS,input.format)?input.format:DEFAULTS.format;return {...DEFAULTS,...input,format,wheatDensity:clamp(num(input.wheatDensity??DEFAULTS.wheatDensity),0,160),borderBackground:['auto','tint','deep','paper',...bookBackgrounds(input)].includes(input.borderBackground)?input.borderBackground:DEFAULTS.borderBackground,title:String(input.title??DEFAULTS.title),body:String(input.body??DEFAULTS.body),style:Object.hasOwn(STYLES,input.style)?input.style:DEFAULTS.style,growth:PAGE_FORMATS[format].tablet?'motif':Object.hasOwn(GROWTH_MODES,input.growth)?input.growth:DEFAULTS.growth,motif:Object.hasOwn(PAGE_MOTIFS,input.motif)?input.motif:DEFAULTS.motif,motifScale:clamp(num(input.motifScale??1),.7,1.3),packingTightness:clamp(num(input.packingTightness??DEFAULTS.packingTightness),0,100),fullness:clamp(num(input.fullness??DEFAULTS.fullness),1,1.8),stemCurves:clamp(num(input.stemCurves??DEFAULTS.stemCurves),0,100),showFootprints:input.showFootprints===true,showHeatmap:input.showHeatmap===true,variety:Math.round(clamp(num(input.variety??4),2,4)),filigreeStyle:['even','flowing','free'].includes(input.filigreeStyle)?input.filigreeStyle:DEFAULTS.filigreeStyle,chaos:clamp(num(input.chaos??DEFAULTS.chaos),0,100),treatment:Object.hasOwn(TREATMENTS,input.treatment)?input.treatment:DEFAULTS.treatment,overlap:clamp(num(input.overlap??DEFAULTS.overlap),0,100),palette:Object.hasOwn(PALETTES,input.palette)?input.palette:DEFAULTS.palette,seed:num(input.seed??DEFAULTS.seed)>>>0,density:clamp(num(input.density??DEFAULTS.density),15,100),detail:Math.round(clamp(num(input.detail??2),1,3)),fontSize:clamp(num(input.fontSize??19),15,24),leading:clamp(num(input.leading??1.55),1.25,1.9),alignment:input.alignment==='ragged'?'ragged':'justified',initial:input.initial!==false};}
const randomSource=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
// Used only for offline previews. The live page supplies Canvas.measureText.
export function approximateMeasure(text,size,weight='normal'){
  let units=0;for(const c of Array.from(text)){units+=/\s/.test(c)?.27:/[ilI.,'!:;]/.test(c)?.28:/[mwMW@]/.test(c)?.84:/[A-Z]/.test(c)?.66:/[^\u0000-\u024f]/.test(c)?1:.50;}
  return units*size*(weight==='bold'?1.04:1);
}
const rectangle=(x,y,w,h)=>[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h),P(x,y)];
const circle=(x,y,r,n=32)=>Array.from({length:n+1},(_,i)=>P(x+r*Math.cos(i/n*Math.PI*2),y+r*Math.sin(i/n*Math.PI*2)));
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const contains=(a,b)=>b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height;
export function bounds(points,width=0){const xs=points.map(p=>p.x),ys=points.map(p=>p.y),pad=width/2;return {x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,width:Math.max(...xs)-Math.min(...xs)+pad*2,height:Math.max(...ys)-Math.min(...ys)+pad*2};}
const pathStrings=new WeakMap();
const pathString=points=>{let path=pathStrings.get(points);if(path===undefined){path=points.map((p,i)=>`${i?'L':'M'}${+p.x.toFixed(3)},${+p.y.toFixed(3)}`).join(' ');pathStrings.set(points,path);}return path;};
const direction=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const at=(c,a,r)=>P(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r);

function takeLine(tokens,width,measure,size,weight='normal'){
  let line='',consumed=0;
  while(tokens.length){
    const word=tokens[0],candidate=line?line+' '+word:word;
    if(measure(candidate,size,weight)<=width){line=candidate;tokens.shift();consumed++;continue;}
    if(line)break;
    const chars=Array.from(word);let part='';
    while(chars.length&&measure(part+chars[0],size,weight)<=width)part+=chars.shift();
    if(!part)part=chars.shift()||'';
    line=part;if(chars.length)tokens[0]=chars.join('');else tokens.shift();consumed++;break;
  }
  return {line,consumed};
}

export function layoutText(input={},measure=approximateMeasure){
  const settings=normalizeSettings(input),format=pageFormat(settings),area=format.text,title=settings.title.trim(),body=settings.body.replace(/\r\n?/g,'\n').trim(),titleLines=[],bodyLines=[];
  let titleTokens=title.split(/\s+/).filter(Boolean),titleY=area.titleY;
  const titleWidth=area.right-area.left;
  while(titleTokens.length&&titleLines.length<2){const next=takeLine(titleTokens,titleWidth,measure,29,'bold');titleLines.push({text:next.line,x:format.width/2,y:titleY,fontSize:29,weight:'bold',anchor:'middle',width:titleWidth,measured:measure(next.line,29,'bold')});titleY+=35;}
  const bodyTop=(titleLines.at(-1)?.y??area.titleY-25)+54,bodyLeft=area.left,bodyRight=area.right,bottom=area.bottom,lineHeight=settings.fontSize*settings.leading;
  let paragraphs=body.split(/\n\s*\n/).map(p=>p.replace(/\s+/g,' ').trim()).filter(Boolean),initial='',initialGap=false,remaining='',y=bodyTop;
  if(settings.initial&&paragraphs.length){const chars=Array.from(paragraphs[0]);initial=chars.shift()||'';initialGap=chars[0]===' ';paragraphs[0]=chars.join('');}
  const initialBox=initial?{x:bodyLeft-1,y:bodyTop-settings.fontSize*.85,width:72,height:82}:null;
  for(let pi=0;pi<paragraphs.length;pi++){
    const tokens=paragraphs[pi].split(/\s+/).filter(Boolean);
    while(tokens.length){
      if(y+settings.fontSize*.25>bottom){remaining=[tokens.join(' '),...paragraphs.slice(pi+1)].join('\n\n');break;}
      const indented=!!initialBox&&y-settings.fontSize<initialBox.y+initialBox.height+5,x=indented?initialBox.x+initialBox.width+13:bodyLeft,width=bodyRight-x;
      const prefix=!bodyLines.length&&initialGap?' ':'',next=takeLine(tokens,width-3-measure(prefix,settings.fontSize),measure,settings.fontSize);next.line=prefix+next.line;const measured=measure(next.line,settings.fontSize),spaces=(next.line.match(/ /g)||[]).length;
      const wordSpacing=settings.alignment==='justified'&&tokens.length&&spaces?Math.min(settings.fontSize*.20,Math.max(0,(width-3-measured)/spaces)):0;
      bodyLines.push({text:next.line,x,y,fontSize:settings.fontSize,width,measured,wordSpacing,paragraph:pi,last:!tokens.length});y+=lineHeight;
    }
    if(remaining)break;
    y+=lineHeight*.38;
  }
  const titleOverflow=titleTokens.join(' '),overflow=!!remaining||!!titleOverflow;
  const boxes=[...titleLines.map(l=>({x:l.x-l.measured/2,y:l.y-l.fontSize,width:l.measured,height:l.fontSize*1.25})),...bodyLines.map(l=>({x:l.x,y:l.y-l.fontSize,width:l.measured+l.wordSpacing*(l.text.match(/ /g)||[]).length,height:l.fontSize*1.25}))];
  return {settings,titleLines,bodyLines,initial,initialGap,initialBox,bodyTop,boxes,overflow,titleOverflow,remaining,words:body.split(/\s+/).filter(Boolean).length,printedWords:bodyLines.reduce((n,l)=>n+l.text.split(/\s+/).filter(Boolean).length,0),lineHeight};
}

function borderGeometry(settings,palette){
  const random=randomSource(settings.seed),parts=[],attachments=[],counts={large:0,medium:0,fine:0};
  const add=(points,fill=null,stroke=null,width=.8,closed=!!fill,meta={})=>{
    const box=bounds(points,stroke?width:0);if(!contains({x:29,y:29,width:702,height:942},box)||intersects(box,TEXT_SAFE))return false;
    parts.push({points,fill,stroke,width,closed,...meta});return true;
  };
  const line=(points,stroke=palette.leaf,width=1,meta={})=>add(points,null,stroke,width,false,meta);
  const leaf=(base,angle,length,model='rose')=>{
    for(const scale of [1,.8,.65]){const data=plantLeaf(model,base,angle,length*scale,.14*(random()>.5?1:-1),random(),true);
      if(add(data.outline,palette.leaf,palette.ink,.38,true,{tier:'medium',kind:'leaf',base})){
        counts.medium++;attachments.push({base,kind:'leaf'});line(data.vein,palette.goldLight,.55);
        if(settings.detail>1)for(const v of data.venation)if(v.level<=settings.detail-1)line(v.points,palette.leafLight,.33);
        return;
      }
    }
  };
  const flower=(center,radius,tier='large',phase=0)=>{
    const points=Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2,r=radius*(.76+.18*Math.cos(8*a+phase));return at(center,a,r);});
    if(!add(points,palette.petal,palette.ink,.65,true,{tier,kind:'flower',center,radius}))return;
    counts[tier]++;
    const inner=points.map(p=>P(center.x+(p.x-center.x)*.58,center.y+(p.y-center.y)*.58));add(inner,palette.petalLight,palette.gold,.6,true);
    if(settings.detail>1)for(let i=0;i<8;i++){const a=i*Math.PI/4;line([at(center,a,radius*.29),at(center,a,radius*.70)],palette.goldLight,.5);}
    add(circle(center.x,center.y,radius*.18,24),palette.gold,palette.ink,.45,true);
    if(settings.detail===3)add(circle(center.x,center.y,radius*.075,16),palette.paper,null,0,true);
  };
  const pearl=(p,r=1.6)=>{if(add(circle(p.x,p.y,r,14),palette.gold,null,0,true,{tier:'fine',kind:'pearl'}))counts.fine++;};
  const guides=[];
  for(const [a,b,c,d] of [
    [P(108,75),P(250,61),P(505,89),P(652,75)],
    [P(686,119),P(703,337),P(671,654),P(686,881)],
    [P(652,925),P(499,910),P(253,940),P(108,925)],
    [P(74,881),P(59,657),P(92,339),P(74,119)]
  ])guides.push(cubic(a,b,c,d,150));
  const corners=[cubic(P(652,75),P(679,73),P(686,93),P(686,119),40),cubic(P(686,881),P(686,905),P(681,926),P(652,925),40),cubic(P(108,925),P(80,927),P(74,907),P(74,881),40),cubic(P(74,119),P(74,91),P(82,74),P(108,75),40)];
  for(const p of [...guides,...corners])line(p,settings.style==='braid'?palette.gold:palette.leaf,settings.style==='braid'?1.8:1.5,{kind:'guide'});
  const bird=(base,angle,mirror=1)=>{
    const place=points=>points.map(p=>P(base.x+(p.x*Math.cos(angle)-(p.y-15)*Math.sin(angle))*mirror,base.y+p.x*Math.sin(angle)+(p.y-15)*Math.cos(angle)));
    line(place([P(-8,15),P(8,15)]),palette.leaf,1.05);
    const body=[...cubic(P(-14,1),P(-9,-12),P(5,-16),P(12,-4),20),...cubic(P(12,-4),P(12,5),P(1,13),P(-14,1),20).slice(1)];
    if(!add(place(body),palette.petalLight,palette.ink,.65,true,{tier:'large',kind:'bird'}))return;
    counts.large++;add(place([P(-9,2),P(-23,-2),P(-18,6),P(-5,7)]),palette.petal,palette.ink,.55,true);
    add(place(circle(10,-6,5.6,24)),palette.petalLight,palette.ink,.5,true);
    add(place([P(14,-7),P(20,-4),P(14,-2)]),palette.gold,palette.ink,.35,true);
    add(place(circle(11,-7,1.1,14)),palette.ink,null,0,true);
    const wing=[...cubic(P(-9,0),P(-3,-8),P(4,-5),P(7,3),18),...cubic(P(7,3),P(0,5),P(-4,7),P(-9,0),18).slice(1)];add(place(wing),palette.petal,palette.ink,.5,true);
    if(settings.detail>1)for(const y of [-1,2])line(place(cubic(P(-7,y),P(-2,y-2),P(1,y),P(4,y+2),16)),palette.goldLight,.5);
    for(const dx of [-3,3])line(place([P(dx,8),P(dx-1,15),P(dx+3,15)]),palette.ink,.65);
  };
  for(const [gi,path] of guides.entries()){
    const vertical=gi%2===1,interval=vertical?Math.round(15-settings.density*.065):Math.round(25-settings.density*.10),start=settings.style==='birds'?12:7;
    if(settings.style==='braid'){
      const cycles=vertical?22:14,strands=[];
      for(const sign of [-1,1]){
        const waves=path.map((p,i)=>{const n=path[Math.min(i+1,path.length-1)],a=direction(p,n)+Math.PI/2,offset=8*Math.sin(i/(path.length-1)*Math.PI*cycles)*sign;return at(p,a,offset);});
        strands.push(waves);
        line(waves,palette.petal,3.8);line(waves,palette.goldLight,1.2);
      }
      for(let k=1;k<cycles;k++){const i=Math.round(k*(path.length-1)/cycles),bridge=strands[k%2].slice(Math.max(0,i-1),Math.min(path.length,i+2));line(bridge,palette.paper,6.2);line(bridge,palette.petal,3.8);line(bridge,palette.goldLight,1.2);}
      for(let i=10;i<path.length-5;i+=Math.max(8,Math.round(21-settings.density*.11))){pearl(path[i],1.65);if(settings.detail>1){const a=direction(path[i-1],path[i+1])+Math.PI/2;for(const side of [-1,1])pearl(at(path[i],a,side*13),1.05);}}
      for(const i of [35,112]){const a=direction(path[i-1],path[i+1]);leaf(path[i],a+1.25,18,'bell');leaf(path[i],a-1.25,18,'bell');}
    }else{
      for(let i=start;i<path.length-8;i+=interval){
        const base=path[i],a=direction(path[i-1],path[i+1]),side=(Math.floor(i/interval)+gi)%2?1:-1,length=(settings.style==='birds'?19:27)*(1+(random()-.5)*.24);
        leaf(base,a+side*1.05,length,settings.style==='birds'?'bell':'rose');
        if(settings.style==='floral')leaf(path[Math.min(path.length-2,i+3)],a-side*1.15,length*.67,'rose');
        if(settings.style==='floral'&&i%(interval*3)<interval){const end=at(base,a-side*1.25,17),stem=cubic(base,at(base,a,7),at(end,a+Math.PI,4),end,20);line(stem,palette.leaf,.75);flower(end,9.3,'medium',gi*.4);}
        if(settings.detail>1){const end=at(base,a+side*1.55,17);line(cubic(base,at(base,a+side*.4,8),at(end,a,6),end,18),palette.gold,.65);pearl(end,1.4);}
      }
      if(settings.style==='birds'&&vertical){const i=gi===1?52:91;bird(path[i],gi===1?-.3:.2,gi===1?-1:1);}
    }
  }
  for(const [i,p] of [P(76,78),P(684,78),P(684,922),P(76,922)].entries()){
    if(settings.style==='braid'){
      const diamond=[P(p.x,p.y-22),P(p.x+22,p.y),P(p.x,p.y+22),P(p.x-22,p.y),P(p.x,p.y-22)];add(diamond,palette.paper,palette.gold,1.4,true,{tier:'large',kind:'corner'});flower(p,15,'large',i*.5);
    }else flower(p,settings.style==='birds'?15:21,'large',i*.5);
  }
  if(settings.style==='birds')for(const [x,y] of [[255,75],[500,925]])flower(P(x,y),12,'medium');
  return {parts,attachments,counts};
}

export function buildManuscript(input={},measure=approximateMeasure,preparedBorder=null){
  const layout=layoutText(input,measure),settings=layout.settings,format=pageFormat(settings),center=format.width/2,palette=PALETTES[settings.palette],border=preparedBorder||(settings.growth==='motif'?motifBorder(settings,palette,format.textSafe):settings.growth==='organic'?organicBorder(settings,palette,TEXT_SAFE):settings.treatment==='airy'?borderGeometry(settings,palette):layeredBorder(settings,palette,TEXT_SAFE)),parts=[];
  const add=(points,fill,stroke=null,width=1,closed=!!fill,meta={})=>parts.push({points,fill,stroke,width,closed,...meta});
  add(rectangle(0,0,format.width,format.height),palette.paper,null,0,true,{region:'paper'});
  // Four seamless bands leave the writing rectangle on its original paper.
  // The page owns this ground so all growth modes share the same control.
  const ground=borderBackgroundColor(settings,palette);
  for(const box of format.ground)add(rectangle(...box),ground,null,0,true,{region:'border-background',kind:'ground'});
  for(const [x,y,w,h,color,width] of format.frames)add(rectangle(x,y,w,h),null,palette[color],width,true,{region:'frame'});
  parts.push(...border.parts.filter(p=>p.kind!=='ground').map(p=>({...p,region:'border'})));
  const separatorY=(layout.titleLines.at(-1)?.y??format.text.titleY-25)+22;
  for(const sign of [-1,1])add([P(center+sign*18,separatorY),P(center+sign*82,separatorY)],null,palette.gold,.7,false,{region:'separator'});
  add([P(center,separatorY-4),P(center+4,separatorY),P(center,separatorY+4),P(center-4,separatorY),P(center,separatorY-4)],palette.gold,null,0,true,{region:'separator'});
  if(layout.initialBox){
    const b=layout.initialBox;add(rectangle(b.x,b.y,b.width,b.height),palette.initial,palette.gold,1.1,true,{region:'initial'});
    add(rectangle(b.x+4,b.y+4,b.width-8,b.height-8),null,palette.goldLight,.65,true,{region:'initial'});
    for(const [x,y] of [[b.x+8,b.y+8],[b.x+b.width-8,b.y+8],[b.x+8,b.y+b.height-8],[b.x+b.width-8,b.y+b.height-8]]){
      add(circle(x,y,2,16),palette.goldLight,null,0,true,{region:'initial'});
    }
    for(const side of [-1,1]){
      const x=b.x+b.width/2+side*25,ys=[b.y+18,b.y+38,b.y+61];
      add(cubic(P(x,ys[2]),P(x-side*9,ys[1]),P(x+side*7,ys[0]+7),P(x,ys[0]),26),null,palette.goldLight,.65,false,{region:'initial'});
      for(const [i,y] of ys.entries())add([P(x,y),P(x-side*(i%2?7:4),y-6),P(x-side*7,y+2),P(x,y)],palette.gold,null,0,true,{region:'initial'});
    }
  }
  const text=[{text:'F L O R I L E G I U M',x:center,y:format.text.kickerY,fontSize:10,anchor:'middle',color:palette.muted,weight:'normal'},...layout.titleLines.map(t=>({...t,color:palette.ink}))];
  if(layout.initialBox){const b=layout.initialBox,initialSize=Math.min(62,52/(measure(layout.initial,62)||1)*62);text.push({text:layout.initial,x:b.x+b.width/2,y:b.y+61,fontSize:initialSize,anchor:'middle',color:palette.goldLight,weight:'bold',initial:true});}
  text.push(...layout.bodyLines.map(t=>({...t,color:palette.ink})));
  text.push({text:'I',x:center,y:format.text.folioY,fontSize:12,anchor:'middle',color:palette.gold});
  const svg=manuscriptSVG({settings,layout,palette,parts,text,border});
  return {settings,format,layout,palette,parts,text,border,svg};
}

export function manuscriptSVG(study){
  const {settings,layout,parts,text}=study,format=pageFormat(settings);
  const metadata=escapeXML(JSON.stringify({version:1,type:'illuminated-page',settings,output:{width:format.outputWidth,height:format.outputHeight,borderPixels:format.borderPixels||null},overflow:layout.overflow}));
  const paths=parts.map(p=>`<path d="${pathString(p.points)}${p.closed?' Z':''}" fill="${p.fill||'none'}" stroke="${p.stroke||'none'}" stroke-width="${p.width||0}" stroke-linejoin="round" stroke-linecap="round"/>`);
  const letters=text.map(t=>`<text x="${t.x}" y="${t.y}" font-family="Georgia, 'Palatino Linotype', serif" font-size="${t.fontSize}" font-weight="${t.weight||'normal'}" text-anchor="${t.anchor||'start'}" fill="${t.color}"${t.wordSpacing?` word-spacing="${t.wordSpacing}"`:''} xml:space="preserve">${escapeXML(t.text)}</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${format.outputWidth}" height="${format.outputHeight}" viewBox="0 0 ${format.width} ${format.height}" role="img" aria-labelledby="page-title page-description"><title id="page-title">${escapeXML(settings.title||'Illuminated page')}</title><desc id="page-description">${escapeXML((settings.growth==='motif'?PAGE_MOTIFS[settings.motif].name:settings.growth==='organic'?ORGANIC_NOTES[settings.style]:STYLES[settings.style].note)+' '+GROWTH_MODES[settings.growth].note)}${layout.overflow?' Text exceeds the page; the editor reports the unplaced text.':''}</desc><metadata>${metadata}</metadata>${paths.join('')}${letters.join('')}</svg>`;
}

export function nextSeed(previous){let value=(num(previous)+0x9e3779b9)>>>0;value=Math.imul(value^(value>>>16),0x21f0aaad);value=Math.imul(value^(value>>>15),0x735a2d97);return (value^(value>>>15))>>>0;}
