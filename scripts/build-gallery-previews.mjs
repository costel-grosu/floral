import {mkdir,writeFile} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {ARRANGEMENTS} from '../src/arrangements.js';
import {studySVG} from '../src/motifs.js';

const paperPresets={layered:{kind:'arch',aspect:.65},flowers:{kind:'arch',aspect:.65},willow:{kind:'rectangle',aspect:.85},vase:{kind:'rectangle',aspect:.8},spirals:{kind:'arch',aspect:.85}};
// Render the SVG files offline with scripts/render-study.ps1 to the listed PNGs.
export async function buildGalleryPreviews({patterns=['botanical-hydrangea','botanical-meadow','botanical-flemish',...Object.keys(paperPresets)]}={}){
  const directory=new URL('../tmp/gallery/',import.meta.url);await mkdir(directory,{recursive:true});const results=[];
  for(const pattern of patterns){
    const definition=ARRANGEMENTS[pattern],engine=new GrowthEngine({pattern,...(definition.preset||paperPresets[pattern]),detail:2,variety:4,filigreeStyle:'even',cell:.8});
    let phases=0;const start=performance.now();while(!engine.done){engine.advance();if(++phases>50000)throw new Error(`${pattern}: growth failed to finish`);}
    await writeFile(new URL(`${pattern}.svg`,directory),studySVG(engine,{motifDetail:2}));
    const family=pattern.startsWith('botanical-')||pattern.startsWith('photo-')?'photos':paperPresets[pattern]?'paper':'nouveau';
    const filename=pattern.startsWith('photo-')?pattern.slice(6):pattern;
    await mkdir(new URL(`../assets/${family}/`,import.meta.url),{recursive:true});
    results.push({pattern,events:engine.events.length,ms:Math.round(performance.now()-start),svg:`tmp/gallery/${pattern}.svg`,png:`assets/${family}/${filename}.png`});
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-gallery-previews.mjs'))console.log(await buildGalleryPreviews());
