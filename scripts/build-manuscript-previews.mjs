import {mkdir,writeFile} from 'node:fs/promises';
import {buildManuscript,STYLES,TREATMENTS,PAGE_MOTIFS,marginOverlay,TEXT_SAFE} from '../manuscript/page.js';
import {completeMarginEngine} from '../manuscript/motif-growth.js';
export async function buildManuscriptPreviews(){
  const directory=new URL('../manuscript/previews/',import.meta.url);await mkdir(directory,{recursive:true});const result=[];
  for(const [motif,definition] of Object.entries(PAGE_MOTIFS)){
    const study=buildManuscript({growth:'motif',motif}),name=`motif-${motif}-lapis`;
    await writeFile(new URL(name+'.svg',directory),study.svg);await writeFile(new URL(name+'.json',directory),JSON.stringify({settings:study.settings,layout:study.layout,counts:study.border.counts,engine:study.border.engine},null,2));
    result.push({name,style:definition.name,growth:'2D motif growth',lines:study.layout.bodyLines.length,overflow:study.layout.overflow,counts:study.border.counts,svg:`manuscript/previews/${name}.svg`,png:`manuscript/previews/${name}.png`});
  }
  for(const [name,input] of [
    ['packing-rose-open',{motif:'rose',packingTightness:0,fullness:1,stemCurves:100}],
    ['packing-rose-full',{motif:'rose',packingTightness:100,fullness:1.8,stemCurves:100}],
    ['packing-iris-footprints',{motif:'iris',packingTightness:100,fullness:1.8,stemCurves:100,showFootprints:true}],
    ['color-rose-garnet',{motif:'rose',palette:'garnet',borderBackground:'tint'}],
    ['color-iris-deep',{motif:'iris',borderBackground:'deep'}],
    ['color-hydrangea-night',{motif:'botanical-hydrangea',palette:'night',borderBackground:'deep'}]
  ]){
    const study=buildManuscript({...input,growth:'motif'}),engine=completeMarginEngine(study.settings,TEXT_SAFE);
    const svg=input.showFootprints?study.svg.replace('</svg>',marginOverlay(engine,study.settings)+'</svg>'):study.svg;
    await writeFile(new URL(name+'.svg',directory),svg);await writeFile(new URL(name+'.json',directory),JSON.stringify({settings:study.settings,counts:study.border.counts},null,2));
    result.push({name,growth:'2D motif growth',counts:study.border.counts,svg:`manuscript/previews/${name}.svg`,png:`manuscript/previews/${name}.png`});
  }
  const examples=[['floral','lapis','airy'],['braid','garnet','airy'],['birds','verdigris','airy'],['floral','night','airy'],['floral','lapis','layered'],['floral','lapis','illuminated'],['braid','garnet','illuminated'],['birds','verdigris','layered'],['birds','night','illuminated']];
  for(const [style,palette,treatment] of examples){
    const study=buildManuscript({style,palette,treatment,growth:'ordered',...(treatment==='airy'?{density:65}:{})}),name=`${style}-${palette}${treatment==='airy'?'':'-'+treatment}`;
    await writeFile(new URL(name+'.svg',directory),study.svg);await writeFile(new URL(name+'.json',directory),JSON.stringify({settings:study.settings,layout:study.layout,counts:study.border.counts},null,2));
    result.push({name,style:STYLES[style].name,treatment:TREATMENTS[treatment].name,lines:study.layout.bodyLines.length,overflow:study.layout.overflow,counts:study.border.counts,svg:`manuscript/previews/${name}.svg`,png:`manuscript/previews/${name}.png`});
  }
  for(const settings of [
    {style:'floral',palette:'lapis',treatment:'layered'},
    {style:'braid',palette:'lapis',treatment:'layered'},
    {style:'birds',palette:'lapis',treatment:'layered'},
    {style:'floral',palette:'night',treatment:'illuminated',chaos:100,density:95,overlap:80,seed:41091}
  ]){
    const study=buildManuscript({...settings,growth:'organic'}),name=`${settings.style}-${settings.palette}-organic${settings.treatment==='illuminated'?'-wild':''}`;
    await writeFile(new URL(name+'.svg',directory),study.svg);await writeFile(new URL(name+'.json',directory),JSON.stringify({settings:study.settings,layout:study.layout,counts:study.border.counts},null,2));
    result.push({name,style:STYLES[settings.style].name,growth:'Organic growth',lines:study.layout.bodyLines.length,overflow:study.layout.overflow,counts:study.border.counts,svg:`manuscript/previews/${name}.svg`,png:`manuscript/previews/${name}.png`});
  }
  return result;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-manuscript-previews.mjs'))console.log(await buildManuscriptPreviews());
