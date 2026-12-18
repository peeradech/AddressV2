// J1 — initialise the reference data on a fresh DB through the import wizard (the old Step 1 / Step 2 buttons are gone),
// then check that the overview's totals tiles and the 4 Data grid 2 tabs agree. J4 covers the wizard itself in depth;
// J1 is the setup J2 and J3 build on. Prints one JSON verdict line per check.
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const TABS = [['Province', 'tabPage2', 'dgProvince'], ['District', 'tabPage1', 'dgDistrict'], ['SubDistrict', 'tabPage3', 'dgSubDistrict'], ['Postcode', 'tabPage4', 'dgPostcode']];
async function totals(page) { const t = {}; for (const [n, tb, g] of TABS) { await L.tab(page, tb); t[n] = await L.gridTotal(page, g); } await L.tab(page, 'tabPage2'); return t; }
const tiles = async page => {
  const n = await Promise.all(['tStatPNum', 'tStatDNum', 'tStatSNum', 'tStatZNum'].map(x => page.textContent(`.mx-name-${x}`).then(t => Number((t || '').replace(/\D/g, '')))));
  return { Province: n[0], District: n[1], SubDistrict: n[2], Postcode: n[3] };
};
const visible = (page, name) => page.isVisible(`.mx-name-${name}`).catch(() => false);
async function click(page, name, ms = 1000) { await page.click(`.mx-name-${name}`); await page.waitForTimeout(500); await L.settle(page, ms); }

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);
  const t0 = await totals(page);
  check('J1.0 empty before init', Object.values(t0).every(v => v === 0), t0);
  check('J1.0b totals tiles show 0 too', Object.values(await tiles(page)).every(v => v === 0), await tiles(page));

  const s = Date.now();
  await click(page, 'btnImportWizard');
  await page.waitForSelector('.mx-name-dvWizard', { timeout: 30000 });
  if (await visible(page, 'cStep1')) await click(page, 'btnCreateTemplates');
  check('J1.1 wizard reaches step 2 (templates ready)', await visible(page, 'cStep2'), {});
  await click(page, 'btnCheck', 1500);
  await page.waitForSelector('.mx-name-cCheckResult', { state: 'visible', timeout: 300000 }).catch(() => {});
  await page.click('.mx-name-btnImport');
  const confirm = await page.waitForSelector('.mx-dialog .mx-dialog-footer button.btn-primary, .modal-dialog .modal-footer button.btn-primary', { timeout: 10000 }).catch(() => null);
  if (confirm) await confirm.click();
  await page.waitForSelector('.mx-name-cStep3', { state: 'visible', timeout: 600000 }).catch(() => {});
  const err = await page.textContent('.mx-dialog-error .mx-dialog-body, .modal-dialog.mx-dialog-error .modal-body', { timeout: 1000 }).catch(() => null);
  check('J1.2 import finishes without an error dialog', (await visible(page, 'cStep3')) && err === null, { err, secs: Math.round((Date.now() - s) / 1000) });
  await click(page, 'btnFinish');
  await page.waitForSelector('.mx-name-tabControl1', { timeout: 30000 });

  const t1 = await totals(page);
  check('J1.3 data loaded (all 4 grids > 0)', Object.values(t1).every(v => v > 0), t1);
  const tl = await tiles(page);
  check('J1.4 totals tiles match the grids', JSON.stringify(tl) === JSON.stringify(t1), { tiles: tl, grids: t1 });
  await page.screenshot({ path: L.SHOTS + '/j1-after-init-1280.png' });

  await L.logout(browser);
  require('fs').writeFileSync(L.SHOTS + '/../j1-result.json', JSON.stringify(out, null, 1));
  process.exit(out.every(c => c.ok) ? 0 : 1);
})().catch(e => { console.error('J1 FAULT:', e.message); process.exit(2); });
