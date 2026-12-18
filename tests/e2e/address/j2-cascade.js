// J2 — the Province → District → Sub district cascade on Address.Postcode_NewEdit (Combo boxes, React client),
// plus ACT_SavePostcode's validations. Needs J1's data. Writes records (there is no Delete in the UI), so run it on a
// fresh DB after J1. Cross-checks every option count against the Data grid 2 on another tab, filtered by its
// drop-down filter (a different widget and query path).
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const W = '.mx-window';
// unique per run, so the journey can repeat on the same DB (there is no Delete to clean up with)
const RUN = String(Math.floor(1000 + Math.random() * 8999)); const PC_BAD = '8' + RUN, PC_OK = '9' + RUN;
const opts = (page, cb) => L.comboOptions(page, cb, W);
const val = (page, cb) => L.comboValue(page, cb, W);
const pick = (page, cb, label) => L.comboPick(page, cb, label, W);
const validations = page => page.$$eval(`${W} .mx-validation-message`, a => a.map(x => x.textContent.trim()).filter(Boolean));
const popupOpen = page => page.isVisible(`${W} .mx-name-cbProvince`);

// Count rows of a grid after filtering it by one of its drop-down filters.
async function gridCountBy(page, tabName, grid, filter, label) {
  await L.tab(page, tabName);
  await L.dropdownFilter(page, filter, label);
  const n = await L.gridTotal(page, grid);
  await L.dropdownFilter(page, filter, 'None');
  return n;
}
async function openNew(page) {
  await page.waitForSelector(`${W} .mx-name-cbProvince`, { state: 'detached', timeout: 10000 }).catch(() => {});
  await L.tab(page, 'tabPage4');
  await page.click('.mx-name-btnNewPostcode');
  await page.waitForSelector(`${W} .mx-name-cbProvince`, { state: 'visible' }); await L.settle(page, 800);
  if ((await page.$$(`${W} .mx-name-cbProvince`)).length !== 1) throw new Error('more than one postcode popup in the DOM');
}
const cancel = async page => { await page.click(`${W} .mx-name-actionButton2`); await L.settle(page, 600); };
// Save, then wait (≤10s) for one of the two real outcomes: the popup closes, or a validation message renders.
async function save(page) {
  await page.click(`${W} .mx-name-actionButton1`);
  await page.waitForFunction((w) => !document.querySelector(w + ' .mx-name-cbProvince') ||
    document.querySelector(w + ' .mx-validation-message'), W, { timeout: 10000 }).catch(() => {});
  await L.settle(page, 500);
}

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);

  // --- cascade narrowing ---
  await openNew(page);
  const provs = await opts(page, 'cbProvince');
  check('J2.1 Province lists all 77 provinces', provs.length === 77, { count: provs.length });
  check('J2.2 District + Sub district empty before a Province is chosen',
    (await opts(page, 'cbDistrict')).length === 0 && (await opts(page, 'cbSubDistrict')).length === 0, {});
  const P1 = provs.find(p => p.includes('กรุงเทพ')) || provs[0];
  const P2 = provs.find(p => p.includes('เชียงใหม่')) || provs[1];
  await pick(page, 'cbProvince', P1);
  const d1 = await opts(page, 'cbDistrict');
  const subAfterProv = await opts(page, 'cbSubDistrict');
  check('J2.3 Sub district still empty after Province only', subAfterProv.length === 0, { subOpts: subAfterProv.length });
  const D1 = d1[0];
  await pick(page, 'cbDistrict', D1);
  const s1 = await opts(page, 'cbSubDistrict');
  const S1 = s1[0];
  await pick(page, 'cbSubDistrict', S1);
  await cancel(page);
  check('J2.4 Cancel closes the popup', !(await popupOpen(page)), {});

  const gridD1 = await gridCountBy(page, 'tabPage1', 'dgDistrict', 'fDistrictProvince', P1);
  check('J2.5 District options for Province = District grid filtered by that Province', d1.length === gridD1, { province: P1, options: d1.length, grid: gridD1 });
  const gridS1 = await gridCountBy(page, 'tabPage3', 'dgSubDistrict', 'fSubDistrict', D1);
  check('J2.6 Sub district options for District = Sub district grid filtered by that District', s1.length === gridS1, { district: D1, options: s1.length, grid: gridS1 });

  // --- parent change after children were picked ---
  await openNew(page);
  await pick(page, 'cbProvince', P1); await pick(page, 'cbDistrict', D1); await pick(page, 'cbSubDistrict', S1);
  await page.fill(`${W} .mx-name-textBox1 input`, PC_BAD);
  await pick(page, 'cbProvince', P2);
  const afterChange = { district: await val(page, 'cbDistrict'), sub: await val(page, 'cbSubDistrict'), districtOptions: (await opts(page, 'cbDistrict')).slice(0, 3) };
  check('J2.7 changing Province clears the District and Sub district already chosen', afterChange.district === '' && afterChange.sub === '', { from: P1, to: P2, ...afterChange });
  await page.screenshot({ path: L.SHOTS + '/j2-province-changed-1280.png' });
  await save(page);
  const savedMismatch = !(await popupOpen(page));
  check('J2.8 Save refuses once the cleared District / Sub district are missing', !savedMismatch, { saved: savedMismatch, messages: savedMismatch ? [] : await validations(page) });
  if (!savedMismatch) await cancel(page);

  // --- validations on Save ---
  await openNew(page);
  await save(page);
  const empty = await validations(page);
  const want = ['Please select a province.', 'Please select a district.', 'Please select a SubDistrict.', 'Postcode cannot be empty.'];
  check('J2.9 empty Save shows all four messages and stays open', want.every(w => empty.includes(w)) && await popupOpen(page), { messages: empty });
  await page.screenshot({ path: L.SHOTS + '/j2-empty-save-1280.png' });
  await cancel(page);

  // valid save, then the exact duplicate (5 digits, no spaces: the input has maxlength=5, so a padded
  // value is TRUNCATED by the browser before trim runs — see J2.12)
  await openNew(page);
  await pick(page, 'cbProvince', P2);
  const D2 = (await opts(page, 'cbDistrict'))[0]; await pick(page, 'cbDistrict', D2);
  const S2 = (await opts(page, 'cbSubDistrict'))[0]; await pick(page, 'cbSubDistrict', S2);
  await cancel(page);
  async function newWith(pc) {
    await openNew(page);
    await pick(page, 'cbProvince', P2); await pick(page, 'cbDistrict', D2); await pick(page, 'cbSubDistrict', S2);
    await page.fill(`${W} .mx-name-textBox1 input`, pc);
    await save(page);
    const r = { saved: !(await popupOpen(page)), messages: await validations(page) };
    if (!r.saved) await cancel(page);
    return r;
  }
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
