export const COMMANDS = ['discover', 'analyze', 'run'];

export const MAX_COMPETITORS = 10;       // hard cap for --max-competitors
export const DEFAULT_COMPETITORS = 5;
export const DEFAULT_KEYWORDS = 200;     // keywords pulled per competitor
export const OWN_KEYWORDS_LIMIT = 500;   // our own ranking keywords, used to find the gaps
export const DISCOVER_CANDIDATES = 30;   // candidates asked from DataForSEO
export const JUDGE_CANDIDATES = 15;      // candidates sent to the LLM filter
export const MAX_SUGGESTIONS = 10;       // competitors kept after discovery
export const COMPETITOR_MAX_POSITION = 20; // only competitor keywords ranking in the top 20
export const OWN_MAX_POSITION = 100;
export const GAP_MAX_POSITION = 20;      // our rank must be worse than this (or missing) to count as a gap

// Google location codes used by DataForSEO
export const COUNTRY_LOCATION_CODES = {
  TR: 2792, US: 2840, GB: 2826, DE: 2276, FR: 2250, ES: 2724, IT: 2380, NL: 2528, PT: 2620,
  BR: 2076, CA: 2124, AU: 2036, IN: 2356, MX: 2484, PL: 2616, RU: 2643, SA: 2682, AE: 2784, JP: 2392,
};

export const LANGUAGE_DEFAULT_COUNTRY = {
  tr: 'TR', en: 'US', de: 'DE', fr: 'FR', es: 'ES', it: 'IT', nl: 'NL', pt: 'BR', pl: 'PL', ru: 'RU', ar: 'SA', ja: 'JP',
};

export const LANGUAGE_NAMES = {
  tr: 'Turkish', en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', nl: 'Dutch',
  pt: 'Portuguese', pl: 'Polish', ru: 'Russian', ar: 'Arabic', ja: 'Japanese',
};

export const DEFAULT_LANGUAGE = 'en';

// Domains that are never useful SEO competitors for a product site. Extend with --exclude.
export const NOISE_DOMAINS = [
  'wikipedia.org', 'youtube.com', 'facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'linkedin.com',
  'pinterest.com', 'reddit.com', 'quora.com', 'tiktok.com', 'medium.com', 'github.com', 'amazon.com',
  'ebay.com', 'apple.com', 'google.com', 'play.google.com', 'microsoft.com',
];
