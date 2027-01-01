import {GrowthEngine} from './engine.js';
import {ARRANGEMENTS} from './arrangements.js';
import {studySVG,patternStyle} from './motifs.js';
import {createPalette,paletteSwatches} from './palette.js';
import {paintPalette,paintedPatterns} from './paint-palettes.js';
import {colorControls} from './color-controls.js';
import {lilyPalettes,cornflowerBlues,withCornflowerBlue} from './lily-motifs.js';
import {referenceStudy} from './reference-study.js';
import {Bookshelf} from './bookshelf.js';
import {captureStudy,restoreStudy,imagePreviews} from './saved-study.js';
import {QuickGenerator} from './quick-generator.js';
import {nextRandomSeed} from './variation.js';
import {createGenerationEngine,applyGenerationProgress,applyGenerationStudy} from './generation-task.js';
const $=id=>document.getElementById(id);
const studyPatterns=Object.keys(ARRANGEMENTS);
const cornflowerVersions=['V2','V2b','V5','V6'];
const goldStudies=[['cherry','iris','rose'],['flame','lily','leaf'],['pink','rose','mauve'],['jade','wheatfield','rose']];
const galleryGroups=['nouveau','photos','wild','paper'];
const galleryGroup=pattern=>pattern.startsWith('wild-')?'wild':pattern.startsWith('photo-')||pattern.startsWith('botanical-')?'photos':paintedPatterns.includes(pattern)?'nouveau':'paper';
const paperPresets={layered:{kind:'arch',aspect:.65},flowers:{kind:'arch',aspect:.65},willow:{kind:'rectangle',aspect:.85},vase:{kind:'rectangle',aspect:.8},spirals:{kind:'arch',aspect:.85}};
let scene;
try {const {StudyScene}=await import('./scene.js');scene=new StudyScene($('viewport'),pick);}
catch(error){$('error').hidden=false;$('error').textContent=`The 3D view could not start. Use a browser with WebGL 2 and serve this folder over HTTP. ${error.message}`;throw error;}
let engine=GrowthEngine.fromStudy(referenceStudy),running=false,building=false,placing=false,selected=null,lastPhase=null,growthFrame=null,orbiting=false;
const options={debug:false,proxies:false,heatmap:false,gradient:false,contours:false,tree:false,surfaceGrid:false};
const presentation={mode:'flat',depth:1,surface:'plane',repeats:3,motifDetail:2,palette:null,background:null,inks:null};
const fieldSpecies=['poppies','cornflowers','wheat'];
const fieldValues=[...fieldSpecies,'foliage','curve','wind'];
function fieldOptions(){
  const settings={branching:$('field-branching').value,crossings:$('field-crossings').checked,bare:$('field-bare').checked};
  for(const id of fieldValues)settings[id]=Number($('field-'+id).value);
  for(const id of fieldSpecies)settings[id+'ByArea']=$('field-'+id+'-basis').value==='area';
  return settings;
}
function setFieldOptions(settings,seed){
  $('field-seed').value=String(seed);
  $('field-branching').value=settings.branching||'botanical';
  $('field-crossings').checked=settings.crossings;
  $('field-bare').checked=!!settings.bare;
  for(const id of fieldValues)$('field-'+id).value=String(settings[id]);
  for(const id of ['curve','wind'])$('field-'+id+'-value').textContent=settings[id]+'%';
  for(const id of fieldSpecies)$('field-'+id+'-basis').value=settings[id+'ByArea']?'area':'fixed';
}
function updateFieldControls(){
  const field=engine.fieldSettings;
  $('field-controls').hidden=!field;
  $('family-controls').hidden=!!field;
  $('filigree-controls').hidden=!!field;
  if(!field)return;
  for(const id of ['wheat','wheat-basis','foliage'])$('field-'+id).disabled=field.bare;
  const pink=!!presentation.palette?.pinkCornflower;
  $('field-poppy-label').textContent=pink?'Pink blooms':'Poppies';
  $('field-area-hint').hidden=!fieldSpecies.some(id=>field[id+'ByArea']);
  const counts=fieldSpecies.map(id=>engine.stageCounts[id]||0);
  const names=[pink?'pink':'poppies','cornflowers','wheat ears'];
  const totals=fieldSpecies.map((id,i)=>counts[i]+'/'+engine.stageBudgets[id]+' '+names[i]);
  const short=engine.done&&fieldSpecies.some((id,i)=>counts[i]<engine.stageBudgets[id]);
  $('field-totals').textContent=totals.join(' · ')+(short?' · Some stems could not fit.':'');
}
const generator=new QuickGenerator();
const explanations={
  measure:'Measure: the CPU computes approximate distance to the boundary and occupied cells. The GPU colors this field; arrows point toward increasing clearance.',
  choose:'Choose: rank empty-space samples, or select the next planned stem or blossom. Orange marks the current target.',
  propose:'Propose: apply the active rule. Planned frameworks allow intentional crossings; adaptive leaves and scrolls are checked against occupied space.',
  commit:'Commit: add the accepted elements and their proxies. The field shows the pre-commit snapshot until the next Measure phase.',
  reject:'Reject: no tested placement fits. Exclude this target and try the next candidate.',
  stage:'Change stage: clear exclusions and enable the next rule family. Previous geometry remains in place.',
  done:'Finished: all stages exhausted their targets or event budgets. This is a heuristic stopping condition, not proof of optimal filling.'
};
function updateRunControls(){
  const busy=running||building,generating=generator.active;
  $('randomize').textContent=generating?'Cancel generation':'↻ New random growth';$('randomize').setAttribute('aria-busy',String(generating));$('viewport').setAttribute('aria-busy',String(generating));
  $('play').textContent=busy?'Pause':'Grow';$('play').disabled=engine.done||generating;
  $('step').disabled=engine.done||generating;$('phase-step').disabled=engine.done||generating;
  $('complete').textContent=building?'Building… click to pause':'Build complete study';$('complete').disabled=engine.done||generating;
  $('next-stage').disabled=generating||engine.stageIndex+1>=ARRANGEMENTS[engine.pattern].stages.length;
}
function render(message){
  const paint=presentation.palette;
  if(paint?.pattern&&paint.pattern!==engine.pattern){
    presentation.palette=paint.wash?paintPalette(engine.pattern,paint.wash,paint.flower,paint.lightAngle,paint.sheen):null;
    if(paint.wash&&!presentation.palette)presentation.inks={flower:paint.flower,...presentation.inks};
  }
  scene.update(engine,options,selected,presentation);$('count').textContent=String(engine.events.length).padStart(3,'0');updateRunControls();
  $('legend').hidden=!options.debug;$('heat-key').hidden=!options.heatmap;
  const definition=ARRANGEMENTS[engine.pattern];
  updateFieldControls();
  $('variety').disabled=!definition.preset||!!engine.fieldSettings;
  $('filigree-style').disabled=!definition.preset||definition.filigree===false;$('filigree-description').hidden=!definition.preset||definition.filigree===false;
  $('filigree-description').textContent={even:'Matching curls, steadier spacing and evenly spread tiny accents.',flowing:'Curls follow the stems; tiny accents repeat in sprigs.',free:'Curls and tiny accents grow into open pockets of space.'}[engine.filigreeStyle];
  const tiers={large:0,medium:0,small:0};for(const event of engine.events)for(const motif of event.decorations)if(motif.scaleTier)tiers[motif.scaleTier]++;
  $('scale-hierarchy').hidden=!definition.preset||!!engine.fieldSettings;$('scale-hierarchy').textContent=`Three scales: ${tiers.large} focal forms · ${tiers.medium} companions · ${tiers.small} tiny details.`;
  $('canvas-dimensions').textContent=`${Math.round(engine.panel.width)} × ${Math.round(engine.panel.height)} units`;
  const version=presentation.palette?.cornflower;
  const sweep=engine.fieldSettings?.branching==='sweep';
  const harvest=sweep&&engine.fieldSettings.wheat>=ARRANGEMENTS.wheatfield.harvest.fieldSettings.wheat;
  for(const [id,active] of [['meadow-sweep',sweep&&!harvest],['meadow-pine',harvest]]){
    $(id).classList.toggle('active',active);
    $(id).setAttribute('aria-pressed',String(active));
  }
  for(const pattern of studyPatterns){const card=$('study-'+pattern),active=engine.pattern===pattern&&!version&&!sweep;card.classList.toggle('active',active);card.setAttribute('aria-pressed',String(active));}
  for(const id of cornflowerVersions){const card=$('cornflowers-'+id);card.classList.toggle('active',version===id);card.setAttribute('aria-pressed',String(version===id));}
  updatePaletteControls();
  const florets={V2:'Ten fringed',V2b:'Nine slender',V5:'Six five-tipped',V6:'Six three-tipped'};
  $('arrangement-description').textContent=$('background-mode').value==='gold'?'Change the light angle or drag in Orbit to see the gold leaf catch the light. The SVG keeps a fixed reflection.':
    presentation.palette?.pinkCornflower?'Pink cornflowers replace the poppies on their own stems.':
    sweep?'The stems follow a shared curve. A large poppy leads the eye through clusters of blue and gold.':
    engine.fieldSettings?.branching==='free'?'Cornflowers can branch farther down the stem and reach into distant gaps.':
    version?`Cornflower ${version} · ${florets[version]} blue trumpets surround a violet center.`:definition.description;
  $('pattern-reference').textContent=definition.reference;
  $('arrangement-stage').textContent=`${engine.stageIndex+1}/${definition.stages.length} · ${engine.stage} · ${engine.stageCounts[engine.stage]||0} events`;
  if(message)$('status').textContent=message;
  if(lastPhase)$('explanation').textContent=explanations[lastPhase]||explanations.propose;
  document.querySelectorAll('[data-phase]').forEach(e=>e.classList.toggle('current',e.dataset.phase===lastPhase));
  const e=selected!==null?engine.events[selected]:engine.proposal;
  const stats=`${engine.candidates.length} candidate samples · ${engine.excluded.length} excluded · ${engine.nx} × ${engine.ny} field`;
  $('metrics').textContent=e?`Event ${e.id+1} · ${e.rule} · parent ${e.parent<0?'seed / planned point':e.parent+1} · ${e.decorations.length} motifs. ${stats}`:stats;
  if(options.tree)$('metrics').textContent+=` · ${scene.treeStats.leaves.length} adaptive leaves (diagnostic)`;
}
function stop(){running=false;building=false;generator.cancel();if(growthFrame!==null)cancelAnimationFrame(growthFrame);growthFrame=null;updateRunControls();}
function scheduleGrowth(){if((running||building)&&growthFrame===null)growthFrame=requestAnimationFrame(tick);}
function cancelPlacement(){placing=false;$('seed').textContent='+ Place a seed';$('viewport').classList.remove('placing');}
function pick(p,eventId){
  if(placing){
    if(engine.addSeed(p)){cancelPlacement();engine.measure();lastPhase=null;selected=null;render('Seed added. Continue growth from this new starting point.');}
    else $('status').textContent='Choose a point inside the boundary, away from other seeds.';
    return;
  }
  selected=eventId??null;render(selected!==null?`Inspecting growth event ${selected+1}.`:'Selection cleared.');
}
function layoutSettings(){
  const pattern=$('arrangement').value,field=pattern==='wheatfield';
  return {kind:$('region').value,aspect:Number($('aspect').value)/100,canvasSize:Number($('canvas-size').value)/100,
    maxRadius:Number($('scale').value),detail:Number($('density').value),variety:Number($('variety').value),
    filigreeStyle:$('filigree-style').value,randomSeed:field?Number($('field-seed').value):engine.randomSeed,
    ...(field?{fieldSettings:fieldOptions()}:{}),pattern,cell:engine.baseCell};
}
function reset(rebuild=false){
  stop();selected=null;lastPhase=null;cancelPlacement();
  if(rebuild){
    const settings=layoutSettings();
    const keepPins=engine.fieldSettings&&settings.fieldSettings&&settings.kind===engine.panel.kind&&
      settings.canvasSize===engine.canvasSize&&Math.abs(settings.aspect*100*settings.canvasSize-engine.panel.width)<1e-6;
    engine=keepPins?createGenerationEngine(settings,engine.seeds):new GrowthEngine(settings);
  }
  else engine.reset();
  engine.measure();$('explanation').textContent='Grow an event, build a complete study, or advance one phase to inspect the rules.';
  render(`Ready: ${ARRANGEMENTS[engine.pattern].name}.`);
}
function changeLayout(rebuild){const resume=engine.done||running||building||generator.active;reset(rebuild);if(resume){building=true;render('Rebuilding with the new canvas and growth settings…');scheduleGrowth();}}
setFieldOptions(ARRANGEMENTS.wheatfield.fieldDefaults,ARRANGEMENTS.wheatfield.preset.randomSeed);
for(const id of ['curve','wind'])$('field-'+id).oninput=()=>$('field-'+id+'-value').textContent=$('field-'+id).value+'%';
for(const id of ['seed','branching',...fieldValues,'crossings','bare',...fieldSpecies.map(s=>s+'-basis')]){
  const control=$('field-'+id);
  control.onchange=()=>{
    if(control.type==='number')control.value=String(Math.max(0,Math.min(Number(control.max),Math.round(Number(control.value)))));
    changeLayout(true);
  };
}
$('randomize').onclick=()=>{
  if(generator.active){stop();render('Growth paused here. Use Grow to continue, or start a new random growth.');return;}
  stop();cancelPlacement();
  const settings={...layoutSettings(),randomSeed:nextRandomSeed(engine.randomSeed)},seeds=structuredClone(engine.seeds);
  if(settings.fieldSettings)$('field-seed').value=String(settings.randomSeed);
  engine=createGenerationEngine(settings,seeds);selected=null;lastPhase=null;let lastDraw=-Infinity;
  $('explanation').textContent='New growth starts from an empty canvas. Accepted elements appear as the arrangement progresses through its stages.';
  render('Starting a new growth from the current settings…');
  generator.start({settings,seeds,
    onProgress:progress=>{
      if(progress.reset){engine=createGenerationEngine(settings,seeds);lastDraw=-Infinity;}
      const changed=applyGenerationProgress(engine,progress),message=`Growing ${progress.stageIndex+1}/${progress.stageTotal} · ${progress.stage} · ${progress.events} events${progress.additions?.length?'…':' · finding room…'}`;
      if(changed&&performance.now()-lastDraw>350){
        if(options.heatmap||options.gradient||options.contours||options.tree||options.debug)engine.measure();
        render(message);lastDraw=performance.now();
      }else{$('status').textContent=message;updateRunControls();}
    },
    onComplete:study=>{applyGenerationStudy(engine,study);selected=null;lastPhase='done';render('New image complete. Try another growth or save it to your bookshelf.');},
    onError:error=>render(`Generation could not finish: ${error.message}`)
  });
  updateRunControls();
};
$('play').onclick=()=>{const wasBusy=running||building;stop();running=!wasBusy;cancelPlacement();render(running?'Growing into available space…':'Growth paused.');scheduleGrowth();};
$('complete').onclick=()=>{const wasBuilding=building;stop();building=!wasBuilding;cancelPlacement();render(building?'Building the arrangement through its rule stages…':'Build paused.');scheduleGrowth();};
$('step').onclick=()=>{stop();selected=null;const result=engine.step();lastPhase=result?.phase||'done';render(engine.done?'Growth complete.':`Growth event ${engine.events.length} · ${engine.stage}.`);};
$('phase-step').onclick=()=>{stop();selected=null;options.debug=true;$('debug').checked=true;const result=engine.advance();lastPhase=result.phase;render(`Algorithm phase: ${result.phase} · ${engine.stage}.`);};
$('next-stage').onclick=()=>{stop();selected=null;if(engine.nextStage()){lastPhase='stage';engine.measure();render(`Active arrangement stage: ${engine.stage}.`);}};
$('reset').onclick=()=>reset();$('region').onchange=()=>reset(true);$('arrangement').onchange=()=>reset(true);
$('reference').onclick=()=>{
  stop();cancelPlacement();selected=null;lastPhase=null;engine=GrowthEngine.fromStudy(referenceStudy);
  for(const [id,value] of Object.entries({arrangement:'layered',region:'arch',aspect:'65','canvas-size':'100',scale:'14',density:'2',variety:'4','filigree-style':'even'}))$(id).value=value;
  $('aspect-value').textContent='65%';$('canvas-size-value').textContent='1.00×';$('scale-value').textContent='1.00×';$('density-value').textContent='Full';$('variety-value').textContent='4';
  $('explanation').textContent='A finished composition. Restart from seed to replay the same rules, or inspect a stem and its parent.';
  showGallery('paper');
  render('Finished reference study. Restart from seed to explore its growth.');
};
// A meadow preset temporarily needs a larger panel. Carry the chosen
// colors across galleries without also quadrupling the next study's area.
let canvasBeforeField;
function growStudy(pattern){
  const preset=ARRANGEMENTS[pattern].preset||paperPresets[pattern];
  if(pattern==='wheatfield'&&!engine.fieldSettings)canvasBeforeField=$('canvas-size').value;
  if(pattern!=='wheatfield'&&engine.fieldSettings&&canvasBeforeField&&Number($('canvas-size').value)===ARRANGEMENTS.wheatfield.preset.canvasSize*100){
    $('canvas-size').value=canvasBeforeField;
    $('canvas-size').oninput();
  }
  if(pattern!=='wheatfield')canvasBeforeField=null;
  if(preset.canvasSize){
    $('canvas-size').value=String(preset.canvasSize*100);
    $('canvas-size').oninput();
  }
  for(const [id,value] of Object.entries({arrangement:pattern,region:preset.kind,aspect:String(Math.round(preset.aspect*100))}))$(id).value=value;
  $('aspect-value').textContent=Math.round(preset.aspect*100)+'%';
  showGallery(galleryGroup(pattern));
  reset(true);$('complete').onclick();
}
for(const pattern of studyPatterns)$('study-'+pattern).onclick=()=>{
  if(presentation.palette?.cornflower||(pattern==='wheatfield'&&!presentation.palette?.wash))presentation.palette=null;
  if(pattern==='wheatfield')setFieldOptions(ARRANGEMENTS.wheatfield.fieldDefaults,ARRANGEMENTS.wheatfield.preset.randomSeed);
  growStudy(pattern);
};
for(const [flower,pattern,wash] of goldStudies){
  $('gold-'+flower).onclick=()=>{
    if(pattern==='wheatfield'){
      const {fieldSettings,randomSeed}=ARRANGEMENTS.wheatfield.meadow;
      setFieldOptions(fieldSettings,randomSeed);
    }else{
      $('canvas-size').value='100';$('canvas-size').oninput();
    }
    presentation.inks=null;
    presentation.palette=paintPalette(pattern,wash,flower);
    const {colors,lightAngle,sheen}=presentation.palette;
    presentation.background={mode:'gold',wash,color:colors.background,shade:colors.shade,lightAngle,sheen};
    growStudy(pattern);
  };
}
for(const [id,preset] of [['meadow-sweep','meadow'],['meadow-pine','harvest']]){
  $(id).onclick=()=>{
    const {fieldSettings,randomSeed,ground}=ARRANGEMENTS.wheatfield[preset];
    setFieldOptions(fieldSettings,randomSeed);
    presentation.background=null;presentation.inks=null;
    presentation.palette=ARRANGEMENTS.wheatfield.fieldPalette(ground);
    growStudy('wheatfield');
  };
}
for(const version of cornflowerVersions)$('cornflowers-'+version).onclick=()=>{
  const current=presentation.palette;
  const pair=lilyPalettes.find(p=>p.id===(current?.blueFlower?current.id:'E'));
  presentation.palette=withCornflowerBlue(pair,version==='V2b'?'pale':'field',version);
  if(engine.pattern!=='lily'||!engine.events.length)growStudy('lily');
  else render(`Cornflower ${version} on the current stems.`);
};
function showGallery(group){for(const id of galleryGroups){$('gallery-'+id).hidden=id!==group;$('gallery-tab-'+id).classList.toggle('active',id===group);$('gallery-tab-'+id).setAttribute('aria-pressed',String(id===group));}}
for(const id of galleryGroups)$('gallery-tab-'+id).onclick=()=>showGallery(id);
const fieldChoices=[null,...ARRANGEMENTS.wheatfield.palettes];
const fieldButton=palette=>$('field-'+(palette?.pinkCornflower||'poppy'));
for(const palette of fieldChoices)fieldButton(palette).onclick=()=>{
  presentation.palette=ARRANGEMENTS.wheatfield.fieldPalette(presentation.palette?.ground,palette);
  render(palette?palette.name+' on the current stems.':'Scarlet poppies restored.');
};
for(const [ground,color] of Object.entries(ARRANGEMENTS.wheatfield.grounds)){
  const button=$('ground-'+ground);
  button.setAttribute('style','--ground:'+color);
  button.title=ground+' · '+color;
  button.onclick=()=>{
    const flowers=fieldChoices.find(p=>p?.pinkCornflower===presentation.palette?.pinkCornflower);
    presentation.background=null;
    presentation.palette=ARRANGEMENTS.wheatfield.fieldPalette(ground,flowers);
    render(ground+' background applied.');
  };
}
for(const palette of lilyPalettes){
  const button=$('lily-pair-'+palette.id),{petal,secondaryPetal,background,edge}=palette.colors;
  button.setAttribute('style',`--lily:${petal};--bell:${secondaryPetal};--ground:${background};--edge:${edge}`);
  button.setAttribute('aria-label',palette.id+' · '+palette.name);
  button.title=palette.name;
  button.onclick=()=>{
    const current=presentation.palette;
    presentation.palette=withCornflowerBlue(palette,current?.blue,current?.cornflower);
    render(palette.name+' applied.');
  };
}
$('cornflower-shape').onchange=()=>{
  const version=$('cornflower-shape').value;
  presentation.palette=withCornflowerBlue(presentation.palette,presentation.palette?.blue,version);
  render(version?'Cornflower '+version+' on the current stems.':'Original flower shapes restored.');
};
for(const [blue,[face,shadow,light]] of Object.entries(cornflowerBlues)){
  const button=$('blue-'+blue);
  button.setAttribute('style',`--face:${face};--shadow:${shadow};--light:${light}`);
  button.title=[shadow,face,light].join(' · ');
  button.onclick=()=>{
    presentation.palette=withCornflowerBlue(presentation.palette,blue);
    render(button.textContent+' cornflower blue applied.');
  };
}
const syncColors=colorControls($,presentation,scene,render);
function updatePaletteControls(){
  const paint=presentation.palette,{ground,leaf,stem,motif,inkName}=syncColors(engine.pattern);
  for(const [flower,pattern,wash] of goldStudies){
    const active=pattern===engine.pattern&&paint?.flower===flower&&ground.mode==='gold'&&ground.wash===wash&&!presentation.inks;
    $('gold-'+flower).setAttribute('aria-pressed',String(active));
  }
  $('field-flower').hidden=engine.pattern!=='wheatfield';
  $('field-ground').hidden=engine.pattern!=='wheatfield';
  if(engine.pattern==='wheatfield')for(const name of Object.keys(ARRANGEMENTS.wheatfield.grounds)){
    const current=presentation.palette;
    $('ground-'+name).setAttribute('aria-pressed',String((current?.ground||'Ivory')===name&&!current?.seed&&!current?.wash&&!presentation.background));
  }
  if(engine.pattern==='wheatfield')for(const palette of fieldChoices){
    fieldButton(palette).setAttribute('aria-pressed',String(palette?.pinkCornflower===presentation.palette?.pinkCornflower&&!presentation.palette?.seed&&!presentation.palette?.wash));
  }
  $('lily-pairs').hidden=engine.pattern!=='lily';
  if(engine.pattern==='lily')for(const {id} of lilyPalettes)$('lily-pair-'+id).setAttribute('aria-pressed',String(!paint?.wash&&paint?.id===id));
  const pair=!paint?.wash&&lilyPalettes.find(p=>p.id===paint?.id);
  $('cornflower-blues').hidden=!pair?.blueFlower;
  $('cornflower-shape').value=presentation.palette?.cornflower||'';
  if(pair?.blueFlower)for(const blue of Object.keys(cornflowerBlues))$('blue-'+blue).setAttribute('aria-pressed',String((presentation.palette.blue||'classic')===blue));
  const style=patternStyle(engine.pattern),swatches=presentation.palette?paletteSwatches(presentation.palette):
    style.secondaryPetal?[style.background,style.leaf,style.petal,style.secondaryPetal,style.accent]:
    [style.background,style.leaf,style.accent||style.stem,style.vein||style.edge,style.frame||style.edge];
  const {inks}=presentation;
  swatches[0]=ground.color;
  if(inks){
    swatches[1]=leaf;swatches[2]=motif;swatches[3]=stem;
  }
  const finish={solid:'Solid',wash:'Paint wash',gold:'Gold leaf'}[ground.mode];
  const label=inks?inkName:paint?.name?.split(' · ')[0]||'Original';
  $('palette-name').textContent=finish?label+' · '+finish:inks?inkName:paint?.name||'Original colors';
  swatches.forEach((color,i)=>{$('palette-chip-'+i).setAttribute('style','background:'+color);$('palette-chip-'+i).setAttribute('title',color);});
}
$('palette-shuffle').onclick=()=>{
  presentation.inks=null;
  presentation.palette=createPalette(nextRandomSeed(presentation.palette?.seed||0),presentation.background);
  render('New coordinated palette. The drawing and growth settings are unchanged.');
};
$('palette-original').onclick=()=>{Object.assign(presentation,{palette:null,background:null,inks:null});render('Original motif colors restored.');};
$('aspect').oninput=()=>{$('aspect-value').textContent=$('aspect').value+'%';};$('aspect').onchange=()=>reset(true);
$('canvas-size').oninput=()=>{$('canvas-size-value').textContent=(Number($('canvas-size').value)/100).toFixed(2)+'×';};
$('canvas-size').onchange=()=>changeLayout(true);
$('variety').oninput=()=>{$('variety-value').textContent=$('variety').value;};
$('variety').onchange=()=>{engine.variety=Number($('variety').value);changeLayout(false);};
$('filigree-style').onchange=()=>{engine.filigreeStyle=$('filigree-style').value;changeLayout(false);};
$('motif-detail').onchange=()=>{presentation.motifDetail=Number($('motif-detail').value);render('Updated the motif engraving; growth is unchanged.');};
for(const id of ['scale','density']){
  $(id).oninput=()=>{$(id+'-value').textContent=id==='scale'?(Number($(id).value)/14).toFixed(2)+'×':['Airy','Full','Lush'][$(id).value-1];};
  $(id).onchange=()=>{engine.maxRadius=Number($('scale').value);engine.detail=Number($('density').value);changeLayout(false);};
}
$('seed').onclick=()=>{stop();placing=!placing;$('seed').textContent=placing?'Cancel seed placement':'+ Place a seed';$('viewport').classList.toggle('placing',placing);$('status').textContent=placing?'Click inside the boundary to add a seed.':'Seed placement cancelled.';};
for(const id of Object.keys(options))$(id).onchange=()=>{options[id]=$(id).checked;render();};
function setView(orbit){
  orbiting=orbit;
  scene.view(orbit,presentation.surface);updateViewLabels();
}
function updateViewLabels(){
  const active=presentation.mode==='flat'?(orbiting?'orbit':'flat'):presentation.mode;
  for(const id of ['flat','orbit','relief','floating']){$(id).classList.toggle('active',id===active);$(id).setAttribute('aria-pressed',String(id===active));}
  $('relief-controls').hidden=presentation.mode==='flat';$('relief-depth').disabled=presentation.mode==='flat';
  $('view-hint').textContent=presentation.surface!=='plane'?(orbiting?'Drag to orbit · scroll to zoom · click a motif to inspect its growth.':'Front view of the mapped surface · scroll to zoom · right-drag to pan.'):orbiting?'Drag to orbit · scroll to zoom · right-drag to pan. Growth remains planar.':'A planar experiment in a three-dimensional scene.';
}
function setViewMode(mode){presentation.mode=mode==='flat'||mode==='orbit'?'flat':mode;$('depth-mode').value=presentation.mode;setView(mode!=='flat');render(presentation.mode==='flat'?'Drawing view updated.':'Raised view: unchanged layout, shaped surfaces and soft shadows.');}
for(const id of ['flat','orbit','relief','floating'])$(id).onclick=()=>setViewMode(id);
$('fit-canvas').onclick=()=>setView(orbiting);
$('surface').onchange=()=>{
  presentation.surface=$('surface').value;const curved=presentation.surface!=='plane';updateSurfaceControls();
  setView(curved||presentation.mode!=='flat');render(curved?'Wrapped surface: the layout is unchanged. Orbit to explore.':'Flat panel restored.');
};
function updateSurfaceControls(){
  const curved=presentation.surface!=='plane';
  $('surface-repeats').disabled=!curved;$('surfaceGrid').disabled=!curved;
  $('surface-description').textContent=presentation.surface==='mobius'?'The strip flips orientation at its join. Ornament appears on both faces. Growth stays in the flat layout.':curved?'The same study repeats around the vase. Panel edges remain separate; growth stays in the flat layout.':'Choose a surface to wrap the current study in three dimensions.';
  $('seed-hint').textContent=curved?'Click a surface to add a seed to the repeated study.':'Place a seed anywhere inside the boundary.';
}
$('surface-repeats').oninput=()=>{$('surface-repeats-value').textContent=$('surface-repeats').value;};
$('surface-repeats').onchange=()=>{presentation.repeats=Number($('surface-repeats').value);render('Updated the number of copies around the surface.');};
$('depth-mode').onchange=()=>{
  setViewMode($('depth-mode').value);
};
$('relief-depth').oninput=()=>{presentation.depth=Number($('relief-depth').value)/100;$('relief-depth-value').textContent=presentation.depth.toFixed(2)+'×';if(presentation.surface==='plane')render();};
$('relief-depth').onchange=()=>{if(presentation.surface!=='plane')render('Updated the relief along the surface.');};
function download(data,type,extension){
  const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a'),p=presentation.palette;
  const name=p?.cornflower?`cornflower-${p.cornflower}-${p.id}-${p.blue}`:
    engine.fieldSettings?`wheatfield-${engine.fieldSettings.branching}-${engine.randomSeed}`+(engine.fieldSettings.bare?'-stems':'-wheat-'+engine.fieldSettings.wheat)+(p?.ground?'-'+p.ground.toLowerCase():'')+(p?.pinkCornflower?'-pink-'+p.pinkCornflower:''):engine.pattern;
  const {background:bg,inks}=presentation;
  const tint=inks?.petal?.slice(1)||inks?.flower||p?.flower;
  const finish=bg?.mode==='gold'?`-gold-${bg.wash||bg.color.slice(1)}-${bg.lightAngle}deg-${bg.sheen}pct`:bg?`-${bg.mode}-${bg.color.slice(1)}`:'';
  a.href=url;a.download=`floral-${name}${tint?'-'+tint:''}${finish}.${extension}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('export').onclick=()=>{download(JSON.stringify({...engine.serialize(),presentation:{...presentation}},null,2),'application/json','json');$('status').textContent='Study exported with rule stages, motifs, parent relationships, and relief settings.';};
$('export-svg').onclick=()=>{download(studySVG(engine,presentation),'image/svg+xml','svg');$('status').textContent='Flat layout exported with the current colors, silhouettes and engraving.';};
function syncSavedControls(){
  if(engine.fieldSettings)setFieldOptions(engine.fieldSettings,engine.randomSeed);
  const values={arrangement:engine.pattern,region:engine.panel.kind,aspect:Math.round(engine.panel.width/engine.canvasSize),'canvas-size':engine.canvasSize*100,
    scale:engine.maxRadius,density:engine.detail,variety:engine.variety,'filigree-style':engine.filigreeStyle,'motif-detail':presentation.motifDetail,'depth-mode':presentation.mode,
    'relief-depth':presentation.depth*100,surface:presentation.surface,'surface-repeats':presentation.repeats};
  for(const [id,value] of Object.entries(values))$(id).value=String(value);
  $('aspect-value').textContent=values.aspect+'%';$('canvas-size-value').textContent=engine.canvasSize.toFixed(2)+'×';
  $('scale-value').textContent=(engine.maxRadius/14).toFixed(2)+'×';$('density-value').textContent=['Airy','Full','Lush'][engine.detail-1];$('variety-value').textContent=String(engine.variety);
  $('relief-depth-value').textContent=presentation.depth.toFixed(2)+'×';$('surface-repeats-value').textContent=String(presentation.repeats);$('relief-depth').disabled=presentation.mode==='flat';
  for(const [id,value] of Object.entries(options))$(id).checked=value;
  updateSurfaceControls();updateViewLabels();showGallery(galleryGroup(engine.pattern));
}
const bookshelf=new Bookshelf({
  capture:async()=>{
    const snapshot=captureStudy(engine,{presentation,options,view:scene.captureView(),orbiting,selected,lastPhase});let pictures;
    try{pictures=await imagePreviews(scene.captureCanvas());}
    catch{const drawing=new Blob([studySVG(GrowthEngine.fromStudy(snapshot.study),snapshot.presentation)],{type:'image/svg+xml'});pictures={preview:drawing,thumbnail:drawing,previewKind:'drawing'};}
    return {snapshot,...pictures};
  },
  open:snapshot=>{
    canvasBeforeField=null;
    const saved=restoreStudy(snapshot);stop();cancelPlacement();engine=saved.engine;selected=saved.selected;lastPhase=saved.lastPhase;orbiting=saved.orbiting;
    Object.assign(presentation,{palette:null,background:null,inks:null},saved.presentation);Object.assign(options,saved.options);syncSavedControls();
    $('explanation').textContent=lastPhase?explanations[lastPhase]:'A saved combination. Continue growing or change the settings to explore a new version.';
    render(engine.done?'Saved combination restored. Change its settings to explore a new version.':'Saved combination restored and paused. Continue growing whenever you like.');
    if(saved.view)scene.restoreView(saved.view);else scene.view(orbiting,presentation.surface);
  }
});
let lastTick=0;
function tick(now){
  growthFrame=null;
  if((running&&now-lastTick>160)||building){
    lastTick=now;selected=null;const start=performance.now();let result;
    do {result=engine.advance();}while(!engine.done&&performance.now()-start<(building?28:12)&&(building||result.phase!=='commit'));
    lastPhase=result.phase;if(engine.done)stop();render(engine.done?'Study complete. Inspect its stages and remaining space.':`Growing ${engine.stage} · ${engine.events.length} events`);
  }
  scheduleGrowth();
}
$('explanation').textContent='A finished composition. Restart from seed to replay the same rules, or inspect a stem and its parent.';
render('Finished reference study. Restart from seed to explore its growth.');
showGallery(galleryGroup(engine.pattern));updateViewLabels();updateSurfaceControls();
bookshelf.init();
const openingInk=new URLSearchParams(window.location?.search).get('gold');
if(goldStudies.some(([id])=>id===openingInk))$('gold-'+openingInk).onclick();
window.floral={get state(){return {pattern:engine.pattern,stage:engine.stage,events:engine.events.length,phase:engine.phase,done:engine.done,canvasSize:engine.canvasSize,width:engine.panel.width,height:engine.panel.height,variety:engine.variety,filigreeStyle:engine.filigreeStyle,randomSeed:engine.randomSeed,generating:generator.active,options:{...options},presentation:{...presentation},seeds:engine.seeds.length};}};
