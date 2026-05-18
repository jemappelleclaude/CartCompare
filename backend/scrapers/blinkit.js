const { getPage, saveCookies } = require('../browser');
const path = require('path');
const fs = require('fs');

const FLAG = path.join(__dirname, '../cookies/blinkit_loc.flag');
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
    await page.goto('https://blinkit.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));

    await page.waitForSelector('[name="select-locality"]', { timeout: 20000 });
    await page.click('[name="select-locality"]');
    await new Promise(r => setTimeout(r, 500));
    await page.type('[name="select-locality"]', pincode, { delay: 80 });
    await new Promise(r => setTimeout(r, 3000));

    // Click first suggestion
    const clicked = await page.evaluate(() => {
      const els = document.querySelectorAll('[class*="LocationSearchList"]');
      if (els.length) { els[0].click(); return true; }
      return false;
    });

    if (!clicked) {
      await page.waitForSelector('.LocationSearchList__LocationListContainer-sc-93rfr7-0', { timeout: 8000 });
      await page.click('.LocationSearchList__LocationListContainer-sc-93rfr7-0');
    }

    await new Promise(r => setTimeout(r, 3000));
    await saveCookies('blinkit');

    const ok = await page.$('[class^="LocationBar__EtaContainer-"]');
    if (ok) {
      locationSet = true;
      fs.writeFileSync(FLAG, '1');
      console.log('[blinkit] location set');
    }
  } catch (err) {
    console.error('[blinkit] location error:', err.message);
  }
}

async function searchBlinkit(query, pincode) {
  const page = await getPage('blinkit');
  await ensureLocation(page, pincode);

  return new Promise(async (resolve) => {
    let done = false;
    let captured = null;

    const onResponse = async (response) => {
      if (done) return;
      const url = response.url();
      const type = response.request().resourceType();
      if (!url.includes('blinkit') || !['xhr', 'fetch'].includes(type)) return;

      try {
        const text = await response.text();
        if (!text.includes('snippets') || !text.includes('normal_price')) return;
        const json = JSON.parse(text);
        const snippets = json?.response?.snippets;
        if (!Array.isArray(snippets)) return;

        const products = snippets
          .filter(s => s.data?.name?.text && s.data?.identity?.id !== 'product_container')
          .map(s => ({
            name: s.data.name.text,
            price: parsePrice(s.data.normal_price?.text),
            qty: s.data.variant?.text || '',
            available: !s.data.is_sold_out,
          }));

        if (products.length) captured = products;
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
      await page.goto(`https://blinkit.com/s/?q=${encodeURIComponent(query)}`, {
        waitUntil: 'networkidle2',
        timeout: 15000,
      });
      await new Promise(r => setTimeout(r, 2000));

      if (captured) {
        clearTimeout(timer);
        return finish(cheapest(captured));
      }

      // DOM fallback
      const domProducts = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('div[data-pf="reset"]'));
        return cards.map(card => {
          const nameEl = card.querySelector('div.tw-text-300, [class*="ProductTitle"]');
          const qtyEl = card.querySelector('div.tw-text-200, [class*="ProductVariant"]');
          const priceEl = Array.from(card.querySelectorAll('div')).find(
            el => el.childElementCount === 0 && el.textContent.trim().startsWith('₹')
          );
          if (!nameEl || !priceEl) return null;
          return {
            name: nameEl.textContent.trim(),
            qty: qtyEl?.textContent.trim() || '',
            price: priceEl.textContent.trim(),
            available: true,
          };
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

module.exports = { searchBlinkit };
