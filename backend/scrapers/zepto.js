const { getPage, saveCookies } = require('../browser');
const path = require('path');
const fs = require('fs');

const FLAG = path.join(__dirname, '../cookies/zepto_loc.flag');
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
    await page.goto('https://www.zeptonow.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    // Click the location button
    await page.waitForSelector('.max-w-\\[170px\\] > span', { timeout: 20000 });
    await page.click('.max-w-\\[170px\\] > span');
    await new Promise(r => setTimeout(r, 2000));

    // Type pincode in search field
    await page.waitForSelector('[placeholder="Search a new address"]', { timeout: 15000 });
    await page.click('[placeholder="Search a new address"]');
    await new Promise(r => setTimeout(r, 500));
    await page.type('[placeholder="Search a new address"]', pincode, { delay: 80 });
    await new Promise(r => setTimeout(r, 3000));

    // Select first suggestion
    await page.waitForSelector('.flex:nth-child(1) > .ml-4 > div > .font-heading', { timeout: 10000 });
    await page.click('.flex:nth-child(1) > .ml-4 > div > .font-heading');
    await new Promise(r => setTimeout(r, 2000));

    // Confirm
    try {
      await page.waitForSelector('.bg-skin-primary > .flex', { timeout: 8000 });
      await page.click('.bg-skin-primary > .flex');
      await new Promise(r => setTimeout(r, 3000));
    } catch {}

    await saveCookies('zepto');
    locationSet = true;
    fs.writeFileSync(FLAG, '1');
    console.log('[zepto] location set');
  } catch (err) {
    console.error('[zepto] location error:', err.message);
  }
}

async function searchZepto(query, pincode) {
  const page = await getPage('zepto');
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

        // Snippet-based response (similar structure to Blinkit)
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
      await page.goto(`https://www.zeptonow.com/search?query=${encodeURIComponent(query)}`, {
        waitUntil: 'networkidle2',
        timeout: 15000,
      });
      await new Promise(r => setTimeout(r, 2000));

      if (captured) {
        clearTimeout(timer);
        return finish(cheapest(captured));
      }

      // DOM fallback using data-testid selectors
      const domProducts = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('a[data-testid="product-card"]'));
        return cards.map(card => {
          const name = card.querySelector('[data-testid="product-card-name"]')?.textContent.trim();
          const price = card.querySelector('[data-testid="product-card-price"]')?.textContent.trim();
          const qty = card.querySelector('[data-testid="product-card-quantity"] h5')?.textContent.trim() || '';
          const notifyBtn = card.querySelector('button[aria-label="Notify"]');
          if (!name || !price) return null;
          return { name, price, qty, available: !notifyBtn };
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

module.exports = { searchZepto };
