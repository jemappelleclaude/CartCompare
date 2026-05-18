const { getPage, saveCookies } = require('../browser');
const path = require('path');
const fs = require('fs');

const FLAG = path.join(__dirname, '../cookies/flipkart_loc.flag');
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
    await page.goto('https://www.flipkart.com/grocery/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    // Try to set pincode if prompted
    try {
      const pincodeInput = await page.$('input[name="pincode"], input[placeholder*="pincode"], input[placeholder*="Pincode"]');
      if (pincodeInput) {
        await pincodeInput.type(pincode, { delay: 80 });
        await page.keyboard.press('Enter');
        await new Promise(r => setTimeout(r, 2000));
      }
    } catch {}

    await saveCookies('flipkart');
    locationSet = true;
    fs.writeFileSync(FLAG, '1');
    console.log('[flipkart] location set');
  } catch (err) {
    console.error('[flipkart] location error:', err.message);
  }
}

async function searchFlipkart(query, pincode) {
  const page = await getPage('flipkart');
  await ensureLocation(page, pincode);

  try {
    // Flipkart grocery search URL
    const url = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}&marketplace=GROCERY`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
    await new Promise(r => setTimeout(r, 2000));

    const products = await page.evaluate(() => {
      // Flipkart product cards in search results
      const cards = Array.from(document.querySelectorAll('[data-id], ._1AtVbE, .yKfJKb'));

      return cards.slice(0, 20).map(card => {
        const name = card.querySelector('._4rR01T, .s1Q9rs, [class*="title"]')?.textContent.trim();
        const priceEl = card.querySelector('._30jeq3, ._1_WHN1, [class*="price"]');
        const price = priceEl?.textContent.trim();
        if (!name || !price || !price.includes('₹')) return null;

        const qty = card.querySelector('._1fQZEK, [class*="unit"], [class*="weight"]')?.textContent.trim() || '';
        const oos = !!card.querySelector('[class*="sold-out"], [class*="unavailable"]');

        return { name, price, qty, available: !oos };
      }).filter(Boolean);
    });

    return cheapest(products.map(p => ({ ...p, price: parsePrice(p.price) })));
  } catch (err) {
    console.error('[flipkart] search error:', err.message);
    return null;
  }
}

module.exports = { searchFlipkart };
