import {mkdir,writeFile} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {PHOTO_ARRANGEMENTS} from '../src/photo-arrangements.js';
import {studySVG} from '../src/motifs.js';
export async function buildPhotoArrangements({patterns=Object.keys(PHOTO_ARRANGEMENTS),randomSeed=0,canvasSize=1,motifDetail=2}={}){
  const directory=new URL('../tmp/photo-arrangements/',import.meta.url);await mkdir(directory,{recursive:true});const results=[];
  for(const pattern of patterns){
    const engine=new GrowthEngine({pattern,...PHOTO_ARRANGEMENTS[pattern].preset,randomSeed,canvasSize}),start=performance.now();let phases=0;
    while(!engine.done){engine.advance();if(++phases>50000)throw new Error(`${pattern}: growth failed to finish`);}
    await writeFile(new URL(`${pattern}.svg`,directory),studySVG(engine,{motifDetail}));
    await writeFile(new URL(`${pattern}.json`,directory),JSON.stringify(engine.serialize()));
    const tiers={large:0,medium:0,small:0};for(const e of engine.events)for(const d of e.decorations)if(d.scaleTier)tiers[d.scaleTier]++;
    results.push({pattern,events:engine.events.length,tiers,ms:Math.round(performance.now()-start)});
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-photo-arrangements.mjs'))console.log(await buildPhotoArrangements());
