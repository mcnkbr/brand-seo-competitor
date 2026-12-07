import { LANGUAGE_NAMES } from '../constants.js';
import { normalizeDomain } from '../core/domains.js';
import { anthropic } from './anthropic.js';

// Fallback when DataForSEO isn't configured: Claude Haiku guesses competitors and the queries they
// likely target. Volume, traffic and positions are unknown, so they stay 0 / null. Suggested
// competitors are checked by fetching their home page, which weeds out invented domains.

const langName = (locale) => LANGUAGE_NAMES[locale.languageCode] ?? locale.languageCode;

const describeSite = (domain, p, headingLimit) => ({
  domain,
  title: p?.title,
  description: p?.metaDescription,
  headings: [...(p?.h1 ?? []), ...(p?.h2 ?? [])].slice(0, headingLimit),
  contentSample: String(p?.contentSample ?? '').slice(0, 1500),
});

export const ai = {
  name: 'ai',
  real: false,
  defaults: {},
  isConfigured: anthropic.isConfigured,

  async competitors(domain, ctx, { locale, limit, profile }) {
    const { data, cost } = await anthropic.askJson({
      system: `You are an SEO analyst. Suggest up to ${limit} REAL, currently operating direct competitor websites ` +
        `(same product or service, same audience, market language: ${langName(locale)}) for the given site. ` +
        'Only include domains you are confident exist. No media, directories, marketplaces, forums or the site itself. ' +
        'Respond ONLY with JSON: {"competitors":[{"domain":"example.com"}]}',
      user: JSON.stringify(describeSite(domain, profile, 10)),
    }, ctx);

    const own = normalizeDomain(domain);
    const domains = [...new Set((data?.competitors ?? [])
      .map((c) => normalizeDomain(c?.domain))
      .filter((d) => d.includes('.') && d !== own))];

    const checked = await Promise.all(domains.map(async (d) => ((await ctx.fetchSite(d)).status === 'OK' ? d : null)));
    const items = checked.filter(Boolean)
      .map((d) => ({ domain: d, avgPosition: null, intersections: 0, estimatedTraffic: 0, keywordCount: 0 }));
    return { items, cost };
  },

  async keywords(domain, ctx, { locale, limit }) {
    const profile = await ctx.fetchSite(domain);
    const { data, cost } = await anthropic.askJson({
      system: `You are an SEO analyst. List up to ${limit} Google search queries (${langName(locale)}) that the given website most ` +
        'likely targets and gets organic traffic from, most valuable first. Mix head terms and long-tail, no brand-name-only queries. ' +
        'intent is one of informational, commercial, transactional, navigational. Respond ONLY with JSON: {"keywords":[{"term":string,"intent":string}]}',
      user: JSON.stringify(describeSite(domain, profile, 15)),
      maxTokens: 8000,
    }, ctx);

    const seen = new Set();
    const items = [];
    for (const k of data?.keywords ?? []) {
      const term = String(k?.term ?? '').toLowerCase().trim();
      if (!term || term.length > 120 || seen.has(term)) continue;
      seen.add(term);
      items.push({ term, position: 0, searchVolume: 0, etv: 0, cpc: null, difficulty: null,
        intent: k.intent ? String(k.intent).slice(0, 30) : null, url: profile.url ?? null });
      if (items.length >= limit) break;
    }
    return { items, cost };
  },

  // We can't know where we rank without a rank source, so every competitor keyword counts as a gap.
  async ownKeywords() {
    return { items: [], cost: 0 };
  },
};
