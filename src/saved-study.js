import {GrowthEngine} from './engine.js';
import {ARRANGEMENTS} from './arrangements.js';

export function captureStudy(engine,{presentation,options,view,orbiting=false,selected=null,lastPhase=null}) {
  // serialize() contains live event arrays. Detach everything before the first
  // asynchronous thumbnail or storage operation, while growth may continue.
  return structuredClone({version:1,study:engine.serialize(),variety:engine.variety,filigreeStyle:engine.filigreeStyle,
    growth:{phase:engine.phase,excluded:engine.excluded,target:engine.target,proposal:engine.proposal,rejections:engine.rejections},
    presentation,options,view,orbiting,selected,lastPhase});
}

export function restoreStudy(snapshot) {
  if(snapshot?.version!==1||!snapshot.study)throw new Error('This saved study uses an unsupported format.');
  const engine=GrowthEngine.fromStudy(snapshot.study),growth=snapshot.growth;
  engine.variety=snapshot.variety??engine.variety;engine.filigreeStyle=snapshot.filigreeStyle??engine.filigreeStyle;
  if(growth){
    engine.excluded=structuredClone(growth.excluded);engine.measure();
    engine.phase=growth.phase;engine.target=structuredClone(growth.target);
    engine.proposal=structuredClone(growth.proposal);engine.rejections=growth.rejections;
  }
  return {engine,presentation:{...snapshot.presentation},options:{...snapshot.options},view:structuredClone(snapshot.view),
    orbiting:!!snapshot.orbiting,selected:snapshot.selected??null,lastPhase:snapshot.lastPhase??null};
}

export function describeStudy(snapshot) {
  const {study,presentation}=snapshot,canvasSize=study.domain.height/130;
  const surface={plane:'Panel',vase:'Vase',mobius:'Möbius strip'}[presentation.surface]||'Panel';
  const treatment={flat:'Painted',relief:'Bas-relief',floating:'Floating'}[presentation.mode]||'Painted';
  return {pattern:study.settings.pattern,name:ARRANGEMENTS[study.settings.pattern].name,
    events:study.events.length,canvasSize,surface,treatment,done:study.done,
    description:`${surface} · ${treatment} · ${canvasSize.toFixed(2)}× canvas`};
}

// Copy the just-rendered WebGL canvas synchronously: its drawing buffer may be
// cleared when control returns to the browser. Encoding the copies can be async.
export function imagePreviews(source,document=globalThis.document) {
  const copies=[1600,280].map(edge=>{
    const scale=Math.min(1,edge/Math.max(source.width,source.height)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
    const context=canvas.getContext('2d');if(!context)throw new Error('Image capture is unavailable.');
    context.drawImage(source,0,0,canvas.width,canvas.height);return canvas;
  });
  return Promise.all(copies.map(canvas=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Image capture failed.')),'image/png'))))
    .then(([preview,thumbnail])=>({preview,thumbnail,previewKind:'view'}));
}
