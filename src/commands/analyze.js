import { COMPETITOR_MAX_POSITION, OWN_KEYWORDS_LIMIT, OWN_MAX_POSITION } from '../constants.js';
import { cached } from '../core/cache.js';
import { findOpportunities } from '../core/gap.js';
import { resolveLocale } from '../core/locale.js';
import { opportunitiesCsvRows, opportunitiesTable } from '../core/report.js';
import { emit } from './output.js';

/**
 * Pulls keywords for our own site first (a failure here spends no competitor credits), then for each
 * competitor. A failing competitor is recorded and the rest continue.
 * discovery: the saved list, or null when --competitors is used without a discovery.
 */
export async function analyzeStep(ctx, discovery) {
  const { opts, store } = ctx;
  const provider = ctx.pickProvider();
  const doc = discovery ?? await store.readJson(store.discoveryFile(opts.domain));

  const targets = opts.competitors.length
    ? opts.competitors
    : (doc?.competitors ?? []).slice(0, opts.maxCompetitors).map((c) => c.domain);
  if (!targets.length) throw new Error(`No competitors to analyze: run "discover" first or pass --competitors a.com,b.com`);

  const locale = resolveLocale(
    { country: opts.country ?? doc?.locale?.country, language: opts.language ?? doc?.locale?.languageCode }, null);
  const key = (kind, domain, limit, pos) =>
    [provider.name, kind, domain, locale.country, locale.languageCode, limit, pos, ctx.cfg.anthropic.model];

  let cost = discovery?.cost ?? 0;
  const own = await cached(ctx, key('own', opts.domain, OWN_KEYWORDS_LIMIT, OWN_MAX_POSITION),
    () => provider.ownKeywords(opts.domain, ctx, { locale, limit: OWN_KEYWORDS_LIMIT, maxPosition: OWN_MAX_POSITION }));
  cost += own.cost;
  ctx.log(`${opts.domain}: ${own.items.length} own keywords${own.cached ? ' (cached)' : ''}`);

  const byCompetitor = {};
  const failures = [];
  for (const domain of targets) {
    try {
      const r = await cached(ctx, key('keywords', domain, opts.keywords, COMPETITOR_MAX_POSITION),
        () => provider.keywords(domain, ctx, { locale, limit: opts.keywords, maxPosition: COMPETITOR_MAX_POSITION }));
      cost += r.cost;
      byCompetitor[domain] = r.items;
      ctx.log(`${domain}: ${r.items.length} keywords${r.cached ? ' (cached)' : ''}`);
    } catch (e) {
      failures.push({ domain, error: e.message });
      ctx.warn(`${domain}: failed (${e.message})`);
    }
  }

  const opportunities = findOpportunities(own.items, byCompetitor, opts.sort);
  const result = {
    domain: opts.domain, locale, provider: provider.name, real: provider.real,
    competitors: Object.keys(byCompetitor), failures,
    cost: Math.round(cost * 10000) / 10000, opportunityCount: opportunities.length, opportunities,
  };
  await store.writeJson(store.resultsFile(opts.domain), result);
  return result;
}

export async function reportAnalysis(ctx, result) {
  ctx.log(`Cost: $${result.cost}`);
  if (!result.real) ctx.warn('AI mode: volume, traffic and positions are unknown (shown as 0), rows are ordered by competitor overlap only');
  const shown = result.opportunities.slice(0, ctx.opts.top);
  ctx.log(`${result.opportunityCount} keyword opportunities, showing ${shown.length}`);
  await emit(ctx, {
    data: ctx.opts.format === 'json' ? { ...result, opportunities: shown } : result,
    text: opportunitiesTable(shown),
    csvRows: opportunitiesCsvRows(shown),
  });
}

export async function analyze(ctx) {
  const result = await ctx.store.withLock(() => analyzeStep(ctx, null));
  await reportAnalysis(ctx, result);
  return result;
}
