const pad = (s, w, right) => (right ? String(s).padStart(w) : String(s).padEnd(w));

export function formatTable(headers, rows, rightCols = []) {
  const all = [headers, ...rows.map((r) => r.map((c) => (c == null ? '-' : String(c))))];
  const widths = headers.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const line = (r) => r.map((c, i) => pad(c, widths[i], rightCols.includes(i))).join('  ').trimEnd();
  return [line(all[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...all.slice(1).map(line)].join('\n');
}

export const competitorsTable = (list) => formatTable(
  ['#', 'domain', 'shared kw', 'est. traffic', 'relevance', 'reason'],
  list.map((c, i) => [i + 1, c.domain, c.intersections, Math.round(c.estimatedTraffic), c.relevance, c.reason]),
  [0, 2, 3, 4],
);

export const opportunitiesTable = (rows) => formatTable(
  ['keyword', 'volume', 'traffic', 'best pos', 'comps', 'diff', 'intent', 'you'],
  rows.map((r) => [r.term, r.searchVolume, r.traffic, r.bestPosition, r.competitorCount, r.difficulty, r.intent, r.ownPosition]),
  [1, 2, 3, 4, 5, 7],
);

/** flat rows for CSV */
export const opportunitiesCsvRows = (rows) => rows.map((r) => ({ ...r, competitors: r.competitors.join(' ') }));
