import { SAFE } from '../lib/http.js';
import { normalizeDomain } from '../core/domains.js';

// Real search volume, traffic estimates and rankings from DataForSEO Labs.
// Field paths below follow the public docs but have not been checked against live responses.

export function parseCompetitors(result) {
  return (result?.items ?? [])
    .filter((i) => i?.domain)
    .map((i) => ({
      domain: normalizeDomain(i.domain),
      avgPosition: i.avg_position ?? null,
      intersections: Number(i.intersections ?? 0),
      estimatedTraffic: Number(i.full_domain_metrics?.organic?.etv ?? i.metrics?.organic?.etv ?? 0),
      keywordCount: Number(i.full_domain_metrics?.organic?.count ?? i.metrics?.organic?.count ?? 0),
    }));
}

export function parseRanked(result) {
  return (result?.items ?? [])
    .filter((i) => i?.keyword_data?.keyword)
    .map((i) => {
      const serp = i.ranked_serp_element?.serp_item ?? {};
      const info = i.keyword_data.keyword_info ?? {};
      return {
        term: String(i.keyword_data.keyword).toLowerCase(),
        position: Number(serp.rank_group ?? serp.rank_absolute ?? 0),
        searchVolume: Number(info.search_volume ?? 0),
        etv: Number(serp.etv ?? 0),
        cpc: info.cpc ?? null,
        difficulty: i.keyword_data.keyword_properties?.keyword_difficulty ?? null,
        intent: i.keyword_data.search_intent_info?.main_intent ?? null,
        url: serp.url ?? null,
      };
    });
}

// Billed per request, so retries only happen on statuses that say "try again later" (SAFE).
async function post(path, task, { cfg, env, http }) {
  const auth = Buffer.from(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`).toString('base64');
  const json = await http.post(`${cfg.dataforseo.baseUrl}${path}`, { Authorization: `Basic ${auth}` }, [task], SAFE);
  const t = json?.tasks?.[0];
  if (json?.status_code !== 20000 || !t || t.status_code !== 20000) {
    throw new Error(`DataForSEO: ${t?.status_message || json?.status_message || 'unknown error'}`);
  }
  return { result: t.result?.[0] ?? null, cost: Number(t.cost ?? json.cost ?? 0) };
}

export const dataforseo = {
  name: 'dataforseo',
  real: true, // returns measured (modelled) volume, traffic and positions
  defaults: { baseUrlEnv: 'DATAFORSEO_BASE_URL', baseUrl: 'https://api.dataforseo.com/v3' },
  isConfigured: (env) => Boolean(env.DATAFORSEO_LOGIN && env.DATAFORSEO_PASSWORD),

  async competitors(domain, ctx, { locale, limit }) {
    const { result, cost } = await post('/dataforseo_labs/google/competitors_domain/live', {
      target: normalizeDomain(domain),
      location_code: locale.locationCode,
      language_code: locale.languageCode,
      item_types: ['organic'],
      exclude_top_domains: true,
      limit,
      order_by: ['intersections,desc'],
    }, ctx);
    return { items: parseCompetitors(result), cost };
  },

  async keywords(domain, ctx, { locale, limit, maxPosition }) {
    const { result, cost } = await post('/dataforseo_labs/google/ranked_keywords/live', {
      target: normalizeDomain(domain),
      location_code: locale.locationCode,
      language_code: locale.languageCode,
      item_types: ['organic'],
      limit,
      filters: [['ranked_serp_element.serp_item.rank_group', '<=', maxPosition]],
      order_by: ['ranked_serp_element.serp_item.etv,desc'],
    }, ctx);
    return { items: parseRanked(result), cost };
  },

  // same call, wider position window: where do we rank today?
  ownKeywords(domain, ctx, args) {
    return dataforseo.keywords(domain, ctx, args);
  },
};
