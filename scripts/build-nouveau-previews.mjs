import {mkdir,writeFile} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {NOUVEAU} from '../src/nouveau.js';
import {studySVG} from '../src/motifs.js';
export async function buildNouveauPreviews(label='current',{canvasSize=1,detail=2,variety=4,filigreeStyle='even',motifDetail=2,patterns=Object.keys(NOUVEAU)}={}) {
  const directory=new URL('../tmp/nouveau/',import.meta.url);await mkdir(directory,{recursive:true});const results=[];
  for(const pattern of patterns){const definition=NOUVEAU[pattern];
    const engine=new GrowthEngine({pattern,...definition.preset,canvasSize,detail,variety,filigreeStyle,cell:.8}),start=performance.now();let phases=0;
    while(!engine.done){engine.advance();if(++phases>30000)throw new Error(`${pattern}: growth failed to finish`);}
    await writeFile(new URL(`${pattern}-${label}.svg`,directory),studySVG(engine,{motifDetail}));
    await writeFile(new URL(`${pattern}-${label}.json`,directory),JSON.stringify(engine.serialize()));
    const tiers={large:0,medium:0,small:0};for(const event of engine.events)for(const d of event.decorations)if(d.scaleTier)tiers[d.scaleTier]++;
    results.push({pattern,events:engine.events.length,stages:engine.stageCounts,tiers,ms:Math.round(performance.now()-start)});
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-nouveau-previews.mjs'))console.log(await buildNouveauPreviews());
