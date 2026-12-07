import { DISCOVER_CANDIDATES } from '../constants.js';
import { cached } from '../core/cache.js';
import { isNoiseDomain } from '../core/domains.js';
import { applyJudgements, buildJudgeInput, JUDGE_SYSTEM, rankByIntersections } from '../core/judge.js';
import { resolveLocale } from '../core/locale.js';
import { competitorsTable } from '../core/report.js';
import { anthropic } from '../providers/index.js';
import { emit } from './output.js';

const cacheParts = (provider, kind, domain, locale, limit, ctx, extra = '') =>
  [provider.name, kind, domain, locale.country, locale.languageCode, limit, extra, ctx.cfg.anthropic.model];

/** Finds and saves the competitor list for opts.domain. Returns the discovery document. */
export async function discoverStep(ctx) {
  const { opts, store } = ctx;
  const provider = ctx.pickProvider();
  ctx.log(`Provider: ${provider.name}${provider.real ? '' : ' (AI estimates, no real volume or traffic)'}`);

  const profile = await ctx.fetchSite(opts.domain);
  if (profile.status !== 'OK') ctx.warn(`Could not read ${opts.domain} (${profile.error}); continuing without site details`);
  const locale = resolveLocale(opts, profile.status === 'OK' ? profile : null);
  ctx.log(`Market: ${locale.country} / ${locale.languageCode}`);

  const limit = provider.real ? DISCOVER_CANDIDATES : opts.maxCompetitors;
  const found = await cached(ctx, cacheParts(provider, 'competitors', opts.domain, locale, limit, ctx),
    () => provider.competitors(opts.domain, ctx, { locale, limit, profile }));
  let cost = found.cost;

  const candidates = found.items.filter((c) => !isNoiseDomain(c.domain, opts.domain, opts.exclude));
  let competitors;
  if (provider.real && anthropic.isConfigured(ctx.env) && candidates.length) {
    try {
      const judged = await anthropic.askJson({ system: JUDGE_SYSTEM, user: buildJudgeInput(opts.domain, profile, candidates), maxTokens: 2500, temperature: 0 }, ctx);
      cost += judged.cost;
      competitors = applyJudgements(candidates, judged.data, opts.maxCompetitors);
    } catch (e) {
      ctx.warn(`Competitor filter failed (${e.message}); ranking by shared keywords instead`);
    }
  }
  competitors ??= rankByIntersections(candidates, opts.maxCompetitors);

  const doc = {
    domain: opts.domain, locale, provider: provider.name, createdAt: new Date().toISOString(),
    cost: Math.round(cost * 10000) / 10000, cached: found.cached, competitors,
  };
  await store.writeJson(store.discoveryFile(opts.domain), doc);
  return doc;
}

export async function discover(ctx) {
  const doc = await ctx.store.withLock(() => discoverStep(ctx));
  ctx.log(`Cost: $${doc.cost}${doc.cached ? ' (cached)' : ''}`);
  if (!doc.competitors.length) ctx.warn('No competitors found');
  await emit(ctx, { data: doc, text: competitorsTable(doc.competitors), csvRows: doc.competitors.map((c) => ({ ...c })) });
  return doc;
}
