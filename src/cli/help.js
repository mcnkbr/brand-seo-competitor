export const HELP = `brand-competitor - find your SEO competitors and the Google keywords they win with

Usage:
  brand-competitor <command> --domain example.com [options]

Commands:
  discover   find competitor domains and save the list
  analyze    pull each competitor's top keywords and list the ones you are missing
  run        discover, then analyze (default)

Options:
  --domain <d>             your site (required)
  --competitors a.com,b.com  analyze these instead of the last discovery (max 10)
  --exclude a.com,b.com    extra domains to ignore during discovery
  --max-competitors <n>    competitors to analyze (default 5, max 10)
  --keywords <n>           keywords per competitor (default 200)
  --country <CC>           e.g. US, TR, DE (default: from the language)
  --language <xx>          e.g. en, tr (default: the site's <html lang>, else en)
  --provider <p>           auto | dataforseo | ai (default auto)
  --top <n>                rows to show (default 25)
  --sort <k>               traffic | volume | competitors (default traffic)
  --format <f>             table | json | csv (default table)
  --output <file>          write json/csv to a file
  --cache-days <n>         reuse paid results for n days (default 7, 0 = off)
  --fresh                  ignore the cache
  --timeout <s>            per-request timeout (default 60)
  --retries <n>            retries on transient errors (default 3)
  -h, --help               show this help

Providers:
  dataforseo   real volume, traffic and positions (DATAFORSEO_LOGIN, DATAFORSEO_PASSWORD)
  ai           Claude fallback, guesses only, volume/traffic are 0 (ANTHROPIC_API_KEY)
  auto         dataforseo when its credentials are set, otherwise ai
`;
