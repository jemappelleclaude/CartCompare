// Usage: node test-scraper.js <platform> <query>
// Example: node test-scraper.js blinkit "milk"
//          node test-scraper.js zepto "bread"

const [, , platform, ...rest] = process.argv;
const query = rest.join(' ');

const SCRAPERS = {
  blinkit: () => require('./scrapers/blinkit').searchBlinkit,
  zepto: () => require('./scrapers/zepto').searchZepto,
  instamart: () => require('./scrapers/instamart').searchInstamart,
  flipkart: () => require('./scrapers/flipkart').searchFlipkart,
  amazon: () => require('./scrapers/amazon').searchAmazon,
};

if (!platform || !query || !SCRAPERS[platform]) {
  console.log('Usage: node test-scraper.js <platform> <query>');
  console.log('Platforms:', Object.keys(SCRAPERS).join(', '));
  process.exit(1);
}

const { initBrowser, closeBrowser } = require('./browser');
const pincode = process.env.PINCODE || '122003';

(async () => {
  console.log(`[test] searching ${platform} for "${query}" (pincode: ${pincode})`);
  await initBrowser();

  try {
    const fn = SCRAPERS[platform]();
    const result = await fn(query, pincode);
    console.log('\nResult:');
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await closeBrowser();
  }
})();
