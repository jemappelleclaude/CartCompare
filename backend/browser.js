const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const COOKIES_DIR = path.join(__dirname, 'cookies');
if (!fs.existsSync(COOKIES_DIR)) fs.mkdirSync(COOKIES_DIR);

const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

let browser = null;
const pages = {};

async function initBrowser() {
  if (browser && browser.isConnected()) return browser;

  browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--single-process',
    ],
    executablePath: process.env.PUPPETEER_EXEC_PATH || undefined,
  });

  browser.on('disconnected', () => { browser = null; });

  for (const platform of ['blinkit', 'zepto', 'instamart', 'flipkart', 'amazon']) {
    pages[platform] = await _makePage(platform);
  }

  console.log('[browser] launched with 5 platform pages');
  return browser;
}

async function _makePage(platform) {
  const page = await browser.newPage();

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (['image', 'stylesheet', 'font', 'media'].includes(req.resourceType())) {
      req.abort();
    } else {
      req.continue();
    }
  });

  await page.setUserAgent(MOBILE_UA);
  await page.setViewport({ width: 390, height: 844, isMobile: true });

  const cookiePath = path.join(COOKIES_DIR, `${platform}.json`);
  if (fs.existsSync(cookiePath)) {
    try {
      const cookies = JSON.parse(fs.readFileSync(cookiePath, 'utf8'));
      await page.setCookie(...cookies);
    } catch {}
  }

  return page;
}

async function getPage(platform) {
  if (!browser || !browser.isConnected()) await initBrowser();

  if (!pages[platform] || pages[platform].isClosed()) {
    pages[platform] = await _makePage(platform);
  }

  return pages[platform];
}

async function saveCookies(platform) {
  const page = pages[platform];
  if (!page || page.isClosed()) return;
  const cookies = await page.cookies();
  fs.writeFileSync(path.join(COOKIES_DIR, `${platform}.json`), JSON.stringify(cookies, null, 2));
}

async function closeBrowser() {
  if (browser) {
    await browser.close();
    browser = null;
  }
}

module.exports = { initBrowser, getPage, saveCookies, closeBrowser };
