import {mkdir,writeFile} from 'node:fs/promises';
import {PHOTO_PALETTES,PHOTO_MOTIFS,BOTANICAL_MOTIFS,photoMotifGeometry} from '../src/photo-motifs.js';
import {plantFoliage} from '../src/foliage.js';
import {motifGeometry,patternStyle} from '../src/motifs.js';
const root=new URL('../photos/derived/',import.meta.url),f=n=>Number(n.toFixed(4));
const path=points=>points.map((p,i)=>`${i?'L':'M'}${f(p.x)},${f(-p.y)}`).join(' ');
export async function buildPhotoMotifSheet(){
  await mkdir(root,{recursive:true});const cards=[];
  const guidance={
    'hydrangea-floret':'Medium or tiny: repeat with small rotations and slight size changes to make a soft, even floral texture.',
    'hydrangea-head':'Large: one head is a compact group of seven florets. Keep neighboring heads separated by foliage or dark space.',
    'buddleia-spike':'Medium or large: point along the stem tangent. Repeat with alternating sides; taper the cluster toward its tip.',
    swallowtail:'Coada rândunicii: pointed forewings, scalloped hindwings and paired long tails. Dark tiger bands stay readable on pale wings; small blue crescents and orange eyespots come from the Meadow photo. Visit existing large flower heads; never grow on a separate stalk.',
    'striped-tulip':'Large or medium: alternate the cup orientation along a sweeping stem. Keep each cup visually separate.',
    'fringed-poppy':'Large or medium: use as a warm focal counterpoint to pale flowers; repeat the fringe, not an identical outline.'
  };
  for(const [id,motif] of Object.entries({...PHOTO_MOTIFS,...BOTANICAL_MOTIFS})){
    const palette=PHOTO_PALETTES[motif.palette],parts=photoMotifGeometry({kind:'flower',variant:id,center:{x:0,y:0},radius:20,angle:0});
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 -22 44 44" role="img" aria-label="${motif.name}"><path d="M-22,-22 L22,-22 L22,22 L-22,22 Z" fill="${palette.style.background}"/>${parts.map(part=>`<path d="${path(part.points)}${part.closed?' Z':''}" fill="${part.fill||'none'}" stroke="${part.stroke||'none'}" stroke-width="${f(part.width)}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>`;
    await writeFile(new URL(`${id}.svg`,root),svg);
    cards.push(`<article><div class="art" style="background:${palette.style.background}">${svg}</div><div class="copy"><span class="tag">${motif.tiers.join(' / ')}</span><h2>${motif.name}</h2><p>${guidance[id]||motif.role+'. This model is used by the Botanical detail form in the main lab.'}</p><div class="links"><a href="${id}.svg" download>Vector SVG ↗</a><a href="../motif-study.md#source-images">Reference notes ↗</a></div></div></article>`);
  }
  cards.push('<header style="grid-column:1/-1;margin:24px 0 0"><span class="eyebrow">A plant has a leaf language</span><h2>Foliage for the arrangements</h2><p>Distinct silhouettes, vein patterns and attachments replace the shared filler leaves. These stylized forms are used in both photo interpretations and the original Art Nouveau studies.</p></header>');
  const foliageModels=[
    ['hydrangea','botanical-hydrangea','Hydrangea leaves','Broad, serrated blades in opposite pairs; strong lateral veins connect the margin to the midrib.'],
    ['buddleia','botanical-meadow','Buddleia blades','Narrow paired leaves support the flower spikes, with quieter side veins and pointed tips.'],
    ['tulip','botanical-flemish','Tulip straps','Long, wavy blades rise from the lower flowering stems. Curved parallel veins echo the striped cups.'],
    ['poppy','botanical-flemish','Poppy foliage','Deep rounded divisions and broad connected lobes give the warm flowers their own foliage.'],
    ['iris','iris','Iris swords','Long upright blades form a basal fan. Parallel veins reinforce their slender silhouette.'],
    ['rose','rose','Rose compound leaves','Two pairs and a terminal leaflet share a visible rachis; each leaflet has a serrated edge and branching veins.'],
    ['ginkgo','ginkgo','Ginkgo fans','A notched fan opens from a short stalk, with radiating veins that fork toward its rim.'],
    ['bell','rose','Bell leaves','Softer heart-shaped leaves and spreading veins distinguish the bell-bearing stems.']
  ];
  for(const [model,pattern,name,description] of foliageModels){
    const style=patternStyle(pattern),foliage=plantFoliage(model,{x:0,y:-16,z:0},Math.PI/2,30,.08,.2);
    const parts=[...(foliage.path.length?[{points:foliage.path,stroke:style.stem,width:.22,closed:false}]:[]),...foliage.leaves.flatMap(leaf=>motifGeometry(leaf,pattern,3))];
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 -22 44 44" role="img" aria-label="${name}"><path d="M-22,-22 L22,-22 L22,22 L-22,22 Z" fill="${style.background}"/>${parts.map(part=>`<path d="${path(part.points)}${part.closed?' Z':''}" fill="${part.fill||'none'}" stroke="${part.stroke||'none'}" stroke-width="${f(part.width)}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>`;
    await writeFile(new URL(`foliage-${model}.svg`,root),svg);
    cards.push(`<article><div class="art">${svg}</div><div class="copy"><span class="tag">Matched foliage</span><h2>${name}</h2><p>${description}</p><div class="links"><a href="foliage-${model}.svg" download>Vector SVG ↗</a><a href="../../index.html">Grow in the lab ↗</a></div></div></article>`);
  }
  const paletteCards=Object.entries(PHOTO_PALETTES).map(([id,p])=>`<section class="palette"><h2>${p.name}</h2><div class="swatches">${p.swatches.map(c=>`<div><i style="background:${c}"></i><code>${c}</code></div>`).join('')}</div><a href="../motif-study.md#source-images">Reference notes ↗</a></section>`).join('');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Photo studies · Floral</title><style>
  :root{font:14px Arial,sans-serif;color:#26382d;background:#eeeae0}*{box-sizing:border-box}body{margin:0;padding:40px 5vw 60px}main{max-width:1180px;margin:auto}header{max-width:760px;margin-bottom:32px}.eyebrow,.tag{font-size:10px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;color:#7a8170}h1{font:48px Georgia,serif;letter-spacing:-1.5px;margin:12px 0 16px}h2{font:23px Georgia,serif;font-weight:normal;margin:9px 0 14px}p{line-height:1.65;color:#64705f;margin:10px 0 16px}.note{border-left:3px solid #a48d65;padding-left:14px}a{color:#536b52;text-decoration:none;border-bottom:1px solid #b9c3aa;padding-bottom:2px}.palettes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;margin-bottom:32px}.palette{padding:20px;background:#faf8f1;border:1px solid #d5d7c8;border-radius:6px}.palette h2{font-size:21px}.palette a{font-size:11px}.swatches{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 6px;margin:20px 0}.swatches i{display:block;width:100%;height:34px;border-radius:3px;border:1px solid #0001}.swatches code{display:block;font-size:9px;margin-top:6px;color:#78806e}.motifs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}article{overflow:hidden;background:#faf8f1;border:1px solid #d5d7c8;border-radius:7px}.art svg{display:block;width:100%;height:280px}.copy{padding:22px}.copy p{font-size:12px;min-height:80px}.links{display:flex;justify-content:space-between;font-size:10px;gap:12px}footer{margin-top:30px;font-size:11px;line-height:1.8;color:#7b8472}footer a{margin-right:18px}@media(max-width:850px){.palettes{grid-template-columns:1fr}.swatches{grid-template-columns:repeat(8,minmax(0,1fr))}.motifs{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){body{padding:28px 20px}.motifs{grid-template-columns:1fr}h1{font-size:38px}.swatches{grid-template-columns:repeat(4,minmax(0,1fr))}.copy p{min-height:0}}
  </style></head><body><main><header><span class="eyebrow">Floral / photo studies</span><h1>Shapes & colors from your photos</h1><p>Six graphic motifs, seven botanical models and three sampled palettes, developed from the hydrangeas, butterfly garden and Flemish flower print. Each design keeps recognizable structures from its reference.</p><p class="note">Choose a Hydrangea, Meadow or Flemish preview under From photos in the main lab. Separate graphic and detail cards select the simpler or richer flower models. All forms support growth, saved combinations, SVG export and relief/surface views. Shuffle colors creates a coordinated variation; Original restores these sampled colors. Color samples describe the supplied images, including their lighting and grading.</p></header><div class="palettes">${paletteCards}</div><div class="motifs">${cards.join('')}</div><footer><a href="../motif-study.md">Observations & integration notes</a><a href="palette-samples.json">Color-sampling provenance</a><a href="photo-motifs.json">Motif & palette data</a><a href="../../index.html">Back to the lab</a></footer></main></body></html>`;
  await writeFile(new URL('motif-sheet.html',root),html);
  await writeFile(new URL('photo-motifs.json',root),JSON.stringify({version:2,scope:'photo-derived graphic and botanical models used by editable arrangement presets',palettes:PHOTO_PALETTES,motifs:PHOTO_MOTIFS,botanicalMotifs:BOTANICAL_MOTIFS,guidance},null,2));
  return {sheet:'photos/derived/motif-sheet.html',motifs:Object.keys({...PHOTO_MOTIFS,...BOTANICAL_MOTIFS}),palettes:Object.keys(PHOTO_PALETTES)};
}
if(globalThis.process?.argv?.[1]?.replaceAll('\\','/').endsWith('build-photo-motif-sheet.mjs'))console.log(await buildPhotoMotifSheet());
