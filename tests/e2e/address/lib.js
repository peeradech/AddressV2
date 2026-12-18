// Shared helpers for the Address module journeys (Mendix 10.24, React client: Data grid 2, Combo box).
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:8081';
const SHOTS = process.env.OUT || 'tests/e2e/address/shots';

async function open({ width = 1280, height = 900 } = {}) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE + '/login.html');
  await page.fill('#usernameInput', process.env.TEST_USER || 'MxAdmin');
  await page.fill('#passwordInput', process.env.TEST_PASS || 'Admin123!');
  await page.click('#loginButton');
  await page.waitForSelector('.mx-page', { timeout: 30000 });
  return { browser, page };
}

async function settle(page, ms = 400) {
  await page.waitForFunction(() => !document.querySelector('.mx-progress, .mx-underlay.mx-progress'), null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(ms);
}

async function gotoOverview(page) {
  await page.click('.mx-name-navigationTree3-1');
  await page.waitForSelector('.mx-name-tabControl1');
  await settle(page, 800);
}

async function tab(page, name) {
  await page.click(`.mx-name-tabControl1 a.mx-name-${name}`);
  await settle(page, 600);
}

// "1 to 20 of 77" → 77
async function gridTotal(page, grid) {
  const t = await page.textContent(`.mx-name-${grid} .mx-grid-paging-status, .mx-name-${grid} .mx-grid-pagingbar, .mx-name-${grid} .paging-status`, { timeout: 5000 }).catch(() => '');
  if (/no items|^\s*$/i.test(t || '') && await page.$(`.mx-name-${grid} .widget-datagrid`)) return 0;
  const m = (t || '').match(/of\s+([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}

async function dialogText(page) {
  const d = await page.$('.mx-dialog .mx-dialog-body, .modal-dialog .modal-body');
  return d ? (await d.textContent()).trim() : null;
}

// Close every open message dialog (they stack).
async function closeDialog(page) {
  for (let i = 0; i < 5; i++) {
    const btns = await page.$$('.mx-dialog.mx-dialog-info .mx-dialog-footer button, .mx-dialog.mx-dialog-warning .mx-dialog-footer button, .mx-dialog.mx-dialog-error .mx-dialog-footer button');
    if (!btns.length) return;
    const btn = btns[btns.length - 1];   // topmost dialog is last in the DOM
    await btn.click(); await settle(page, 300);
  }
}

// Wait for a message dialog and return its text (null on timeout).
async function waitDialog(page, timeout = 300000) {
  const el = await page.waitForSelector('.mx-dialog.mx-dialog-info, .mx-dialog.mx-dialog-warning, .mx-dialog.mx-dialog-error', { timeout }).catch(() => null);
  if (!el) return null;
  const body = await el.$('.mx-dialog-body');
  return body ? (await body.textContent()).trim() : (await el.textContent()).trim();
}


// ---- Data grid 2 ----
// Body rows as arrays of cell texts (the header row has no gridcells and is skipped).
async function rows(page, grid) {
  await page.waitForSelector(`.mx-name-${grid} [role="row"] [role="gridcell"]`, { timeout: 20000 }).catch(() => {});
  return page.$$eval(`.mx-name-${grid} [role="row"]`, r => r.map(x => [...x.querySelectorAll('[role="gridcell"]')].map(c => c.textContent.trim())).filter(c => c.length));
}
// Pick an option in a Data grid 2 drop-down filter; label 'None' clears it.
async function dropdownFilter(page, filter, label) {
  await page.click(`.mx-name-${filter} .widget-dropdown-filter-input-container`); await settle(page, 600);
  const exact = new RegExp('^\\s*' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$');
  await page.locator('.widget-dropdown-filter-menu [role="option"]').filter({ hasText: exact }).first().click();
  await settle(page, 1500);
}

// ---- Combo box (association) ----
const comboValue = (page, name, scope = '') => page.textContent(`${scope} .mx-name-${name} .widget-combobox-selected-items`).then(t => (t || '').trim()).catch(() => null);
// Open a combo box, return its option texts, and leave it open.
async function comboOpen(page, name, scope = '') {
  await page.click(`${scope} .mx-name-${name} .widget-combobox-input-container`); await settle(page, 1200);
  return page.$$eval('.widget-combobox-menu [role="option"], [role="listbox"] [role="option"]', l => l.map(x => x.textContent.trim()).filter(t => t && !/^no options/i.test(t)));
}
// Close an open combo box menu by clicking its toggle again. (Escape closes the whole popup, and a click elsewhere
// blurs it, which selects the highlighted option.)
async function comboClose(page, name, scope = '') {
  if (await page.isVisible(`${scope} .mx-name-${name} .widget-combobox-input-container[aria-expanded="true"], ${scope} .mx-name-${name} input[aria-expanded="true"]`).catch(() => false)) {
    await page.click(`${scope} .mx-name-${name} .widget-combobox-down-arrow, ${scope} .mx-name-${name} .widget-combobox-input-container`).catch(() => {});
  }
  await settle(page, 400);
}
async function comboOptions(page, name, scope = '') { const o = await comboOpen(page, name, scope); await comboClose(page, name, scope); return o; }
async function comboPick(page, name, label, scope = '') {
  await comboOpen(page, name, scope);
  await page.locator('[role="option"]', { hasText: label }).filter({ hasText: new RegExp('^\\s*' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }).first().click();
  await settle(page, 1200);
}

async function logout(browser) { await browser.close(); }

module.exports = { BASE, SHOTS, open, settle, gotoOverview, tab, gridTotal, dialogText, closeDialog, waitDialog, logout,
  rows, dropdownFilter, comboValue, comboOpen, comboClose, comboOptions, comboPick };
