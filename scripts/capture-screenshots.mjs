// Optional development tool: npm install --no-save playwright
// Start the app first. Override CHROME_PATH or PLAYWRIGHT_MODULE if needed.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.FLORAL_URL || 'http://127.0.0.1:8765';
const output = resolve('docs/screenshots');
const additionalOnly = process.argv.includes('--additional-only');
const previous = additionalOnly ? JSON.parse(await readFile(resolve(output, 'manifest.json'), 'utf8')) : null;
await mkdir(output, { recursive: true });
await mkdir(resolve('tmp'), { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const captures = previous ? previous.captures.filter(item => Number(item.file.slice(0, 2)) <= 10) : [];
const settle = async () => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
};
async function capture(file, feature) {
  await settle();
  if (await page.locator('#error:visible').count()) throw new Error(await page.locator('#error').innerText());
  await page.screenshot({ path: resolve(output, file), fullPage: false });
  captures.push({ file, feature, route: new URL(page.url()).pathname + new URL(page.url()).search, width: 1920, height: 1080 });
  console.log(`Captured ${file}: ${feature}`);
}
async function ready() {
  await page.waitForFunction(() => document.querySelector('#complete').disabled && document.querySelector('#viewport').getAttribute('aria-busy') !== 'true');
  await settle();
}
async function save(name) {
  const count = await page.locator('.saved-card').count();
  await page.locator('#shelf-name').fill(name);
  await page.locator('#shelf-save').click();
  await page.waitForFunction(n => document.querySelectorAll('.saved-card').length > n, count);
}
async function top() { await page.locator('.controls').evaluate(el => { el.scrollTop = 0; }); }

try {
  if (!additionalOnly) {
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.locator('#gallery-tab-nouveau').click();
  await page.locator('#study-iris').click();
  await ready();
  await save('Iris arabesque');
  await top();
  await capture('01-iris-lab.png', 'Art Nouveau motif gallery and finished planar growth');
  await page.locator('#relief').click();
  await capture('02-bas-relief.png', 'Engraved flowers and rounded stems in bas-relief');
  await page.locator('#orbit').click();
  await page.locator('#mapping-panel summary').click();
  await page.locator('#surface').selectOption('mobius');
  await capture('03-mobius-surface.png', 'Planar ornament wrapped around a three-repeat Möbius strip');
  await page.locator('#surface').selectOption('plane');
  await page.locator('#flat').click();
  await top();
  await page.locator('#gallery-tab-photos').click();
  await page.locator('#study-botanical-hydrangea').click();
  await ready();
  await save('Hydrangea botanical');
  await top();
  await capture('04-botanical-hydrangea.png', 'Photo-derived hydrangea heads, foliage and butterflies');
  await page.locator('#gallery-tab-wild').click();
  await page.locator('#study-wild-tidal').click();
  await ready();
  await save('Tidal lanterns');
  await top();
  await capture('05-wild-tidal.png', 'Wild studies with lilies, lotus pods and hosted dragonflies');
  await page.locator('.saved-card').filter({ hasText: 'Hydrangea botanical' }).click();
  await page.locator('#shelf-dialog').waitFor({ state: 'visible' });
  await capture('07-bookshelf.png', 'Saved-study preview, settings and restore controls');
  await page.locator('#shelf-close').click();
  await page.locator('#debug-panel summary').click();
  await page.locator('#reference').click();
  await page.locator('#heatmap').check();
  await page.locator('#contours').check();
  await page.locator('#gradient').check();
  await page.locator('#debug-panel').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await capture('06-growth-diagnostics.png', 'Distance-field heatmap, contours and clearance gradients');

  await page.goto(`${origin}/manuscript/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.querySelector('#export').disabled);
  await capture('08-illuminated-pages.png', 'Editable text framed by shared procedural rose motifs');
  await page.locator('#format').selectOption('oneplus-pad-landscape');
  await page.waitForFunction(() => !document.querySelector('#export').disabled);
  await page.locator('#page-motif-iris').click();
  await page.waitForFunction(() => !document.querySelector('#export').disabled);
  await page.locator('#border-background').selectOption('deep');
  await top();
  await capture('09-tablet-layout.png', 'Landscape tablet format with native PNG and SVG export');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export-png').click();
  const download = await downloadPromise;
  await download.saveAs(resolve('tmp/screenshot-tablet-export.png'));
  console.log('Verified tablet PNG download');

  await page.goto(`${origin}/volume/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.querySelector('#generate').disabled && !document.querySelector('#export').disabled);
  await capture('10-volume-growth.png', 'Connected three-dimensional hydrangea growth around a reserved column');
  }

  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.locator('#gallery-tab-nouveau').click();
  await page.locator('#study-ginkgo').click();
  await ready();
  await page.locator('#orbit').click();
  await page.locator('#mapping-panel summary').click();
  await page.locator('#surface').selectOption('vase');
  await capture('11-ginkgo-vase.png', 'Ginkgo fans and gold scrollwork wrapped onto a ceramic vase');
  await page.locator('#surface').selectOption('plane');
  await page.locator('#flat').click();
  await top();
  await page.locator('#study-rose').click();
  await ready();
  await page.locator('#floating').click();
  await capture('12-floating-roses.png', 'Layered roses and foliage floating above their support');
  await page.locator('#flat').click();
  await page.locator('#gallery-tab-photos').click();
  await page.locator('#study-botanical-meadow').click();
  await ready();
  await top();
  await capture('13-butterfly-meadow.png', 'Botanical meadow with lilac flower spikes and hosted swallowtail butterflies');

  await page.goto(`${origin}/experiments/`, { waitUntil: 'networkidle' });
  await page.locator('[data-study="wild-bamboo"]').click();
  await page.locator('.studio').evaluate(el => el.scrollIntoView({ block: 'start' }));
  await capture('14-motif-cabinet.png', 'Interactive bamboo and orchid composition with palette, density and SVG controls');

  await page.goto(`${origin}/volume/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.querySelector('#generate').disabled && !document.querySelector('#export').disabled);
  await page.locator('#theme').selectOption('flemish');
  await page.waitForFunction(() => !document.querySelector('#generate').disabled && !document.querySelector('#export').disabled);
  await page.locator('details summary').click();
  await page.locator('#slice').check();
  await page.locator('details').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await capture('15-volume-clearance.png', 'Flemish 3D bouquet with a horizontal clearance slice and reserved central opening');
  if (errors.length) throw new Error(`Browser errors: ${errors.join('; ')}`);
  await writeFile(resolve(output, 'manifest.json'), JSON.stringify({ viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 }, browser: await browser.version(), captures: captures.sort((a,b) => a.file.localeCompare(b.file)), pageErrors: errors }, null, 2) + '\n');
} finally {
  await browser.close();
}
