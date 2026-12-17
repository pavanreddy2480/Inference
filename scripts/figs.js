// usage (with `npm run dev` running on :3000): node scripts/figs.js <lesson>/<chapter> [dark]
// Screenshots every <figure> in the chapter at a 1280px viewport into /tmp/shots and prints console/hydration errors.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/shots', { recursive: true });
(async () => {
  const [path, theme] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(`http://localhost:3000/lesson/${path}/`, { waitUntil: 'networkidle', timeout: 120000 });
  if (theme === 'dark') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await p.waitForTimeout(1000);
  const figs = await p.$$('.prose-lesson figure');
  const base = `/tmp/shots/${path.replace('/', '__')}${theme ? '-' + theme : ''}`;
  for (let i = 0; i < figs.length; i++) {
    await figs[i].scrollIntoViewIfNeeded(); await p.waitForTimeout(1200);
    await figs[i].screenshot({ path: `${base}-fig${i}.png` });
    console.log(`${base}-fig${i}.png`);
  }
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
