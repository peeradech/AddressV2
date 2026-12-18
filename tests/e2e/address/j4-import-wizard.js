// J4 — import wizard (Mx 10): fresh DB → open wizard → Step 1 templates → Step 2 check → import → done → overview,
// then a second run (opens at step 2, replaces data, same counts). Expected numbers come from the Excel file itself
// (profiled with xlrd, same rules as ACT_ImportWizard_Check). Prints one JSON verdict line per check.
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const EXPECT = {
  rows: '78|929|7437|7669',
  ready: '77|928|7436|7534',
  skipped: 'Skipped: 3 inactive/test · 106 not matching · 24 duplicate · 5 without postcode',
  imported: '77|928|7436|7534',
};
const TABS = [['Province', 'tabPage2', 'dgProvince'], ['District', 'tabPage1', 'dgDistrict'], ['SubDistrict', 'tabPage3', 'dgSubDistrict'], ['Postcode', 'tabPage4', 'dgPostcode']];
async function totals(page) { const t = {}; for (const [n, tb, g] of TABS) { await L.tab(page, tb); t[n] = await L.gridTotal(page, g); } return t; }
const txt = async (page, name) => ((await page.textContent(`.mx-name-${name}`).catch(() => null)) || '').trim().replace(/\s+/g, ' ');
const visible = async (page, name) => page.isVisible(`.mx-name-${name}`).catch(() => false);

async function clickAndWait(page, name, ms = 600) {
  await page.click(`.mx-name-${name}`);
  await page.waitForTimeout(500);
  await L.settle(page, ms);
}

async function runWizard(page, label, { expectStart }) {
  const shotsPrefix = `${L.SHOTS}/j4-${label}`;
  await L.gotoOverview(page);
  await clickAndWait(page, 'btnImportWizard', 1000);
  await page.waitForSelector('.mx-name-dvWizard', { timeout: 30000 });
  check(`J4.${label}.0a wizard opens as a popup`, await page.isVisible('.modal-dialog .mx-name-dvWizard, .mx-window .mx-name-dvWizard'), {});
  const startStep = (await visible(page, 'cStep1')) ? 1 : (await visible(page, 'cStep2')) ? 2 : 0;
  check(`J4.${label}.1 wizard opens at step ${expectStart}`, startStep === expectStart, { startStep });
  await page.screenshot({ path: `${shotsPrefix}-open-1280.png`, fullPage: true });

  if (startStep === 1) {
    let s = Date.now();
    await clickAndWait(page, 'btnCreateTemplates', 1000);
    // Creating the templates moves the wizard on to step 2 by itself
    const msg = await txt(page, 'tMessage');
    check(`J4.${label}.2 templates created`, msg === 'The 4 Excel templates are ready.', { msg, secs: Math.round((Date.now() - s) / 1000) });
    await L.closeDialog(page);
  }
  check(`J4.${label}.3 on step 2`, await visible(page, 'cStep2'), {});
  if (label === 'run2') check(`J4.${label}.3b warns that existing data is replaced`, /provinces and .* postcodes now/.test(await txt(page, 'tStep2Existing')), { text: await txt(page, 'tStep2Existing') });

  let s = Date.now();
  await clickAndWait(page, 'btnCheck', 1500);
  await page.waitForSelector('.mx-name-cCheckResult', { state: 'visible', timeout: 300000 }).catch(() => {});
  const secsCheck = Math.round((Date.now() - s) / 1000);
  const ready = (await Promise.all(['tTilePNum', 'tTileDNum', 'tTileSNum', 'tTileZNum'].map(n => txt(page, n)))).join('|');
  const rows = (await Promise.all(['tTilePLbl', 'tTileDLbl', 'tTileSLbl', 'tTileZLbl'].map(n => txt(page, n)))).map(t => (t.match(/(\d+) in file/) || [])[1]).join('|');
  const skipped = await txt(page, 'tSkipped');
  const activeStep = await page.textContent('.mx-name-cWizardSteps .wizard-step-active .wizard-step-text').catch(() => null);
  check(`J4.${label}.4a step bar highlights Import data`, (activeStep || '').trim() === 'Import data', { activeStep });
  check(`J4.${label}.4 check: rows in file`, rows === EXPECT.rows, { rows, secs: secsCheck });
  check(`J4.${label}.5 check: ready counts`, ready === EXPECT.ready, { ready });
  check(`J4.${label}.6 check: skipped counts`, skipped === EXPECT.skipped, { skipped });
  const gridRows = await page.$$eval('.mx-name-dgIssues .tr[role="row"], .mx-name-dgIssues tbody tr', r => r.length).catch(() => -1);
  check(`J4.${label}.7 issue grid shows rows`, gridRows > 0, { gridRowsOnFirstPage: gridRows });
  await page.screenshot({ path: `${shotsPrefix}-checked-1280.png`, fullPage: true });
  await L.closeDialog(page);

  s = Date.now();
  await page.click('.mx-name-btnImport');
  const confirm = await page.waitForSelector('.mx-dialog .mx-dialog-footer button.btn-primary, .modal-dialog .modal-footer button.btn-primary', { timeout: 10000 }).catch(() => null);
  check(`J4.${label}.8 import asks for confirmation`, !!confirm, {});
  if (confirm) await confirm.click();
  await page.waitForSelector('.mx-name-cStep3', { state: 'visible', timeout: 600000 }).catch(() => {});
  await L.settle(page, 800);
  const imported = (await Promise.all(['tDonePNum', 'tDoneDNum', 'tDoneSNum', 'tDoneZNum'].map(n => txt(page, n)))).join('|');
  const visited = await page.$$eval('.mx-name-cWizardSteps .wizard-step-visited', e => e.length).catch(() => -1);
  check(`J4.${label}.9a step bar: 2 visited steps on Done`, visited === 2, { visited });
  check(`J4.${label}.9 import result`, imported === EXPECT.imported, { imported, secs: Math.round((Date.now() - s) / 1000) });
  const err = await page.textContent('.mx-dialog-error .mx-dialog-body, .modal-dialog.mx-dialog-error .modal-body', { timeout: 1000 }).catch(() => null);
  check(`J4.${label}.10 no error dialog`, err === null, { err });
  await page.screenshot({ path: `${shotsPrefix}-done-1280.png`, fullPage: true });
  await L.closeDialog(page);

  await clickAndWait(page, 'btnFinish', 1000);
  await page.waitForSelector('.mx-name-tabControl1', { timeout: 30000 }).catch(() => {});
  const t = await totals(page);
  // English names are shown (Data grid 2): Bangkok on the Province tab, filtered by its code
  await L.tab(page, 'tabPage2');
  await page.fill('.mx-name-tfProvinceCode input', '10'); await L.settle(page, 1500);
  const provRow = ((await page.textContent('.mx-name-dgProvince .widget-datagrid-grid-body, .mx-name-dgProvince [role="grid"]').catch(() => '')) || '').replace(/\s+/g, ' ');
  check(`J4.${label}.12 Province grid shows the English name`, /กรุงเทพมหานคร/.test(provRow) && /Bangkok/.test(provRow), { row: provRow.slice(0, 160) });
  await page.fill('.mx-name-tfProvinceCode input', ''); await L.settle(page, 800);
  await L.tab(page, 'tabPage3');
  await page.fill('.mx-name-tfSubDistrictCode input', '100101'); await L.settle(page, 3000);
  const subRow = ((await page.textContent('.mx-name-dgSubDistrict .widget-datagrid-grid-body, .mx-name-dgSubDistrict [role="grid"]').catch(() => '')) || '').replace(/\s+/g, ' ');
  check(`J4.${label}.13 Sub district grid shows the English name`, /Phra Borom Maha Ratchawang/.test(subRow), { row: subRow.slice(0, 200) });
  await page.screenshot({ path: `${shotsPrefix}-overview-subdistrict-1280.png`, fullPage: true });
  await page.fill('.mx-name-tfSubDistrictCode input', ''); await L.settle(page, 800);
  if (label === 'run1') {
    await L.tab(page, 'tabPage2');
    await page.click('.mx-name-dgProvince .mx-name-btnEditProvince >> nth=0'); await L.settle(page, 1000);
    const enInput = await page.inputValue('.mx-name-tbProvinceEN input').catch(() => null);
    check(`J4.${label}.14 Edit popup has the English name field filled`, !!enInput, { enInput });
    await page.screenshot({ path: `${shotsPrefix}-edit-province-1280.png` });
    await page.keyboard.press('Escape'); await L.settle(page, 600);
  }
  check(`J4.${label}.11 overview grids show the imported data`, t.Province === 77 && t.District === 928 && t.SubDistrict === 7436 && t.Postcode === 7534, t);
}

(async () => {
  const { browser, page } = await L.open();
  try {
    await L.gotoOverview(page);
    const t0 = await totals(page);
    check('J4.0 empty before import', Object.values(t0).every(v => v === 0), t0);
    await runWizard(page, 'run1', { expectStart: 1 });
    await runWizard(page, 'run2', { expectStart: 2 });
  } catch (e) {
    check('J4.FAULT', false, { error: String(e).slice(0, 300) });
    await page.screenshot({ path: `${L.SHOTS}/j4-fault.png`, fullPage: true }).catch(() => {});
  }
  require('fs').writeFileSync(__dirname + '/j4-result.json', JSON.stringify(out, null, 1));
  await browser.close();
  process.exit(out.every(c => c.ok) ? 0 : 1);
})();
