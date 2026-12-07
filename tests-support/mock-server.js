// Fake DataForSEO Labs and Anthropic APIs, used by the tests only.
// Prefixes: /dataforseo (base URL .../dataforseo/v3) and /anthropic.
import http from 'node:http';

const dfsItem = (domain, intersections, etv) => ({
  domain, avg_position: 8, intersections, full_domain_metrics: { organic: { etv, count: 900 } },
});
const ranked = (term, rank, volume, etv, extra = {}) => ({
  keyword_data: { keyword: term, keyword_info: { search_volume: volume, cpc: 1.5 },
    keyword_properties: { keyword_difficulty: 40 }, search_intent_info: { main_intent: 'commercial' }, ...extra },
  ranked_serp_element: { serp_item: { rank_group: rank, etv, url: `https://x.test/${term.replace(/ /g, '-')}` } },
});

export const COMPETITOR_CANDIDATES = [
  dfsItem('rival.io', 120, 5000), dfsItem('other.io', 80, 3000), dfsItem('blog.com', 60, 9000), dfsItem('wikipedia.org', 50, 90000),
];

export const KEYWORDS = {
  'example.com': [ranked('shared term', 4, 900, 40)],
  'rival.io': [ranked('gap term', 3, 1000, 100), ranked('shared term', 2, 900, 80), ranked('rival only', 7, 200, 10)],
  'other.io': [ranked('gap term', 5, 1000, 50), ranked('other only', 9, 300, 20)],
};

// failTargets: domains whose ranked_keywords call returns 500. judgeKeep: domains the LLM filter accepts.
export async function startMock({ failTargets = [], judgeKeep = ['rival.io', 'other.io'] } = {}) {
  const s = { calls: [], dfsBodies: [], anthropicSystems: [] };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    let body = null;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* empty */ }
    const P = new URL(req.url, 'http://x').pathname;
    s.calls.push(`${req.method} ${P}`);
    const json = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const dfs = (result, cost) => json({ status_code: 20000, tasks: [{ status_code: 20000, cost, result: [result] }] });

    if (P === '/dataforseo/v3/dataforseo_labs/google/competitors_domain/live') {
      s.dfsBodies.push(body[0]);
      return dfs({ items: COMPETITOR_CANDIDATES }, 0.01);
    }
    if (P === '/dataforseo/v3/dataforseo_labs/google/ranked_keywords/live') {
      s.dfsBodies.push(body[0]);
      const target = body[0].target;
      if (failTargets.includes(target)) return json({ error: 'boom' }, 500);
      return dfs({ items: KEYWORDS[target] ?? [] }, 0.05);
    }
    if (P === '/anthropic/v1/messages') {
      const system = body.system;
      s.anthropicSystems.push(system);
      const reply = (o) => json({ content: [{ type: 'text', text: `Here you go: ${JSON.stringify(o)}` }], usage: { input_tokens: 1000, output_tokens: 200 } });
      if (system.includes('DIRECT competitors')) {
        const cands = JSON.parse(body.messages[0].content).candidates.map((c) => c.domain);
        return reply({ judgements: cands.map((d, i) => ({ domain: d, relevance: judgeKeep.includes(d) ? 90 - i : 10, isDirectCompetitor: judgeKeep.includes(d), reason: 'same product' })) });
      }
      if (system.includes('direct competitor websites')) {
        return reply({ competitors: [{ domain: 'rival.io' }, { domain: 'ghost.invalid' }, { domain: 'example.com' }] });
      }
      return reply({ keywords: [{ term: 'Gap Term', intent: 'commercial' }, { term: 'gap term' }, { term: 'ai only', intent: 'informational' }] });
    }
    json({ error: 'not found' }, 404);
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, state: s, close: () => new Promise((r) => server.close(r)) };
}
