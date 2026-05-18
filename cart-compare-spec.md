# Cart Compare — Project Spec

## Problem
When ordering groceries, I currently build the same cart on 5 different apps (Blinkit, Zepto, Swiggy Instamart, Flipkart Minutes, Amazon Now) to compare totals and order from the cheapest. This tool eliminates building 5 carts — I build one here and see all platform totals.

## User Flow
1. Open PWA on phone
2. Pincode is pre-saved (Delhi area)
3. Type items one by one: "milk", "bread", "eggs 12", "onions 1kg", "rice 5kg"
4. Each item searches all 5 platforms in parallel, picks the **cheapest available result** per platform (I don't care about specific brands)
5. See a comparison grid:
   - Rows = items
   - Columns = platforms
   - Each cell = cheapest price found + product name
   - Bottom row = totals per platform
   - Cheapest platform highlighted
6. I open the winning app and order there

## Architecture
```
[Phone — React PWA on GitHub Pages]
        ↓ API calls
[Render free tier — Node.js + Express + Puppeteer]
        ↓ headless Chrome scraping
[Blinkit / Zepto / Instamart / Flipkart Minutes / Amazon Now]
```

## Tech Stack

### Backend (Render)
- Node.js + Express
- Puppeteer (headless Chrome for scraping)
- CORS enabled for GitHub Pages origin

### Frontend (GitHub Pages)
- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- PWA: manifest.json + service worker (vite-plugin-pwa)
- Mobile-first design (this is used exclusively on phone)

## Reference: Existing Open Source
- **QuickCom** (github.com/KshKnsl/QuickCom): Full-stack scraper for Blinkit + Zepto + Swiggy Instamart with Puppeteer. Use as reference for scraper patterns, DOM selectors, and location-setting logic. Don't fork — just reference their scraper approach.
- **Blinkit-Zepto scraper** (github.com/iamonjarvis/Blinkit-Zepto-product-backend): Simpler Node/Puppeteer scraper for Blinkit + Zepto. Good reference for selector patterns.

## Platform-Specific Notes

### Blinkit (blinkit.com)
- Requires pincode/location to show products
- Search URL pattern: `blinkit.com/s/?q={query}`
- Products load via XHR — intercept network responses for cleaner data vs DOM parsing
- Pincode entry flow: location prompt on first visit

### Zepto (zeptonow.com)
- Requires location setting
- Search URL: `zeptonow.com/search?query={query}`
- Similar XHR-based product loading

### Swiggy Instamart (swiggy.com/instamart)
- Part of Swiggy's main website
- Needs location set within Swiggy
- Search within Instamart section

### Flipkart Minutes (flipkart.com)
- Flipkart's quick commerce — verify current web URL structure
- May be under `flipkart.com/minutes/` or similar
- Needs location/pincode

### Amazon Now (amazon.in)
- Amazon's quick delivery service in India
- Accessible via amazon.in — look for "Now" / quick delivery section
- Requires address/pincode for availability

## Backend API Design

### Single endpoint:
```
POST /api/compare
Body: {
  "items": ["milk", "bread", "eggs 12", "onions 1kg"],
  "pincode": "110001"
}

Response: {
  "results": [
    {
      "query": "milk",
      "platforms": {
        "blinkit": { "name": "Amul Taaza Toned Milk", "price": 27, "qty": "500 ml" },
        "zepto": { "name": "Mother Dairy Toned Milk", "price": 29, "qty": "500 ml" },
        "instamart": { "name": "Amul Taaza 500ml", "price": 28, "qty": "500 ml" },
        "flipkart_minutes": { "name": "Amul Milk Toned", "price": 31, "qty": "500 ml" },
        "amazon_now": null  // not found or unavailable
      }
    },
    ...
  ],
  "totals": {
    "blinkit": 584,
    "zepto": 599,
    "instamart": 577,
    "flipkart_minutes": 611,
    "amazon_now": 599
  },
  "cheapest": "instamart"
}
```

## Scraper Architecture

### Base pattern for each platform:
1. Launch headless Puppeteer (shared browser instance across platforms, separate pages)
2. Block images/css/fonts/media to speed up loading
3. Set mobile user agent + viewport
4. Navigate to platform, set pincode/location (cache cookies after first time)
5. Search for product query
6. Extract results — prefer intercepting XHR/fetch API responses over DOM parsing (more stable)
7. Return cheapest result

### Performance:
- Use ONE browser instance with 5 tabs (not 5 browsers)
- Search all items on a single platform sequentially (one page load + multiple searches is faster than multiple page loads)
- Search all platforms in parallel (Promise.allSettled)
- Timeout per platform: 20 seconds
- If a platform fails, others still return

### Cookie/session caching:
- After first successful location set per platform, save cookies to disk
- Reuse on subsequent requests to skip location setup
- Reduces scrape time from ~15s to ~5s per platform after first run

## Frontend PWA Requirements

### UI Components:
1. **Pincode bar** (top) — editable, persisted in localStorage
2. **Item input** — text field + "Add" button. Items appear as chips/tags below.
3. **"Compare" button** — fires the API call
4. **Loading state** — per-platform progress indicators (show which platforms responded)
5. **Results grid** — the comparison table (mobile: horizontally scrollable)
6. **Winner banner** — "Instamart is ₹65 cheaper" with deep link to open the app

### Deep links to open apps:
- Blinkit: `https://blinkit.com` (opens app if installed)
- Zepto: `https://www.zeptonow.com`
- Instamart: `https://www.swiggy.com/instamart`
- Flipkart Minutes: `https://www.flipkart.com`  
- Amazon Now: `https://www.amazon.in`

### PWA config:
- Installable on Android home screen
- Offline: show cached last results + "You're offline" banner
- Theme color matching app design
- 192x192 and 512x512 icons

## Deployment

### Backend → Render (free tier)
- Dockerfile with Puppeteer + Chromium
- Environment variable: `ALLOWED_ORIGIN=https://{github-username}.github.io`
- Render spins down after 15 min inactivity — first request has ~30s cold start, acceptable

### Frontend → GitHub Pages
- Same GitHub Actions workflow as expense tracker
- Environment variable for API URL: `VITE_API_URL=https://{render-app}.onrender.com`

### Dockerfile for backend:
```dockerfile
FROM ghcr.io/puppeteer/puppeteer:latest
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

## Build Order
1. **Backend scrapers** — start with Blinkit + Zepto (most documented). Test each against live sites. Get reliable results before moving on.
2. **Add remaining scrapers** — Instamart, Flipkart Minutes, Amazon Now. Reference QuickCom for Instamart patterns.
3. **API endpoint** — Express server with the /api/compare endpoint. Parallel execution.
4. **Frontend** — React PWA with the comparison grid UI.
5. **Deploy** — Render (backend) + GitHub Pages (frontend).
6. **Test end-to-end** on phone.

## Key Principles
- Test each scraper individually against live sites before integrating
- Prefer intercepting network API responses over DOM scraping (more stable across UI changes)
- If a platform's web scraping is unreliable, deprioritize it — 3 working platforms > 5 flaky ones
- Mobile-first UI — this is only used on a phone
- No database, no auth, no saved lists — this is a stateless real-time tool
