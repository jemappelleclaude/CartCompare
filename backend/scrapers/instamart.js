const { getPage, saveCookies } = require('../browser');
const path = require('path');
const fs = require('fs');

const FLAG = path.join(__dirname, '../cookies/instamart_loc.flag');
let locationSet = fs.existsSync(FLAG);

function parsePrice(val) {
  if (val === null || val === undefined) return null;
  const m = String(val).replace(/[₹,\s]/g, '').match(/^(\d+(?:\.\d+)?)/);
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
    await page.goto('https://www.swiggy.com/instamart', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    // Click address/location button
    try {
      await page.waitForSelector('[data-testid="address-name"]', { timeout: 10000 });
      await page.click('[data-testid="address-name"]');
      await new Promise(r => setTimeout(r, 1500));
    } catch {
      console.log('[instamart] address-name selector not found, trying alternate flow');
    }

    // Click search location
    await page.waitForSelector('[data-testid="search-location"]', { timeout: 10000 });
    await page.click('[data-testid="search-location"]');
    await new Promise(r => setTimeout(r, 1500));

    // Type pincode
    const inputSel = '[placeholder*="Search for area"], [placeholder*="Search for your"]';
    await page.waitForSelector(inputSel, { timeout: 10000 });
    await page.click(inputSel);
    await page.type(inputSel, pincode, { delay: 80 });
    await new Promise(r => setTimeout(r, 3000));

    // Click first suggestion
    try {
      await page.waitForSelector('._11n32:nth-child(1)', { timeout: 8000 });
      await page.click('._11n32:nth-child(1)');
    } catch {
      await page.evaluate(() => {
        const els = document.querySelectorAll('._11n32');
        if (els.length) els[0].click();
      });
    }
    await new Promise(r => setTimeout(r, 2000));

    // Confirm button
    try {
      await page.waitForSelector('._2xPHa', { timeout: 6000 });
      await page.click('._2xPHa');
      await new Promise(r => setTimeout(r, 3000));
    } catch {}

    await saveCookies('instamart');
    locationSet = true;
    fs.writeFileSync(FLAG, '1');
    console.log('[instamart] location set');
  } catch (err) {
    console.error('[instamart] location error:', err.message);
  }
}

async function searchInstamart(query, pincode) {
  const page = await getPage('instamart');
  await ensureLocation(page, pincode);

  return new Promise(async (resolve) => {
    let done = false;
    let captured = null;

    const onResponse = async (response) => {
      if (done) return;
      const type = response.request().resourceType();
      if (!['xhr', 'fetch'].includes(type)) return;

      try {
        const text = await response.text();
        if (!text.includes('snippets') && !text.includes('final_price')) return;
        const json = JSON.parse(text);

        if (json?.response?.snippets) {
          const products = json.response.snippets
            .filter(s => s.data?.name && s.data?.identity?.id !== 'product_container')
            .map(s => ({
              name: typeof s.data.name === 'string' ? s.data.name : s.data.name?.text,
              price: parsePrice(s.data.final_price ?? s.data.price),
              qty: s.data.weight || s.data.quantity || '',
              available: !s.data.out_of_stock,
            }))
            .filter(p => p.name && p.price !== null);

          if (products.length) captured = products;
        }
      } catch {}
    };

    page.on('response', onResponse);

    const finish = (result) => {
      if (done) return;
      done = true;
      page.off('response', onResponse);
      resolve(result);
    };

    const timer = setTimeout(() => finish(captured ? cheapest(captured) : null), 18000);

    try {
      await page.goto(
        `https://www.swiggy.com/instamart/search?custom_back=true&query=${encodeURIComponent(query)}`,
        { waitUntil: 'networkidle2', timeout: 15000 }
      );
      await new Promise(r => setTimeout(r, 2000));

      if (captured) {
        clearTimeout(timer);
        return finish(cheapest(captured));
      }

      // DOM fallback
      const domProducts = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('[data-testid="default_container_ux4"]'));
        return cards.map(card => {
          const name = card.querySelector('.novMV, [class*="ItemName"]')?.textContent.trim();
          const price = card.querySelector('[data-testid="item-offer-price"]')?.textContent.trim();
          const qty = card.querySelector('._3eIPt, [class*="ItemWeight"]')?.textContent.trim() || '';
          const soldOut = !!card.querySelector('[data-testid="sold-out"]');
          if (!name || !price) return null;
          return { name, price, qty, available: !soldOut };
        }).filter(Boolean);
      });

      clearTimeout(timer);
      finish(cheapest(domProducts.map(p => ({ ...p, price: parsePrice(p.price) }))));
    } catch (err) {
      clearTimeout(timer);
      finish(captured ? cheapest(captured) : null);
    }
  });
}

module.exports = { searchInstamart };
