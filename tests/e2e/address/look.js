// LOOK pass: overview, Postcode tab and Postcode popup at 1280 and 390.
const L = require('./lib');
(async () => {
  for (const w of [1280, 390]) {
    const { browser, page } = await L.open({ width: w, height: w === 390 ? 844 : 900 });
    await page.click(w === 390 ? '.mx-name-sidebarToggle3' : '.mx-name-navigationTree3-1').catch(() => {});
    if (w === 390) { await L.settle(page, 600); await page.click('.mx-name-navigationTree3-1'); }
    await page.waitForSelector('.mx-name-tabControl1'); await L.settle(page, 900);
    await page.screenshot({ path: `${L.SHOTS}/look-overview-${w}.png`, fullPage: w === 390 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const step2 = await page.$eval('.mx-name-actionButton6', b => { const r = b.getBoundingClientRect(); return { right: Math.round(r.right), vw: innerWidth }; });
    await L.tab(page, 'tabPage4');
    await page.screenshot({ path: `${L.SHOTS}/look-postcode-tab-${w}.png`, fullPage: w === 390 });
    await page.click('.mx-name-newButton7'); await page.waitForSelector('.mx-window .mx-name-referenceSelector1'); await L.settle(page, 700);
    await page.click('.mx-window .mx-name-actionButton1'); await L.settle(page, 1200);
    await page.screenshot({ path: `${L.SHOTS}/look-postcode-popup-${w}.png` });
    console.log(JSON.stringify({ width: w, horizontalOverflowPx: overflow, step2Button: step2 }));
    await L.logout(browser);
  }
})().catch(e => { console.error('LOOK FAULT', e.message); process.exit(2); });
