# Floral

Inspired primarily by **Michael T. Wong, Douglas E. Zongker and David H. Salesin’s _Computer-Generated Floral Ornament_ (SIGGRAPH 1998)**. [Read the paper](https://doi.org/10.1145/280814.280948). This project independently explores its ideas about procedural ornament and growth into empty space.

A browser-based playground for procedural botanical ornament. Grow floral compositions from seeded rules, explore them as flat drawings, bas-relief or wrapped surfaces, frame editable text with living borders, and experiment with connected growth inside a 3D volume.

Built with vanilla JavaScript, SVG and locally vendored Three.js. No build step, backend, account or external service is required to run the app.

## Full HD screenshots

**15 browser captures at 1920 × 1080.** Click any preview or title to open its full-resolution PNG. See the [capture guide](docs/screenshots/README.md) for reproduction instructions.

| | | |
| --- | --- | --- |
| [![Art Nouveau lab](docs/screenshots/01-iris-lab.png)](docs/screenshots/01-iris-lab.png) | [![Bas-relief](docs/screenshots/02-bas-relief.png)](docs/screenshots/02-bas-relief.png) | [![Möbius strip](docs/screenshots/03-mobius-surface.png)](docs/screenshots/03-mobius-surface.png) |
| **[01 · Art Nouveau lab](docs/screenshots/01-iris-lab.png)** — Seeded irises, motif controls and saved studies. | **[02 · Bas-relief](docs/screenshots/02-bas-relief.png)** — Raised petals, rounded stems and soft shadows. | **[03 · Möbius strip](docs/screenshots/03-mobius-surface.png)** — Wrapped ornament with complementary reverse colors. |
| [![Botanical hydrangea](docs/screenshots/04-botanical-hydrangea.png)](docs/screenshots/04-botanical-hydrangea.png) | [![Tidal lanterns](docs/screenshots/05-wild-tidal.png)](docs/screenshots/05-wild-tidal.png) | [![Growth diagnostics](docs/screenshots/06-growth-diagnostics.png)](docs/screenshots/06-growth-diagnostics.png) |
| **[04 · Botanical hydrangea](docs/screenshots/04-botanical-hydrangea.png)** — Clustered florets, broad foliage and butterflies. | **[05 · Tidal lanterns](docs/screenshots/05-wild-tidal.png)** — Water lilies, lotus pods and visiting dragonflies. | **[06 · Growth diagnostics](docs/screenshots/06-growth-diagnostics.png)** — Clearance heatmap, gradient arrows and contours. |
| [![Bookshelf](docs/screenshots/07-bookshelf.png)](docs/screenshots/07-bookshelf.png) | [![Illuminated pages](docs/screenshots/08-illuminated-pages.png)](docs/screenshots/08-illuminated-pages.png) | [![Tablet layout](docs/screenshots/09-tablet-layout.png)](docs/screenshots/09-tablet-layout.png) |
| **[07 · Bookshelf](docs/screenshots/07-bookshelf.png)** — Preview saved combinations and restore their settings. | **[08 · Illuminated pages](docs/screenshots/08-illuminated-pages.png)** — Procedural rose borders around editable text. | **[09 · Tablet layout](docs/screenshots/09-tablet-layout.png)** — Landscape artwork with native PNG and SVG export. |
| [![3D growth](docs/screenshots/10-volume-growth.png)](docs/screenshots/10-volume-growth.png) | [![Ginkgo vase](docs/screenshots/11-ginkgo-vase.png)](docs/screenshots/11-ginkgo-vase.png) | [![Floating roses](docs/screenshots/12-floating-roses.png)](docs/screenshots/12-floating-roses.png) |
| **[10 · 3D growth](docs/screenshots/10-volume-growth.png)** — Connected hydrangeas around a reserved open column. | **[11 · Ginkgo vase](docs/screenshots/11-ginkgo-vase.png)** — Fan-shaped leaves and scrollwork on curved ceramic. | **[12 · Floating roses](docs/screenshots/12-floating-roses.png)** — Layered flowers and foliage raised above the panel. |
| [![Butterfly meadow](docs/screenshots/13-butterfly-meadow.png)](docs/screenshots/13-butterfly-meadow.png) | [![Motif cabinet](docs/screenshots/14-motif-cabinet.png)](docs/screenshots/14-motif-cabinet.png) | [![3D clearance slice](docs/screenshots/15-volume-clearance.png)](docs/screenshots/15-volume-clearance.png) |
| **[13 · Butterfly meadow](docs/screenshots/13-butterfly-meadow.png)** — Lilac flower spikes with hosted swallowtail visitors. | **[14 · Motif cabinet](docs/screenshots/14-motif-cabinet.png)** — Explore bamboo and orchids, adjust detail, export SVG. | **[15 · 3D clearance slice](docs/screenshots/15-volume-clearance.png)** — Inspect free space inside a Flemish bouquet. |

## Run locally

From the project directory, start a static server with Python 3:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

Open **http://127.0.0.1:8765/** in a browser with WebGL 2 support. Serve the files over HTTP rather than opening `index.html` directly, so ES modules and workers can load. If Node.js and npm are installed, `npm start` runs the same Python server.

Three.js **0.180.0** and its MIT license are included in `vendor/three/`; no `npm install` is needed for normal use. `python scripts/fetch_three.py` restores the vendored files if necessary.

| Workspace | Local address | What it does |
| --- | --- | --- |
| Floral lab | `/` | Planar growth, relief, surface mapping, diagnostics and a local bookshelf |
| Illuminated pages | `/manuscript/` | Editable prose surrounded by procedural borders, with SVG, print and tablet PNG output |
| 3D volume | `/volume/` | Connected botanical structures inside bounded volumes with reserved open spaces |
| Wild motif cabinet | `/experiments/` | Six interactive compositions and 38 reusable vector motifs |
| Photo motif sheet | `/photos/derived/motif-sheet.html` | Extracted shapes, sampled palettes and graphic/detail interpretations |

### Background and motif colors

Every arrangement in the Floral lab has independent **Background** and **Motif** controls. Pick **Solid**, **Paint wash** or **Gold leaf**, then choose a swatch or edit the color squares. The second square sets the lower end of the wash. **Palette** follows the current color scheme.

Try a motif swatch or pick a custom color to generate lighter and darker petal tones. You can also edit **Leaves** and **Stems**. **Reset inks** clears these edits while keeping the background. **Shuffle colors** keeps an explicitly selected background and varies the artwork. **Original** clears all color changes.

For a starting combination, open **Art Nouveau** and choose [Cherry irises](http://127.0.0.1:8765/?gold=cherry), [Flame lilies](http://127.0.0.1:8765/?gold=flame), [Azalea pink roses](http://127.0.0.1:8765/?gold=pink) or the [Jade meadow](http://127.0.0.1:8765/?gold=jade). Try **More gold** and move **Light angle** to sweep the reflection over the panel. **Orbit** changes the viewing angle.

**Gold sheen** controls the strength of the reflection independently of the angle. It starts at 24%. The bookshelf saves the petal colors, ground and lighting. SVG exports use a fixed gradient for the reflection. **Original** restores the motif's standard colors.

## What you can explore

- **22 arrangements** span five Art Nouveau studies, six photo-derived interpretations, six wild studies and five paper-inspired studies. Choose **Art Nouveau → Lilies & harebells** to grow pink lilies and sky-blue bells on intertwined gold stems. Try the six flower color pairs **A–F** under **Shuffle colors** or select **Original** to return to pink and sky blue.
- **Art Nouveau → Golden wheatfield** grows an arch of wheat around poppies and cornflowers on Spruce. Compare **Windswept meadow** for the same flowers amid lighter wheat, or **Poppies & cornflowers** to explore the branching alone. Choose a background above the gallery to recolor the drawing in place. In **Experiment**, change the shared sway or hide wheat and foliage to see the stems. **Flowers, wheat and foliage** lets each species use a fixed target or scale with the panel area.
- **Art Nouveau → Cornflower V2b** opens a pale blue flower with nine outer florets and a small violet center. Compare it with the original ten in **V2** or the six in **V5** and **V6**. The gallery cards select each version's colors. Use **Blue flowers** to change the shape alone, then try **Classic**, **Field**, **Pale** or **Electric** with pairs **D–F**.
- **Growth at three scales:** adjust canvas size, motif scale, fill density and family count. Watch a new variation appear progressively, pause it, replay its seed or step through the growth rules. The other Art Nouveau and photo studies progress through seven stages, from framework to tiny accents.
- **Color and detail:** coordinated palette shuffling, engraved veins and contours, ornate hatching, and three filigree treatments. Presentation changes can reuse the existing layout.
- **Multiple views:** Plan, Orbit, Bas-relief and Floating; wrap the same ornament onto a ceramic vase or Möbius strip. Reverse faces use complementary colors.
- **Inspect the algorithm:** distance-field heatmaps, clearance gradients, contours, collision proxies, candidate targets and adaptive-cell overlays.
- **Save and export:** keep named versions in the browser bookshelf, preview and restore their settings, or export SVG artwork and JSON study data.

The app opens with a finished reference composition. To try another, choose a motif card; **New random growth** produces a fresh variation using the current settings. Use **Bas-relief** above the canvas to inspect depth, or expand **Surface mapping** and **How growth works** for experimental controls.

### Illuminated pages

The page editor adapts the main lab's growth engine to a rectangular margin while excluding the writing area. The seven motif families include [Golden wheatfield](manuscript/index.html?motif=wheatfield), with a pale Celadon ground and a separate control for wheat density. Edit the title and prose, typography, flower scale, packing, fullness, stem curves, palette and border background. Earlier ordered-repeat and free-margin experiments remain available.

SVG export preserves text elements; printing uses an A4 layout. Overflow stays visible, and **Fit text to this page** adjusts typography without rewriting the text. Downloads and printing wait for completed growth and fitting text.

The **OnePlus Pad** formats produce **2000 × 2800 portrait** or **2800 × 2000 landscape** artwork with a 140-pixel border. These formats add native-resolution PNG download. See the [page editor guide](manuscript/README.md).

### Connected 3D growth

The volume prototype grows a rooted framework through an ellipsoid, sphere, box or cylinder. Large forms attach first, followed by medium branches and fine ornament. Hydrangea, Meadow and Flemish themes coordinate plant shapes, palettes and branching; a custom mix exposes additional families.

Set independent amounts, detail and variation for each tier; choose upright, opposed-side or radial orientation; and reserve one or two empty columns. Orbit the result, inspect its branch structure or clearance slice, and export the study as JSON. See the [volume guide](volume/README.md).

## Development and verification

The app uses native ES modules and static assets. Node.js is needed only for tests and offline generators; Python serves the browser app. The capture workflow was exercised with Node.js 24 and Chromium.

```sh
npm test                    # Planar engine, geometry, controls, workers and manuscript
npm run test:volume         # Separate volume engine, scene and presentation checks
npm run test:manuscript     # Focused border, typography, packing and tablet checks
npm run test:wild           # Wild and paired motif studies
```

Useful generators include `npm run reference`, `npm run nouveau:previews`, `npm run photos:previews`, `npm run photos:arrangements`, `npm run gallery:previews`, `npm run wild:previews`, `npm run manuscript:previews` and `npm run tablet:previews`. `npm run benchmark` records CPU construction timings in `tmp/performance/`.

The screenshot workflow exercises live WebGL views, completed growth, bookshelf saves and previews, page-format changes, and a tablet PNG download. It is a smoke check, not exhaustive cross-browser or printer validation. The tests additionally check deterministic replay, geometry and containment, saved state, exports, worker transfer and rendering caches.

| Directory | Contents |
| --- | --- |
| `src/` | Planar growth engine, motif grammars, distance field, rendering, controls and persistence |
| `manuscript/` | Page editor, margin domain, text layout and raster export |
| `volume/` | 3D growth engine, spatial queries, plant geometry, workers and viewer |
| `experiments/` | Interactive wild motif cabinet and generated SVG/JSON studies |
| `assets/`, `photos/` | Gallery previews, extracted motifs, sampled palettes and study notes |
| `scripts/`, `tests/` | Offline generators, capture tooling, benchmarks and regression tests |
| `docs/` | Technical guide and Full HD screenshot gallery |
| `vendor/` | Local Three.js distribution and license |

See the [technical guide](docs/technical-guide.md) for rule behavior, rendering details, performance notes and modification points, and the [wild study notes](experiments/README.md) for the original motif grammars.

## Scope and limitations

The main lab grows in a **2D domain**. Relief, floating and surface wrapping change its presentation; they do not add true 3D packing or geodesic growth. The separate volume prototype uses bounded, hierarchical 3D placement with approximate reservations. Its fill percentage measures reserved ornament space, not solid petal or leaf volume.

Clearance computation and growth run on the CPU. GPU shaders display the planar field and overlays; the adaptive quadtree is diagnostic. Rendering runs on demand, while active generation uses workers or cooperative batches where supported.

Bookshelf entries are local to the browser profile and site origin. Use the same address consistently: `localhost` and `127.0.0.1` have separate collections. Clearing site data removes those saves. JSON provides portable study data, but **a user-file import interface is not implemented**. SVG exports the flat chart even when the displayed study is wrapped.

## Background and attribution

Inspired by Michael T. Wong, Douglas E. Zongker and David H. Salesin, *Computer-Generated Floral Ornament*, SIGGRAPH 1998, pp. 423–434. [Publisher DOI](https://doi.org/10.1145/280814.280948).

This is an independent exploration with original procedural artwork and simplified growth rules, not a complete reproduction of the paper. Photo-derived motifs are stylized interpretations documented in the [photo study notes](photos/motif-study.md). Three.js retains its [MIT license](vendor/three/LICENSE).

## Repository contents

The public repository includes the app, tests, required gallery assets, the vendored Three.js license and all 15 Full HD screenshots. Original reference photographs and the paper PDF remain local, as do temporary files, export bundles and generated manuscript specimens. The app runs without those files; the manuscript generators recreate the omitted specimens. See [attribution and source material](THIRD_PARTY.md) for provenance.
