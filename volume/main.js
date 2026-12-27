import {VolumeViewer} from './viewer.js';
import {THEMES} from './themes.js';
const $=id=>document.getElementById(id),tiers=['large','medium','fine'],families=['rosette','daisy','bells','fern','spray'];let viewer,study,worker=null,token=0;
const flags={envelope:true,framework:false,structure:false,slice:false,height:0};
try{viewer=new VolumeViewer($('viewport'));}catch(error){$('error').hidden=false;$('error').textContent=`The 3D view could not start: ${error.message}`;throw error;}
function busy(value){$('generate').disabled=value;$('randomize').disabled=value;$('cancel').hidden=!value;$('growth-progress').hidden=!value;$('export').disabled=value||!study;$('viewport').setAttribute('aria-busy',String(value));}
function stop(){token++;worker?.terminate();worker=null;busy(false);}
function readSettings(){return {seed:Number($('seed').value)>>>0,theme:$('theme').value,shape:$('shape').value,style:$('style').value,orientation:$('orientation').value,space:$('space').value,opening:Number($('opening').value),size:Number($('size').value),fill:Number($('fill').value),tiers:Object.fromEntries(tiers.map(tier=>[tier,Object.fromEntries(['amount','detail','variation'].map(key=>[key,Number($(`${tier}-${key}`).value)]))])),families:Object.fromEntries(families.map(family=>[family,$(`family-${family}`).checked]))};}
function applyTheme(){
  if(!Object.hasOwn(THEMES,$('theme').value))$('theme').value='hydrangea';const theme=THEMES[$('theme').value];$('theme-note').textContent=theme.description;
  if($('theme').value!=='manual'){
    $('style').value='nouveau';$('orientation').value='radial';$('palette').value=theme.palette;$('fill').value='26';$('fill-value').textContent='26%';$('space').value='central';$('opening').value='22';$('opening-value').textContent='22%';$('opening').disabled=false;
    for(const [i,tier] of tiers.entries())for(const key of ['amount','detail','variation']){const value=({amount:[100,75,45],detail:[2,1,1],variation:[25,35,45]})[key][i];$(`${tier}-${key}`).value=String(value);if(key!=='detail')$(`${tier}-${key}-value`).textContent=value+'%';}
    for(const family of families)$(`family-${family}`).checked=theme.families.includes(family);
  }
  const names={rosette:'Rosettes',daisy:'Daisy / iris sprays',bells:'Bell sprays',fern:'Fern fronds',spray:'Leaf sprays'};for(const family of families){const label=$(`family-${family}`).parentElement;if(label?.lastChild?.nodeType===3)label.lastChild.textContent=theme.labels?.[family]||names[family];}
}
function generate(randomize=false){
  stop();if(randomize)$('seed').value=String(Math.floor(Math.random()*4294967295));
  const settings=readSettings(),request=++token;busy(true);$('growth-progress').value=0;$('status').textContent='Growing the spanning framework around the open spaces…';
  const failed=message=>{if(request!==token)return;stop();$('status').textContent=message;};
  try{
    worker=new Worker(new URL('./generation-worker.js',import.meta.url),{type:'module'});worker.onerror=event=>failed(`Generation failed: ${event.message}`);
    worker.onmessage=({data})=>{
      if(request!==token)return;if(data.type==='error'){failed(data.message);return;}const partial=data.type==='stage';if(!partial){worker.terminate();worker=null;}
      try{
        const next=data.study;viewer.setStudy(next,$('palette').value,!viewer.study,data.meshes);study=next;
        for(const tier of tiers)$(`${tier}-count`).textContent=study.stats.tiers[tier].accepted;
        $('coverage').textContent=`${(study.stats.proxyCoverage*100).toFixed(1)}% / ${(study.stats.targetCoverage*100).toFixed(1)}% target`;
        const capped=tiers.filter(t=>study.stats.tiers[t].stop.includes('limit'));
        $('coverage-notes').textContent=`Ornament bounds / estimated usable space. Stems and reserved columns are excluded.${capped.length?` ${capped.join(', ')} reached a work limit.`:''}`;
        $('growth-progress').value=data.progress??1;
        $('status').textContent=partial?`${data.stage==='framework'?'Spanning stems are ready. Adding large attached forms':data.stage==='large'?'Large forms are attached. Growing secondary branches':'Secondary growth is ready. Adding fine branches and foliage'}…`:study.ornaments.length?`${study.stats.frameworkBranches} spanning stems · ${study.ornaments.length} attached forms · ${study.leaves.length} leaves.`:'The volume is empty. Increase fill and tier amounts, and enable a motif family.';
        $('metrics').textContent=`${study.stats.hashCells} occupied cells · ${study.stats.attempts} candidate groups · seed ${study.settings.seed}`;
      }catch(error){$('status').textContent=`The arrangement could not be displayed: ${error.message}`;}finally{if(!partial)busy(false);}
    };
    worker.postMessage({...settings,palette:$('palette').value});
  }catch(error){failed(`Generation could not start: ${error.message}`);}
}
$('generate').onclick=()=>generate();$('randomize').onclick=()=>generate(true);$('cancel').onclick=()=>{stop();$('status').textContent=study?'Generation canceled. The current growth stage remains visible.':'Generation canceled. Press Generate to begin.';};$('fit').onclick=()=>viewer.fit();
for(const id of ['size','fill','opening',...tiers.flatMap(t=>[`${t}-amount`,`${t}-variation`])])$(id).oninput=()=>{$(`${id}-value`).textContent=$(id).value+(id==='size'?'':'%');};
$('space').onchange=()=>{$('opening').disabled=$('space').value==='none';};
$('palette').onchange=()=>{if(study)viewer.setStudy(study,$('palette').value);};
$('theme').onchange=()=>{applyTheme();generate();};
for(const id of ['envelope','framework','structure','slice'])$(id).onchange=()=>{flags[id]=$(id).checked;$('slice-height').disabled=!flags.slice;viewer.updateDiagnostics(flags);};
$('slice-height').oninput=()=>{$('slice-value').textContent=$('slice-height').value+'%';};$('slice-height').onchange=()=>{flags.height=Number($('slice-height').value);viewer.updateDiagnostics(flags);};
$('export').onclick=()=>{if(!study)return;const blob=new Blob([JSON.stringify({...study,presentation:{palette:$('palette').value,camera:viewer.cameraState()}},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`floral-volume-${study.settings.seed}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',event=>{const wasGenerating=!!worker;stop();if(wasGenerating)$('status').textContent='Generation stopped. Press Generate to continue.';if(!event.persisted)viewer.dispose();});
window.addEventListener('pageshow',event=>{if(event.persisted){viewer.resize();viewer.loop.invalidate();}});
window.floralVolume={get state(){return {generating:!!worker,stage:study?.stage,seed:study?.settings.seed,ornaments:study?.ornaments.length,branches:study?.branches.length,flowers:study?.flowers.length,leaves:study?.leaves.length,settings:study?.settings,stats:study?.stats};}};
applyTheme();generate();
