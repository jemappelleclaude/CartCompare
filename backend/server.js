require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { initBrowser } = require('./browser');
const { searchBlinkit } = require('./scrapers/blinkit');
const { searchZepto } = require('./scrapers/zepto');
const { searchInstamart } = require('./scrapers/instamart');
const { searchFlipkart } = require('./scrapers/flipkart');
const { searchAmazon } = require('./scrapers/amazon');

const app = express();
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(express.json());

const DEFAULT_PINCODE = process.env.PINCODE || '122003';
const PLATFORM_TIMEOUT = 20000;

const SCRAPERS = {
  blinkit: searchBlinkit,
  zepto: searchZepto,
  instamart: searchInstamart,
  flipkart_minutes: searchFlipkart,
  amazon_now: searchAmazon,
};

app.get('/health', (req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

app.post('/api/compare', async (req, res) => {
  const { items, pincode = DEFAULT_PINCODE } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items must be a non-empty array' });
  }

  const results = [];

  for (const query of items) {
    const platformResults = {};

    await Promise.allSettled(
      Object.entries(SCRAPERS).map(async ([platform, fn]) => {
        try {
          const result = await Promise.race([
            fn(query.trim(), pincode),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('timeout')), PLATFORM_TIMEOUT)
            ),
          ]);
          platformResults[platform] = result;
        } catch (err) {
          console.warn(`[${platform}] "${query}" failed: ${err.message}`);
          platformResults[platform] = null;
        }
      })
    );

    results.push({ query: query.trim(), platforms: platformResults });
  }

  // Totals — only sum platforms that have at least one result
  const totals = {};
  for (const platform of Object.keys(SCRAPERS)) {
    const sum = results.reduce((acc, item) => {
      const r = item.platforms[platform];
      return r?.price ? acc + r.price : acc;
    }, 0);
    totals[platform] = sum || null;
  }

  const cheapest = Object.entries(totals)
    .filter(([, v]) => v !== null)
    .sort(([, a], [, b]) => a - b)[0]?.[0] ?? null;

  res.json({ results, totals, cheapest });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`[server] listening on port ${PORT}`);
  try {
    await initBrowser();
    console.log('[server] browser ready');
  } catch (err) {
    console.error('[server] browser init failed:', err.message);
  }
});

process.on('SIGTERM', async () => {
  const { closeBrowser } = require('./browser');
  await closeBrowser();
  process.exit(0);
});
