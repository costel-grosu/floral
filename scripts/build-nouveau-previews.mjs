import {mkdir,writeFile} from 'node:fs/promises';
import {GrowthEngine} from '../src/engine.js';
import {NOUVEAU} from '../src/nouveau.js';
import {wheatfieldStudy} from '../src/wheatfield.js';
import {studySVG} from '../src/motifs.js';
const studies={...NOUVEAU,wheatfield:wheatfieldStudy,windswept:wheatfieldStudy,'pine-meadow':wheatfieldStudy};
const meadowPresets={windswept:wheatfieldStudy.meadow,'pine-meadow':wheatfieldStudy.harvest};
export async function buildNouveauPreviews(label='current',{canvasSize,detail=2,variety=4,filigreeStyle='even',motifDetail=2,patterns=Object.keys(studies)}={}) {
  const directory=new URL('../tmp/nouveau/',import.meta.url);await mkdir(directory,{recursive:true});const results=[];
  for(const pattern of patterns){const definition=studies[pattern],preset=meadowPresets[pattern];
    const palette=preset?.ground?wheatfieldStudy.fieldPalette(preset.ground):null;
    const engine=new GrowthEngine({pattern:preset?'wheatfield':pattern,...definition.preset,...preset,canvasSize:canvasSize??definition.preset.canvasSize,detail,variety,filigreeStyle,cell:.8}),start=performance.now();let phases=0;
    while(!engine.done){engine.advance();if(++phases>30000)throw new Error(`${pattern}: growth failed to finish`);}
    await writeFile(new URL(`${pattern}-${label}.svg`,directory),studySVG(engine,{motifDetail,palette}));
    const saved=engine.serialize();
    if(palette)saved.presentation={palette,motifDetail};
    await writeFile(new URL(`${pattern}-${label}.json`,directory),JSON.stringify(saved));
    const tiers={large:0,medium:0,small:0};for(const event of engine.events)for(const d of event.decorations)if(d.scaleTier)tiers[d.scaleTier]++;
    results.push({pattern,events:engine.events.length,stages:engine.stageCounts,tiers,ms:Math.round(performance.now()-start)});
  }
  return results;
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-nouveau-previews.mjs'))console.log(await buildNouveauPreviews());
