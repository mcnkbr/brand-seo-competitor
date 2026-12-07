import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { parseOptions } from '../../src/cli/options.js';
import { analyze, discover, run } from '../../src/commands/index.js';
import { createContext } from '../../src/core/context.js';
import { startMock } from '../../tests-support/mock-server.js';

const PROFILE = { status: 'OK', title: 'Example', metaDescription: 'We do things', lang: 'en', h1: ['Things'], h2: [] };

let cwd; let mock; let mocks;
beforeEach(async () => { cwd = await mkdtemp(join(tmpdir(), 'competitor-')); mocks = []; });
afterEach(async () => { await Promise.all(mocks.map((m) => m.close())); await rm(cwd, { recursive: true, force: true }); });

async function setup(argv, { env = {}, mockOpts = {}, fetchSite } = {}) {
  mock = await startMock(mockOpts);
  mocks.push(mock);
  const logs = []; const outs = []; const warns = [];
  const ctx = createContext(parseOptions(argv), {
    cwd,
    env: {
      DATAFORSEO_LOGIN: 'l', DATAFORSEO_PASSWORD: 'p', ANTHROPIC_API_KEY: 'k',
      DATAFORSEO_BASE_URL: `${mock.origin}/dataforseo/v3`, ANTHROPIC_BASE_URL: `${mock.origin}/anthropic`, ...env,
    },
    log: (s) => logs.push(s), out: (s) => outs.push(s), warn: (s) => warns.push(s),
    httpDeps: { sleep: async () => {}, retries: 0 },
    fetchSite: fetchSite ?? (async (d) => (d === 'ghost.invalid' ? { status: 'FAILED', error: 'dns' } : PROFILE)),
  });
  return { ctx, logs, outs, warns };
}

describe('DataForSEO path', () => {
  test('run: discovers, filters with the LLM, finds gaps, sorts by traffic', async () => {
    const { ctx, outs } = await setup(['run', '--domain', 'https://www.Example.com/', '--format', 'json']);
    const r = await run(ctx);
    assert.equal(r.provider, 'dataforseo');
    assert.deepEqual(r.competitors, ['rival.io', 'other.io']);
    // blog.com (rejected by the judge) and wikipedia.org (noise) never reach the analysis
    assert.ok(!mock.state.dfsBodies.some((b) => ['blog.com', 'wikipedia.org'].includes(b.target)));
    assert.deepEqual(r.opportunities.map((o) => o.term), ['gap term', 'other only', 'rival only']);
    const gap = r.opportunities[0];
    assert.equal(gap.traffic, 150);
    assert.equal(gap.competitorCount, 2);
    assert.equal(gap.bestPosition, 3);
    // "shared term": we rank 4, so it is not a gap
    assert.ok(!r.opportunities.some((o) => o.term === 'shared term'));
    // 1 competitor search + 3 keyword pulls (own + 2 competitors) + the LLM filter (1000 in, 200 out)
    assert.ok(Math.abs(r.cost - (0.01 + 0.05 * 3 + 0.002)) < 1e-4);
    assert.equal(JSON.parse(outs[0]).opportunityCount, 3);
  });

  test('sends the locale, position filter and exclusion to DataForSEO', async () => {
    const { ctx } = await setup(['run', '--domain', 'example.com', '--country', 'DE', '--language', 'de']);
    await run(ctx);
    const comp = mock.state.dfsBodies.find((b) => b.order_by[0].startsWith('intersections'));
    assert.equal(comp.location_code, 2276);
    assert.equal(comp.language_code, 'de');
    assert.equal(comp.exclude_top_domains, true);
    const ranked = mock.state.dfsBodies.find((b) => b.target === 'rival.io');
    assert.deepEqual(ranked.filters, [['ranked_serp_element.serp_item.rank_group', '<=', 20]]);
    assert.equal(ranked.limit, 200);
  });

  test('without an Anthropic key, competitors are ranked by shared keywords', async () => {
    const { ctx } = await setup(['discover', '--domain', 'example.com', '--max-competitors', '2'], { env: { ANTHROPIC_API_KEY: '' } });
    const doc = await discover(ctx);
    assert.deepEqual(doc.competitors.map((c) => c.domain), ['rival.io', 'other.io']);
    assert.equal(mock.state.anthropicSystems.length, 0);
  });

  test('second run is served from the cache and costs nothing', async () => {
    const first = await setup(['run', '--domain', 'example.com']);
    await run(first.ctx);
    const second = await setup(['analyze', '--domain', 'example.com']);
    const r = await analyze(second.ctx);
    assert.equal(r.cost, 0);
    assert.equal(mock.state.calls.length, 0);
  });

  test('--fresh bypasses the cache', async () => {
    const first = await setup(['analyze', '--domain', 'example.com', '--competitors', 'rival.io']);
    await analyze(first.ctx);
    const second = await setup(['analyze', '--domain', 'example.com', '--competitors', 'rival.io', '--fresh']);
    const r = await analyze(second.ctx);
    assert.ok(r.cost > 0);
  });

  test('a failing competitor is reported and the others continue', async () => {
    const { ctx, warns } = await setup(['analyze', '--domain', 'example.com', '--competitors', 'rival.io,other.io'], { mockOpts: { failTargets: ['rival.io'] } });
    const r = await analyze(ctx);
    assert.deepEqual(r.competitors, ['other.io']);
    assert.equal(r.failures[0].domain, 'rival.io');
    assert.ok(warns.some((w) => w.includes('rival.io')));
    assert.deepEqual(r.opportunities.map((o) => o.term), ['gap term', 'other only']);
  });

  test('a failing own-domain pull stops before any competitor is billed', async () => {
    const { ctx } = await setup(['analyze', '--domain', 'example.com', '--competitors', 'rival.io'], { mockOpts: { failTargets: ['example.com'] } });
    await assert.rejects(analyze(ctx), /500/);
    assert.ok(!mock.state.dfsBodies.some((b) => b.target === 'rival.io'));
  });

  test('analyze without a discovery or --competitors explains what to do', async () => {
    const { ctx } = await setup(['analyze', '--domain', 'example.com']);
    await assert.rejects(analyze(ctx), /run "discover" first/);
  });

  test('csv output goes to a file and the lock is released', async () => {
    const out = join(cwd, 'out.csv');
    const { ctx } = await setup(['run', '--domain', 'example.com', '--format', 'csv', '--output', out]);
    await run(ctx);
    const { readFile } = await import('node:fs/promises');
    const csv = await readFile(out, 'utf8');
    assert.match(csv, /^term,competitors,/);
    assert.match(csv, /gap term,rival\.io other\.io,2,3,1000,150/);
    assert.ok(!(await readdir(join(cwd, '.competitor'))).includes('lock'));
  });
});

describe('AI fallback path', () => {
  const env = { DATAFORSEO_LOGIN: '', DATAFORSEO_PASSWORD: '' };

  test('uses Haiku, drops invented competitors, marks every keyword a gap', async () => {
    const { ctx, warns } = await setup(['run', '--domain', 'example.com', '--format', 'json'], { env });
    const r = await run(ctx);
    assert.equal(r.provider, 'ai');
    assert.equal(r.real, false);
    assert.deepEqual(r.competitors, ['rival.io']); // ghost.invalid failed the fetch, example.com is us
    assert.deepEqual(r.opportunities.map((o) => o.term), ['ai only', 'gap term']);
    assert.equal(r.opportunities[0].searchVolume, 0);
    assert.ok(warns.some((w) => w.includes('AI mode')));
    assert.ok(!mock.state.calls.some((c) => c.includes('dataforseo')));
  });

  test('--provider dataforseo without credentials fails clearly', async () => {
    const { ctx } = await setup(['discover', '--domain', 'example.com', '--provider', 'dataforseo'], { env });
    await assert.rejects(discover(ctx), /DATAFORSEO_LOGIN/);
  });

  test('no credentials at all fails clearly', async () => {
    const { ctx } = await setup(['discover', '--domain', 'example.com'], { env: { ...env, ANTHROPIC_API_KEY: '' } });
    await assert.rejects(discover(ctx), /No credentials/);
  });
});
