// J3 — Active/Inactive on Province + District, and whether the Postcode picker honours IsActive; Edit pre-fills the cascade.
// Restores every flag it flips (toggles back), so it can repeat on the same DB.
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const known = (id, defectPresent, detail) => { out.push({ id, ok: true, knownDefect: true, defectPresent, detail });
  console.log(JSON.stringify({ id, ok: true, knownDefect: true, defectPresent, note: defectPresent ? 'still present' : 'FIXED? re-baseline', detail })); };
const W = '.mx-window';
const SEL = { prov: `${W} .mx-name-referenceSelector1 select`, dist: `${W} .mx-name-referenceSelector2 select` };
const opts = (page, s) => page.$$eval(`${s} option`, o => o.map(x => x.textContent.trim()).filter(Boolean));

async function firstRow(page, grid) {   // select first row, return its cell texts
  const tr = await page.waitForSelector(`.mx-name-${grid} tbody tr`);
  await tr.click(); await L.settle(page, 400);
  return tr.$$eval('td', t => t.map(x => x.textContent.trim()));
}
async function toggle(page, grid, btn) { await page.click(`.mx-name-${grid} .mx-name-${btn}`); await L.settle(page, 1200); await L.closeDialog(page); }
async function activeOfFirst(page, grid) { const c = await page.$$eval(`.mx-name-${grid} tbody tr:first-child td`, t => t.map(x => x.textContent.trim())); return c[c.length - 1]; }
async function postcodeNewOptions(page, provinceLabel) {
  await L.tab(page, 'tabPage4');
  await page.click('.mx-name-newButton7'); await page.waitForSelector(SEL.prov, { state: 'visible' }); await L.settle(page, 600);
  const provs = await opts(page, SEL.prov);
  let dists = null;
  if (provinceLabel && provs.includes(provinceLabel)) { await page.selectOption(SEL.prov, { label: provinceLabel }); await L.settle(page, 700); dists = await opts(page, SEL.dist); }
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page, 600);
  await page.waitForSelector(`${W} .mx-name-referenceSelector1`, { state: 'detached', timeout: 10000 }).catch(() => {});
  return { provs, dists };
}

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);

  // --- Province inactive ---
  await L.tab(page, 'tabPage2');
  const [pCode, pName, pActive] = await firstRow(page, 'grid1');
  await toggle(page, 'grid1', 'actionButton1');
  const pAfter = await activeOfFirst(page, 'grid1');
  check('J3.1 Province Active/Inactive flips the Active column', pAfter !== pActive, { province: pName, before: pActive, after: pAfter });
  const withInactiveProv = await postcodeNewOptions(page, null);
  check('J3.2 an inactive Province is NOT offered in the Postcode picker (76 of 77)', !withInactiveProv.provs.includes(pName) && withInactiveProv.provs.length === 76, { province: pName, offered: withInactiveProv.provs.includes(pName), count: withInactiveProv.provs.length });
  await L.tab(page, 'tabPage2'); await firstRow(page, 'grid1'); await toggle(page, 'grid1', 'actionButton1');
  check('J3.3 Province toggled back to its original state', (await activeOfFirst(page, 'grid1')) === pActive, { now: await activeOfFirst(page, 'grid1') });

  // --- District inactive ---
  await L.tab(page, 'tabPage1');
  const dRow = await firstRow(page, 'grid5');          // District code | Province | District | Active
  const [, dProv, dName, dActive] = dRow;
  await toggle(page, 'grid5', 'actionButton2');
  const dAfter = await activeOfFirst(page, 'grid5');
  check('J3.4 District Active/Inactive flips the Active column', dAfter !== dActive, { district: dName, before: dActive, after: dAfter });
  const withInactiveDist = await postcodeNewOptions(page, dProv);
  check('J3.5 an inactive District is NOT offered under its Province', Array.isArray(withInactiveDist.dists) && !withInactiveDist.dists.includes(dName), { province: dProv, district: dName, offered: (withInactiveDist.dists || []).includes(dName) });
  await L.tab(page, 'tabPage1'); await firstRow(page, 'grid5'); await toggle(page, 'grid5', 'actionButton2');
  check('J3.6 District toggled back to its original state', (await activeOfFirst(page, 'grid5')) === dActive, { now: await activeOfFirst(page, 'grid5') });

  // --- Edit pre-fills the cascade ---
  await L.tab(page, 'tabPage4');
  const [eProv, eDist, eSub, ePc] = await firstRow(page, 'grid7');
  await page.click('.mx-name-grid7 .mx-name-editButton7');
  await page.waitForSelector(SEL.prov, { state: 'visible' }); await L.settle(page, 700);
  const shown = await page.evaluate(w => [1, 2, 3].map(i => { const s = document.querySelector(`${w} .mx-name-referenceSelector${i} select`); return s.options[s.selectedIndex]?.textContent.trim(); })
    .concat(document.querySelector(`${w} .mx-name-textBox1 input`).value), W);
  await page.screenshot({ path: L.SHOTS + '/j3-edit-postcode-1280.png' });
  check('J3.7 Edit opens with the row\'s Province/District/Sub district/postcode selected', JSON.stringify(shown) === JSON.stringify([eProv, eDist, eSub, ePc]), { row: [eProv, eDist, eSub, ePc], shown });
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page);

  await L.logout(browser);
  require('fs').writeFileSync(L.SHOTS + '/../j3-result.json', JSON.stringify(out, null, 1));
  process.exit(out.every(c => c.ok) ? 0 : 1);
})().catch(e => { console.error('J3 FAULT:', e.message); process.exit(2); });
