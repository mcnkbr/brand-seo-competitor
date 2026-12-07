# brand-seo-competitor

Find the competitors of a website and the Google keywords they win traffic with, then list the ones you are missing.
A small zero-dependency Node CLI.

```bash
node bin/competitor.js run --domain example.com
```

## Setup

Node 20+. No install step is needed to run it (`npm install` only adds the lint tooling).

```bash
cp .env.example .env   # then fill in the keys
```

| Variable | Used for |
|---|---|
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | real data: competitors, search volume, traffic, positions |
| `ANTHROPIC_API_KEY` | competitor filter in DataForSEO mode; the whole fallback when DataForSEO is not set |
| `ANTHROPIC_MODEL` | optional, default `claude-haiku-5-5` |

`--provider auto` (default) uses DataForSEO when both credentials are set, otherwise the Claude fallback.

## Usage

```bash
node bin/competitor.js discover --domain example.com            # find and save competitors
node bin/competitor.js analyze  --domain example.com            # keywords + gaps from the saved list
node bin/competitor.js run --domain example.com --country TR --language tr
node bin/competitor.js run --domain example.com --competitors a.com,b.com --format csv --output gaps.csv
```

With `--format json|csv` stdout carries only the data; progress goes to stderr.

### Options

| Option | Default | |
|---|---|---|
| `--domain` | required | your site |
| `--competitors a,b` | last discovery | analyze these (max 10) |
| `--exclude a,b` | | extra domains to ignore in discovery |
| `--max-competitors` | 5 | max 10 |
| `--keywords` | 200 | per competitor |
| `--country`, `--language` | from the site's `<html lang>`, else `en`/US | |
| `--provider` | auto | `auto`, `dataforseo`, `ai` |
| `--top` | 25 | rows shown |
| `--sort` | traffic | `traffic`, `volume`, `competitors` |
| `--format`, `--output` | table | `table`, `json`, `csv` |
| `--cache-days`, `--fresh` | 7 | reuse paid results |
| `--timeout`, `--retries` | 60, 3 | |

## How it works

1. Read the site's home page (title, description, headings) to learn language and topic.
2. Ask the provider for domains that rank for similar keywords; drop social/marketplace/gov/edu noise.
3. Keep direct competitors only (LLM filter when `ANTHROPIC_API_KEY` is set).
4. Pull each competitor's top-20 keywords, and your own ranking keywords.
5. A keyword is an opportunity when you don't rank in the top 20 for it. Rows are grouped by keyword.

Output columns: keyword, search volume, estimated traffic, best competitor position, number of competitors, difficulty, intent, your position.

## Limitations

- **Not verified against live DataForSEO.** The request bodies and response field paths follow the public docs; the
  development account could not get Labs access. `exclude_top_domains` and the field mappings are unconfirmed.
- Cost: roughly $0.15 to $0.30 per full run with 5 competitors x 200 keywords (DataForSEO pricing, unchecked). `cost` in the output is what the API reports.
- AI fallback mode is a guess: no search volume, traffic or positions (shown as 0), every keyword counts as a gap, and rows are ordered by competitor overlap only.
- DataForSEO traffic and volume are modelled estimates, not Search Console data.
- The site fetch reads only the home page and only public hosts.
- 19 countries are supported (see `src/constants.js`).

## Layout

```
bin/                CLI entry
src/cli/            options, help, .env, main
src/commands/       discover, analyze, run
src/core/           pure logic: gap, judge, locale, cache, store...
src/providers/      dataforseo, anthropic, ai
src/lib/            http, lock, fs, site fetch, profile parser
test/               unit + e2e (against tests-support/mock-server.js)
docs/architecture.md
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [LICENSE](LICENSE) (MIT).
