import { GAP_MAX_POSITION } from '../constants.js';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * ownKeywords: [{term, position}], byCompetitor: { domain: [{term, position, searchVolume, etv, ...}] }.
 * A keyword is a gap when we don't rank for it or rank below GAP_MAX_POSITION. Rows are grouped by term.
 */
export function findOpportunities(ownKeywords, byCompetitor, sort = 'traffic') {
  const own = new Map();
  for (const k of ownKeywords) if (k.position > 0) own.set(k.term, Math.min(k.position, own.get(k.term) ?? Infinity));

  const groups = new Map();
  for (const [domain, items] of Object.entries(byCompetitor)) {
    for (const k of items) {
      const ownRank = own.get(k.term) ?? null;
      if (ownRank !== null && ownRank <= GAP_MAX_POSITION) continue;
      const g = groups.get(k.term) ?? { term: k.term, competitors: [], positions: [], searchVolume: 0, traffic: 0, difficulty: null, intent: null, ownPosition: ownRank };
      if (!g.competitors.includes(domain)) g.competitors.push(domain);
      if (k.position > 0) g.positions.push(k.position);
      g.searchVolume = Math.max(g.searchVolume, k.searchVolume ?? 0);
      g.traffic += k.etv ?? 0;
      if (k.difficulty != null) g.difficulty = Math.max(g.difficulty ?? 0, k.difficulty);
      g.intent ??= k.intent ?? null;
      groups.set(k.term, g);
    }
  }

  const rows = [...groups.values()].map((g) => ({
    term: g.term,
    competitors: g.competitors,
    competitorCount: g.competitors.length,
    bestPosition: g.positions.length ? Math.min(...g.positions) : null,
    searchVolume: g.searchVolume,
    traffic: round2(g.traffic),
    difficulty: g.difficulty,
    intent: g.intent,
    ownPosition: g.ownPosition,
  }));

  const keys = {
    traffic: (a, b) => b.traffic - a.traffic || b.competitorCount - a.competitorCount || b.searchVolume - a.searchVolume,
    volume: (a, b) => b.searchVolume - a.searchVolume || b.traffic - a.traffic || b.competitorCount - a.competitorCount,
    competitors: (a, b) => b.competitorCount - a.competitorCount || b.traffic - a.traffic || b.searchVolume - a.searchVolume,
  };
  return rows.sort((a, b) => keys[sort](a, b) || a.term.localeCompare(b.term));
}
