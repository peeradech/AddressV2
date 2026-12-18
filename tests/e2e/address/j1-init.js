// J1 — initialise reference data from a fresh DB: Step 1 (templates) → Step 2 (data), then Step 2 again (re-import guard).
// Asserts by message text and grid totals. Prints a JSON verdict line per check.
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const TABS = [['Province', 'tabPage2', 'grid1'], ['District', 'tabPage1', 'grid5'], ['SubDistrict', 'tabPage3', 'grid6'], ['Postcode', 'tabPage4', 'grid7']];
async function totals(page) { const t = {}; for (const [n, tb, g] of TABS) { await L.tab(page, tb); t[n] = await L.gridTotal(page, g); } await L.tab(page, 'tabPage2'); return t; }

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);
  const t0 = await totals(page);
  check('J1.0 empty before init', Object.values(t0).every(v => v === 0), t0);

  let s = Date.now();
  await page.click('.mx-name-actionButton5');
  let msg = await L.waitDialog(page);
  check('J1.1 Step 1 success message', msg === 'Initialization excel template was success.', { msg, secs: Math.round((Date.now() - s) / 1000) });
  await L.closeDialog(page);

  s = Date.now();
  await page.click('.mx-name-actionButton6');
  await page.waitForTimeout(1000);
  msg = await L.waitDialog(page, 8000);           // Step 2 shows nothing on success; a dialog here = an error
  await L.settle(page, 1000);
  check('J1.2 Step 2 no error dialog', msg === null, { msg, secs: Math.round((Date.now() - s) / 1000) });
  await L.closeDialog(page);
  await page.reload(); await page.waitForSelector('.mx-page'); await L.gotoOverview(page);
  const t1 = await totals(page);
  check('J1.3 data loaded (all 4 grids > 0)', Object.values(t1).every(v => v > 0), t1);
  await page.screenshot({ path: L.SHOTS + '/j1-after-init-1280.png' });

  // Re-import guard: model expects "Already to import address." on a second Step 2.
  await page.click('.mx-name-actionButton6');
  msg = await L.waitDialog(page, 30000);
  await L.settle(page, 1000); await L.closeDialog(page);
  await page.reload(); await page.waitForSelector('.mx-page'); await L.gotoOverview(page);
  const t2 = await totals(page);
  check('J1.4 second Step 2 is refused with "Already to import address."', msg === 'Already to import address.', { msg });
  check('J1.5 second Step 2 does not change counts', JSON.stringify(t1) === JSON.stringify(t2), { before: t1, after: t2 });

  await L.logout(browser);
  require('fs').writeFileSync(L.SHOTS + '/../j1-result.json', JSON.stringify(out, null, 1));
  process.exit(out.every(c => c.ok) ? 0 : 1);
})().catch(e => { console.error('J1 FAULT:', e.message); process.exit(2); });
