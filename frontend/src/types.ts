export type Platform = 'blinkit' | 'zepto' | 'instamart' | 'flipkart_minutes' | 'amazon_now';

export interface PlatformResult {
  name: string;
  price: number;
  qty: string;
}

export interface ItemResult {
  query: string;
  platforms: Record<Platform, PlatformResult | null>;
}

export interface CompareResponse {
  results: ItemResult[];
  totals: Record<Platform, number | null>;
  cheapest: Platform | null;
}

export const PLATFORM_META: Record<Platform, { label: string; url: string; color: string }> = {
  blinkit: { label: 'Blinkit', url: 'https://blinkit.com', color: '#f9d423' },
  zepto: { label: 'Zepto', url: 'https://www.zeptonow.com', color: '#8c2be3' },
  instamart: { label: 'Instamart', url: 'https://www.swiggy.com/instamart', color: '#fc8019' },
  flipkart_minutes: { label: 'Flipkart', url: 'https://www.flipkart.com', color: '#2874f0' },
  amazon_now: { label: 'Amazon', url: 'https://www.amazon.in', color: '#ff9900' },
};

export const PLATFORMS = Object.keys(PLATFORM_META) as Platform[];
