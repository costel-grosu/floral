# Floral study: technical guide

An exploratory Three.js lab for procedural ornament. The main lab grows a planar layout that can be raised into relief or wrapped onto a surface. A separate [full 3D prototype](../volume/) fills a chosen container with flower and plant motifs at three scales. Both rule engines use plain geometry with no renderer dependency.

This guide preserves the detailed growth rules, rendering notes and regression coverage. Start with the [project overview](../README.md) for setup and screenshots.

## Run

From the repository root:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Open http://localhost:8765. Three.js 0.180.0 is vendored locally, including its MIT license; no npm install or build step is needed. WebGL 2 is required. To restore vendor files, run `python scripts/fetch_three.py`.

Rendering runs on demand: edits, camera interaction and resizing request a frame. Orbit damping continues briefly after a gesture, then stops. The animated growth scheduler runs only while **Grow** or **Build complete study** is active. **New random growth** uses a background worker and streams committed additions into the drawing; its worker terminates on completion or cancellation. With no generation active, a finished or paused study has no recurring animation callbacks.

Growth updates reuse existing artwork and support geometry. Only new events and stems whose attachment width changed are rebuilt; both planar and curved pieces are combined into material batches. The cache holds the current view and releases obsolete buffers on reset or view changes. Selection has its own overlay, and heatmap controls update shader uniforms while retaining their mesh and texture. Field pixels upload only when the distance field changes.

## Explore

- Click **New random growth** at the top of the controls to generate an entire fresh image from the current arrangement, size, density, motif families and filigree settings. It retains placed seed points, palette, surface, lighting treatment, detail and camera. The canvas clears immediately, then committed elements appear progressively. The same button cancels generation and leaves the partial drawing available to continue with **Grow**. Updates reuse existing event geometry and are throttled to leave time for interaction. Browsers without module workers use short cooperative batches with the same progressive display.
- The app opens with a finished flowers-and-leaves composition in a narrow, 65%-width arch. **Restart from seed** lets you replay its growth; **Load finished reference study** restores it immediately. Select another arrangement, then use **Build complete study** to run its stages in small batches. Grow animates more slowly; Pause interrupts either mode.
- Choose from 22 arrangements grouped under **Art Nouveau**, **From photos**, **Wild studies** and **Paper**. Selecting a card grows that design. Browsing a group leaves the current drawing unchanged. The field studies open on a 2× canvas with a preset seed. Other arrangements retain the current canvas size.
- **Shuffle colors**, beside the pinned growth action, gives the existing artwork a coordinated palette. It draws from related flower/foliage color families with controlled hue and brightness variation, retaining contrast on light or dark grounds. **Original** restores the motif's original colors. Shuffling changes no growth geometry, seed or camera; it recolors cached materials, including complementary back faces. The palette persists through new growth, bookshelf saves and JSON/SVG export.
- **Plan / Orbit / Bas-relief / Floating**, above the canvas, combine camera and depth treatment in one control. **Surface mapping** and **How growth works** are closed disclosure sections for surface wrapping, algorithm steps and diagnostic overlays.
- **Canvas size** expands the actual layout from 1× to 3× in both dimensions, keeping motif sizes fixed. At 2× there is four times the area for growth; the grid, SVG export, paper and camera cover the full enlarged domain. **Fit canvas** reframes it, and zoom still allows close inspection of individual motifs.
- **Fill density** controls the growth budgets. The decorative Art Nouveau studies have separate large, medium and tiny motif stages, with live counts under **Three scales**. **Motif families** selects two to four principal families; tiny florets and seed clusters add the smallest scale.
- **Golden wheatfield** and **Windswept meadow** share seed 7. The first uses Spruce with a dense stand of wheat, the second uses Ivory with lighter wheat. **Poppies & cornflowers** starts on seed 5 with Botanical branching. Switch backgrounds without rebuilding, or choose **Hide wheat and foliage** to inspect the drawing underneath. **Flowers, wheat and foliage** shows actual and requested totals. **Per area** scales a species relative to the 176 × 260 panel. Narrow panels, large motifs and restricted crossings can limit placement.
- **Filigree** has three treatments for Art Nouveau studies. **Even texture** (the default) uses matching curl sizes, a consistent gap between curls, and smaller, evenly spaced accents. **Flowing rhythm** attaches curls at regular intervals along established stems and groups tiny flowers into sprigs. **Free growth** retains the original pocket-filling rule. Switching treatment rebuilds a finished study; the choice is saved in the bookshelf and JSON export.
- **Motif detail** adds engraved contours and veins, or finer ornate hatching, to every flower and leaf type. It changes the drawing and relief geometry without regenerating the layout; SVG export includes the chosen detail.
- **Save to bookshelf**, on the right, keeps the current combination with an optional name. Click a saved cover to expand its preview, then **Open on canvas** to restore the layout, growth settings, palette, surface, relief, detail, diagnostics and camera. Unfinished studies reopen paused and can continue growing. Each save creates a separate version; you can rename entries, remove them, or undo the last removal.
- Use **Next stage** to stop adding large structures and move to the next motif family. Automatic transitions occur at stage budgets or when no eligible targets remain.
- Grow/pause or step one accepted growth event.
- Advance one algorithm phase to inspect measure, choose, propose, and commit/reject.
- Toggle the GPU heatmap, gradient arrows, contours, candidate circles, proxies, and adaptive cells.
- Change the boundary or width to restart with a default seed. Canvas size, motif scale, fill density and family-count edits automatically rebuild a finished or running study; a paused, unfinished study stays paused. Motif scale and density edits retain the current seeds.
- Place additional seeds. Click a vine to inspect its parent, target, handedness, radius, and leaves.
- Orbit the scene, or choose **Render onto → Ceramic vase / Möbius strip**. The growth layout remains planar; the display geometry follows the chosen surface.
- Export JSON with parameters, parent relationships, rule names, stages, geometry, and relief settings. SVG and Three.js share arc-length stem taper and motif silhouettes; relief uses tapered round stems. Both draw supporting stems beneath flowers. User-file import is not implemented yet.

The bookshelf uses browser storage and survives page reloads at the same site address. It is local to that browser/profile and origin (for example, `localhost` and `127.0.0.1` have separate collections); clearing site data removes it. JSON export provides a portable copy. On smaller screens the shelf moves below the workspace. Its covers use a snapshot of the rendered view; if image capture is unavailable, the saved layout gets a flat SVG preview instead. Browsing the shelf does not create another live renderer or an animation loop.

Each randomized image has a deterministic numeric variation seed, retained in saved studies and JSON. **Restart from seed** reproduces that variation, and changing a setting keeps its seed. A zero/missing variation seed retains the original layouts, including the bundled reference. Random variations change candidate priority and gently sway the authored Art Nouveau stems or vase anchors; they keep the selected palette, motif size hierarchy and collision rules. Changing growth settings, loading a saved study or restarting cancels any pending background result.

Under **Choose your motifs → From photos**, separate **graphic** and **detail** preview cards generate the Hydrangea, Meadow and Flemish arrangements. Detail cards use richer florets and petals; both forms use plant-specific foliage and start with the sampled palettes. The chosen form remains part of the arrangement key, so random growth, JSON and the bookshelf preserve it. Shuffled palettes are generated interpretations, separate from the original sampled colors.

The Meadow swallowtail (**coada rândunicii**) has pointed forewings, scalloped hindwings, paired long tails, dark bands and small blue/orange accents derived from the reference. Both interpretations share the wing anatomy; the detail slider adds deliberate veins and margin lines. Wing and ink color roles keep the markings legible when palettes change. Hydrangea uses the same butterfly as a supporting motif.

Butterflies are visitors to existing large inflorescences. They perch on or hover close to a real head/spike, face toward its silhouette, and have no stalks or plant descendants. A host without enough room receives no butterfly. Visitor layers sit above the host in flat and raised views; the host association survives growth progress and saved studies.

Directional flowers connect at their actual bases. Meadow spikes continue along the arriving stem, and tulip cups, clustered sprays, bells, buds and seed sprigs use their own attachment offsets. The final stem segment blends into the flower axis while retaining its chosen center. This applies to newly generated growth; opening an existing saved drawing retains its recorded geometry.

The **photo motifs & color studies** link still opens [the extraction sheet](../photos/derived/motif-sheet.html). [The study notes](../photos/motif-study.md) document source features, palette sampling and scale roles. The botanical versions suggest plant architecture through supporting stems, grouped inflorescences and attached leaves. They are stylized interpretations of the photographs; the original photos are preserved.

## Arrangements

| Preset | Rule behavior | Basis |
| --- | --- | --- |
| Flower chains | Flower centers connect by straight stems; sufficiently long stems add a midpoint leaf | Appendix A, Figures 15–16 |
| Flowers & leaves | Vines, connected blossoms, attached/floating leaves, then paired accents | Figure 10 reconstruction |
| Willow branches | Curved stems with alternating lanceolate leaves | Figure 11 reconstruction |
| Red vase ornament | Planned alternating flowers, connecting curves, hooks, then smaller curls and teardrops | Figure 9 reconstruction |
| Curling vines | The original spirals and small leaves | Existing exploratory prototype |
| Wheatfield | Poppies and blue cornflower sprays with optional wheat and foliage | Original Art Nouveau study |
| Lilies & harebells | Three pink lilies and four hanging sky-blue bells on paired stems with recurved leaves and gold scrolls | Original Art Nouveau study |
| Iris arabesque | Asymmetric whiplash stems, violet irises, sword leaves and brass companion lines | Original Art Nouveau study |
| Ginkgo nocturne | Mirrored fan canopy, radiating veins, jade foliage and gold scrollwork on dark teal | Original Art Nouveau study |
| Rose lattice | Interlacing ogee stems, cupped coral roses, olive leaves and adaptive curls | Original Art Nouveau study |
| Hydrangea garden / botanical | Blue-violet floret heads, branching supports, broad foliage and smaller companion florets | Local hydrangea reference |
| Butterfly meadow / botanical | Axial lilac flower spikes, striped butterflies, lanceolate leaves and fine sprays | Local butterfly reference |
| Flemish bouquet / botanical | Striped tulip cups, fringed poppies, layered flowers and teal foliage | Local floral print |
| Tidal lanterns | Water lilies, perforated pods, split pads and visiting dragonflies | Original aquatic study |
| Pomegranate cabinet | Hanging crowned fruit, cut interiors, glossy foliage and calyx flowers | Original orchard study |
| Moon fern | Fungi, feathered fronds, curled croziers and visiting moths | Original woodland study |
| Bamboo & moon orchids | Jointed vertical canes with narrow leaf fans, beside separate arching orchid shoots | Original paired study |
| Tulips & checkered bells | Upright cups and broad strap leaves, paired with hooked fritillaries and narrow foliage | Original paired study |
| Acer & golden chrysanthemums | Branching lobed maple leaves and paired samaras, with chrysanthemums on separate stems | Original paired study |

At scale 1, the appendix preset uses radius 3 flowers, maximum stem length 10, and length 3 leaves when stems exceed 8. We additionally validate stems and leaves against the panel and existing occupancy. The other presets reconstruct described growth principles with new motif artwork; the paper does not publish their complete rule source. Budgets, curve control points, palettes, and spacing are editable prototype choices, not recovered author parameters.

The reference preset emphasizes the paper's visual hierarchy: tangent-aligned stems, larger blue flowers, smaller rosettes with internal curls, broad curved leaves, and fine paired accents. Parent selection considers forward direction and branch tips. A continued tip retains the child's stem width instead of tapering to a disconnected stub. Flowers have controlled size variation. The vase adds a separate `filigree` stage with smaller motifs and finer clearance sampling.

The initial study is bundled in `src/reference-study.js` so loading the page does not wait for growth. Rebuild it after changing layout rules with `npm run reference` (or `node scripts/build-reference.mjs`). The composition regression checks that restarting it produces the same serialized study.

The wheatfield grows through **framework → poppies → cornflowers → wheat → foliage**. The frame is the only planned geometry. Each flower grows from a separate seed or branches from its own species using the current distance field. **Botanical** favors high forks on cornflowers. **Free curves** allows lower branches. **Windswept** adds a shared curve, emphasizes the first poppy and draws smaller flowers into groups. When stems can cross, finer stalks can grow behind the first stand of wheat. Changing a later layer preserves the flowers. Motif detail changes the engraving independently.

The other Art Nouveau and photo studies grow in seven stages through **framework → blossoms → leaves → companions → foliage → filigree → jewels**. Each framework is a small authored plan of cubic curves, inset frames and fine companion lines. Branch origins snap to their parent curve; large blossoms occupy selected endpoints. Structural foliage gets space before medium bells, starflowers, ribbed seedpods or palmettes. Small scrolls and finally tiny florets or berry clusters grow into available pockets inside the frame.

Foliage now follows the plant on the supporting branch. Irises carry sword blades with parallel veins; roses carry five-leaflet compound leaves on a visible rachis; ginkgo has notched fans with radiating, forked veins. Bell stems carry softer heart-shaped leaves. Hydrangea uses broad serrated pairs, buddleia uses narrow paired blades, tulips use long wavy straps, and poppies use divided lobed leaves. Both Graphic and Botanical photo forms share this structure. The adaptive filler and miniature scroll leaves inherit the same identity. These are stylized interpretations; saved studies retain their stored leaf outlines.

The three scales are explicit in the data (`scaleTier`), with typical radii of 8–11 units for focal flowers, 2.8–4.8 for medium companions, and 0.9–1.55 for tiny motifs, all multiplied by **Motif scale**. Family variety is independent of this size hierarchy. Budgets grow with canvas area, and larger canvases also try additional focal flowers among the adaptive companions. A large flower that cannot fit falls back to a medium companion. **Fill density** adjusts the adaptive budgets; it does not enlarge the canvas or motif silhouettes.

Even texture limits scroll radii to 1.8–2.6 units at the standard motif scale and leaves at least 1.25 units between their enclosing circles. Curl direction is coordinated on each side of the panel, each curl can continue only once, and chains stop after two curls. Tiny accents use 0.9–1.12 unit radii, a minimum 3.7 unit center spacing, and locally repeated families. The distance field still chooses open pockets, so these spacing rules soften the texture without imposing a visible grid. Flowing rhythm instead samples guide arc length, retains source tangents and assigned sides, and skips blocked attachment points. Its fine ornaments cannot become new guide stems. Existing saves without a filigree setting reopen with Free growth; their stored artwork is retained.

The framework intentionally permits decorative crossings. Subsequent leaves and curls use the normal occupancy checks; this combines an authored composition with adaptive growth rather than claiming that a fully unconstrained rule discovered the design. Extra seeds affect occupancy, but do not move the planned framework. All three studies support the existing phase controls, heatmaps, relief, curved surfaces, SVG and JSON exports.

**Wild studies** provides six coordinated compositions with original motifs. These use bounded staged plans with their own motif-disk reservations and attached plant stations. Fill density, motif families, scale, canvas size and seeds remain active; the filigree-treatment control is disabled because their fine structure is authored separately. Larger canvases add focal forms. Dragonflies and moths are hosted visitors with no plant stems. Browse the [interactive motif cabinet](../experiments/) for isolated forms, palettes and editable SVG/JSON studies; see [its notes](../experiments/README.md) for the grammar and modification points.

The three paired studies have distinct plant structures and palettes: jade bamboo with pearl orchids, rosewater tulips with checkered fritillaries, and ember-colored Acer foliage with golden chrysanthemums. Bamboo nodes and narrow fans belong to jointed canes; orchid flowers and broad leaves grow on separate shoots. Upright tulip cups contrast with nodding bells. Maple leaves and winged samaras share woody forks while chrysanthemums have their own stems and lobed foliage. Setting **Motif families** to two keeps each central pairing; higher values introduce supporting buds and seed forms. All three retain large, medium and small elements.

## Relief and floating modes

Choose **Bas-relief** or **Floating** in the view control above the canvas, then adjust **Relief height** under **The canvas**. The camera switches to an oblique view and remains freely orbitable. Leaves bend along their length; flowers have raised, beveled layers; stems become rounded tubes. A warm key light, cool fill, and ambient hemisphere light illuminate rough surfaces, with a filtered shadow map on the panel.

These are render-only 2.5D treatments. Both modes use the same planar growth decisions and collision proxies, and retain the original layout when toggled. Floating mode raises the complete ornament farther from its support. This does not yet solve 3D packing or collisions between raised elements.

Turn the panel over in **Orbit view** to see a negative of the artwork, paper and background. The reverse reflects the geometry and directional lights about the middle of the paper. It samples the studio environment in the corresponding front direction, so a moving gold highlight becomes a moving dark patch. Textured and lit materials invert display RGB after shading, tone mapping and color conversion. Solid unlit paints use the equivalent cached RGB complement. The two sides share mesh buffers, textures and picking IDs. The second Möbius face inverts its own local shading and uses the same painted ground. SVG exports keep the front colors.

Flower whorls use separate depth layers, with petal thickness and bevels constrained to fit between layers. Petals within a whorl occupy disjoint angular sectors and share one height, eliminating the staircase around dense flowers. The blue flower uses one connected, two-lobed silhouette. Curved flower caps are subdivided before bending so differently triangulated parts do not cross. Outlines sit above the bevels and render after the solids without writing depth. The standard camera uses a 10–650 clipping range; enlarged canvases scale this range and the flat drawing's depth separation together. Relief height remains independent of canvas size.

## Curved display surfaces

Expand **Surface mapping**, then choose **Render onto → Ceramic vase** or **Möbius strip**. The same study wraps in repeated panels; **Pattern repeats** adjusts the number of copies. Surface changes preserve the layout, selected growth event, and growth state. Plan and orbit views frame the object, and the camera remains freely rotatable. The vase has an inner wall, open mouth, rim and foot. The Möbius band has a thin edge and ornament on both faces.

All three depth treatments work on these surfaces. Ornament meshes are subdivided before bending and relief offsets follow the unit surface normal. For the Möbius parameterization, `(u=1,v)` joins `(u=0,1-v)` and reverses the normal; the two offset faces consequently join each other. Repeated panels retain their original margins. This is a chart-based rendering experiment, not seamless growth across joins or a geodesic layout algorithm. Motifs stretch with the surface parameterization, especially around the vase neck.

The heatmap, gradient arrows, contours, collision proxies and adaptive-cell overlay follow the surface. They still describe distances in the original flat layout, not surface-geodesic clearance. **Show surface grid** exposes the deformation. Clicking any repeated motif selects its original event; adding a seed edits the shared flat study. JSON export includes surface and repeat settings; SVG exports the flat chart.

Shared surface vertices are compacted, and copies are combined by material to limit draw calls. Each triangle retains its growth event ID for picking. Rendering remains on demand, with no recurring frames at idle. Changing a dense relief or its repeat count rebuilds the bent meshes and can take longer than changing the flat view. On curved surfaces, the relief slider applies when released to avoid repeated rebuilds during a drag.

## Illuminated text pages

Open **Text pages** in the lab header or [the page editor](../manuscript/) at **http://127.0.0.1:8765/manuscript/**. Its default **2D motif growth** uses the actual Floral lab engine in a page-margin domain, with the writing rectangle excluded from the clearance field. Pick **Golden wheatfield** for a Celadon border of poppies, cornflowers and bearded wheat. The page uses independent stems that turn around a rounded rectangle. Its **Wheat density** control changes the later growth without moving the flowers. **Roses**, **Irises**, **Ginkgo**, **Hydrangea**, **Meadow** and **Flemish** use a connected framework and the seven decorative growth stages.

Adjust **Flower scale**, **Motif families**, **Border density**, and the existing **Even texture / Flowing rhythm / Free growth** rules. **Packing tightness** reserves smaller growth footprints so drawn plants can overlap. **Visual fullness** broadens their artwork immediately without regrowing it, while preserving attachments and text clearance. **Stem curves** controls seeded S-curves connected through rounded corners. **Inspect the growth** overlays the footprints and heatmap; these guides are omitted from exports and printing. **New border variation** clears the border and grows it progressively in a worker, with a cooperative fallback. Text, palette, engraving, fullness and inspection edits reuse the current layout. Completed layouts are cached, and idle pages have no running worker or timer loop.

**Border treatment** offers **Airy**, **Layered scrollwork** and **Dense illumination**, which adds colored margin panels. **Ordered repeats** and the earlier **Free margin experiment** remain available under Growth mode, with Garden margin, Gilded braid and Ivy & birds. Their overlap and Wildness controls appear only where applicable; shared 2D growth uses the lab's own spacing rules.

The border stays outside a reserved writing area, and body lines wrap around the initial's own box. Overflow is visible and retains the unplaced text; incomplete pages cannot be downloaded or printed. **Fit text to this page** adjusts typography without rewriting the passage. SVG export keeps real text and page settings; printing uses an A4 layout. The editor has no idle animation loop. See [the manuscript notes](../manuscript/README.md) for text measurement, font fallbacks and preview limitations.

## Full 3D growth prototype

Open [the volume study](../volume/) at **http://127.0.0.1:8765/volume/**, or use **Explore full 3D growth** in the planar lab. Choose an **ellipsoid, sphere, box or cylinder**, its size, a fill target and the enabled motif families. Each of the **large, medium and fine** tiers has separate amount, detail and variation controls. **Generate** repeats the current seed; **New random growth** starts a fresh seed with the current settings. Drag to orbit, scroll to zoom, and use **Fit volume** to reframe it. JSON export includes the study and current view.

The **Theme** presets translate the motifs derived from your photos into coherent spatial compositions. **Hydrangea garden** uses clustered blue-violet florets and broad serrated leaves; **Butterfly meadow** uses lilac spikes, narrow paired leaves and sparse butterfly accents; **Flemish bouquet** combines striped ivory cups, rust poppies and teal foliage. Each preset coordinates its palette, dominant and supporting families, guide-stem rhythm, density and pose rules. **Custom botanical mix** retains the general family choices and Botanical / Art Nouveau model styles.

Growth begins with visible spanning stems. Large forms attach to that framework, secondary branches grow from the established structure, and fine flowers and foliage attach last. Every branch belongs to the rooted hierarchy. Per-tier random streams keep earlier tiers unchanged when fine settings change. Detail adds actual petal whorls, florets, leaflets, lobes and veins. They remain real spatial forms when the camera orbits, with complementary petal and leaf undersides.

**Flower orientation** offers **Upright**, **Twofold · opposed sides** and **Radial outward**. Upright gives the plants a shared upward direction. Twofold uses opposed facing directions on the two sides of the volume; it controls orientation rather than mirroring the plant positions. Radial faces outward around the volume's fixed vertical axis. Cups and spikes retain appropriate upward or stem-following tilt, with restrained variation and matching foliage frames. Photo themes start in Radial outward; orientation never follows the camera.

**Open space** reserves a central column or twin columns, with adjustable width; **None** allows the full container. These regions constrain growth, including stem segments and ornament bounds. **Look inside the growth** exposes the boundary and openings, the spanning framework alone, the full branch structure and a movable clearance slice. Collision queries use sparse spatial structures rather than a dense 3D field. Work is bounded, so difficult shapes and crowded settings can stop below the requested fill. Reported coverage measures ornament-sphere reservations against estimated usable volume after the openings; it excludes stems and is not solid leaf/petal volume.

Growth and mesh construction run in a short-lived worker, which transfers material-batched geometry at the framework, large, medium and completed stages. Cancellation leaves the latest visible stage. Changing the palette recolors existing geometry. Rendering stops when the camera settles. This is an original exploratory 3D extension. Run `npm run test:volume` for geometry, spatial index, scheduler, controller, actual-viewer and worker checks; see [the volume README](../volume/README.md) for methods, work limits and modification points. The existing bookshelf remains part of the planar lab.

## Architecture and modification points

| File | Responsibility |
| --- | --- |
| `src/engine.js` | Panel geometry, raster occupancy, distance transform, candidate selection, procedural curl rule, commit/exclude loop |
| `src/parent-index.js` | Incremental spatial grid for exact attachment-point ranking |
| `src/point-neighborhood.js` | Exact nearby-rejection queries without scanning the full exclusion list |
| `src/arrangements.js` | Named rule families, staged composition, planned targets, sampled Bezier leaves |
| `src/curves.js` | Shared cubic curves and leaf silhouettes |
| `src/nouveau.js` | Art Nouveau plans, three-scale placement, companion flowers, fitted foliage and adaptive scrolls |
| `src/field-growth.js`, `src/wheatfield.js` | Seeded meadow growth, species branching, wheat, palettes and flower motifs |
| `src/nouveau-motifs.js` | Focal blooms, companion flowers, tiny florets and clusters, petal layers and study palettes |
| `src/lily-motifs.js` | Layered lily petals, harebell lobes, stamens and the evergreen palette |
| `src/photo-motifs.js` | Six graphic motifs, botanical-variant dispatch and three sampled palettes |
| `src/photo-botanical.js` | Richer clustered florets, axial spikes, layered flowers and structural leaf models |
| `src/swallowtail.js` | Shared swallowtail wing anatomy, tails and markings with distinct wing/ink palette roles |
| `src/butterfly-visitors.js` | Inflorescence hosts, perched/hovering poses and insect-only placement constraints |
| `src/wild-motifs.js` | Aquatic, orchard and woodland vector motifs, palettes and the combined Wild motif registry |
| `src/wild-arrangements.js` | Bounded three-scale plans, real basal joins and hosted insect visitors |
| `src/paired-motifs.js` | Bamboo/orchid, tulip/fritillary and Acer/chrysanthemum silhouettes, detail and palettes |
| `src/paired-arrangements.js` | Separate plant structures, jointed canes, hooked bells, woody forks and three-scale paired growth |
| `src/foliage.js` | Plant-specific blades, compound rose leaves, venation and flower-to-foliage identity |
| `src/flower-support.js` | Flower-specific basal attachment points and smooth terminal stem alignment |
| `src/photo-arrangements.js` | Graphic/botanical photo presets and composed plant frameworks |
| `src/filigree.js` | Regular guide attachments and flowing sprigs; bounded branch eligibility for even texture |
| `src/motifs.js` | Shared vector motifs and SVG drawing export |
| `src/embellishments.js` | Inset contours, branching veins and hatching for every motif, preserving the filled silhouettes |
| `src/strokes.js` | Shared stem width profile and vector ribbon outline |
| `src/geometry.js` | Shared bounds for generated static meshes, without duplicate extent scans |
| `src/surfaces.js` | Vase and Möbius parameterizations, subdivision, normal offsets and repeated mesh batching |
| `src/relief.js` | Render-only height profiles, bent/beveled motifs and rounded stems |
| `src/reverse-artwork.js` | Display-RGB color complements and cached reverse-side objects sharing the front buffers |
| `src/scene.js` | Three.js geometry, camera interaction, picking, GLSL visualization |
| `src/spatial-tree.js` | Dimension-independent adaptive scalar-field inspection: four children in 2D, eight in 3D |
| `src/main.js` | Controls and inspectable phase progression |
| `src/variation.js` | Stateless seeded layout variation and fresh variation IDs |
| `src/palette.js` | Coordinated palette generation and stable color-role mapping for display and export |
| `src/generation-task.js` | Build initialization, append-only progress and resumable partial studies |
| `src/generation-worker.js` | Background complete-study generation with committed event deltas |
| `src/quick-generator.js` | Worker lifetime, cancellation, stale-result protection and cooperative fallback |
| `src/bookshelf.js` | Saved-cover shelf, expanded previews, rename, reopen and removal with undo |
| `src/study-library.js` | IndexedDB storage with atomic cover/study writes and lightweight thumbnail listings |
| `src/saved-study.js` | Detached editable snapshots, resumable growth state and image-preview encoding |
| `src/reference-study.js` | Generated completed starting composition |

To change an arrangement, edit its function in `src/arrangements.js`; the original spiral remains in `makeProposal()` in the engine. `stageLimit()` controls how much space each stage gets before moving on. To change where growth goes, edit candidate ranking in `measure()` and parent selection in `parents()`. Change motif artwork in `src/motifs.js`, and depth shaping in `src/relief.js`. The GLSL fragment shader in `updateField()` controls heat colors, contour spacing, and gradient arrows.

The field is an unsigned distance to occupied cells, not a potential energy or growth velocity. Arrows visualize its numerical gradient, not a rule that vines follow. The field is a snapshot: after Commit it is stale until Measure runs again. The baseline uses a two-pass 8-neighbor chamfer transform; clearance and collision checks are approximate at the grid resolution. Flowers use disk proxies, new leaves use filled sampled outlines, and the original spiral leaves retain disk proxies. Text pages optionally contract those proxies with **Packing tightness** while rendering broader artwork independently; the heatmap therefore remains usable beneath decorative petal and leaf edges. The default engine has zero tightness and keeps its original behavior. Attachment zones intentionally permit contact with parent geometry. Same-event decoration may touch its stem. This is an exploratory layout engine, not robust CAD collision geometry.

Occupancy is cached between events and only new elements are rasterized. Resetting, adding a seed, or changing grid resolution rebuilds the mask. Fine stages rebuild at smaller cells (0.65 for accents, Art Nouveau filigree and jewels; 0.48 for vase filigree, unless the base grid is already finer). Distance transforms still run on the CPU over the full current grid. Tests compare incremental results with a complete rebuild.

The distance transform skips cells already at zero and writes only successful neighbor relaxations. It preserves the original relaxation order and Float32 rounding, including the exact reference composition. Temporary pieces that will be bent and batched do not recalculate bounds or transform normals that will be replaced; the final visible geometry receives its own bounds.

Parent attachment samples use an incremental spatial grid. An expanding search stops only when a conservative score bound proves that unvisited cells cannot improve the best eighteen, preserving original tie ordering. Parent eligibility is cached per event and stage. Rejected regions use exact circular queries over a sparse grid during field measurement, and mark candidate eligibility incrementally between measurements. Curved-support tessellation uses normalized chart dimensions so a larger planar canvas does not over-subdivide the same physical vase. These optimizations preserve the bundled reference's exact replay.

The final small-flower stages may spend time testing placements that fail in crowded gaps. Finer grids and repeated clearance measurements also cost more than earlier stages. A local 2× Iris study (seed 24680, detail 2, even filigree) fell from 20.9 to 10.0 seconds after the search changes, producing exactly the same 645-event drawing. This is a CPU growth measurement; rendering detailed relief and wrapped surfaces adds separate work.

## GPU and adaptive space

Clearance computation and growth currently run on the CPU. The field uploads as a packed 16-bit distance texture; GLSL performs coloring, contours, and central-difference gradient arrows. Toggling these views does not alter the growth decisions. No claim of GPU-accelerated search or distance computation is made.

The quadtree overlay samples the reference field. It demonstrates coarse cells in open space and finer cells near geometry; it does not yet replace the dense grid or drive growth. Its zero-valued cell pruning is heuristic and can miss subcell features. Do not use this diagnostic tree as a certified collision structure. The generic subdivision also runs in 3D and is tested for domain coverage there.

Ornament mapped onto a surface still grows in the planar domain; intrinsic surface growth would need surface-aware distance and tangent transport. The separate volume prototype now uses sphere and stem-capsule queries with a sparse spatial index, connected growth and reserved empty columns. An adaptive octree could provide another search strategy for that engine. Godot/C# can consume equivalent plain data, but would need its own renderer and a port of the numeric engine.

Dense volumes are not automatically prohibitive. A single 32-bit scalar field requires 8 MiB at 128 cubed, 64 MiB at 256 cubed, and 512 MiB at 512 cubed, before scratch buffers, masks, gradients, or mipmaps. Slices are cheaper to visualize than full ray marching; sparse trees reduce storage only when the field admits useful coarse regions. GPU rendering and adaptive CPU storage can coexist.

## Paper and scope

Reference: Michael T. Wong, Douglas E. Zongker, David H. Salesin, *Computer-Generated Floral Ornament*, SIGGRAPH 1998, pp. 423-434. [Publisher DOI](https://doi.org/10.1145/280814.280948), [author-hosted PDF](https://grail.cs.washington.edu/wp-content/uploads/2015/08/Wong98.pdf).

This is an independent, simplified exploration, not a faithful reproduction of all paper rules. In particular, it recomputes a chamfer field, samples ridges, tries procedural spiral connections, and uses an approximate exclusion radius. It does not implement the paper's exact circle inflation/eligibility logic, incremental Manhattan MAT, rule language, or skeletal-stroke renderer.

Three.js documentation: [installation](https://threejs.org/manual/pages/installation.html), [ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial), [Data3DTexture](https://threejs.org/docs/pages/Data3DTexture.html).

## Verification

With Node available: `npm test`. Each test module also exposes a function for the bundled Node REPL. Tests cover containment in three regions, parent ordering, reproducibility, stage progression, appendix dimensions, fixed vase targets, finite relief geometry/normals, nonmutation of layout during rendering, field values, adaptive domain coverage, scene construction, and control wiring. Composition tests check tangent continuity, taper, fine-scale growth, cached occupancy, and replay of the bundled study. Flower depth regressions ray-test overlapping solids in all four flower types at two motif sizes, at minimum and maximum relief heights, and check 24-bit depth separation at distant and oblique views.

The presentation tests exercise real Three.js scene geometry without a WebGL context, plus the UI controller with DOM stubs. Surface checks cover seam positions and normal reversal, two-sided picking, wrapped diagnostics, unchanged growth data, batching, and flower layer separation under curvature. They do not prove browser shader compilation or the appearance of lighting. Local vector previews and offline mesh previews were inspected separately. `scripts/render-surface-preview.mjs` provides a simple CPU geometry preview, without WebGL shadows or tone mapping. The [Full HD gallery](screenshots/README.md) now records a live Chromium smoke check of the principal views; this is not exhaustive cross-browser validation.

Art Nouveau checks cover all three boundaries, parent joins, deterministic replay, export round trips, gallery controls, bounded scrolls and flower depth ordering on planar and bent surfaces. They also enforce distinct large/medium/small radius ranges and companion-family variety. Canvas checks cover enlarged grids, unchanged flower radii, camera fitting, depth precision, exports and picking after planar batching. All flower and leaf types are checked for richer engraving without changes to their filled silhouettes. Generate editable SVG previews and study JSON with `npm run nouveau:previews`; results go to `tmp/nouveau/`. The gallery images are rasterizations of those generated designs, not reference photographs. To regenerate one, use `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/render-study.ps1 -InputSvg tmp/nouveau/iris-current.svg -OutputPng assets/nouveau/iris.png -Scale 2` (and similarly for `ginkgo` and `rose`).

Performance regressions verify identical distance fields against the original transform, incremental rejection eligibility against a full search, geometry bounds against Three.js, incremental geometry against a fresh scene, texture/diagnostic reuse, and disposal after reset or resolution changes. They assert behavior, not timing thresholds.

Bookshelf tests cover detached snapshots at every growth phase, deterministic continuation, atomic storage failures, loading a collection in a new instance, rename/remove/undo, image URL cleanup, and restoring the app's controls and camera while leaving growth paused. The storage and DOM tests use asynchronous in-memory doubles; they do not replace testing IndexedDB and the dialog in a live browser. Frame capture copies the freshly rendered canvas before asynchronous image encoding, without enabling `preserveDrawingBuffer` or keeping a second WebGL view running.

Palette checks cover coordinated seeded colors, saved presentation and SVG output, in-place recoloring, complementary reverse/Möbius materials and unchanged diagnostic colors. Controller checks exercise all 22 arrangements, independent preview-group browsing, four view modes, palette reset and bookshelf restore. `npm run gallery:previews` generates the additional photo-detail and paper-study SVGs and lists their PNG thumbnail targets. Use the offline rasterizer above to render those targets.

Filigree checks enforce the even texture's size bands, pair spacing, orientation and branch-depth limits, plus the flowing rhythm's tangent continuity, guide attachments and spacing. They verify the larger composition is identical across treatments, saved fine-stage targets resume correctly, and older studies still replay Free growth.

Photo motif checks cover sampled color provenance, declared-radius containment, transforms, finite mesh data and separated filled layers with the small-bevel policy documented in the study notes. Arrangement checks cover all six photo presets across three boundaries, seed variation, replay, saved partial growth, SVG export and actual Three.js scene geometry on flat, relief and wrapped surfaces. `npm run photos:previews` regenerates their extraction sheet and individual SVGs; `npm run photos:arrangements` builds complete arrangements. The gallery includes a live WebGL capture of the botanical Hydrangea arrangement; other photo presets still rely on the checks described above.

Flower-support checks compare flower bases with generated stem endpoints and tangents across the ten Art Nouveau and photo presets. They also check that all seven main lilies and harebells stay attached at maximum scale on narrow panels, along with attached foliage, varied Meadow settings, partial saves, worker transfer and preservation of previously saved geometry.

Swallowtail checks cover transformed wing/tail bounds, detail without changing filled silhouettes, photo color provenance, light/dark palette contrast and finite flat/raised mesh geometry.

Visitor checks cover true host-silhouette anchors, inward poses, omitted placements when no host fits, absence of stalks/plant descendants, and actual mesh separation above overlapping flower heads. Wild checks cover all 38 motifs, three boundaries, radius hierarchy, host ownership and controls. Paired-study checks also enforce plant ownership, bamboo nodes, upright cups versus hanging bells, checker containment, core pairings at two families, and increasing density without displacing earlier details. Integration tests exercise the live engine, partial/complete saves, palette reuse, relief/Möbius geometry and actual worker transfer. Run `npm run test:wild`; `npm run wild:previews` rebuilds the exploration cabinet.

`npm run test:manuscript` checks the seven motif families, text exclusion in the actual field, exact rendered containment, connected stems around corners, three scales, real lab geometry, rhythmic attachments, density/scale extremes, deterministic replay, and actual worker transfer. Controller checks cover progressive clearing, cached repaints, cancellation, preserved prose, overflow and export/print safeguards. The previous ordered/organic geometry and typography checks remain. `npm run manuscript:previews` writes all three growth modes' specimen SVGs. `scripts/render-page-svg.ps1` provides offline text-aware rasterization with local GDI fonts; browser typography and printer output still need live inspection.

Randomization checks build two different seeds for each original arrangement, check containment and distinct geometry, and replay saved variations exactly. Controller checks verify immediate clearing, incremental additions, preserved settings and scene-cache identity, cancellation, continuation and bookshelf seed storage. Search tests compare the spatial queries with brute force, including exact ties and appended points. The worker controller is exercised with a message/timeout harness, including startup failure, fallback generation and ignored stale results. A real Node worker also runs the browser growth module through a small message adapter, checking ordered event deltas and exact final output; this is not live browser worker validation.

Run `npm run benchmark` (or `node scripts/benchmark.mjs`) for CPU construction timings; results are saved to `tmp/performance/current.json`. A local before/after run on the same machine measured:

| Workload | Before | After |
| --- | ---: | ---: |
| Generate the 137-event reference layout | 6,240 ms | 815 ms |
| First flat ornament on a three-repeat Möbius surface | 2,088 ms | 1,188 ms |
| Toggle gradient arrows over an existing heatmap | 264 ms | 0.2 ms |
| Rebuild the full surface in relief | 8,556 ms | 4,183 ms |
| Display one appended event after 60 events | 1,637 ms | 20 ms |

These are Node scene-construction measurements without a WebGL context, not browser frame rates or GPU timings. Results vary with hardware and warm-up. A full dense relief rebuild still takes seconds; ordinary growth, selection, and diagnostic changes reuse the existing work.
