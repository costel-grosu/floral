import {appearance,paletteColor} from './palette.js';
import {paintGrounds,petalInks} from './paint-palettes.js';
import {patternStyle} from './motifs.js';

// Each chip supplies two endpoints for a wash and a single solid ink.
const tints={
  ivory:['#f6edd2','#d4b37f'],rose:['#deaeb9','#bc91a8'],lilac:['#d4c6ea','#9677ae'],
  sky:['#baddec','#779fbf'],sage:['#c1d5bc','#78a598'],spruce:['#184637','#0d2f2c'],ink:['#21283e','#101427']
};

export function colorControls($,presentation,scene,render){
  let ground;
  const setBackground=choice=>{
    presentation.background=choice;
    render('Background updated. The drawing is unchanged.');
  };
  const setInk=changes=>{
    presentation.inks={...presentation.inks,...changes};
    render('Motif colors updated.');
  };
  const gold=({wash,background,shade})=>({
    mode:'gold',wash,color:background,shade,
    lightAngle:ground.lightAngle??0,sheen:ground.sheen??24
  });
  const tint=(color,shade)=>{
    const mode=ground.mode==='auto'?'solid':ground.mode;
    setBackground({...ground,mode,color,shade,wash:null});
  };
  $('background-mode').onchange=()=>{
    const mode=$('background-mode').value;
    if(mode==='auto')return setBackground(presentation.palette?.wash?{mode,color:presentation.palette.colors.background}:null);
    if(mode==='gold'&&ground.mode==='auto')return setBackground(gold(paintGrounds[0]));
    const shade=ground.shade||Object.values(tints).find(([top])=>top===ground.color)?.[1]||'#bc91a8';
    setBackground({...ground,mode,shade,sheen:ground.sheen??24,lightAngle:ground.lightAngle??0});
  };
  for(const [id,[color,shade]] of Object.entries(tints)){
    const chip=$('tint-'+id);
    chip.setAttribute('style','background:'+color);
    chip.onclick=()=>tint(color,shade);
  }
  $('background-color').oninput=()=>tint($('background-color').value,ground.shade);
  $('background-shade').oninput=()=>tint(ground.color,$('background-shade').value);
  for(const def of paintGrounds){
    const button=$('wash-'+def.wash);
    button.setAttribute('style',`--pink:${def.background};--foil:${def.wash==='leaf'?48:def.wash==='rose'?20:5}%`);
    button.onclick=()=>setBackground(gold(def));
  }
  $('gold-light').oninput=$('gold-sheen').oninput=()=>{
    const lightAngle=Number($('gold-light').value),sheen=Number($('gold-sheen').value);
    ground=presentation.background={...ground,lightAngle,sheen};
    $('gold-angle').textContent=lightAngle+'°';
    $('sheen-value').textContent=sheen+'%';
    scene.setGoldLight(lightAngle,sheen);
  };
  for(const {id,name,colors} of petalInks){
    const button=$('ink-'+id);
    button.title=name;
    button.setAttribute('style',`--light:${colors.light};--face:${colors.petal};--shadow:${colors.shadow}`);
    button.onclick=()=>setInk({flower:id,petal:null});
  }
  $('motif-color').oninput=()=>setInk({flower:null,petal:$('motif-color').value});
  for(const key of ['leaf','stem'])$(key+'-color').oninput=()=>setInk({[key]:$(key+'-color').value});
  $('reset-inks').onclick=()=>{
    presentation.inks=null;
    render('Motif edits cleared. The background stays in place.');
  };

  return pattern=>{
    const style=patternStyle(pattern),look=appearance(pattern,style,presentation);
    ground=look.ground;
    const {mode,color,shade,wash,sheen,lightAngle}=ground;
    $('background-mode').value=mode;
    $('background-color').value=color;
    $('background-shade').hidden=mode!=='wash'&&mode!=='gold';
    $('background-shade').value=shade||color;
    for(const [id,[top]] of Object.entries(tints))$('tint-'+id).setAttribute('aria-pressed',String(color===top));
    $('gold-settings').hidden=mode!=='gold';
    if(mode==='gold'){
      for(const def of paintGrounds)$('wash-'+def.wash).setAttribute('aria-pressed',String(wash===def.wash));
      $('gold-light').value=String(lightAngle);
      $('gold-angle').textContent=lightAngle+'°';
      $('gold-sheen').value=String(sheen);
      $('sheen-value').textContent=sheen+'%';
    }
    const {palette,inks}=presentation,paints=look.palette?.paints;
    const selected=inks?.petal?null:inks?.flower||palette?.flower;
    const family=petalInks.find(p=>p.id===selected);
    for(const {id} of petalInks)$('ink-'+id).setAttribute('aria-pressed',String(id===selected));
    const stem=paletteColor(style.stem,look.palette,style,'main-stem');
    const leaf=paletteColor(style.leaf,look.palette,style,'main-leaf');
    const motif=paints?.petal||palette?.colors.petal||style.petal||style.accent||leaf;
    $('motif-color').value=motif;
    $('leaf-color').value=leaf;
    $('stem-color').value=stem;
    $('reset-inks').disabled=!inks;
    $('palette-original').disabled=!inks&&!palette&&!presentation.background;
    return {ground,leaf,stem,motif,inkName:family?.name||'Custom inks'};
  };
}
