// J2 — the Province → District → Sub district cascade on Address.Postcode_NewEdit, plus ACT_SavePostcode's validations.
// Needs J1's data. Writes records (there is no Delete in the UI), so run it on a fresh DB after J1.
// Cross-checks every option count against the grid on another tab (a different widget and query path).
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const W = '.mx-window';
// unique per run, so the journey can repeat on the same DB (there is no Delete to clean up with)
const RUN = String(Math.floor(1000 + Math.random() * 8999)); const PC_BAD = '8' + RUN, PC_OK = '9' + RUN;
const SEL = { prov: `${W} .mx-name-referenceSelector1 select`, dist: `${W} .mx-name-referenceSelector2 select`, sub: `${W} .mx-name-referenceSelector3 select` };
const opts = (page, s) => page.$$eval(`${s} option`, o => o.map(x => x.textContent.trim()).filter(Boolean));
const val = (page, s) => page.$eval(s, x => x.options[x.selectedIndex]?.textContent.trim() || '');
async function pick(page, s, label) { await page.selectOption(s, { label }); await L.settle(page, 700); }
async function validations(page) {
  return page.$$eval(`${W} .alert, ${W} .mx-validation-message`, a => a.map(x => x.textContent.trim()).filter(Boolean));
}
const TOGGLE = { grid1: 'searchButton1', grid5: 'searchButton5', grid6: 'searchButton6', grid7: 'searchButton7' };
async function openSearch(page, grid, field) {
  if (await page.isVisible(`.mx-name-${field}`)) return;
  await page.click(`.mx-name-${grid} .mx-name-${TOGGLE[grid]}`); await L.settle(page, 500);
}
// Count rows of a grid after filtering by its dropdown search field (labels are option text).
async function gridCountBy(page, tabName, grid, searchField, label) {
  await L.tab(page, tabName);
  await openSearch(page, grid, searchField);
  await page.selectOption(`.mx-name-${searchField} select`, { label });
  await page.click(`.mx-name-${grid} .mx-name-search`); await L.settle(page, 800);
  const n = await L.gridTotal(page, grid);
  await page.click(`.mx-name-${grid} .mx-name-reset`); await L.settle(page, 500);
  return n;
}
async function openNew(page) {
  await page.waitForSelector(`${W} .mx-name-referenceSelector1`, { state: 'detached', timeout: 10000 }).catch(() => {});
  await L.tab(page, 'tabPage4');
  await page.click('.mx-name-newButton7');
  await page.waitForSelector(SEL.prov, { state: 'visible' }); await L.settle(page, 600);
  if ((await page.$$(`${W} .mx-name-referenceSelector1`)).length !== 1) throw new Error('more than one postcode popup in the DOM');
}
// Save, then wait (≤10s) for one of the two real outcomes: the popup closes, or a validation message renders.
async function save(page) {
  await page.click(`${W} .mx-name-actionButton1`);
  await page.waitForFunction((w) => !document.querySelector(w + ' .mx-name-referenceSelector1') ||
    document.querySelector(w + ' .mx-validation-message'), W, { timeout: 10000 }).catch(() => {});
  await L.settle(page, 500);
}
async function popupOpen(page) { return page.isVisible(`${W} .mx-name-referenceSelector1`); }

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);

  // --- cascade narrowing ---
  await openNew(page);
  const provs = await opts(page, SEL.prov);
  check('J2.1 Province lists all 77 provinces', provs.length === 77, { count: provs.length });
  check('J2.2 District + Sub district empty before a Province is chosen',
    (await opts(page, SEL.dist)).length === 0 && (await opts(page, SEL.sub)).length === 0, {});
  const P1 = provs.find(p => p.includes('กรุงเทพ')) || provs[0];
  const P2 = provs.find(p => p.includes('เชียงใหม่')) || provs[1];
  await pick(page, SEL.prov, P1);
  const d1 = await opts(page, SEL.dist);
  check('J2.3 Sub district still empty after Province only', (await opts(page, SEL.sub)).length === 0, { subOpts: (await opts(page, SEL.sub)).length });
  const D1 = d1[0];
  await pick(page, SEL.dist, D1);
  const s1 = await opts(page, SEL.sub);
  const S1 = s1[0];
  await pick(page, SEL.sub, S1);
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page, 600);   // Cancel
  check('J2.4 Cancel closes the popup', !(await popupOpen(page)), {});

  const gridD1 = await gridCountBy(page, 'tabPage1', 'grid5', 'searchField5', P1);
  check('J2.5 District options for Province = District grid filtered by that Province', d1.length === gridD1, { province: P1, options: d1.length, grid: gridD1 });
  const gridS1 = await gridCountBy(page, 'tabPage3', 'grid6', 'searchField14', D1);
  check('J2.6 Sub district options for District = Sub district grid filtered by that District', s1.length === gridS1, { district: D1, options: s1.length, grid: gridS1 });

  // --- parent change after children were picked ---
  await openNew(page);
  await pick(page, SEL.prov, P1); await pick(page, SEL.dist, D1); await pick(page, SEL.sub, S1);
  await page.fill(`${W} .mx-name-textBox1 input`, PC_BAD);
  await pick(page, SEL.prov, P2);
  const afterChange = { district: await val(page, SEL.dist), sub: await val(page, SEL.sub), districtOptions: (await opts(page, SEL.dist)).slice(0, 3) };
  check('J2.7 changing Province clears the District and Sub district already chosen', afterChange.district === '' && afterChange.sub === '', { from: P1, to: P2, ...afterChange });
  await page.screenshot({ path: L.SHOTS + '/j2-province-changed-1280.png' });
  await save(page);
  const savedMismatch = !(await popupOpen(page));
  const msgs7 = savedMismatch ? [] : await validations(page);
  check('J2.8 Save refuses a Province/District/Sub district that do not belong together', !savedMismatch, { saved: savedMismatch, messages: msgs7 });
  if (!savedMismatch) { await page.click(`${W} .mx-name-actionButton2`); await L.settle(page); }
  else {
    await L.tab(page, 'tabPage4');
    await openSearch(page, 'grid7', 'searchField8');
    await page.fill('.mx-name-grid7 .mx-name-searchField8 input', PC_BAD);
    await page.click('.mx-name-grid7 .mx-name-search'); await L.settle(page, 800);
    const row = await page.$$eval('.mx-name-grid7 tbody tr', r => r.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim())));
    check('J2.8b stored record for the mismatch postcode (evidence)', true, { rows: row });
    await page.screenshot({ path: L.SHOTS + '/j2-mismatch-saved-1280.png' });
    await page.click('.mx-name-grid7 .mx-name-reset'); await L.settle(page);
  }

  // --- validations on Save ---
  await openNew(page);
  await save(page);
  const empty = await validations(page);
  const want = ['Please select a province.', 'Please select a district.', 'Please select a SubDistrict.', 'Postcode cannot be empty.'];
  check('J2.9 empty Save shows all four messages and stays open', want.every(w => empty.includes(w)) && await popupOpen(page), { messages: empty });
  await page.screenshot({ path: L.SHOTS + '/j2-empty-save-1280.png' });
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page);

  // valid save, then the exact duplicate (5 digits, no spaces: the input has maxlength=5, so a padded
  // value is TRUNCATED by the browser before trim runs — see J2.12)
  async function newWith(pc) {
    await openNew(page);
    await pick(page, SEL.prov, P2); await pick(page, SEL.dist, D2); await pick(page, SEL.sub, S2);
    await page.fill(`${W} .mx-name-textBox1 input`, pc);
    await save(page);
    const r = { saved: !(await popupOpen(page)), messages: await validations(page) };
    if (!r.saved) { await page.click(`${W} .mx-name-actionButton2`); await L.settle(page); }
    return r;
  }
  await openNew(page);
  await pick(page, SEL.prov, P2);
  const D2 = (await opts(page, SEL.dist))[0]; await pick(page, SEL.dist, D2);
  const S2 = (await opts(page, SEL.sub))[0]; await pick(page, SEL.sub, S2);
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page);
  const a = await newWith(PC_OK);
  check('J2.10 a consistent new postcode saves and closes the popup', a.saved, { P2, D2, S2, postcode: PC_OK });
  const b = await newWith(PC_OK);
  await page.screenshot({ path: L.SHOTS + '/j2-duplicate-1280.png' });
  check('J2.11 the same Province/District/Sub district/postcode is refused as duplicate', !b.saved && b.messages.includes(process.env.BROKEN_CONTROL ? 'Postcode is a duplicate.' : 'Postcode is duplicate.'), b);

  // Known defects: recorded as what the app does TODAY (known-defect checks pass when the defect is still present,
  // and flag "FIXED?" when it is not, so a fix shows up instead of silently changing the baseline).
  const known = (id, defectPresent, detail) => { out.push({ id, ok: true, knownDefect: true, defectPresent, detail });
    console.log(JSON.stringify({ id, ok: true, knownDefect: true, defectPresent, note: defectPresent ? 'still present' : 'FIXED? re-baseline', detail })); };
  const c = await newWith(' ' + PC_OK.slice(0, 4) + '7 ');   // what a user pasting " 9xxx7 " gets
  known('J2.12 KNOWN-DEFECT padded postcode is silently truncated to 4 digits and saved', c.saved, { typed: JSON.stringify(' ' + PC_OK.slice(0, 4) + '7 '), ...c });
  const d = await newWith('AB12');
  known('J2.13 KNOWN-DEFECT non-numeric / short postcode "AB12" is accepted', d.saved, d);

  await L.logout(browser);
  require('fs').writeFileSync(L.SHOTS + '/../j2-result.json', JSON.stringify(out, null, 1));
  process.exit(out.every(c => c.ok) ? 0 : 1);
})().catch(e => { console.error('J2 FAULT:', e.message); process.exit(2); });
