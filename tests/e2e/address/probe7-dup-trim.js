// Isolate the duplicate rule: save A then B with the same Province/District/Sub district/postcode.
// Variant "plain": both '9xxxx'. Variant "spaced": A = ' 9xxxx ', B = '9xxxx'. Count rows by paging total after each.
const L = require('./lib');
const W = '.mx-window';
const S = { prov: `${W} .mx-name-referenceSelector1 select`, dist: `${W} .mx-name-referenceSelector2 select`, sub: `${W} .mx-name-referenceSelector3 select` };
async function newPostcode(page, typed) {
  await page.waitForSelector(`${W} .mx-name-referenceSelector1`, { state: 'detached', timeout: 10000 }).catch(() => {});
  await page.click('.mx-name-newButton7'); await page.waitForSelector(S.prov, { state: 'visible' }); await L.settle(page, 600);
  for (const [s, l] of [[S.prov, 'เชียงใหม่'], [S.dist, 'เมืองเชียงใหม่'], [S.sub, 'ศรีภูมิ']]) { await page.selectOption(s, { label: l }); await L.settle(page, 700); }
  await page.fill(`${W} .mx-name-textBox1 input`, typed);
  await page.click(`${W} .mx-name-actionButton1`);
  await page.waitForFunction((w) => !document.querySelector(w + ' .mx-name-referenceSelector1') || document.querySelector(w + ' .mx-validation-message'), W, { timeout: 10000 }).catch(() => {});
  await L.settle(page, 800);
  const msg = await page.$$eval(`${W} .mx-validation-message`, a => a.map(x => x.textContent.trim()));
  const open = await page.isVisible(`${W} .mx-name-referenceSelector1`);
  if (open) { await page.click(`${W} .mx-name-actionButton2`); await L.settle(page, 600); }
  return { typed: JSON.stringify(typed), saved: !open, msg };
}
async function count(page, pc) {
  if (!(await page.isVisible('.mx-name-searchField8'))) { await page.click('.mx-name-grid7 .mx-name-searchButton7'); await L.settle(page, 500); }
  await page.fill('.mx-name-grid7 .mx-name-searchField8 input', pc);
  await page.press('.mx-name-grid7 .mx-name-searchField8 input', 'Enter'); await L.settle(page, 1200);
  const n = await L.gridTotal(page, 'grid7');
  await page.click('.mx-name-grid7 .mx-name-reset'); await L.settle(page, 600);
  return n;
}
(async () => {
  const { browser, page } = await L.open();
  await L.gotoOverview(page); await L.tab(page, 'tabPage4');
  const r = String(Math.floor(1000 + Math.random() * 8999));
  for (const [name, a, b, pc] of [['plain', '7' + r, '7' + r, '7' + r], ['spaced', ` 6${r} `, '6' + r, '6' + r]]) {
    const A = await newPostcode(page, a); const nA = await count(page, pc);
    const B = await newPostcode(page, b); const nB = await count(page, pc);
    console.log(JSON.stringify({ variant: name, A, rowsAfterA: nA, B, rowsAfterB: nB, duplicateStored: nB > 1 }));
  }
  await L.logout(browser);
})().catch(e => { console.error('FAULT', e.message); process.exit(2); });
