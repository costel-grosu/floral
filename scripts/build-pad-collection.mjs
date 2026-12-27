import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {buildManuscript,manuscriptSVG,PAGE_MOTIFS,nextSeed,normalizeSettings} from '../manuscript/page.js';

export const collectionRoot=new URL('../exports/oneplus-pad-2000x2800-lapis-terracotta/',import.meta.url);
const workRoot=new URL('../tmp/pad-collection/',import.meta.url);
const palettes=[{id:'lapis',name:'Lapis',file:'lapis'},{id:'verdigris',name:'Terracotta',file:'terracotta'}];

export async function initializePadCollection(){
  const entries=[];let seed=20261226;
  for(const [motif,definition] of Object.entries(PAGE_MOTIFS))for(const generation of [1,2]){
    seed=nextSeed(seed);
    for(const palette of palettes){
      const family=motif.replace('botanical-',''),name=`${family}-${String(generation).padStart(2,'0')}`;
      entries.push({motif,family,familyName:definition.name,generation,seed,palette:palette.id,paletteName:palette.name,
        png:`png/${palette.file}/${name}.png`,svg:`svg/${palette.file}/${name}.svg`,raw:`raw/${palette.file}/${name}.png`,
        settings:normalizeSettings({format:'oneplus-pad',motif,seed,palette:palette.id,body:'',title:'',initial:false,exportContent:'border-only',transparentCenter:true})});
    }
  }
  for(const palette of palettes)for(const [root,folder] of [[collectionRoot,'png'],[workRoot,'svg'],[workRoot,'raw']])await mkdir(new URL(`${folder}/${palette.file}/`,root),{recursive:true});
  const manifest={version:1,width:2000,height:2800,borderPixels:140,transparentCenter:{x:140,y:140,width:1720,height:2520},
    format:'PNG, lossless colors and transparency',description:'Six motif families, two independent growth seeds each, each painted in Lapis and Terracotta. The colored border remains opaque; the center is transparent and contains no text.',entries};
  await writeFile(new URL('manifest.json',collectionRoot),JSON.stringify(manifest,null,2));
  return {directory:collectionRoot.pathname,images:entries.length,families:Object.keys(PAGE_MOTIFS)};
}

export async function buildPadFamily(motif){
  if(!Object.hasOwn(PAGE_MOTIFS,motif))throw new Error('Unknown motif family');
  const manifest=JSON.parse(await readFile(new URL('manifest.json',collectionRoot),'utf8')),results=[];
  for(const entry of manifest.entries.filter(e=>e.motif===motif)){
    const study=buildManuscript(entry.settings);
    // Export only the colored edge field, rules, and living ornament.
    // The sample page, initial, title, page number and prose are omitted.
    study.parts=study.parts.filter(part=>['border-background','frame','border'].includes(part.region));
    study.text=[];study.svg=manuscriptSVG(study);
    await writeFile(new URL(entry.svg,workRoot),study.svg);
    results.push({file:entry.svg,seed:entry.seed,counts:study.border.counts,events:study.border.engine.events});
  }
  return results;
}

if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-pad-collection.mjs')){
  console.log(await initializePadCollection());
  for(const motif of Object.keys(PAGE_MOTIFS))console.log(await buildPadFamily(motif));
}
