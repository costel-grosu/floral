# Full HD screenshot gallery

These fifteen PNGs are browser viewport captures of the running application at **1920 × 1080**, with device scale factor **1**. They are not resized previews or offline renders. The capture uses an isolated browser context with its own temporary bookshelf; it does not read or modify an existing user's saved collection.

See the [main README](../../README.md#full-hd-screenshots) for the illustrated gallery. [manifest.json](manifest.json) records the browser version, routes, dimensions and features.

| File | Feature |
| --- | --- |
| [01-iris-lab.png](01-iris-lab.png) | Art Nouveau gallery and complete planar growth |
| [02-bas-relief.png](02-bas-relief.png) | Raised petals, rounded stems and engraved detail |
| [03-mobius-surface.png](03-mobius-surface.png) | Surface wrapping and complementary reverse colors |
| [04-botanical-hydrangea.png](04-botanical-hydrangea.png) | Photo-derived flowers, foliage and butterflies |
| [05-wild-tidal.png](05-wild-tidal.png) | Original aquatic motifs and three-scale composition |
| [06-growth-diagnostics.png](06-growth-diagnostics.png) | Clearance heatmap, contours and gradients |
| [07-bookshelf.png](07-bookshelf.png) | Saved-study dialog and restore controls |
| [08-illuminated-pages.png](08-illuminated-pages.png) | Shared floral growth around editable text |
| [09-tablet-layout.png](09-tablet-layout.png) | Landscape tablet page and native image export |
| [10-volume-growth.png](10-volume-growth.png) | Connected 3D growth and reserved empty column |
| [11-ginkgo-vase.png](11-ginkgo-vase.png) | Fan-shaped leaves and scrollwork on curved ceramic. |
| [12-floating-roses.png](12-floating-roses.png) | Layered flowers and foliage raised above the panel. |
| [13-butterfly-meadow.png](13-butterfly-meadow.png) | Lilac flower spikes with hosted swallowtail visitors. |
| [14-motif-cabinet.png](14-motif-cabinet.png) | Explore bamboo and orchids, adjust detail, export SVG. |
| [15-volume-clearance.png](15-volume-clearance.png) | Inspect free space inside a Flemish bouquet. |

## Recreate the captures

Start the app from the repository root:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

In another terminal, with Node.js and npm installed:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/capture-screenshots.mjs
```

Playwright is optional development tooling; the app itself still needs no npm installation. The script replaces these fifteen PNGs and the manifest, waits for completed compositions, captures only the viewport, and checks for browser page errors. It also exercises the tablet PNG download, saving that separate 2800 × 2000 export under ignored `tmp/`.

To refresh only shots 11–15 while retaining the first ten and their manifest entries, run `node scripts/capture-screenshots.mjs --additional-only`. This requires an existing manifest.

Set `FLORAL_URL` to use another local server address. `CHROME_PATH` selects an installed Chrome/Chromium executable; `PLAYWRIGHT_MODULE` optionally supplies the absolute path to an existing Playwright package. Run from the repository root. Font rendering, browser versions and hardware can cause small differences between captures.

This is a live-browser smoke check of the illustrated states, not full coverage of every preset, export, storage failure, print layout or browser.

## Verification for this capture

Checked on 2026-12-27 with Node.js 24.22.1 and Chromium 159.0.8154.113:

- All fifteen PNG headers confirm exactly 1920 × 1080 pixels; the complete gallery is approximately 5.28 MB. Both capture runs completed with no uncaught page errors.
- The browser capture completed with no uncaught page errors. The downloaded landscape tablet PNG is exactly 2800 × 2000 pixels.
- Local links in the main README, technical guide and screenshot guide resolve.
- The main test command passed 28 of 29 test modules. `tests/nouveau.test.mjs:61` fails the existing assertion `new designs retain material batching` (fewer than 40 children on curved surfaces). Running that module alone reproduces the failure. Application and test code were not changed during this documentation update.
- The separate volume suite passed all three test modules.
