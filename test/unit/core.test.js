import assert from 'node:assert/strict';
import { test, describe } from 'node:test';
import { parseDotEnv } from '../../src/cli/dotenv.js';
import { parseOptions } from '../../src/cli/options.js';
import { toCsv } from '../../src/core/export.js';
import { isNoiseDomain, isValidDomain, normalizeDomain } from '../../src/core/domains.js';
import { findOpportunities } from '../../src/core/gap.js';
import { applyJudgements } from '../../src/core/judge.js';
import { resolveLocale } from '../../src/core/locale.js';
import { parseProfile } from '../../src/lib/profile.js';
import { isPrivateIp } from '../../src/lib/site-fetch.js';
import { parseJsonReply } from '../../src/providers/anthropic.js';
import { parseCompetitors, parseRanked } from '../../src/providers/dataforseo.js';
import { selectProvider } from '../../src/providers/index.js';

describe('options', () => {
  test('defaults and normalisation', () => {
    const o = parseOptions(['--domain', 'https://www.Example.com/path']);
    assert.equal(o.cmd, 'run');
    assert.equal(o.domain, 'example.com');
    assert.equal(o.keywords, 200);
    assert.equal(o.maxCompetitors, 5);
  });
  test('rejects bad input', () => {
    assert.throws(() => parseOptions([]), /--domain is required/);
    assert.throws(() => parseOptions(['--domain', 'nodot']), /not a valid domain/);
    assert.throws(() => parseOptions(['--domain', 'a.com', '--max-competitors', '11']), /at most 10/);
    assert.throws(() => parseOptions(['--domain', 'a.com', '--format', 'csv', '--sort', 'x']), /--sort/);
    assert.throws(() => parseOptions(['--domain', 'a.com', '--output', 'x.json']), /--output needs/);
    assert.throws(() => parseOptions(['nope', '--domain', 'a.com']), /Unknown command/);
  });
});

describe('domains and locale', () => {
  test('normalize and validate', () => {
    assert.equal(normalizeDomain('HTTP://WWW.A.com/x?y#z'), 'a.com');
    assert.ok(isValidDomain('sub.a.co.uk'));
    assert.ok(!isValidDomain('a'));
  });
  test('noise: self, social, gov/edu, extras', () => {
    assert.ok(isNoiseDomain('blog.example.com', 'example.com'));
    assert.ok(isNoiseDomain('en.wikipedia.org', 'example.com'));
    assert.ok(isNoiseDomain('mit.edu', 'example.com'));
    assert.ok(isNoiseDomain('foo.com', 'example.com', ['foo.com']));
    assert.ok(!isNoiseDomain('rival.io', 'example.com'));
  });
  test('locale precedence', () => {
    assert.deepEqual(resolveLocale({ language: 'tr' }), { country: 'TR', languageCode: 'tr', locationCode: 2792 });
    assert.equal(resolveLocale({}, { lang: 'de-DE' }).country, 'DE');
    assert.equal(resolveLocale({}).languageCode, 'en');
    assert.throws(() => resolveLocale({ country: 'ZZ' }), /Unsupported country/);
  });
});

describe('profile parsing', () => {
  test('extracts the useful parts', () => {
    const p = parseProfile(`<html lang="tr"><head><title>A &amp; B</title>
      <meta name="description" content="Desc"><meta property="og:site_name" content="Site">
      <link rel="canonical" href="/home"><script type="application/ld+json">{"@type":"Organization"}</script></head>
      <body><nav>menu</nav><h1>Big</h1><h2>Small</h2><p>Hello world</p></body></html>`, 'https://a.com/');
    assert.equal(p.title, 'A & B');
    assert.equal(p.lang, 'tr');
    assert.equal(p.canonical, 'https://a.com/home');
    assert.equal(p.og.siteName, 'Site');
    assert.deepEqual(p.h1, ['Big']);
    assert.deepEqual(p.structuredDataTypes, ['Organization']);
    assert.ok(!p.contentSample.includes('menu'));
  });
  test('private IP detection', () => {
    for (const ip of ['127.0.0.1', '10.1.1.1', '192.168.0.1', '172.20.0.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(isPrivateIp(ip), ip);
    for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700::1']) assert.ok(!isPrivateIp(ip), ip);
  });
});

describe('gap analysis', () => {
  const k = (term, position, searchVolume, etv) => ({ term, position, searchVolume, etv, difficulty: null, intent: null });
  test('skips terms we already rank for in the top 20, groups the rest', () => {
    const rows = findOpportunities(
      [{ term: 'a', position: 3 }, { term: 'b', position: 40 }],
      { 'x.com': [k('a', 1, 10, 5), k('b', 2, 20, 6), k('c', 5, 30, 1)], 'y.com': [k('b', 4, 50, 4)] });
    assert.deepEqual(rows.map((r) => r.term), ['b', 'c']);
    assert.equal(rows[0].traffic, 10);
    assert.equal(rows[0].searchVolume, 50);
    assert.equal(rows[0].bestPosition, 2);
    assert.equal(rows[0].ownPosition, 40);
  });
  test('sort modes', () => {
    const by = { x: [k('v', 5, 900, 1), k('t', 5, 10, 50)], y: [k('c', 5, 5, 2), k('c2', 5, 5, 2)] };
    assert.equal(findOpportunities([], by, 'traffic')[0].term, 't');
    assert.equal(findOpportunities([], by, 'volume')[0].term, 'v');
    assert.equal(findOpportunities([], { x: [k('s', 1, 1, 1)], y: [k('s', 1, 1, 1), k('big', 1, 1, 99)] }, 'competitors')[0].term, 's');
  });
  test('ai rows with no position data have a null best position', () => {
    assert.equal(findOpportunities([], { x: [k('a', 0, 0, 0)] })[0].bestPosition, null);
  });
});

describe('judge', () => {
  const c = (domain, intersections) => ({ domain, intersections });
  test('keeps relevant direct competitors only, best first', () => {
    const out = applyJudgements([c('a.com', 1), c('b.com', 2), c('c.com', 3), c('d.com', 4)], { judgements: [
      { domain: 'a.com', relevance: 60, isDirectCompetitor: true },
      { domain: 'b.com', relevance: 90, isDirectCompetitor: true },
      { domain: 'c.com', relevance: 95, isDirectCompetitor: false },
      { domain: 'd.com', relevance: 20, isDirectCompetitor: true },
    ] });
    assert.deepEqual(out.map((x) => x.domain), ['b.com', 'a.com']);
  });
});

describe('providers', () => {
  test('parse DataForSEO competitors and ranked keywords', () => {
    assert.deepEqual(parseCompetitors({ items: [{ domain: 'WWW.A.com', intersections: 4, full_domain_metrics: { organic: { etv: 12.5, count: 7 } } }] }),
      [{ domain: 'a.com', avgPosition: null, intersections: 4, estimatedTraffic: 12.5, keywordCount: 7 }]);
    const [r] = parseRanked({ items: [{ keyword_data: { keyword: 'Foo', keyword_info: { search_volume: 9 } }, ranked_serp_element: { serp_item: { rank_group: 2, etv: 3 } } }, {}] });
    assert.equal(r.term, 'foo');
    assert.equal(r.position, 2);
    assert.equal(r.searchVolume, 9);
  });
  test('selectProvider: auto prefers DataForSEO, falls back to ai', () => {
    assert.equal(selectProvider('auto', { DATAFORSEO_LOGIN: 'a', DATAFORSEO_PASSWORD: 'b', ANTHROPIC_API_KEY: 'k' }).name, 'dataforseo');
    assert.equal(selectProvider('auto', { DATAFORSEO_LOGIN: 'a', ANTHROPIC_API_KEY: 'k' }).name, 'ai');
    assert.throws(() => selectProvider('auto', {}), /No credentials/);
  });
  test('parseJsonReply tolerates prose and code fences', () => {
    assert.deepEqual(parseJsonReply('sure:\n```json\n{"a":1}\n```'), { a: 1 });
    assert.throws(() => parseJsonReply('no json'), /did not return JSON/);
  });
});

describe('misc', () => {
  test('dotenv parsing', () => {
    assert.deepEqual(parseDotEnv('# c\nA=1\nexport B="two"\nC=\'x y\'\nbad line'), { A: '1', B: 'two', C: 'x y' });
  });
  test('csv quoting', () => {
    assert.equal(toCsv([{ a: 'x,y', b: 'q"r', c: null }]), 'a,b,c\r\n"x,y","q""r",\r\n');
    assert.equal(toCsv([]), '');
  });
});
