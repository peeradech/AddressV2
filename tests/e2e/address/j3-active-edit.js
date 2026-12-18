// J3 — Active/Inactive on Province + District (Data grid 2 row buttons, Status badge), whether the Postcode
// Combo boxes honour IsActive, and that Edit pre-fills the cascade. Restores every flag it flips, so it can repeat
// on the same DB.
const L = require('./lib');
const out = [];
const check = (id, ok, detail) => { out.push({ id, ok, detail }); console.log(JSON.stringify({ id, ok, detail })); };
const W = '.mx-window';

const firstRow = async (page, grid) => (await L.rows(page, grid))[0] || [];
// Status is the badge column: 'Active' or 'Inactive'
const statusOf = row => row.find(c => c === 'Active' || c === 'Inactive');
async function toggleFirst(page, grid, btn) {
  await page.locator(`.mx-name-${grid} .mx-name-${btn}`).first().click();
  await L.settle(page, 1500); await L.closeDialog(page);
}
async function postcodeNewOptions(page, provinceLabel) {
  await L.tab(page, 'tabPage4');
  await page.click('.mx-name-btnNewPostcode');
  await page.waitForSelector(`${W} .mx-name-cbProvince`, { state: 'visible' }); await L.settle(page, 800);
  const provs = await L.comboOptions(page, 'cbProvince', W);
  let dists = null;
  if (provinceLabel && provs.includes(provinceLabel)) { await L.comboPick(page, 'cbProvince', provinceLabel, W); dists = await L.comboOptions(page, 'cbDistrict', W); }
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page, 600);
  await page.waitForSelector(`${W} .mx-name-cbProvince`, { state: 'detached', timeout: 10000 }).catch(() => {});
  return { provs, dists };
}

(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page);

  // --- Province inactive ---  row: Code | Province (TH) | Province (EN) | Status | actions
  await L.tab(page, 'tabPage2');
  const [, pName] = await firstRow(page, 'dgProvince');
  const pActive = statusOf(await firstRow(page, 'dgProvince'));
  await toggleFirst(page, 'dgProvince', 'btnToggleProvince');
  const pAfter = statusOf(await firstRow(page, 'dgProvince'));
  check('J3.1 Province Active/Inactive flips the Status badge', pAfter !== pActive, { province: pName, before: pActive, after: pAfter });
  const withInactiveProv = await postcodeNewOptions(page, null);
  check('J3.2 an inactive Province is NOT offered in the Postcode picker (76 of 77)', !withInactiveProv.provs.includes(pName) && withInactiveProv.provs.length === 76, { province: pName, offered: withInactiveProv.provs.includes(pName), count: withInactiveProv.provs.length });
  await L.tab(page, 'tabPage2'); await toggleFirst(page, 'dgProvince', 'btnToggleProvince');
  check('J3.3 Province toggled back to its original state', statusOf(await firstRow(page, 'dgProvince')) === pActive, { now: statusOf(await firstRow(page, 'dgProvince')) });

  // --- District inactive ---  row: Code | Province | District (TH) | District (EN) | Status | actions
  await L.tab(page, 'tabPage1');
  const [, dProv, dName] = await firstRow(page, 'dgDistrict');
  const dActive = statusOf(await firstRow(page, 'dgDistrict'));
  await toggleFirst(page, 'dgDistrict', 'btnToggleDistrict');
  const dAfter = statusOf(await firstRow(page, 'dgDistrict'));
  check('J3.4 District Active/Inactive flips the Status badge', dAfter !== dActive, { district: dName, before: dActive, after: dAfter });
  const withInactiveDist = await postcodeNewOptions(page, dProv);
  check('J3.5 an inactive District is NOT offered under its Province', Array.isArray(withInactiveDist.dists) && !withInactiveDist.dists.includes(dName), { province: dProv, district: dName, offered: (withInactiveDist.dists || []).includes(dName), options: (withInactiveDist.dists || []).length });
  await L.tab(page, 'tabPage1'); await toggleFirst(page, 'dgDistrict', 'btnToggleDistrict');
  check('J3.6 District toggled back to its original state', statusOf(await firstRow(page, 'dgDistrict')) === dActive, { now: statusOf(await firstRow(page, 'dgDistrict')) });

  // --- Edit pre-fills the cascade ---  row: Province | District | Sub district | Postcode | Remark | Status | actions
  await L.tab(page, 'tabPage4');
  const [eProv, eDist, eSub, ePc] = await firstRow(page, 'dgPostcode');
  await page.locator('.mx-name-dgPostcode .mx-name-btnEditPostcode').first().click();
  await page.waitForSelector(`${W} .mx-name-cbProvince`, { state: 'visible' }); await L.settle(page, 1000);
  const shown = [await L.comboValue(page, 'cbProvince', W), await L.comboValue(page, 'cbDistrict', W), await L.comboValue(page, 'cbSubDistrict', W),
    await page.inputValue(`${W} .mx-name-textBox1 input`)];
  await page.screenshot({ path: L.SHOTS + '/j3-edit-postcode-1280.png' });
  check('J3.7 Edit opens with the row\'s Province/District/Sub district/postcode selected', JSON.stringify(shown) === JSON.stringify([eProv, eDist, eSub, ePc]), { row: [eProv, eDist, eSub, ePc], shown });
  await page.click(`${W} .mx-name-actionButton2`); await L.settle(page);

  await L.logout(browser);
  require('fs').writeFileSync(L.SHOTS + '/../j3-result.json', JSON.stringify(out, null, 1));
  process.exit(out.every(c => c.ok) ? 0 : 1);
})().catch(e => { console.error('J3 FAULT:', e.message); process.exit(2); });
