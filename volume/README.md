# Floral volume: structured growth

Open **http://127.0.0.1:8765/volume/** on the existing local server. A connected framework grows through a chosen ellipsoid, sphere, box or cylinder. Large forms attach to those guide stems; medium growth attaches to large branches; fine growth attaches to medium branches. It is one rooted graph, not a cloud of disconnected motif clusters. The viewer shows the framework, large and medium stages before the final fine stage.

**New random growth** regenerates the entire structure with the current settings and a new seed. **Generate** repeats the current seed. Growth, packing and mesh construction run in a cancellable worker; transferred typed buffers are adopted by the viewer without rebuilding geometry. Cancel retains the last visible growth stage. Orbit, zoom and pan freely; **Fit volume** restores the authored view. Rendering is on demand and stops after orbit damping settles.

## Themes and model families

The three themes translate the **motifs already derived from your photos**, rather than reconstructing the photographs. References are [the extracted motif sheet](../photos/derived/motif-sheet.html), [motif definitions and sampled palettes](../src/photo-motifs.js), and the main lab's botanical arrangement studies.

- **Hydrangea garden:** rounded clusters of four-lobed blue/cyan/violet florets, broad serrated leaves with branching veins, grouped branches and a midnight background.
- **Butterfly meadow:** rising, tapered lilac flower spikes, paired narrow leaves, occasional striped cream/dark butterflies and a pale ground.
- **Flemish bouquet:** asymmetric bouquet arches, taller striped ivory tulip cups, rust poppies with dark centers, pale florets and teal strap or lobed leaves on a dark ground.

Theme selection coordinates actual flower grammar, family weighting, palette and spanning architecture. It also supplies quieter starting controls: fill 26%, large/medium/fine amounts 100/75/45%, details 2/1/1 and variation 25/35/45%, with a 22% central opening. These values remain editable; ordinary Generate and New random growth preserve them. **Custom botanical mix** retains the generic families and either Botanical or Art Nouveau models. The Nouveau versions use whiplash stems, layered rosettes, irises, pendant cups and ordered leaf rhythms.

Foliage follows its plant: compound serrated rose leaflets, basal iris swords, heart-shaped bell leaves, fern pinnae with divided leaflets, and fans reserved for ginkgo-like sprays. The photo themes add hydrangea's broad serrated blades, buddleia's opposite narrow leaves, tulip straps and divided poppy foliage.

**Flower orientation** offers three explicit world-space fields. **Upright** points the main plant axes upward. **Twofold · opposed sides** faces the two X half-spaces toward −X and +X. It controls opposing poses rather than cloning or mirroring plant positions. **Radial outward**, the photo-theme default, faces outward around the container's fixed vertical centre axis. Heads and open corollas lean farther outward; tulip cups retain a gentle upright tilt, and spikes use their supporting stem's inclination within the outward vertical plane. The custom/API default is Upright. Generate, New random growth, worker settings and JSON replay retain the selected mode.

Roll and angular variation remain small, with more freedom reserved for fine detail. A calm core within 2.5% of the volume size (a central slab for Twofold) resolves to a fixed upright frame, including leaves and asymmetric flowers. An eased band reaches the full field at 8% of the size; radial yaw uses a fixed shortest-angle seam only in that small transition band. This prevents tiny centre/pole perturbations from spinning foliage where radial azimuth is undefined. Outside it, the radial field is rotationally consistent and twofold poses agree under a half-turn. Child flower frames inherit their parent plant's side direction, so irises, butterflies and leaf rhythms follow the field. There is no global hero-facing bias or camera billboarding.

Petal/leaf backs use the sRGB complement of their own front color, converted to linear vertex color before lighting. The printed face of a tulip cup is its ivory exterior. At most seven material-role batches retain independent colors even when palette roles share a hex value.

## Volume, openings and filling

**Open space** reserves no column, one central column or two columns. Opening radius is expressed as a percentage of the volume size. These are actual vertical cylindrical growth exclusions: whole stem segments, tube widths and ornament spheres must remain outside them. The framework routes around the voids. The boundary diagnostic shows the reserved columns; rear/foreground geometry can still project across their silhouette from some orbit angles.

**Target fill factor** is a request for ornament clearance reservations within usable space. It is **not the solid volume of foliage or the amount of visible branch structure**. Large/medium/fine amounts allocate initial shares of 50/32/18%; unused budgets pass onward to enabled smaller tiers. Zero disables a pass. Detail changes petals, whorls, side shoots, leaflet subdivision and margins, not just tessellation. Lower-tier controls preserve all earlier geometry through separate seeded streams. Every family disabled, every amount zero, or fill zero gives a valid empty study.

The displayed reserve percentage is the sum of nonintersecting ornament sphere volumes divided by estimated container volume after the columns are removed. A fixed 4,096-sample estimate measures the usable fraction when openings exist. Spanning stems are excluded from this percentage. A whole final ornament may overshoot a small target; blocked attachments and work limits can stop growth below it. The status identifies limits rather than implying exact volume packing.

**Look inside the volume** can isolate just the spanning framework, all branch centerlines, or a movable horizontal clearance slice. The slice samples sparse sphere/capsule clearance; pale regions mark excluded columns. No dense 3D texture is allocated. **Export JSON** includes settings, stage, boundary/openings, the rooted branch graph, attachment records, local frames, matched foliage, coverage/work statistics, palette and camera. There is no import UI yet.

## Algorithm and performance bounds

`structure.js` creates connected guide curves. An authored trunk that does not fit a narrow remaining envelope gets at most five reductions of lean and vertical reach, each checked against the container and openings; already-valid curves stay unchanged. Blocked guide routes can use a sparse 3D lattice search capped at 1,800 visited nodes per route; validated smoothing follows. A sparse spatial hash indexes conservative ornament spheres and exact centerline segment capsules. Capsule queries catch crossings between path samples. Later attachment candidates must satisfy boundary/opening constraints and avoid unrelated reservations. Small parent/fork joining zones permit connected branches to meet; local parts of the same plant intentionally overlap. This is bounded hierarchical growth, not a globally optimized botanical or sphere-packing solver.

Placement is capped at **24 large / 72 medium / 300 fine forms**, **800 / 2,200 / 6,000 candidate groups**, and **three center proposals per group**. Late proposals can reduce nominal radii by up to 18% to fit gaps. Only the framework uses pathfinding; later blocked routes reject. Large/dense custom settings still cost worker generation time and GPU upload/rendering work, even though the UI remains cancellable during CPU mesh construction. Palette changes recolor existing buffers.

`motifs.js`, `nouveau-motifs.js`, `photo-models.js` and `foliage.js` provide pure plant grammars. `pose.js` defines composition-facing rules; `themes.js` supplies coherent presets. `geometry.js` builds tapering tubes, closed leaf/petal shells, fluted bells, clustered florets, striped cups and butterfly wings, then batches them. `viewer.js` manages display and disposal; `scheduler.js` retains the Window receiver for native frame callbacks. A transparent shadow catcher replaces the formerly visible floor polygon.

## Verification and previews

```sh
node volume/tests/run.mjs
node --input-type=module -e "import('./volume/build-preview.mjs').then(async m => console.log(await m.buildVolumePreviews(['theme-hydrangea','theme-meadow','theme-flemish','framework'])))"
```

`tests/checks.mjs` exports `runVolumeTests()`. Checks cover seeded replay, earlier-tier preservation, sphere/hash and capsule crossing queries, one rooted graph and three-scale attachment, all containers, reserved column clearances, bounded work/empty controls, measured reservation estimates, plant-specific foliage, real mesh depth/containment, complementary backs, stable orthogonal pose frames, theme differences, transfer/recoloring and idle scheduling. `tests/worker-checks.mjs` exports async `runWorkerTests()` and exercises the actual worker module under Node worker threads, including progressive stages, mesh equality, errors and cancellation. Root presentation/scene tests additionally exercise the real OrbitControls, frame scheduling, framing, diagnostic disposal, theme controls, stale stage replies and export.

Actual-mesh CPU previews: [Hydrangea garden](previews/theme-hydrangea.png), [Butterfly meadow](previews/theme-meadow.png), [Flemish bouquet](previews/theme-flemish.png) and [bare framework](previews/framework.png). Orientation comparisons use the same Flemish settings: [Upright front](previews/orientation-upright-front.png) / [opposite](previews/orientation-upright-opposite.png), [Twofold front](previews/orientation-twofold-front.png) / [opposite](previews/orientation-twofold-opposite.png), and [Radial front](previews/orientation-radial-front.png) / [opposite](previews/orientation-radial-opposite.png). `buildVolumePreviews()` accepts optional preview names. The offline renderer uses actual geometry and vertex colors with simplified lighting; it omits browser shadow maps, tone mapping and antialiasing. The [Full HD gallery](../docs/screenshots/README.md) includes a live Chromium/WebGL capture of completed Hydrangea growth with the container and reserved column visible. This smoke check does not validate every theme, orientation or browser.
