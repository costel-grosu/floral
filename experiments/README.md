# Wild studies

Open [the interactive cabinet](index.html), or choose a **Wild studies** preview in the main lab. These are six original composed grammars with thirty-eight reusable vector motifs.

| Study | Main forms | Supporting vocabulary | Palette |
| --- | --- | --- | --- |
| Tidal lanterns | Cupped water lilies and perforated lotus pods | Split circular pads, reed-like buds, visiting dragonflies, water pearls | Deep blue-green, jade, porcelain, muted coral and brass |
| Pomegranate cabinet | Whole crowned fruit and open jewel-like interiors | Narrow glossy blades, calyx flowers, small lanterns, golden pollen stars | Parchment, garnet, olive and ochre |
| Moon fern | Ruffled fungi and a large arching fern | Inkcaps, feathered fronds, curled croziers, visiting moon moths, spore constellations | Blue charcoal, sage, copper and moonlit ivory |
| Bamboo & moon orchids | Jointed canes beside independent arching orchid shoots | Narrow bamboo fans, broad orchid straps, folded buds, node collars and tiny orchid beads | Deep jade, sage, pearl, lilac and brass |
| Tulips & checkered bells | Upward tulip cups and hanging fritillary bells on separate stems | Broad waved tulip straps, narrow fritillary leaves, separate buds and small seed forms | Rosewater parchment, rose, lilac, sage and ochre |
| Acer & golden chrysanthemums | Woody maple forks beside separate chrysanthemum stems | Seven-lobed maple leaves, paired samaras, round mum buds and broad lobed green foliage | Charcoal blue, copper, golden amber and muted green |

Tidal lanterns makes the strongest first contrast with the existing flower studies: cups, discs, holes and four-winged insects have clearly different silhouettes. Pomegranate cabinet adds hanging weight and interior structure. Moon fern combines botanical and fungal rhythms on a dark ground. The three paired studies expand the structure itself: jointed vertical canes, a garden of independent stems, and a woody canopy over upright flowers. All six are usable presets.

## Structure and controls

The framework grows first, then focal forms, medium companions, echo lines and fine punctuation. Structural stems finish at each focal motif's basal anchor. Medium leaves and forms attach at interleaved upper/lower bough stations so the bottom of the composition does not consume all the available detail. A conservative inner margin keeps artwork clear of its border.

Dragonflies and moths are visitors. Each requires an existing large host, records that host, has no supporting stem, and cannot become a source of further growth. Their depth offset is above the host's layers. Their positions remain separate from the plant's branching hierarchy.

The motif family control enables two to four principal families; each study always retains its characteristic foliage and small punctuation. Fill density changes medium/fine budgets. Motif scale changes the parts while preserving the page. A larger canvas adds focal forms and more stations instead of enlarging the same flowers. The seed varies posture, sizes and smaller placements reproducibly. The three coarse radius bands remain separated.

In each paired study, two families retain both central plants. Higher family counts add buds, samaras or other supporting forms. Bamboo collars sit on actual cane nodes; orchids keep their own shoots. Tulips face upward and fritillaries nod downward. Acer leaves and samaras attach to woody forks, while chrysanthemums keep separate green foliage. Fine buds attach to stems or forks, never to the middle of leaf petioles. Paired-study density selects nested subsets of one bounded layout, so increasing it adds forms without displacing earlier placements.

This is a bounded, composed grammar with its own motif-disk reservations and boundary checks. It does not use a clearance-field search to invent its primary branch layout. The lab's heatmap still displays the occupied result. The filigree-treatment control is disabled for these presets because their echo lines belong to the authored structure.

## Editing

- `src/wild-motifs.js` defines names, palette roles, basal offsets and layered vector geometry. Coordinates fit a unit disk before position, angle and radius are applied. Leaves include their own blade/frond anatomy; they do not reuse generic filler outlines.
- `src/wild-arrangements.js` defines the first three staged plans, station spacing, visitor placement, density budgets and seeded variation, and aggregates the paired studies. Its helpers also drive the standalone cabinet.
- `src/paired-motifs.js` and `src/paired-arrangements.js` define the twenty additional motifs and the three plant-specific paired grammars. Parts remain independently editable; all new motifs use thin stacked layers in relief views.
- `scripts/build-wild-studies.mjs` regenerates this page, the six composition SVG/JSON pairs and the isolated motif SVGs.
- `tests/wild-studies.test.mjs` exports `runWildStudiesTests()`. It checks all thirty-eight motif bounds and finite flat/raised mesh geometry, all three boundaries, real basal joins, visitor ownership, repeatability and control effects.
- `tests/paired-studies.test.mjs` exports `runPairedStudiesTests()`. It checks checker-pattern containment, plant ownership, cane nodes, flower directions, the central pair at two families, and nested density placements.

The PNG previews are offline rasterizations of the editable SVGs. They do not establish browser WebGL lighting or shadow appearance.
