import {mkdir,writeFile} from 'node:fs/promises';
import {PAGE_MOTIFS,buildManuscript} from '../manuscript/page.js';

export async function buildTabletPreviews(){
  const directory=new URL('../manuscript/previews/',import.meta.url),results=[];
  await mkdir(directory,{recursive:true});
  const examples=Object.keys(PAGE_MOTIFS).map(motif=>({format:'oneplus-pad',motif}));
  examples.push({format:'oneplus-pad-landscape',motif:'iris',borderBackground:'deep'});
  for(const settings of examples){
    const study=buildManuscript(settings),name=`${settings.format}-${settings.motif}`,format=study.format;
    await writeFile(new URL(name+'.svg',directory),study.svg);
    await writeFile(new URL(name+'.json',directory),JSON.stringify({settings:study.settings,output:{width:format.outputWidth,height:format.outputHeight,borderPixels:format.borderPixels},counts:study.border.counts},null,2));
    results.push({name,width:format.outputWidth,height:format.outputHeight,borderPixels:format.borderPixels,svg:`manuscript/previews/${name}.svg`});
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-tablet-previews.mjs'))console.log(await buildTabletPreviews());
