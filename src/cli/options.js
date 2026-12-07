import { parseArgs } from 'node:util';
import { COMMANDS, DEFAULT_COMPETITORS, DEFAULT_KEYWORDS, MAX_COMPETITORS } from '../constants.js';
import { isValidDomain, normalizeDomain } from '../core/domains.js';
import { PROVIDER_NAMES } from '../providers/index.js';

const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
function int(name, v, min) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) throw new Error(`--${name} must be an integer >= ${min} (got ${v})`);
  return n;
}

export function parseOptions(argv = process.argv.slice(2)) {
  const { values: v, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      domain: { type: 'string' },
      competitors: { type: 'string', default: '' },
      exclude: { type: 'string', default: '' },
      'max-competitors': { type: 'string', default: String(DEFAULT_COMPETITORS) },
      keywords: { type: 'string', default: String(DEFAULT_KEYWORDS) },
      country: { type: 'string' },
      language: { type: 'string' },
      provider: { type: 'string', default: 'auto' },
      top: { type: 'string', default: '25' },
      sort: { type: 'string', default: 'traffic' },
      timeout: { type: 'string', default: '60' },
      retries: { type: 'string', default: '3' },
      'cache-days': { type: 'string', default: '7' },
      fresh: { type: 'boolean', default: false },
      format: { type: 'string', default: 'table' },
      output: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  const cmd = v.help ? 'help' : positionals[0] || 'run';
  if (cmd === 'help') return { cmd };
  if (!COMMANDS.includes(cmd)) throw new Error(`Unknown command: ${cmd} (use ${COMMANDS.join(' | ')})`);

  const domain = normalizeDomain(v.domain);
  if (!v.domain) throw new Error('--domain is required (e.g. --domain example.com)');
  if (!isValidDomain(domain)) throw new Error(`--domain is not a valid domain: ${v.domain}`);

  if (!['auto', ...PROVIDER_NAMES].includes(v.provider)) throw new Error(`--provider must be auto, ${PROVIDER_NAMES.join(' or ')} (got ${v.provider})`);
  if (!['traffic', 'volume', 'competitors'].includes(v.sort)) throw new Error(`--sort must be traffic, volume or competitors (got ${v.sort})`);
  if (!['table', 'json', 'csv'].includes(v.format)) throw new Error(`--format must be table, json or csv (got ${v.format})`);
  if (v.output && v.format === 'table') throw new Error('--output needs --format json or --format csv');

  const competitors = list(v.competitors).map(normalizeDomain);
  for (const c of competitors) if (!isValidDomain(c)) throw new Error(`--competitors: not a valid domain: ${c}`);
  const maxCompetitors = int('max-competitors', v['max-competitors'], 1);
  if (maxCompetitors > MAX_COMPETITORS) throw new Error(`--max-competitors can be at most ${MAX_COMPETITORS}`);
  if (competitors.length > MAX_COMPETITORS) throw new Error(`--competitors accepts at most ${MAX_COMPETITORS} domains`);

  return {
    cmd,
    domain,
    competitors,
    exclude: list(v.exclude),
    maxCompetitors,
    keywords: int('keywords', v.keywords, 1),
    country: v.country,
    language: v.language,
    provider: v.provider,
    top: int('top', v.top, 1),
    sort: v.sort,
    timeout: int('timeout', v.timeout, 1),
    retries: int('retries', v.retries, 0),
    cacheDays: int('cache-days', v['cache-days'], 0),
    fresh: v.fresh,
    format: v.format,
    output: v.output,
  };
}
