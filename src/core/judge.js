import { JUDGE_CANDIDATES, MAX_SUGGESTIONS } from '../constants.js';

// Pure helpers for the competitor filter. The command makes the network call.

export const JUDGE_SYSTEM =
  'You are an SEO analyst. Given a website and candidate domains that rank for similar Google queries, decide ' +
  'which are DIRECT competitors: they sell the same kind of product or service to the same audience. ' +
  'Reject media, blogs, directories, marketplaces, forums and unrelated sites. ' +
  'Respond ONLY with JSON: {"judgements":[{"domain":string,"relevance":0-100,"isDirectCompetitor":boolean,"reason":string}]}';

export function buildJudgeInput(domain, profile, candidates) {
  return JSON.stringify({
    site: {
      domain,
      title: profile?.title,
      description: profile?.metaDescription,
      headings: [...(profile?.h1 ?? []), ...(profile?.h2 ?? [])].slice(0, 10),
    },
    candidates: candidates.slice(0, JUDGE_CANDIDATES).map((c) => ({ domain: c.domain, sharedKeywords: c.intersections })),
  });
}

/** Keeps relevant direct competitors, best first. Candidates the model skipped are dropped. */
export function applyJudgements(candidates, data, limit = MAX_SUGGESTIONS) {
  const byDomain = new Map((data?.judgements ?? []).map((j) => [String(j?.domain ?? '').toLowerCase(), j]));
  return candidates
    .map((c) => ({ c, j: byDomain.get(c.domain) }))
    .filter(({ j }) => j && j.isDirectCompetitor === true && Number(j.relevance) >= 40)
    .sort((a, b) => Number(b.j.relevance) - Number(a.j.relevance) || b.c.intersections - a.c.intersections)
    .slice(0, limit)
    .map(({ c, j }) => ({ ...c, relevance: Math.round(Number(j.relevance)), reason: String(j.reason ?? '').slice(0, 200) }));
}

/** No LLM available: rank by shared keywords. */
export function rankByIntersections(candidates, limit = MAX_SUGGESTIONS) {
  return [...candidates].sort((a, b) => b.intersections - a.intersections).slice(0, limit)
    .map((c) => ({ ...c, relevance: null, reason: '' }));
}
