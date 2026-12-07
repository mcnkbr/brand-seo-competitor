import { resolve } from 'node:path';
import { createHttp } from '../lib/http.js';
import { fetchProfile } from '../lib/site-fetch.js';
import { selectProvider } from '../providers/index.js';
import { buildConfig } from './config.js';
import { createStore } from './store.js';

/**
 * Everything a command needs, passed explicitly instead of through globals. Tests inject env, cwd,
 * output functions, http dependencies (fetch, sleep) and fetchSite (the mock server is on 127.0.0.1,
 * which the real site fetch refuses on purpose).
 */
export function createContext(opts, {
  env = process.env,
  cwd = process.cwd(),
  log = console.log,
  out = (s) => process.stdout.write(s.endsWith('\n') ? s : `${s}\n`),
  warn = console.warn,
  httpDeps = {},
  fetchSite,
} = {}) {
  const http = createHttp({
    timeoutMs: opts.timeout * 1000,
    retries: opts.retries,
    onRetry: (r) => warn(`  retry ${r.attempt}/${r.retries} in ${Math.round(r.delay)}ms (${r.reason})`),
    ...httpDeps,
  });
  return {
    opts,
    env,
    http,
    cfg: buildConfig(env),
    store: createStore(resolve(cwd, '.competitor')),
    log,
    out,
    warn,
    fetchSite: fetchSite ?? ((d) => fetchProfile(d, { timeoutMs: 5000 })),
    pickProvider: () => selectProvider(opts.provider, env),
  };
}
