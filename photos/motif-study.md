# Photo motif study

Open the [motif and palette sheet](derived/motif-sheet.html) for six graphic motifs, seven botanical models, sampled palettes, SVG downloads and reference provenance. Source photographs stay local and are not included in the public repository.

In the [main lab](../index.html), open the **From photos** preview group and choose a **Hydrangea**, **Meadow** or **Flemish** graphic or detail card. Both forms generate editable arrangements with three motif scales, growth/fill controls, new random variations, bookshelf saving and SVG/JSON export. **Shuffle colors** changes the palette while preserving the drawing; **Original** restores the sampled colors. The unified Plan / Orbit / Bas-relief / Floating control sets the view, and Surface mapping contains the vase and Möbius options.

The graphic form preserves the initial extractions. Botanical detail uses authored plant structure: structural leaves are placed before adaptive companions, leaves attach by their bases, and focal flower axes follow their supporting stems. These are stylized interpretations rather than photorealistic or taxonomically exact plant models.

## Source images

The original images are excluded from Git because their authors and redistribution terms are not recorded. The app uses generated geometry and recorded colors, so these files are not needed to run it. To repeat the optional palette-sampling step, provide your own authorized local copies under the filenames below. See [attribution and source material](../THIRD_PARTY.md).

## What is visible, and what was interpreted

| Reference | Observed structure and color | Vector interpretation |
| --- | --- | --- |
| Hydrangeas (`hydrangeas-7367535.jpg`, local only) | Broad, overlapping, often four-lobed sepals; small button centers; blue/cyan interiors, violet edges, pale rims and green centers. Repeated florets form an almost continuous floral surface. | `hydrangea-floret` simplifies one floret to four broad lobes with nested color bands and veins. `hydrangea-head` repeats seven florets in a compact group. The regular seven-part grouping is a design choice, not a traced botanical arrangement. |
| Butterfly and flower spike (`fluture1.jpg`, local only) | A tapered spike of little lilac flowers with warm centers and green buds; long sage leaves; a bilateral cream butterfly with dark bands, fine tails and small warm markings. | `buddleia-spike` keeps the tapered cluster and green tip. `swallowtail` keeps the wing symmetry, stripes and tails. The name describes the visible wing form, not a confirmed species identification. Colors are flattened; fine hairs, stippling and photographic lighting are omitted. |
| Flemish flower print (`flemish flowers print.jpg`, local only) | Ivory cups with red-brown streaks; ragged orange flowers and dark centers; gray/teal foliage, pale grapes and gold details against a deep brown-purple background. The bouquet contrasts large blooms, medium flowers and very fine stems. | `striped-tulip` combines the observed ivory cup and flame-like streaks. `fringed-poppy` turns the orange ragged corollas into a scalloped radial flower with fine stamens. These are shape readings, not a species catalog or a tracing of the whole bouquet. |

## Use at three scales

- **Large:** hydrangea heads, flowering spikes, fringed poppies and striped tulip cups.
- **Medium:** a single hydrangea floret, a smaller flower spike or tulip cup. Swallowtails are sparse visitors on or close to existing large inflorescences, with no flower stalk of their own.
- **Small:** single hydrangea florets and tiny versions of the spike's four-lobed flowers/buds. Do not shrink the entire dense head into an unreadable speck.

For a tidier texture, repeat single florets with modest rotation/size changes and a clear minimum gap. For flower spikes, align their axis to the supporting stem and alternate sides. Give each butterfly a real large head/spike as its host; omit it if the host has no room. Use only a few warm poppies among the ivory/teal flowers so their color remains a focal cue.

## Botanical models and plant structure

| Family | Large form | Medium form | Fine structure and foliage |
| --- | --- | --- | --- |
| Hydrangea | A head of nineteen florets connected by branching pedicels | Young seven-floret sprays, occasional tapered spikes and butterflies | Tiny individual florets and seed clusters; opposite broad leaves with serrated edges and branching veins |
| Butterfly meadow | Twenty-eight small florets on a tapered flowering axis | Smaller axial flower spikes, open florets and hosted swallowtail visitors | Green terminal buds; long lanceolate leaves attached at stem samples; separate forewings/hindwings and wing markings |
| Flemish bouquet | Broad, layered tulip cups, ruffled poppies and grouped pale florets | Smaller cups, poppies and open florets | Tulip flames follow the cup; stamens surround a ridged poppy center; long arching tulip leaves and lobed poppy foliage follow their parent branch |

All six presets share the existing occupancy-aware companion and fine-fill stages. Authored branches establish plant posture, while seeds vary posture and adaptive placement. Three distinct radius bands are retained. The morphology suggests the references; the complete compositions and mixed companion plants are new designs.

## Palette provenance

All palette hex values come from the supplied images. [palette-samples.json](derived/palette-samples.json) records normalized coordinates or color-filtered regions, image dimensions and median RGB results. Reproduce the analysis with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/sample-photo-palettes.ps1
```

Some small features contain both bright paint/wing highlights and dark outlines, so a recorded color filter selects the visible color family within its region before taking the median. These are image colors, including the photograph's light, exposure and grading; they are not calibrated pigment or flower-surface measurements. The role assignment (background, leaf, vein, petal, accent) is a design interpretation.

## Integration contract

`src/photo-motifs.js` exports `PHOTO_PALETTES`, `PHOTO_MOTIFS`, `BOTANICAL_MOTIFS`, `PHOTO_PATTERN_PALETTES` and `photoMotifGeometry(motif, paletteId)`. Inputs use the existing `{kind:'flower', variant, center, radius, angle}` convention. A `palette` key can override the default palette. Unknown variants return `null` so the function can precede existing motif fallbacks. Returned parts use the same `{points, fill, stroke, width, closed, layer}` contract as `motifGeometry()` and are already sorted by layer.

`src/photo-arrangements.js` registers `photo-hydrangea`, `photo-meadow`, `photo-flemish` and their `botanical-*` counterparts. These are ordinary pattern keys, so worker generation and saved-study schemas need no new settings. `src/photo-botanical.js` holds the detailed flower models. `src/foliage.js` provides plant-specific outlines and venation for both Graphic and Botanical forms: broad serrated hydrangea leaves, opposite narrow buddleia blades, wavy tulip straps and divided poppy leaves. Structural foliage precedes companion flowers; adaptive and miniature leaves inherit the identity of their supporting branch. Leaf linework follows those forms instead of applying the same generic hatching to every species.

The palette `style` object matches the current renderer's `background`, `leaf`, `stem`, `edge`, `frame`, `vein` and `accent` roles. All flower coordinates stay within the declared motif radius and use conservative disk proxies. Botanical leaves carry their actual outline, vein, base and tip for collision and relief. The detailed hydrangea uses the sampled leaf green for its stems.

The studies are built from filled silhouettes and linework, without image textures or external assets. The layer numbers distinguish the outer silhouette, color inset, center and small raised details. For **2.5D integration**, the hydrangea head, spike and butterfly have small nested parts: use the same small-bevel policy as the existing `microfloret`/`seedcluster` motifs (`bevelSize ≤ min(0.004 × height, 0.001 × motif radius)`). A large generic bevel can swallow a tiny flower center. The sheet is a flat drawing; its visual appearance does not certify WebGL lighting or shadows.

Rebuild the motif sheet and SVGs with `node scripts/build-photo-motif-sheet.mjs`. Rebuild actual arrangement SVG/JSON previews in `tmp/photo-arrangements/` with `node scripts/build-photo-arrangements.mjs`. These exports use the same completed layouts and vector geometry as the app.

`tests/photo-motifs.test.mjs` checks palette provenance, radius containment, transforms and finite flat/raised mesh data with separated caps under the production small-bevel policy. `tests/photo-arrangements.test.mjs` checks the three boundaries, stem/leaf attachment, flower axes, three scales, seeded replay, worker generation, JSON and partial-bookshelf restore, SVG palettes, and actual batched Three meshes/bounds on panels, vases and Möbius surfaces. The tests construct scene geometry without a WebGL context; no live-browser lighting or shadow check is claimed.
