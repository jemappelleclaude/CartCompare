const { getPage, saveCookies } = require('../browser');
const path = require('path');
const fs = require('fs');

const FLAG = path.join(__dirname, '../cookies/amazon_loc.flag');
let locationSet = fs.existsSync(FLAG);

function parsePrice(text) {
  if (!text) return null;
  const m = String(text).replace(/[₹,\s]/g, '').match(/^(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

function cheapest(products) {
  const available = products.filter(p => p.available && p.price !== null);
  if (!available.length) return null;
  return available.reduce((min, p) => (p.price < min.price ? p : min));
}

async function ensureLocation(page, pincode) {
  if (locationSet) return;

  try {
    await page.goto('https://www.amazon.in', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));

    // Click the location/delivery-to widget
    try {
      await page.waitForSelector('#nav-global-location-popover-link', { timeout: 8000 });
      await page.click('#nav-global-location-popover-link');
      await new Promise(r => setTimeout(r, 1500));

      // Enter pincode in the modal
      const inputSel = 'input[data-action-type="SET_PINCODE"], input[placeholder*="pincode"]';
      await page.waitForSelector(inputSel, { timeout: 8000 });
      await page.type(inputSel, pincode, { delay: 80 });

      const applyBtn = await page.$('input[data-action-type="SET_PINCODE"] ~ button, [data-action="a-popover-apply"]');
      if (applyBtn) {
        await applyBtn.click();
      } else {
        await page.keyboard.press('Enter');
      }
      await new Promise(r => setTimeout(r, 2000));
    } catch {}

    await saveCookies('amazon');
    locationSet = true;
    fs.writeFileSync(FLAG, '1');
    console.log('[amazon] location set');
  } catch (err) {
    console.error('[amazon] location error:', err.message);
  }
}

async function searchAmazon(query, pincode) {
  const page = await getPage('amazon');
  await ensureLocation(page, pincode);

  try {
    // Search within Amazon Fresh / Now (quick delivery)
    const url = `https://www.amazon.in/s?k=${encodeURIComponent(query)}&i=amazonfresh`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
    await new Promise(r => setTimeout(r, 2000));

    const products = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('[data-component-type="s-search-result"]'));

      return cards.slice(0, 20).map(card => {
        const name = card.querySelector('h2 span, .a-size-medium')?.textContent.trim();
        const wholePart = card.querySelector('.a-price-whole')?.textContent.replace(/[,\.]/g, '').trim();
        const fracPart = card.querySelector('.a-price-fraction')?.textContent.trim() || '00';
        const price = wholePart ? `${wholePart}.${fracPart}` : null;
        const qty = card.querySelector('.a-size-small.a-color-secondary')?.textContent.trim() || '';
        const oos = !!card.querySelector('.a-color-price[contains="unavailable"], [class*="out-of-stock"]');

        if (!name || !price) return null;
        return { name, price, qty, available: !oos };
      }).filter(Boolean);
    });

    return cheapest(products.map(p => ({ ...p, price: parsePrice(p.price) })));
  } catch (err) {
    console.error('[amazon] search error:', err.message);
    return null;
  }
}

module.exports = { searchAmazon };
