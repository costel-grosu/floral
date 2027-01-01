# Illuminated pages

Open [the page editor](index.html), or visit **http://127.0.0.1:8765/manuscript/**. Editable writing occupies the clear center of a manuscript-inspired page, with growing ornament in its margins.

The public repository omits generated files in `manuscript/previews/`. Specimen paths below are local outputs produced by the documented generators. For included images, see the [Full HD gallery](../README.md#full-hd-screenshots).

## OnePlus Pad version

Open the [tablet editor](index.html?format=oneplus-pad), or choose **Page format → OnePlus Pad**. The presets use the original OnePlus Pad's [official 2800 × 2000 resolution](https://www.oneplus.com/us/oneplus-pad/specs): **2000 × 2800 portrait** and **2800 × 2000 landscape**.

The border is **140 pixels thick on every side**, equal to **7% of the screen's short dimension**. Its background and outer rule meet all four canvas edges, with no outer paper margin. Landscape keeps the same physical border thickness. Text reflows into the larger clear center.

All seven 2D motif families, four palettes, border backgrounds, packing, fullness, curves and detail controls work in this version. Flowers, stems and spacing are adapted to the thinner domain; the arrangement grows there directly. The clearance search scales with the smaller plants so companions and foliage can still occupy narrow pockets. Native image resolution does not enlarge the growth search grid.

**Download SVG** includes native width/height and format metadata. **Download tablet PNG** rasterizes the finished page at exactly the selected native resolution and excludes diagnostic overlays. Both wait for completed growth and fitting text. Color/background edits keep the current layout; changing orientation regrows it. The original manuscript format and its earlier border experiments remain in the format picker.

Generate all seven portrait specimens and a landscape example with `node scripts/build-tablet-previews.mjs`. Examples: Tablet roses (`previews/oneplus-pad-rose.svg`), Tablet hydrangeas (`previews/oneplus-pad-botanical-hydrangea.svg`), and Landscape irises (`previews/oneplus-pad-landscape-iris.svg`).

Native PNG examples can be generated locally: Portrait roses, 2000 × 2800 (`previews/oneplus-pad-rose.png`) and Landscape irises, 2800 × 2000 (`previews/oneplus-pad-landscape-iris.png`). The editor's PNG button exports your current settings and text.

## Golden wheatfield

Open the [wheatfield editor](index.html?motif=wheatfield) or choose **Golden wheatfield** in **2D motif growth**. The border grows around the writing rectangle. Poppies favor the bends. Cornflowers branch from their own stems and the wheat fills the gaps. The page uses flat petals and pointed husks with fine bristles. The dark Spruce arch in the main lab keeps its own drawing and colors.

Change **Wheat density** to add more stalks without moving the flowers. **Stem curves** also adjusts how far the ears lean. **Border background** starts on Celadon. Try Linden or Sage for a different light ground, or Spruce for the color of the arch. The paper and initial follow the **Colors** palette.

## Shared 2D motif growth

The other six studies use the same `GrowthEngine`, motif geometry, plant-specific foliage, parent selection, clearance checks and staged growth as the main Floral lab. Choose **Roses**, **Irises**, **Ginkgo**, **Hydrangea**, **Meadow** or **Flemish** from the preview cards. The last three use the detailed plant studies derived from the supplied photos.

The domain is a rectangular ring: the entire writing rectangle is excluded from the actual occupancy and distance field. Four connected stem guides adapt the lab's composed framework to the margins. They now follow seeded S-curves, with smoothly varying bend and spacing and rounded, tangent-continuous corners. Flower size, leaf reach and stage budgets are tuned for this narrower domain. Framework and focal flowers establish the rhythm; the same adaptive companions, foliage, filigree and jewels fill the remaining pockets. There are three visible size levels.

- **Flower scale** changes the size of the plants relative to the margin width.
- **Packing tightness** reduces the footprint reserved by each plant. Leaves reserve a narrower shape along their midrib, flowers reserve smaller disks, and stems use thinner footprints. The artwork can overlap outside those footprints. Zero retains the original strict spacing; higher settings regrow a tighter arrangement.
- **Visual fullness** broadens leaves across their midribs, widens axial flowers across their growth axis, enlarges round blooms, and thickens drawn stems. This repaints immediately without changing the layout or heatmap. Attachments stay fixed. Fullness is limited locally by the full drawn shape's distance from text and page edges. Foliage is painted behind flower faces, and butterflies above their host flowers.
- **Stem curves** changes the amplitude of the main meanders. Changing the variation seed also changes their bend and spacing. Focal flower locations stay near the middle of the band, with curved subsidiary stems connecting them to the meander.
- **Motif families** keeps the main flower and enables two, three or four families in total, using the lab's companion selection rules.
- **Border density** changes the initial planting rhythm and adaptive growth budgets.
- **Fine growth** offers the lab's existing **Even texture**, **Flowing rhythm** and **Free growth**. Flowing rhythm places fine details at arc-length stations on real stems; space constraints can omit beats. These are growth rules, not positional jitter.
- **Ornament detail** changes the rendered veins and petal engraving without regrowing the plants.

**New border variation** preserves the current settings and words, clears the previous border, and shows the new growth progressively. Generation normally runs in a worker. If workers cannot start, cooperative time slices keep the editor usable. Superseded jobs are cancelled. Text, typography, palette and engraving edits repaint the current layout, and the last four completed layouts are cached. No worker, timer or animation loop runs after growth finishes.

**Border treatment** offers Airy, Layered scrollwork and Dense illumination. Airy reduces planting and fine-growth budgets; Layered uses the full budget; Dense illumination uses a deeper field when the background is automatic.

**Colors** offers four coordinated red/yellow/blue variations: Lapis, coral & gold; Garnet, cobalt & honey; Terracotta, indigo & ochre; and Periwinkle, rose & moon gold. Shared 2D motifs use distinct colors for whole flower families, keeping their petal shading and engraving. Roses and poppies carry red, irises blue, and companions supply contrasting reds, blues or gold. Hydrangea heads and smaller sprays combine blue and pink. Foliage and terminal buds remain green; swallowtails retain cream wings, dark markings, blue spots and red eyespots. These are coordinated painting choices, independent of the growth seed.

**Border background** adds a continuous colored field beneath the ornament in all three growth modes. **Match the treatment** uses a tinted margin, or a deep field for Dense illumination. **Tinted margin**, **Deep color** and **Plain parchment** override that choice. Colors follow the selected palette, while the writing area keeps its original paper. Flower and foliage brightness adapts to dark fields. Background and palette edits repaint without restarting growth, and both are included in SVG downloads and printing.

**Inspect the growth** can overlay the packing footprints and clearance heatmap. The field measures distance to the smaller footprints, so it can remain positive under the visible edge of a leaf or petal. These are inspection overlays only: SVG downloads and printing omit them. Inspection does not regrow the border, and no diagnostic animation runs at idle.

## Earlier border experiments

**Growth mode → Ordered repeats** retains the original repeating border with matching corners and its heavier spiral, knot and foliage treatments. **Free margin experiment** retains the separate generator previously called Organic growth. These offer Garden margin, Gilded braid, and Ivy & birds. Gilded braid uses ribbons and knots; Ivy & birds uses woody ivy, lobed leaves, berries and perched birds.

Their **Layer overlap** control broadens ornaments; the free experiment also keeps its **Wildness** control. These controls are hidden for shared 2D growth, which uses the lab's own collision and spacing rules. All modes preserve the writing area.

## Text and export

Edit the title and body, including paragraph breaks. **Text & spacing** exposes letter size, leading, gently justified or ragged alignment, and the illuminated initial. Body lines wrap beside the initial's reserved box.

If the passage or title does not fit, the editor shows the unplaced text and disables SVG download and printing. **Fit text to this page** searches readable size/spacing settings; it never shortens or rewrites prose. Export and printing also wait for growth to finish. Print CSS guards the browser's print shortcut against incomplete pages.

**Download SVG** preserves actual text elements and stores complete page settings in metadata. The SVG can be opened in a vector editor. The font stack uses local Georgia, Palatino Linotype, then a serif fallback. The live editor measures text with `Canvas.measureText` using the same font settings. **Print page** uses an A4 layout. No external fonts or services are required.

## Implementation and verification

`motif-growth.js` defines the margin domain, framework, scale, budgets and final painting. `margin-guides.js` constructs the smooth meanders. `src/packing.js` produces independent placement footprints; the same footprints are used by both rasterization and placement checks. The growth engine's optional `packingTightness` setting defaults to zero, preserving the main lab's existing behavior and serialized references. Full rendered geometry still controls hard domain containment. An optional `containsInset` hook lets Nouveau, filigree and butterfly placement handle a domain with an interior hole. Fine-growth budgets can be supplied by the domain adapter. Motifs use the shared `motifGeometry`, with attachment-preserving expansion at render time; stems use shared tapered outlines. Stems that wrap an inside corner are partitioned into contiguous outline spans, keeping their original taper and joins while excluding writing.

`motif-worker.js` uses the shared generation-progress protocol. `main.js` uses the existing `QuickGenerator`, which now accepts an engine factory. Progress is applied to an existing margin engine so the text exclusion domain is preserved. `page.js` handles text, normalization, background bands and SVG; its synchronous builder also supports offline generation. `colors.js` assigns flower families to coordinated pigments and retains shade differences, with cached color conversions. The browser always supplies its progressively built border to avoid blocking on synchronous generation. `ornament.js` and `organic.js` retain the earlier grammars.

`npm run test:manuscript` runs `tests.mjs`, `motif-tests.mjs`, `packing-tests.mjs` and `tablet-tests.mjs`. Checks cover all six motif families, all seven stages, excluded text, exact filled/stroked bounds, real parent attachments, shared motif geometry, three scales, rhythmic fine growth, density/scale extremes, deterministic replay, and actual worker progress/completion equivalence. Color checks measure visible red, blue and gold fills across all six families, four palettes and light/deep fields, and verify that repainting preserves every geometry point and the growth state. Background checks cover text exclusion, frame ordering and export metadata in all growth modes. Tablet checks cover exact border thickness, all four screen corners, native portrait/landscape dimensions, narrow-domain growth, text reflow, PNG dimensions and export resource cleanup. Packing checks measure actual inter-element painted overlap, verify available clearance beneath decorative artwork, preserve flower/leaf attachment points, compare field rebuilds, and check substantial seeded curve variation with tangent-continuous corners. Controller checks cover progressive clearing, format switching, palette/background/fullness/diagnostic repaints, packing/curve regeneration, export/print safeguards, cancellation and idle timers. Earlier geometry and typography checks remain.

Generate specimen SVGs with `node scripts/build-manuscript-previews.mjs`. For example:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/render-page-svg.ps1 -InputSvg manuscript/previews/motif-iris-lapis.svg -OutputPng manuscript/previews/motif-iris-lapis.png -Scale 1
```

The offline rasterizer uses local GDI fonts and conservative approximate line wrapping. Its typography can differ from live browser SVG. Automated controller and worker checks, and offline previews, do not substitute for live browser or printer inspection.

Shared-growth specimens: Roses (`previews/motif-rose-lapis.svg`), Irises (`previews/motif-iris-lapis.svg`), Ginkgo (`previews/motif-ginkgo-lapis.svg`), Hydrangea (`previews/motif-botanical-hydrangea-lapis.svg`), Meadow (`previews/motif-botanical-meadow-lapis.svg`), Flemish (`previews/motif-botanical-flemish-lapis.svg`).

Packing comparisons with the same seed and curved framework: Open spacing (`previews/packing-rose-open.svg`), Tight packing and full artwork (`previews/packing-rose-full.svg`), and Iris packing footprints (`previews/packing-iris-footprints.svg`).

Color and background studies: Garnet roses on a tinted margin (`previews/color-rose-garnet.svg`), Irises on a deep blue field (`previews/color-iris-deep.svg`), and Hydrangeas at night (`previews/color-hydrangea-night.svg`).

Earlier comparisons: Layered garden (`previews/floral-lapis-layered.svg`), Illuminated braid (`previews/braid-garnet-illuminated.svg`), Layered ivy & birds (`previews/birds-verdigris-layered.svg`), Free garden (`previews/floral-lapis-organic.svg`), Free ribbons (`previews/braid-lapis-organic.svg`), and Free ivy & birds (`previews/birds-lapis-organic.svg`).
