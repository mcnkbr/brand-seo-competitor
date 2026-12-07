# Architecture

Zero runtime dependencies, Node 20+ ESM. Calls only go downward:

```
bin -> src/cli -> src/commands -> src/core (no network) -> src/providers -> src/lib
```

| Layer | Folder | Job |
|---|---|---|
| entry | `bin/competitor.js` | calls `main()` |
| cli | `src/cli` | `.env` loading, option parsing, help, exit codes |
| commands | `src/commands` | `discover`, `analyze`, `run`; output (`output.js`) |
| core | `src/core` | context, config, store, cache, locale, domains, judge prompts/parsing, gap analysis, report, CSV. No network calls. |
| providers | `src/providers` | DataForSEO, Anthropic client, the `ai` fallback |
| lib | `src/lib` | http (retries, timeout), lock, atomic write, site fetch (SSRF-safe), HTML profile parser |

A context object (`opts`, `env`, `http`, `cfg`, `store`, `log`, `out`, `warn`, `fetchSite`) is passed
everywhere instead of globals, so tests inject fakes (see `createContext`).

## Flow

1. `discover`: read the site profile, resolve language/country, ask the provider for competitor
   candidates, drop noise domains, filter with the LLM when `ANTHROPIC_API_KEY` is set (otherwise rank by
   shared keywords), save `.competitor/discovery-<domain>.json`.
2. `analyze`: pull our own keywords first (a failure here spends no competitor credits), then each
   competitor's top-20 keywords. A failing competitor is recorded and the rest continue. Group the
   keywords we are missing into opportunities and save `.competitor/results-<domain>.json`.
3. `run` is both under one lock.

Paid calls go through `core/cache.js`: key = provider, kind, domain, country, language, limit,
position window and model; TTL `--cache-days`; a hit costs 0.

## Provider interface

```js
{
  name, real,                 // real = measured volume/traffic/positions
  isConfigured(env),
  defaults,                   // base URL (and model) used by core/config.js
  competitors(domain, ctx, { locale, limit, profile }) -> { items: [{domain, intersections, estimatedTraffic, ...}], cost },
  keywords(domain, ctx, { locale, limit, maxPosition }) -> { items: [{term, position, searchVolume, etv, cpc, difficulty, intent, url}], cost },
  ownKeywords(domain, ctx, args) -> same shape as keywords,
}
```

## Adding a provider

1. Add `src/providers/<name>.js` implementing the interface above (use `ctx.http`; pass `SAFE` for paid
   calls so they are not retried after timeouts or 5xx).
2. Register it in `src/providers/index.js` (`PROVIDERS`, `PROVIDER_ENV`) and in `core/config.js` if it needs a base URL.
3. Add routes to `tests-support/mock-server.js` and an e2e flow in `test/e2e/flows.test.js`.
4. Update the README and CHANGELOG.
