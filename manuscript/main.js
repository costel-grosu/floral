import {pageFormat,manuscriptPNG,DEFAULTS,STYLES,TREATMENTS,GROWTH_MODES,ORGANIC_NOTES,PAGE_MOTIFS,PALETTES,normalizeSettings,buildManuscript,layoutText,approximateMeasure,nextSeed,createMarginEngine,marginLayoutKey,paintMarginBorder,marginOverlay,QuickGenerator,applyGenerationProgress,applyGenerationStudy} from './page.js';
const $=id=>document.getElementById(id),canvas=document.createElement('canvas'),context=canvas.getContext('2d');
let study,pending=0,engine=null,currentKey='',generationError='',closed=false,exportingPNG=false;
const completed=new Map();
const generator=new QuickGenerator({createWorker:()=>new Worker(new URL('./motif-worker.js',import.meta.url),{type:'module'}),createEngine:settings=>createMarginEngine(settings),schedule:fn=>setTimeout(fn,0),cancelSchedule:id=>clearTimeout(id),now:()=>Date.now()});
const ids={wheatDensity:'wheat-density',format:'format',title:'title',body:'body',style:'style',growth:'growth',motif:'motif',motifScale:'motif-scale',packingTightness:'packing-tightness',fullness:'fullness',stemCurves:'stem-curves',showFootprints:'show-footprints',showHeatmap:'show-heatmap',variety:'variety',filigreeStyle:'filigree-style',chaos:'chaos',treatment:'treatment',overlap:'overlap',palette:'palette',borderBackground:'border-background',seed:'seed',density:'density',detail:'detail',fontSize:'font-size',leading:'leading',alignment:'alignment',initial:'initial'};
const measure=(text,size,weight='normal')=>{if(!context)return approximateMeasure(text,size,weight);context.font=`${weight} ${size}px Georgia, "Palatino Linotype", serif`;return context.measureText(text).width;};
function read(){return normalizeSettings(Object.fromEntries(Object.entries(ids).map(([key,id])=>[key,['initial','showFootprints','showHeatmap'].includes(key)?$(id).checked:$(id).value])));}
function write(settings){for(const [key,id] of Object.entries(ids))if(['initial','showFootprints','showHeatmap'].includes(key))$(id).checked=settings[key];else $(id).value=settings[key];}
function present(settings){
  const format=pageFormat(settings),motif=settings.growth==='motif',organic=settings.growth==='organic';
  const border=motif?paintMarginBorder(engine,settings,PALETTES[settings.palette]):null;
  study=buildManuscript(settings,measure,border);$('page').innerHTML=motif?study.svg.replace('</svg>',marginOverlay(engine,settings)+'</svg>'):study.svg;
  for(const [id,value] of [['density-value',settings.density+'%'],['packing-tightness-value',settings.packingTightness+'%'],['fullness-value',settings.fullness.toFixed(2)+'×'],['stem-curves-value',settings.stemCurves+'%'],['motif-scale-value',settings.motifScale.toFixed(2)+'×'],['variety-value',settings.variety],['overlap-value',settings.overlap+'%'],['chaos-value',settings.chaos+'%'],['detail-value',settings.detail],['font-size-value',settings.fontSize],['leading-value',settings.leading.toFixed(2)]])$(id).textContent=value;
  $('format-note').textContent=format.tablet?`${format.outputWidth} × ${format.outputHeight} pixels · 140 px border (7% of the short edge), flush to all four edges.`:'The original manuscript composition.';
  $('growth-mode-controls').hidden=format.tablet;$('growth').value=settings.growth;
  const meadow=motif&&settings.motif==='wheatfield';
  $('wheat-controls').hidden=!meadow;
  $('companion-controls').hidden=meadow;
  $('wheat-value').textContent=settings.wheatDensity+'%';
  $('green-backgrounds').hidden=!meadow;
  $('background-auto').textContent=meadow?'Celadon · original':'Match the treatment';
  if(!meadow&&$('border-background').value!==settings.borderBackground)$('border-background').value=settings.borderBackground;
  $('export-png').hidden=!format.tablet;$('page').setAttribute('data-format',format.id);document.body.dataset.format=format.id;
  $('motif-controls').hidden=!motif;$('legacy-controls').hidden=motif;$('chaos-controls').hidden=!organic;$('overlap-controls').hidden=motif;
  for(const key of Object.keys(PAGE_MOTIFS))$('page-motif-'+key).setAttribute('aria-pressed',String(motif&&settings.motif===key));
  $('style-note').textContent=organic?ORGANIC_NOTES[settings.style]:STYLES[settings.style].note;
  $('growth-note').textContent=GROWTH_MODES[settings.growth].note;$('chaos').disabled=!organic;
  $('treatment-note').textContent=motif?({airy:'Open growth with fewer branches and fine details.',layered:'Full growth with flowers, plant-specific foliage and fine ornament.',illuminated:'Full growth; the automatic background uses a deep color.'}[settings.treatment]):organic?({airy:'Lighter growth with more open parchment.',layered:'Fuller growth with overlapping foreground and background details.',illuminated:'Full growth with gold rules; the automatic background uses a deep color.'}[settings.treatment]):TREATMENTS[settings.treatment].note;
  $('overlap').disabled=motif||(!organic&&settings.treatment==='airy');
  if(meadow){
    $('growth-note').textContent='Poppies and cornflower sprays follow the page. Wheat and leaves grow into the spaces between them.';
    $('treatment-note').textContent='Airy opens up the margin. Dense illumination adds a deeper band of wheat.';
  }
  $('preview-caption').textContent=(motif?PAGE_MOTIFS[settings.motif].name:STYLES[settings.style].name)+' · '+GROWTH_MODES[settings.growth].name+' · '+PALETTES[settings.palette].name;
  const growing=motif&&!engine.done,overflow=study.layout.overflow;
  $('overflow').hidden=!overflow;$('export').disabled=overflow||growing;$('print').disabled=overflow||growing;$('export-png').disabled=overflow||growing||exportingPNG;
  document.body.dataset.overflow=String(overflow);document.body.dataset.growing=String(growing);
  $('remaining-text').textContent=[study.layout.titleOverflow,study.layout.remaining].filter(Boolean).join('\n\n');
  $('overflow-message').textContent=study.layout.titleOverflow?'The title is longer than two lines. Shorten it, or use a shorter title and keep the rest in the body.':'Some text is below the available writing area. Shorten the passage, reduce letter size or line spacing, or try Fit text.';
  $('fit-text').disabled=!!study.layout.titleOverflow;
  $('status').textContent=generationError?`Growth stopped: ${generationError}. Choose New border variation to retry.`:growing?`Growing ${engine.stage} · ${engine.events.length} elements. You can keep editing the text.`:overflow?'The complete text is kept in the editor. Export is paused until it fits.':`${study.layout.words} words · ${study.layout.bodyLines.length} lines. Your text fits this page.`;
  $('scale-counts').textContent=`Border: ${study.border.counts.large} large · ${study.border.counts.medium} medium · ${study.border.counts.fine} fine forms`;
}
function render(){
  clearTimeout(pending);pending=0;if(closed)return;
  const settings=read();
  if(settings.growth!=='motif'){generator.cancel();currentKey='';engine=null;generationError='';present(settings);return;}
  const key=marginLayoutKey(settings);
  if(key===currentKey){present(settings);return;}
  generator.cancel();currentKey=key;generationError='';engine=completed.get(key)||createMarginEngine(settings);present(settings);
  if(engine.done)return;
  const refresh=()=>{const latest=read();if(latest.growth==='motif'&&marginLayoutKey(latest)===key)present(latest);};
  generator.start({settings,onProgress:progress=>{
    if(progress.reset)engine=createMarginEngine(settings);
    applyGenerationProgress(engine,progress);refresh();
  },onComplete:result=>{
    applyGenerationStudy(engine,result);
    if(completed.size>=4)completed.delete(completed.keys().next().value);completed.set(key,engine);refresh();
  },onError:error=>{generationError=error.message;refresh();}});
}
function schedule(){clearTimeout(pending);pending=setTimeout(render,80);}
for(const id of Object.values(ids))$(id).addEventListener('input',schedule);
for(const motif of Object.keys(PAGE_MOTIFS))$('page-motif-'+motif).addEventListener('click',()=>{$('motif').value=motif;render();});
$('randomize').addEventListener('click',()=>{$('seed').value=nextSeed(read().seed);render();});
$('fit-text').addEventListener('click',()=>{
  const settings=read();let fitted=null;
  for(let size=settings.fontSize;size>=15;size-=.5){for(let leading=settings.leading;leading>=1.25-.001;leading-=.05){const candidate={...settings,fontSize:size,leading:Number(leading.toFixed(2))};if(!layoutText(candidate,measure).overflow){fitted=candidate;break;}}if(fitted)break;}
  if(fitted){write(fitted);render();}else{$('status').textContent='This passage is still too long at the smallest readable setting. Please shorten it; all text remains in the editor.';}
});
function download(blob,name){const address=URL.createObjectURL(blob),link=document.createElement('a');link.href=address;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(address),1000);}
function filename(saved,extension){return `illuminated-${saved.settings.format}-${saved.settings.growth==='motif'?saved.settings.motif:saved.settings.style}-${saved.settings.seed}.${extension}`;}
$('export').addEventListener('click',()=>{if(!study||$('export').disabled)return;download(new Blob([study.svg],{type:'image/svg+xml;charset=utf-8'}),filename(study,'svg'));});
$('export-png').addEventListener('click',async()=>{
  if(!study||$('export-png').disabled)return;
  const saved=study;exportingPNG=true;$('export-png').disabled=true;$('export-png').textContent='Preparing PNG…';
  try{download(await manuscriptPNG(saved),filename(saved,'png'));}
  catch(error){$('status').textContent=error.message;}
  finally{exportingPNG=false;$('export-png').textContent='Download tablet PNG';$('export-png').disabled=study.layout.overflow||(study.settings.growth==='motif'&&!engine?.done);}
});
$('print').addEventListener('click',()=>{if(study&&!$('print').disabled)window.print();});
const query=window.location?.search?new URLSearchParams(window.location.search):null;
write(normalizeSettings({...DEFAULTS,format:query?.get('format'),motif:query?.get('motif')}));render();
document.fonts?.ready.then(()=>render());
window.addEventListener('pagehide',()=>{closed=true;clearTimeout(pending);generator.cancel();});
window.addEventListener('pageshow',()=>{if(closed){closed=false;currentKey='';render();}});
